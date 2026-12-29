# FloridaEbikeRentals.com

A static directory of e-bike rental shops, bike rental services and guided tour operators
across Florida. Built from an Outscraper Google Maps export, rendered to plain HTML by a
zero-dependency Node build script.

**Primary keyword:** Florida Ebike Rentals
**Domain:** floridaebikerentals.com

## What gets built

Old URLs (`/find/ebike-rentals-in-<town>/`, `/find/ebike-rentals-in-<region>/`,
`/partners/<business>/`, `/reviews/...`) 301 to the `/cities/` scheme via
`_redirects` / `vercel.json` (`npm run redirects`).

| Section | URL pattern | Count |
| --- | --- | --- |
| Homepage | `/` | 1 |
| Find hub | `/find/` | 1 |
| Town map (all towns A-Z) | `/cities/` | 1 |
| Town pages | `/cities/<town>/` | 164 |
| Bike-type town pages | `/cities/<town>/<type>-rentals/` (all noindex until `shop-bike-types.json` has data) | 405 |
| Topic pages | `/find/<topic>/` | 8 |
| Partner hub (paginated) | `/partners/`, `/partners/page/N/` | 15 |
| Shop listings | `/cities/<town>/<business>/` | 560 |
| Blog hub + guides | `/blog/`, `/blog/<slug>/` | 14 |
| Trails hub + guides | `/trails/`, `/trails/<slug>/` | 5 |
| Costs hub + guides | `/costs/`, `/costs/<slug>/` | 5 |
| Tours hub | `/tours/` | 1 |
| Shop hub + products | `/shop/`, `/shop/<slug>/` | 1 + products |
| Author profiles | `/authors/`, `/authors/<slug>/` | 4 |
| Search hub + queries | `/search/`, `/search/<query>/` | 31 |
| Static pages | `/about/` `/contact/` `/disclaimer/` `/privacy/` `/terms/` `/sitemap/` | 6 |

Around 1,400 pages, built in roughly two seconds.

## Requirements

- Node 18 or newer (no npm dependencies — the build uses only the standard library)
- Python 3 with `openpyxl`, for re-importing an Outscraper export
- Playwright + Chromium, only if you regenerate the logo/favicon PNGs

## Commands

```bash
npm run import   # Outscraper .xlsx/.csv -> data/listings.json
npm run build    # data + content -> dist/
npm run verify   # build, then check links, titles, descriptions, canonicals, redirects
npm run redirects  # write the data-derived redirect list into vercel.json
npm run serve    # preview dist/ at http://localhost:8080
npm run icons    # regenerate favicons and the Open Graph image from the SVGs
npm test         # verify + browser smoke tests of search, filters, promos, geolocation
```

## Updating the listings

1. Run a fresh Outscraper Google Maps export (queries such as `bicycle rental service` and
   `electric bicycle store` by Florida ZIP code) and save the `.xlsx` to `data/source/`.
2. `python3 scripts/import_outscraper.py data/source/<file>.xlsx`

   The importer keeps only Florida businesses that are still operating and that genuinely
   rent, sell or service bikes; assigns each one to a region by nearest-anchor distance;
   parses hours and feature lists; scores relevance and quality; and writes
   `data/listings.json` with a stable, collision-free URL slug per business.
3. `npm run verify` and commit both `data/listings.json` and the source export.

Slugs are derived from the business name, so a renamed business gets a new URL. If that
matters for a listing that already ranks, add a redirect in your host config.

## Editing content

- **Town pages (`/cities/<town>/`)** — open on the page title over a full-width
  scene with the search bar directly under it, already set to that town (`src/find-hero.mjs`, shared
  by every `/find` page). "Where" is a destination picker that moves to another town, region or the
  near-me page; the search, service and sort fields filter the list on the page. No stat callouts.

  Titles and headings lead with "<town> Bike Rentals" / "<town> Bike & E-Bike Rentals" because that
  is what Search Console shows people typing — "daytona beach bike rentals", "new smyrna beach bike
  rentals" — far more than "e-bike rentals in <town>". FAQs are generated from the shops' services, so
  a town with scooter or golf-cart shops answers "can I rent a scooter in <town>?" and a town with
  e-bike specialists answers "where can I buy an electric bike in <town>?".

  **Town notes.** Add `content/towns/<slug>.md` to give one town hand-written copy. Front matter can
  override `title`, `h1`, `description` and `lead` (`{count}` becomes the live number of shops); the
  body replaces the generic "Renting a bike in <town>" section, and an `## FAQs` block is added to the
  page's FAQs. Keep shop names out of these files — the page names shops from the data, and a
  hand-written mention goes stale. `content/towns/daytona-beach.md` is the first.

  **Thin towns.** A town needs `MIN_TOWN_LISTINGS` (2, in `src/data.mjs`) shops to get a page. Below
  that it is left out of the index entirely — no page, no sitemap entry, no internal links — and its
  shops stay on the region page and `/partners/`.

- **Redirects** — derived from the data in `src/redirects.mjs`: each thin town's old URL goes to its
  one shop, each old region page to that region's "Best Ebike Rentals" post, and each legacy
  `/blog/5-best-ebike-rental-shops-in-<town>-florida/` URL (from the site that served this domain
  before this build, still holding impressions in Search Console) goes to that town's page or shop.
  Old trail, cost, `/find/`, `/tours/` and `/rules/` URLs that Search Console still shows are mapped
  one by one to their closest live page in `src/legacy-redirects.mjs`. Nothing redirects to the homepage. Vercel reads redirects from the committed
  `vercel.json`, so after a data refresh run `npm run redirects`; `npm run verify` fails if it has
  drifted, if a redirect would shadow a live page, or if one would chain into another. The build also
  writes `dist/_redirects` for Netlify / Cloudflare Pages.

- **What Google may index** — kept deliberately small, because AdSense rejected the site for "low
  value content" and the cause was measurable: 98% of 1,566 pages were templated from Google Maps or
  Viator data, against about 24 pages of original writing.
  - **Partner pages** are indexable only when the listing can stand alone: at least
    `INDEX_LISTING_MIN_REVIEWS` (10) reviews, published hours and a website (`isIndexableListing` in
    `src/data.mjs`), or when Search Console already shows the page (`data/gsc-shop-demand.json`, shop
    pages with clicks or impressions in the Sep 2 - Oct 27, 2026 export). The rest are
    `noindex, follow` and stay listed in full on their town page.
  - **Tour detail pages** are `noindex`: their description, photos and rating are Viator's, which is
    the "thin affiliate" pattern in Google's spam policies. The `/tours/` hub is indexable and no
    longer reprints Viator's descriptions.
  - **Saved searches** (`/search/<query>/`) are `noindex`, per Google's guidance on search-result pages.
  - **`/reviews/` was merged into `/partners/`**: those pages held no reviews, only a star breakdown,
    which now sits on the partner page. Pattern redirects in `src/redirects.mjs` move every old URL.
  - A page's own robots meta decides whether it goes in the sitemap (`write()` in `build.mjs`), so a
    noindex page can never be submitted by accident.
  - **No third-party ratings in structured data.** Google's review-snippet guidelines forbid marking up
    ratings aggregated from another site, so listings and tours carry none; `npm run verify` fails if
    `aggregateRating`, or `Product` outside `/shop/`, appears anywhere.
  - **Canonical host is `www`**, matching Vercel, which 308-redirects the bare domain. `site.url` in
    `data/site.json` must stay in step; verify fails on any canonical that does not start with it.
  - **Authorship is the editorial team** (`content/authors/editorial-team.md`). Do not add named
    author profiles unless they are real people writing from real experience.

- **Excluded listings** — `data/excluded-listings.json` drops businesses the Outscraper import lets
  through that are not bike rentals (Google often lists "Bicycle rental service" among a restaurant's
  or venue's categories). Each entry carries its reason.

- **Featured images** — drawn scenes in `assets/img/scenes/`, made by `node scripts/make-scenes.mjs`
  (Atlantic beach and pier, Gulf sunset, Keys bridge, inland oak trail, dune boardwalk). They replace
  a photo library of 499–800px images that looked soft stretched across a 1,180px banner. Vector art
  is sharp at any width; the script also writes a 1200×630 JPEG of each for Open Graph cards, since
  social networks do not render SVG, and the layout swaps it in automatically. Town and region pages
  use the scene for their part of the state (`sceneForRegion` in `src/images.mjs`). Every scene is
  captioned as an illustration. To use photographs instead, point a scene's `src` at a
  1,600px-or-wider image.

- **"Near me" page** — `/find/ebike-rentals-near-me/`, generated by `src/pages/near-me.mjs`. Built
  from Search Console rather than guesswork: "near me" was the largest non-brand query cluster (597
  impressions across 127 variants in 90 days, average position 12.3, four clicks) and no page
  targeted it, so Google was answering with whichever city listicle it could find.

  The page reuses the geolocation sort already on `/partners/`. Its listing set is spread **by town**
  rather than by score or by region: the best shop in each of the 42 busiest towns first, then the
  highest scoring shops left, to 60. Region-level spread is too coarse — one region covers both 30A
  and Pensacola — and a top-60-by-score list would cluster in Miami and Orlando, so a visitor in the
  Panhandle would be shown a shop fifty miles away when one sits half a mile off. Adjust with the
  `towns` and `total` arguments to `spreadForNearMe`.

  Without location the page is a complete, indexable ranking of 60 shops across 54 towns — the
  geolocation is an enhancement on top, not the page's reason to exist.
- **Blog posts** — Markdown files in `content/blog/`. Front matter sets `title`, `metaTitle`,
  `description`, `date`, `updated`, `author`, `category`, `tags` and `readingTime`. New files are
  picked up automatically and added to the hub, sitemap and search index.
- **Trail and cost guides** — Markdown in `content/trails/` and `content/costs/`. Same front
  matter, plus optional `towns` (an array of town slugs, which generates a "rent nearby" listicle
  and map at the foot of the guide) and display facts such as `distance`, `elevation`, `surface`,
  `difficulty`, `typical` and `range`. Add `rwgps: <route id>` to embed that Ride with GPS route's
  map and elevation profile — the embed is lazy-loaded and the host is added to that page's CSP
  `frame-src` only, so pages without a route stay locked down. Where the embedded route does not
  match the trail's own length (an out-and-back, say), `routeNote` replaces the caption's stats with
  a description of what the route actually shows. `npm run verify` fails if any trail guide is
  missing a route map. Add a hub by adding an entry to `CONTENT_HUBS` in `src/data.mjs` and a
  matching content directory.
- **Authors** — Markdown in `content/authors/`, with `name`, `role`, `expertise`, `short` and a
  bio in the body. Add `type: organization` for a team byline (schema becomes `Organization`). Only
  real people, with their own real experience. Reference one from a post with `author: <filename-slug>` and the byline, author
  card, profile page and `Person` schema are generated automatically.
- **FAQs** — add an `## FAQs` (or `## Frequently asked questions`) section to any guide with `###`
  question headings. The build lifts it out of the prose, renders it as an accordion and emits
  `FAQPage` schema.
- **Shortcodes** — drop these on a line of their own in any guide:
  `{{LISTICLE|city:Destin|count:12|radius:20}}` renders a live, ranked listicle of directory
  listings near a town with a toggleable map; `{{MAP|city:Destin|radius:20}}` renders just the map
  (both render nothing while `map.enabled` is `false`, see **Maps** below);
  `{{PHOTO|id:beach|alt:...}}` inserts a library photo; `{{CTA|title:...|label:Rent Now|href:/partners/}}`
  inserts an inline call to action. Because they resolve at build time, a listicle in a post is
  never out of date with the directory.
- **Static pages** — Markdown in `content/pages/`. `{{CONTACT_FORM}}` in `contact.md` is
  replaced with the rendered form.
- **Photos** — `src/images.mjs` is the photo library. Add a file to `assets/img/`, add an entry
  with its real dimensions, alt text and caption, and it enters the rotation. Every page gets a
  deterministic featured image plus at least one more, seeded from its slug so a rebuild never
  reshuffles the site. Photos shown beside a specific business are captioned as stock so a reader
  never mistakes one for that shop's own premises.
- **Shop products** — `data/products.json`. Add objects to the `products` array and each one gets
  a card on `/shop/` and a page at `/shop/<slug>/` with `Product` and `Offer` schema. Fields:

  | Field | Notes |
  | --- | --- |
  | `name` | Required. Everything else is optional. |
  | `slug` | Defaults to a slug of the name; collisions are numbered. |
  | `brand`, `sku` | Shown on the page and in schema. |
  | `category` | Matched against a `categories` slug to group it on the hub. |
  | `price` | A number. Rendered with the file's `currency` and emitted as an `Offer`. |
  | `availability` | `InStock`, `OutOfStock`, `PreOrder`. Defaults to `InStock`. |
  | `url` | The buy link. Rendered `rel="nofollow sponsored"` and must be http(s) or it is dropped. |
  | `image` | Product image URL, plus optional `imageWidth` / `imageHeight`. |
  | `summary`, `description` | Card text and the body paragraph. |
  | `specs` | An object of label/value pairs rendered as a spec table. |
  | `cta` | Button label. Defaults to "View product". |

  While `products` is empty the hub explains what is coming, stays out of the sitemap and sets
  `noindex` so an empty page is never submitted to Google. It becomes indexable automatically as
  soon as the first product is added. `affiliateDisclosure` in the same file is printed on every
  shop page.
- **Listing minimaps and Stay22.** Each shop page (`/cities/<town>/<shop>/`) embeds a small
  lazy-loaded Google Maps iframe pinned on that listing's own coordinates, or its street address
  when coordinates are missing, plus a Get directions link. After the listing content, a
  "Where to Stay Near [shop]" section loads a Stay22 map (`aid=mindfulmarketingagen`,
  `campaign=listing_page`) and an Allez booking link. Both iframes sit in reserved-height frames
  so they do not shift the layout. Listings with neither coordinates nor an address skip both
  blocks. These embeds do not turn the site-wide Leaflet maps back on.

- **Maps — currently switched off.** `data/site.json` → `map.enabled` is `false`, which removes
  every map site-wide: no map markup, no pin payload, no toggle buttons, no tile host in the CSP
  and no `data-tile-*` attributes on `<body>`. Headings that only existed to introduce a map
  (the homepage "The map" block) check the same flag, so nothing is left stranded. Setting it
  back to `true` restores all of it with no other change — the library and the renderers below
  are all still in place. Listing-page minimaps above are separate and stay on either way.

  The rest of this entry describes what returns when it is switched back on.

- **Maps** — rendered with [Leaflet](https://leafletjs.com/) 1.9.4 and
  [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster) 1.5.3, both **vendored
  into `assets/vendor/leaflet/`** rather than pulled from a CDN. That keeps `script-src 'self'`
  intact, so the site still loads no third-party JavaScript, and the maps keep working if a CDN
  goes down. Both are BSD-2-Clause / MIT; their licence files ship alongside them.

  Pins are `L.divIcon`s styled by our own CSS (`.map__marker`), so a ranked listicle map shows
  1, 2, 3 in blue teardrops. Above 20 points the markers cluster; cluster bubbles are **gold**
  precisely so that a group of seven never reads as rank seven.

  To upgrade either library: `npm pack leaflet@<version>`, untar, and copy `dist/` over
  `assets/vendor/leaflet/`. There is no `package.json` dependency to bump — the site has no npm
  runtime dependencies at all.
- **Map tiles** — `data/site.json` → `map`. Holds the tile URL template, the attribution line and
  its link. The configured origin is added to each page's CSP `img-src` automatically, and the
  front end reads the template from `<body data-tile-url>`, so switching provider is one field.

  **Do not point this at `tile.openstreetmap.org`.** Those are volunteer-run, donation-funded
  servers whose [usage policy](https://operations.osmfoundation.org/policies/tiles/) forbids heavy
  use and requires an identifying referrer; they return 403 "Access blocked" for sites like this
  one. `npm run verify` fails the build if that host appears anywhere in the output.

  The default is Carto's keyless basemaps, which permit use with attribution. For higher volume,
  paste a keyed provider's template in instead (MapTiler, Stadia, Thunderforest), key included, and
  update `attribution` to whatever that provider's terms require.

  Maps build only when scrolled into view, and Leaflet itself is fetched at that moment rather
  than on page load, so a visitor who never reaches a map pays neither the 240 KB of library nor a
  single tile request. On touch devices a map starts inert behind a "Tap to move the map" veil, so
  a one-finger swipe scrolls the page instead of being swallowed by the map.
- **Promo banner** — `data/site.json` → `promoBanner`. `items` holds one entry per offer
  (`text`, optional `cta` button label, `href`), so adding a promotion is one object in an array.
  Set `enabled` to `false` to pull the strip from every page.

  With more than one entry the offers take turns every `rotateSeconds` (default 7), and the change
  is a slide: the next offer travels in from the right edge of the strip while the one before it
  leaves to the left. The deck is full width and clips, so each offer crosses the whole banner.
  Offers wait off-stage on the right until their turn; once one has left, it is sent back to the
  starting side with transitions switched off, so it never animates back through the middle.

  All offers ship in the HTML with the first marked `is-current`, so the rotation is progressive
  enhancement: with JavaScript off the first offer simply stays put. Under
  `prefers-reduced-motion` the offers still take turns but cross-fade instead of travelling.
  Rotation holds while the pointer is over the offers, while focus is anywhere in the strip, and
  while the tab is in the background. Hover is watched on the offers rather than the whole strip,
  which spans the window — otherwise a cursor resting on the top edge would freeze it for the
  whole visit.

  Every link is rendered `rel="sponsored nofollow noopener" target="_blank"` and any `href` that is
  not http(s) is dropped at build. `dismissible` adds a close button that hides the whole strip; a
  dismissal is remembered for that browser session only, so the offers return on the visitor's next
  visit. The banner sits above the sticky header and scrolls away with the page.
- **Tours** — `data/tours.json` holds the bookable Viator experiences listed at `/tours/`, each of
  which also gets its own page at `/tours/<slug>/`. Slugs are derived from the name and
  de-duplicated at load, so they are not stored. Only `name` and `url` are required; `category`,
  `location`, `region`, `citySlug`, `price`, `rating`, `reviews`, `duration`, `summary`,
  `features[]` and `image` all render when present and are simply omitted when absent.
  `priceChecked` is shown to readers, since Viator prices move. Mark an entry `"pinned": true` to
  keep it through a re-import.

  **Photos** come from the Viator listing itself. Viator serves each photo at several sizes, so the
  importer takes the variant nearest the width the page actually renders (800px) and stores its real
  `imageWidth` / `imageHeight`, which is what stops the layout jumping as photos load. The cover goes
  in `image`; up to four more go in `gallery[]` and appear as thumbnails on the tour's own page.
  Photos are hotlinked from Viator's CDN rather than copied into the repository.

  The search endpoint only returns one photo per product, so after the cap is applied the importer
  fetches each kept tour's own record for the full set — one extra call per listed tour, not per
  product matched.

  Those lookups are slow — a first pass over 250 of them takes around 25 minutes — so a tour whose
  photo set is already in `data/tours.json` is carried over rather than fetched again. The first run
  pays the cost once; every refresh afterwards only looks up genuinely new listings, which is
  usually a handful.

  The pass is still best-effort and bounded, because every tour already has its cover from the
  sweep and a gallery must never hold up an import that is otherwise done: three lookups run at a
  time, none retry (retrying into a rate limit is what makes such a pass slow, not what fixes it),
  a 429 stops it, and a fifteen-minute budget ends it whatever is left. Anything not reached keeps
  its cover and is tried again next run. The log says how many were carried over, how many were
  looked up and why it stopped early. `--no-details` skips the pass entirely.

  Their origins are **not** hard-coded into the CSP. A page declares the remote images it renders via
  `imageUrls`, and only those origins are added to that page's `img-src` — so a tour page allows the
  one CDN its photos come from, the hub allows the handful across its list, and every other page on
  the site allows none. If Viator changes CDN hostname, nothing needs editing.

  A listing with no photo of its own falls back to a library photo captioned as a stock shot, so it
  is never read as the operator's own.

  `category` is one of `ebike`, `jetski`, `boat`, `watersports`, `airboat`, `other` — defined in
  `TOUR_CATEGORIES` in `src/data.mjs`, which also sets the order they appear in. Anything
  unrecognised falls back to `other`. A category only shows up in the filter and the shortcut row
  once something is actually in it.

  ### Refreshing the tours

  The importer sweeps every Florida destination Viator knows about, categorises each product from
  its title and description, and keeps the best of each activity up to the cap. E-bikes fill the
  cap first — they are what the site is for — and the other activities then take turns, so one big
  category cannot crowd the rest off the page.

  **From GitHub (the normal way).** Actions → **Refresh tours** → *Run workflow*. It reads the
  `VIATOR_API_KEY` repository secret, imports, runs `npm run verify`, and commits `data/tours.json`
  only if the build passes and the file actually changed. Inputs let you set the cap and the pages
  per destination, or tick *dry run* to see what would be imported without committing. It also runs
  itself every Monday so prices and ratings do not go stale. Every run posts a per-category tally to
  the job summary.

  The workflow has to exist on the default branch before it appears in the Actions tab — merge the
  branch first, then run it.

  **Locally.** The key is read from the environment and is never written to disk or into
  `data/tours.json`:

  ```bash
  VIATOR_API_KEY=your-key node scripts/import_viator.mjs --dry-run
  VIATOR_API_KEY=your-key node scripts/import_viator.mjs --limit 250
  npm run verify
  ```

  | Flag | Default | Notes |
  | --- | --- | --- |
  | `--limit N` | 250 | Cap on tours kept. |
  | `--min N` | 25 | Refuses to write a list shorter than this over the existing one. |
  | `--pages N` | 3 | Result pages per destination, 50 products each. |
  | `--category K` | all | Restrict to one category; repeatable. |
  | `--no-details` | off | Skip the per-tour photo-set lookup (faster, one photo each). |
  | `--dry-run` | off | Import and report, write nothing. |
  | `--sandbox` | off | Use `api.sandbox.viator.com`. |

  The categoriser and the balancer are unit-tested in `npm test`, so a change to the patterns that
  starts letting helicopter tours through fails the suite.

- **Viator booking CTA** — `data/site.json` → `viator`. Holds the affiliate URL, the button label
  and the disclosure. `enabled: false` removes every booking CTA on the site. The link renders
  `rel="sponsored nofollow noopener" target="_blank"` and a non-http(s) URL is dropped at render.
  Drop `bookingCta(site, {...})` from `src/components.mjs` into any template to add another
  placement — `variant: "band"` for a full-width block, `variant: "inline"` for a compact one.
- **Site settings** — `data/site.json` holds the domain, contact email, AdSense publisher ID
  and the optional `contactFormEndpoint`. Set that endpoint to a form handler URL and the
  contact form posts to it; leave it empty and the form falls back to opening the visitor's
  email client.
- **Topic and search pages** — the `TOPICS` and `SEARCH_QUERIES` arrays in `src/data.mjs`.

## SEO structure

- One `<h1>` per page, a unique `<title>` under 62 characters and a unique meta description
  under 160 — all enforced by `npm run verify`, which also checks every internal link and that
  every page carries a featured image plus at least one more.
- Canonical URL, Open Graph and Twitter card metadata on every page.
- JSON-LD on every page: `Organization` and `WebSite` (with `SearchAction`) on the homepage,
  `BreadcrumbList` everywhere, `BicycleStore` with `AggregateRating` and `openingHours` on
  partner pages, `ItemList` on every listicle, `FAQPage` on hubs and listings, `BlogPosting`
  on guides.
- Internal linking runs Home → hub → detail and back: every partner page links up to its town,
  region and reviews page and across to its six nearest neighbours; every town page links to
  its region, its nearest towns and relevant guides.
- `sitemap.xml` is a sitemap index over eight section sitemaps; `/sitemap/` is the human version.
- Author profiles carry `ProfilePage` and `Person` schema, and every guide names a real author.
- `robots.txt` allows everything except query-string URLs, which carry no unique content.

## Deployment

The output in `dist/` is plain static files — any static host works.

- **Netlify / Cloudflare Pages** — `netlify.toml` sets the build command and publish
  directory. Security and cache headers come from the generated `dist/_headers`.
- **Vercel** — `vercel.json` at the repo root sets the build, output directory and headers.
- **Apache / LiteSpeed / cPanel** — upload `dist/` and the generated `dist/.htaccess`, which
  forces HTTPS and the canonical host, sets the security headers and wires up `404.html`.

Point the domain at the host, make sure HTTPS is on, and submit
`https://floridaebikerentals.com/sitemap.xml` in Google Search Console.

## Location awareness

Two places use the browser geolocation API, which always asks permission first:

- the homepage carousel, which opens on the rentals nearest the visitor;
- `/partners/`, which re-sorts the whole listicle by distance and adds a "x mi away" badge to each
  shop.

Both consult the Permissions API first, so an already-granted permission resolves with no prompt
and a denied one skips straight to the statewide ranking. Coordinates are used inside the visitor's
browser only and are never transmitted or stored. A visitor who declines is not asked again for the
rest of the session, and every page works normally without location.

## Security

See [SECURITY.md](SECURITY.md). Short version: no server-side code, no database, no user
accounts, every scraped string HTML-escaped at render time, and a per-page Content-Security-
Policy that hashes each inline script.

## Google AdSense

`data/site.json` carries the publisher ID, the `ads.txt` line and `adsense.slots`.

**Ad units only render once a real slot ID is set.** Create a display ad unit in the AdSense
dashboard, copy its `data-ad-slot` number, and paste it into `adsense.slots.default`:

```json
"slots": { "default": "1234567890" }
```

Until then no `<ins>` markup is emitted at all. A manual AdSense unit with no slot ID can never
fill, and an empty one leaves a tall blank gap mid-page, so the build renders nothing rather than
an empty box. `npm run verify` fails if a unit is ever emitted without a slot ID.

Add more keys to `slots` and pass the key to `adSlot(site, "key")` to run separate units per
placement, which is how you find out in AdSense reporting which position earns. Units that fail to
fill at request time are collapsed by CSS via `data-ad-status="unfilled"`, so they never leave a
gap either. Set `adsense.enabled` to `false` to strip ads and the associated CSP entries from the
whole site.
