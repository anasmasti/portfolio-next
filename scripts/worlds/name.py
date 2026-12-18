"""Writes the approved Muzvn00 wordmark as flat SVG letters for the entrance.

blender --factory-startup -b -P scripts/worlds/name.py -- <baked name.glb> <out.json>
"""
import bpy, json, sys
import numpy as np

src, out = sys.argv[sys.argv.index('--') + 1:]
W = 7000  # pixels across the whole name
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o = next(o for o in bpy.data.objects if o.type == 'MESH'); me = o.data; me.calc_loop_triangles()
co = np.array([(o.matrix_world @ v.co)[:] for v in me.vertices])[:, (0, 2)]
tri = np.array([t.vertices[:] for t in me.loop_triangles])
top, pad = co[:, 1].max(), 30
px = np.stack([(co[:, 0] + .5) * W + pad, (top - co[:, 1]) * W + pad], 1)
H = int(px[:, 1].max()) + pad
mask = np.zeros((H, W + 2 * pad), np.float32)
for a, b, c in px[tri]:
    x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
    area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if abs(area) < 1e-9: continue
    y, x = np.mgrid[y0:y1, x0:x1]
    w = [((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / area for p, q in ((a, b), (b, c), (c, a))]
    mask[y0:y1, x0:x1][np.minimum(np.minimum(w[0], w[1]), w[2]) >= -1e-6] = 1
k = np.exp(-np.linspace(-2, 2, 13) ** 2); k /= k.sum()
for ax in (0, 1): mask = np.apply_along_axis(np.convolve, ax, mask, k, 'same')


def contours(m):
    """Marching squares at one half, joined into closed loops."""
    on, go = m > .5, {}
    def cut(y0, x0, y1, x1):
        t = (.5 - m[y0, x0]) / (m[y1, x1] - m[y0, x0]); return (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
    edge = on[:-1, :-1].astype(int) + on[:-1, 1:] * 2 + on[1:, 1:] * 4 + on[1:, :-1] * 8
    table = {1: 'LT', 2: 'TR', 3: 'LR', 4: 'RB', 5: 'LTRB', 6: 'TB', 7: 'LB', 8: 'BL', 9: 'BT', 10: 'TRBL', 11: 'BR', 12: 'RL', 13: 'RT', 14: 'TL'}
    for y, x in zip(*np.nonzero((edge > 0) & (edge < 15))):
        key = {'T': (y, x, 0), 'B': (y + 1, x, 0), 'L': (y, x, 1), 'R': (y, x + 1, 1)}
        s = table[edge[y, x]]
        for a, b in zip(s[::2], s[1::2]): go[key[a]] = key[b]
    loops = []
    while go:
        k0 = next(iter(go)); q, pts = k0, []
        while q in go:
            pts.append(cut(q[0], q[1], q[0] + q[2], q[1] + 1 - q[2])); q = go.pop(q)
        loops.append(np.array(pts))
    return loops


def thin(p, tol):
    """Douglas-Peucker on an open run."""
    if len(p) < 3: return p
    d = p[-1] - p[0]; n = np.hypot(*d) or 1
    far = np.abs((p[:, 0] - p[0, 0]) * d[1] - (p[:, 1] - p[0, 1]) * d[0]) / n if n > 1e-6 else np.hypot(*(p - p[0]).T)
    i = int(far.argmax())
    return np.array([p[0], p[-1]]) if far[i] < tol else np.vstack([thin(p[:i + 1], tol)[:-1], thin(p[i:], tol)])


letters = {}
loops = [l for l in contours(mask) if len(l) > 60]
area = lambda p: .5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
outer = sorted([l for l in loops if np.ptp(l[:, 1]) > H * .5], key=lambda l: l[:, 0].min())
# The seven tall outlines are the letters, what lies inside one belongs to it.
heads = [l for l in outer if not any(l is not m and m[:, 0].min() < l[:, 0].min() and m[:, 0].max() > l[:, 0].max() for m in outer)]
unit = 1000 / W
result = []
for head in heads:
    x0, x1 = head[:, 0].min(), head[:, 0].max()
    d = ''
    for l in loops:
        if l[:, 0].min() < x0 - 1 or l[:, 0].max() > x1 + 1: continue
        half = len(l) // 2; p = np.vstack([thin(l[:half + 1], 1.6)[:-1], thin(np.vstack([l[half:], l[:1]]), 1.6)[:-1]])
        p = (p - [x0, pad]) * unit; d += 'M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in p) + 'Z'
    result.append({'x': round((x0 - pad) * unit, 1), 'width': round((x1 - x0) * unit, 1), 'path': d})
json.dump({'height': round((H - 2 * pad) * unit, 1), 'letters': result}, open(out, 'w'))
print('Saved', len(result), 'letters', [(r['x'], r['width'], len(r['path'])) for r in result])
