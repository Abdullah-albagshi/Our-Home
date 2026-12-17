"""Makes the iPhone launch splash images in public/splash (Warm theme background).

Run from the repo root: python3 scripts/make-splash.py (needs Pillow).
Keep SIZES in step with SPLASH_SCREENS in src/app/layout.tsx.
"""
from PIL import Image
src = Image.open('public/icon-512.png').convert('RGBA')
# Make the warm margin transparent so the tile sits on any background.
px = src.load()
for y in range(512):
    for x in range(512):
        r,g,b,a = px[x,y]
        if abs(r-250)+abs(g-245)+abs(b-238) < 30: px[x,y] = (0,0,0,0)
tile = src.crop((28,28,484,484))
SIZES = [(440,956,3),(430,932,3),(428,926,3),(420,912,3),(414,896,3),(414,896,2),(414,736,3),(402,874,3),(393,852,3),(390,844,3),(375,812,3),(375,667,2)]
BG = (250, 245, 238)  # Warm --background
for w,h,d in SIZES:
    W,H = w*d, h*d
    t = tile.resize((int(W*0.28),)*2, Image.LANCZOS)
    im = Image.new('RGB', (W, H), BG)
    im.paste(t, ((W - t.size[0]) // 2, (H - t.size[1]) // 2), t)
    im.save(f'public/splash/{W}x{H}.png')
