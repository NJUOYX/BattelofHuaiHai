# M3 / WG 剧本 3 开局与 D4 道路核验验收记录

实现位于 [game/scenarios/scen_3.mts](../game/scenarios/scen_3.mts)，测试位于 [game/tests/integration/scen3_setup.test.mts](../game/tests/integration/scen3_setup.test.mts)。按 `meta-doc-driven-dev` 流程先编写 7 项失败测试（首次运行因模块不存在报 `ERR_MODULE_NOT_FOUND`），再实现纯函数模块并回归验证。

## 范围与关键核验

- 覆盖 [design.xml](design.xml) 中 `WG`（`hh.setup.*`，7 项）及 [meta_design.md](meta_design.md) 中的待决项 **D4**（海州难民道路有效性）。
- **名单对齐**：`partitionRoster` 与 WA [loadCatalog.mts](../game/data/loadCatalog.mts) 的 `auditRoster` 保持完全一致，覆盖全部 **234 枚非标记单位**（不含 156 枚标记）：
  - `initialMandatory`: **187**（含第六兵团 HQ）
  - `candidates6BG`: **9**，`candidates8BG`: **6**（含 119/68 与第八兵团 HQ，排除已移除 181 师）
  - `removed`: **9**（含第三绥区、181 师、JJ 9/18、LB）
  - `reserve`: **17**（整编/预备/党产物资/杜聿明）
  - `armor`: **5**（徐州剿总 ZJ 五枚）
  - `reinforcement296`: **1**（52 军 296 师）
- **第 63 军背面待核**：`SHEET2_KMT_R04C04`（152/63）和 `SHEET2_KMT_R04C05`（186/63）保留 `backPending: true` 并在校验结果中输出警告，未根据正面数值推算背面。
- **未修改共享资产**：`assets/data/*`、`game/data/loadCatalog.mts`、`game/index.html`、`viewer/index.html` 均未改动。

## D4 决议：剧本 3 四回合道路有效表

依据 [rules_huaihai.md](rules_huaihai.md) 1.3「海州难民」与 4.0 剧本起始时间（1948 年 11 月 11–12 日 = 战役第 4 回合）：

- 连云港—徐州直通道路：战役第 1–5 回合无效 → 剧本 3 **第 1–2 回合无效，第 3–4 回合恢复**。
- 徐州—蚌埠直通道路：战役第 4–7 回合无效 → 剧本 3 **第 1–4 回合全部无效**。
- 铁路补给源全程有效（`railwaySupplyValid: true`）。

| 剧本回合 | 战役回合 | 日期 | 连云港—徐州道路 | 徐州—蚌埠道路 | 铁路补给 |
|---:|---:|---|---|---|---|
| 1 | 4 | 11月 11-12日 | 无效 | 无效 | 有效 |
| 2 | 5 | 11月 13-14日 | 无效 | 无效 | 有效 |
| 3 | 6 | 11月 15-16日 | 有效 | 无效 | 有效 |
| 4 | 7 | 11月 17-18日 | 有效 | 无效 | 有效 |

道路路径从 [map_data.json](../assets/data/map_data.json) 推导：
- 连云港—徐州（23 格）：`4505 → … → 3009 → 2910 → … → 2310`
- 徐州—蚌埠（19 格）：`2310 → 2311 → … → 2016 → … → 2424`
- 第一绥区（7 格）：`4117 → 4217 → 4318 → 4319 → 4419 → 4420 → 4521`

## 工作区证据

Windows，Node.js 26.3.0，Python 3.14.5。未运行 `tsc` 静态类型检查，未生成 LOBSTER HTML 报告。

```powershell
node --test game/tests/contracts/catalog.test.mts game/tests/integration/drill.test.mts game/tests/tactics.test.mts game/tests/integration/scen3_setup.test.mts
python game/tools/check_m0.py WG
python game/tools/check_m0.py ALL
```

- **全量行为测试**：61/61 通过（WA 11 + WB 9 + M2 34 + WG 7），零失败、零跳过。
- **关联检查**：`WG links: 7/7`，`ALL links: 61/61`。

| 需求与同名测试 | 实现函数 | 实测结果 |
|---|---|---|
| `hh.setup.init` / `T.setup.init` | `createScen3Setup`、`isRoadDisabled`、`edgeOnCorridor` | pass：VP/清算 0、补员 6、二/十二兵团搭载补给各满值减 1（3/3）；D4 四回合道路有效表逐边核验通过 |
| `hh.setup.deploy` / `T.setup.deploy` | `hexDistance`、`validateUnitZone`、`validateDeployment` | pass：第七兵团 25/40 放 `3009` 被拒并明确指出排除格；改放 `2910` 通过；`3011` 禁入被拒；63 军 `3111` 保留 `backPending: true` |
| `hh.setup.damage` / `T.setup.damage` | `resolveKmtInitialDamage` | pass：25/64/100/44 军骰 `3,4,5,1`，损失依次为 `0,1,1,0`；选择 148 师被拒 |
| `hh.setup.cap` / `T.setup.cap` | `resolvePlaInitialDamage` | pass：5 单位连骰 `1`，合计损 4 点，仅消耗 4 次掷骰，第 5 单位未损 |
| `hh.setup.replace` / `T.setup.replace` | `applyTurnStartEvents` | pass：11-12 日刘峙被杜聿明同格替换、主力恐惧症失效；序列化重载后不再重复替换 |
| `hh.setup.reinforce` / `T.setup.reinforce` | `resolve296Reinforcement` | pass：骰 `4` 未入、骰 `5` 于 `2424` 入场、第 3 回合骰 `6` 跳过不重复生成 |
| `hh.setup.queue` / `T.setup.queue` | `partitionRoster`、`selectFourSteps`、`finalizeRosterQueue` | pass：已部署与待援交集为空，181 师归移除，5 枚 ZJ 与 296 师归待援，四集合并集精确等于 234 枚非标记单位 |
