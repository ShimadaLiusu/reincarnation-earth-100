# 数据扩展契约

## 生物名录

`data/species.json` 是数组，ID 一经使用应保留。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 稳定 ID，如 `mammal_001` |
| name | string | 中文名；初版常用名需后续核准 |
| category | string | invertebrate / fish / bird / mammal / human |
| scientific_name | string 或 null | 核准后的学名 |
| population_weight | 正数或 null | 旧字段，保留兼容；当前抽卡不读取 |
| population_estimate | 安全正整数或 null | 资料中的数量点值、区间取整中点或模型中位数；不直接影响抽卡 |
| population_details | object | 数量来源、口径、时期和不确定性，见下表 |
| lifespan_text | string 或 null | 有来源的寿命描述 |
| lifespan_years | 正数或 null | 用于生命进度的寿命年数，支持小数；null 使用标明的试玩默认值 |
| tags | string[] | 生态标签，供事件匹配 |
| fun_fact | string 或 null | 有来源的科普文本 |
| photo_path | string 或 null | `assets/photos/<文件名>.jpg` 等本地路径 |
| photo_credit | object 或 null | `{ author, license, source_url }` |
| data_status | string | draft / verified |
| name_status | string，可省略 | `translated_display_name` 表示英文俗名译写的游戏显示名，非已核定正式中文名 |
| english_name | string，可省略 | 来源提供的英文俗名，便于复核 |

资料核验完成后再标记 verified；仅补充数量不表示寿命、照片等全部核准。游戏图示包含类别 SVG 和物种专属 SVG，不替代真实物种照片。照片只在有清楚授权及署名时添加；当前图片已按各自许可下载，未获适用许可的照片仅记录来源链接。

### 数量研究记录

`population_details` 与 `population_estimate` 成对提供；旧版或新建空白条目可以同时省略，但一旦补录就须通过完整校验。数量使用 JSON 数字，限制在 JavaScript 安全整数范围内。`null` 表示没有可采用的点值，不是零。

| 详情字段 | 说明 |
| --- | --- |
| status | `estimate` 来源点值；`range_midpoint` 区间中点；`model_estimate` 已发表模型；`assessment_band_midpoint` 保护评估数量档位中点；`not_found` 本轮未找到可核验总数；`taxon_pending` 所指分类待定；`bound_only` 只有单侧界限；`qualitative_only` 只有定性描述 |
| unit | 固定 `individuals`，即个体；不填吨、蜂群、繁殖对、年度产量或有效种群大小 Ne |
| scope | 如 `global_wild` 野生全龄、`global_wild_mature` 成熟个体、`global_wild_breeding` 繁殖个体、`global_wild_species_group` 多物种合计；具体限制同时写入 notes |
| reference_period | 统计或估计对应时期；不明时 `null`。不是网页抓取日，引用年与调查年不同须同时说明 |
| lower_bound / upper_bound | 原始范围或单侧界限，未知侧为 `null`；是置信区间、估计范围还是严格大于/小于，见 method 与 notes |
| method | `source_point`、`source_point_with_95pct_interval`、`rounded_range_midpoint`、`published_model_median`、`rounded_assessment_band_midpoint`、`source_lower_bound`、`source_upper_bound` 或 `none` |
| source_urls | 来源链接数组；支持具体数量结论的来源，或说明检索局限的资料。未找到可引用资料可为空，数量结论不允许空来源 |
| checked_at | 本轮核对日期，YYYY-MM-DD；不代表来源在此日完成普查 |
| source_assessment_reviewed_at | 可选；来源保护评估的复核日期，不等于数量调查年，不能代替 reference_period |
| notes | 中文口径、分类、历史时效、局限或冲突说明 |
| followup_search_query | 建议后续检索的关键词，不是声称已执行的搜索日志 |

区间中点按 `Math.round(lower + (upper - lower) / 2)` 取整，只是便于游戏后续使用的计算值。单侧界限及定性描述不得冒充点估计。模型值保留原始不确定区间，不把整数形式当作精确度。野生、圈养、成熟、繁殖及全龄数量不能直接相加或混用；发生物种拆分后应重查。

`assessment_band_midpoint` 与调查区间不同：NatureServe 的 Global Abundance 档位可能只表示专家对数量级的判断，正文仍可能注明总数未知。此时只能声称有带来源的粗略参考值；保留原始档位、原文局限的中文说明和单独的方法标记，不写成真实精确数量。按用户确认的现有数量比例规则，此类参考值也参与抽卡，但其不确定性说明必须保留。含 `>` 的开放区间不能按有限上界取中点。

当前抽卡使用两级规则：先按 `CATEGORIES` 中的 `base + max(0, karma) × growth` 抽非空类别，再按该类别内 `population_estimate` 占比抽物种。最终概率为类别概率乘以类内数量占比。阴德只作用于类别，`population_weight` 不读取。历史条目 `retired: true` 不参与两级抽取。类别权重归一化后使用；新增物种只改变所属类别内的分母，新增非空类别则重新归一化类别权重。

当前物种数量须为安全正整数，总和也须为安全整数；缺失、非法数量、未知类别或无效权重会阻止构建并在运行时抛错，不回退等概率。不得用占位数量冒充统计数量。

这项规则使用当前已记录的数量参考，包含粗略档位中点及模型值；不表示不同来源的年份、口径已经统一，也不改变各条目的 `draft` 状态。

新增物种：追加唯一 ID，选择现有类别即可；界面总数、图鉴、搜索及抽取池随数组自动扩展。新增类别需同步配置图标、样式、初始权重 base 与阴德成长系数 growth。

替换物种：旧条目完整移入 `data/retired-species.json`，新物种使用该类别未使用过的 ID，不把旧 ID 转赠新物种。启动时通过 `combineCatalog` 合并读取，为历史条目添加运行时 `retired: true`；新抽取和当前图鉴过滤历史条目，旧存档继续保留原物种身份。不要手工把历史条目重新放进当前抽取池，或删掉仍被旧存档引用的资料。

## 事件

`data/events.json` 是扁平数组。参考图里的每个物种分组数据须先展开；目前引擎不会直接读取 `{ species_id, events: [...] }` 分组格式。

```json
{
  "id": "mammal_001_01",
  "species_id": "mammal_001",
  "species_name": "虎",
  "title": "事件标题",
  "text": "经过资料核验后的专属事件描述。",
  "stage": "幼年",
  "countdown_seconds": 10,
  "decision_seconds": 12,
  "timeout_choice": { "id": "timeout", "karma_delta": 0, "survival_risk": 0.04, "vitality_delta": -6, "outcome": "你没有及时行动，只能承受眼前的变化。" },
  "categories": [],
  "tags": [],
  "hazard": "predator",
  "memory": "遇到这种危险时，记得留好退路。",
  "death_text": "本次意外的具体死因。",
  "content_status": "draft",
  "narrative_status": "fictional_game_scenario",
  "balance_status": "game_design_values",
  "ecology_note": "虎善于游泳，也会借助条纹在植被中隐蔽接近猎物。",
  "source_urls": ["https://animals.sandiegozoo.org/animals/tiger"],
  "source_checked_at": "2026-12-09",
  "choices": [
    { "id": "kind", "label": "承担风险帮助同伴", "karma_delta": 15, "survival_risk": 0.2, "vitality_delta": -8, "outcome": "选择后的文字反馈。" },
    { "id": "safe", "label": "先保护自己", "karma_delta": 0, "survival_risk": 0.03, "vitality_delta": 3, "outcome": "另一种选择后的文字反馈。" }
  ]
}
```

筛选条件同时满足：物种一致（或 species_id 为 null）、类别一致（或空数组）、至少一个标签匹配（或空数组）、阶段一致（或通用）、本世未发生。实时模式按年龄 / 本世寿命分段：<30% 为幼年，30% 至 <80% 为成年，>=80% 为暮年。按安排下一事件时的阶段筛选；这只是游戏叙事阶段，不是真实发育学断言。

同一危险类型 `hazard` 使前世记忆能够匹配；当前有 weather、hunger、unknown、predator、shelter、obstacle、conflict、fatigue。记忆匹配时替换第一个可见选项，使用后恢复基本选项，界面始终只有两个选择。`memory` 和 `timeout` 为保留 ID，基本选项不能使用。

`survival_risk` 是当前选择独立的致命风险，范围 0–1；生命力扣至 0 也会结束本世。普通事件应恰好两个选项。阴德允许正负数，本世结束才累计，本轮总阴德最低为 0。阴德只存在于单轮存档，重开归零，最多累计十世；成为人类立即结束本轮。

生物质使用独立的 `earth100.profile.v1` 本地存储记录，格式为 `{ "version": 1, "biomass": 0 }`。余额为非负安全整数，不受轮回导入、重开或结局影响。当前没有自动发放或消费逻辑；后续经济系统应通过局外资产模块实现，不能把生物质塞进物种权重或本轮阴德。

专属事件在合格候选中优先抽取，候选不足时使用通用事件。扩充专属事件时保留至少 10 个无条件通用事件，确保任意阶段组合都能完成一生。每次更改数据运行 `npm run validate` 和 `npm test`。


## 事件倒计时与生命时钟

每条事件必填 `countdown_seconds`（非负有限数字，单位现实秒，支持小数；0 表示下次计时更新立即出现）。该时间从开始这一生或上一个事件结束后计算，用于控制下一次弹窗出现。抽中事件后存下剩余毫秒数，刷新不会重置倒计时。

物种 `lifespan_years` 与配置 `REAL_SECONDS_PER_YEAR` 共同决定自然寿终时间。空寿命字段使用明确标记的试玩默认寿命；填资料时保留来源与核验状态。生命年龄、寿命、暂停状态、剩余事件毫秒数均保存在 v3 轮回存档中，局外生物质不参与计时。

照片字段：`photo_credit` 包含 `author`、`license`、`license_url`、`source_url`、`title`、`subject_type`（`animal` 或 `specimen`）、`checked_at` 与 `changes`。`photo_reference.status` 为 `downloaded` 或 `reference_only`；后者必须保持 `photo_path` 和 `photo_credit` 为 null，参考照片 URL 不用于页面图片加载。许可为非商业或保留所有权利的资料不能通过修改状态直接接入，需先确认授权。`data/photo-manifest.json` 保存 100 条来源与已下载文件的 SHA-256。

每条事件还须提供 `decision_seconds`（正的有限数字，现实秒），用于弹窗作答限时；以及独立的 `timeout_choice`，字段为 `id: "timeout"`、`karma_delta`、`vitality_delta`、`survival_risk`、`outcome`。它是第三个隐藏选择，不渲染按钮，不自动套用可见选项。样例时限为 12 秒，超时效果暂为通用试玩值，正式事件应分别编写。

选择或作答超时后立即关窗，非致命结果写入生活画面和记录，继续等待下一事件；死亡直接结算。暂停冻结年龄、等待和作答时钟；后台和工具弹窗继续沿用自动停表。寿命先耗尽时优先自然结算。弹窗不可通过 Escape 或遮罩跳过。作答剩余毫秒以 `decisionRemainingMs` 保存，旧 v3 缺失该字段时补为该事件完整作答时限。

生活动画通过 `src/animal-scenes.js` 的 `animalScene(speciesId, stage, paused)` 渲染，完整支持当前 100 个名录条目，每种幼年、成年、暮年三阶段；未知或历史物种返回空字符串，由 UI 回退到类别 SVG。`data-animation-species` 保存物种 ID，`data-animation-stage` 保存阶段。阶段沿用 `lifeStage()` 的寿命进度 30% / 80% 边界，年龄跨界后替换动画，不重建事件弹窗。独立 SVG 由 `scripts/export-animations.mjs` 导出到 `assets/animations/`，无需外部图片或脚本。


## 专属事件内容元数据

- `species_name`：须与 `species_id` 对应的名录名称完全一致；通用事件两个字段均为 null。
- `ecology_note`：来源支持的生态事实，以及必要的物种/行为适用范围。
- `source_urls`：支持该事实的 HTTPS 来源数组；不把来源当作游戏情节真实发生的证据。
- `source_checked_at`：本次检索日期。
- `content_status: "authored"`：已编写并接入，不表示生态专家审稿完成。
- `narrative_status: "fictional_game_scenario"` 与 `balance_status: "game_design_values"`：拟人化情节与数值是游戏设计。

专属内容使用 `物种ID_event_序号`，不要修改已发布的 ID。当前基本选项 ID `kind` / `safe` 为历史技术标识，不保证第一个必然善良或第二个必然安全；以选项文字与实际数值为准。超时可以平安、恢复体力、错失机会或遭遇危险，不统一惩罚，也不渲染第三个按钮。人类直接结局，不配置普通专属事件。

`content_batch` 为可选的内容批次标记；第二批 20 种动物使用 `species_batch_02`，用于核对覆盖范围，不参与事件抽取或存档判定。


动画完整名录由首批、`animal-scenes-batch2.js` 与 `animal-scenes-remaining.js` 合并，ID 与 `species.json` 一一对应。第三批中的 `profile` 为手工插画参数，不是生物测量数据；`art` 指定绘图骨架，`youngScene` 可为水生若虫覆盖幼年背景。原有寿命、事件和抽卡逻辑不变。人类动画仅用于预览，游戏通关分支不进入人类生活阶段。
