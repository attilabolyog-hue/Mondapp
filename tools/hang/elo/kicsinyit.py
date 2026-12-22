# A nyílt Supertonic 3 modellből (OpenRAIL-M) telefonra való, kicsi változatot készít: csak az F3 hang, csak a latin betűk, 4 vagy 8 bites súlyok.
# python kicsinyit.py <eredeti mappa> <kimenet> <vector_estimator bit> <vocoder bit> <text_encoder bit>      bit: 4 | 8 | 32 (eredeti)
import json, sys
from pathlib import Path
import numpy as np, onnx
from onnx import helper as H, numpy_helper as nh, TensorProto as TP
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer, DefaultWeightOnlyQuantConfig

src, out, bits = Path(sys.argv[1]), Path(sys.argv[2]), dict(zip(('vector_estimator', 'vocoder', 'text_encoder'), map(int, sys.argv[3:6])))
out.mkdir(parents=True, exist_ok=True)

# Betűkészlet: a kódponthoz a modell sorszáma tartozik; csak a latin betűk, ékezetek és írásjelek sorait tartja meg, a szöveg betuk.txt-beli helye lesz az új sorszám.
idx = json.loads((src / 'onnx/unicode_indexer.json').read_text())
chars = [c for c in [*range(0x20, 0x180), *range(0x300, 0x370), *range(0x2010, 0x2060)] if c < len(idx) and idx[c] >= 0]
rows = np.array([idx[c] for c in chars]); (out / 'betuk.txt').write_text(''.join(map(chr, chars)), encoding='utf-8')
st = json.loads((src / 'voice_styles/F3.json').read_text())
np.concatenate([np.array(st[k]['data'], '<f4').ravel() for k in ('style_ttl', 'style_dp')]).tofile(out / 'hang.bin')   # 50×256, aztán 8×16 lebegőpontos szám

for f in ('duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'):
    m = onnx.load(src / f'onnx/{f}.onnx'); g = m.graph; b = bits.get(f, 32); init = {i.name: i for i in g.initializer}; new, drop, k = [], set(), 0
    for n in g.node:
        a = {x.name: H.get_attribute_value(x) for x in n.attribute}
        if n.op_type == 'Gather' and n.input[0] in init and init[n.input[0]].dims[0] > 8000: init[n.input[0]].CopyFrom(nh.from_array(nh.to_array(init[n.input[0]])[rows], n.input[0]))
        if b < 32 and n.op_type == 'Conv' and n.input[1] in init and np.prod(init[n.input[1]].dims) > 50000:
            w = nh.to_array(init[n.input[1]]); k += 1; p = f'kicsi{k}'
            if a['kernel_shape'] == [1] and a.get('group', 1) == 1:   # 1 széles konvolúció = mátrixszorzás, azt lehet 4 bitre tömöríteni
                g.initializer.append(nh.from_array(w[:, :, 0].T.copy(), p + 'w')); drop.add(n.input[1])
                new += [H.make_node('Transpose', [n.input[0]], [p + 'a'], p + 'a', perm=[0, 2, 1]), H.make_node('MatMul', [p + 'a', p + 'w'], [p + 'b'], p + 'b')]
                if len(n.input) > 2: new.append(H.make_node('Add', [p + 'b', n.input[2]], [p + 'c'], p + 'c'))
                new.append(H.make_node('Transpose', [p + ('c' if len(n.input) > 2 else 'b')], [n.output[0]], p + 'd', perm=[0, 2, 1])); continue
            s = np.maximum(np.abs(w).max(axis=(1, 2)), 1e-9) / 127   # szélesebb konvolúció: 8 bit, csatornánként
            g.initializer.extend([nh.from_array(np.clip(np.round(w / s[:, None, None]), -127, 127).astype(np.int8), p + 'w'), nh.from_array(s.astype(np.float32), p + 's'), nh.from_array(np.zeros(len(s), np.int8), p + 'z')])
            drop.add(n.input[1]); new.append(H.make_node('DequantizeLinear', [p + 'w', p + 's', p + 'z'], [p + 'f'], p + 'f', axis=0)); n.input[1] = p + 'f'
        new.append(n)
    del g.node[:]; g.node.extend(new)
    keep = [i for i in g.initializer if i.name not in drop]; del g.initializer[:]; g.initializer.extend(keep); del g.value_info[:]
    if b < 32:
        q = MatMulNBitsQuantizer(m, algo_config=DefaultWeightOnlyQuantConfig(block_size=32 if b == 4 else 128, is_symmetric=b == 8, accuracy_level=4, bits=b)); q.process(); m = q.model.model
    onnx.save(m, out / f'{f}.onnx'); print(f, b, 'bit', round((out / f'{f}.onnx').stat().st_size / 1e6, 1), 'MB', flush=True)
print('összesen', round(sum(x.stat().st_size for x in out.iterdir()) / 1e6, 1), 'MB,', len(chars), 'betű')
