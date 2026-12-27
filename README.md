# 《大决战：淮海战役》电子兵棋地图素材库

将实拍纸质战棋地图（`resources/map.jpg`）完整电子化为适合 Web / HTML5 / Canvas / SVG / Unity / Godot / VASSAL / Tabletop Simulator 开发的标准化电子桌游素材包。

## 目录结构

```text
BattelofHuaiHai/
├── resources/                             # 原始实拍地图、规则书与算子板照片
├── docs/                                  # 完整逐字电子化规则书与辅助卡（Markdown）
│   ├── rules_basic.md                     # 《大决战：基础规则》（1.0–11.0，10 页全本）
│   ├── rules_full.md                      # 《大决战：完整规则》（疲劳值/永动机/可选战术修正）
│   ├── rules_huaihai.md                   # 《大决战：淮海战役专属规则与六大剧本》（10 页全本）
│   └── player_aid.md                      # 单位歼灭/重创得分表 + 16 张战役事件卡
├── viewer/
│   ├── index.html                         # 一站式交互地图、390 算子图鉴、6 大剧本摆盘、规则书与核验编辑器（双击即开）
│   └── bundle_data.js                     # 离线全量数据包（file:// 直开无跨域）
└── assets/
    ├── data/                              # 全量结构化 JSON 数据
    │   ├── map_data.json                  # 47×24 全部 1,128 格地形、聚落、河流边、道路、铁路与邻接关系
    │   ├── map_shapes.json                # 自然湖泊/黄海与山脉地形的平滑矢量轮廓路径
    │   ├── grid_config.json               # 数学六角网格参数与像素/轴向坐标换算公式
    │   ├── game_tables.json               # 全部底部规则表（解放军/蒋军 CRT、投诚俘虏裁决表、地形表、流程、孤立、回合/综合条）
    │   ├── player_aid.json                # 结构化单位歼灭/重创得分表与 16 项战役事件卡
    │   ├── counters.json                  # 全部 3 张算子板共 390 枚算子（解放军 118 / 蒋军 116 / 通用标记 156）完整属性
    │   └── scenarios.json                 # 全部 6 套官方历史剧本元数据与初始六角格部署表
    ├── counters/                          # 全部 390 枚算子电子化素材（实拍精切 + 矢量重绘 + 精灵图集）
    │   ├── rectified/                     # 透视拉平整板图 + 390 枚 216×216 精切原图 PNG（sheet1_pla/sheet2_kmt/sheet3_markers）
    │   ├── vector/                        # 390 枚干净矢量重绘 SVG + 3 张 2000×2600 整板矢量 SVG
    │   └── atlas/                         # 3 张 2000×2600 高清 PNG & 1000×1300 WebP 精灵图集（200×200/格，10×13）
    ├── rectified/                         # 实拍地图透视校正 & 折痕拉平底图（与数学六角网格亚像素对齐）
    │   ├── map_board_clean.png            # 4380×2642 均匀调色+去背景精修底图
    │   ├── map_board_clean_2k.webp        # 2190×1321 Web 轻量精修底图（WebP）
    │   ├── map_board_clean_2k.jpg         # 2190×1321 Web 轻量精修底图（JPEG）
    │   ├── map_board_raw.png              # 4380×2642 纯几何校正原色底图
    │   └── bottom_panel_rectified.png     # 4380×480 校正后的原版底部规则栏参考图
    ├── vector/                            # 无限缩放矢量重绘素材（SVG）
    │   ├── map_full.svg                   # 完整矢量重绘地图（自然地形风，含六角网格与格号）
    │   ├── map_gridless.svg               # 无网格无格号纯净底图（便于游戏引擎叠加自定义网格）
    │   ├── map_tactical.svg               # 战术色块风（叠加纯六角格山地/湖海色块）
    │   ├── layers/                        # 6 个可独立开关叠加的透明分层 SVG
    │   │   ├── 01_terrain_base.svg        # 棋盘底纸 + 自然山脉与湖泊海域轮廓
    │   │   ├── 02_terrain_hexes.svg       # 离散六角格地形色块层
    │   │   ├── 03_rivers.svg              # 全部 958 条河流六角边（含宿县、淮阴护城河环）
    │   │   ├── 04_infrastructure.svg      # 全部 399 段道路 + 82 段铁路（陇海线/津浦线/临枣支线）
    │   │   ├── 05_hex_grid.svg            # 47×24 平顶六角网格 + 四位格号（0001–4624）
    │   │   └── 06_settlements_labels.svg  # 38 座重镇 + 108 座村县标记与地名 + 湖海标注
    │   └── charts/                        # 独立拆分并矢量重绘的全部底部规则图表（SVG）
    │       ├── crt_pla.svg                # 地面战斗结果表 - 解放军专用
    │       ├── crt_kmt.svg                # 地面战斗结果表 - 蒋军专用
    │       ├── crt_prisoner.svg           # 损减俘虏裁决表
    │       ├── terrain_effects.svg        # 地形效果表（含定制矢量地形示意图标）
    │       ├── turn_flow.svg              # 回合流程表
    │       ├── isolation_rules.svg        # 孤立裁决
    │       ├── turn_track.svg             # 回合记录条（1948.11–1949.01，1–15 回合）
    │       ├── general_track.svg          # 综合记录条（0–9）与《大决战·淮海战役》标题徽标
    │       └── reference_sheet_all.svg    # 全套规则图表汇总参考板
    └── raster/                            # 高分辨率栅格化素材（PNG / WebP，含透明通道分层与 2× 视网膜图表）
        ├── map_vector_4k.png              # 4380×2642 4K 矢量重绘完整版
        ├── map_vector_gridless.png        # 4380×2642 4K 无网格纯净版
        ├── map_vector_tactical.png        # 4380×2642 4K 战术色块版
        ├── map_vector_2k.png / .webp      # 2190×1321 Web 轻量高清版
        ├── layers/                        # 2190×1321 透明通道分层 PNG（01–06）
        └── charts/                        # 2× 高清透明背景规则图表 PNG（9 张）
```

## 地图网格与坐标规范

- **网格类型**：平顶六角格（`flat-top`），偶数列下移半格（`even-q-down`）。
- **尺寸规模**：列 `00`–`46`（共 47 列）× 行 `01`–`24`（共 24 行）= **1,128 格**，格号四位编码 `CCRR`（如 `2310` 徐州、`2910` 碾庄集、`2018` 双堆集、`1612` 陈官庄）。
- **标准画布（4380 × 2642 px）换算公式**：
  - 六角外接圆半径 `R = 60.0`，列距 `colStep = 90.0`，行距 `rowStep = 60 × √3 ≈ 103.923048`
  - 起点 `originX = 120.0`，`originY = 100.0`
  - 像素中心：
    - `cx = originX + col * colStep`
    - `cy = originY + (row - 1 + (col % 2 === 0 ? 0.5 : 0)) * rowStep`
  - 轴向坐标（用于六角距离与寻路）：
    - `q = col`
    - `r = (row - 1) - Math.floor((col + (col & 1)) / 2)`
    - 两格距离 `dist = (|q1 - q2| + |r1 - r2| + |(q1 - q2) + (r1 - r2)|) / 2`

## 快速开始

**双人试玩（全离线单文件）**
- **第一次玩？** 打开 [离线游戏](game/huaihai.html)，点顶栏「新手教程」或指挥部里的同名按钮。约 3 分钟的「邳县初战」从选兵开始，带你完成一次移动和一次联合进攻。随后可逐关练习部署、补给、包围和增援，也可以直接点课程名。演练独立使用固定骰，不计正式战绩。详见[教学关卡说明](docs/training_report.md)。
- **在地图上下令**　点己方部队，再点亮格预览路线。普通单兵移动再点同一格即可确认。编组、铁路和渡河判定请点确认按钮。战斗阶段点相邻敌军，勾选参战者后交给守方掷骰。右键或 Esc 逐层取消，点「收起」可露出被遮挡的格子。
- **区域多选移动**　移动阶段点「框选部队」后拖框，或按住 Shift 拖框。Shift 点击增减整格，点名单中的「移除」去掉单枚。选择普通、缓速或铁路（按规则开放），点领队的目的地，核对每枚路线后统一确认。默认保持队形，也可切换同格集结。渡河判定需单独处理，撤销一次仅退最后一枚。
- **M28 六剧本离线完全版**　双击 [game/huaihai.html](game/huaihai.html)。在 M18（六剧本、完整规则、分层电脑对手、战役复盘）基础上新增只读娱乐增强层（M19～M28，可随时总关）：重大战果提示、40 枚纯展示勋章、6×2 版本化战绩评价与独立档案、部队战史与功勋榜、已核验历史百科与日期简报、历史对照三视图、战役纪实与 4 类离线纪念导出/512 KB 只读分享、三路视听氛围与装饰层、可选指挥部大厅、7 类自选挑战与收藏笔记。默认直入棋盘，存档槽保持独立。自动化测试与需求追溯均通过 **240/240**（见 [M19～M22](docs/m19_m22_report.md)、[M23～M25](docs/m23_m25_report.md)、[M26～M28](docs/m26_m28_report.md)）。顶栏「音效」内置 [13 个免费音效](game/audio/README.md)，实机待核项见 [M10](docs/m10_report.md) 与 [M26～M28](docs/m26_m28_report.md)。
- 自由推演（17 枚算子，M2 交付）：双击 [game/tactics.html](game/tactics.html)（[M2 验收记录](docs/m2_report.md)）。
- 碾庄集快速演练（7 枚算子，M1 交付）：双击 [game/index.html](game/index.html)（[M1 验收记录](docs/m1_report.md)）。

1. **直接打开预览与核验编辑器**：双击打开 `viewer/index.html`（无需本地服务器），即可：
   - 自由缩放/平移，在 **矢量重绘 / 战术色块 / 校正实拍** 之间切换，或拖动 **「原图叠合」** 滑块逐格对照原照片核验；
   - 点击任意六角格查看全部结构化属性，按《地形效果表》规则测算解放军/蒋军/装甲部队的 **A\* 最优行军路径**；
   - 在右侧 **「规则与裁决表」** 中直接查询所有电子化图表并使用内置战斗结果表掷骰计算器；
   - 开启 **「编辑模式」（快捷键 `E`）** 对任意地形、聚落或河流/道路/铁路边做微调，并一键导出更新后的 `map_data.json`。
2. **接入电子桌游引擎**：
   - **Web / Canvas / SVG**：直接加载 `assets/data/map_data.json` + `assets/data/game_tables.json`，底图可选 `assets/vector/map_full.svg`、`assets/raster/map_vector_2k.webp` 或 `assets/rectified/map_board_clean_2k.webp`。
   - **Unity / Godot / VASSAL / TTS**：使用 `assets/raster/layers/*_2k.png` 透明分层贴图或 `map_vector_4k.png` / `map_board_clean.png`，配合 `grid_config.json` 即可精确对齐六角格逻辑。
