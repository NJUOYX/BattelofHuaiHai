# M1 / WB 碾庄集演练验收记录

[单文件试玩入口](../game/index.html) 内嵌地图、7 枚算子、双方战斗表的演练子集和脚本。直接打开即可，两人共用一台电脑。界面脚本与模板在 [game/ui](../game/ui/)，请勿手改生成的 HTML。

## 范围与决策

- 使用独立局面，不读取被 M0 隔离的剧本 3 预设。以 [基础规则](rules_basic.md) 3.42、7.2、8.2、8.4 为依据，按 [hh.play](design.xml) 的 9 项验收。地图原件不变，打包时调整两处地名和重复格号。
- 二纵两枚在 2912，设定为此前各已消耗 1 点移动力。玩家任选一枚沿道路至 2911，余力从 3 变 2。未移动的一纵在 2809 选一枚或两枚进攻 2810。交接后蒋军从 2910、3010 选一处或两处反击 2911。
- 两次进攻均为无地形修正的普通步兵战，战力比分别可为 1/1 或 2/1。兵力和攻击力相同的攻方按玩家选择顺序优先受损。守方只含一枚，西侧撤至 2811，东侧撤至 2912。算子沿用正面图，损伤和疲惫另标。
- 两次裁决后按阵营统计损失。无自由行军、战后挺进、补给、存档或战役胜负。演练命令限定在预设阶段和格子，完整规则仍属 M2 及后续。刷新即重新开始。

## 工作区证据

Windows、Node.js 26.3.0、Python 3.14.5。先写测试，首次运行缺少构建模块。加入单文件要求后亦先确认缺少 standalone 入口。最终运行下列命令。构建使用 Node 内置实验性 stripTypeScriptTypes，未运行 tsc 类型检查。

```powershell
node game/tools/build.mts
node --test game/tests/contracts/catalog.test.mts game/tests/integration/drill.test.mts
python game/tools/check_m0.py WA
python game/tools/check_m0.py WB
```

[对局核心](../game/core/drill.mts)、[打包器](../game/tools/build.mts)、[界面](../game/ui/game.js) 与 [集成测试](../game/tests/integration/drill.test.mts) 的具名函数按注释扫描，生成物不参与。WA 11/11、WB 9/9 需求关联齐全。行为测试共 20 项通过，零失败、零跳过。技能 trace.py 执行 XML 导出，未生成 LOBSTER HTML。

| 需求及同名 T.play 用例 | 实现 | 观察结果 |
|---|---|---|
| hh.play.select | pick、preview | 选二纵 5 师后取消，仍叠放在 2912，记录 00，确认按钮禁用，核心状态未改 |
| hh.play.move | dispatch | 5 师到 2911 余 2，4 师留原格 |
| hh.play.combat | resolveBattle | 解放军攻 6 防 3，骰 1，1/0，先选一纵 1 师损 1 |
| hh.play.handoff | pick、dispatch | 交接后点击 2912 解放军单位出现非当前阵营提示，记录仍为 03 |
| hh.play.stale | preview | 重复移动返回 STALE，保留原状态引用 |
| hh.play.guard | preview | 越阶段、错误目标、重复或空选择均拒绝，未调用骰源 |
| hh.play.effects | resolveBattle | 逆序选择攻方，骰 3，先选者损 1，守方疲惫并退至 2811 |
| hh.play.reply | resolveBattle | 蓝方 8 对 4 骰 6，1/2，守方移除。另遍历双方各两种投入规模和两枚骰点的 144 种组合，均抵达终局，检查游标、兵力和移除一致性 |
| hh.play.bundle | buildDrill、standalone | 断路、缺表均拒绝。重新构建与交付件一致，8 份 SVG 内嵌，无外链脚本和样式，Node 隔离环境可启动引擎 |

浏览器通过仅本机 HTTP 预览完成双单位合攻、单单位进攻、交接、重开。最终单文件版本再次完整走通，西侧骰 3、东侧骰 3，战报分别记录 2811 和 2912 撤退，重开恢复初设。预览服务已关闭。内置浏览器限制 file 协议，未直接验证 Windows 双击启动。
