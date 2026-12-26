# Schritt 3: zu jeder Single die Aufnahme selbst: Wann ist sie zum ersten Mal erschienen, egal worauf? (rund 60 Minuten)
# Mit einem beliebigen Zusatz aufgerufen: zweiter Durchgang für alles, was beim ersten Mal leer blieb
import json,sys,time,urllib.request,urllib.parse,os,re,unicodedata
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'daten','')
E=json.load(open(D+'wd.json')); R=json.load(open(D+'rg.json'))
def norm(s):
    s=unicodedata.normalize('NFKD',(s or '').lower().replace('ß','ss').replace('&',' and ')); s=''.join(c for c in s if not unicodedata.combining(c)); s=re.sub(r"['’`´]",'',s); return re.sub(r'[\W_]+',' ',s).strip()
def base(t):
    d=re.sub(r'\s+[-–—]\s+.*$','',t); b=re.sub(r'\s*[(\[][^)\]]*[)\]]','',d).strip(); return b or d.strip() or t.strip()
todo={}
for e in E.values():
    T={norm(base(t)) for t in e.get('t',[])}|{norm(t) for t in e.get('t',[])}
    for g in e.get('P436',[]):
        r=R.get(g)
        if not r or r['p'] not in ('Single','EP'): continue
        parts=[r['t']]+re.split(r'\s+/\s+|\s*;\s*',r['t'])
        t=next((p for p in parts if norm(base(p)) in T or norm(p) in T),None)
        if t: todo[g]=base(t)
f=D+'rec2.json'; out=json.load(open(f)) if os.path.exists(f) else {}
zwei=len(sys.argv)>1 # zweiter Durchgang: Pakete, die über 100 Treffer hatten, noch einmal in klein
L=[(g,t) for g,t in sorted(todo.items()) if (g not in out or (zwei and not out[g]))]
print('Singles',len(todo),'offen',len(L),flush=True)
luc=lambda s: re.sub(r'(["\\])',r'\\\1',s)
ok=bad=0
def get(q):
    global ok,bad
    u='https://musicbrainz.org/ws/2/recording?'+urllib.parse.urlencode({'query':q,'fmt':'json','limit':100})
    for i in range(80):
        try: r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'music-year-check/1.0'}),timeout=40)); ok+=1; return r
        except Exception as e: err=str(e); bad+=1; time.sleep(1.2)
    print('fehler',err,flush=True); return None
N=4 if zwei else 20
for i in range(0,len(L),N):
    P=L[i:i+N]; t0=time.time()
    r=get(' OR '.join(f'(rgid:{g} AND recording:"{luc(t)}")' for g,t in P))
    if r is None: continue
    for g,_ in P: out[g]=[]
    want=dict(P)
    for x in r.get('recordings',[]):
        Y={}
        for z in x.get('releases',[]):
            d=(z.get('date') or '')[:4]
            if not d.isdigit(): continue
            rg=z.get('release-group') or {}; samp=any(k.lower() in ('compilation','live','remix','dj-mix','mixtape/street') for k in rg.get('secondary-types') or [])
            c=Y.setdefault(d,[0,0]); c[0]+=1; c[1]|=(not samp and z.get('status') in (None,'Official'))
        for g in {(z.get('release-group') or {}).get('id') for z in x.get('releases',[])}&set(want):
            out[g].append({'t':x['title'],'f':x.get('first-release-date',''),'x':x.get('disambiguation',''),'a':[c['name'] for c in x.get('artist-credit',[]) if isinstance(c,dict)],'y':Y,'v':bool(x.get('video')),'voll':r.get('count',0)>100})
    if (i//N)%10==9: json.dump(out,open(f,'w')); print(i+N,'von',len(L),'gelungen',ok,'abgewiesen',bad,flush=True)
    time.sleep(max(0,1.1-(time.time()-t0)))
json.dump(out,open(f,'w')); print('fertig',len(out),'leer',sum(not v for v in out.values()),flush=True)
