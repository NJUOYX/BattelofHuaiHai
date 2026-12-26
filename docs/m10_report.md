# M10 发布前验收

**判定为可进行同机双人 Beta 试玩。正式发布仍待实机与实物核验。** 本轮基于 7f972eb 工作区，交付 [六剧本单文件](../game/huaihai.html)。未发布到外部平台。

## 缺陷与验证

[设计源](design.xml) 中 hh.preflight 对应 WR。M8 的 WP、M9 的 WQ 与本轮 WR 已补入[开发计划](development_plan.md)。首批 5 组用例在旧包上均失败，随后又复现文件读取异常和多剧本战报错误。回归见 [preflight.test.mts](../game/tests/integration/preflight.test.mts)。

| 用例与依据 | 实现 | 验收观察 |
|---|---|---|
| T.preflight.access · 完 8.1，淮 2.51、4.51 | [reserves、reserveFor](../game/core/fullrules.mts) 和 [apply、restore](../game/core/campaign.mts) | 蚌埠待援拒绝攻 2506，接受敌占 2424。拒绝提前进场、冒用 296 师、离队、伪造日期及非法波次格。拒绝前后原状态相同。 |
| T.preflight.resolve · 完 8.1，淮 6.51 | [finishReserve、reserveRest、reinforceCombat](../game/core/fullrules.mts) | 超叠拒绝，受阻留队，阵亡出队，清空时两枚幸存单位进场。存读后禁止重复使用，下阶段清除记录。预备军分批进场只扣 2 VP。 |
| T.preflight.attack · 完 8.1 | [reservePanel 与确认操作](../game/ui/release.js) | 单文件模拟界面选两枚，取消不改档，确认只掷一骰。敌占格显示待援名单，开启完整规则可休整有疲劳或负面状态的待援。 |
| T.preflight.promote · 完 9.1 | [promotionPairs、promoteMilitia](../game/core/fullrules.mts) 和 reservePanel | 跨格、补员不足拒绝。取消无变化，确认后民兵移除，补员 1→0，步兵 1→2。 |
| T.preflight.matrix · P4、M4 | [存储与剧本引擎](../game/core/campaign.mts)、[战报](../game/ui/release.js) | 构建与交付文件一致。六剧本分别显示自己的帮助、战报，扣分显示为 −2。六个槽位独立，终局禁止继续推进。 |
| T.preflight.files · P4、M4 | [导出与导入](../game/ui/release.js) | 在中文临时目录写入单文件和 JSON，两个独立 Node VM 页面实例分别调用导出、导入处理器，恢复骰次与待援行动。读取报错不覆盖原局，禁用存储仍可启动和导出。 |

## 六剧本流程

种子 7，基础和完整规则各跑一遍，逐命令导出恢复，比较版本、骰次、日期阶段和得分。除部署、初损和切换规则外仅推进阶段。两种配置均得到下表结果。

| 剧本 | 结束回合 / 计划回合 | 结束原因 |
|---|---|---|
| 1、2 | 7/7、9/9 | VP |
| 3、4 | 4/4、10/10 | VP |
| 5、6 | 14/18、14/33 | 全军孤立提前结束 |

12 组流程用于验证阶段、恢复和胜负锁定。未覆盖长剧本最后所有回合。另有 T.release.game 两局带移动和战斗的剧本 3 回归，其中一局跨实例续玩。

## 复验

```powershell
node game/tools/tactics.mts
node game/tools/release.mts
node --test game/tests/contracts/*.test.mts game/tests/unit/*.test.mts game/tests/integration/*.test.mts game/tests/tactics.test.mts
python game/tools/check_m0.py M10
python game/tools/check_m0.py ALL
git diff --check
```

行为测试 142 通过，0 失败，0 跳过。项目源码关联 M10 6/6，ALL 142/142。技能 trace.py 仅导出 XML，另核对 18 个能力、17 个工作包、142 条需求与用例。未安装完整 LOBSTER 工具链和 tsc。单文件 SHA-256 为 `FB6D352DE35E723830CC8589E29CF8DE45838672AB1CCD2D6A389557E89CEC9B`。

## 仍需实机与实物核验

- 本机 HTTP 浏览器走查见到 M10、剧本选择和导入按钮。系统文件选择器调用超时，随后补做 VM 文件测试。未确认真实浏览器跨会话文件选择、断网中文路径双击与手工新增操作。实机复验时从中文目录打开单文件，导出增援阶段 JSON，关闭页面后重新打开并导入，核对骰次、兵力及本阶段已用名单。
- 两人独立试玩两局，至少一局跨会话，逐项对照损失、补员与计分。记录剧本、规则组合及终局战报。
- [M5 实物核查](m5_report.md) 仅见第 63 军 152、186 师正面。保留背面待核提示，不推算背面战力。
- 完 8.1 本版按每单位每增援阶段进攻或场外休整一次处理。296 师沿用剧本专属掷骰入场，未获得资格前不进自选名单。旧 v2 无本阶段行动字段时按空表迁移。
