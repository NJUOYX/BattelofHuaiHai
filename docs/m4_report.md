# M4 / WL 剧本 3 离线交付与全量回归验收记录

> 本文保留首轮基线。后续发现战斗入口和空援限制缺陷，修复及最新 95 项复验见 [M4 接手记录](m4_handoff.md)。

离线单文件交付物：[game/huaihai.html](../game/huaihai.html)（`1,809,805` 字节）。构建自 [game/tools/release.mts](../game/tools/release.mts)、[game/core/campaign.mts](../game/core/campaign.mts) 与 [game/ui/release.*](../game/ui/)。请勿手改生成的 HTML。

> M1 演练包 [game/index.html](../game/index.html)、M2 自由推演包 [game/tactics.html](../game/tactics.html)、旧查看器 [viewer/index.html](../viewer/index.html)、共享资产 `assets/data/*` 与 [game/data/*](../game/data/) 均完整保留，未被修改。

## 范围与实现要点

- 覆盖 [design.xml](design.xml) 最后 **5 项**需求（`WL` / `hh.release.*`），连同 `WA`–`WK` 实现全量 **93/93 项**自动化行为测试与双向 `// lobster-trace:` 追溯覆盖。
- **191 枚开局部署**：`buildValidDeployments` 基于 `scen_3.mts` 生成通过 `validateDeployment` 校验的剧本 3 开局（187 必设 + 第六兵团 `99/99, 92/99` 4 点 + 第八兵团 `29/55, 74/55` 4 点），规避 `3011` 湖泊与 `3009` 排除格，符合 4.2/4.3 区域及工事堆叠上限（`2910` 2 级 + `2810/2911/3010` 1 级；`2311` 2 级 + `2210/2309/2410/2411` 1 级）。
- **离线自包含**：内嵌 `assets/vector/map_full.svg`（Base64 SVG）与 `sheet1_pla_atlas_web.webp`、`sheet2_kmt_atlas_web.webp`（Base64 WebP），零外部脚本、样式或图片引用。
- **独立存档槽位**：使用 `huaihai.scen3.v2`（`schemaVersion: 2`, `rulesVersion: 'HH-0.1-SCEN3'`, `scenarioId: 'scen_3'`），与 `game/tactics.html` 及 `viewer/index.html` 完全隔离。
- **先写测试**：[release.test.mts](../game/tests/integration/release.test.mts) 先于实现编写；首次构建捕获 `release.mts` 中 `hexDistance(h, r)` 参数笔误并修复；首次运行 `T.release.export` 暴露测试辅助函数未过滤 `attack === 0` 与工事内单位，修正测试夹具后 **93/93 全部通过**。

## 工作区证据

Windows，Node.js 26.3.0，Python 3.14.5。

```powershell
node game/tools/release.mts
node --test game/tests/contracts/catalog.test.mts game/tests/integration/drill.test.mts game/tests/tactics.test.mts game/tests/integration/scen3_setup.test.mts game/tests/unit/supply.test.mts game/tests/unit/actions.test.mts game/tests/unit/outcome.test.mts game/tests/integration/release.test.mts
python game/tools/check_m0.py WL
python game/tools/check_m0.py ALL
python -X utf8 C:\Users\12193\.gemini\config\skills\meta-doc-driven-dev\scripts\trace.py docs/design.xml --out <new-tmp>
```

| 检查项 | 实际结果 |
| --- | --- |
| 全量行为测试（8 个文件） | **93/93 通过**，0 失败，0 跳过，耗时 `492.57ms`（WA 11 + WB 9 + M2 34 + WG 7 + WH 6 + WJ 8 + WK 13 + WL 5） |
| `check_m0.py WL` | **`WL links: 5/5`** |
| `check_m0.py ALL` | **`ALL links: 93/93`** |
| `trace.py` XML 只读导出 | 退出码 `0` |

### 逐项验收（`WL` 5 项）

| 需求与同名测试 | 主要实现 | 实测结果 |
| --- | --- | --- |
| `hh.release.offline` / `T.release.offline` | `buildScenario3Data`、`buildRelease`、`createCampaign`、`selectHex`、`bootRelease` | pass：产物与磁盘逐字节一致，无外链资源，复制至含中文和空格的临时路径后在隔离 `vm` 启动并选中徐州 `2310` |
| `hh.release.reject` / `T.release.reject` | `restore`、`importSave`、`safeImportSave`、`createCampaignStorage`、`importFile` | pass：截断 JSON、未知版本 `999`、伪造单位 `FAKE_UNIT_999` 均返回明确中文错误，当前局与旧存档保持不变 |
| `hh.release.export` / `T.release.export` | `exportSave`、`importSave`、`restore`、`createCampaignStorage`、`sync`、`exportFile` | pass：带 `pending` 待决、资源变更与单位移动导出后在新引擎实例导入，回合/日期/VP/资源/位置/游标/`pending` 一致并可继续裁决 |
| `hh.release.game` / `T.release.game` | `createCampaign`、`nextPhase`、`runSupplyPhase`、`apply`、`finishCampaign`、`breakdown`、`act` | pass：连续 4 回合与第 2 回合后跨会话导入续玩两局均含移动与战斗，从 `11-12日` 推进至 `17-18日` 输出可复核明细，无第 5 回合，终局后拒接追加命令（`FINISHED`） |
| `hh.release.viewer` / `T.release.viewer` | `createCampaignStorage` | pass：`viewer/index.html` 与 `bundle_data.js` 完整保留，含 `scen_3` 与编辑模式 `toggleEditMode`（键 `E`），不引用 `huaihai.scen3.v2`，独立存档不受影响 |

## 未执行 / 待手工复核项

1. **真实浏览器手工走查**：本会话未在 Edge/Chrome 中双击 `game/huaihai.html`（含断网中文路径）执行两局真人对弈与截图归档。
2. **原照片实物核对**：第 63 军（`152/63`、`186/63`）背面数值仍标为 `backPending: true` 未推算；`PERIPHERAL_TOWNS` 9 座边缘重镇待对照原照片再次确认。
3. **静态类型与 LOBSTER HTML**：未运行 `tsc` 类型检查（Node 使用实验性 `stripTypeScriptTypes`）；未安装 `bmw-lobster-core`，未生成 LOBSTER HTML 覆盖报告。
4. **界面精修**：`game/ui/release.js` 已完整接通剧本 3 流程、地图缩放平移、控制区/工事/重镇提示与安全导入导出；战斗支援细项（空援/炮兵/装甲突击/撤退挺进）在 M2 `tactics.html` 中已验证，`campaign.mts` 中已保留核心裁决，后续可按试玩反馈继续统一两套 UI 的微交互。
