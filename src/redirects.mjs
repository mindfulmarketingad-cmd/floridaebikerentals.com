/**
 * Permanent redirects the site needs, derived from the data rather than kept
 * by hand, so a data refresh that moves a shop or drops a town produces its
 * redirects automatically. Every rule points at a page that exists, in one hop.
 *
 *  1. Towns. Town pages moved from /find/ebike-rentals-in-<town>/ to
 *     /cities/<town>/. A town with fewer than MIN_TOWN_LISTINGS shops has no
 *     page: its old /find/ URL and /cities/<town>/ both go to its one shop.
 *  2. Shops. /partners/<shop>/ goes to /cities/<town>/<shop>/. /reviews/<shop>/
 *     is that shop's review page, so live shops are not redirected. A duplicate
 *     merged into another listing ("merged_from") sends its old shop and
 *     /partners/ URLs to the surviving listing, and its old /reviews/ URL to
 *     the surviving shop's review page.
 *  3. Regions. Old region pages go to that region's "Best Ebike Rentals"
 *     post, which ranks the region's shops (the /cities/ hub if it has none).
 *  4. Categories. The old topic pages moved to /find/<category>/.
 *  5. Legacy listicles: /blog/5-best-ebike-rental-shops-in-<town>-florida/,
 *     from before this build, go to the town page or the town's one shop.
 *  6. Closed or removed shops (reason "Closed..." or "Removed..." in
 *     data/excluded-listings.json): the shop page and its /partners/ and
 *     /reviews/ URLs go to the town page.
 *  7. Old URLs with Search Console history (src/legacy-redirects.mjs): old
 *     trail, cost, /find, /tours and /rules pages, each to its closest page.
 *
 * The same list is written to vercel.json (the live host) by
 * `npm run redirects`, and to dist/_redirects for Netlify and Cloudflare Pages.
 * `npm run verify` fails if vercel.json has drifted from it.
 */
import { CATEGORIES, closedListings, citySlug } from "./data.mjs";
import { slugify } from "./util.mjs";
import { POST_REGIONS } from "./region-posts.mjs";
import { GSC_LEGACY_REDIRECTS } from "./legacy-redirects.mjs";

export function computeRedirects(index, listings) {
  const allTowns = [...index.cities, ...index.thinCities];
  const out = [];

  for (const town of index.cities) {
    out.push({ source: `/find/ebike-rentals-in-${town.slug}/`, destination: town.url });
  }
  for (const town of index.thinCities) {
    out.push({ source: `/find/ebike-rentals-in-${town.slug}/`, destination: town.listings[0].url });
    out.push({ source: `/cities/${town.slug}/`, destination: town.listings[0].url });
  }
  for (const town of allTowns) {
    out.push({
      source: `/blog/5-best-ebike-rental-shops-in-${town.slug}-florida/`,
      destination: index.citiesBySlug.has(town.slug) ? town.url : town.listings[0].url,
    });
  }

  for (const listing of listings) {
    out.push({ source: `/partners/${listing.slug}/`, destination: listing.url });
    // Duplicate listings merged into this one (data/listings.json "merged_from");
    // the dropped slug is also in data/excluded-listings.json so a re-import
    // cannot bring it back. Old shop and /partners/ URLs go to the surviving
    // listing. The old review URL goes to the surviving review page.
    for (const old of listing.merged_from || []) {
      out.push({ source: listing.url.replace(`/${listing.slug}/`, `/${old}/`), destination: listing.url });
      out.push({ source: `/partners/${old}/`, destination: listing.url });
      out.push({ source: `/reviews/${old}/`, destination: `/reviews/${listing.slug}/` });
    }
  }

  for (const shop of closedListings()) {
    const town = index.citiesBySlug.get(citySlug(shop.city));
    const destination = town ? town.url : "/cities/";
    out.push({ source: shop.url, destination });
    out.push({ source: `/partners/${shop.slug}/`, destination });
    out.push({ source: `/reviews/${shop.slug}/`, destination });
  }

  for (const region of index.regions) {
    out.push({ source: `/find/ebike-rentals-in-${region.slug}/`, destination: regionPostUrl(region.slug, listings) });
  }

  const live = new Set(index.categories.map((c) => c.slug));
  for (const cat of CATEGORIES) {
    if (cat.legacy) out.push({ source: cat.legacy, destination: live.has(cat.slug) ? `/find/${cat.slug}/` : "/find/" });
  }

  // Thin /find/<category>/<town>/ pages and near-duplicate rentals/shops pairs.
  for (const rule of index.categoryRedirects || []) out.push(rule);

  out.push(...RETIRED_PAGES, ...GSC_LEGACY_REDIRECTS);
  out.sort((a, b) => a.source.localeCompare(b.source));
  return [...out, ...MERGED_SECTIONS];
}

/**
 * The region's "Best Ebike Rentals" post (src/region-posts.mjs builds the same
 * slug). A post is only built with 3+ ranked shops, so check the same rule.
 */
function regionPostUrl(regionSlug, listings) {
  const group = POST_REGIONS.find((g) => g.regions.includes(regionSlug));
  if (!group) return "/cities/";
  const ranked = listings.filter(
    (l) => group.regions.includes(l.regionSlug) && l.is_rental && (l.reviews || 0) >= 10 && (l.hours || []).some((h) => !h.closed),
  );
  if (ranked.length < 3) return "/cities/";
  const withState = /Florida/.test(group.name) ? group.name : `${group.name} Florida`;
  return `/blog/best-ebike-rentals-in-${slugify(withState)}/`;
}

/** Pages that were removed, each pointing at the page that replaced it. */
export const RETIRED_PAGES = [
  { source: "/authors/dev-okafor/", destination: "/authors/editorial-team/" },
  { source: "/authors/marisa-donnelly/", destination: "/authors/editorial-team/" },
  { source: "/authors/priya-raman/", destination: "/authors/editorial-team/" },
  // North Port's only listing (Louie's Bicycles) was removed at the owner's
  // request; the town has no page, so its old thin-town URLs go to /cities/.
  { source: "/cities/north-port/", destination: "/cities/" },
  { source: "/find/ebike-rentals-in-north-port/", destination: "/cities/" },
  { source: "/blog/5-best-ebike-rental-shops-in-north-port-florida/", destination: "/cities/" },
];

/**
 * /reviews/ is a live section again (a hub table plus one page per shop).
 * The old paginated hub URLs have no pages of their own; send them to the hub.
 * Kept last so the pattern cannot shadow a more specific rule. There is no
 * /reviews/:slug/ catch-all: that would hide the live review pages, because
 * the host applies redirects before it looks for a file.
 */
export const MERGED_SECTIONS = [
  { source: "/reviews/page/:n/", destination: "/reviews/" },
];

/** Exact (non-pattern) rules as a map, for rewriting internal links at build time. */
export function redirectMap(list) {
  return new Map(list.filter((r) => !isPattern(r)).map((r) => [r.source, r.destination]));
}

/** A rule with a path parameter, which is checked by shape rather than against dist/. */
export const isPattern = (r) => r.source.includes(":");

/** Netlify / Cloudflare Pages format. `!` forces it even if a file exists there. */
export function netlifyRedirects(list) {
  return `${list.map((r) => `${r.source}  ${r.destination}  301!`).join("\n")}\n`;
}

/** vercel.json format. */
export function vercelRedirects(list) {
  return list.map((r) => ({ source: r.source, destination: r.destination, permanent: true }));
}
