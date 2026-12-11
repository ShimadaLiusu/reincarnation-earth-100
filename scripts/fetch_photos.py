"""Fetch auditable Commons candidates; apply only explicitly reviewed selections.

python scripts/fetch_photos.py search
python scripts/fetch_photos.py download
No dependencies; cached metadata makes interrupted runs resumable.
"""
import concurrent.futures
import hashlib
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESEARCH = ROOT / 'research' / 'photos'
RESEARCH.mkdir(parents=True, exist_ok=True)
HEADERS = {'User-Agent': 'ReincarnationEarth100/0.1 (educational species photo attribution research)'}

def get(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=40) as response:
                return response.read()
        except Exception as exc:
            if attempt == 2:
                raise
            time.sleep(30 * (attempt + 1) if isinstance(exc, urllib.error.HTTPError) and exc.code == 429 else 2 * (attempt + 1))

def plain(value):
    return html.unescape(re.sub('<[^>]+>', '', value or '')).strip()

def search(s):
    target = RESEARCH / (s['id'] + '.json')
    if target.exists():
        return json.loads(target.read_text(encoding='utf-8'))
    time.sleep(5)
    name = s['scientific_name']
    if name == 'Giraffa spp.':
        name = 'Giraffa'
    params = {'action':'query','format':'json','generator':'search','gsrsearch':f'"{name}" filetype:bitmap',
              'gsrnamespace':6,'gsrlimit':12,'prop':'imageinfo','iiprop':'url|extmetadata|size|mime','iiurlwidth':960}
    data = json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params)))
    candidates = []
    for page in sorted(data.get('query', {}).get('pages', {}).values(), key=lambda p:p.get('index',999)):
        info = page.get('imageinfo', [{}])[0]
        meta = info.get('extmetadata', {})
        val = lambda k: plain(meta.get(k, {}).get('value', ''))
        candidates.append({'title':page['title'],'source_url':info.get('descriptionurl'),
            'download_url':info.get('thumburl',info.get('url')),'original_url':info.get('url'),
            'author':val('Artist'),'license':val('LicenseShortName'),'license_url':val('LicenseUrl'),
            'description':val('ImageDescription'),'categories':val('Categories'),
            'width':info.get('width'),'height':info.get('height'),'mime':info.get('mime')})
    result={'id':s['id'],'scientific_name':s['scientific_name'],'candidates':candidates}
    target.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return result

def download(s, selections):
    choice=selections.get(s['id'])
    if not choice:
        return s['id'] + ' pending'
    rows=json.loads((RESEARCH/(s['id']+'.json')).read_text(encoding='utf-8'))['candidates']
    row=next(r for r in rows if r['title']==choice['title'])
    if not row['author'] or not row['license'] or not row['source_url']:
        raise ValueError('Incomplete attribution: '+s['id'])
    if not re.fullmatch(r'CC BY(?:-SA)? [0-9.]+(?: [a-z]{2})?|CC0|Public domain|PDM', row['license']):
        raise ValueError('Unapproved license: '+row['license'])
    receipt=RESEARCH/(s['id']+'.download.json')
    if receipt.exists():
        saved=json.loads(receipt.read_text(encoding='utf-8'))
        path=ROOT/saved['path']
        if saved['title']==row['title'] and path.exists() and hashlib.sha256(path.read_bytes()).hexdigest()==saved['sha256']:
            return s['id']+' cached'
    time.sleep(3)
    payload=get(row['download_url'])
    if payload[:3]==b'\xff\xd8\xff':
        ext='.jpg'
    elif payload[:8]==b'\x89PNG\r\n\x1a\n':
        ext='.png'
    else:
        raise ValueError('Expected JPEG or PNG: '+s['id'])
    path=ROOT/'assets'/'photos'/(s['id']+ext)
    path.write_bytes(payload)
    receipt.write_text(json.dumps({'title':row['title'],'path':path.relative_to(ROOT).as_posix(),
        'sha256':hashlib.sha256(payload).hexdigest()},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return s['id']+' downloaded'

def apply_catalog(species):
    selections=json.loads((RESEARCH/'selections.json').read_text(encoding='utf-8'))
    references=json.loads((RESEARCH/'restricted-references.json').read_text(encoding='utf-8'))
    manifest=[]
    for s in species:
        sid=s['id']
        if sid in selections:
            choice=selections[sid]
            if not choice.get('visual_reviewed'):
                raise ValueError('Visual review missing: '+sid)
            row=next(r for r in json.loads((RESEARCH/(sid+'.json')).read_text(encoding='utf-8'))['candidates'] if r['title']==choice['title'])
            receipt=json.loads((RESEARCH/(sid+'.download.json')).read_text(encoding='utf-8'))
            if receipt['title']!=row['title'] or hashlib.sha256((ROOT/receipt['path']).read_bytes()).hexdigest()!=receipt['sha256']:
                raise ValueError('Downloaded image does not match selection: '+sid)
            subject=choice.get('subject_type') or ('specimen' if 'Naturalis' in row['title'] or 'Museum' in row['title'] or 'museum specimen' in row.get('categories','') or sid=='invertebrate_048' else 'animal')
            credit={k:row.get(k) for k in ['author','license','license_url','source_url']}
            credit['author']=choice.get('credit_author',credit['author'])
            if not credit['license_url']:
                credit['license_url']='https://creativecommons.org/publicdomain/zero/1.0/' if credit['license']=='CC0' else row['source_url']
            credit.update({'title':row['title'],'subject_type':subject,'checked_at':'2026-12-03','changes':'未裁剪、未生成或重绘；部分使用来源网站提供的缩略图。'})
            s.update({'photo_path':receipt['path'],'photo_credit':credit,'photo_reference':{'status':'downloaded','source_url':row['source_url'],'checked_at':'2026-12-03'}})
            manifest.append({'id':sid,'name':s['name'],'scientific_name':s['scientific_name'],'status':'downloaded','path':receipt['path'],'sha256':receipt['sha256'],**credit,'review_notes':choice['review']})
        elif sid in references:
            s.update({'photo_path':None,'photo_credit':None,'photo_reference':references[sid]})
            manifest.append({'id':sid,'name':s['name'],'scientific_name':s['scientific_name'],**references[sid]})
        else:
            raise ValueError('No photo source: '+sid)
    (ROOT/'data/species.json').write_text(json.dumps(species,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (ROOT/'data/photo-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    esc=lambda x:html.escape(str(x or ''),quote=True)
    cards=[]
    for r in manifest:
        visual=f'<img loading="lazy" src="{esc(r["path"])}" alt="{esc(r["name"])}">' if r['status']=='downloaded' else '<div class="pending">已找到真实照片<br>仅提供来源链接，待确认使用授权</div>'
        label='实物标本照' if r.get('subject_type')=='specimen' else ('真实照片' if r['status']=='downloaded' else '未接入游戏')
        cards.append(f'<article>{visual}<h2>{esc(r["name"])}</h2><p><i>{esc(r["scientific_name"])}</i></p><p>{label} · {esc(r["license"])}</p><p>{esc(r["author"])}</p><a target="_blank" rel="noopener noreferrer" href="{esc(r["source_url"])}">查看原图及授权</a></article>')
    count=sum(r['status']=='downloaded' for r in manifest)
    page='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>100 种生命 · 真实照片来源</title><style>body{margin:0;padding:32px;background:#f7f6ef;color:#344638;font:15px/1.7 system-ui,sans-serif}main{max-width:1300px;margin:auto}h1{font-size:30px}header p{max-width:900px}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:20px}article{border:1px solid #dce2d4;padding:14px;background:white;border-radius:12px}img,.pending{width:100%;height:190px;object-fit:contain;background:#eff1e9}.pending{display:grid;align-content:center;text-align:center;color:#777}h2{font-size:18px;margin:12px 0 2px}article p{font-size:12px;margin:4px 0;overflow-wrap:anywhere}a{color:#46684d}input{box-sizing:border-box;width:100%;max-width:500px;padding:12px;margin:10px 0 24px;border:1px solid #bcc9b0;border-radius:8px}article[hidden]{display:none}@media(max-width:500px){body{padding:18px}}</style><main><header><a href="index.html">返回游戏</a><h1>100 种生命 · 真实照片来源</h1>'''+f'<p>当前 {count} 张已下载并接入，{len(manifest)-count} 种已找到照片但仅保留来源链接。图片未使用 AI 生成；部分稀有物种为实物标本照片。使用图片须遵守各自许可，CC BY-SA 图片须保留相同许可。</p>'+'''<label>搜索名称或学名 <input id="search" type="search" placeholder="例如：南极磷虾 / Euphausia"></label></header><section class="grid">'''+''.join(cards)+'''</section></main><script>document.querySelector('#search').addEventListener('input',event=>{const q=event.target.value.trim().toLowerCase();document.querySelectorAll('article').forEach(card=>card.hidden=!card.textContent.toLowerCase().includes(q));});</script></html>'''
    (ROOT/'photos.html').write_text(page,encoding='utf-8')
    print(f'Applied {count} local photographs, {len(manifest)-count} reference-only sources.')

def main():
    species=json.loads((ROOT/'data/species.json').read_text(encoding='utf-8'))
    mode=sys.argv[1] if len(sys.argv)>1 else 'search'
    if mode=='search':
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            tasks={pool.submit(search,s):s for s in species}
            for task in concurrent.futures.as_completed(tasks):
                try:
                    result=task.result()
                    print(result['id'],len(result['candidates']),flush=True)
                except Exception as exc:
                    print(tasks[task]['id'],'ERROR',str(exc),flush=True)
    elif mode=='download':
        selections=json.loads((RESEARCH/'selections.json').read_text(encoding='utf-8'))
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            tasks={pool.submit(download,s,selections):s for s in species}
            for task in concurrent.futures.as_completed(tasks):
                try:
                    print(task.result(),flush=True)
                except Exception as exc:
                    print(tasks[task]['id'],'ERROR',str(exc),flush=True)
    elif mode=='apply':
        apply_catalog(species)
    else:
        raise SystemExit('Use search, download or apply')

if __name__=='__main__':
    main()
