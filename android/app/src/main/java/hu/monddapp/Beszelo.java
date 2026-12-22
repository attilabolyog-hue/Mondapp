package hu.monddapp;

import android.app.ActivityManager;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.PlaybackParams;
import android.util.Log;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.LongBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.BooleanSupplier;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;

/**
 * Élő beszéd: bármilyen magyar mondatot kimond a telefonon, net nélkül, ugyanazon a hangon, mint a felvételek
 * (Supertonic 3 nyílt modell, F3 hang, kicsinyítve: tools/hang/elo). Egy szál számol, egy másik lejátszik,
 * így az első mondat már szól, amíg a következő készül. Egyszerre egy szöveg szól; az új kérés leállítja a régit.
 */
final class Beszelo {
    interface Vege { void mondta(String id, boolean hiba); }

    private static final String TAG = "Monddapp", MAPPA = "beszelo/";
    private static final int SR = 44100, KERET = 3072;       // a modell egy időlépése ennyi hangminta
    private static final float TEMPO = .9f, LASSU = .7f;     // a felvételek tempója; ennél lassabbra a lejátszó nyújtja
    private static final float[] CSEND = {};                 // a szöveg végét jelzi a lejátszónak

    private final Context ctx;
    private final Vege vege;
    private final File naplo;                                // próbához: ide menti a kész hangot; a kiadott appban null
    private final ExecutorService gep = Executors.newSingleThreadExecutor();
    private final Object zar = new Object();
    private final Random veletlen = new Random();
    private volatile String allapot = "nincs";
    private volatile int kor;                                // minden új kérésnél és leállításnál nő: a régi munka ebből tudja, hogy vége
    private AudioTrack szol;
    private final Map<String, FutureTask<float[]>> elore = new ConcurrentHashMap<>();   // előre kért mondatok
    private int lepes = 8, lassu;                            // több lépés szebb, kevesebb gyorsabb; lassú telefonon csökken
    private OrtEnvironment env;
    private OrtSession hossz, szoveg, hang, hullam;
    private OnnxTensor stilus, stilusHossz;
    private String betuk;

    Beszelo(Context ctx, File naplo, Vege vege) {
        this.ctx = ctx; this.naplo = naplo; this.vege = vege;
        try {
            String[] l = ctx.getAssets().list("beszelo");
            if (l != null && l.length > 0 && !((ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE)).isLowRamDevice()) allapot = "tolt";
        } catch (IOException ignored) { }
    }

    /** nincs: ezen a telefonon nem megy; tolt: megy, de még nincs betöltve; kesz: azonnal beszél. */
    String allapot() { return allapot; }

    /** Üres szöveggel csak betölti a modellt, hogy az első válasz már ne várjon rá. */
    void mond(String text, float rate, String id) {
        csend();
        final int en = kor;
        List<String> l = mondatok(text.trim());
        float seb = sebesseg(rate);
        FutureTask<float[]> elso = l.isEmpty() ? null : elore.remove(l.get(0) + seb);
        if (elso == null) { for (FutureTask<float[]> f : elore.values()) f.cancel(false); elore.clear(); }
        gep.execute(() -> beszel(l, rate, seb, elso, id, en));
    }

    /** A következő mondatot kiszámolja, amíg az előző szól, hogy ne legyen köztük szünet. */
    void elore(String text, float rate) {
        List<String> l = mondatok(text.trim());
        if (l.isEmpty() || !"kesz".equals(allapot)) return;
        float seb = sebesseg(rate);
        AtomicReference<FutureTask<float[]>> f = new AtomicReference<>();
        f.set(new FutureTask<>(() -> { try { return mondat(l.get(0), seb, () -> !f.get().isCancelled()); } catch (OrtException | RuntimeException e) { return null; } finally { if ("nincs".equals(allapot)) zar(); } }));
        elore.put(l.get(0) + seb, f.get());
        gep.execute(f.get());
    }

    private static float sebesseg(float rate) { return Math.max(LASSU, Math.min(1.3f, TEMPO * rate)); }

    void csend() {
        synchronized (zar) {
            kor++;
            if (szol != null) try { szol.pause(); szol.flush(); } catch (IllegalStateException ignored) { }
        }
    }

    /** Kevés memóriánál, háttérben elengedi a modellt; a következő kérés újra betölti. */
    void elenged() { gep.execute(this::zar); }

    void vege() { csend(); elenged(); gep.shutdown(); }

    // ---------- számolás ----------
    private void beszel(List<String> l, float rate, float seb, FutureTask<float[]> elso, String id, int en) {
        boolean regi = en != kor && !l.isEmpty();   // az üres szöveg csak betöltés: azt egy közben induló másik hang nem törli
        if (regi || "nincs".equals(allapot)) { if (en == kor) vege.mondta(id, true); return; }
        BlockingQueue<float[]> sor = new ArrayBlockingQueue<>(3);
        try {
            betolt();
            if (l.isEmpty() || en != kor) return;
            new Thread(() -> jatszik(sor, TEMPO * rate / seb, id, en), "beszelo").start();
            for (int n = 0; n < l.size(); n++) {
                float[] w = n == 0 && elso != null ? elso.get() : null;
                if (w == null) w = mondat(l.get(n), seb, () -> en == kor);
                if (w == null) return;
                if (naplo != null) ment(w, id + "-" + n);
                while (!sor.offer(w, 200, TimeUnit.MILLISECONDS)) if (en != kor) return;
            }
            while (!sor.offer(CSEND, 200, TimeUnit.MILLISECONDS)) if (en != kor) return;
        } catch (Throwable e) {   // kevés memória, hiányzó könyvtár, hibás modell: a telefon hangja veszi át
            Log.w(TAG, "élő hang hiba", e);
            if (hullam == null) allapot = "nincs";
            if (en == kor) { csend(); vege.mondta(id, true); }
        } finally {
            if ("nincs".equals(allapot)) zar();
        }
    }

    /** A telefon gyorsaságához igazítja a lépésszámot. Rövid mondatból ez nem derül ki; egyszeri akadás nem dönt. */
    private void igazodik(float hossz, float mp) {
        float arany = mp / hossz;
        Log.i(TAG, String.format("élő hang: %.2f mp hang %.2f mp alatt, arány %.2f, %d lépés", hossz, mp, arany, lepes));
        if (hossz < 2) return;
        lepes = arany > .8f ? 5 : arany < .5f ? 8 : lepes;
        lassu = arany > 1.6f ? lassu + 1 : 0;
        if (lassu > 1) allapot = "nincs";   // ilyen lassan nem lehet beszélgetni: marad a telefon hangja
    }

    private OrtSession modell(String nev, OrtSession.SessionOptions o) throws IOException, OrtException {
        try (AssetFileDescriptor f = ctx.getAssets().openFd(MAPPA + nev + ".onnx"); FileInputStream s = new FileInputStream(f.getFileDescriptor())) {
            return env.createSession(s.getChannel().map(FileChannel.MapMode.READ_ONLY, f.getStartOffset(), f.getLength()), o);
        }
    }

    private void betolt() throws IOException, OrtException {
        if (hullam != null) return;
        long t = System.nanoTime();
        env = OrtEnvironment.getEnvironment();
        try (InputStream b = ctx.getAssets().open(MAPPA + "betuk.txt"); InputStream h = ctx.getAssets().open(MAPPA + "hang.bin"); OrtSession.SessionOptions o = new OrtSession.SessionOptions()) {
            o.setIntraOpNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
            o.addConfigEntry("session.intra_op.allow_spinning", "0");   // a várakozó szálak aludjanak: mérve 2-4-szer gyorsabb, és kíméli az akkumulátort
            o.addConfigEntry("session.dynamic_block_base", "4");        // gyors és lassú magokra egyenletesebben oszt
            StringBuilder s = new StringBuilder();
            BufferedReader r = new BufferedReader(new InputStreamReader(b, StandardCharsets.UTF_8));
            for (int c; (c = r.read()) >= 0; ) s.append((char) c);
            betuk = s.toString();
            byte[] x = new byte[(50 * 256 + 8 * 16) * 4];
            for (int i = 0, k; i < x.length && (k = h.read(x, i, x.length - i)) > 0; ) i += k;
            float[] f = new float[x.length / 4];
            ByteBuffer.wrap(x).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(f);
            stilus = tenzor(Arrays.copyOf(f, 50 * 256), 1, 50, 256);
            stilusHossz = tenzor(Arrays.copyOfRange(f, 50 * 256, f.length), 1, 8, 16);
            hossz = modell("duration_predictor", o); szoveg = modell("text_encoder", o); hang = modell("vector_estimator", o); hullam = modell("vocoder", o);
        }
        mondat("Jó napot!", TEMPO, () -> true);   // az első számolás mindig lassú: legyen túl rajta, mielőtt bárki várna rá
        allapot = "kesz";
        Log.i(TAG, "élő hang betöltve: " + (System.nanoTime() - t) / 1000000 + " ms");
    }

    private void zar() {
        for (AutoCloseable c : new AutoCloseable[]{hossz, szoveg, hang, hullam, stilus, stilusHossz}) if (c != null) try { c.close(); } catch (Exception ignored) { }
        hossz = szoveg = hang = hullam = null; stilus = stilusHossz = null;
        if ("kesz".equals(allapot)) allapot = "tolt";
    }

    private OnnxTensor tenzor(float[] x, long... alak) throws OrtException { return OnnxTensor.createTensor(env, FloatBuffer.wrap(x), alak); }

    private OnnxTensor egyes(int n) throws OrtException { float[] x = new float[n]; Arrays.fill(x, 1); return tenzor(x, 1, 1, n); }

    /** Mondatokra bont; a nagyon rövidet a következőhöz fűzi, a nagyon hosszút vesszőnél vágja. */
    static List<String> mondatok(String text) {
        List<String> l = new ArrayList<>();
        String elo = "";
        for (String m : text.split("(?<=[.!?…])\\s+")) {
            m = elo.isEmpty() ? m : elo + " " + m; elo = "";
            if (m.length() < 10) { elo = m; continue; }
            for (int v; m.length() > 170 && (v = Math.max(m.lastIndexOf(", ", 150), m.lastIndexOf("; ", 150))) > 40; m = m.substring(v + 2)) l.add(m.substring(0, v + 1));
            l.add(m);
        }
        if (!elo.isEmpty()) l.add(elo);
        return l;
    }

    /** Egy mondat hangja; null, ha közben már nem kell. */
    private float[] mondat(String s, float seb, BooleanSupplier kell) throws OrtException {
        long t = System.nanoTime();
        if (!s.matches("(?s).*[.!?,;:…]$")) s += ".";
        long[] b = ("<hu>" + Normalizer.normalize(s, Normalizer.Form.NFKD) + "</hu>").chars().mapToLong(c -> betuk.indexOf(c)).filter(i -> i >= 0).toArray();
        try (OnnxTensor id = OnnxTensor.createTensor(env, LongBuffer.wrap(b), new long[]{1, b.length}); OnnxTensor maszk = egyes(b.length)) {
            float mp;
            try (OrtSession.Result r = hossz.run(Map.of("text_ids", id, "style_dp", stilusHossz, "text_mask", maszk))) { mp = ((OnnxTensor) r.get(0)).getFloatBuffer().get(0) / seb; }
            int k = (int) Math.ceil(mp * SR / KERET);
            float[] x = new float[144 * k];
            for (int i = 0; i < x.length; i++) x[i] = (float) veletlen.nextGaussian();
            try (OrtSession.Result e = szoveg.run(Map.of("text_ids", id, "style_ttl", stilus, "text_mask", maszk)); OnnxTensor keret = egyes(k); OnnxTensor ossz = tenzor(new float[]{lepes}, 1)) {
                for (int l = 0, n = lepes; l < n; l++) {
                    if (!kell.getAsBoolean()) return null;
                    try (OnnxTensor zaj = tenzor(x, 1, 144, k); OnnxTensor most = tenzor(new float[]{l}, 1);
                         OrtSession.Result r = hang.run(Map.of("noisy_latent", zaj, "text_emb", (OnnxTensor) e.get(0), "style_ttl", stilus, "text_mask", maszk, "latent_mask", keret, "current_step", most, "total_step", ossz))) {
                        ((OnnxTensor) r.get(0)).getFloatBuffer().get(x);
                    }
                }
            }
            if (!kell.getAsBoolean()) return null;
            try (OnnxTensor be = tenzor(x, 1, 144, k); OrtSession.Result r = hullam.run(Map.of("latent", be))) {
                FloatBuffer f = ((OnnxTensor) r.get(0)).getFloatBuffer();
                float[] w = new float[Math.min(f.remaining(), (int) (mp * SR))];
                f.get(w);
                if ("kesz".equals(allapot)) igazodik(mp, (System.nanoTime() - t) / 1e9f);
                return igazit(w);
            }
        }
    }

    /** Ugyanaz, mint a felvételeknél (tools/hang/general.py): csend le a végekről, egységes hangerő, rövid szünet a mondat után. */
    static float[] igazit(float[] w) {
        int h = 512, n = w.length / h + 1;
        float[] ero = new float[n];
        float max = 0, csucs = 1e-4f, ossz = 0;
        for (int i = 0; i < n; i++) {
            double e = 0;
            for (int j = Math.max(0, i * h - 1024); j < Math.min(w.length, i * h + 1024); j++) e += w[j] * w[j];
            max = Math.max(max, ero[i] = (float) Math.sqrt(e / 2048));
        }
        int a = 0, z = n - 1, db = 0;
        while (a < z && ero[a] < max * .008f) a++;   // -42 dB
        while (z > a && ero[z] < max * .008f) z--;
        for (float e : ero) if (e > max * .1f) { ossz += e; db++; }
        for (float x : w) csucs = Math.max(csucs, Math.abs(x));
        float g = Math.min(.1f / Math.max(1e-4f, ossz / Math.max(1, db)), .89f / csucs);
        int tol = a * h, ig = Math.min(w.length, (z + 1) * h), elol = SR * 6 / 100;
        float[] ki = new float[elol + ig - tol + SR * 36 / 100];
        for (int i = tol; i < ig; i++) ki[elol + i - tol] = w[i] * g;
        return ki;
    }

    // ---------- lejátszás ----------
    private void jatszik(BlockingQueue<float[]> sor, float nyujt, String id, int en) {
        AudioTrack t = null;
        boolean hiba = false;
        try {
            int puffer = Math.max(AudioTrack.getMinBufferSize(SR, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT), SR);
            t = new AudioTrack.Builder().setBufferSizeInBytes(puffer).setTransferMode(AudioTrack.MODE_STREAM)
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setAudioFormat(new AudioFormat.Builder().setSampleRate(SR).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).setEncoding(AudioFormat.ENCODING_PCM_FLOAT).build()).build();
            if (nyujt < .99f) t.setPlaybackParams(new PlaybackParams().setSpeed(nyujt));
            synchronized (zar) { if (en != kor) return; szol = t; t.play(); }
            int irt = 0;
            for (float[] w; en == kor; ) {
                if ((w = sor.poll(200, TimeUnit.MILLISECONDS)) == null) continue;
                if (w == CSEND) break;
                for (int i = 0, k; i < w.length && en == kor; i += k) if ((k = t.write(w, i, Math.min(4410, w.length - i), AudioTrack.WRITE_BLOCKING)) < 0) throw new IllegalStateException("AudioTrack " + k); else irt += k;
            }
            for (int elozo = -1, all = 0; en == kor && all < 25; Thread.sleep(40)) {   // a már beírt hangot még végigjátssza
                int p = t.getPlaybackHeadPosition();
                if (p >= irt - SR / 5) break;   // a mondat végi csendet nem kell megvárni
                all = p == elozo ? all + 1 : 0; elozo = p;
            }
        } catch (InterruptedException | RuntimeException e) {
            Log.w(TAG, "élő hang lejátszása", e); hiba = true;
        } finally {
            synchronized (zar) { szol = null; if (t != null) t.release(); }
        }
        if (en != kor) return;
        if (hiba) csend();
        vege.mondta(id, hiba);
    }

    private void ment(float[] w, String nev) throws IOException {
        ByteBuffer b = ByteBuffer.allocate(w.length * 4).order(ByteOrder.LITTLE_ENDIAN);
        b.asFloatBuffer().put(w);
        try (FileOutputStream o = new FileOutputStream(new File(naplo, "elo-" + nev + ".f32"))) { o.write(b.array()); }
    }
}
