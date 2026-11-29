# places_page

A personal page of places I have been to — the [running_page](https://github.com/yihong0618/running_page) idea, but for places instead of runs. The whole site is styled after an internal oc_wiki: a five-item top nav, data-table lists, and sidebox filters.

## Site structure

Top nav: **Home · Nodes · Articles · Tags · Places**.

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

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run ci         # typecheck + tests + build (what GitHub Actions runs)
```

Deployed to GitHub Pages on every push to `main` (Settings → Pages → Source = GitHub Actions).
