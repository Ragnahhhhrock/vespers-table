"""Download the 1909 Rider-Waite-Smith scans from Wikimedia Commons into scans/. Resumable; waits when rate limited."""
import json,urllib.request,urllib.parse,urllib.error,re,time,os
H={'User-Agent':'card-art-lookup/1.0'}
def get(u):
    for n in range(8):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code!=429: raise
            w=int(e.headers.get('retry-after') or 10)+5; print('429 wait',w,flush=True); time.sleep(w)
    raise SystemExit('still limited')
os.makedirs('scans',exist_ok=True); files={}; cont={}
while True:
    k=dict(action='query',generator='categorymembers',gcmtitle='Category:Rider-Waite tarot deck (Roses & Lilies)',gcmtype='file',gcmlimit=50,prop='imageinfo',iiprop='url',format='json',**cont)
    d=json.loads(get('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(k)))
    for p in d['query']['pages'].values():
        if 'imageinfo' in p: files[p['title'][5:]]=p['imageinfo'][0]['url'].split('?')[0]
    if 'continue' not in d: break
    cont=d['continue']; time.sleep(3)
json.dump(files,open('scans/files.json','w'),indent=1); print(len(files),flush=True)
for t,u in files.items():
    f='scans/'+re.sub(r'[^\w.-]+','_',t)
    if not os.path.exists(f):
        b=get(u); open(f+'.part','wb').write(b); os.rename(f+'.part',f); time.sleep(20)
print('done',flush=True)
