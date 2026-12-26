# M11 六剧本离线音效

[游戏入口](../game/huaihai.html) · [素材与授权](../game/audio/README.md) · [测试](../game/tests/integration/sound.test.mts)

顶栏「音效」提供移动、掷骰、战斗、回合钟试听。默认音量 45%，可静音。静音或调节音量即时生效。该功能适用于正式六剧本单文件，演练、自由推演和查看器保持原样。

| 需求 | 实现 | 证据 |
|---|---|---|
| hh.sound.offline | [打包](../game/tools/release.mts)、[播放器](../game/ui/sound.js) | 13 个不同的 MP3 数据地址，打开页面及设置不播放。四个试听按钮的音源与文件一致。 |
| hh.sound.cues | [操作处理](../game/ui/release.js)、soundCue | 骰次递增一次提示，进攻与战斗裁决区分；新回合和终局优先。取消部署确认不播放。 |
| hh.sound.settings | createSounds | 调至 28% 后立即静音中止播放，重建页面可恢复静音和原音量，模拟浏览器拒播仍可完成部署和保存。 |

FFmpeg 逐文件解码，调整战斗和终局音量、压缩部分瞬态，最终峰值均低于 0 dBFS。自动化使用 Node VM 模拟 Audio 调用，未实测不同浏览器和音箱的听感。音效不是裁决依据。M10 待核事项仍见 [M10 报告](m10_report.md)。

运行 node game/tools/release.mts 重建。全量 Node 测试 145/145，python game/tools/check_m0.py M11 关联 3/3，ALL 关联 145/145。
