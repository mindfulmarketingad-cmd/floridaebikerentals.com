/**
 * The site's image library.
 *
 * Featured images are CC0 stock photos, at least 1,600px wide where a banner
 * needs it, standing in for the illustrations drawn by scripts/make-scenes.mjs
 * (which remain the fallback for any scene without a photo).
 *
 * Nothing here is a photograph of a listed business or of a specific town.
 * Illustrations are captioned as illustrations, and photos beside a specific
 * shop are captioned as stock.
 */
import { readFileSync, existsSync } from "node:fs";
import { esc, attr } from "./util.mjs";

/**
 * Openverse stock photos picked for specific places and categories, keyed by
 * slot (a region slug, "town-<slug>", or a category slug). Written by
 * scripts/stock-fetch.mjs; each carries its creator and licence.
 */
const STOCK_FILE = new URL("../data/stock-photos.json", import.meta.url);
const STOCK = existsSync(STOCK_FILE) ? JSON.parse(readFileSync(STOCK_FILE, "utf8")) : {};

export function stockFor(slot) {
  return STOCK[slot] || null;
}

/**
 * Our own photographs, taken for this site. Captioned as ours; nothing about
 * where or what is claimed beyond what the picture shows.
 */
export const OWN_PHOTOS = [
  {
    id: "beach-cruiser-ride",
    src: "/assets/img/original/beach-cruiser-ride.webp",
    width: 650,
    height: 464,
    alt: "Rider on a teal beach cruiser with a front basket, on a brick bike path lined with hedges",
    caption: "Photo: Florida Ebike Rentals.",
  },
];

/**
 * E-bike photos supplied by the site owner for the bike type guides and other
 * pages, keyed by id. Alt text says only what each photo shows; several are
 * not taken in Florida, so none claims to be.
 */
export const SITE_PHOTOS = {
  "fat-tire-ebike-couple": {
    src: "/assets/img/original/fat-tire-ebike-couple.jpg", width: 700, height: 443,
    alt: "Two riders sharing a fat-tire electric bike on a mountain road",
  },
  "trail-ebikes-pair": {
    src: "/assets/img/original/trail-ebikes-pair.jpg", width: 1024, height: 576,
    alt: "Two riders in helmets on mountain-style electric bikes on a paved trail through the trees",
  },
  "cruiser-ebikes-baskets": {
    src: "/assets/img/original/cruiser-ebikes-baskets.jpg", width: 900, height: 942,
    alt: "Two smiling riders on cruiser electric bikes with front baskets on a waterside path lined with palms",
  },
  "step-through-comfort-ebike": {
    src: "/assets/img/original/step-through-comfort-ebike.jpg", width: 640, height: 640,
    alt: "A rider on a low-frame comfort electric bike on a riverside bike path",
  },
};

/** A supplied photo as a figure, never shown wider than the file itself. */
export function sitePhoto(id, { className = "", eager = false, alt } = {}) {
  const p = SITE_PHOTOS[id];
  if (!p) return "";
  return `<figure class="figure site-photo ${attr(className)}" style="max-width:${p.width}px">
  <img src="${attr(p.src)}" alt="${attr(alt || p.alt)}" width="${p.width}" height="${p.height}" loading="${eager ? "eager" : "lazy"}" decoding="async">
</figure>`;
}

/** One of our own photos as a captioned figure, never wider than the file. */
export function ownPhoto(id = "beach-cruiser-ride", { className = "" } = {}) {
  const p = OWN_PHOTOS.find((x) => x.id === id) || OWN_PHOTOS[0];
  return `<figure class="figure figure--own ${attr(className)}">
  <img src="${attr(p.src)}" alt="${attr(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async">
  <figcaption>${esc(p.caption)}</figcaption>
</figure>`;
}

/** A stock photo as an <img>, the 800px file by default, never wider than its file. */
export function stockImg(photo, { alt, large = false, eager = false } = {}) {
  const [src, w, h] = large ? [photo.src, photo.width, photo.height] : [photo.small, photo.smallWidth, photo.smallHeight];
  return pictureImg(
    { src, width: w, height: h },
    `alt="${attr(alt || photo.title || "")}" width="${w}" height="${h}" loading="${eager ? "eager" : "lazy"}" decoding="async"`
  );
}

const LICENCE_NAMES = { cc0: "CC0", pdm: "Public domain", by: "CC BY", "by-sa": "CC BY-SA" };

/** "Photo credits" list for the stock photos a page shows. */
export function stockCredits(photos) {
  const list = [...new Set(photos.filter(Boolean))];
  if (!list.length) return "";
  return `<details class="photo-credits"><summary>Photo credits</summary><ul>${list
    .map((p) => {
      const who = p.creator ? (p.creatorUrl ? `<a href="${attr(p.creatorUrl)}" rel="nofollow noopener" target="_blank">${esc(p.creator)}</a>` : esc(p.creator)) : "Unknown";
      const lic = LICENCE_NAMES[p.license] || String(p.license || "").toUpperCase();
      const licLink = p.licenseUrl ? `<a href="${attr(p.licenseUrl)}" rel="nofollow noopener" target="_blank">${esc(lic)}${p.licenseVersion && !["cc0", "pdm"].includes(p.license) ? ` ${esc(p.licenseVersion)}` : ""}</a>` : esc(lic);
      const title = p.landing ? `<a href="${attr(p.landing)}" rel="nofollow noopener" target="_blank">${esc(p.title || "Photo")}</a>` : esc(p.title || "Photo");
      return `<li>${title} by ${who}, ${licLink}, via Openverse</li>`;
    })
    .join("")}</ul></details>`;
}

/** Drawn scenes. `og` is a 1200x630 JPEG for social cards, which do not render SVG. */
const DRAWN = [
  {
    id: "atlantic",
    src: "/assets/img/scenes/atlantic.svg",
    og: "/assets/img/scenes/atlantic.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of two riders on fat-tyre e-bikes along a wide Atlantic beach at sunrise, with a fishing pier behind",
    caption: "Illustration: Florida's Atlantic beaches are wide and firm enough to ride at low tide.",
    themes: ["beach", "coast", "atlantic"],
  },
  {
    id: "gulf",
    src: "/assets/img/scenes/gulf.svg",
    og: "/assets/img/scenes/gulf.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes crossing Gulf coast dunes at sunset, with palms and sea oats",
    caption: "Illustration: a sunset ride along the Gulf coast.",
    themes: ["beach", "coast", "gulf", "sunset"],
  },
  {
    id: "keys",
    src: "/assets/img/scenes/keys.svg",
    og: "/assets/img/scenes/keys.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes crossing a long, low bridge over turquoise water",
    caption: "Illustration: island-hopping by e-bike over the water.",
    themes: ["keys", "bridge", "island"],
  },
  {
    id: "trail",
    src: "/assets/img/scenes/trail.svg",
    og: "/assets/img/scenes/trail.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes on a paved trail under live oaks hung with Spanish moss",
    caption: "Illustration: inland Florida's paved rail-trails run under live oak canopy.",
    themes: ["trail", "inland", "tour"],
  },
  {
    id: "boardwalk",
    src: "/assets/img/scenes/boardwalk.svg",
    og: "/assets/img/scenes/boardwalk.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of a family on e-bikes riding a wooden boardwalk through the dunes to the beach",
    caption: "Illustration: a family ride over the dunes to the beach.",
    themes: ["family", "beach", "boardwalk"],
  },
  {
    id: "miami",
    src: "/assets/img/scenes/miami.svg",
    og: "/assets/img/scenes/miami.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes passing pastel Art Deco buildings on a palm-lined Miami Beach promenade at dusk",
    caption: "Illustration: Miami Beach's Art Deco promenade by e-bike.",
    themes: ["city", "miami", "beach"],
  },
  {
    id: "emerald",
    src: "/assets/img/scenes/emerald.svg",
    og: "/assets/img/scenes/emerald.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes passing pastel beach cottages beside emerald water and white sand",
    caption: "Illustration: pastel cottages and emerald water along 30A.",
    themes: ["beach", "gulf", "30a"],
  },
  {
    id: "tampa",
    src: "/assets/img/scenes/tampa.svg",
    og: "/assets/img/scenes/tampa.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes on a bayside path with a cable-stayed bridge across Tampa Bay behind",
    caption: "Illustration: a bayside ride with the Sunshine Skyway on the horizon.",
    themes: ["bay", "bridge", "city"],
  },
  {
    id: "lighthouse",
    src: "/assets/img/scenes/lighthouse.svg",
    og: "/assets/img/scenes/lighthouse.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes on an inlet path below a red lighthouse",
    caption: "Illustration: an inlet ride on Florida's southeast coast.",
    themes: ["coast", "atlantic", "lighthouse"],
  },
  {
    id: "lifeguard",
    src: "/assets/img/scenes/lifeguard.svg",
    og: "/assets/img/scenes/lifeguard.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes on a white Gulf beach past a lifeguard stand",
    caption: "Illustration: white Gulf sand and a lifeguard stand.",
    themes: ["beach", "gulf"],
  },
  {
    id: "spiral",
    src: "/assets/img/scenes/spiral.svg",
    og: "/assets/img/scenes/spiral.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes on a marsh path below a black-and-white spiral lighthouse",
    caption: "Illustration: marsh paths below a striped lighthouse in northeast Florida.",
    themes: ["coast", "marsh", "lighthouse"],
  },
  {
    id: "springs",
    src: "/assets/img/scenes/springs.svg",
    og: "/assets/img/scenes/springs.jpg",
    width: 1600,
    height: 900,
    alt: "Illustration of riders on e-bikes beside a clear blue spring under cypress trees",
    caption: "Illustration: a clear spring under cypress in north Florida.",
    themes: ["springs", "inland", "trail"],
  },
];

/**
 * The stock photo that stands in for each drawn scene, and what it shows
 * (written after looking at it, and never claiming more about the place than
 * the photo's source does). A scene whose photo is missing keeps its drawing.
 */
const SCENE_PHOTO = {
  atlantic: ["daytona-and-the-space-coast", "Early morning sunrise over the beach at Daytona Beach, Florida"],
  gulf: ["scene-gulf", "A cyclist silhouetted on the beach at sunset"],
  keys: ["scene-keys", "A row of blue and aqua beach cruiser bikes in the Florida Keys"],
  trail: ["scene-ebike", "A white step-through electric bike parked on grass"],
  boardwalk: ["scene-boardwalk", "A bike parked at the end of a beach boardwalk, with a kite surfer offshore"],
  miami: ["town-miami-beach", "Aerial view of the hotels and beach of Miami Beach, Florida"],
  emerald: ["town-destin", "Crab Island sandbar near Destin, Florida"],
  tampa: ["tampa-bay", "Aerial view over John's Pass, Florida"],
  lighthouse: ["scene-lighthouse", "The red tower of Ponce Inlet Lighthouse, Florida"],
  lifeguard: ["scene-lifeguard", "A red lifeguard stand on a sunny beach"],
  spiral: ["scene-gulf", "A cyclist silhouetted on the beach at sunset"],
  springs: ["north-florida", "James D. Westcott Memorial Building, Tallahassee, Florida"],
};

/**
 * Heroes and banners run full width, so a scene whose photo is under 1,400px
 * wide uses this 1,600px photo there instead (and in figures and social
 * cards); its own photo still fills the small cards, where it is sharp.
 */
const WIDE_PHOTO = {
  gulf: ["town-clearwater", "Sun setting over the Gulf of Mexico at Clearwater Beach, Florida"],
  trail: ["orlando-and-central-florida", "Panorama of Lake Eola in Orlando, Florida"],
  boardwalk: ["daytona-and-the-space-coast", "Early morning sunrise over the beach at Daytona Beach, Florida"],
  miami: ["scene-keys", "A row of blue and aqua beach cruiser bikes in the Florida Keys"],
  emerald: ["emerald-coast-and-30a", "A colorful sunset over the docks in Destin, Florida"],
  lifeguard: ["southwest-florida", "Lighthouse at the southern tip of Sanibel Island, Florida"],
  springs: ["orlando-and-central-florida", "Panorama of Lake Eola in Orlando, Florida"],
};
const WIDE_ENOUGH = 1400;

export const SCENES = DRAWN.map((scene) => {
  const [slot, cardAlt] = SCENE_PHOTO[scene.id] || [];
  const card = slot && stockFor(slot);
  if (!card) return scene;
  const [wideSlot, wideAlt] = WIDE_PHOTO[scene.id] || [];
  const wide = card.width >= WIDE_ENOUGH ? card : wideSlot && stockFor(wideSlot);
  const [big, alt] = wide && wide !== card ? [wide, wideAlt] : [card, cardAlt];
  return {
    ...scene,
    src: big.src,
    width: big.width,
    height: big.height,
    // The 800px copy, so banners and figures can offer a srcset.
    small: big.small || "",
    smallWidth: big.smallWidth || 0,
    smallHeight: big.smallHeight || 0,
    og: big.src,
    alt,
    caption: `Stock photo: ${alt}`,
    stock: card,
  };
});


/**
 * Every image a page can feature. Only the drawn scenes: the stock photos that
 * used to sit here were 750-800px files shown at up to 1,180px, which is what
 * made them look stretched and soft.
 */
export const PHOTOS = [...SCENES];

/**
 * The scene that suits a region, so a town page shows the kind of place it is:
 * the Atlantic surf, the Gulf at sunset, the Keys bridges, or inland oaks.
 */
const REGION_SCENE = {
  "daytona-and-the-space-coast": "atlantic",
  "first-coast": "spiral",
  "palm-beaches-and-treasure-coast": "lighthouse",
  "greater-miami-and-fort-lauderdale": "miami",
  "emerald-coast-and-30a": "emerald",
  "southwest-florida": "gulf",
  "sarasota-and-bradenton": "lifeguard",
  "tampa-bay": "tampa",
  "the-florida-keys": "keys",
  "orlando-and-central-florida": "trail",
  "north-florida": "springs",
};

/**
 * Illustrations that fit each kind of coast, for town cards with no photo of
 * their own. Several per region so a row of towns is not one picture repeated.
 */
const REGION_POOL = {
  "daytona-and-the-space-coast": ["atlantic", "lighthouse", "boardwalk", "spiral"],
  "first-coast": ["spiral", "atlantic", "boardwalk", "trail"],
  "palm-beaches-and-treasure-coast": ["lighthouse", "atlantic", "boardwalk", "miami"],
  "greater-miami-and-fort-lauderdale": ["miami", "boardwalk", "atlantic", "lighthouse"],
  "emerald-coast-and-30a": ["emerald", "gulf", "boardwalk", "lifeguard"],
  "southwest-florida": ["gulf", "lifeguard", "boardwalk", "emerald"],
  "sarasota-and-bradenton": ["lifeguard", "gulf", "emerald", "boardwalk"],
  "tampa-bay": ["tampa", "gulf", "lifeguard", "boardwalk"],
  "the-florida-keys": ["keys", "lifeguard", "gulf", "boardwalk"],
  "orlando-and-central-florida": ["trail", "springs", "boardwalk", "lighthouse"],
  "north-florida": ["springs", "trail", "spiral", "gulf"],
};

/** The n-th illustration in a region's pool, for the n-th town card in a row. */
export function sceneForTown(regionSlug, n) {
  // Two scenes can share a photo, so repeats are dropped before cycling.
  const seen = new Set();
  const pool = (REGION_POOL[regionSlug] || ["atlantic", "gulf", "trail", "boardwalk"])
    .map((id) => SCENES.find((s) => s.id === id))
    .filter((s) => s && !seen.has(s.stock?.src || s.src) && seen.add(s.stock?.src || s.src));
  return pool[n % pool.length] || SCENES[0];
}

export function sceneForRegion(regionSlug) {
  return SCENES.find((s) => s.id === REGION_SCENE[regionSlug]) || SCENES[0];
}

const BY_ID = new Map(PHOTOS.map((p) => [p.id, p]));

function hashOf(text) {
  let value = 0;
  for (let i = 0; i < String(text).length; i++) value = (value * 31 + String(text).charCodeAt(i)) >>> 0;
  return value;
}

/**
 * Deterministic featured image for a page, so a rebuild never reshuffles the
 * site. Always a scene: those are the only images sharp at banner width.
 */
/** Scenes that suit any page; the place-specific ones are kept for their region. */
const GENERAL = SCENES.filter((s) => ["atlantic", "gulf", "keys", "trail", "boardwalk"].includes(s.id));

export function photoFor(seed, offset = 0) {
  return GENERAL[(hashOf(seed) + offset) % GENERAL.length];
}

/** A second image for the page body, guaranteed to differ from the featured one. */
export function secondPhotoFor(seed) {
  const first = photoFor(seed);
  const pool = GENERAL.filter((p) => p.id !== first.id);
  return pool[(hashOf(`${seed}:2`)) % pool.length];
}

export function photoById(id) {
  return BY_ID.get(id) || PHOTOS[0];
}

const ROOT_URL = new URL("../", import.meta.url);
const WEBP_SEEN = new Map();
/** The .webp written beside a local JPEG by scripts/optimize-stock.py, or "". */
function webpOf(url) {
  if (WEBP_SEEN.has(url)) return WEBP_SEEN.get(url);
  const webp = typeof url === "string" && url.startsWith("/") ? url.replace(/\.jpe?g$/i, ".webp") : url;
  const found = webp !== url && existsSync(new URL(`.${webp}`, ROOT_URL)) ? webp : "";
  WEBP_SEEN.set(url, found);
  return found;
}

/**
 * A photo as <img>, with an 800w/1600w srcset when the photo has a small copy
 * and a WebP <source> when WebP copies exist; the JPEG stays the fallback.
 * `attrs` is the rest of the <img> attributes (alt, size, loading...).
 */
export function pictureImg(photo, attrs, { sizes = "100vw", srcset = true } = {}) {
  const set =
    srcset && photo.small && photo.smallWidth && photo.width > photo.smallWidth
      ? [[photo.small, photo.smallWidth], [photo.src, photo.width]]
      : null;
  const sizesAttr = set ? ` sizes="${attr(sizes)}"` : "";
  const img = `<img src="${attr(photo.src)}"${
    set ? ` srcset="${attr(set.map(([u, w]) => `${u} ${w}w`).join(", "))}"${sizesAttr}` : ""
  } ${attrs}>`;
  const webps = (set || [[photo.src, photo.width]]).map(([u, w]) => [webpOf(u), w]);
  if (!webps.every(([u]) => u)) return img;
  const webpSet = set ? webps.map(([u, w]) => `${u} ${w}w`).join(", ") : webps[0][0];
  return `<picture><source type="image/webp" srcset="${attr(webpSet)}"${sizesAttr}>${img}</picture>`;
}

/** Preload tag for a local LCP photo, preferring the WebP the browser will paint. */
export function imagePreloadTag(photo, { sizes = "100vw" } = {}) {
  if (!photo || !photo.src) return "";
  const small = photo.small && photo.smallWidth && photo.width > photo.smallWidth ? photo.small : "";
  const webp = webpOf(small || photo.src) || webpOf(photo.src);
  const href = webp || small || photo.src;
  const type = /\.webp$/i.test(href) ? ' type="image/webp"' : /\.avif$/i.test(href) ? ' type="image/avif"' : "";
  let srcset = "";
  if (small) {
    const smallWebp = webpOf(small);
    const bigWebp = webpOf(photo.src);
    if (smallWebp && bigWebp) {
      srcset = ` imagesrcset="${attr(`${smallWebp} ${photo.smallWidth}w, ${bigWebp} ${photo.width}w`)}" imagesizes="${attr(sizes)}"`;
    } else {
      srcset = ` imagesrcset="${attr(`${small} ${photo.smallWidth}w, ${photo.src} ${photo.width}w`)}" imagesizes="${attr(sizes)}"`;
    }
  }
  return `<link rel="preload" as="image" href="${attr(href)}"${type}${srcset} fetchpriority="high">`;
}

/**
 * Renders a photo. `alt` should be page-specific; it falls back to the
 * library's generic description, which never names a business.
 */
export function figure(photo, { alt, caption, className = "", eager = false, sizes = "" } = {}) {
  const text = alt || photo.alt;
  return `<figure class="figure ${attr(className)}">
  ${pictureImg(
    photo,
    `alt="${attr(text)}" width="${photo.width}" height="${photo.height}"
    loading="${eager ? "eager" : "lazy"}"${eager ? ' fetchpriority="high"' : ""} decoding="async"`,
    { sizes: sizes || "(max-width: 860px) calc(100vw - 2rem), 800px" }
  )}
  ${caption === null ? "" : `<figcaption>${esc(caption || photo.caption)}</figcaption>`}
</figure>`;
}

/** Wide banner used as the featured image at the top of a page. */
export function banner(photo, { alt, eager = true, className = "" } = {}) {
  return `<div class="page-banner ${attr(className)}">
  ${pictureImg(
    photo,
    `alt="${attr(alt || photo.alt)}" width="${photo.width}" height="${photo.height}"
    loading="${eager ? "eager" : "lazy"}"${eager ? ' fetchpriority="high"' : ""} decoding="async"`,
    { sizes: "(max-width: 860px) calc(100vw - 2rem), 820px" }
  )}
</div>`;
}

/** Every stock photo, keyed by slot, with the best description we have for it. */
export function allStock() {
  const known = new Map();
  for (const [slot, alt] of [...Object.values(SCENE_PHOTO), ...Object.values(WIDE_PHOTO)]) if (!known.has(slot)) known.set(slot, alt);
  return Object.entries(STOCK).map(([slot, p]) => ({
    slot,
    photo: p,
    caption: known.get(slot) || (p.title && !/public domain image|wikimedia/i.test(p.title) ? p.title : slot.replace(/^(town|scene)-/, "").replace(/-/g, " ")),
  }));
}
