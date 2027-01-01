# Astralis

A slow, guided astral projection practice for iPhone (Home Screen web app) and desktop, built from all
30 chapters of the book *Astral Projection*. Plain HTML, CSS and JavaScript, no build step, hosted on
GitHub Pages.

## How it's built

- `content/catalog.json`: all 79 sessions, 7 shared modules, the six parts and the five stages.
- `content/modules/*.json`, `content/sessions/*.json`: the scripts. Each segment is a short `say`
  and a `pause` in seconds of true silence.
- `content/lessons/*.json`: one lesson card per chapter, in our own words.
- `content/manifest.json`: generated. What the app reads: every item, its status, audio file and size.
- `audio/en/`: generated MP3s (mono, 24 kHz, LAME -V6) plus `meta/` with a hash per file.
- `READING.md`: the inventory of every chapter, script and exercise in the book.

## The voice

`scripts/voice.json` sets one calm female voice for everything: Kokoro `af_nicole` at speed 0.74,
about 108 words a minute while speaking, with a soft room reverb and gentle EQ, normalised to -19 LUFS.
Two other presets are there to try: `warm-soft` (a Nicole and Heart blend) and `warm` (Heart).

## GitHub Actions

`.github/workflows/build-and-deploy.yml` runs on every push to `main`:

1. **plan**: checks every script against the pacing rules and counts what needs building.
2. **audio**: four parallel shards build only new or changed scripts (hash of script + voice).
3. **publish**: commits the MP3s and `content/manifest.json` back to `main`, then deploys to Pages.

Run it by hand from the **Actions** tab to force a rebuild, build only some ids (`M1,34`), or try a
voice preset. In **Settings → Pages**, the source must be **GitHub Actions**.

## Local tools

```bash
pip install -r scripts/requirements.txt   # and ffmpeg
python3 scripts/check-scripts             # pacing rules: length, sentence length, open silences
python3 scripts/build-audio --only M1     # build audio on your computer
python3 scripts/build-manifest            # refresh content/manifest.json
python3 -m http.server                    # then open http://localhost:8000
```

`build-audio --joined` also writes one Standard-length file per core session, in case an iPhone
ever stops chaining the parts with the screen locked.

## Safety

Relaxation and spiritual practice, not medical or psychological treatment. Never listen while driving.
Astral projection is not scientifically proven; in the book's words, test it for yourself and keep records.
