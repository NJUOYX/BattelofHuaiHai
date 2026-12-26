# M8 六大历史剧本、战役事件与整编验收

[多剧本离线单文件](../game/huaihai.html) · [设计源](design.xml) · [集成用例](../game/tests/integration/scenarios.test.mts) · [M7 基线](m7_report.md)

## 新增内容

1. **全部 15 项战役事件与后勤扩展**（[events.mts](../game/core/events.mts)）：
   - 后勤扩展（淮 1.22–1.24）：连通补给源的铁路补给源动态计算、徐州剿总指挥部离开 `2310` 后搭载上限降至 9 并截断余量、独立运输支队每回合限一次掷 1D6 ≥4 临时有补给。
   - 难民与主力恐惧症（淮 1.3）：海州难民/徐州难民道路封锁、主力恐惧症下解放军进入 `2310` 邻格即胜。
   - 迫近作业、徐蚌会战失利与自行突围（淮 1.3）：攻工事原始骰 `1` 下回合起 +1（二次 +2）；满足六条件任二触发徐蚌失利并立即结算重镇奖励、取消政攻素质修正；失利后被围工事堆叠可掷骰移除工事并突围进攻。
   - 其余被动事件（淮 1.3）：南北对进（失利前 +1 / 失利后 +5）、转进淮河（边界格离场计分）、张克侠/何基沣额外政攻、廖运周移除 14/85 军加补员、王张十一纵改归华野、电报大捷清算 -1、孙飞将军元良撤退指令、占领徐州后空军多掷 1 骰去最大且行动阶段恢复炮兵。
   - 整编旅/师（基 9.3 / 淮 1.11–1.12）：解放军增援阶段耗 2 点补员在在场指挥部放置整编旅；蒋军任一编制被全歼后下回合增援阶段可在在场指挥部放置整编师并继承编制。
2. **六大官方历史剧本**（[catalog.mts](../game/scenarios/catalog.mts)）：
   - **剧本 1 / 2《徐东风暴》（中 7 回合 / 长 9 回合）**：11 月 5-6 日起从解放军第二行动开打（突然打响），增援波次（蚌埠、渤海、十二兵团、中野侧击及提前急进），296 师掷 6 入场，党产物资可选规则，按 6 分 / 12–13 分门槛结算。
   - **剧本 3《主力对决》（短 4 回合）**：完整保留 M7 正式开局、历史选项与独立存档槽位 `huaihai.scen3.v2`。
   - **剧本 4《鏖战津浦线》（长 10 回合）**：11 月 23-24 日起，开局已触发徐蚌失利、清算 3、补员 0、十二兵团补给 2，29 级优先级初损，准备阶段僵持判定 ≥5 跳过行动，11/25-26 补员 +2，按 11–15 分门槛结算。
   - **剧本 5 / 6《大决战》（长 18 回合 / 巨 33 回合）**：支持树皮充饥（终局无补给联络线单位移除计分）、11/29-30 预备第 35 军（VP -2）、战役僵持/战略僵持选项，以及 `0–5` 平局 / `≥6` 获胜 / `≥12` 大胜判定。
3. **多剧本离线切换器**（[release.html](../game/ui/release.html)、[release.js](../game/ui/release.js)）：顶栏下拉框切换 6 套剧本，按剧本隔离存档槽位并拦截跨剧本导入；保留 `huaihai.scen3.v2` 兼容旧存档。

## 证据

对应能力 `hh.events` 与 `hh.scenarios`、工作包 `WP` 与 `T.events.*` / `T.scenarios.*` 共 9 项用例，全部通过。

| 用例 | 来源及实现 | 观察结果 |
|---|---|---|
| T.events.logistics | 淮 1.22–1.24 · kmtRailwaySources、transportDetach、onUnitEnter | 铁路补给源连通 `2424`/`2016`/`2310`；徐剿离 `2310` 上限降至 9 并截断；独立运输支队限一次，骰 4 成功、骰 3 失败。 |
| T.events.refugees | 淮 1.3 · onUnitEnter、isRoadBlockedByRefugees | 徐剿离 `2310` 封锁徐蚌道路 1–4 回合；主力恐惧症下解放军进 `2309` 即胜。 |
| T.events.xubeng | 淮 1.3 · onBattleRoll、siegeBonus、checkXubengDefeat、onActionStart | 迫近作业次/再次触发依次 +1/+2；双条件触发徐蚌失利并立即结算 `final_towns`；被围工事堆叠骰 `4+1` 突围移除工事。 |
| T.events.campaign | 淮 1.3 · onOccupy、onPrep、onActionStart、onEndTurn、exitBoard | 电报大捷夺回徐州清算 -1；占领徐州恢复炮兵并标记空军规则；南北对进失利前 +1 / 失利后 +5；张何起义、王张十一纵改归华野及转进淮河离场计分通过。 |
| T.events.reorg | 基 9.3 / 淮 1.11–1.12 · deployReorg | 解放军耗 2 点补员在在场指挥部放置整编旅；蒋军全歼解锁下回合整编师入场并继承编制。 |
| T.scenarios.scen12 | 淮 2.0、3.0 · buildEarlyScenarioPack、start、finishCampaign | 剧本 1/2 为 7/9 回合，从 `解二` 突然打响；党产物资开启后抵 `2424` 得 +3 VP；11/7-8 可提前急进中野二纵（带疲惫）。 |
| T.scenarios.scen4 | 淮 5.0 · buildScen4Pack、onPrep、nextPhase | 10 回合，初设清算 3、补员 0、十二兵团补给 2、徐蚌失利；准备阶段骰 5 跳过行动；第 2 回合增援阶段补员 +2（若触发廖运周为 3）。 |
| T.scenarios.scen56 | 淮 6.0、7.0 · buildEarlyScenarioPack、onPrep、applyTreeBark | 剧本 5 为 18 回合，战役僵持骰 5 缩短至 17 回合，树皮充饥移除无联络线单位；剧本 6 为 33 回合，战略僵持双票休战跳过行动。 |
| T.scenarios.switcher | P4 · createCampaign、importSave、createCampaignStorage、loadScenario | 离线单文件切换 3→4→6→3 均正确更新回合与日期；跨剧本导入被拒绝；剧本 3 槽位保持 `huaihai.scen3.v2`。 |

## 浏览器复查

通过本机 HTTP（`127.0.0.1:8766`）加载重建后的 [game/huaihai.html](../game/huaihai.html)，桌面 `1280×720` 下无控制台错误、重叠或裁切：

- 默认加载剧本 3（`scen_3`），顶栏版本徽标 `M8`，显示 `开局 · 蒋军`。
- 切至剧本 1：显示 `第 1/7 回合 · 11月5-6日`，高亮 `解二`，日志显示 `突然打响：直接从解放军第二行动阶段开始`，侧栏显示 `党产物资`、`组建完毕` 开关。
- 切至剧本 4：显示 `第 1/10 回合 · 11月23-24日`，`清算 3`、`补员 0`，高亮 `准备`。走查发现初始空日志提示仍硬编码“剧本 3”，已改为动态显示 `g.spec.title` 并重建单文件。
- 切至剧本 6：显示 `第 1/33 回合 · 11月5-6日`，侧栏显示 `党产物资`、`战略僵持`、`组建完毕` 开关。
- 切回剧本 3：干净恢复 `scen_3` 独立存档状态。

## 复验命令

```powershell
node game/tools/tactics.mts
node game/tools/release.mts
node --test game/tests/contracts/*.test.mts game/tests/unit/*.test.mts game/tests/integration/*.test.mts game/tests/tactics.test.mts
python game/tools/check_m0.py M8
python game/tools/check_m0.py ALL
```

行为测试 **128 通过，0 失败，0 跳过**。项目关联检查 `M8` **9/9**、`ALL` **128/128**。技能 `trace.py` XML 只读导出退出码 `0`（16 个能力、15 个工作包、128 个唯一用例）。

> 备注：为避免 `南北对进` 干扰孤立的 `4.42` +2 VP 断言，`T.session.order` 夹具在推进第 4 回合末前于 `2114` 放置了 1 枚解放军单位。

## 仍待核项

- **完整规则**（疲劳值、第三行动、缓速行军、可选战术修正等 [rules_full.md](rules_full.md) 条款）与 **单人 AI / 联机**（用户已明确暂不考虑）不在本阶段范围内。
- 第 63 军背面实物、断网中文路径双击、真人完整对弈与跨会话浏览器文件导入仍待实机复核；未安装完整 LOBSTER 工具链与 `tsc`。
