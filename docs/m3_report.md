# M3 / WG–WK 剧本 3 核心规则验收记录

M3 四个工作包已全部完成纯函数核心实现、单元测试/集成测试与双向 `// lobster-trace:` 追溯核验（共 **34/34 项**需求）：

- **WG**（7 项与 D4 道路核验）：[game/scenarios/scen_3.mts](../game/scenarios/scen_3.mts)，明细见 [WG 验收记录](m3_wg_report.md)。
- **WH**（6 项，后勤与空军）：[game/core/supply.mts](../game/core/supply.mts) / [supply.test.mts](../game/tests/unit/supply.test.mts)。
- **WJ**（8 项，战术与补员）：[game/core/actions.mts](../game/core/actions.mts) / [actions.test.mts](../game/tests/unit/actions.test.mts)。
- **WK**（13 项，事件与终局）：[game/core/outcome.mts](../game/core/outcome.mts) / [outcome.test.mts](../game/tests/unit/outcome.test.mts)。

全部 3 个新增模块均按 `meta-doc-driven-dev` 先写失败测试（首次运行 3 个文件均因模块不存在报 `ERR_MODULE_NOT_FOUND`），再实现纯函数并通过全量回归。未改动 `assets/data/*`、`game/data/*`、`game/index.html`、`game/tactics.html` 或 `viewer/index.html`。

## 工作区证据

Windows，Node.js 26.3.0，Python 3.14.5。未运行 `tsc` 静态类型检查，未生成 LOBSTER HTML 覆盖报告。

```powershell
node --test game/tests/contracts/catalog.test.mts game/tests/integration/drill.test.mts game/tests/tactics.test.mts game/tests/integration/scen3_setup.test.mts game/tests/unit/supply.test.mts game/tests/unit/actions.test.mts game/tests/unit/outcome.test.mts
python game/tools/check_m0.py WH
python game/tools/check_m0.py WJ
python game/tools/check_m0.py WK
python game/tools/check_m0.py M3
python game/tools/check_m0.py ALL
python -X utf8 C:\Users\12193\.gemini\config\skills\meta-doc-driven-dev\scripts\trace.py docs/design.xml --out <tmp>
```

- **全量行为测试**：**88/88 通过**（WA 11 + WB 9 + M2 34 + WG 7 + WH 6 + WJ 8 + WK 13），0 失败、0 跳过。
- **关联检查**：`WH 6/6`、`WJ 8/8`、`WK 13/13`、`M3 34/34`、`ALL 88/88`。
- **XML 只读导出**：`trace.py` 退出码 `0`。

## 逐项验收（WH / WJ / WK，共 27 项）

| 包 | 需求与同名测试 | 实现函数 | 实测结果 |
|---|---|---|---|
| WH | `hh.supply.air` / `T.supply.air` | `resetAirPoints` | pass：11 月原 7 骰 `[2,3]` 重置为 5；12 月骰 `[4]` 为 4；`[6,6]` 封顶 12 |
| WH | `hh.supply.route` / `T.supply.route` | `hasSupplyLine` | pass：通道 `A-B-C` 敌控在端点 `A` 连通、在中间格 `B` 阻断 |
| WH | `hh.supply.pla` / `T.supply.pla` | `plaSupplySources`、`checkPlaSupply` | pass：切断源线后普通部队孤立而民兵仍受补给，恢复后复通 |
| WH | `hh.supply.kmt` / `T.supply.kmt` | `kmtActiveSupplySources`、`checkKmtSupply` | pass：指挥部余 3 点供应两支下属仅扣 1 次剩 2；余 0 时均孤立 |
| WH | `hh.supply.drop` / `T.supply.drop` | `resolveAirdropSupply` | pass：敌控下空军 3 点骰 5 剩 1 且搭载不变；骰 6 剩 1 且搭载 +1 |
| WH | `hh.supply.block` / `T.supply.block` | `canPlaceReinforcement` | pass：仅敌控格可入场，敌军占格返回 `enemy_occupied` 拒绝 |
| WJ | `hh.action.fort` / `T.action.fort` | `applyFortColumnCap` | pass：非纯小规模 `4/1` 一级封顶 `2/1`、二级封顶 `1/1`；纯小规模不限 |
| WJ | `hh.action.remove` / `T.action.remove` | `removeFort` | pass：拆工事后移除标记，单位疲惫且 `done`，重复调用拒绝 |
| WJ | `hh.action.rest` / `T.action.rest` | `restUnit` | pass：非孤立无敌控失能单位恢复为疲惫；孤立或敌控下拒绝 |
| WJ | `hh.action.political` / `T.action.political` | `resolvePoliticalOffensive` | pass：实测 `prisonerTable['政攻']` 骰 4 为 `0o`，目标疲惫且补员不增 |
| WJ | `hh.action.militia` / `T.action.militia` | `toggleMilitiaMode` | pass：地方武装翻面为民团（小规模、移 0、防 1、`done`） |
| WJ | `hh.action.sweep` / `T.action.sweep` | `resolveSweepMilitia` | pass：2 兵力蒋军扫荡相邻民兵，骰 5 保留、骰 6 移除 |
| WJ | `hh.action.reserve` / `T.action.reserve` | `unlockReorgDivision`、`deployReorgDivision` | pass：全歼新编制仅解锁 1 名额，当回合拒入、下回合增援阶段可入 |
| WJ | `hh.action.repair` / `T.action.repair` | `repairPlaInfantry` | pass：增援阶段扣 2 补员恢复 1 兵力；非增援阶段或补员不足拒绝 |
| WK | `hh.score.siege` / `T.score.siege` | `recordSiegeApproach`、`getSiegeBonus` | pass：首次攻工事原骰 1 当回合修正 0、下回合 +1，二次触发再下回合 +2 |
| WK | `hh.score.order` / `T.score.order` | `checkNanjingReliefOrder` | pass：按 D3 正文，二兵团无友军骰 4 清算 +1；有 1 友军骰 `4+1=5` 清算 +0 |
| WK | `hh.score.bonus` / `T.score.bonus` | `resolveAirdroppedOrderBonus` | pass：二/十三兵团邻接 `2910`，关闭手谕 +0、开启 +2（同回合不重复计） |
| WK | `hh.score.points` / `T.score.points` | `resolveFinalOutcome` | pass：开启手谕终局清算 3，跳过重掷并给解放军 +3 VP |
| WK | `hh.score.town` / `T.score.town` | `scoreTownControl` | pass：3 有效+1 边缘（`0002`）得 0，加第 4 有效重镇得 1 |
| WK | `hh.score.heavy` / `T.score.heavy` | `recordFormationLossAndScore` | pass：依 `player_aid.json`，二兵团损 8→9 首奖 +5 VP，9→10 不重发 |
| WK | `hh.score.empty` / `T.score.empty` | `checkImmediateVictory` | pass：移除一方最后在场单位立即判负 |
| WK | `hh.score.isolated` / `T.score.isolated` | `checkImmediateVictory` | pass：两单位孤立 1 枚不结束，孤立第 2 枚立即判负 |
| WK | `hh.score.bengbu` / `T.score.bengbu` | `checkImmediateVictory`、`assertNotFinished` | pass：解放军控制 `2424` 立即获胜，后续行动抛 `FINISHED` |
| WK | `hh.score.twenty` / `T.score.twenty` | `checkImmediateVictory` | pass：清算达 20 立即判蒋军失败 |
| WK | `hh.score.reroll` / `T.score.reroll` | `resolveFinalOutcome` | pass：蒋军领先 5 清算 1，`[1,1]` 判负、`[1,2]` 按分蒋胜 |
| WK | `hh.score.final` / `T.score.final` | `resolveFinalOutcome` | pass：VP 差 `-1/0/+1` 依次为 `KMT`/`DRAW`/`PLA` |
| WK | `hh.score.enemy` / `T.score.enemy` | `scoreKmtUnitElimination` | pass：歼灭普通旅 +2 VP，歼灭民兵 +0 VP |

## 遗留与后续（M4 / WL）

- **边缘重镇核对**：`PERIPHERAL_TOWNS` 当前基于校正底图 [map_board_clean_2k.jpg](../assets/rectified/map_board_clean_2k.jpg) 人工标注 9 座边缘重镇（`0002`、`0601`、`0603`、`0206`、`0108`、`0621`、`0824`、`2201`、`3401`），待 WL 阶段对照原照片再次复核。
- **M4 / WL（5 项，`hh.release.*`）**：将 `scen_3.mts`、`supply.mts`、`actions.mts`、`outcome.mts` 与 M2 引擎集成进离线单文件剧本 3 界面，完成导入导出保护测试、断网双击中文路径启动测试、两局完整手工试玩及与 `viewer/index.html` 的独立性验证。
