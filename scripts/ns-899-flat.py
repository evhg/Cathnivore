# Plan item 899: the largest flat-colour window in a street shot. Slides a 200x200 CSS px window (stride 10) over the
# frame and reports the lowest colour spread found (per-channel std dev, 0-255); a window counts as one flat colour
# when its spread is under 4. Usage: python3 -I scripts/ns-899-flat.py <shot.png> [dsf=2]
import sys
import numpy as np
from PIL import Image
path = sys.argv[1]
dsf = int(sys.argv[2]) if len(sys.argv) > 2 else 2
im = Image.open(path).convert('RGB')
im = im.resize((im.width // dsf, im.height // dsf), Image.BILINEAR)
a = np.asarray(im).astype(np.float64)
H, W, _ = a.shape
best = (1e9, None)
flat = 0
for y in range(0, H - 200 + 1, 10):
    for x in range(0, W - 200 + 1, 10):
        s = a[y:y + 200, x:x + 200].reshape(-1, 3).std(axis=0).max()
        if s < best[0]: best = (s, (x, y))
        if s < 4: flat += 1
print(f'{path}: {W}x{H} CSS px, least varied 200x200 window spread {best[0]:.1f} at {best[1]}, flat windows {flat}')
