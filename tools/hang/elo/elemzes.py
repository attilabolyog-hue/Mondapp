# Ideiglenes: mi van a modell gráfjaiban, melyik művelethez mennyi súly tartozik.
import sys, collections, onnx, numpy as np
from onnx import numpy_helper as nh
for f in ['duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder']:
    m = onnx.load(f'{sys.argv[1]}/onnx/{f}.onnx'); g = m.graph; init = {i.name: i for i in g.initializer}
    print('=====', f, 'opset', [(o.domain, o.version) for o in m.opset_import], 'ops', collections.Counter(n.op_type for n in g.node).most_common(40))
    print('in', [(i.name, [d.dim_param or d.dim_value for d in i.type.tensor_type.shape.dim]) for i in g.input], 'out', [(i.name, [d.dim_param or d.dim_value for d in i.type.tensor_type.shape.dim]) for i in g.output])
    use = collections.defaultdict(list)
    for n in g.node:
        for k, i in enumerate(n.input):
            if i in init: use[i].append((n, k))
        if n.op_type == 'Constant':
            a = n.attribute[0].t; s = int(np.prod(a.dims)) if a.dims else 1
            if s > 5000: print('  nagy állandó csomópont', n.output[0], list(a.dims))
    agg = collections.Counter(); shapes = collections.Counter()
    for k, i in init.items():
        s = int(np.prod(i.dims)) if i.dims else 1
        for n, p in use[k][:1]:
            at = {a.name: onnx.helper.get_attribute_value(a) for a in n.attribute}
            t = n.op_type + (f" k{at.get('kernel_shape')} g{at.get('group')} d{at.get('dilations')} p{at.get('pads')}" if n.op_type.startswith('Conv') else '')
            agg[n.op_type] += s; shapes[(t, p, tuple(i.dims), i.data_type)] += 1
        if not use[k]: agg['-'] += s
    print('súlyok', agg.most_common()); 
    for k, c in sorted(shapes.items(), key=lambda q: -np.prod(q[0][2]) * q[1] if q[0][2] else 0)[:45]: print('  ', c, 'x', k)
    if f == 'vector_estimator':
        for n in g.node[:140]: print('   ', n.op_type, n.name[-70:], [q[-45:] for q in n.input], '->', [q[-45:] for q in n.output])
