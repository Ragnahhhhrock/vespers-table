"""Crop and resize scans/ into public/assets/cards/<card id>.jpg. Run from the repo root."""
import json,re,os
from PIL import Image
cs=json.load(open('public/data/cards.json')); fs=os.listdir('scans'); R={'wands':'Wands','cups':'Cups','swords':'Swords','pentacles':'Pentacles'}; miss=[]
for c in cs:
    pat=(r'_-_%02d_'%c['number']) if c['arcana']=='major' else r'_-_%s_%02d\.'%(R[c['suit']],c['number'])
    m=[f for f in fs if re.search(pat,f) and not f.endswith('.part')]
    if len(m)!=1: miss.append(c['id']); continue
    im=Image.open('scans/'+m[0]).convert('RGB'); w,h=im.size; m2=round(w*.012); im=im.crop((m2,m2,w-m2,h-m2)).resize((496,877),Image.LANCZOS); im.save('public/assets/cards/%s.jpg'%c['id'],quality=82,optimize=True,progressive=True)
print('missing',len(miss),miss[:80])
