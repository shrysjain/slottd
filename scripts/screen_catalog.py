"""Refresh the private prototype's Cinemeta snapshot with Python 3.10+.

Usage: python3 scripts/screen_catalog.py
Optional: --pages PATH reads local movie-0.json, movie-50.json, etc. for testing.
Only aggregate catalog endpoints are used. Existing works are kept after newer
ones to avoid orphaning saved personal rankings when popularity changes.
"""
import argparse
import datetime
import html
import json
import re
import time
import urllib.request
from pathlib import Path

SRC = Path(__file__).resolve().parents[1] / "src"
OUTPUT = SRC / "screenSnapshot.json"
ENDPOINT = "https://v3-cinemeta.strem.io/catalog/{kind}/top"
TODAY = datetime.date.today()
# Starter films outside this snapshot's Popular results.
STARTER_TAGS = {
    "mtt6751668": ["Drama", "Thriller"],
    "mtt2278388": ["Adventure", "Comedy", "Crime"],
    "mtt1187043": ["Comedy", "Drama"],
}


def pages(kind, directory):
    for offset in range(0, 1300, 50):
        if directory:
            page = (directory / f"{kind}-{offset}.json").read_bytes()
        else:
            time.sleep(0.5)
            suffix = f"/skip={offset}.json" if offset else ".json"
            url = ENDPOINT.format(kind=kind) + suffix
            with urllib.request.urlopen(url, timeout=20) as response:
                page = response.read()
        yield from json.loads(page)["metas"]


def clean(value):
    return " ".join(html.unescape(value).split())


def select(kind, directory, starters, starter_tags, old):
    results = {}
    for item in pages(kind, directory):
        key = item.get("imdb_id") or ""
        if not re.fullmatch(r"tt\d+", key) or item.get("type") != kind:
            continue
        uid = kind[0] + key
        genres = item.get("genres") or []
        if uid in starters:
            if genres:
                starter_tags[uid] = genres
            continue
        if uid in results or not genres or "Adult" in genres or "Short" in genres:
            continue
        title = clean(item.get("name") or "")
        year = str(item.get("year") or "")[:4]
        released = str(item.get("released") or "")[:10]
        if not title or not year.isdigit() or not 1880 <= int(year) <= TODAY.year:
            continue
        # Keep released titles with nonempty public metadata. Ratings never
        # determine a person's order and are not included in the snapshot.
        if not item.get("poster") or not item.get("imdbRating") or not released or released > TODAY.isoformat():
            continue
        if kind == "movie" and not item.get("director"):
            continue
        names = item.get("director" if kind == "movie" else "writer") or []
        credit = ", ".join(clean(s) for s in names)
        results[uid] = dict(id=uid, title=title, year=int(year), creator=credit, genres=genres)
    if len(results) < 900:
        raise ValueError(f"Refusing a partial {kind} feed ({len(results)} rows)")
    for work in old:
        if work["id"] not in starters:
            results.setdefault(work["id"], work)
    return list(results.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pages", type=Path)
    directory = parser.parse_args().pages
    starters = set(re.findall(r"""screenWork\(['"]([ms]tt\d+)['"]""", (SRC / "screen.ts").read_text()))
    previous = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    tags = {**STARTER_TAGS, **previous.get("starterGenres", {})}
    data = {"date": TODAY.isoformat()}
    for kind in ("movie", "series"):
        rows = select(kind, directory, starters, tags, previous.get(kind, []))
        data[kind] = rows
        print(f"{kind}: {len(rows)}")
    data["starterGenres"] = {key: tags[key] for key in sorted(starters)}
    # Keep one title per line so future changes are readable in diffs.
    rendered = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    OUTPUT.write_text(rendered.replace('{"id":', '\n{"id":') + "\n")


if __name__ == "__main__":
    main()
