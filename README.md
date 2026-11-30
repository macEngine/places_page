# places_page

A personal page of places I have been to — the [running_page](https://github.com/yihong0618/running_page) idea, but for places instead of runs. The whole site is styled after an internal oc_wiki: a five-item top nav, data-table lists, and sidebox filters.

## Site structure

Top nav: **Home · Nodes · Articles · Tags · Places · Running**.

| Route | Page |
|---|---|
| `/` | Home — one data table mixing **articles and places**, newest first; node bar (全部 · 停车 · 美食 · 旅行 · Places), search, tag Filter and Links aside. |
| `/nodes` | Nodes index — each node with its description, article count and external links; Stats aside. |
| `/nodes/<id>` | Node detail — the node header, its resource links, and the articles in that node. |
| `/articles` | Articles — the same table, articles only (shareable `?node`/`?tag`/`?q` state). |
| `/articles/<slug>` | Article detail — rendered Markdown with a 本文 + 相关地点 aside. |
| `/tags` | Tags index — every tag with its count (incl. places), nodes, sample titles and latest date. |
| `/tags/<tag>` | Tag detail — the mixed article + place table filtered to that tag. |
| `/places` | The place wall + map (country → province → city tabs, tag pills, search, image export). |
| `/running` | The running track wall + route map (year + Run/Walk filters, tag pills, search, per-track SVG thumbnails, image export). Ported from running_page. |

Legacy `/tracks` redirects to `/places` and `/summary` to `/`. Search is AND-combined case-insensitive substrings; the tag Filter dropdowns are any-of / none-of hard filters. Light mode is the default; a header toggle switches to dark and the zh/en toggle controls body strings (nav labels stay English).

## Add a place

Paste a map URL (Baidu, Amap, Google, OSM, Mapbox) into `tools/parse-place.py`; it detects the vendor, converts the coordinates to WGS-84 / GCJ-02 / BD-09 and prints a record to append to `src/data/places.json`:

```bash
./tools/parse-place.py --country 中国 --province 北京 --city 北京 \
  --tags 美食 港式 --desc '港式茶餐厅，北京首店' '<map URL>'
```

Why three coordinate sets: Baidu and Amap each use their own offset datum, and the same spot differs by ~0.5–1.3 km between them, so every record keeps its source and all three datums. The page renders on a WGS-84 basemap (Carto via MapLibre, no token needed). A bare `@lon,lat` without a URL needs an explicit `--source`; the script refuses to guess.

## Articles

**Articles** is an oc_wiki-style post list at `/articles`: a node bar, a sortable table (名称 / Node / Tags / 时间) with a search box, and a right sidebar with a tag Filter (Tags / Not Tags multi-selects) and a Links box. Each article belongs to one **node** (`parking` 停车, `food` 美食, `travel` 旅行, defined in `src/content/nodes.json`) and carries free-form **tags** shared with places, so an article's detail page lists the places (`src/data/places.json`) that share at least one tag with it.

Articles are Markdown files with frontmatter. To add one, create `src/content/articles/<slug>.md` (the slug becomes the URL `/articles/<slug>`):

```markdown
---
title: 望京团建：唐宫吃饭，木梓茶楼打牌
node: food
tags: [北京, 团建, 望京, 美食]
date: 2026-11-20 18:30
blurb: 一句话摘要，显示在列表表格里。
---

正文用 Markdown 写，支持标题、列表、表格、链接……
```

- `node` must be one of the ids in `nodes.json`; `date` is `YYYY-MM-DD` or `YYYY-MM-DD HH:MM`; `tags` is a `[list]`.
- Validation is strict: a malformed article throws at load time, so `npm run test` goes red rather than silently dropping the file.

Then commit and push — GitHub Actions rebuilds and redeploys.

## Running

`/running` is the **tracks tab** ported from [running_page](https://github.com/macEngine/running_page): a wall of per-track SVG thumbnails, a MapLibre route map (Carto Voyager style, no token), year and Run/Walk filters, tag pills, whitespace-AND search over name/tags/note, sort, a selected-track detail card, and PNG export. All of its code lives under `src/running/` so it never collides with the Places code.

**Where the data lives.** Two files, committed into the repo:

- `src/data/running/activities.json` — the runs/walks (from Keep).
- `src/data/running/annotations.json` — per-activity titles, tags, notes and links, keyed on `start_date_local`.

Both are imported at build time (`src/running/data.ts`), so there is no runtime fetch.

**Source of truth.** The running_page repo owns this data. Activities come from its data sync, and **annotations are edited there** (`src/static/annotations.json` in running_page). They are copied here by the sync below — do not hand-edit the files under `src/data/running/`.

**How to refresh (manual, no cron):**

- Locally: `tools/sync-running.sh` (downloads from running_page's `master`), or `tools/sync-running.sh --from /path/to/running_page` to copy from a local checkout. It validates the JSON in a temp dir first and never overwrites the committed files on a failed download.
- On GitHub: **Actions → "Sync running data" → Run workflow**. It runs the same script, commits any change as `github-actions[bot]`, and re-dispatches the Pages deploy (a `GITHUB_TOKEN` push does not fire `on: push`). Prints "no new activities" and stops when nothing changed.

There is deliberately **no scheduled sync** — the data moves only when you ask for it.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run ci         # typecheck + tests + build (what GitHub Actions runs)
```

Deployed to GitHub Pages on every push to `main` (Settings → Pages → Source = GitHub Actions).
