"""Prepare the 78 card images. Run from the repo root:

    git clone --depth 1 https://github.com/TaroSchenker/tarot-card-data
    python3 tools/build_cards.py tarot-card-data/images

The source images are public domain scans of the 1909 deck with a black frame, which is cropped off here.
"""
import json, os, re, sys
from PIL import Image
src = sys.argv[1]; files = os.listdir(src); out = 'public/assets/cards'
for c in json.load(open('public/data/cards.json')):
    pat = r'^%02d-' % c['number'] if c['arcana'] == 'major' else r'^%s%02d\.' % (c['suit'].title(), c['number'])
    match = [f for f in files if re.search(pat, f)]
    assert len(match) == 1, (c['id'], match)
    im = Image.open(os.path.join(src, match[0])).convert('RGB'); w, h = im.size; m = round(w * 0.028)
    im.crop((m, m, w - m, h - m)).resize((496, 877), Image.LANCZOS).save(f"{out}/{c['id']}.jpg", quality=80, optimize=True, progressive=True)
print('78 cards')
