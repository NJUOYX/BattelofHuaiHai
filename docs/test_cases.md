# 测试用例索引

按[测试计划](test_plan.md)执行。每行对应 [XML](design.xml) 中同名需求，输入与操作见下表，唯一判据为该需求的 acceptance。表中状态仅指计划基线，实测另记。

## 数据准入

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.data.refs | hh.data.refs | WA | C | 分别载入六套剧本，再把首条 counterId 改为 missing | planned |
| T.data.unique | hh.data.unique | WA | C | 复制剧本 3 首条部署至另一合法格 | planned |
| T.data.grid | hh.data.grid | WA | C | 读取 0824，再删除它的一条反向邻接 | planned |
| T.data.tables | hh.data.tables | WA | C | 删除蒋军表骰点 6 的 2/1 单元格 | planned |
| T.data.edges | hh.data.edges | WA | C | 删除 0003 南向河边标记，保留全局边 | planned |
| T.data.units | hh.data.units | WA | C | 清空一枚部队编制，再单独检查第 63 军 | planned |
| T.data.placement | hh.data.placement | WA | C | 读取剧本 3 的 3011，并将另一剧本双方首枚移到同一可通行格 | planned |
| T.data.roster | hh.data.roster | WA | C | 核查两兵团任选兵力、181 师、装甲及 296 师 | planned |
| T.data.input | hh.data.input | WA | C | 删除剧本或破坏地图 JSON | planned |
| T.data.zones | hh.data.zones | WA | C | 比对一纵、徐州和 238 师，再将 238 师移至 2618 | planned |
| T.data.report | hh.data.report | WA | C | 从根目录运行扫描，检查 JSON 和退出码 | planned |

## 试玩与命令

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.play.select | hh.play.select | WB | H | 在试玩格叠放甲乙，选乙并预览后取消 | planned |
| T.play.move | hh.play.move | WB | I | 甲有 3 点移动力，经一段无敌控道路至空格 | planned |
| T.play.combat | hh.play.combat | WB | I | 无修正解放军攻 6 对防 3，骰 1 | planned |
| T.play.handoff | hh.play.handoff | WB | H | 交接给蒋军后尝试操作解放军移动 | planned |
| T.play.stale | hh.play.stale | WB | I | 以相同版本连续提交同一合法移动两次 | planned |
| T.play.guard | hh.play.guard | WB | I | 尝试越阶段、非相邻、重复选人或缺少目标 | planned |
| T.play.effects | hh.play.effects | WB | I | 红方双单位攻 6 对防 3 骰 3 | planned |
| T.play.reply | hh.play.reply | WB | I | 蒋军双单位攻 8 对防 4 骰 6 | planned |
| T.play.bundle | hh.play.bundle | WB | I | 从原数据构建并在无服务器环境载入，再破坏道路或战斗表 | planned |

## 阶段与编制

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.turn.command | hh.turn.command | WC | I | 移除指挥部后尝试休整下属 | planned |
| T.turn.order | hh.turn.order | WC | I | 第一回合从准备起依次完成全部选择并结束各阶段 | planned |
| T.turn.formation | hh.turn.formation | WC | I | 同编制甲已移动，转战斗后乙尝试进攻 | planned |
| T.turn.independent | hh.turn.independent | WC | I | 其他编制移动后让未行动的无色直属单位发起合法战斗 | planned |
| T.turn.sequence | hh.turn.sequence | WC | I | 解放军本阶段完成首次战斗后尝试移动未行动编制 | planned |
| T.turn.kmt | hh.turn.kmt | WC | I | 对同一具备条件单位分别尝试第一阶段移动和第二阶段进攻 | planned |

## 移动与控制

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.move.rail | hh.move.rail | WD | I | 蒋军先沿铁路运送 2 点再申请 1 点 | planned |
| T.move.town | hh.move.town | WD | I | 解放军经重镇通过或停留 | planned |
| T.move.engineer | hh.move.engineer | WD | I | 蒋军有工兵时渡河失败后选择重掷 | planned |
| T.move.zoc | hh.move.zoc | WD | U | 平原无工事，普通兵力 3 加一小规模，再增加 1 普通兵力 | planned |
| T.move.stop | hh.move.stop | WD | U | 有余力时走入敌控格再请求前进一步 | planned |
| T.move.chain | hh.move.chain | WD | U | 同一单位从敌控 A 到敌控 B，分别直走和经无控制 C 绕行，费用充足 | planned |
| T.move.stack | hh.move.stack | WD | U | 对无工事的 5 点和 6 点友军格各移入 1 普通兵力 | planned |
| T.move.river | hh.move.river | WD | U | 无工兵剩 3 点，固定骰 4 | planned |
| T.move.bridge | hh.move.bridge | WD | U | 蒋军步兵沿道路跨普通河流 | planned |
| T.move.quality | hh.move.quality | WD | U | 素质 2、移动力 4 沿道路走三格 | planned |
| T.move.water | hh.move.water | WD | U | 地面单位有充足移动力，尝试跨全湖海边 | planned |

## 战斗裁决

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.battle.shift | hh.battle.shift | WE | I | 夹击山地再对二级工事比对 | planned |
| T.battle.support | hh.battle.support | WE | I | 防方投入一次空援和 2 点重炮支援 | planned |
| T.battle.advance | hh.battle.advance | WE | I | 守军撤空后选参战单位进入 | planned |
| T.battle.armor | hh.battle.armor | WE | I | 坦克平原突击后守军撤空 | planned |
| T.battle.floor | hh.battle.floor | WE | U | 攻击 8 防御 3，无修正 | planned |
| T.battle.minimum | hh.battle.minimum | WE | U | 无自行突围，攻 2 对防 5 和防 4 | planned |
| T.battle.zero | hh.battle.zero | WE | U | 攻 1 对防 0，无其他修正 | planned |
| T.battle.cross | hh.battle.cross | WE | U | 单支攻击力 5 沿公路跨河攻击 | planned |
| T.battle.faction | hh.battle.faction | WE | U | 同为 2/1 骰 6，分别以解放军和蒋军进攻 | planned |
| T.battle.loss | hh.battle.loss | WE | U | 普通单位兵力 3、2 同方参战且无整编例外，损 1 | planned |
| T.battle.prisoner | hh.battle.prisoner | WE | U | 蒋军同堆一次损 3，固定骰 3 和 4 分别重置运行 | planned |
| T.battle.retreat | hh.battle.retreat | WE | U | 正常守军收到下划线结果，所有撤退方向均为敌控 | planned |

## 对局连续性

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.save.invalid | hh.save.invalid | WF | I | 导入未知版本或篡改单位位置 | planned |
| T.save.pending | hh.save.pending | WF | I | 产生合法待选损失对象后提交结束阶段 | planned |
| T.save.resume | hh.save.resume | WF | I | 固定骰序列 4、6，在首骰后待选时保存重载，与不中断组作相同选择 | planned |
| T.save.undo | hh.save.undo | WF | I | 渡河失败后请求撤回 | planned |
| T.save.failure | hh.save.failure | WF | I | 保留上次存档，模拟新快照写入失败 | planned |

## 剧本三开局

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.setup.init | hh.setup.init | WG | I | 建立剧本 3，停在移除计分前 | planned |
| T.setup.deploy | hh.setup.deploy | WG | I | 将应部署在碾庄集或相邻格的第七兵团普通单位放在 3009，再改至有容量的 2910 | planned |
| T.setup.damage | hh.setup.damage | WG | U | 25、64、100、44 军按序骰 3、4、5、1 | planned |
| T.setup.cap | hh.setup.cap | WG | U | 五个符合条件单位按已确定顺序连续骰 1 | planned |
| T.setup.replace | hh.setup.replace | WG | I | 部署刘峙后进入 11 月 11–12 日回合开始 | planned |
| T.setup.reinforce | hh.setup.reinforce | WG | I | 2424 可用，连续两回合依次骰 4、5，再推进一回合 | planned |
| T.setup.queue | hh.setup.queue | WG | C | 以核定名单比对开局已部署与待援 ID | planned |

## 后勤与空军

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.supply.air | hh.supply.air | WH | U | 11 月原有 7 点，准备阶段骰 2、3 | planned |
| T.supply.route | hh.supply.route | WH | U | 唯一通道 A-B-C，敌控仅在 A 或仅在 B，分别检查 | planned |
| T.supply.pla | hh.supply.pla | WH | I | 普通部队在指挥范围且可通指挥部，切断唯一源线再恢复 | planned |
| T.supply.kmt | hh.supply.kmt | WH | I | 指挥部余 3 点，两支下属均在范围且可达，执行一次检查 | planned |
| T.supply.drop | hh.supply.drop | WH | U | 敌控覆盖指挥部，空军 3 点，骰 5 | planned |
| T.supply.block | hh.supply.block | WH | I | 分别在仅受敌控和被敌军占据的指定增援格尝试入场 | planned |

## 战术与补员

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.action.fort | hh.action.fort | WJ | U | 有效非纯小规模守军，原 4/1 分别守一级和二级工事 | planned |
| T.action.remove | hh.action.remove | WJ | I | 正常单位放弃行动拆除所在格工事 | planned |
| T.action.rest | hh.action.rest | WJ | U | 未孤立且无敌控的失能单位休整 | planned |
| T.action.political | hh.action.political | WJ | U | 正常目标获得橙色 0 | planned |
| T.action.militia | hh.action.militia | WJ | U | 地方武装放弃行动转换为民团 | planned |
| T.action.sweep | hh.action.sweep | WJ | U | 兵力 2 的蒋军扫荡相邻民兵，独立骰 5、6 | planned |
| T.action.reserve | hh.action.reserve | WJ | I | 有场外储备，一个新编制被全歼 | planned |
| T.action.repair | hh.action.repair | WJ | U | 增援阶段用 2 点补员恢复受损步兵 | planned |

## 事件与终局

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.score.siege | hh.score.siege | WK | I | 首次攻工事原骰 1，检查本回合与下回合攻工事修正 | planned |
| T.score.order | hh.score.order | WK | U | 第二兵团持续被围至下回合，无友军和有一个合格友军分别骰 4 | planned |
| T.score.bonus | hh.score.bonus | WK | U | 第二和第十三兵团各一单位邻接 2910，分别关闭和开启空投手谕结算一回合 | planned |
| T.score.points | hh.score.points | WK | U | 开启空投手谕，终局清算 3，不提供骰序列 | planned |
| T.score.town | hh.score.town | WK | U | 不含徐州，持有三个有效重镇及一个边缘重镇，再增加一个有效重镇 | planned |
| T.score.heavy | hh.score.heavy | WK | U | 第二兵团累计损失从 8 到 9，未歼灭 | planned |
| T.score.empty | hh.score.empty | WK | I | 移除一方最后一个在场单位，对手尚有正常单位 | planned |
| T.score.isolated | hh.score.isolated | WK | I | 一方尚有两支部队，仅一支孤立，再令另一支也孤立 | planned |
| T.score.bengbu | hh.score.bengbu | WK | I | 解放军取得 2424 控制权，再请求移动 | planned |
| T.score.twenty | hh.score.twenty | WK | I | 清算由 19 增至 20 | planned |
| T.score.reroll | hh.score.reroll | WK | I | 蒋军计分后领先 5，清算 1，骰序列分别为 1、1 与 1、2 | planned |
| T.score.final | hh.score.final | WK | U | 排除直接胜负，解放军减蒋军最终分差依次为负一、零、正一 | planned |
| T.score.enemy | hh.score.enemy | WK | U | 分别消灭一个解放军普通旅和一枚民兵 | planned |

## 离线交付

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.release.offline | hh.release.offline | WL | H | 离线解压至中文路径，双击游戏入口 | planned |
| T.release.engage | hh.release.engage | WL | I | 选敌格、跨格勾选、交接刷新、掷骰 | planned |
| T.release.resolve | hh.release.resolve | WL | I | 6 对 3 骰 4，分配损失、读档、撤退、挺进及空援对照 | planned |
| T.release.reject | hh.release.reject | WL | I | 分别导入截断 JSON、未知版本和不存在的单位 ID | planned |
| T.release.export | hh.release.export | WL | H | 导出后关闭页面，新会话导入同一文件 | planned |
| T.release.game | hh.release.game | WL | H | 按手工流程完成两局，其中一局跨会话 | planned |
| T.release.viewer | hh.release.viewer | WL | H | 开局后另开 viewer/index.html，加载剧本 3，选格并切换编辑模式 | planned |
| T.field.formation | hh.field.formation | WM | I | 华野一纵选择移动不限制中野一纵进攻，旧档按已行动单位迁移。 | planned |
| T.field.politics | hh.field.politics | WM | I | 在场指挥部所属编制对邻接孤立目标每阶段一次，按表核算损失和补员，读档不可重掷。 | planned |
| T.field.fort | hh.field.fort | WM | I | 检查指挥范围、运输线和重镇限制，工兵本格升级，拆除计疲惫，超堆叠禁止进攻。 | planned |
| T.field.militia | hh.field.militia | WM | I | 转换消耗行动，读档保留两面属性；相邻两级蒋军扫荡仅骰六消灭，不得分。 | planned |
| T.field.evade | hh.field.evade | WM | I | 掷骰达到进攻方最高移动力并有安全无河邻格时中止交战，读档后可选撤退格。 | planned |
| T.field.return | hh.field.return | WM | I | 疲惫及失能分别延后一、二回合入场；被消灭者重建扣一点，入场受边界和堆叠限制。 | planned |
| T.field.panel | hh.field.panel | WM | I | 离线包可选民兵切换并保存，重载后显示新面，政攻与工事列出合法目标。 | planned |
| T.session.locate | hh.session.locate | WN | I | 输入四位格号或唯一地名可居中并标记，未知地名反馈错误，定位不更改进攻名单、待决与存档。 | planned |
| T.session.zoom | hh.session.zoom | WN | I | 全图包含整张地图，非边缘处滚轮缩放保持光标指向的地图坐标，取消拖动后不再平移。 | planned |
| T.session.guide | hh.session.guide | WN | I | 八个阶段、守方交接与终局分别指明下一步。结束行动前显示尚未行动的在场单位数，取消后局面不变。 | planned |
| T.session.preview | hh.session.preview | WN | I | 按当前阵营、战比列和修正展示六种原骰对应的裁决，支持临界值截断，预览不消耗骰次，交接后按守方选择更新。 | planned |
| T.session.retreat | hh.session.retreat | WN | I | 撤退或提前转移时仅高亮可选格，点击合法格预览、再确认提交，非法格与取消不改存档。 | planned |
| T.session.report | hh.session.report | WN | I | 按回合筛选行动及得分来源，显示积分、规则条款和终局结果，导出可读文本，导入的文本不作为 HTML 执行。 | planned |
| T.session.journal | hh.session.journal | WN | I | 剧本行动记录超过 240 条后仍保留首条，战斗掷骰写明参战双方和结果，导出再导入顺序不变。 | planned |
| T.session.order | hh.session.order | WN | I | 默认关闭，只允许首回合准备阶段切换；读档保持，开启后两兵团同时邻接仍只加 2 分，终局每点清算计 1 分且不掷清算骰。 | planned |
| T.opening.preset | hh.opening.preset | WO | I | 新局 191 枚不敌我混叠，碾庄集及相邻格 3 个一级和 1 个二级、徐州邻格 4 个一级和 1 个二级均有蒋军。豫西两民兵分属两区。 | planned |
| T.opening.deploy | hh.opening.deploy | WO | I | 蒋军先调位，解放军后调位。拒绝错方、固定格越界、禁入、敌占及超堆叠，调整工事不能破坏数量或留空，确认后锁定。 | planned |
| T.opening.roster | hh.opening.roster | WO | I | 六、八兵团各选四点，六兵团指挥部另计。换入待援单位后原单位回队，不重复、不含 181 师。 | planned |
| T.opening.damage | hh.opening.damage | WO | I | 四军按 25、64、100、44 顺序掷骰。3、4、5、1 仅 64 和 100 军各需自选一级，拒绝跨军与 148 师，刷新后不重掷。 | planned |
| T.opening.markers | hh.opening.markers | WO | I | 部署时可翻面且不占用首回合行动。仅补给源十格内且非敌占重镇可选，敌控区须驻军，恰好十五枚方可确认。 | planned |
| T.opening.attrition | hh.opening.attrition | WO | I | 所有在场单位先邻敌后其他，同优先级按算子编号。连续骰一在第 4 点停止，无一则全部判定，实际骰次与记录一致。 | planned |
| T.opening.score | hh.opening.score | WO | I | 移除名单、初损记入损失和计分账本，第三绥区、剿总及指挥部得分有来源，民兵不送分，导入后不重复。 | planned |
| T.opening.assembly | hh.opening.assembly | WO | I | 历史选项默认关，开启后有关单位离蚌埠超过两格即移除余下待援，恰好两格及其他部队不触发，296 师不受影响。 | planned |
| T.opening.handoff | hh.opening.handoff | WO | I | 离线页面从蒋军部署到解放军确认，恢复后可走完四回合。旧档跳过初始化，非法中间态拒绝加载。 | planned |
| T.events.logistics | hh.events.logistics | WP | I | 校验铁路补给源连通、徐剿离开 2310 上限降为 9、独立运输支队每回合限一次掷 1D6 ≥4。 | planned |
| T.events.refugees | hh.events.refugees | WP | I | 校验徐州难民 1–4 回合封锁徐蚌道路及主力恐惧症邻接徐州即胜。 | planned |
| T.events.xubeng | hh.events.xubeng | WP | I | 校验迫近作业 +1/+2、徐蚌会战失利重镇即算与取消素质修正、自行突围移除工事进攻。 | planned |
| T.events.campaign | hh.events.campaign | WP | I | 校验南北对进、转进淮河、张克侠何基沣、廖运周、王张十一纵、电报大捷、孙元良与占领徐州。 | planned |
| T.events.reorg | hh.events.reorg | WP | I | 校验解放军耗 2 补员放置整编旅及蒋军编制全歼下回合放置整编师。 | planned |
| T.scenarios.scen12 | hh.scenarios.scen12 | WP | I | 校验剧本 1/2 突然打响、增援波次、296 师掷 6、党产物资及胜负阈值。 | planned |
| T.scenarios.scen4 | hh.scenarios.scen4 | WP | I | 校验剧本 4 初设、徐蚌失利、僵持跳过行动、11/25-26 补员 +2 及胜负阈值。 | planned |
| T.scenarios.scen56 | hh.scenarios.scen56 | WP | I | 校验剧本 5/6 树皮充饥、预备 35 军、战役/战略僵持选项及大胜判定。 | planned |
| T.scenarios.switcher | hh.scenarios.switcher | WP | I | 校验离线包六剧本切换、独立存档槽位与跨剧本导入拦截。 | planned |
| T.fullrules.phases | hh.fullrules.phases | WQ | I | 校验完整规则十阶段循环与解三/蒋三二选一行动。 | planned |
| T.fullrules.fatigue | hh.fullrules.fatigue | WQ | I | 校验疲劳超素质转换、民兵免疫与永动机仅战斗加疲劳。 | planned |
| T.fullrules.march | hh.fullrules.march | WQ | I | 校验取消蒋军素质格数限制、缓速行军、山地疲劳与行军混乱。 | planned |
| T.fullrules.rest | hh.fullrules.rest | WQ | I | 校验完整休整优先级、敌前休整掷骰与荣升主力。 | planned |
| T.fullrules.tactics | hh.fullrules.tactics | WQ | I | 校验夜袭、白刃肉搏与梯次攻势裁决与损失优先。 | planned |
| T.fullrules.campaign_opts | hh.fullrules.campaign_opts | WQ | I | 校验协同、维护交通、徐剿物资转配与坦克大队补充。 | planned |
| T.fullrules.reinforce_combat | hh.fullrules.reinforce_combat | WQ | I | 校验场外增援战斗清空入场与受阻留队。 | planned |
| T.fullrules.ui | hh.fullrules.ui | WQ | I | 校验离线包十阶段时间线、疲劳/永动机显示、缓速与存档恢复。 | planned |
| T.preflight.access | hh.preflight.access | WR | I | 普通进场与增援战斗共享到达日期、在册单位和目标格。拒绝提前、已移除、非待援、错误格号且不消耗骰次。 | planned |
| T.preflight.resolve | hh.preflight.resolve | WR | I | 同一单位每个增援阶段至多进攻一次或场外休整一次。清空则幸存者入场，受阻留队，阵亡出队，存档保持限制，预备军只扣一次分。 | planned |
| T.preflight.attack | hh.preflight.attack | WR | I | 离线包列出受阻增援格，可选同阵营多枚待援、确认战斗或取消，超叠拒绝，提供场外休整入口。 | planned |
| T.preflight.promote | hh.preflight.promote | WR | I | 完整规则增援阶段可确认移除同格民兵，消耗一点补员，受损步兵恢复一级。取消、跨格、缺资源均不扣点。 | planned |
| T.preflight.matrix | hh.preflight.matrix | WR | I | 离线包与构建一致，六剧本两套规则逐步存读可到终局，独立槽位隔离，终局锁定。核对各剧本帮助、战报与扣分符号。 | planned |
| T.preflight.files | hh.preflight.files | WR | I | 中文路径离线脚本跨实例存读，拒绝不可读文件，关闭本地存储后导出。 | planned |
| T.sound.offline | hh.sound.offline | WS | I | 13 个 Kenney CC0 短音效与单文件一致，启动静默，不请求网络。 | planned |
| T.sound.cues | hh.sound.cues | WS | I | 选子、移动、落子、战斗、骰点、损失、补员、阶段、回合、终局、撤销和错误按操作播放，单次裁决只取一个主音效。 | planned |
| T.sound.settings | hh.sound.settings | WS | I | 可试听、调音量和静音，设置独立持久化，存储或音频不可用时仍能对局。 | planned |
| T.pointer.cursor | hh.pointer.cursor | WT | I | 空地可拖拽，拖动显示抓取，部队、合法移动、部署、进攻与禁止目标有对应指针。右键不触发左键或拖拽。 | planned |
| T.pointer.lock | hh.pointer.lock | WT | I | 选择部队、路线、战斗目标或待援编组后锁定冲突命令，保留定位、平移和缩放。无效点击保留当前选择。 | planned |
| T.pointer.cancel | hh.pointer.cancel | WT | I | 游戏右键屏蔽默认菜单，与 Esc 和取消按钮共用逻辑。先关弹窗，再取消目的地、单位或整组进攻，空闲时不撤销。 | planned |
| T.pointer.pending | hh.pointer.pending | WT | I | 掷骰前可取消交战，掷骰后只取消撤退或转移预选，不跳过强制选择，不更改骰次、存档与损失。 | planned |
| T.ai.fair | hh.ai.fair | A1 | I | 保持公开局面不变，只换真实种子、后续脚本和撤销快照，验证输出和理由一致且原存档未改。 | planned |
| T.ai.owner | hh.ai.owner | A1 | I | 交换玩家阵营验证终局、待决、部署、共享增援与行动阶段归属，人不代选。 | planned |
| T.ai.legal | hh.ai.legal | A1 | I | 验证越区、超叠、先移后攻、蒋一移动、过期提案均被拒且不耗骰，合法序列可重放。 | planned |
| T.ai.setup | hh.ai.setup | A2 | I | 固定四次命中排除 148 师、15 枚有效标记、补员不足不提交、敌占蚌埠不普通入场与空投重算。 | planned |
| T.ai.formation | hh.ai.formation | A2 | I | 构造甲编制双枚合攻、乙编制安全占镇与独立单位，验证乙先移、甲保留合攻。 | planned |
| T.ai.score | hh.ai.score | A2 | I | 验证直取蚌埠、阻断必败、徐州 +2、有效镇 3→4 +1、边缘镇不计与无重复计分。 | planned |
| T.ai.odds | hh.ai.odds | A2 | U | 验证 2809 攻 2810 单/双枚六面期望攻损、守损与迫退标记且不改真实骰次。 | planned |
| T.ai.pending | hh.ai.pending | A2 | I | 两方分别担任 defend/loss/retreat/evade/advance/reroll，验证合法响应、不代选与允许跳过/停止。 | planned |
| T.ai.session | hh.ai.session | A3 | I | 验证离线包暂停、单步、速度、理由展示、接管、旧 jobId 失效及右键不回滚。 | planned |
| T.ai.resume | hh.ai.resume | A3 | I | 验证部署、共享阶段、攻防、分损和终局前重载人机封装存档一致，保留旧双人档。 | planned |
| T.ai.progress | hh.ai.progress | A3 | I | 注入无路可走、重复提案、超预算、线程失败和空必选项，验证合法结束或暂停接管。 | planned |
| T.ai.strength | hh.ai.strength | A4 | I | 冻结基准对手 B0 与留出种子，双向换边运行记录合法率、卡局、胜平负、分差与耗时。 | planned |
| T.playback.motion | hh.playback.motion | WU | I | 移动与铁运显示实际路径、方向和部队，按实际终点截断路线，减少动态效果时保留静态箭头。 | planned |
| T.playback.combat | hh.playback.combat | WU | I | 攻防来源、骰点和损失在地图上可读，区分实际减员、歼灭和待分损，提前转移不复用旧骰点。 | planned |
| T.playback.pace | hh.playback.pace | WU | I | 电脑按动作复杂度停留并提供三档速度，暂停和单步不连走，速度切换撤销旧计时。 | planned |
| T.playback.inspect | hh.playback.inspect | WU | I | 可定位并回看近期行动标记，回看暂停电脑且不改局面，新局清空记录。 | planned |
| T.atlas.layers | hh.atlas.layers | WV | I | 逐层开关不改变局面，按选中部队显示路线与消耗，威胁注明推演条件。 | planned |
| T.atlas.status | hh.atlas.status | WV | I | 缩放切换简略及详细标识，核对孤立与疲惫。 | planned |
| T.atlas.mini | hh.atlas.mini | WV | I | 点击跳转、移动视口并在换局时清除交战位置。 | planned |
| T.cinema.odds | hh.cinema.odds | WW | I | 在基础及可选规则下枚举骰面，概率合计为一且不消耗真实骰点。 | planned |
| T.cinema.sequence | hh.cinema.sequence | WW | I | 固定战局验证骰点与结果格匹配，分损后展示翻面或移除和退进。 | planned |
| T.cinema.skip | hh.cinema.skip | WW | I | 切换档位、跳过及减少动画均不改裁决，避免延迟旧动画覆盖新局。 | planned |
| T.command.navigate | hh.command.navigate | WX | I | 定位不提交命令，输入框、弹窗、电脑和待决状态不抢快捷键。 | planned |
| T.command.filter | hh.command.filter | WX | I | 按相邻目标和进攻资格筛选，结束前列出遗漏单位。 | planned |
| T.command.group | hh.command.group | WX | I | 逐个验证路线及堆叠，遇掷骰或待决停止，错误不提交违规动作。 | planned |
| T.command.drag | hh.command.drag | WX | I | 已选算子拖至可达格仅预览，可取消且空白处拖动仍平移。 | planned |
| T.command.panel | hh.command.panel | WX | I | 宽度改变重算视口，折叠时可恢复操作。 | planned |
| T.command.slots | hh.command.slots | WX | I | 手动槽与滚动回合档独立，损坏拒绝载入，人机恢复暂停并保留席位。 | planned |
| T.strategy.plan | hh.strategy.plan | WY | I | 检验解放军聚歼与阻援、蒋军解围与保卫交通、终局抢分的方向。 | planned |
| T.strategy.maneuver | hh.strategy.maneuver | WY | I | 前一单位行军后其他编制仍能机动，远端决定性目标不会被廉价短路线挤掉。 | planned |
| T.strategy.response | hh.strategy.response | WY | I | 困难档考虑敌方有效支援与反击威胁，选择合法应对且不读取未来骰点。 | planned |
| T.strategy.levels | hh.strategy.levels | WY | I | 切换难度不改变局面，读档保留难度，旧档默认普通，换边对局验证推进。 | planned |
| T.review.record | hh.review.record | WZ | I | 两方及编组共用记录，拒绝命令不入史，撤销只回退对应动作。 | planned |
| T.review.persist | hh.review.persist | WZ | I | 重载保持时间线，旧档从接续点开始，损坏历史拒绝导入。 | planned |
| T.review.timeline | hh.review.timeline | WZ | I | 可定位首末帧与指定回合，关闭停止播放，不改变棋盘和骰序。 | planned |
| T.review.map | hh.review.map | WZ | I | 对照移动前后位置、可见战线、筛选路线与重镇易手，保留中间格。 | planned |
| T.review.loss | hh.review.loss | WZ | I | 分损以实际扣减计，补员不抵销，排除非伤亡撤离和荣升。 | planned |
| T.review.battle | hh.review.battle | WZ | I | 合并连续裁决，不将取消进攻计为战斗，可定位战斗及城市变化。 | planned |
| T.review.report | hh.review.report | WZ | I | 核对胜负原因、累计损失、逐回合战果、城市变化和得分，旧档提示统计范围。 | planned |

## M19 重大战果与战场事件

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.moments.rules | hh.moments.rules | E19 | I | 六剧本各放一段固定命令，含无效输入、待决选择和终局。 | planned |
| T.moments.ai | hh.moments.ai | E19 | I | 剧本 3 分别操控红蓝，动画中跳过、暂停、切换详略。 | planned |
| T.moments.facts | hh.moments.facts | E19 | C | 投递未决攻击、取消、完整分损链及缺少参战方的旧帧。 | planned |
| T.moments.supply | hh.moments.supply | E19 | U | 固定有出口、封闭、局部失联、内出、外援及原因未知六组快照。 | planned |
| T.moments.battle | hh.moments.battle | E19 | U | 对照重镇两次换手、同帧重创与歼灭、等攻防、低攻防及撤离。 | planned |
| T.moments.cue | hh.moments.cue | E19 | H | 在预选行军、待决分损、电脑连续行动时分别触发多条事件。 | planned |
| T.moments.branch | hh.moments.branch | E19 | I | 占镇后撤销，改道，读旧槽并回放两次。 | planned |
| T.moments.failure | hh.moments.failure | E19 | I | 分别注入监听器异常、坏资源和档案配额耗尽，检查原存档槽。 | planned |

## M20 成就与勋章

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.medals.catalog | hh.medals.catalog | E20 | C | 逐枚执行边界样例，检查隐藏条件与跨局计数。 | planned |
| T.medals.award | hh.medals.award | E20 | I | 在门槛前后撤销、重做、完成对局并重复导入终局。 | planned |
| T.medals.gallery | hh.medals.gallery | E20 | I | 打开普通、隐藏及已解锁项目，分别保留与移除关联复盘。 | planned |

## M21 战役评价与战绩档案

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.career.grade | hh.career.grade | E21 | U | 使用六剧本双方评分样例，核算边界分、平局、败局高分及接续档。 | planned |
| T.career.stats | hh.career.stats | E21 | I | 登记胜平负各一局，加入双人局、换边局、中断局和导入复盘。 | planned |
| T.career.once | hh.career.once | E21 | I | 同局多槽结算，模拟写中断和重启，使用相同种子开新局。 | planned |
| T.career.port | hh.career.port | E21 | I | 合并两次相同档案后尝试截断文件与未知主版本。 | planned |

## M22 部队战史与功勋

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.honours.service | hh.honours.service | E22 | U | 构造改隶前后移动、铁路、退却、占镇、补员及缺少守军的旧档。 | planned |
| T.honours.credit | hh.honours.credit | E22 | U | 两攻一守含多步分损，重复播放后汇总。 | planned |
| T.honours.rank | hh.honours.rank | E22 | I | 构造并列、零参战与撤编单位，打开履历点击原战斗。 | planned |

## M23 历史百科与战役档案馆

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.archive.source | hh.archive.source | E23 | C | 核对缺日期、缺出处、图像无使用依据和已核验条目。 | planned |
| T.archive.entry | hh.archive.entry | E23 | H | 断网从同名人物、改隶部队、城镇和铁路进入并返回。 | planned |
| T.archive.date | hh.archive.date | E23 | I | 检查不同起始日期的相同回合号、跨日、空日期与提醒关闭。 | planned |

## M24 历史对照与改写历史

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.contrast.time | hh.contrast.time | E24 | U | 核对相邻、交叠、接续档和范围外四种日期区间。 | planned |
| T.contrast.map | hh.contrast.map | E24 | H | 选择同一格切换三视图，再载入缺坐标的历史片段。 | planned |
| T.contrast.summary | hh.contrast.summary | E24 | I | 比较完整记录、同日异地事件和仅有一侧证据的记录。 | planned |

## M25 战役纪实与精彩回放

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.film.pick | hh.film.pick | E25 | U | 输入乱序、同帧、撤销、重复及零事件样本。 | planned |
| T.film.play | hh.film.play | E25 | I | 固定时钟分别播放长短局，中途跳转并退出，比较档案前后内容。 | planned |
| T.film.keepsake | hh.film.keepsake | E25 | H | 用长中文标题、特殊符号和缺图档逐项导出，在离线环境重新打开。 | planned |
| T.film.share | hh.film.share | E25 | I | 在空档案环境打开导出文件，再导入伪造格号、脚本字段和错误版本。 | planned |

## M26 视听与战场氛围

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.ambience.sound | hh.ambience.sound | E26 | H | 离线切换地图、指挥部、行军、铁路、战斗和终局，刷新后试听。 | planned |
| T.ambience.scene | hh.ambience.scene | E26 | H | 在堆叠单位上触发多项演出，切换减弱动态并测试拖拽和取消。 | planned |
| T.ambience.offline | hh.ambience.offline | E26 | H | 同机断网对比全关、全开及资源解码失败，记录样本与环境。 | planned |

## M27 指挥部与战役大厅

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.hall.launch | hh.hall.launch | E27 | I | 分别从空环境、旧自动档、损坏最近档和暂停人机档启动。 | planned |
| T.hall.browse | hh.hall.browse | E27 | H | 在分损待决和电脑行动间隙切入大厅，逐项访问后返回。 | planned |

## M28 自选挑战与战役收藏

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.collection.goals | hh.collection.goals | E28 | I | 七类逐项跨越阈值，尝试挑战失败后照常获胜；缺少历史对照时禁用对应项。 | planned |
| T.collection.undo | hh.collection.undo | E28 | I | 依次执行非法撤销、复盘后退、合法撤销和读取撤销前槽。 | planned |
| T.collection.notes | hh.collection.notes | E28 | I | 收藏同一战斗两次、写含标签的备注、移除来源并取消收藏。 | planned |
| T.collection.retry | hh.collection.retry | E28 | I | 比较两局、取消再战、确认再战，再打开旧档和外部分享文件。 | planned |

## 邳县初战

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.lesson.sandbox | hh.lesson.sandbox | TR | I | 在待决战斗时进入，操作后重开、退出并核对局面。 | planned |
| T.lesson.march | hh.lesson.march | TR | I | 误点、预选、右键取消后再确认移动。 | planned |
| T.lesson.battle | hh.lesson.battle | TR | I | 选择目标和两支部队，重选、移交守方并裁决。 | planned |
| T.lesson.finish | hh.lesson.finish | TR | I | 完成一轮，试答、重练，对比正式局存储。 | planned |

## 进阶教学

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.training.courses | hh.training.courses | TR | I | 入门中途切换四课，重练、取消后退出。 | planned |
| T.training.deploy | hh.training.deploy | TR | I | 预选与取消，选择初损承担者，兰陵镇换邳县并确认。 | planned |
| T.training.supply | hh.training.supply | TR | I | 先跳过再空投，核对结算前后库存、空军与孤立。 | planned |
| T.training.ring | hh.training.ring | TR | I | 运行缺口对照，选择七纵进入 2808，推进后勤并辨析被围与孤立。 | planned |
| T.training.reserve | hh.training.reserve | TR | I | 分别选择两名待援单位，核对蚌埠入场、补员与阶段。 | planned |

## 地图操作

| 用例 | 需求 | 包 | 层 | 输入与步骤 | 状态 |
|---|---|---|---|---|---|
| T.quick.move | hh.quick.move | MQ | I | 同格切换、编组改道、取消、再次点击单兵目的地。 | passed |
| T.quick.fight | hh.quick.fight | MQ | I | 选目标和两队、交接、裁决、分损、确认退路、结束挺进。 | passed |
| T.quick.setup | hh.quick.setup | MQ | I | 核对部署结果、空军点和蚌埠队列。 | passed |
| T.quick.guard | hh.quick.guard | MQ | I | 尝试过期命令、折叠、缩放、切换电脑和终局。 | passed |
| T.quick.area | hh.quick.area | MQ | I | 框选、增减、取消、阶段限制。 | passed |
| T.quick.march | hh.quick.march | MQ | I | 对照逐枚命令，验证队形、集结和失败不落盘。 | passed |
