# M9 完整规则与可选条款验收

[全功能离线单文件](../game/huaihai.html) · [设计源](design.xml) · [集成用例](../game/tests/integration/fullrules.test.mts) · [M8 基线](m8_report.md)

## 新增内容

1. **完整规则核心模块**（[fullrules.mts](../game/core/fullrules.mts)）：
   - **十阶段循环与第三行动**（完 3.0、3.42）：开启 `完整规则` 后按 `准备 → 后勤 → 增援 → 解一 → 蒋一 → 解二 → 蒋二 → 解三 → 蒋三 → 结束` 运行，`解三` 与 `蒋三` 均支持按编制二选一（移动或转战斗）。默认关闭时保持八阶段。
   - **疲劳值与永动机**（完 4.1–4.23、8.3、10.1）：普通单位疲劳超过素质转为疲惫、再加转失能、失能再加损一级；民兵免疫疲劳；永动机（`perpetual`）移动与战术行动豁免，仅战斗增加疲劳。
   - **行军扩展**（完 7.0–7.4）：完整规则下取消蒋军素质格数限制；支持缓速行军（移动力 2、免疲劳，孤立单位强制缓速）；非沿路入山地掷 ≥4 加疲劳；开启 `行军混乱` 后记录相关选项。
   - **完整休整与荣升主力**（完 10.2–10.21、9.1）：休整按 `失能 → 疲惫 → 素质疲劳 → 疲 3→1 → 清除` 优先级恢复，敌控区内休整须掷 ≥4；增援阶段可耗 1 补员移除民兵使同格受损步兵恢复 1 级。
   - **可选战术修正**（完 8.21–8.23）：夜袭（PLA ≥5 / KMT 6，成功隔离单单位防御忽略修正，失败 −1）、白刃肉搏（需素质 3，≥4 双方各至少损 1，否则攻方至少损 1）、梯次攻势（映射 `2/3→1`、`4/5→6`，主攻单位优先承损）。
   - **战役可选条款**（淮 1.14、1.25、1.6、1.7）：协同判定（未过骰点 −X）、维护交通（抵消补给源敌控区）、徐州剿总物资转配（后勤阶段转配连通兵团）、坦克大队补充（蒋军装甲被歼入进度 3，逐回合左移至 0 可恢复解放军坦克大队）。
   - **增援战斗**（完 8.1）：增援阶段场外待援单位可对敌占增援格发起临时进攻（不超单格堆叠），清空则入场否则留待援。
2. **界面集成与修复**（[release.html](../game/ui/release.html)、[release.js](../game/ui/release.js)、[campaign.mts](../game/core/campaign.mts)）：
   - 顶栏徽标更新为 `M9`；十阶段时间线、单元 `永` / `疲X` 徽标、`缓速行军` 按钮、可选规则开关及战斗战术勾选均已接入。
   - 修复浏览器复查捕获的 **重大存档缺陷**：`restore()` 原误将剧本 3 的开局骰次门槛（`cursor >= 5`）套用到 `scen_1`/`scen_2`/`scen_5`/`scen_6`，导致早期剧本首回合无法自动保存；现已限定 `spec.hasOpening`，并补充全 6 套剧本存档往返断言。
   - 新增 `huaihai.lastScenario` 记忆当前剧本，并保持 `<details>` 选项面板在切换规则时维持展开。

## 证据

对应能力 `hh.fullrules`、工作包 `WQ` 与 `T.fullrules.*` 共 8 项用例，全部通过。

| 用例 | 来源及实现 | 观察结果 |
|---|---|---|
| T.fullrules.phases | 完 3.0、3.42 · nextPhase | 完整规则按 `[0,1,2,3,4,5,6,8,9,7]` 循环并支持 `蒋三` 转战斗；关闭时保持八阶段。 |
| T.fullrules.fatigue | 完 4.1–4.23 · createFullRules、addFatigue | 素质 2 单位依次疲 1/2 → 疲惫 → 失能 → 损 1；民兵免疫；永动机移动免疲劳仅战斗加疲劳。 |
| T.fullrules.march | 完 7.0–7.4 · routes、march | 取消蒋军素质格数限制；缓速行军上限 2 且免疲劳；行军混乱开关可切换持久化。 |
| T.fullrules.rest | 完 10.2–10.21、9.1 · restFull、promoteMilitia | 四步休整优先级逐级精确生效；荣升主力耗 1 补员移民兵补同格步兵 1 级。 |
| T.fullrules.tactics | 完 8.21–8.23 · applyTacticalOptions | 夜袭成功隔离目标忽略修正；肉搏骰 4 双方各至少损 1；梯次攻势骰 4→6 并锁定主攻承损。 |
| T.fullrules.campaign_opts | 淮 1.14、1.25、1.6、1.7 · transferXuzhouSupply、recordTankKill、tickTankTrack、restorePlaTank、checkCoordination、zoc | 协同混编骰 1 修正 −1；徐剿向十三兵团转配 1 点；蒋军装甲被歼 3→0 恢复解放军坦克大队。 |
| T.fullrules.reinforce_combat | 完 8.1 · reinforceCombat | 场外待援进攻敌占 `2424`，清空后幸存单位进场并出队。 |
| T.fullrules.ui | P4、完 1.0 · renderSidebar | 离线单文件切换 `完整规则` 后显示 `解三`/`蒋三` 及徽标，读档保留。 |

## 浏览器复查

通过本机 HTTP 加载 [game/huaihai.html](../game/huaihai.html)（`1280×720`，无控制台错误、无重叠裁切）：

- 首轮走查确认 `M9` 徽标、10 阶段时间线（`解三`/`蒋三`）、`完整规则` 徽标、`缓速行军` 按钮和 `九纵 25/9Z` 的 `永` 标记均正常显示；同时捕获 `scen_1` 首回合 `未保存` 缺陷及 `<details>` 自动折叠问题。
- 修复并重建后在 `127.0.0.1:8768/huaihai.html` 复查：切至 `scen_1`，展开 `完整规则与可选条款` 开启 `完整规则` 后面板保持展开，继而开启 `可选战术`；`#saveState` 显示 `✓ 已自动保存至独立槽位 huaihai.scen_1.v2`；刷新页面后仍停留在 `scen_1`，`#guide` 保留 `完整规则` 徽标，`#steps` 保留 `解三`/`蒋三`，两项开关均为 `开`，状态栏显示 `已恢复上次 剧本 1：徐东风暴（中） 对局`。

## 复验命令

```powershell
node game/tools/tactics.mts
node game/tools/release.mts
node --test game/tests/contracts/*.test.mts game/tests/unit/*.test.mts game/tests/integration/*.test.mts game/tests/tactics.test.mts
python game/tools/check_m0.py M9
python game/tools/check_m0.py ALL
```

行为测试 **136 通过，0 失败，0 跳过**。项目关联检查 `M9` **8/8**、`ALL` **136/136**。技能 `trace.py` XML 只读导出退出码 `0`（17 个能力、16 个工作包、136 个唯一用例）。

## 未覆盖项

- **单人 AI 与联机对战**（用户明确暂不考虑）。
- 第 63 军背面实物、断网中文路径双击、真人完整对弈与跨会话浏览器文件导入仍待实机复核；未安装完整 LOBSTER 工具链与 `tsc`。
