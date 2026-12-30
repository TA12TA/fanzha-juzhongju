# 品牌素材目录

## 当前内容

| 文件 | 用途 | 来源 |
|---|---|---|
| `public/icons/*.webp` | 应用、开关与联系人头像 | 本轮使用 ImageGen 生成后分格裁切，非官方原版或真实联系人照片 |
| `videos/anti-fraud.mp4` | 青影首条真实反诈短剧《专属恋人》 | 抖音 `@国家反诈中心` 视频 `7698357734265195810`，2026-10-21 下载并转码为 854×480 H.264/AAC |
| `videos/anti-fraud.jpg` | 上述视频的首帧封面 | 同上 |
| `videos/anti-fraud-2.mp4` | 青影第二条真实反诈短剧《别转！陈家安》 | 抖音 `@国家反诈中心` 视频 `7694028063167876367`，2026-10-21 下载并转码为 854×480 H.264/AAC |
| `videos/anti-fraud-2.jpg` | 上述视频的首帧封面 | 同上 |
| `videos/anti-fraud-3.mp4` | 青影真实反诈短片《骗子为什么会找上你》 | 抖音 `@国家反诈中心` 视频 `7694030012445445391`，2026-10-21 下载并转码为 854×1518 H.264/AAC |
| `videos/anti-fraud-3.jpg` | 上述视频的首帧封面 | 同上 |
| `music/track-1.mp3` … `track-5.mp3` | 青听音乐完整曲目 | SoundHelix Song 1–5（作者 T. Schürger），2026-11-04 从 `soundhelix.com/audio-examples` 下载完整 MP3；许可要求标注 SoundHelix 与作者 |


应用身份和联系人对应关系见 `src/data/icons.ts`。时钟指针与日期保留实时更新，角标和图片分层显示。

## 相册与商城照片

2026-10-17 按用户要求把相册与商城商品图换成了真实照片。图片已下载到本地，
由 Vite 打包，运行时不请求外部图库。来源记录如下（仅用于追溯）：

| 文件 | 来源 |
|---|---|
| `photos/lake-sunset.jpg` | `https://picsum.photos/id/1015/1200/900` |
| `photos/snow-peak.jpg` | `https://picsum.photos/id/1018/1200/900` |
| `photos/beach-sunset.jpg` | `https://picsum.photos/id/1050/1200/900` |
| `photos/city-night.jpg` | `https://picsum.photos/id/1043/1200/900` |
| `photos/ginkgo-road.jpg` | `https://picsum.photos/id/1039/1200/900` |
| `photos/starry-sky.jpg` | `https://picsum.photos/id/1069/1200/900` |
| `shop/shoe.jpg` | Pexels photo `1464625` |
| `shop/headphones.jpg` | `https://images.unsplash.com/photo-1505740420928-5e560c06d30e` |
| `shop/cup.jpg` | `https://images.unsplash.com/photo-1544787219-7f47ccb76574` |
| `shop/bag.jpg` | `https://images.unsplash.com/photo-1553062407-98eeb64c6a62` |
| `shop/lamp.jpg` | `https://images.unsplash.com/photo-1507473885765-e6ed057f782c` |
| `shop/bottle.jpg` | `https://images.unsplash.com/photo-1523362628745-0c100150b504` |

> 反诈短剧视频来自国家反诈中心官方账号，按用户要求本地接入；版权归原作者，正式提交/发布前请确认赛事或平台的授权要求。视频已转码为 H.264/AAC 并本地托管；抖音页禁止 iframe 内嵌，因此不嵌入播放器，只在作者头像提供官方主页外链。音频为 SoundHelix 演示片段，发布前需替换为授权音乐。
>
> 图片不刻意包含品牌标识；如发现品牌元素或赛事要求更严格的书面授权，应替换为自有或 CC0 素材。
> 本目录不把“已记录来源”等同于“已完成商用授权审核”。

