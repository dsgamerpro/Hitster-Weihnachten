# Schritt 5: Gegenprobe zu jedem Eintrag der Liste: Gibt es denselben Song vom selben Interpreten schon bis zu drei Jahre früher?
import json,sys,time,urllib.request,urllib.parse,os,re,unicodedata
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'daten','')
def norm(s):
    s=unicodedata.normalize('NFKD',(s or '').lower().replace('ß','ss').replace('&',' and ')); s=''.join(c for c in s if not unicodedata.combining(c)); s=re.sub(r"['’`´]",'',s); return re.sub(r'[\W_]+',' ',s).strip()
def base(t):
    d=re.sub(r'\s+[-–—]\s+.*$','',t); b=re.sub(r'\s*[(\[][^)\]]*[)\]]','',d).strip(); return b or d.strip() or t.strip()
V=re.compile(r"\b(live|remix|rmx|karaoke|cover|tribute|instrumental|re-?record(ed|ing)?|acoustic|unplugged|demo|medley|mix|session|rehearsal|bootleg|alternate|outtake|take \d+)\b",re.I)
P=[l.rstrip('\n').split('\t') for l in open(D+'pruefliste.txt',encoding='utf-8') if l.count('\t')==3]
weit=len(sys.argv)>1 # zweiter Durchgang: alles, was mehr als drei Jahre älter ist. Dann war der Eintrag wohl eine Live-Single oder Neuaufnahme
span=lambda y: (1900,int(y)-4) if weit else (int(y)-3,int(y)-1)
f=D+('frueher-weit.json' if weit else 'frueher.json'); out=json.load(open(f)) if os.path.exists(f) else {}
L=[p for p in P if p[0] not in out]; print('zu prüfen',len(P),'offen',len(L),flush=True)
luc=lambda s: re.sub(r'(["\\])',r'\\\1',s); ok=bad=0
def get(q):
    global ok,bad
    u='https://musicbrainz.org/ws/2/recording?'+urllib.parse.urlencode({'query':q,'fmt':'json','limit':100}); err=''
    for i in range(80):
        try: r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'music-year-check/1.0'}),timeout=40)); ok+=1; return r
        except Exception as e: err=str(e); bad+=1; time.sleep(1.2)
    print('fehler',err,flush=True); return None
N=50
for i in range(0,len(L),N):
    B=L[i:i+N]; t0=time.time()
    r=get(' OR '.join(f'(recording:"{luc(base(t))}" AND artist:"{luc(a)}" AND firstreleasedate:[{span(y)[0]} TO {span(y)[1]}])' for _,t,a,y in B))
    if r is None: continue
    H={p[0]:{} for p in B}
    for x in r.get('recordings',[]):
        if V.search(x.get('disambiguation') or '') or V.search(x['title'][len(base(x['title'])):]) or x.get('video'): continue
        A=[norm(c['name']) for c in x.get('artist-credit',[]) if isinstance(c,dict)]; d=(x.get('first-release-date') or '')[:4]
        if not d.isdigit(): continue
        n=sum(1 for z in x.get('releases',[]) if (z.get('date') or '')[:4]==d and z.get('status') in (None,'Official') and not any(k.lower() in ('compilation','live','remix','dj-mix','mixtape/street') for k in (z.get('release-group') or {}).get('secondary-types') or []))
        if not n: continue
        for q,t,a,y in B:
            if norm(base(x['title']))==norm(base(t)) and norm(a) in A and span(y)[0]<=int(d)<=span(y)[1]: H[q][d]=H[q].get(d,0)+n
    if r.get('count',0)>100: print('voll',r['count'],flush=True)
    for q in H: out[q]=sorted([int(d),n] for d,n in H[q].items())
    if (i//N)%10==9: json.dump(out,open(f,'w')); print(i+N,'von',len(L),'gelungen',ok,'abgewiesen',bad,'mit früherer Fassung',sum(bool(v) for v in out.values()),flush=True)
    time.sleep(max(0,1.1-(time.time()-t0)))
json.dump(out,open(f,'w')); print('fertig',len(out),'mit früherer Fassung',sum(bool(v) for v in out.values()),flush=True)
