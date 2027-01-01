"""Shared helpers for the Astralis build scripts (check-scripts, build-audio, build-manifest).

Timing model used everywhere:
  * Each "say" is split into spoken phrases at ellipses ("...") and sentence ends.
  * An ellipsis becomes ELLIPSIS_GAP seconds of true silence.
  * A sentence end inside one segment becomes SENTENCE_GAP seconds.
  * <break time="Xs" /> becomes exactly X seconds (kept for SSML engines, split out for Kokoro).
  * After the segment, "pause" seconds of true silence follow.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"

ELLIPSIS_GAP = 1.0
SENTENCE_GAP = 1.3
CHIME_SECONDS = 3.0
BREAK_RE = re.compile(r'<break\s+time="([\d.]+)s"\s*/>')


def slugify(text):
    text = text.lower()
    text = re.sub(r"\(.*?\)", "", text)
    text = text.replace("&", "and")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return re.sub(r"-+", "-", text)[:48].strip("-")


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def catalog():
    return load_json(CONTENT / "catalog.json")


def script_paths():
    out = []
    for folder in ("modules", "sessions"):
        d = CONTENT / folder
        if d.exists():
            out += sorted(d.glob("*.json"))
    return out


def audio_name(script):
    """File stem used for the audio file, e.g. 38-rope-technique or M3-deep-induction."""
    if script.get("file"):
        return script["file"]
    sid = script["id"]
    title = script["title"]
    if sid.startswith("M"):
        for m in catalog()["modules"]:
            if m["id"] == sid and m.get("file"):
                return m["file"]
        return f"{sid}-{slugify(title)}"
    slug = slugify(title)
    slug = re.sub(r"^the-", "", slug)
    return f"{sid}-{slug}"


def split_phrases(say):
    """Return a list of (kind, value): ("speak", text) or ("gap", seconds)."""
    parts = []
    pos = 0
    chunks = []
    for m in BREAK_RE.finditer(say):
        chunks.append(("text", say[pos:m.start()]))
        chunks.append(("gap", float(m.group(1))))
        pos = m.end()
    chunks.append(("text", say[pos:]))
    for kind, val in chunks:
        if kind == "gap":
            parts.append(("gap", val))
            continue
        text = val.replace("\u2026", "...")
        pieces = re.split(r"(\.\.\.)", text)
        for p in pieces:
            if p == "...":
                parts.append(("gap", ELLIPSIS_GAP))
                continue
            # split sentences, keep the punctuation
            sentences = re.findall(r"[^.!?]+[.!?]?", p)
            first = True
            for s in sentences:
                s = s.strip()
                if not s:
                    continue
                if not first:
                    parts.append(("gap", SENTENCE_GAP))
                parts.append(("speak", s))
                first = False
    # tidy: drop leading/trailing gaps, merge neighbouring gaps
    tidy = []
    for kind, val in parts:
        if kind == "gap":
            if not tidy:
                continue
            if tidy[-1][0] == "gap":
                tidy[-1] = ("gap", max(tidy[-1][1], val))
                continue
        tidy.append((kind, val))
    while tidy and tidy[-1][0] == "gap":
        tidy.pop()
    return tidy


def words_in(text):
    return len(re.findall(r"[A-Za-z0-9'’-]+", text))


def sentences_of(say):
    clean = BREAK_RE.sub(" ", say).replace("...", " ")
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean) if s.strip()]


def estimate(script):
    """Return dict with words, silence seconds, spoken seconds and estimated total seconds."""
    words = 0
    silence = 0.0
    implicit = 0.0
    longest_silence = 0.0
    for seg in script["segments"]:
        say = seg.get("say", "")
        if seg.get("chime"):
            implicit += CHIME_SECONDS
        if say:
            words += words_in(BREAK_RE.sub(" ", say))
            for kind, val in split_phrases(say):
                if kind == "gap":
                    implicit += val
        p = float(seg.get("pause", 0))
        silence += p
        longest_silence = max(longest_silence, p)
    spoken = words / 100 * 60
    total = spoken + silence + implicit
    return {
        "words": words,
        "silence": round(silence + implicit, 1),
        "spoken": round(spoken, 1),
        "total": round(total, 1),
        "minutes": round(total / 60, 2),
        "longest_silence": longest_silence,
    }
