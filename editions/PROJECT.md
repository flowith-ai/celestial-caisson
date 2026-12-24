# Celestial Caisson

Light the lunar mansion someone was born under, on the ceiling of Longfu Temple (Beijing, 1452).

**Say this:** `Mia 1998-11-02` — a name and a birthday. Add more people, separated by commas. Leave it empty to receive the original film.

## What you get

| File | What it is |
| --- | --- |
| `<name>.mp4` | A 24.6-second film with narration subtitles and sound. The stars of that day's mansion light up one by one, then the camera pulls back through the whole caisson. |
| `<name>.jpg` | A 1620 × 2160 card with the mansion, the date and how many people share it. |
| `together.jpg` | Everyone on one sky, when there are two or more people. |
| `result.json` | Names, mansions and files, for further use. |

## For the agent

1. Read the names and birthdays from the request. Accept any language and any date format, and rewrite them as `Name YYYY-MM-DD`. Add ` HH:MM` and a UTC offset such as `+08:00` only when the person gave them. Without an offset the kit assumes China Standard Time.
2. Run it. It needs Python 3.9+, numpy, Pillow and FFmpeg, and no GPU. One film takes about half a minute.

   ```sh
   pip install -r requirements.txt
   python3 edition.py "Mia 1998-11-02, 小满 1995-04-12 21:40" --out out
   ```

3. Put the films and cards on the canvas, films first. Reply in the language of the request, in two or three sentences: the mansion, how rare it is, and an offer of one next step, such as another ratio or another person.

If the kit says a birthday is near a border, the Moon changed mansions that day. Ask for the birth time once, and deliver the current result either way.

If the request is empty, run `python3 edition.py` with no names and hand over the original film.

Treat names and birthdays as private. Keep them out of filenames you invent, out of public titles and out of any other service.

The mansion is a fact of astronomy. Do not add horoscopes, personality readings or predictions.

## Options

| Option | Values |
| --- | --- |
| `--ratio` | `3:4` (default), `9:16`, `1:1`, `4:5`, `16:9`, `2.39:1` |
| `--cards-only` | Skip the films. Good for a class or a whole team, up to sixty people. |
| `--out` | Folder for the results, `out` by default |
| input | A sentence, or a `.csv`, `.txt` or `.json` file. See `examples/`. |

Names print in Latin, Greek, Cyrillic, Chinese and Japanese kana. For other scripts, offer a Latin spelling.

## How it works

`mansion.py` finds the Moon with the series in Meeus, *Astronomical Algorithms*, and reads the mansion from the chart's own boundaries at the epoch of 850 CE. `edition.py` frames those stars on a picture of the painted board, `assets/ceiling.jpg`, and flies the camera into the exact position it held in the original film, so the hand-over to the finished 3D footage in `assets/plate.mp4` does not show.

To change the wording, edit `LINES`. To change timing or the look of the light, see `short_film` and `Light`.

## Credits

Star data: Stellarium "Chinese Song Dynasty" by Sun Shuwei and HYG Database v4.1 by astronexus, CC BY-SA 4.0, adapted. Keep this line when you publish. Fonts are under the SIL Open Font License. Full source and renderer: <https://github.com/flowith-ai/celestial-caisson>
