# Orbit Clock by Zorqa

Every active satellite in orbit on a live 3D globe, and a running count of how many will still be flying
when today's public key encryption is due to be retired (2030, 2035, 2040).

Live at https://orbit.zorqa.space

## Pages

| Page | What it shows |
|---|---|
| `/` | Full screen live tracker. Every active satellite at its SGP4 position, coloured by expected end of life against the chosen year. Search, filters, hover for names, click for live altitude, speed and position with the orbit drawn in. A year bar along the bottom shows how the fleet drains towards each deadline |
| `/clock/` | Countdowns to each deadline, the year by year curve, breakdowns by orbit, purpose, country and launch year |
| `/timeline/` | Standards, policy, missions and research on one timeline, from `content/timeline.yaml` |
| `/launches/` | Upcoming and recent launches, tagged with how long the payload is likely to stay in orbit |
| `/ground/` | SatNOGS ground stations online now and recent observations |
| `/method/` | Exactly how the estimates are made, and every source |
| `/press/` | Key numbers, citation, embed code |
| `/embed/counter/` | Small live counter for iframes |

## How it works

A fully static Next.js site. A scheduled GitHub Actions workflow fetches open data every hour, builds
compact JSON into `public/data/`, rebuilds the site and deploys it to GitHub Pages. There is no server and
no database. Raw downloads and one counter snapshot per day live in the Actions cache, in `data/cache/` and
`public/data/history/`.

```
scripts/fetch-*.ts      download sources into data/cache (respecting each source's limits)
scripts/build-*.ts      join, classify, estimate and count into public/data/*.json
lib/                    pure logic shared by scripts and the site (lifetime, classify, counter)
config/                 life classes, constellation patterns, deadline years, country names
content/timeline.yaml   the timeline, edited by hand, validated on build
components/             globe (three.js + satellite.js 6 in a Web Worker), year bar, charts, filters
app/                    pages
```

## Hosting

orbit.zorqa.space is served by Netlify. `netlify.toml` makes Netlify run `npm run data` before `npm run build`,
because every page reads the generated files in `public/data/` at build time. `npm run build` now stops with a
clear message if that data is missing, so a site full of zeros is never published.

The hourly workflow commits one counter snapshot a day to `public/data/history/`. That push makes Netlify rebuild,
so the live site gets fresh data every day with no extra setup. For hourly fresh data on Netlify, add two repository secrets, `NETLIFY_AUTH_TOKEN` (a Netlify personal access
token) and `NETLIFY_SITE_ID` (Site configuration, Site ID). The scheduled workflow then deploys each hourly build
straight to Netlify. Without them it still deploys to GitHub Pages as before.

## Run it locally

```
npm install
npm run data        # fetch and build all data (first run downloads about 30 MB)
npm run dev         # http://localhost:3000
npm test
npm run build       # static site in out/
```

CelesTrak allows one download of a group every 2 hours. `scripts/fetch-gp.ts` remembers the last fetch
and skips until the window opens. Pass `--force` to try anyway.

## Design

Navy dial, brass chrome, chalk type. Brass marks instrument parts and controls, never data. The three data colours
(orange still flying, teal retiring in the five years before, blue retiring earlier) were checked for colour blind
separation and contrast on the navy background, and satellites still flying are also drawn larger so colour is never
the only cue. Type is Jost for headlines, numbers and controls, Source Serif 4 for reading text.

## Changing the estimates

All assumptions are in `config/lifetimes.json` (class lives, ranges, decay caps) and
`config/classify.json` (constellation name patterns, mission categories). Edit, run `npm run data:build`,
and the Method page updates itself from the same files.

When an operator has announced when a mission ends, add it to `config/planned-ends.json` with a source.
That date replaces the model for that satellite and is listed on the Method page. The ISS is the first entry.

To add a timeline entry, edit `content/timeline.yaml`. Confirmed entries need an https source.

## Sharing

- Links open onto a satellite and a year, for example `/?sat=25544&year=2035`. The address bar follows
  what is on screen, and the satellite panel has a Copy link button.
- `/og.png` is the preview card for X, LinkedIn and messaging apps, drawn at build time from the latest counts.
- The Share on X and Download image buttons on the home page use the year on screen.

## Data and credit

| Source | What we take | Licence or terms | How often |
|---|---|---|---|
| [CelesTrak GP](https://celestrak.org/NORAD/documentation/gp-data-formats.php) | Orbital elements for active objects, OMM JSON (`GROUP=active`) | Free public data, credit CelesTrak | At most once every 2 hours, which is CelesTrak's limit per group |
| [CelesTrak SATCAT](https://celestrak.org/satcat/) | Status, owner, launch date, orbit for every object | Free public data, credit CelesTrak | Daily |
| [GCAT](https://planet4589.org/space/gcat/) by Jonathan McDowell | Mass, manoeuvre flag, operator, mission category | CC BY 4.0 | Weekly |
| [UCS Satellite Database](https://www.ucsusa.org/resources/satellite-database) | Expected lifetime where published | Free with credit | By hand, `npx tsx scripts/import-ucs.ts <file>` |
| [Launch Library 2](https://thespacedevs.com/llapi) | Upcoming and recent launches | Free tier, 15 requests an hour, credit The Space Devs | Hourly (2 requests) |
| [SatNOGS Network](https://network.satnogs.org) | Online stations, recent good observations | CC BY-SA 4.0 | Hourly |
| NASA Blue Marble | Earth texture | Public domain, credit NASA | Static |

Fetch scripts keep the previous copy when a source fails or returns something unexpected, so a bad
response never wipes the site. Each script sends a User-Agent that names the project.

Launch images from Launch Library 2 are not used because their licences vary.

Code is MIT. Data keeps its own licence.

Built by [Zorqa](https://zorqa.space). Questions or corrections to hi@zorqa.space.
