---
name: celestial-caisson
description: Make a personal film and card that light someone's lunar mansion on the painted ceiling of Longfu Temple. Use when a person gives a name and birthday, a guest list, a class or a team and wants a keepsake, a birthday greeting or a group picture under one sky.
---

# Celestial Caisson

1. Collect names and birthdays. Rewrite each as `Name YYYY-MM-DD`, with ` HH:MM` and a UTC offset only if they were given.
2. From the repository root run `pip install -r editions/requirements.txt`, then `python3 editions/edition.py "Mia 1998-11-02, 小满 1995-04-12 21:40" --out out`. A `.csv`, `.txt` or `.json` path works in place of the sentence.
3. Pick `--ratio 9:16` for stories, `3:4` for feeds, `16:9` for a screen. Use `--cards-only` for large groups.
4. Look at one card and one frame near the tenth second before handing over. The name should be complete and the lit stars should sit inside the picture.
5. Hand over the film, the card and, for groups, `together.jpg`. Say which mansion it was and how many people share it. Mention a border case if the kit printed one, and ask for the birth time.

Keep birthdays private. Do not add horoscopes or predictions. Keep the star data credit from [CREDITS.md](../../CREDITS.md) when the work is published.

To change the original film instead, start from `renderer/page/line.js` for the camera, `titles/titles.json` for the words and `sound/score.py` for the music. Render a few stills with `renderer/render.py --png` before a full run.
