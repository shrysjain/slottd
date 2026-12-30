"""Rebuild the movie and show catalog from TMDB with Python 3.10+.

Usage: python3 scripts/screen_catalog.py
Reads TMDB_READ_TOKEN from the environment or .env.local. Takes a few minutes.

The result is the most-voted films and shows plus everything already in the
snapshot, so saved rankings never lose a title. TMDB's terms do not allow data
to be kept for longer than six months without a refresh, so rerun it before then.
"""
import datetime
import http.client
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "src/screenSnapshot.json"
TODAY = datetime.date.today()
PAGES = {"movie": 75, "tv": 45}  # 20 titles each


def read_token():
    env = ROOT / ".env.local"
    match = re.search(r"^TMDB_READ_TOKEN=(\S+)$", env.read_text(), re.M) if env.exists() else None
    token = os.environ.get("TMDB_READ_TOKEN") or (match and match.group(1))
    return token or sys.exit("Set TMDB_READ_TOKEN in .env.local first.")


TOKEN = read_token()


def get(path, **params):
    url = "https://api.themoviedb.org/3" + path + "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"Authorization": "Bearer " + TOKEN, "Accept": "application/json"})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            if error.code != 429 and error.code < 500:
                raise
        except (OSError, http.client.HTTPException, json.JSONDecodeError):
            pass
        time.sleep(2 ** attempt / 2)
    raise RuntimeError("TMDB did not respond for " + path)


def popular(kind):
    def page(number):
        extra = {"without_genres": "10763,10767"} if kind == "tv" else {}
        return get("/discover/" + kind, sort_by="vote_count.desc", include_adult="false", page=number, **extra)["results"]
    with ThreadPoolExecutor(8) as pool:
        return [item["id"] for items in pool.map(page, range(1, PAGES[kind] + 1)) for item in items]


def resolve(kind, imdb):
    found = get("/find/" + imdb, external_source="imdb_id")[kind + "_results"]
    return found[0]["id"] if found else None


def work(kind, tmdb, uid):
    data = get(f"/{kind}/{tmdb}", append_to_response="credits")
    if not data or not data.get("poster_path"):
        return None
    movie = kind == "movie"
    date = data.get("release_date" if movie else "first_air_date") or ""
    if not date or date > TODAY.isoformat():
        return None
    people = ([p["name"] for p in data["credits"]["crew"] if p["job"] == "Director"] if movie
              else [p["name"] for p in data["created_by"]])
    recent = int(date[:4]) >= TODAY.year - 1
    return dict(
        id=uid, tmdb=tmdb, title=data["title" if movie else "name"].strip(), year=int(date[:4]),
        creator=", ".join(dict.fromkeys(people[:3])), genres=[g["name"] for g in data["genres"]],
        poster=data["poster_path"], reach=data["vote_count"] * (3 if recent else 1),
    )


def build(kind, saved):
    """Return (rows, saved rows TMDB could not match)."""
    prefix = "tm-" if kind == "movie" else "ts-"
    with ThreadPoolExecutor(12) as pool:
        known = list(pool.map(lambda w: w.get("tmdb") or resolve(kind, w["id"][1:]), saved))
        ids, orphans = {}, []
        for old, tmdb in zip(saved, known):
            if tmdb and tmdb not in ids:
                ids[tmdb] = old["id"]
            else:
                orphans.append(old)
        for tmdb in popular(kind):
            ids.setdefault(tmdb, prefix + str(tmdb))
        rows = list(pool.map(lambda pair: work(kind, *pair), ids.items()))
    by_id = {old["id"]: old for old in saved}
    lost = [by_id[uid] for uid, row in zip(ids.values(), rows) if not row and uid in by_id]
    rows = sorted(filter(None, rows), key=lambda row: -row.pop("reach"))
    return rows, orphans + lost


def main():
    old = json.loads(OUTPUT.read_text())
    starters = re.findall(r"'([ms]tt\d+)'", (ROOT / "src/screen.ts").read_text())
    data = {"date": TODAY.isoformat()}
    for kind, key, letter in (("movie", "movie", "m"), ("tv", "series", "s")):
        ids = {w["id"] for w in old[key]}
        saved = old[key] + [{"id": uid} for uid in starters if uid[0] == letter and uid not in ids]
        rows, unmatched = build(kind, saved)
        # Titles TMDB does not list stay usable without artwork.
        kept = [dict(id=w["id"], title=w["title"], year=w["year"], creator=w["creator"], genres=[])
                for w in unmatched if w.get("title")]
        print(f"{key}: {len(rows)} from TMDB, {len(kept)} kept without a match")
        for w in kept[:40]:
            print("   ", w["title"], w["year"])
        data[key] = rows + kept
    missing = set(starters) - {w["id"] for w in data["movie"] + data["series"]}
    if missing:
        sys.exit(f"Starter titles missing: {missing}")
    rendered = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    OUTPUT.write_text(rendered.replace('{"id":', '\n{"id":') + "\n")


if __name__ == "__main__":
    main()
