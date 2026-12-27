# M19～M22 重大战果、勋章、评价与部队战史验收

对应工作包 **E19～E22**（`hh.moments` 8、`hh.medals` 3、`hh.career` 4、`hh.honours` 3，共 **18 项**）。所有功能均采用只读订阅与独立存储键空间（`huaihai.ent.*`），不修改核心规则裁决、骰序、AI 规划或 `schemaVersion: 2` 存档结构。

## 实现清单

| 工作包 | 模块 | 关键设计 |
|---|---|---|
| E19 | [moments.mts](../game/ent/moments.mts)、[moments.js](../game/ui/moments.js) | `entSafeCall` 故障隔离；总开关/分项开关；冻结副本只读订阅；区分断补/恢复/合围/突围/解围（封闭检验排除地图边界与地形本身隔绝）；重镇/重创/歼灭/以少胜多按优先级聚合；分支与 `hadUndo` 追踪；待决期间暂缓提示 |
| E20 | [medals.mts](../game/ent/medals.mts) | 40 枚纯展示勋章（作战 8 / 战略 6 / 防御 5 / 生存 5 / 历史 6 / 挑战 6 / 隐藏 4）；局内仅预览，首次有效终局幂等入档；隐藏项未解锁前不泄露名称与条件 |
| E21 | [career.mts](../game/ent/career.mts) | 6 剧本 × 双方共 12 份版本化评分表（`1.0.0`），五维线性归一化后仅四舍五入一次；原胜负单列在前；`matchId:seat` 原子幂等登记；独立档案 JSON 导入导出与重复合并去重 |
| E22 | [honours.mts](../game/ent/honours.mts) | 以单位 ID 与事件时编制记录履历（支持改隶）；常规/铁路/撤退/挺进分栏；协同战斗按 `battleId` 去重参与、全局仅计一次敌损；六榜评选支持并列与空缺 |

## 约束与边界

- 新局 `matchId` 使用时间戳与单调计数器，绝不触碰游戏随机数生成器。
- 单变量或异常存储替身下 `entStore` 自动拦截对规则存档（含 `schemaVersion: 2` / `scenarioId`）的覆写风险。
- 旧档或缺少参战明细的帧标注 `evidenceComplete: false` / `legacy`，不授等级、不推断战果或功劳归属。

## 自动化验证

- 测试文件：[moments.test.mts](../game/tests/integration/moments.test.mts)（8 项）、[medals_career.test.mts](../game/tests/integration/medals_career.test.mts)（10 项）。
- 追溯命令：`python game/tools/check_m0.py P0`（18/18 关联通过）。
- 对照基线：[m18_baseline.json](../game/tests/fixtures/m18_baseline.json)（六剧本固定指令与 6 组 AI 执红/执蓝 × 三档难度轨迹逐项一致）。
- 待人工实机项：在真实 Windows Edge 与 Chrome（1280×720、1920×1080）断网模式下走查战果卡片、待决暂缓及档案下载流程。
