"""Read-only research against NatureServe's documented public API; never changes game data."""
import json, re, urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / 'candidate-cache'
CACHE.mkdir(exist_ok=True)
BASE = 'https://explorer.natureserve.org'

def request(path, body=None):
    req = urllib.request.Request(BASE + path, data=None if body is None else json.dumps(body).encode(), headers={'Content-Type':'application/json', 'Accept':'application/json'})
    with urllib.request.urlopen(req, timeout=25) as response:
        return json.load(response)

def search(level, name, limit):
    body = {'criteriaType':'species', 'speciesTaxonomyCriteria':[{'paramType':'scientificTaxonomy','level':level,'scientificTaxonomy':name,'kingdom':'Animalia'}],
            'classificationOptions':{'includeInfraspecies':False,'includeProvisional':False,'includeNonstandard':False},
            'statusCriteria':[{'paramType':'globalRank','globalRank':r} for r in ['G1','G2','G3']],
            'pagingOptions':{'page':0,'recordsPerPage':100}}
    rows=request('/api/data/speciesSearch',body)['results']
    # Keep a spread of genera rather than taking only the first alphabetic genus.
    rows.sort(key=lambda x:(len(x['scientificName'].split())!=2,x['speciesGlobal']['genus']))
    grouped={}
    for r in rows: grouped.setdefault(r['speciesGlobal']['genus'],[]).append(r)
    chosen=[]
    while len(chosen)<limit and any(grouped.values()):
        for group in grouped.values():
            if group and len(chosen)<limit: chosen.append(group.pop(0))
    return chosen

def detail(row):
    path=CACHE/(row['uniqueId']+'.json')
    if path.exists(): return json.loads(path.read_text(encoding='utf-8'))
    r=request('/api/data/taxon/'+row['uniqueId'])
    path.write_text(json.dumps(r,ensure_ascii=False),encoding='utf-8')
    return r

def summarize(r):
    rank=r.get('rankInfo') or {}
    sg=r.get('speciesGlobal') or {}
    return {'id':r['uniqueId'],'name':r['scientificName'],'common_name':r.get('primaryCommonName'),
            'class':sg.get('taxclass'),'order':sg.get('taxorder'),'rank':r.get('grank'),
            'reviewed':r.get('grankReviewDate'),'url':BASE+r['nsxUrl'],
            'abundance':(rank.get('popSize') or {}).get('popSizeDescEn'),
            'comments':rank.get('popSizeComments'),'range':rank.get('rangeExtentComments')}

if __name__ == '__main__':
    groups=[('ORDER','Coleoptera',30),('ORDER','Lepidoptera',25),('ORDER','Odonata',20),('ORDER','Orthoptera',15),('CLASS','Gastropoda',35),('CLASS','Bivalvia',25),('CLASS','Malacostraca',25),('CLASS','Actinopterygii',80)]
    rows={}
    for level,name,limit in groups:
        found=search(level,name,limit)
        rows.update({r['uniqueId']:r for r in found})
        print(name,len(found),flush=True)
    output=[];errors=[]
    with ThreadPoolExecutor(max_workers=4) as executor:
        futures={executor.submit(detail,r):r for r in rows.values()}
        for n,f in enumerate(as_completed(futures),1):
            try: output.append(summarize(f.result()))
            except Exception as e: errors.append({'name':futures[f]['scientificName'],'error':str(e)})
            if n%40==0: print('Read',n,'/',len(rows),flush=True)
    (ROOT/'candidate-research.json').write_text(json.dumps({'source':BASE,'records':output,'errors':errors},ensure_ascii=False,indent=2),encoding='utf-8')
    finite=[r for r in output if re.fullmatch(r'[\d,]+ - [\d,]+ individuals',r['abundance'] or '')]
    (ROOT/'finite-candidates.json').write_text(json.dumps(finite,ensure_ascii=False,indent=2),encoding='utf-8')
    print('Finite ranges:',len(finite),'errors:',len(errors),flush=True)
