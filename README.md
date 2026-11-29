# places_page

A personal page of places I have been to — the [running_page](https://github.com/yihong0618/running_page) idea, but for places instead of runs.

- **Home** — stat cards plus a *Place Log* table (newest first, 16 per page) mirroring running_page's Run Log; click a row to open it on the Wall.
- **Wall** — the Track Wall layout: detail card (defaults to the most recently added place), map, geo tabs, search, tag pills and a wall of circles carrying place names.
- Each place has **tags** (many), an optional **link**, a short **description** and an **added** date.
- **Tabs** drill down by geography: country → province → city (empty levels are skipped; municipalities like 北京 collapse to one row).
- **Search** works like running_page's tag search: space-separated terms are AND-ed, matched case-insensitively as substrings against name / tags / description. Tag pills are hard filters and are computed from the geographic scope, not from the search result, so they stay clickable.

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

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run ci         # typecheck + tests + build (what GitHub Actions runs)
```

Deployed to GitHub Pages on every push to `main` (Settings → Pages → Source = GitHub Actions).
