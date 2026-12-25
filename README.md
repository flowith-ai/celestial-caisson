# Celestial Caisson

[Chinese edition of this guide](README.zh-CN.md) · [Walk into the caisson](https://zaojing.pages.dev) · [Watch the film](https://github.com/flowith-ai/celestial-caisson/releases/download/v1.0.0/celestial-caisson.mp4) · [Make your own on Flowith](https://flowith.io/community/celestial-caisson?utm_source=github&utm_medium=readme&utm_campaign=celestial_caisson)

![The caisson of Longfu Temple, seen from below](docs/ceiling.jpg)

**160 seconds · 4,800 frames · one continuous camera · every pixel written in code**

In 1452 the carpenters of Beijing hung a heaven inside a hall. Six rings of golden nanmu close in on a painted sky with more than 1,420 gilded stars. The ceiling of Longfu Temple was taken down after the earthquake of 1976, and for years it lay in pieces. It hangs today in the Beijing Ancient Architecture Museum.

This project flies through it in a single take, then hands you a corner of its sky.

| Gold | The well | The sky |
| --- | --- | --- |
| ![A vortex of carved gold](docs/gold.jpg) | ![Looking up through eleven rings](docs/well.jpg) | ![The star chart at the crown](docs/sky.jpg) |

## Light your own mansion

**[Make this film on Flowith](https://flowith.io/community/celestial-caisson?utm_source=github&utm_medium=readme&utm_campaign=celestial_caisson)**

Give a name and a birthday. The kit works out where the Moon stood that day among the twenty-eight mansions painted on the ceiling, lights those stars, and pulls the camera back until the whole caisson surrounds them. You receive a 24-second film and a card to share. Give several names and everyone also appears on one sky.

| One person | Together |
| --- | --- |
| ![A card for one person](docs/card.jpg) | ![Ten people on one sky](docs/together.jpg) |

Flowith keeps the agent, the models, the project files and the compute on one canvas. The template opens with everything already in place, so a first film takes one sentence. From there you can change the aspect ratio, bring a whole class or team from a spreadsheet, or ask the agent to rework the design with you. Check the quoted cost on the paid plan before starting a run.

## Run the film kit

You need Python 3.9+, FFmpeg with libx264, and nothing else. It runs on a CPU in under a minute.

```sh
pip install -r editions/requirements.txt
python3 editions/edition.py "Mia 1998-11-02"
python3 editions/edition.py "Mia 1998-11-02, 小满 1995-04-12 21:40" --ratio 9:16
python3 editions/edition.py editions/examples/friends.csv --cards-only
```

Names can come from a sentence, a CSV, a text file or JSON. Films come in 3:4, 9:16, 1:1, 4:5, 16:9 and 2.39:1. [See every input and output](editions/PROJECT.md).

The position of the Moon follows Meeus, precessed to the epoch of the chart. Checked against the JPL DE421 ephemeris on 400 random dates, the mansion agreed every time. This is an astronomical fact about a day. It makes no claim about anyone's character or fortune.

## How the shot works

| Part | What it does |
| --- | --- |
| [Renderer](renderer/) | A WebGL2 path tracer that runs in headless Chrome. [line.js](renderer/page/line.js) holds the whole camera move as one function of time. Six scenes nest inside each other, so the shot never cuts. |
| [Star chart](stars/) | 1,454 stars and 306 asterisms at the epoch of 850 CE, drawn as an 8K distance field. |
| [Sound](sound/) | A score written in Python from recorded orchestral samples, mixed with the narration. |
| [Titles](titles/) | Subtitles, labels that follow the architecture, and the sources at the end. |
| [Website](web/) | The caisson in three.js, with six ways to look at it. Light the lamps, walk in, take it apart. Switch between 1452 and today, or set the two side by side and drag the line between them. The film plays here too, and in seven places you can stop it and look around. The first are in the golden valley, before the film flies into the well. Above the star chart, the stars overhead slowly draw out into rings around the pole. |
| [Editions](editions/) | The kit behind the Flowith template. |
| [Reusable skill](skills/celestial-caisson/SKILL.md) | Instructions for an agent making a new edition. |

To render frames, fetch the denoiser first.

```sh
pip install -r requirements.txt
python3 fetch.py renderer
python3 renderer/render.py --size 1280x536 --n 4 --frames 60,1500,3700 --out stills/ --png
python3 renderer/render.py --size 2560x1072 --n 8 --procs 2 --seg 80 --out renderer/seg/
```

Expect one to ten seconds per frame at these settings on an Apple M5 Max; the moving well in the middle is the slowest. The renderer resumes where it stopped.

The places to look around on the website come from the same renderer. This one stops the film in the palace hall and captures the room from all sides, with the light in twelve positions.

```sh
python3 renderer/around.py hall
```

To open the website, run `npm install && npm start` in [web](web/). Add the film to it with `python3 fetch.py web`.

## What is real and what is imagined

The caisson at the end of the film is a reconstruction from published photographs, with dimensions inferred from them. The well in the first half has eleven rings and is an artistic extension of the six in the original. The names given to the six tiers are descriptive. Star positions come from the Huangyou catalogue of the Song dynasty, and many star names were restored from the traditional asterisms because the originals are no longer legible. Quotations from historical texts follow Wikisource. On the website, which timbers count as later repairs is inferred from restoration reports and recent photographs. No one has checked them piece by piece.

## Rights

The [MIT license](LICENSE) covers the original software. The star data is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the film and media have separate terms. Please keep the [credits and source links](CREDITS.md) with the work.
