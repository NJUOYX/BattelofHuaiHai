# M4 接手复验 · 剧本 3《主力对决》

[单文件入口](../game/huaihai.html) · [首轮报告](m4_report.md) · [设计源](design.xml) · [集成测试](../game/tests/integration/release.test.mts)

## 接手结果

首轮 93 项通过时，剧本界面仍缺少进攻目标入口，且战役层允许解放军调用蒋军空援。新增两条需求及用例，先复现失败，再修复并重新构建两个离线包。保留剧本存档槽 huaihai.scen3.v2。

| 需求与用例 | 实现与复验 |
|---|---|
| hh.release.engage / T.release.engage | release.js 支持目标列表、逐枚参战、预览、守方交接。构建产物在模拟 DOM 中验证刷新后裁决一次。地图和侧栏复用内嵌图集，逐格裁切。 |
| hh.release.resolve / T.release.resolve | campaign.mts 复用 tactics.mts，战役层处理道路限制和损失计分。验证空援阵营、损失分配、中途读档、撤退和挺进。 |

## 浏览器实测

通过本机 HTTP 加载独立 HTML，1280 × 720。第一回合将中野十一纵指挥部从 2709 移至 2609，选五枚部队进攻 2809，攻 13 防 15，装甲修正 +1。交给守方后刷新，参战名单、修正及骰次 3 均保留。守方使用空援后点数 10 → 8，骰次 3 → 4。后续行动跳过，逐阶段推进到第 4 回合，解放军 2 比 0，清算 2。修复图集裁切后重新加载终局，复核中文胜因、地图算子及角标，开启测试新局并确认徐州侧栏单枚图像。

## 自动化复验

- 依次运行 `node game/tools/tactics.mts` 和 `node game/tools/release.mts` 生成离线包。
- `node --test game/tests/**/*.test.mts game/tests/tactics.test.mts` 通过 95 项，失败、跳过均为 0。含两局引擎流程，其中一局跨实例导入。
- `python game/tools/check_m0.py ALL` 关联 95/95，WL 单独核验 7/7。技能 trace.py 仅导出设计，另核对 XML、计划与测试索引。

## 下一轮验收

本次浏览器流程包含跳过行动，仍需完成断网中文路径双击、双人两局及跨会话导入走查。逐项核对 M3 专项行动在剧本中的入口和规则，复核第 63 军背面与边缘重镇。尚未运行 tsc 和完整 LOBSTER HTML 报告。
