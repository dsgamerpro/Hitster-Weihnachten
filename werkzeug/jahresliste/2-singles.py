# Schritt 2: dieselben Singles und Alben bei MusicBrainz nachschlagen, 100 auf einmal, höchstens eine Anfrage pro Sekunde
import json,sys,time,urllib.request,urllib.parse,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'daten',''); os.makedirs(D,exist_ok=True)
E=json.load(open(D+'wd.json'))
rg=set()
for e in E.values():
    rg|=set(e.get('P436',[])); rg|={x[2] for x in e.get('alb',[]) if x[2]}
print('Singles und Alben',len(rg),flush=True)
def get(kind,q):
    data=urllib.parse.urlencode({'query':q,'fmt':'json','limit':100})
    for i in range(80):
        t0=time.time()
        try: r=json.load(urllib.request.urlopen(urllib.request.Request('https://musicbrainz.org/ws/2/%s?%s'%(kind,data),headers={'User-Agent':'music-year-check/1.0'}),timeout=40)); time.sleep(max(0,1.1-(time.time()-t0))); return r
        except Exception as e: err=str(e); time.sleep(1.3)
    print('fehler',err,flush=True); return {}
for kind,field,ids,f in (('release-group','rgid',sorted(rg),'rg.json'),):
    out=json.load(open(D+f)) if os.path.exists(D+f) else {}
    todo=[x for x in ids if x not in out]
    for i in range(0,len(todo),100):
        L=todo[i:i+100]; r=get(kind,field+':('+' OR '.join(L)+')')
        for x in r.get(kind+'s',[]): out[x['id']]={'t':x['title'],'d':x.get('first-release-date',''),'a':[c['name'] for c in x.get('artist-credit',[]) if isinstance(c,dict)],'p':x.get('primary-type',''),'s':x.get('secondary-types',[]),'n':x.get('count') or len(x.get('releases',[]))}
        if r:
            for x in L: out.setdefault(x,None)
        if (i//100)%10==9: json.dump(out,open(D+f,'w')); print(kind,i+100,'von',len(todo),flush=True)
    json.dump(out,open(D+f,'w')); print(kind,'fertig',len(out),'ohne',sum(v is None for v in out.values()),flush=True)
