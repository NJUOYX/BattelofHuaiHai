# M2 / WC–WF 碾庄集自由推演验收记录

[单文件试玩入口](../game/tactics.html) 内嵌地图、17 枚算子、双方完整战斗表与俘虏表及脚本。构建自 [game/core/tactics.mts](../game/core/tactics.mts)、[game/core/storage.mts](../game/core/storage.mts)、[game/ui/tactics.js](../game/ui/tactics.js) 与 [game/tools/tactics.mts](../game/tools/tactics.mts)。请勿手改生成的 HTML。

## 范围与决策

- 覆盖 [design.xml](design.xml) 中 `WC`（`hh.turn.*`，6 项）、`WD`（`hh.move.*`，11 项）、`WE`（`hh.battle.*`，12 项）、`WF`（`hh.save.*`，5 项），合计 **34 项**需求。
- 使用固定 17 枚碾庄集周边算子的独立自由推演局面（非被 M0 隔离的剧本 3 预设），用于验证八阶段、编制二选一、指挥损失、控制区、渡河与工兵重掷、铁路运输、重镇占领、战斗修正与支援、俘虏结算、撤退挺进及快照持久化/撤销限制。
- 准备阶段结算 11 月空军点数（2D6），后勤补给检查、场外增援队列、战术行动（修建/拆除工事、政攻、民兵转换、扫荡）及战役胜负结算属于 M3（WG–WK）。
- `createGame` 补充 `// lobster-trace: hh.turn.order`，[game/ui/tactics.js](../game/ui/tactics.js) 的文件导入处理器提取为具名函数 `importSave` 并挂接 `// lobster-trace: hh.save.invalid`。纯 DOM/SVG 渲染辅助函数未添加虚假追溯标签。

## 工作区证据

Windows，Node.js 26.3.0，Python 3.14.5。执行命令如下（构建使用 Node 内置实验性 `stripTypeScriptTypes`，未运行 `tsc` 类型检查）：

```powershell
node game/tools/tactics.mts
node --test game/tests/contracts/catalog.test.mts game/tests/integration/drill.test.mts game/tests/tactics.test.mts game/tests/integration/scen3_setup.test.mts
python game/tools/check_m0.py M2
python -X utf8 C:\Users\12193\.gemini\config\skills\meta-doc-driven-dev\scripts\trace.py docs/design.xml --out <tmp>
```

- **行为测试**：`game/tests/tactics.test.mts` **34/34 通过**（与 WA 11、WB 9、WG 7 合计 61/61 通过，零失败、零跳过）。
- **关联检查**：`python game/tools/check_m0.py M2` 输出 `M2 links: 34/34`。核心模块 `tactics.mts`、`storage.mts` 所有具名函数均已标注；`tactics.js` 中所有 `lobster-trace:` 注释均已正确挂载且无悬空标签。
- **离线包校验**：`game/tactics.html` 共 `1,062,464` 字节，内嵌 `18` 份 Base64 SVG（1 张地图 + 17 枚算子），无外部 `<script src=` 或 `<link rel="stylesheet" href=`，内联脚本 `374,192` 字符通过 `vm.Script` 语法校验。
- **未执行项**：本次 CLI 会话未在浏览器中手工走查 `game/tactics.html` 界面交互与 Windows 双击 `file://` 启动。`trace.py` 仅执行 XML 只读导出（退出码 0），未安装 LOBSTER core，未生成 LOBSTER HTML 覆盖报告。

## 逐项验收（34 项）

| 包 | 需求与同名测试 | 主要实现 | 实测结果 |
|---|---|---|---|
| WC | `hh.turn.order` / `T.turn.order` | `createGame`、`start`、`next` | pass：第 1 回合依次经过 0..7 八阶段，推进到第 2 回合准备阶段 |
| WC | `hh.turn.formation` / `T.turn.formation` | `eligible`、`march`、`fight` | pass：同编制移动后禁攻，另一未移动编制可宣告进攻 |
| WC | `hh.turn.independent` / `T.turn.independent` | `eligible` | pass：其他编制移动后，独立单位仍可宣告进攻 |
| WC | `hh.turn.sequence` / `T.turn.sequence` | `next`、`eligible`、`apply` | pass：开始战斗后拒绝再移动未动编制并保留战果 |
| WC | `hh.turn.kmt` / `T.turn.kmt` | `eligible` | pass：蒋一禁移动可进攻，蒋二禁进攻可移动 |
| WC | `hh.turn.command` / `T.turn.command` | `damage`、`apply`、`draw` | pass：歼灭指挥部后下属永久失能且拒绝休整 |
| WD | `hh.move.zoc` / `T.move.zoc` | `zoc`、`draw` | pass：普通兵力 3+小规模不生成敌控，升至 4 后相邻格受控 |
| WD | `hh.move.stop` / `T.move.stop` | `routes`、`march`、`movement` | pass：进入敌控即停并拒绝继续移动 |
| WD | `hh.move.chain` / `T.move.chain` | `step`、`routes` | pass：敌控间禁直移，经无控格绕行可行 |
| WD | `hh.move.stack` / `T.move.stack` | `capacity` | pass：无工事 5 点可入 1 点普通兵力，6 点拒绝 |
| WD | `hh.move.river` / `T.move.river` | `step`、`finishCross` | pass：无工兵渡河骰 4 失败留原地，余力归零，游标增 1 |
| WD | `hh.move.bridge` / `T.move.bridge` | `step`、`march` | pass：沿道路跨普通河耗 1 点且不消耗随机数 |
| WD | `hh.move.quality` / `T.move.quality` | `routes`、`march` | pass：素质 2、移动力 4 沿路最多走 2 格 |
| WD | `hh.move.water` / `T.move.water` | `step`、`routes` | pass：全湖海边界不可达且拒绝提交 |
| WD | `hh.move.rail` / `T.move.rail` | `step`、`routes`、`march`、`movement` | pass：铁运 2 点后余量为 0，拒绝再次申请 |
| WD | `hh.move.town` / `T.move.town` | `occupy`、`march`、`draw` | pass：重镇仅停留时改变控制权，路过不改变 |
| WD | `hh.move.engineer` / `T.move.engineer` | `step`、`finishCross`、`choose` | pass：有工兵渡河失败进入重掷待决，只允许重掷一次 |
| WE | `hh.battle.floor` / `T.battle.floor` | `column` | pass：8 对 3 向下取整为 `2/1` |
| WE | `hh.battle.minimum` / `T.battle.minimum` | `column` | pass：2 对 5 拒绝，2 对 4 按 `1/2` |
| WE | `hh.battle.zero` / `T.battle.zero` | `column` | pass：1 对 0 采用 `6/1+` |
| WE | `hh.battle.cross` / `T.battle.cross` | `odds` | pass：攻 5 跨公路桥计 2 点且禁止战后挺进 |
| WE | `hh.battle.faction` / `T.battle.faction` | `cell`、`resolve` | pass：双方 `2/1` 骰 6 分别为 `0/1_` 与 `1/2` |
| WE | `hh.battle.loss` / `T.battle.loss` | `damage`、`suffer`、`settle`、`pending` | pass：兵力 3 优先受损，拒绝指定兵力 2 |
| WE | `hh.battle.prisoner` / `T.battle.prisoner` | `prisoners`、`settle` | pass：损 3 骰 3/4 补员增量分别为 0/1 |
| WE | `hh.battle.retreat` / `T.battle.retreat` | `retreat`、`settle`、`choose`、`pending` | pass：撤退方向全敌控时留原地并失能 |
| WE | `hh.battle.shift` / `T.battle.shift` | `column`、`odds`、`summary` | pass：山地与对角抵消，二级工事最高 `1/1` |
| WE | `hh.battle.support` / `T.battle.support` | `supporters`、`odds`、`resolve`、`support` | pass：防方空援+重炮 2，防 +2、骰 −2、扣 2 空军并标记炮兵 |
| WE | `hh.battle.advance` / `T.battle.advance` | `advance`、`settle`、`choose`、`pending` | pass：守军撤空后仅参战且合法者可挺进 |
| WE | `hh.battle.armor` / `T.battle.armor` | `odds`、`settle` | pass：坦克平原突击骰 +1，撤空后强制挺进 |
| WF | `hh.save.pending` / `T.save.pending` | `settle`、`choose`、`apply`、`act`、`pending` | pass：待选损失时拒绝结束阶段并返回 `PENDING` |
| WF | `hh.save.resume` / `T.save.resume` | `start`、`roll`、`resolve`、`restore` | pass：待选时存档重载后与不中断组状态一致且下一骰取 6 |
| WF | `hh.save.undo` / `T.save.undo` | `apply`、`act` | pass：渡河掷骰后拒绝撤回，未掷骰移动可撤回 |
| WF | `hh.save.failure` / `T.save.failure` | `storage`、`sync` | pass：写失败保留旧档与内存新状态，恢复后可重试写入 |
| WF | `hh.save.invalid` / `T.save.invalid` | `storage`、`restore`、`importSave` | pass：未知版本和非法禁入格位置均拒绝恢复 |
