# M26～M28 视听氛围、指挥部大厅与自选挑战收藏验收

对应工作包 **E26～E28**（`hh.ambience` 3、`hh.hall` 2、`hh.collection` 4，共 **9 项**）。

## 实现清单

| 工作包 | 模块 | 关键设计 |
|---|---|---|
| E26 | [ambience.mts](../game/ent/ambience.mts)、[ambience.js](../game/ui/ambience.js) | 三路音频（环境/战斗/原创音乐）独立控制、总静音优先、首次交互前静音、切换场景立即停止旧循环、解码异常降级；装饰层 `#entDecor` 设为 `pointer-events="none" aria-hidden="true"` 且偏移避免遮挡数字；减弱动态禁用震动/闪动/自动运镜 |
| E27 | [hall.mts](../game/ent/hall.mts)、[hall.js](../game/ui/hall.js) | 默认 `showHallOnLaunch: false` 保留直进棋盘；启用后提供军事地图桌大厅；启动校验区分有效/损坏槽位，不覆盖存档、不自动开新局；浏览大厅暂停电脑并原样保留选中/待决/视口 |
| E28 | [collection.mts](../game/ent/collection.mts)、[collection.js](../game/ui/collection.js) | 7 类自选挑战（`1.0.0`），失败不阻止操作或改变原胜负；`no_undo` 仅由真实接受的撤销永久触发并跨旧槽保持；收藏与笔记本地保存、HTML 转义、去重；同剧本对比标明差异，干净再战剥离 `seed/cursor/undo` 并要求确认 |

## 性能实测对比（与冻结 M18 基准同机对比）

| 指标 | M18 冻结基线 | M28 全关 | M28 全开 |
|---|---:|---:|---:|
| `game/huaihai.html` 体积（字节） | 1,961,995 | 2,106,175 (+144,180) | 2,106,175 (+144,180) |
| 冷启动 10 次中位耗时（ms） | 7.630 | 8.646 | 7.115 |
| 100 次定位中位耗时（ms） | — | 0.222 | 0.174 |
| 100 次定位 P95 耗时（ms） | — | 0.309 | 0.237 |
| 初始 `huaihai.ent.*` 存储（字节） | — | 29 | 0 |

说明：上述耗时为 Node `vm.runInNewContext` 同机基准实测值（`budgetStatus: measured_only`），未设未经目标设备校准的性能阈值。

## 自动化验证与待手工项

- 测试文件：[ambience_hall_collection.test.mts](../game/tests/integration/ambience_hall_collection.test.mts)（9 项）。
- 追溯命令：`python game/tools/check_m0.py P2`、`python game/tools/check_m0.py ALL`（225/225）。
- 待人工实机项：在真实 Windows Edge 与 Chrome（1280×720、1920×1080）断网打开 [game/huaihai.html](../game/huaihai.html)，核验实际音频听感、减弱动态、鼠标拖拽穿透及大厅往返体验。
