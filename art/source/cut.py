# Cuts the Kling sheets into one transparent .webp per sticker. Run in this folder: python cut.py (needs Pillow and numpy)
import numpy as np
from PIL import Image

SHEETS = {
    'skills': (4, 176, 'ks gs ws lp fm to eb gt hs sp jd pu lc dn ink crown'),
    'bonuses': (3, 176, 'ec nh ss ir er sd ea pm reroll'),
    'bosses': (3, 288, 'short strict big closed unpaid happy sad trophy sleep'),
}
for sheet, (n, size, names) in SHEETS.items():
    im = np.asarray(Image.open(sheet + '.webp').convert('RGB')).astype(float)
    cell = im.shape[0] / n
    for i, name in enumerate(names.split()):
        x, y = int(i % n * cell), int(i // n * cell)
        c = im[y:y + int(cell), x:x + int(cell)]
        ground = np.median(c[:12].reshape(-1, 3), axis=0)
        # How magenta a pixel is: 0 for the white border and everything inside it, 1 for the background
        magenta = np.clip((np.minimum(c[..., 0], c[..., 2]) - c[..., 1]) / (min(ground[0], ground[2]) - ground[1]), 0, 1)
        alpha = 1 - np.clip((magenta - .12) / .7, 0, 1)
        solid = alpha[..., None]
        color = np.where(solid > .02, (c - (1 - solid) * ground) / np.maximum(solid, .02), 255)
        out = Image.fromarray(np.dstack([np.clip(color, 0, 255), alpha * 255]).astype('uint8'))
        box = Image.fromarray(((alpha > .5) * 255).astype('uint8')).getbbox()
        box = (box[0] - 3, box[1] - 3, box[2] + 3, box[3] + 3)
        side = max(box[2] - box[0], box[3] - box[1])
        square = Image.new('RGBA', (side, side), (255, 255, 255, 0))
        cut = out.crop(box)
        square.paste(cut, ((side - cut.width) // 2, (side - cut.height) // 2))
        # Resize with the color weighted by alpha, or the edges turn gray
        square.convert('RGBa').resize((size, size), Image.LANCZOS).convert('RGBA').save(f'../{name}.webp', quality=88, method=6)
