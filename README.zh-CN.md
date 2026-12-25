# 天宫藻井

[English](README.md) · [走进藻井](https://zaojing.pages.dev) · [看影片](https://github.com/flowith-ai/celestial-caisson/releases/download/v1.0.0/celestial-caisson.mp4) · [在 Flowith 上做同款](https://flowith.io/community/celestial-caisson?utm_source=github&utm_medium=readme_zh&utm_campaign=celestial_caisson)

![从井下仰望隆福寺藻井](docs/ceiling.jpg)

**160 秒 · 4,800 帧 · 一镜到底 · 每个像素都由代码写成**

明景泰三年（1452），北京的木匠在大殿里悬起一片天。六层金丝楠木层层内收，围住顶上一千四百二十余颗贴金的星。1976 年地震后藻井落架，构件散放多年，如今在北京古代建筑博物馆重新合拢。

这个项目用一个镜头飞过它，再把那片天里的一角交给你。

| 金 | 井 | 星 |
| --- | --- | --- |
| ![贴金卷云漩涡](docs/gold.jpg) | ![从十一圈里抬头](docs/well.jpg) | ![藻井顶上的星图](docs/sky.jpg) |

## 点亮你的那一宿

**[在 Flowith 上做同款](https://flowith.io/community/celestial-caisson?utm_source=github&utm_medium=readme_zh&utm_campaign=celestial_caisson)**

写下名字和生日。程序算出那天月亮走到二十八宿的哪一宿，在藻井的星图上把它点亮，镜头再一路退远，直到整座藻井围住这几颗星。你会得到一支 24 秒的短片和一张可以分享的卡片。写几个人的名字，还会多一张大家同在一片天里的合图。

| 一个人 | 一群人 |
| --- | --- |
| ![单人卡片](docs/card.jpg) | ![十个人的合图](docs/together.jpg) |

在 Flowith 上，Agent、模型、项目文件和算力都在同一张画布里。模板打开就能用，说一句话就能出第一支片子。接着可以换画幅，用表格带上全班或整个团队，也可以让 Agent 陪你改设计。这是付费会员的功能，开始前请看一眼预估花费。

## 在自己电脑上运行

需要 Python 3.9 以上和带 libx264 的 FFmpeg。不用显卡，一分钟以内出片。

```sh
pip install -r editions/requirements.txt
python3 editions/edition.py "小满 1995-04-12"
python3 editions/edition.py "Mia 1998-11-02, 小满 1995-04-12 21:40" --ratio 9:16
python3 editions/edition.py editions/examples/friends.csv --cards-only
```

名单可以是一句话、CSV、文本或 JSON。画幅有 3:4、9:16、1:1、4:5、16:9 和 2.39:1。[全部输入和输出见这里](editions/PROJECT.md)。

月亮的位置按 Meeus 的算法计算，再换算到星图的历元。用 JPL DE421 星历核对过 400 个随机日期，月宿全部一致。这是那一天的天文事实，不涉及性格和运势。

## 这个镜头怎么做的

| 部分 | 内容 |
| --- | --- |
| [渲染器](renderer/) | 用 WebGL2 写的逐光路追光，在无头 Chrome 里运行。整条机位线写在 [line.js](renderer/page/line.js) 里，是时间的函数。六个场景层层相套，所以镜头不用切。 |
| [星图](stars/) | 公元 850 年历元的 1,454 颗星、306 个星官，画成 8K 距离场。 |
| [声音](sound/) | 用 Python 写的配乐，取自真实乐器的采样，再和旁白混音。 |
| [字幕](titles/) | 字幕、跟着建筑走的注释，以及片尾的史料。 |
| [网站](web/) | 用 three.js 做的藻井，六种看法。点灯、走进去、一层层拆开。可以在 1452 年和今天之间切换，也可以放在一起对比，中间的线随手拖。影片也在里面放，有七处可以停下来往四面看，飞进井里之前就能先在金色的漩涡里转一圈。停在星图上抬头，头顶的星会慢慢拉成绕着北极的圈。 |
| [同款工具](editions/) | Flowith 模板背后的程序。 |
| [可复用的 skill](skills/celestial-caisson/SKILL.md) | 给 Agent 的制作说明。 |

渲染影片前先下载降噪库。

```sh
pip install -r requirements.txt
python3 fetch.py renderer
python3 renderer/render.py --size 1280x536 --n 4 --frames 60,1500,3700 --out stills/ --png
python3 renderer/render.py --size 2560x1072 --n 8 --procs 2 --seg 80 --out renderer/seg/
```

按这组参数，Apple M5 Max 上每帧约一到十秒，中段转动的井最慢；中断后会接着渲。

网站里能四面看的那几处，也是同一个渲染器拍的。下面这条命令让影片停在长殿，把四周和十二个位置的灯光都拍下来。

```sh
python3 renderer/around.py hall
```

网站在 [web](web/) 里运行 `npm install && npm start`。要在网站里放影片，先运行 `python3 fetch.py web`。

## 哪些是真的，哪些是想象

片尾的藻井是按公开照片做的三维重建，尺寸是推算。影片前半段的井有十一圈，是对原件六层的艺术延展。六层的叫法只为说明，不是正式名称。星的位置取自宋皇祐星表；原件上许多星名已经认不出，片中按传统星官补全。古籍引文录自维基文库。

## 权利

原创代码采用 [MIT 许可](LICENSE)。星图数据采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans)，影片和素材另有条款。使用时请保留[署名和来源](CREDITS.md)。
