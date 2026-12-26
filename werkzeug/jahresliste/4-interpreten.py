# Schritt 4: Geburts- und Gründungsjahre der Interpreten aus Wikidata. Vorher kann es keinen Song von ihnen geben
import json,os,time,urllib.request,urllib.parse
from concurrent.futures import ThreadPoolExecutor
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'daten','')
E=json.load(open(D+'wd.json')); ids=sorted({a for e in E.values() for a in e.get('P175',[])}); print(len(ids),'Interpreten',flush=True)
def q(s):
    for i in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql',data=urllib.parse.urlencode({'query':s}).encode(),headers={'User-Agent':'music-year-check/1.0','Accept':'application/sparql-results+json'}),timeout=60))['results']['bindings']
        except Exception as e: err=str(e); time.sleep(4*(i+1))
    print('fehler',err,flush=True); return []
def one(L): return q('SELECT ?i ?p ?v ?l WHERE { VALUES ?i { '+' '.join('wd:'+x for x in L)+' } { VALUES ?p { wdt:P569 wdt:P571 } ?i ?p ?v } UNION { ?i rdfs:label ?l . FILTER(LANG(?l) IN ("en","de","mul")) } }')
P=[ids[i:i+400] for i in range(0,len(ids),400)]; A={}
with ThreadPoolExecutor(3) as ex:
    for r in ex.map(one,P):
        for b in r:
            a=A.setdefault(b['i']['value'].rsplit('/',1)[1],{'n':[],'P569':[],'P571':[]})
            if 'l' in b: (b['l']['value'] in a['n']) or a['n'].append(b['l']['value'])
            else: a[b['p']['value'].rsplit('/',1)[1]].append(b['v']['value'][:10])
json.dump(A,open(D+'wer.json','w')); print('fertig',len(A))
