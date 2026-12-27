# M23～M25 历史百科、历史对照与战役纪实验收

对应工作包 **E23～E25**（`hh.archive` 3、`hh.contrast` 3、`hh.film` 4，共 **10 项**）。

## 实现清单

| 工作包 | 模块 | 关键设计 |
|---|---|---|
| E23 | [archive.mts](../game/ent/archive.mts) | 围绕剧本 3 并标注其他剧本覆盖范围；全部条目具备 `source`、`locator`、`dateRange`、`verificationStatus: 'verified'` 与 `mediaBasis`；按剧本实际战役日期区间去重触发可选历史简报 |
| E24 | [contrast.mts](../game/ent/contrast.mts) | 日期区间严格按 `simEnd < histStart`（提前）、`simStart > histEnd`（延后）、交叠（同期）判定，区分未发生/缺证/范围外；三视图（史图/推演/叠加）零散点位不连线；差异摘要不宣称历史因果 |
| E25 | [film.mts](../game/ent/film.mts) | 合并同场战斗后按优先级/兵力/帧号选最多 5 件再按时间排序；集锦目标 30–60 秒、纪实目标 2–5 分钟、完整复盘直连 M18；4 类离线纪念导出（战果长图/海报 SVG、号外/纪念册 HTML）全部 XSS 转义并标注「模拟推演」；只读分享文件限额 512 KB，剔除 `seed/cursor/undo/profile/notes` |

## 自动化验证

- 测试文件：[history_film.test.mts](../game/tests/integration/history_film.test.mts)（10 项）。
- 追溯命令：`python game/tools/check_m0.py E23`、`E24`、`E25`（合计 10/10 关联通过）。
- 待人工实机项：在断网空白浏览器环境核验四类离线导出文件的下载与重开排版效果、叠加视图目视清晰度。
