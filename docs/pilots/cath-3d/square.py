"""Crop the rasterised drawing to the figure and put it on a white 1024 px square for the generator."""
import sys
from PIL import Image
raw, out = sys.argv[1], sys.argv[2]
im = Image.open(raw).convert('RGBA'); c = im.crop(im.getbbox()); c.save(out + '/apose-crop.png')
N = 1024; sc = min(900 / c.height, 900 / c.width)
r = c.resize((round(c.width * sc), round(c.height * sc)), Image.LANCZOS)
bg = Image.new('RGBA', (N, N), (255, 255, 255, 255)); bg.alpha_composite(r, ((N - r.width) // 2, (N - r.height) // 2))
bg.convert('RGB').save(out + '/apose-sq.png'); print('figure', c.size)
