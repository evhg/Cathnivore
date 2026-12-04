# Plan item 827: mean luminance of each projected road spot (cathode-827-measure.mjs); the lamp pool must lead.
import json, sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
d = json.load(open(sys.argv[2]))
k = d['dpr']
px = im.load()
res = []
for s in d['spots']:
    if s.get('x') is None: continue
    cx, cy, rx = s['x'] * k, s['y'] * k, max(2, s['rx'] * k)
    ry = max(1, s['ry'] * k)  # the disc's projected depth on the ground
    tot = n = 0
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if 0 <= x < im.width and 0 <= y < im.height and ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                r, g, b = px[x, y]
                tot += 0.2126 * r + 0.7152 * g + 0.0722 * b; n += 1
    if n: res.append((tot / n, s['id'], round(s['x']), round(s['y'])))
res.sort(reverse=True)
for r in res[:8]: print('%.1f %s at %d,%d' % r)
pool = [r for r in res if r[1] == 'pool']
print('pool rank', res.index(pool[0]) + 1 if pool else None, 'of', len(res))
