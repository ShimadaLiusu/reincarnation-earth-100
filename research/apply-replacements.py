import json,re
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
path=ROOT/'data/species.json'
original=json.loads(path.read_text(encoding='utf-8'))
assert len(original)==100 and sum(s['population_estimate'] is None for s in original)==61
cached={}
for f in (ROOT/'research/candidate-cache').glob('*.json'):
    r=json.loads(f.read_text(encoding='utf-8'));cached[r['scientificName']]=r
new=[];audit=[]
def add(category,name,taxon,value,source,period=None,scope='global_wild',note='',lo=None,hi=None,status='estimate',method='source_point',translated=False,english=None):
    item={'id':None,'name':name,'category':category,'scientific_name':taxon,'population_weight':None,
          'lifespan_text':None,'tags':[],'fun_fact':None,'photo_path':None,'photo_credit':None,'data_status':'draft','lifespan_years':None,
          'population_estimate':value,'population_details':{'status':status,'unit':'individuals','scope':scope,'reference_period':period,
          'lower_bound':lo,'upper_bound':hi,'method':method,'source_urls':[source],'checked_at':'2026-12-02','notes':note,
          'followup_search_query':taxon+' global population abundance individuals'}}
    if translated: item['name_status']='translated_display_name'
    if english: item['english_name']=english
    new.append(item)
    return item

def ns(category,name,taxon,note='',point=None,period=None,lo=None,hi=None,scope='global_wild_assessment_age_unspecified'):
    r=cached[taxon];p=r['rankInfo'];url='https://explorer.natureserve.org'+r['nsxUrl']
    if point is not None:
        item=add(category,name,taxon,point,url,period,scope,note,lo,hi,translated=True,english=r.get('primaryCommonName'))
    elif lo is not None:
        item=add(category,name,taxon,(lo+hi+1)//2,url,period,scope,note+' 点值为原始范围的取整算术中点。',lo,hi,'range_midpoint','rounded_range_midpoint',True,r.get('primaryCommonName'))
    else:
        band=p['popSize']['popSizeDescEn'];match=re.fullmatch(r'([\d,]+) - ([\d,]+) individuals',band);assert match,taxon
        lower,upper=[int(v.replace(',','')) for v in match.groups()]
        item=add(category,name,taxon,(lower+upper+1)//2,url,None,scope,
            'NatureServe 全球数量评估档位的取整中点，属于粗略数量级参考，不是实测全球总数或来源发表的点估计；不作为真实抽卡权重。'+note,
            lower,upper,'assessment_band_midpoint','rounded_assessment_band_midpoint',True,r.get('primaryCommonName'))
    item['population_details']['source_assessment_reviewed_at']=r.get('grankReviewDate')
    audit.append({'scientific_name':taxon,'source_url':url,'api_url':'https://explorer.natureserve.org/api/data/taxon/'+r['uniqueId'],
                  'global_abundance_band':(p.get('popSize') or {}).get('popSizeDescEn'),'assessment_reviewed_at':r.get('grankReviewDate')})
    return item

# 无脊椎：29 条；中文显示名按英文俗名译写，学名为检索标识。
add('invertebrate','豪勋爵岛竹节虫','Dryococelus australis',25,'https://www.zoo.org.au/fighting-extinction/threatened-species/lord-howe-island-stick-insect/',
    note='Zoos Victoria 正文给唯一野生种群 20–30 只；页尾另列 9–35，保留正文口径并披露冲突。仅野生，不含全球保育繁殖个体；页面未标统计年。点值是取整区间中点。',lo=20,hi=30,status='range_midpoint',method='rounded_range_midpoint')
ns('invertebrate','路易斯安那珍珠蚌','Margaritifera hembeli','2007–2009 年全分布区调查汇总，共 78132；历史调查值，不是查询日实时总量。',point=78132,period='2007–2009 surveys',scope='global_wild_surveyed')
ns('invertebrate','福希洞穴螺','Amnicola cora','仅发现于一个洞穴；2002 年唯一已知地点总体估计 500。覆盖已知野生分布，但不能排除未发现种群。',point=500,period='2002; published 2003',scope='global_known_wild')
ns('invertebrate','纽科姆淡水螺','Erinna newcombi','USFWS 2004/2006 汇总六个已知种群为 6000–7000；不使用单点密度或样本数。',lo=6000,hi=7000,period='USFWS 2004/2006',scope='global_known_wild')
ns('invertebrate','珊瑚粉沙丘虎甲','Cicindela albissima','采用 1992 年春季整个狭小分布区成虫高峰估计 300–1500；此后有显著波动和下降，不标作当前值。',lo=300,hi=1500,period='1992 spring',scope='global_wild_adult_peak')
ns('invertebrate','卵石滩虎甲','Cicindela marginipennis','加拿大 2007–2008 年数量不是全球数量；此处只采用全分布区评估档位，精确全球普查不足。')
ns('invertebrate','迈阿密虎甲','Cicindelidia floridana','历史监测记录为成虫观察数量，评估档位很宽，不以观察到的几十只直接当总数。')
ns('invertebrate','库克峰林蜗牛','Ashmunella macromphala','基于有限岩坡调查；范围和数量仍需复查，1–1000 的中点不表示实际有 501 只。')
ns('invertebrate','弧形椭圆蚌','Elliptio arctata','历史记录曾混入其他 Elliptio 种；采用数据库当前物种档位，保留分类与调查不确定性。')
ns('invertebrate','阿尔塔马哈弓蚌','Alasmidonta arcula','仅有零散站点调查，全球档位跨度很大，不能视为精确资源量。')
ns('invertebrate','库萨五脊蚌','Amblema elliottii','来源说明当地丰度资料不足；保留评估档位，不把近年采得的少量个体直接当总数。')
ns('invertebrate','沃希托岩袋蚌','Arcidens wheeleri','调查密度及适生面积定义不同，历史区域估计不能直接相加；采用全球评估档位。')
ns('invertebrate','驼峰珍珠蚌','Dromus dromas','剩余种群持续下降且繁殖情况差，正文只说明可能不足千只；点值仅来自全球评估档位中点。')
ns('invertebrate','南方矛形蚌','Elliptio ahenea','全分布区调查不充分，全球档位区间很宽。')
ns('invertebrate','裂壳珍珠蚌','Hemistena lata','残存地点数量很低；保留全球档位，不能把不足千只的说明变成精确点值。')
ns('invertebrate','粉红袋蚌','Lampsilis abrupta','已有数量估计多限单条河流，采用数据库全分布区评估档位，不拼接区域值。')
ns('invertebrate','鸟翼珍珠蚌','Lemiox rimosus','历史移植只数不等于现存总数，点值来自全球档位，调查资料年份不一。')
ns('invertebrate','阿拉巴马鞋壳蚌','Medionidus acutissimus','全分布区有多处稀疏种群，局部密度不外推；采用全球评估档位。')
ns('invertebrate','马尼图洞穴螺','Antrorbis breweri','数量档位基于极有限采集资料，缺少精确全种调查。')
ns('invertebrate','尖形伊螺','Elimia acuta','正文仅称极罕见，采用全球评估档位；资料陈旧，需后续调查。')
ns('invertebrate','旧金山叉尾豆娘','Ischnura gemina','以各地点可能数量支持全球档位，缺少同步全种普查。')
ns('invertebrate','山溪大蜻','Macromia margarita','成虫难以捕获，依据各溪流少量种群的专家评估，可信度有限。')
ns('invertebrate','热带小豆娘','Nehalennia minuta','单地点观察 16 只不是全球总数，此处记录的是数据库全球数量档位。')
ns('invertebrate','微小棒腹蜻','Phanogomphus diminutus','各地点数量为概略推测；使用全球评估档位，不声称已完成普查。')
ns('invertebrate','切罗基棒腹蜻','Stenogomphurus consanguis','成虫与水生幼虫生活史不同，页面无法给出统一全龄口径，保留年龄未指定。')
ns('invertebrate','隐踪棒腹蜻','Stylurus notatus','来源按约 16 个出现地点推测总数量级，并提示因成虫难捕获而可能低估。')
ns('invertebrate','伊利诺伊洞穴钩虾','Gammarus acherondytes','部分洞穴难以进入，样本数不等于存量；采用全球评估档位。')
add('invertebrate','清教徒虎甲','Cicindela puritana',5000,'https://mgaleg.maryland.gov/2010rs/fnotes/bil_0005/hb0295.pdf',
    period='2010 report',note='马里兰州议会财政政策说明明确给全球估计 5000，州内约 3000–4000；只取全球值。历史粗估，不是 2026 年现存数量。',translated=True)
add('invertebrate','塔斯马尼亚胎生海星','Parvulastra vivipara',41629,'https://doi.org/10.3354/esr01346',
    period='2024 publication; surveys through 2022',scope='global_known_wild',note='Strain 等 2024 全种保护现状研究给约 41629 个体；是已知分布区密度与面积推算，不是逐只计数。未充分调查的地点仍存在遗漏可能。',translated=True)

# 鱼类：25 条，调查点值优先，其余保留来源的有限全球数量档位。
ns('fish','墨西哥湾鲟','Acipenser desotoi','来源汇总各河流 2007–2013 年等不同年份调查，约 15000；采用数据库的独立种分类，历史文献常列为亚种。',point=15000,period='surveys summarized by Sulak et al. 2016',scope='global_wild_mixed_survey_years')
ns('fish','绿鲟','Acipenser medirostris','NatureServe 对南北两个种群评估取约 3000；南方成体、北方估计的年龄口径不完全相同，仅保留评估近似值。',point=3000,period='Mora et al. 2018; assessment 2022',scope='global_wild_assessment_mixed_age')
ns('fish','短吻吸口鱼','Chasmistes brevirostris','USFWS 2019 对三个湖泊及湖边水域的总估计约 70000；该物种局限于这些水系。',point=70000,period='2019',scope='global_wild')
ns('fish','侏儒杜父鱼','Cottus paulus','已知分布仅 Coldwater Spring 及出水河段，采用 2021 年 12 月 22662 的调查点值，不能把 2020–2021 年变动范围当置信区间。',point=22662,period='2021-12; cited USFWS 2024',scope='global_known_wild')
add('fish','魔鬼洞鳉','Cyprinodon diabolis',137,'https://www.nps.gov/deva/learn/news/rare-devils-hole-pupfish-count-more-than-doubles-since-fall-2025.htm',
    period='2026-10-10',scope='global_native_wild_observed',note='NPS 2026 秋季对唯一自然野生栖息地观测到 137 尾；不含人工保育种群，也不保证发现隐蔽个体。')
ns('fish','沙漠雅罗鱼','Eremichthys acros','1977 年该狭域种历史估计为 50000–100000；页面没有近期全种点估计，不冒充当前值。',lo=50000,hi=100000,period='1977; cited USFWS 1997',scope='global_wild')
add('fish','俄勒冈鲦','Oregonichthys crameri',159663,'https://www.fws.gov/sites/default/files/federal_register_document/2015-02951.pdf',
    period='2013; published 2015',scope='global_wild_adult',note='联邦公报表 1 汇总 77 个已知种群 159663 尾成体，正文约写为 160000；包含恢复引入的野生种群。')
add('fish','硼砂湖鲦','Siphateles boraxobius',44933,'https://www.fws.gov/sites/default/files/federal_register_document/2020-10861.pdf',
    period='2019; published 2020',scope='global_known_wild',note='硼砂湖特有种；2019 标记重捕估计 44933，95% CI 为 41083–49148。历史估计有显著年际波动。',lo=41083,hi=49148,method='source_point_with_95pct_interval')
fish_bands=[
('短鼻鲟','Acipenser brevirostrum','各河流调查时间和方法不同，全球档位很宽，不能视作精确总量。'),
('斑点牛头鲶','Ameiurus serracanthus','部分地区采样不足，保留全球评估档位，不以单河流采集量代替。'),
('欧文斯吸口鱼','Catostomus fumeiventris','正文明确总成体数未知，只判断至少数千；点值仅为全球档位中点。'),
('索诺拉吸口鱼','Catostomus insignis','正文只推测超过万尾成体，点值并非实测全球总数。'),
('克拉马斯大鳞吸口鱼','Catostomus snyderi','累计标记数不是总数；采用全球数量评估档位。'),
('崔乌伊吸口鱼','Chasmistes cujus','繁殖洄游数量受年景影响，不等于全龄数量；此值仅为全球评估档位中点。'),
('粗糙杜父鱼','Cottus asperrimus','总成体数未知，只判断在狭小分布内较丰富；点值为全球档位粗估。'),
('肖肖尼杜父鱼','Cottus greenei','不同泉池调查年份、体长阈值不同，不能相加成当前普查；采用全种档位。'),
('缘边杜父鱼','Cottus marginatus','总成体数未知，局部常见；全球档位仅用于数量级参考。'),
('白河泉鱼','Crenichthys baileyi','全种评估含各亚种；各泉调查时期不同，采用全种档位，不把某亚种的数量当全种。'),
('水晶镖鲈','Crystallaria asprella','常规渔具容易漏检，精确总成体数未知；仅保存全球档位中点。'),
('奥克马尔吉亮鲦','Cyprinella callisema','总成体数未知，只推测超过万尾；不是统计完成后的真实点值。'),
('莱昂泉鳉','Cyprinodon bovinus','狭域种的正文数量只给低于万尾成体；此点值取自全球评估档位。'),
('孔乔斯鳉','Cyprinodon eximius','全种包括美国和墨西哥分布；采用全球评估档位，不拿美国引入点代表全种。'),
('魔鬼河鲦','Dionda diaboli','总成体数未知，只推测至少数千；保留全球评估档位。'),
('泉生侏儒太阳鱼','Elassoma alabamae','一年生活史会带来显著波动，各地点过千不等于精确全种数；采用全球档位。'),
('帕伦普池鱼','Empetrichthys latos','原生地点消失后保留在多个恢复种群中；全球档位包括恢复种群，非单一泉池数。')]
for name,taxon,note in fish_bands: ns('fish',name,taxon,note,scope='global_wild_assessment_age_unspecified')

add('bird','蓝松鸦','Cyanocitta cristata',17000000,'https://www.allaboutbirds.org/guide/Blue_Jay/lifehistory',period='PIF 2020 cited',scope='global_wild_breeding',note='Cornell 引用 Partners in Flight 全球繁殖个体估计 1700 万；不含所有幼鸟。')
rhino='https://rhinos.org/wp-content/uploads/2025/09/State-of-the-Rhino-2025-v4.pdf'
add('mammal','黑犀','Diceros bicornis',6788,rhino,period='2024 year end; report 2025',note='IRF 2025 报告引用 IUCN 野生种群估计，不含圈养。')
add('mammal','白犀','Ceratotherium simum',15752,rhino,period='2024 year end; report 2025',note='IRF 2025 报告引用 IUCN 野生种群估计；按报告物种口径，不把已单列的圈养北方白犀混入。')
add('mammal','印度犀','Rhinoceros unicornis',4075,rhino,period='2025 report',note='IRF 2025 报告全球野生估计，覆盖印度及尼泊尔，不含圈养。')
add('mammal','婆罗洲猩猩','Pongo pygmaeus',104700,'https://www.worldwildlife.org/stories/where-do-orangutans-live-and-eight-other-orangutan-facts',note='WWF 物种说明约 104700；不合并苏门答腊和塔潘努里猩猩。页面未给此数对应的单一调查年。')
add('mammal','黑猩猩','Pan troglodytes',236200,'https://www.worldwildlife.org/species/chimpanzee/',note='WWF 给出全种 172700–299700 的宽范围，点值为取整中点，不是普查精确数量。',lo=172700,hi=299700,status='range_midpoint',method='rounded_range_midpoint')
add('mammal','猎豹','Acinonyx jubatus',6500,'https://www.worldwildlife.org/species/cheetah/',scope='global_wild_age_unspecified',note='WWF 当前页面给约 6500；页面未统一说明年龄口径及单一统计年，不能当作精确全龄全球普查。')

required=Counter(s['category'] for s in original if s['population_estimate'] is None)
assert Counter(s['category'] for s in new)==required,(required,Counter(s['category'] for s in new))
next_id={c:max(int(s['id'].split('_')[1]) for s in original if s['category']==c)+1 for c in required}
queues={c:iter([s for s in new if s['category']==c]) for c in required}
current=[];retired=[];changes=[]
for old in original:
    if old['population_estimate'] is not None:
        current.append(old);continue
    s=next(queues[old['category']]);s['id']=f"{old['category']}_{next_id[old['category']]:03}";next_id[old['category']]+=1
    current.append(s);retired.append(old)
    changes.append({'category':old['category'],'old_id':old['id'],'old_name':old['name'],'new_id':s['id'],'new_name':s['name'],'scientific_name':s['scientific_name'],'population_estimate':s['population_estimate'],'status':s['population_details']['status']})
assert len({s['id'] for s in current+retired})==161
assert len({s['name'] for s in current})==100
assert len({s['scientific_name'] for s in current})==100
assert Counter(s['category'] for s in current)==Counter(s['category'] for s in original)
for s in current: assert isinstance(s['population_estimate'],int) and s['population_estimate']>0 and s['population_weight'] is None
def write(name,data): (ROOT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
write('data/species.json',current)
write('data/retired-species.json',retired)
write('research/roster-replacements-2026-12-02.json',{'date':'2026-12-02','category_counts':dict(Counter(s['category'] for s in current)),'note':'严格按原类别替换 61 条；新物种不复用旧 ID，旧档案保留。assessment_band_midpoint 是数量级档位中点，非普查总数。','replacements':changes})
write('research/natureserve-population-records.json',{'attribution':'NatureServe Explorer. NatureServe, Arlington, Virginia. Accessed 2026-12-02. https://explorer.natureserve.org/','api_documentation':'https://explorer.natureserve.org/api-docs/','note':'只保留所选记录的结构化数量档位与评估日期供复核；实际点值优先采用正文调查说明。评估日期不等于数量统计年份。','records':audit})
print(json.dumps({'replaced':len(new),'categories':dict(Counter(s['category'] for s in current)),'statuses':dict(Counter(s['population_details']['status'] for s in current))},ensure_ascii=False))
