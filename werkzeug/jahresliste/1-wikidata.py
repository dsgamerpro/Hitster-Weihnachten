# Schritt 1: bekannte Songs mit Jahr, Interpret und Album aus Wikidata holen (rund 10 Minuten)
import json,sys,time,urllib.request,urllib.parse,os
from concurrent.futures import ThreadPoolExecutor
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'daten',''); os.makedirs(D,exist_ok=True)
def q(s,tries=4):
    for i in range(tries):
        try:
            r=urllib.request.Request('https://query.wikidata.org/sparql',data=urllib.parse.urlencode({'query':s}).encode(),headers={'User-Agent':'music-year-check/1.0','Accept':'application/sparql-results+json'})
            return json.load(urllib.request.urlopen(r,timeout=70))['results']['bindings']
        except Exception as e: err=str(e); time.sleep(5*(i+1))
    print('fehler',err,s[:200],flush=True); return []
K='VALUES ?k { wd:Q7366 wd:Q134556 wd:Q105543609 wd:Q207628 wd:Q55850593 wd:Q3302947 } ?i wdt:P31 ?k ; wdt:P175 ?x ; wdt:P577 ?d'
jobs=[('de%d'%y,'SELECT DISTINCT ?i WHERE { '+K+' . ?a schema:about ?i ; schema:isPartOf <https://de.wikipedia.org/> . FILTER(YEAR(?d)>=%d && YEAR(?d)<%d) }'%(y,z)) for y,z in ((1900,1965),(1965,1980),(1980,1990),(1990,2000),(2000,2010),(2010,2027))]
jobs+=[('sl%d'%y,'SELECT DISTINCT ?i WHERE { '+K+' ; wikibase:sitelinks ?s . FILTER(?s >= 5) FILTER(YEAR(?d)>=%d && YEAR(?d)<%d) }'%(y,z)) for y,z in ((1900,1965),(1965,1980),(1980,1990),(1990,2000),(2000,2010),(2010,2027))]
with ThreadPoolExecutor(3) as ex: res=list(ex.map(lambda j:(j[0],q(j[1])),jobs))
ids=set()
for n,r in res:
    print(n,len(r),flush=True); ids|={b['i']['value'].rsplit('/',1)[1] for b in r}
ids=sorted(ids,key=lambda x:int(x[1:])); json.dump(ids,open(D+'ids.json','w')); print('zusammen',len(ids),flush=True)
def chunk(L):
    v=' '.join('wd:'+x for x in L)
    a=q('SELECT ?i ?p ?v WHERE { VALUES ?i { '+v+' } VALUES (?p ?w) { (wdt:P577 "") (wdt:P436 "") (wdt:P4404 "") (wdt:P175 "") (wdt:P361 "") (wdt:P31 "") (wdt:P407 "") } ?i ?p ?v }')
    b=q('SELECT ?i ?l WHERE { VALUES ?i { '+v+' } ?i rdfs:label ?l . FILTER(LANG(?l) IN ("en","de","mul")) }')
    c=q('SELECT ?i ?x ?l WHERE { VALUES ?i { '+v+' } ?i wdt:P175 ?x . ?x rdfs:label ?l . FILTER(LANG(?l) IN ("en","de","mul")) }')
    d=q('SELECT ?i ?al ?d ?m WHERE { VALUES ?i { '+v+' } ?i wdt:P361 ?al . ?al wdt:P577 ?d . OPTIONAL { ?al wdt:P436 ?m } }')
    return a,b,c,d
parts=[ids[i:i+300] for i in range(0,len(ids),300)]
E={}
def put(r):
    a,b,c,d=r; s=lambda x:x['value'].rsplit('/',1)[-1] if x['type']=='uri' else x['value']
    for x in a: e=E.setdefault(s(x['i']),{}); e.setdefault(s(x['p']),[]); (s(x['v']) not in e[s(x['p'])]) and e[s(x['p'])].append(s(x['v']))
    for x in b: e=E.setdefault(s(x['i']),{}); e.setdefault('t',[]); (s(x['l']) not in e['t']) and e['t'].append(s(x['l']))
    for x in c: e=E.setdefault(s(x['i']),{}); e.setdefault('a',[]); (s(x['l']) not in e['a']) and e['a'].append(s(x['l']))
    for x in d: e=E.setdefault(s(x['i']),{}); e.setdefault('alb',[]).append([s(x['al']),s(x['d'])[:10],s(x['m']) if 'm' in x else ''])
with ThreadPoolExecutor(3) as ex:
    for n,r in enumerate(ex.map(chunk,parts)):
        put(r)
        if n%10==9: print(n+1,'von',len(parts),flush=True)
json.dump(E,open(D+'wd.json','w')); print('fertig',len(E),'mit RG',sum('P436' in e for e in E.values()),'mit Aufnahme',sum('P4404' in e for e in E.values()))
