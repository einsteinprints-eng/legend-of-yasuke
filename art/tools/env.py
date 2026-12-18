# Cuts the environment pack (art/env) into pre-scaled pieces for the game: art/env.json
import json, base64, io, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
E = os.path.join(D, 'env')
def url(im, fmt='PNG', q=88):
    b = io.BytesIO()
    if fmt == 'JPEG': im.convert('RGB').save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    else: im.save(b, 'PNG', optimize=True)
    return 'data:image/%s;base64,' % fmt.lower() + base64.b64encode(b.getvalue()).decode()
def scaled(im, box, k):
    c = im.crop(box)
    return c.resize((max(1, round(c.width * k)), max(1, round(c.height * k))), Image.LANCZOS)
def clean(im):  # hard alpha edge for crisp sprites
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255 if a >= 110 else 0)
    return im
out = {}
bg = Image.open(os.path.join(E, 'bg01_burning_terraces.png')).convert('RGB').resize((1088, 612), Image.LANCZOS)
out['bg1'] = {'src': url(bg, 'JPEG'), 'w': 1088, 'h': 612}
def add(name, file, box, k, erase=None):
    im = Image.open(os.path.join(E, file)).convert('RGBA')
    if erase:
        im = im.copy(); im.paste((0, 0, 0, 0), erase)
    s = clean(scaled(im, box, k))
    out[name] = {'src': url(s), 'w': s.width, 'h': s.height}
    return s
add('moss', 'mossy_ledge.png', (17, 272, 426, 398), 0.44)
CWBOX = (73, 49, 321, 378)
for nm, k in (('cwS', 0.56), ('cwL', 1.0)):
    add(nm, 'counterweight.png', CWBOX, k, erase=(222, 146, 322, 378))
    add(nm + 'w', 'counterweight.png', (225, 224, 321, 367), k)
add('lift', 'lift_deck.png', (67, 236, 370, 391), 0.51)
add('door', 'shrine_door.png', (8, 52, 403, 386), 0.66)
add('bridge', 'rope_bridge.png', (27, 200, 419, 374), 0.6)
bg = Image.open(os.path.join(E, 'bg02_flooded_foundry.png')).convert('RGB').resize((1088, 612), Image.LANCZOS)
out['bg2'] = {'src': url(bg, 'JPEG'), 'w': 1088, 'h': 612}
add('gantry', 'iron_gantry.png', (7, 105, 407, 381), 0.6)
for i, f in ((3, 'bg03_paper_shrine'), (4, 'bg04_thunder_causeway'), (5, 'bg05_bell_tower_prison'), (6, 'bg06_sky_shrine'), (7, 'bg07_storm_altar'), (8, 'bg08_raven_gate')):
    bg = Image.open(os.path.join(E, f + '.png')).convert('RGB').resize((1088, 612), Image.LANCZOS)
    out['bg%d' % i] = {'src': url(bg, 'JPEG', 84), 'w': 1088, 'h': 612}
add('frost', 'frosted_ledge.png', (30, 248, 414, 385), 0.5)
add('altar', 'altar_platform.png', (0, 234, 450, 385), 0.5)
json.dump(out, open(os.path.join(D, 'env.json'), 'w'))
print({k: (v['w'], v['h'], len(v['src'])) for k, v in out.items()})
