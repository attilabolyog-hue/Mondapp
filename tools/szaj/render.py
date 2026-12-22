"""A száj renderelése Blenderrel (Cycles, CPU).  python render.py --ict <mappa> --nezet oldal|szembe --poz rest,l,k | --klip l  --ki <mappa>
Az állóképek neve <nezet>-<hang>.png, a klip kockái <nezet>-<hang>-0001.png. A --resz i/n a kockákat osztja szét a párhuzamos gépek között."""
import argparse, json, math, os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import anat, idovonal
import bpy
ap = argparse.ArgumentParser(); A_ = ap.add_argument
A_('--ict', required=True); A_('--nezet', default='oldal'); A_('--poz', default=''); A_('--klip', default=''); A_('--ki', default='ki'); A_('--meret', type=int, default=720); A_('--minta', type=int, default=64)
A_('--resz', default='0/1'); A_('--nyelv', default='egesz'); A_('--hatter', default=''); A_('--fps', type=int, default=25); arg = ap.parse_args()
IDE = os.path.dirname(os.path.abspath(__file__)); OLD = arg.nezet == 'oldal'; lin = lambda h: tuple(((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in anat.rgb(h)) + (1.,)
t0 = time.time(); ict = anat.Ict(arg.ict); IV = ict.V; te = ict.tris('fog')
bl = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1).astype(np.float32)          # y-fel -> Blender z-fel

# ---------- jelenet ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = arg.minta; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 6; cy.diffuse_bounces = 3; cy.glossy_bounces = 2; cy.transmission_bounces = 2; cy.transparent_max_bounces = 6; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 3
r = sc.render; r.resolution_x = r.resolution_y = arg.meret; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.use_persistent_data = True; r.filter_size = 1.2 if hasattr(r, 'filter_size') else None
try: sc.view_settings.view_transform = 'Khronos PBR Neutral'
except TypeError: sc.view_settings.view_transform = 'Standard'
KOL = sc.collection
def halo(nev, P, F, anyag, sub=0, attr=None, uv=None):
    me = bpy.data.meshes.new(nev); F = [tuple(int(i) for i in f) for f in F]; me.from_pydata(bl(np.asarray(P)).tolist(), [], F); me.shade_smooth()
    for k, a in (attr or {}).items():
        a = np.asarray(a, np.float32)
        if a.ndim == 1: me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', a)
        elif a.shape[1] == 3: me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', a.reshape(-1))
        else: me.attributes.new(k, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', a.reshape(-1))
    if uv is not None:
        l = me.uv_layers.new(name='uv'); idx = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', idx); l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].reshape(-1))
    o = bpy.data.objects.new(nev, me); KOL.objects.link(o); me.materials.append(anyag)
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub; m.boundary_smooth = 'ALL'
    return o
def tol(o, P): o.data.vertices.foreach_set('co', bl(np.asarray(P)).reshape(-1)); o.data.update()
def resz(nev_vagy_F, F=None):                                      # egy részháló: (eredeti pontok sorszáma, új lapok)
    F = [ict.F[i] for i in ict.R[nev_vagy_F]] if F is None else F; idx = np.unique(np.concatenate([np.array(f) for f in F])); inv = {int(i): k for k, i in enumerate(idx)}; return idx, [[inv[i] for i in f] for f in F]

# ---------- anyagok ----------
class Anyag:
    def __init__(s, nev):
        s.m = bpy.data.materials.new(nev); s.m.use_nodes = True; s.t = s.m.node_tree; s.p = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED'); s.out = next(n for n in s.t.nodes if n.type == 'OUTPUT_MATERIAL')
    def n(s, tip, be=None, **kw):
        x = s.t.nodes.new('ShaderNode' + tip)
        for k, v in kw.items(): setattr(x, k, v)
        for k, v in (be or {}).items(): s.be(x, k, v)
        return x
    def be(s, node, k, v):
        i = node.inputs[k]
        if hasattr(v, 'outputs'): v = v.outputs[0]
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        else: i.default_value = v
    def set(s, **kw):
        for k, v in kw.items(): s.be(s.p, {'szin': 'Base Color', 'erdes': 'Roughness', 'sss': 'Subsurface Weight', 'sssr': 'Subsurface Radius', 'ssss': 'Subsurface Scale', 'lakk': 'Coat Weight', 'lakke': 'Coat Roughness', 'normal': 'Normal', 'spec': 'Specular IOR Level', 'lakkn': 'Coat Normal'}[k], v)
        return s.m
    def attr(s, nev, ki='Fac'): return s.n('Attribute', attribute_name=nev).outputs[ki]
    def mix(s, f, a, b, mod='MIX'):
        x = s.n('Mix', data_type='RGBA', blend_type=mod, clamp_result=False); c = [i for i in x.inputs if i.type == 'RGBA']; s.be(x, 0, f)
        for i, v in zip(c, (a, b)):
            if hasattr(v, 'outputs'): v = v.outputs[0]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
            else: i.default_value = v
        return next(o for o in x.outputs if o.type == 'RGBA')
    def m2(s, op, a, b=0., c=0., clamp=False): x = s.n('Math', operation=op, use_clamp=clamp); s.be(x, 0, a); s.be(x, 1, b); s.be(x, 2, c); return x.outputs[0]
    def ramp(s, f, *st):
        x = s.n('ValToRGB'); s.be(x, 'Fac', f); e = x.color_ramp.elements
        while len(e) < len(st): e.new(.5)
        for q, (p, c) in zip(e, st): q.position = p; q.color = c if len(c) == 4 else (*c, 1)
        return x.outputs[0]
    def szur(s, f, a, b): return s.n('MapRange', {'Value': f, 'From Min': a, 'From Max': b}, interpolation_type='SMOOTHSTEP').outputs[0]
    def zaj(s, vec, sk, det=3., rough=.55, dim='3D'): return s.n('TexNoise', {'Vector': vec, 'Scale': sk, 'Detail': det, 'Roughness': rough}).outputs[0]
    def bump(s, h, ero, tav, n=None):
        b = s.n('Bump', {'Strength': ero, 'Distance': tav, 'Height': h})
        if n is not None: s.be(b, 'Normal', n)
        return b.outputs[0]
g3 = lambda v: (v, v, v, 1.)
def bor():
    a = Anyag('bor'); q = a.attr('rest', 'Vector'); lap = a.n('VectorMath', {0: a.n('VectorMath', {0: q, 1: (3., 5., 0.)}, operation='ADD').outputs[0], 1: (1 / 6, 1 / 3, 0.)}, operation='MULTIPLY').outputs[0]; ak = a.n('TexImage', {'Vector': lap}, image=ajakkep(), interpolation='Linear', extension='CLIP').outputs[0]
    aj = a.m2('MAXIMUM', ak, a.m2('MULTIPLY', a.attr('ajak'), ak)); orl = a.attr('orl'); pir = a.attr('pir'); au = a.attr('aju', 'Vector')
    n1 = a.zaj(q, .9, 4); n2 = a.zaj(q, 7, 4); c = a.mix(a.szur(n1, .3, .72), lin('#e0b094'), lin('#dba688')); c = a.mix(a.m2('MULTIPLY', pir, a.m2('ADD', .45, a.m2('MULTIPLY', a.szur(n2, .2, .75), .35))), c, lin('#d1907a')); c = a.mix(a.m2('MULTIPLY', a.szur(a.zaj(q, 22, 3), .54, .78), .16), c, lin('#b57d62'))
    l = a.mix(a.szur(a.zaj(au, 3.2, 3), .3, .7), lin('#c98a80'), lin('#bd766e')); vonal = a.zaj(a.n('VectorMath', {0: au, 1: (26., 2.2, 1.)}, operation='MULTIPLY').outputs[0], 1., 2, .5); l = a.mix(a.m2('MULTIPLY', a.szur(vonal, .50, .28), .12), l, lin('#9c5150')); szin = a.mix(a.attr('belso'), a.mix(aj, c, l), lin('#b9655f')); szin = a.mix(orl, szin, lin('#7a4236'))
    v = a.n('TexVoronoi', {'Vector': q, 'Scale': 15.}, feature='DISTANCE_TO_EDGE').outputs[0]; por = a.m2('ADD', a.szur(v, 0., .22), a.m2('MULTIPLY', a.zaj(q, 34, 2), .6)); nb = a.m2('SUBTRACT', 1., aj)
    n = a.bump(por, a.m2('MULTIPLY', nb, .34), .016); n = a.bump(a.zaj(q, 4.5, 3), .10, .05, n); n = a.bump(vonal, a.m2('MULTIPLY', aj, .34), .035, n)
    er = a.m2('ADD', a.m2('MULTIPLY', nb, .17), a.m2('ADD', .33, a.m2('MULTIPLY', a.zaj(q, 11, 2), .10)))
    return a.set(szin=szin, erdes=er, sss=1., sssr=(1., .32, .18), ssss=a.m2('SUBTRACT', .12, a.m2('MULTIPLY', a.m2('MAXIMUM', a.attr('belso'), orl), .09)), normal=n, spec=.42, lakk=a.m2('MULTIPLY', aj, .30), lakke=.26)
def nyelvanyag():
    a = Anyag('nyelv'); uv = a.n('UVMap', uv_map='uv').outputs[0]; hat = a.attr('hat'); per = a.attr('perem')
    f1 = a.n('TexVoronoi', {'Vector': uv, 'Scale': 17.}, voronoi_dimensions='2D', feature='SMOOTH_F1'); a.be(f1, 'Smoothness', .35); fili = a.m2('SUBTRACT', 1., f1.outputs[0]); f2 = a.n('TexVoronoi', {'Vector': uv, 'Scale': 2.6}, voronoi_dimensions='2D', feature='F1'); fung = a.szur(f2.outputs[0], .20, .09)
    c = a.mix(a.szur(a.zaj(uv, 1.1, 4), .3, .72), lin('#dc8c89'), lin('#d17a7a')); c = a.mix(a.m2('MULTIPLY', hat, a.m2('MULTIPLY', a.szur(fili, .35, .95), .26)), c, lin('#e6a9a2')); c = a.mix(a.m2('MULTIPLY', fung, a.m2('MULTIPLY', hat, .22)), c, lin('#b8404a'))
    alul = a.attr('alul'); c = a.mix(alul, c, lin('#cf7473')); er_ = a.m2('ABSOLUTE', a.m2('ADD', a.m2('ABSOLUTE', a.attr('xk')), a.m2('ADD', -.62, a.m2('MULTIPLY', a.zaj(uv, .9, 2), .30)))); c = a.mix(a.m2('MULTIPLY', alul, a.m2('MULTIPLY', a.szur(er_, .13, .02), .34)), c, lin('#8d5872'))
    c = a.mix(a.m2('MULTIPLY', per, .55), c, lin('#c2585d')); h = a.m2('ADD', a.m2('MULTIPLY', fili, .55), a.m2('MULTIPLY', fung, .8))
    n = a.bump(h, a.m2('MULTIPLY', hat, .50), .018); n = a.bump(a.zaj(uv, 1.6, 4), .28, .07, n); nl = a.bump(a.zaj(uv, 5, 3), .25, .03)
    return a.set(szin=c, erdes=a.m2('ADD', .38, a.m2('MULTIPLY', hat, .14)), sss=1., sssr=(1., .28, .20), ssss=.11, normal=n, lakk=.55, lakke=a.m2('ADD', .12, a.m2('MULTIPLY', a.zaj(uv, 3, 2), .16)), lakkn=nl)
def iny(nev='iny', c1='#d3908a', c2='#c17570', s=.07):
    a = Anyag(nev); q = a.attr('rest', 'Vector'); n = a.bump(a.zaj(q, 5, 4), .25, .05); n = a.bump(a.zaj(q, 24, 2), .10, .012, n); return a.set(szin=a.mix(a.szur(a.zaj(q, 1.7, 4), .32, .7), lin(c1), lin(c2)), erdes=.42, sss=1., sssr=(1., .3, .2), ssss=s, normal=n, lakk=.45, lakke=.18)
def foganyag():
    a = Anyag('fog'); nyak = a.attr('nyak'); q = a.attr('rest', 'Vector'); c = a.mix(nyak, lin('#fdf7ea'), lin('#f0e2c4')); return a.set(szin=a.mix(a.m2('MULTIPLY', a.zaj(q, 3, 2), .25), c, lin('#f6edda')), erdes=.24, sss=.35, sssr=(1., .8, .6), ssss=.06, normal=a.bump(a.zaj(q, 3.4, 3), .10, .04), lakk=.6, lakke=.08)
def szines(nev, erdes=.45, lakk=.35): a = Anyag(nev); q = a.attr('rest', 'Vector'); return a.set(szin=a.attr('szin', 'Color'), erdes=erdes, sss=.6, sssr=(1., .35, .25), ssss=.08, lakk=lakk, lakke=.2, normal=a.bump(a.zaj(q, 4, 4), .22, .06))
SIK_N = {}
def sikanyag():
    a = Anyag('sik'); uv = a.n('UVMap', uv_map='uv').outputs[0]
    sz = a.n('TexImage', {'Vector': uv}, image=uj_kep('szin'), interpolation='Linear', extension='EXTEND'); mg = a.n('TexImage', {'Vector': uv}, image=uj_kep('mag'), interpolation='Cubic', extension='EXTEND')
    SIK_N.update(szin=sz, mag=mg); a.set(szin=sz.outputs[0], erdes=.5, sss=0., spec=.35, normal=a.bump(mg.outputs[0], 1., 1.), lakk=.12, lakke=.3); tr = a.n('BsdfTransparent'); mx = a.n('MixShader', {0: mg.outputs['Alpha'], 1: tr.outputs[0], 2: a.p.outputs[0]}); a.t.links.new(mx.outputs[0], a.out.inputs[0]); return a.m
def uj_kep(k): i = bpy.data.images.new(k, anat.KW, anat.KH, alpha=True, float_buffer=k == 'mag'); i.colorspace_settings.name = 'sRGB' if k == 'szin' else 'Non-Color'; i.alpha_mode = 'CHANNEL_PACKED'; return i
def tex_tol(C, al, h):                                               # kockánként új kép, mert a Cycles a régit gyorsítótárból venné
    for k, q in (('szin', np.dstack([C, np.ones_like(al)])), ('mag', np.dstack([h, h, h, al]))): i = uj_kep(k); i.pixels.foreach_set(q[::-1].astype(np.float32).reshape(-1)); i.update(); regi = SIK_N[k].image; SIK_N[k].image = i; bpy.data.images.remove(regi)

# ---------- hálók ----------
ZF = anat.smooth(np.array([[0, -2.40], [.38, -2.27], [.9, -2.42], [1.5, -2.76], [2.05, -3.12], [2.35, -3.33], [2.7, -3.50]]), 30); ZA = anat.smooth(np.array([[0, -4.41], [.5, -4.38], [1.0, -4.22], [1.5, -3.96], [2.0, -3.68], [2.35, -3.47], [2.7, -3.34]]), 30)
def ajakkep():
    """Az ajakpír maszkja képként a nyugalmi arc elölnézetére (x -3..3, y -5..-2), hogy a széle ne a háló felbontásán múljon."""
    y, x = np.mgrid[0:768, 0:1536]; x = np.abs(x / 1535 * 6 - 3); y = y / 767 * 3 - 5; d = np.minimum(np.interp(x, ZF[:, 0], ZF[:, 1]) - y, y - np.interp(x, ZA[:, 0], ZA[:, 1])); m = anat.sst(-.07 - .02 * x, .07 + .03 * x, d) * anat.sst(2.62, 2.0, x)
    i = bpy.data.images.new('ajak', 1536, 768, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.dstack([m, m, m, np.ones_like(m)]).astype(np.float32).reshape(-1)); i.update(); return i
def gyuruk():
    """Az ajakpír maszkja és az ajak menti koordináta az ICT hálójának gyűrűiből."""
    import collections; adj = collections.defaultdict(set); ec = collections.Counter()
    for i in ict.R['arc']:
        f = ict.F[i]
        for p, q in zip(f, f[1:] + f[:1]): adj[p].add(q); adj[q].add(p); ec[(min(p, q), max(p, q))] += 1
    V = ict.V0; R = {p: 0 for e, c in ec.items() if c == 1 for p in e if abs(V[p, 0]) < 3 and -4.6 < V[p, 1] < -2.2 and V[p, 2] > 9}; fr = list(R); k = 0
    while fr and k < 40:
        k += 1; n = []
        for p in fr:
            for q in adj[p]:
                if q not in R: R[q] = k; n.append(q)
        fr = n
    r = np.array([R.get(i, 40) for i in range(9409)], float); x = np.abs(V[:9409, 0]); y = V[:9409, 1]
    m = (r < 9) * 1.
    th = V[:9409, 0] * (1.15 - .10 * np.clip(np.abs(y + 3.4), 0, 1.2)); return m, np.stack([th, r * .12, np.zeros(9409)], 1), anat.sst(6.5, 3.5, r)
def fel(F): return [f for f in F if max(IV[i, 0] for i in f) <= 1e-6] if OLD else F
Fa = [f for i in ict.R['arc'] for f in [ict.F[i]] if -13.5 < IV[f, 1].mean() < 4.5 and IV[f, 2].mean() > 1.5]
Fgu = [f for i in ict.R['iny'] for f in [ict.F[i]] if ict.jw[f].mean() < .3 and IV[f, 2].mean() > 4.75]
def lingual(p): return abs(p[0]) < np.interp(p[2], [5, 7, 9, 9.6], [1.75, 1.55, 1.05, .4]) and p[2] < 9.7
Fgl = [f for i in ict.R['iny'] for f in [ict.F[i]] if ict.jw[f].mean() >= .3 and not lingual(IV[f].mean(0)) and IV[f, 2].mean() > 4.7]
Fte = [ict.F[i] for i in ict.R['fog']]; Fzs = [ict.F[i] for i in ict.R['zsak'] if IV[ict.F[i], 2].mean() > (5.2 if OLD else .5)]
tri = lambda F: np.array([(f[0], f[k], f[k + 1]) for f in F for k in range(1, len(f) - 1)]); Tgu, Tgl = tri(Fgu), tri(Fgl); Tfel = np.vstack([Tgu, te[ict.jw[te[:, 0]] < .5]]); Told = np.vstack([Tgu, Tgl, te])
Tzs = tri(Fzs); Tfal = np.vstack([t[IV[t][:, :, 0].max(1) <= 1e-6] for t in (Tgu, Tgl, Tzs)]); c = IV[te]; KOZEPFOG = te[(c[:, :, 0].min(1) > -.9) & (c[:, :, 0].max(1) <= 1e-3) & (c[:, :, 2].mean(1) > 9)]
Z = json.load(open(IDE + '/pozok.json', encoding='utf8')); aj, aju, belso = gyuruk(); V0 = ict.V0; pirossag = np.exp(-(((V0[:9409, 1] + .2) / 1.0) ** 2 + (V0[:9409, 0] / 1.3) ** 2)) * .55 + np.exp(-(((V0[:9409, 1] + 1.8) / 2.) ** 2 + ((np.abs(V0[:9409, 0]) - 5.2) / 2.) ** 2)) * .5 + np.exp(-(((V0[:9409, 1] + 6.4) / 1.) ** 2 + (V0[:9409, 0] / 1.6) ** 2)) * .35
if OLD:                                                             # a túlsó félből csak az látszik, amit a nyitott száj mutat: az ajak, a szájüreg és a fogkoronák
    Fa = [f for f in Fa if (aj[[q for q in f if q < 9409]].any() and (V0[f, 1].mean() < -2.6 or V0[f, 2].mean() < 10.4)) or ((-4.75 < V0[f, 1].mean() < -2.6) and V0[f, 2].mean() > 8 and np.abs(V0[f, 0]).max() < 3.2)]
    Fgu = [f for f in Fgu if V0[f, 1].mean() < -1.12]; Fte = [f for f in Fte if -5.15 < V0[f, 1].mean() < -1.75]; Fgl = [f for f in Fgl if not (V0[f, 1].mean() < -4.75 and V0[f, 2].mean() < 9.9 and np.abs(V0[f, 0].mean()) < 2.1)]
_o = np.full((240, 240), 99.); anat._low(np.stack([(V0[:, 0] + 3) * 40, (V0[:, 1] + 3) * 40, -V0[:, 2]], 1), tri(Fa), 240, 240, _o); _d = -_o[np.clip(((V0[:9409, 1] + 3) * 40).astype(int), 0, 239), np.clip(((V0[:9409, 0] + 3) * 40).astype(int), 0, 239)] - V0[:9409, 2]
orl = anat.sst(.25, .6, _d) * (np.abs(V0[:9409, 0]) < 1.7) * (V0[:9409, 1] > -1.7) * (V0[:9409, 1] < 1.5) * (V0[:9409, 2] > 8.5)       # az orrlyukak belseje
OB = {}
def egy(nev, F, anyag, sub, **kw): idx, F2 = resz(None, fel(F)); OB[nev] = (halo(nev, IV[idx], F2, anyag, sub, {'rest': V0[idx], **{k: v[idx] for k, v in kw.items()}}), idx)
teli = lambda a: np.concatenate([a, np.zeros((len(IV) - len(a),) + a.shape[1:])])
egy('arc', Fa, bor(), 2, ajak=teli(aj), belso=teli(belso), orl=teli(orl), pir=teli(pirossag), aju=teli(aju)); egy('felso', Fgu, iny(), 1); egy('also', Fgl, iny('iny2'), 1); egy('zsak', Fzs, iny('zsak', '#b5645f', '#9c5350', .06), 1)
fy = V0[:, 1]; nyak = np.where(ict.jw < .5, anat.sst(-2.7, -1.9, fy), anat.sst(-4.2, -5.0, fy)); egy('fog', Fte, foganyag(), 1, nyak=nyak)
NYF = anat.racs_lapok(anat.NA, anat.NK); ph = np.arange(anat.NK) / anat.NK * 2 * np.pi; dors = np.tile(anat.sst(-.15, .45, np.cos(ph)), anat.NA); perem = np.tile(np.exp(-((np.cos(ph) - .05) / .33) ** 2), anat.NA)
KW = dict(kozel=1. if not OLD else (.02 if arg.nyelv == 'vagott' else .55))
AJ = json.load(open(IDE + '/ajak.json', encoding='utf8'))
def allas(nev, q='pose'):
    if nev == 'rest': nev, q = 'm', 'pose'
    return np.array(Z[nev][q], float), AJ[nev].get(q, {})
nyel_o = None; din = {}
def kocka(v, w):
    if not OLD: k_ = 1 - .6 * min(w.get('kerek', 0.), 1.); bel.data.energy, nyf.data.energy = 2600 * k_, 3000 * k_                    # a kerekített, szűk nyílás mögött sötétebb van
    """Egy testtartás: minden háló és textúra frissítése."""
    global nyel_o; X = ict.poz(w, v[0]); [tol(o, X[i]) for o, i in OB.values()]
    H = anat.fel_terkep(X, Tfel); XM = anat.oldal_terkep(X, Told); ZL = anat.eleje_terkep(X, Told); P, UV = anat.nyelv(v, H, XM, ZL, **KW); P = P.reshape(-1, 3)
    if OLD and arg.nyelv == 'vagott': P[:, 0] = np.minimum(P[:, 0], -.002)
    if nyel_o is None:
        U = UV.reshape(-1, 2); uv = np.stack([U[:, 1], U[:, 0]], 1); hegy = anat.sst(.1, .8, U[:, 0]); nyel_o = halo('nyelv', P, NYF, nyelvanyag(), 1, {'hat': dors * (.35 + .65 * hegy), 'perem': perem, 'alul': (not OLD) * np.tile(anat.sst(-.25, -.75, np.cos(ph)), anat.NA) * anat.sst(3.9, 2.6, U[:, 0]), 'xk': (np.sin(ph)[None] * np.interp(U.reshape(anat.NA, anat.NK, 2)[:, 0, 0], [0, 1.2, 4], [.5, 1.5, 1.8])[:, None]).reshape(-1)}, uv=uv)
    else: tol(nyel_o, P)
    m = anat.metszet(ict, X, v, ZL)
    lp, lf = anat.lagyszaj(m, v)
    if not OLD: q = lp.copy(); q[:, 0] *= -1; lf = np.vstack([lf, lf[:, ::-1] + len(lp)]); lp = np.vstack([lp, q])
    if not OLD and nyel_o.name not in BE.objects: BE.objects.link(nyel_o); NYK.objects.link(nyel_o)
    if 'lagy' not in din: din['lagy'] = halo('lagy', lp, lf, iny('lagy', '#d3918a', '#c47d76', .03), 1, {'rest': lp})
    else: tol(din['lagy'], lp)
    if OLD:
        C, al, h = anat.fest(ict, X, v, m, True, KOZEPFOG); tex_tol(C, al, h); fp, ff, fc = anat.fal(ict, m, v, X, Tfal)
        if 'fal' in din: bpy.data.objects.remove(din['fal'], do_unlink=True)
        din['fal'] = halo('fal', fp, ff, din.setdefault('falanyag', szines('fal', .5, .22)), 0, {'szin': np.c_[[np.where(fc <= .04045, fc / 12.92, ((fc + .055) / 1.055) ** 2.4)][0], np.ones(len(fc))], 'rest': fp})
if OLD:
    s = np.array([[0, anat.KY - anat.KH / anat.KR, anat.KZ], [0, anat.KY - anat.KH / anat.KR, anat.KZ - anat.KW / anat.KR], [0, anat.KY, anat.KZ - anat.KW / anat.KR], [0, anat.KY, anat.KZ]]); halo('sik', s, [[0, 1, 2, 3]], sikanyag(), 0, uv=[[0, 0], [1, 0], [1, 1], [0, 1]])
elif True:
    hp = np.array([[-6, -9, .9], [6, -9, .9], [6, 3, .9], [-6, 3, .9]], float); a = Anyag('mely'); halo('mely', hp, [[0, 1, 2, 3]], a.set(szin=lin('#3a1418'), erdes=.9))

# ---------- fény, kamera ----------
from mathutils import Vector
def feny(hol, hova, meret, ero, szin=(1, 1, 1)):
    l = bpy.data.lights.new('f', 'AREA'); l.shape = 'DISK'; l.size = meret; l.energy = ero; l.color = szin; o = bpy.data.objects.new('f', l); KOL.objects.link(o); p = Vector(bl(np.array(hol, float))); o.location = p; o.rotation_euler = (Vector(bl(np.array(hova, float))) - p).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; return o
w = bpy.data.worlds.new('v'); sc.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (.95, .97, 1., 1.); b.inputs[1].default_value = .45
cam = bpy.data.cameras.new('k'); co = bpy.data.objects.new('k', cam); KOL.objects.link(co); sc.camera = co; cam.clip_end = 500
def kamera(cel, yaw, pitch, tav, mag):
    cel = np.array(cel, float); y, p = math.radians(yaw), math.radians(pitch); d = np.array([math.sin(y) * math.cos(p), math.sin(p), math.cos(y) * math.cos(p)]); e = Vector(bl(cel + d * tav)); co.location = e; co.rotation_euler = (Vector(bl(cel)) - e).to_track_quat('-Z', 'Y').to_euler(); cam.angle = 2 * math.atan(mag / 2 / tav)
if OLD:
    kamera((0, -4.55, 7.75), 90 - 11, 4, 70, 11.6); feny((26, 16, 20), (0, -4, 8), 14, 5200, (1, .97, .93)); feny((30, -12, 0), (0, -4, 7), 18, 2600, (.9, .95, 1)); feny((6, 12, 30), (0, -3, 10), 10, 1700, (1, .98, .95))
else:
    kamera((0, -3.76, 9.5), 0, 5, 70, 7.55); feny((-16, 15, 34), (0, -3, 10), 15, 4300, (1, .97, .93)); feny((20, 2, 30), (0, -3, 10), 18, 1500, (.92, .96, 1)); feny((0, -14, 30), (0, -4, 10), 12, 700, (1, .96, .94)); feny((0, -1.5, 46), (0, -3.6, 9), 7, 1500)
    BE = bpy.data.collections.new('belso'); [BE.objects.link(o) for k, (o, _) in OB.items() if k != 'arc']; bel = feny((0, -2.6, 46), (0, -3.6, 9), 6, 2600, (1, .97, .94)); bel.light_linking.receiver_collection = BE
    NYK = bpy.data.collections.new('csaknyelv'); nyf = feny((0, -4.6, 46), (0, -3.6, 9), 6, 3000, (1, .97, .95)); nyf.light_linking.receiver_collection = NYK       # a nyelv saját puha fénye, hogy a szájüregben is nyelvnek lássék
if arg.hatter: r.film_transparent = False; b.inputs[0].default_value = lin(arg.hatter)

from bpy_extras.object_utils import world_to_camera_view
bpy.context.view_layer.update(); SAROK = [[30, 90], [190, 90], [190, 250], [30, 250]]; sik4 = [[round(q.x, 5), round(1 - q.y, 5)] for q in (world_to_camera_view(sc, co, Vector(bl(np.array([0., b_, a_])))) for a_, b_ in anat.A(SAROK))]      # hova esik a képen a hangkepzes.js síkjának négy pontja: ezzel rajzol az app a kép fölé
os.makedirs(arg.ki, exist_ok=True); print('elokeszites %.1f s' % (time.time() - t0), 'bpy', bpy.app.version_string, 'mag', os.cpu_count(), flush=True)
if arg.klip:
    i, n = map(int, arg.resz.split('/')); K = idovonal.klip(arg.klip, allas, Z[arg.klip], arg.fps); egyedi, terkep = {}, []
    for k, (v, w_) in enumerate(K['kockak']): kulcs = repr((v.round(4).tolist(), sorted((a_, round(b_, 5)) for a_, b_ in w_.items()))); egyedi.setdefault(kulcs, (len(egyedi) + 1, v, w_)); terkep.append(egyedi[kulcs][0])     # az álló szakasz kockáit csak egyszer számoljuk
    todo = [(f'{arg.nezet}-{arg.klip}-{k:04d}', v, w_) for k, v, w_ in egyedi.values()][i::n]; json.dump({**{k: K[k] for k in ('fps', 'lepes', 'db', 'tartas')}, 'terkep': terkep, 'sarok': SAROK, 'sik4': sik4}, open(f'{arg.ki}/{arg.nezet}-{arg.klip}.json', 'w'))
else:
    i, n = map(int, arg.resz.split('/')); todo = [(f'{arg.nezet}-{p}', *allas(*p.split('.'))) for p in arg.poz.split(',')][i::n]
ido = []
for nev, v, w_ in todo:
    t = time.time(); kocka(v, w_); t1 = time.time(); r.filepath = os.path.abspath(f'{arg.ki}/{nev}.png'); bpy.ops.render.render(write_still=True); ido.append(time.time() - t); print(f'KOCKA {nev} geometria {t1 - t:.1f} s, osszesen {ido[-1]:.1f} s', flush=True)
print('ATLAG %.2f s / kocka, %d kocka' % (np.mean(ido), len(ido)))
