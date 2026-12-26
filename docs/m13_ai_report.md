# 离线电脑对手（A1–A4）开发与验收报告

[离线单文件](../game/huaihai.html) · [AI 设计方案](ai_design.md) · [AI 开发与测试计划](ai/plan.md) · [主设计 XML](design.xml) · [集成用例](../game/tests/integration/ai.test.mts)

依据工作区内既有的结构化 AI 文档（`docs/ai_design.md`、`docs/ai/design.xml`、`docs/ai/plan.md`），已完成 **A1–A4（`hh.ai.*` 全部 12 项需求）** 的开发、单文件离线内嵌、自动化测试、双向换边基准与浏览器实机走查。

## 模块与实现

| 工作包 | 模块 | 职责 |
|---|---|---|
| A1 | [owner.mts](../game/ai/owner.mts) | `resolveOwner`（终局 → 待决 → 开局 → 共享增援 → 行动方）、`publicView`（白名单视图，不含 `seed`/`undo`）、`makeToken`/`checkToken`、`canSubmit`、`stateFingerprint`、`huaihai.cpu.scen3.v1` 独立封装与原子存储。 |
| A1–A2 | [legal.mts](../game/ai/legal.mts) | 只读复用引擎资格规则枚举 `legalMoves`、`legalAttacks`、`legalField`、`legalLogistics`、`legalReinforce`、`legalOpening`、`legalPending`。 |
| A2 | [evaluate.mts](../game/ai/evaluate.mts) | 严格六面表期望值 `evaluateAttackDist`（零随机源探测）、`evaluatePosition`（按设计公式 `0.50P + 0.20S + 0.15F + 0.10C + 0.05R` 与清算风险 `q = 1 - (35/36)^L`）、`pickDefendOptions`、`compareStable`。 |
| A2–A4 | [planner.mts](../game/ai/planner.mts) | `planDecision`（直接胜负 → 致命阻断 → 编制合攻预留 → 专项/移动 → 战斗/结束）、`planBaselineB0`、`runAiLoop`（循环指纹检测与步数上限）、`benchmarkStrength`（双向换边对弈）。 |
| A3 | [opponent.js](../game/ui/opponent.js)、[release.html](../game/ui/release.html)、[release.js](../game/ui/release.js)、[release.css](../game/ui/release.css) | 顶栏 `#opponentMode`（`同机双人` / `执红打电脑（蒋军）` / `执蓝打电脑（解放军）`）、`#aiPanel`（`暂停`/`继续`、`单步`、`正常`/`快速`、`接管` 及公开决策理由）；默认保持同机双人及 M12 版本徽标，重载人机局默认暂停。 |

> 备注：为保持 M12 既有发布门禁 `T.preflight.matrix`（断言 `class="version">M12<`）不被改动，顶栏版本徽标维持 `M12`，以 `#opponentMode` 与 `#aiPanel` 标识 AI 对手功能。

## 红线基线与修复记录

1. **红线基线**：先编写 [ai.test.mts](../game/tests/integration/ai.test.mts)（12 项用例），在未实现 `game/ai/` 时运行 `node --test game/tests/integration/ai.test.mts`，确认因 `ERR_MODULE_NOT_FOUND: game/ai/owner.mts` 失败（退出码 1）。
2. **首轮实现后捕获并修复 3 处缺陷**：
   - `publicView` 漏传 `rev`，导致开局与待决提案的 `version` 为 `undefined`（已补传 `rev`）。
   - `planDecision` 缺少人方行动权拦截，导致人类待决时仍生成提案（已在入口增加 `actor === session.humanSeat` 返回 `null`）。
   - `planner.mts` 漏导入 `createSessionState`，`release.js` 中 `opponent` 初始化早于 `const note` 导致 VM 模拟测试报 TDZ（已补导入并将 `note` 声明前移）。

## 需求验收证据（12/12）

| 用例 | 需求 | 包 | 实际结果 |
|---|---|---|---|
| T.ai.fair | hh.ai.fair | A1 | 仅换种子/脚本/`undo`，`publicView`、决策与理由完全一致，`cursor=0` 且原存档未改。 |
| T.ai.owner | hh.ai.owner | A1 | 交换玩家阵营验证开局、共享增援（KMT → PLA → system）、人类待决不代选及终局归属。 |
| T.ai.legal | hh.ai.legal | A1 | 过期 token、`undo`/`next` 越权、先移后攻、蒋一移动、越界部署均被拒且无副作用，合法命令可确定性重放。 |
| T.ai.setup | hh.ai.setup | A2 | 四军命中排除 `148` 师，解放军确认时满 15 枚标记，补员不足不提修复，敌占蚌埠不普通入场，空投耗尽不再提议。 |
| T.ai.formation | hh.ai.formation | A2 | 甲编制保留双枚合攻不先移动，先移动乙编制/独立单位。 |
| T.ai.score | hh.ai.score | A2 | 解放军优先直取 `2424`，蒋军优先封堵 `2424` 威胁；徐州 +2、有效镇 3→4 +1、边缘镇不计、`final_towns` 不重复计分；`q(1)=1/36`。 |
| T.ai.odds | hh.ai.odds | A2 | `2809` 攻 `2810` 无支援：单枚平均攻/守损 `5/6`、`2/6`（迫退 `2/6`）；双枚 `4/6`、`3/6`（迫退 `4/6`），不改 `cursor`。 |
| T.ai.pending | hh.ai.pending | A2 | 双方各自覆盖 `defend`/`loss`/`retreat`/`evade`/`advance`/`reroll` 六种待决；守方不撤销对方进攻，人类待决返回 `null`。 |
| T.ai.session | hh.ai.session | A3 | 单文件验证 `#opponentMode`/`#aiPanel`、单步只落一子并保持暂停、Esc 不回滚已提交状态、切回双人隐藏面板。 |
| T.ai.resume | hh.ai.resume | A3 | 旧双人档 `huaihai.scen3.v2` 保持双人；开局、共享增援、应战、分损、末回合五个断点重载人机档一致且默认暂停。 |
| T.ai.progress | hh.ai.progress | A3 | 无可动常规结束、空 `pending.options` 返回 `null` 供接管、指纹忽略 `rev`/`log`/`seed`、终局返回 `null`、`runAiLoop` 有界停止。 |
| T.ai.strength | hh.ai.strength | A4 | 种子 `1001–1004` 双向换边共 8 局：**0 非法命令、0 卡局、8/8 合法终局**。 |

## A4 双向换边基准实测（对固定基准 B0）

环境：Windows，Node.js 26.3.0，剧本 3 基础规则，种子 `1001–1004` 各交换执方一次（共 8 局）：

- **稳定性**：`illegalCommands = 0`，`stalledGames = 0`，8/8 局均通过 `vp` 合法终局（149–189 步/局）。
- **整局耗时**：`P50 = 3842 ms`、`P95 = 5712 ms`（约 24 ms/步）。
- **胜平负与分差**（`standardSide` 视角）：4 胜 / 0 平 / 4 负（当前全部 8 局均由解放军获胜，分差 `+6` 至 `+10`；其中种子 `1003` 标准档执蒋军将分差从 B0 的 `+8` 缩小至 `+6`）。

| 种子 | 标准档执方 | 胜方 | VP 差（解−蒋） | 步数 |
|---|---|---|---:|---:|
| 1001 | PLA / KMT | PLA / PLA | +10 / +10 | 189 / 189 |
| 1002 | PLA / KMT | PLA / PLA | +10 / +10 | 159 / 156 |
| 1003 | PLA / KMT | PLA / PLA | +8 / +6 | 156 / 155 |
| 1004 | PLA / KMT | PLA / PLA | +8 / +8 | 153 / 149 |

> 按 `hh.ai.strength` 验收口径：当前样本仅 8 局且未完成 200 局留出标定与蒋军侧调参，**当前版本标注为试玩版，不宣称棋力等级**。

## 浏览器实机复查

通过本机 HTTP（`127.0.0.1:8769/huaihai.html`，`1280×720`）走查，零控制台错误、零重叠裁切：

1. 默认 `同机双人`（`#aiPanel` 隐藏），顶栏控件（剧本选择、对手模式、`M12`、7 个导航按钮）完整排入 `1280×61` 顶栏。
2. 切至 `执红打电脑（蒋军）`（`cpu_kmt`）：面板显示 `电脑（蒋军） · 已暂停`，自动保存至 `huaihai.cpu.scen3.v1`。
3. 点 `单步`：理由更新为 `确认预设部署（保持合规初始部署并进入下一步）`，进入 `第七兵团初损`（`25军 6 · 64军 3 · 100军 5 · 44军 1`），保持 `已暂停`。
4. 点 `继续`：电脑完成 25 军（`40/25`）与 100 军（`44/100`）初损指定，自动停在 `解放军部署`（`#aiStatus = 轮到你 · 请操作 · 等待玩家`）。
5. 刷新页面：保持 `cpu_kmt`，状态栏显示 `已恢复上次人机对局（已暂停）`；点 `接管` 切回 `同机双人` 并隐藏 `#aiPanel`。

## 复验命令

```powershell
node game/tools/release.mts
node --test game/tests/contracts/*.test.mts game/tests/unit/*.test.mts game/tests/integration/*.test.mts game/tests/tactics.test.mts
python game/tools/check_m0.py AI
python game/tools/check_m0.py ALL
```

- 自动化测试：**161 通过，0 失败，0 跳过**（其中 `T.ai.*` 12/12 通过）。
- 追溯检查：`AI links: 12/12`，`ALL links: 161/161`；`trace.py` 导出 [design.xml](design.xml) 退出码 `0`。

## 未覆盖项

- 其余五套剧本与完整规则的 AI 适配暂未开放（保持双人模式）。
- 200 局留出集棋力标定与蒋军侧防守权重调优、Blob Worker 独立计算线程、以及真机断网双人/人机完整手测仍待后续迭代。
