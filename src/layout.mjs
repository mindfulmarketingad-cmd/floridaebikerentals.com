import { createHash } from "node:crypto";
import { titleCase, esc, attr, jsonLd } from "./util.mjs";
import { readFileSync } from "node:fs";

/**
 * /assets/ is served with a one-year immutable cache, so the stylesheet and
 * script carry a fingerprint of their contents: every change gets a new URL,
 * and no browser keeps running a stale app.js (which is how the Rent Now form
 * once appeared to do nothing for returning visitors).
 */
const fingerprint = (rel) =>
  createHash("sha256").update(readFileSync(new URL(`../${rel}`, import.meta.url))).digest("hex").slice(0, 10);
const CSS_URL = `/assets/css/main.css?v=${fingerprint("assets/css/main.css")}`;
const JS_URL = `/assets/js/app.js?v=${fingerprint("assets/js/app.js")}`;
const CRITICAL_CSS = readFileSync(new URL("../assets/css/critical.css", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .trim();
// Swap the deferred stylesheet to media=all once it has loaded. Kept tiny so
// first paint can use the inlined critical CSS without waiting on main.css.
const CSS_LOADER =
  '(function(){var l=document.getElementById("main-css");if(!l)return;function a(){l.media="all"}if(l.sheet)a();else l.addEventListener("load",a)})();';

/* --------------------------------------------------------------- config */

export const HEADER_LINKS = [
  { href: "/cities/", label: "Cities" },
  { href: "/find/", label: "Find" },
  { href: "/tours/", label: "Tours" },
  {
    href: "/electric-bike-types/",
    label: "Bike Types",
    children: [
      { href: "/electric-bike-types/", label: "All bike types" },
      { href: "/electric-bike-types/folding-electric-bikes/", label: "Folding" },
      { href: "/electric-bike-types/fat-tire-electric-bikes/", label: "Fat-Tire" },
      { href: "/electric-bike-types/cargo-electric-bikes/", label: "Cargo" },
      { href: "/electric-bike-types/electric-mountain-bikes/", label: "Electric Mountain" },
      { href: "/electric-bike-types/commuter-electric-bikes/", label: "Commuter" },
      { href: "/electric-bike-types/step-through-electric-bikes/", label: "Step-Through" },
      { href: "/electric-bike-types/cruiser-electric-bikes/", label: "Cruiser" },
      { href: "/electric-bike-types/lightweight-electric-bikes/", label: "Lightweight" },
      { href: "/electric-bike-types/beach-cruiser/", label: "Beach Cruiser" },
    ],
  },
  {
    href: "/trails/",
    label: "Trails",
    children: [
      { href: "/trails/", label: "All trails" },
      { href: "/trails/timpoochee-trail-30a/", label: "Timpoochee Trail, 30A" },
      { href: "/trails/pinellas-trail/", label: "Pinellas Trail" },
      { href: "/trails/west-orange-trail/", label: "West Orange Trail" },
      { href: "/trails/cross-seminole-trail/", label: "Cross Seminole Trail" },
      { href: "/trails/legacy-trail-sarasota-venice/", label: "Legacy Trail" },
      { href: "/trails/withlacoochee-state-trail/", label: "Withlacoochee State Trail" },
      { href: "/trails/van-fleet-state-trail/", label: "Van Fleet State Trail" },
      { href: "/trails/gainesville-hawthorne-state-trail/", label: "Gainesville-Hawthorne State Trail" },
      { href: "/trails/florida-keys-overseas-heritage-trail/", label: "Overseas Heritage Trail, Keys" },
      { href: "/trails/shark-valley/", label: "Shark Valley, Everglades" },
      { href: "/trails/palatka-to-st-augustine-state-trail/", label: "Palatka-to-St. Augustine State Trail" },
      { href: "/trails/jacksonville-baldwin-rail-trail/", label: "Jacksonville-Baldwin Rail Trail" },
      { href: "/trails/amelia-island-trail/", label: "Amelia Island Trail" },
      { href: "/trails/#city-guides", label: "City riding guides" },
    ],
  },
  { href: "/blog/", label: "Blog" },
  { href: "/gallery/", label: "Gallery" },
  { href: "/about/", label: "About" },
  { href: "/search/", label: "Search" },
];

export const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about/", label: "About" },
  { href: "/cities/", label: "Cities" },
  { href: "/trails/", label: "Trails" },
  { href: "/blog/", label: "Blog" },
  { href: "/reviews/", label: "Reviews" },
  { href: "/costs/", label: "Costs" },
  { href: "/tours/", label: "Tours" },
  { href: "/electric-bike-types/", label: "E-bike types" },
  { href: "/gallery/", label: "Gallery" },
  { href: "/business/", label: "For businesses" },
  { href: "/contact/", label: "Contact" },
  { href: "/disclaimer/", label: "Disclaimer" },
  { href: "/affiliate-disclosure/", label: "Affiliate Disclosure" },
  { href: "/privacy/", label: "Privacy" },
  { href: "/terms/", label: "Terms" },
  { href: "/sitemap/", label: "Sitemap" },
];

const ADSENSE_HOSTS = [
  "https://pagead2.googlesyndication.com",
  "https://partner.googleadservices.com",
  "https://tpc.googlesyndication.com",
  "https://googleads.g.doubleclick.net",
  "https://www.google.com",
  "https://adservice.google.com",
  // Consent (Funding Choices) message script and ad-traffic-quality checks
  // that adsbygoogle.js loads; without them the console logs CSP violations.
  "https://fundingchoicesmessages.google.com",
  "https://ep1.adtrafficquality.google",
  "https://ep2.adtrafficquality.google",
];

/* ------------------------------------------------------------ security */

function sha256(text) {
  return `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
}

/**
 * Content-Security-Policy is emitted per page with a hash for every inline
 * script we generate, so nothing else on the page is allowed to execute.
 * frame-ancestors is deliberately absent: browsers ignore it in a meta tag,
 * so clickjacking is covered by X-Frame-Options in _headers / vercel.json /
 * .htaccess, alongside HSTS and the other transport-level headers.
 */
/* Third-party hosts a page may opt into, by name, via the `embeds` option.
   Scoped per page so pages that do not need them keep the tighter policy.

   Remote *images* no longer need an entry here: `imageUrls` on a page adds
   exactly the origins that page renders, which keeps up with a CDN that changes
   hostname without anyone editing a list. */
const EMBED_HOSTS = {
  ridewithgps: { frame: ["https://ridewithgps.com"] },
  googlemaps: { frame: ["https://www.google.com", "https://maps.google.com"] },
  stay22: { frame: ["https://www.stay22.com", "https://*.stay22.com"] },
};

/** Origin of the configured tile provider, for img-src. */
function originOf(url) {
  try {
    return new URL(String(url).replace(/\{[a-z]\}/g, "0")).origin;
  } catch {
    return "";
  }
}

/** Distinct https origins from a list of URLs, for a page-scoped img-src. */
/* Image CDNs that answer with a redirect to another host. CSP checks every hop,
   so the target has to be allowed too or the browser shows a broken image.
   media-cdn.tripadvisor.com (Viator's photo host) 301s most photos to
   dynamic-media-cdn.tripadvisor.com. */
const IMAGE_REDIRECT_ORIGINS = {
  "https://media-cdn.tripadvisor.com": ["https://dynamic-media-cdn.tripadvisor.com"],
};

function originsOf(urls) {
  const origins = new Set();
  for (const url of urls) {
    try {
      const { origin, protocol } = new URL(String(url));
      if (protocol === "https:") {
        origins.add(origin);
        for (const extra of IMAGE_REDIRECT_ORIGINS[origin] || []) origins.add(extra);
      }
    } catch { /* not a URL we can serve anyway */ }
  }
  return [...origins].sort();
}

function cspMeta(inlineScripts, { ads, analytics, embeds = [], tileOrigin = "", imgHosts = [], connectHosts = [] }) {
  const hashes = inlineScripts.map(sha256);
  const script = ["'self'", ...hashes, ...(ads ? ADSENSE_HOSTS : []), ...(analytics ? GA_HOSTS : [])];
  const img = [
    "'self'",
    "data:",
    "https://lh3.googleusercontent.com",
    "https://lh4.googleusercontent.com",
    "https://lh5.googleusercontent.com",
    "https://lh6.googleusercontent.com",
    "https://streetviewpixels-pa.googleapis.com",
    ...(tileOrigin ? [tileOrigin] : []),
    ...(ads ? [...ADSENSE_HOSTS, "https://www.googletagmanager.com"] : []),
    ...embeds.flatMap((name) => EMBED_HOSTS[name]?.img || []),
    // Origins taken from the images this page actually renders, so a remote
    // image host is allowed on the page that needs it and nowhere else.
    ...imgHosts,
    ...(analytics ? GA_HOSTS : []),
  ].filter((v, i, a) => a.indexOf(v) === i);
  const policy = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self' mailto:",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${img.join(" ")}`,
    "font-src 'self'",
    `connect-src 'self'${ads ? ` ${ADSENSE_HOSTS.join(" ")}` : ""}${analytics ? ` ${GA_HOSTS.join(" ")}` : ""}${
      connectHosts.length ? ` ${connectHosts.join(" ")}` : ""
    }`,
    `frame-src ${
      [
        ...(ads
          ? [
              "https://googleads.g.doubleclick.net",
              "https://tpc.googlesyndication.com",
              "https://www.google.com",
              "https://fundingchoicesmessages.google.com",
              "https://ep2.adtrafficquality.google",
            ]
          : []),
        ...embeds.flatMap((name) => EMBED_HOSTS[name]?.frame || []),
      ].join(" ") || "'none'"
    }`,
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
  return `<meta http-equiv="Content-Security-Policy" content="${attr(policy)}">`;
}

/* ------------------------------------------------------------- pieces */

/**
 * Sitewide promotional banner, configured in data/site.json.
 *
 * `promoBanner.items` holds one entry per offer; a single legacy
 * `{text, cta, href}` object still works. Every link is outbound and paid, so
 * each carries rel="sponsored nofollow noopener" and the strip as a whole
 * carries a disclosure, which the FTC and the Amazon Associates agreement both
 * require to sit next to the promotion rather than only on a policy page.
 *
 * With more than one offer the strip slide-rotates between them. All slides
 * ship in the HTML and the rotation is progressive enhancement: with no
 * JavaScript the first offer simply stays put.
 */
function promoBanner(site) {
  const promo = site.promoBanner;
  if (!promo || !promo.enabled) return "";

  const entries = (Array.isArray(promo.items) ? promo.items : [promo])
    .filter((item) => item && item.text)
    .filter((item) => {
      const href = String(item.href || "");
      return /^https?:\/\//i.test(href) && !/["<>\s]/.test(href);
    });
  if (!entries.length) return "";

  const slides = entries
    .map((item, i) => {
      const current = i === 0;
      return `<a class="promo__link${current ? " is-current" : ""}" href="${attr(item.href)}"
      rel="sponsored nofollow noopener" target="_blank"${current ? "" : ' aria-hidden="true" tabindex="-1"'}>
      <span class="promo__text">${esc(item.text)}</span>${
        item.cta ? `<span class="promo__cta">${esc(item.cta)}</span>` : ""
      }
    </a>`;
    })
    .join("\n    ");

  // Only worth rotating when there is something to rotate to.
  const rotate = entries.length > 1 ? Math.max(2, Number(promo.rotateSeconds) || 7) * 1000 : 0;
  const disclosure = entries.find((item) => item.disclosure)?.disclosure || promo.disclosure || "";

  return `<aside class="promo" id="promo-banner"${promo.dismissible ? " data-promo" : ""}${
    rotate ? ` data-promo-rotate="${attr(String(rotate))}"` : ""
  }>
  <div class="promo__deck">
    ${slides}
  </div>
  ${disclosure ? `<span class="promo__disclosure">${esc(disclosure)}</span>` : ""}
  ${
    promo.dismissible
      ? `<button class="promo__close" type="button" data-promo-close aria-label="Dismiss these offers">&times;</button>`
      : ""
  }
</aside>`;
}

function header(current, site) {
  const items = HEADER_LINKS.map((link) => {
    const active = link.href === current || (link.href !== "/" && current.startsWith(link.href));
    const a = `<a href="${attr(link.href)}"${active ? ' aria-current="page"' : ""}>${esc(link.label)}</a>`;
    if (link.children) {
      // A dropdown: hover or focus opens it on desktop; the toggle opens it on touch and in the mobile menu.
      return `<li class="nav-drop">${a}<button class="nav-drop__toggle" type="button" aria-expanded="false" aria-label="${attr(
        `${link.label} menu`
      )}"></button><ul class="nav-drop__menu">${link.children
        .map((c) => `<li><a href="${attr(c.href)}"${c.href === current ? ' aria-current="page"' : ""}>${esc(c.label)}</a></li>`)
        .join("")}</ul></li>`;
    }
    return `<li${link.cta ? ' class="nav-cta"' : ""}>${a}</li>`;
  }).join("");

  return `<header class="site-header">
  <div class="wrap site-header__inner">
    <a class="brand" href="/" aria-label="Florida Ebike Rentals home">
      <img src="/assets/img/logo.svg" width="190" height="40" alt="Florida Ebike Rentals">
    </a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">
      <span class="nav-toggle__bars" aria-hidden="true"></span> Menu
    </button>
    <nav class="main-nav" id="site-nav" aria-label="Primary">
      <ul>${items}</ul>
    </nav>
    ${headerCall(site)}
  </div>
</header>`;
}

/** The site-wide header button: opens the homepage finder. */
function headerCall(site) {
  return `<a class="header-call" href="/#finder">
      <span class="header-call__label">Find an E-bike</span>
    </a>`;
}

function footer(site, extras) {
  const columns = (extras || [])
    .map(
      (col) => `<div>
      <h3>${esc(col.title)}</h3>
      <ul>${col.links.map((l) => `<li><a href="${attr(l.href)}">${esc(l.label)}</a></li>`).join("")}</ul>
    </div>`
    )
    .join("");

  const bar = FOOTER_LINKS.map((l) => `<li><a href="${attr(l.href)}">${esc(l.label)}</a></li>`).join("");
  const year = new Date().getUTCFullYear();

  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-top">
      <div class="footer-brand">
        <img src="/assets/img/logo-white.svg" width="200" height="42" alt="${attr(site.name)}" loading="lazy">
        <p>${esc(site.description)}</p>
        <p class="small"><a href="/contact/">Own one of these shops? Update or claim your listing.</a></p>
        <p class="small"><a href="/authors/">Meet the people who write this site</a></p>
      </div>
      ${columns}
    </div>
    <nav class="footer-nav" aria-label="Footer">
      <ul>${bar}</ul>
    </nav>
    <div class="legal">
      <p>&copy; ${year} ${esc(site.name)}. All rights reserved.</p>
      <p>${esc(site.name)} is an independent directory, not affiliated with the businesses listed. When you
      choose Book Through Us, we book the rental with a shop for you under our
      <a href="/terms/#book-through-us">booking terms</a>. When you call or book with a shop directly, your agreement
      is with the shop, so confirm prices, hours and availability with them.</p>
      <p>Business details, ratings and review counts are sourced from public Google Maps data and are
      refreshed periodically. Report an error on our <a href="/contact/">contact page</a>.</p>
      <p>${esc(site.name)} is a participant in the Amazon Services LLC Associates Program. As an
      Amazon Associate we earn from qualifying purchases. We also earn a commission on tours booked
      through Viator. Promotional links across the site, including the banner at the top of every
      page, are paid links. See our <a href="/affiliate-disclosure/">affiliate disclosure</a> and
      <a href="/disclaimer/">disclaimer</a> for full details.</p>
    </div>
  </div>
</footer>`;
}

/* Google Analytics 4. The inline config block is hashed into the CSP with
   everything else on the page, so the measurement ID lives in data/site.json
   rather than being pasted into the template. */
const GA_HOSTS = [
  "https://www.googletagmanager.com",
  "https://www.google-analytics.com",
  "https://analytics.google.com",
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
];

function gaInlineConfig(site) {
  const id = site.analytics?.ga4;
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return "";
  // gtag.js (about 180 KB) is fetched only after the page's load event, when the browser is idle
  // (or after 2 s at most), so it no longer competes with the hero image and the page's own CSS
  // and JS. Calls made before then, including the page_view config and app.js events, wait in
  // dataLayer and are sent once it arrives.
  const src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  return (
    `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');` +
    `(function(){function l(){var s=document.createElement('script');s.async=true;s.src='${src}';document.head.appendChild(s)}` +
    `function i(){if('requestIdleCallback' in window)requestIdleCallback(l,{timeout:2000});else setTimeout(l,1)}` +
    `if(document.readyState==='complete')i();else addEventListener('load',i,{once:true})})();`
  );
}

/* Tiny end-of-body script: iPhone/iPad directions open Apple Maps, Android
   keeps the Google Maps URL (which the OS hands to the Google Maps app), and
   phones open in the same tab so that handoff is not trapped in a new window.
   Desktop keeps the default Google Maps href and a new tab. Runs after the
   markup is parsed, so it is not render-blocking and cannot shift layout. */
const DIRECTIONS_SCRIPT =
  "(function(){var n=navigator,u=n.userAgent||\"\",ios=/iP(hone|ad|od)/.test(u)||(n.platform===\"MacIntel\"&&n.maxTouchPoints>1),mob=ios||/Android/i.test(u);" +
  "function paint(a){if(ios){var lat=a.getAttribute(\"data-lat\"),lng=a.getAttribute(\"data-lng\"),addr=a.getAttribute(\"data-address\")||\"\",name=a.getAttribute(\"data-name\")||\"\",dest=(lat&&lng)?lat+\",\"+lng:(addr?encodeURIComponent(addr):\"\");if(dest)a.setAttribute(\"href\",\"https://maps.apple.com/?daddr=\"+dest+(name?\"&q=\"+encodeURIComponent(name):\"\"));}" +
  "if(mob)a.removeAttribute(\"target\");else a.setAttribute(\"target\",\"_blank\");}" +
  "function apply(){var list=document.querySelectorAll(\"a[data-directions]\"),i;for(i=0;i<list.length;i++)paint(list[i]);}" +
  "apply();if(window.MutationObserver)new MutationObserver(apply).observe(document.documentElement,{childList:true,subtree:true});})();";

function gaLoader(site) {
  const inline = gaInlineConfig(site);
  if (!inline) return "";
  return `<script>${inline}</script>`;
}

function adsenseLoader(site) {
  if (!site.adsense?.enabled || !site.adsense.publisherId) return "";
  const client = `ca-${site.adsense.publisherId}`;
  return `<meta name="google-adsense-account" content="${attr(client)}"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${attr(
    client
  )}" crossorigin="anonymous"></script>`;
}

/* ---------------------------------------------------------------- page */

/**
 * Renders a complete document.
 *
 * @param {object} opts
 *  - title, description, path (always with trailing slash), body
 *  - schema:   array of JSON-LD objects
 *  - noindex:  boolean
 *  - ogImage:  absolute or root-relative image
 *  - imageUrls: remote images this page renders; their origins, and only
 *               theirs, are added to this page's CSP img-src
 *  - connectHosts: origins this page's scripts may fetch from (the booking backend)
 *  - lcpPreload: optional <link rel="preload"> tag for the LCP image
 *  - bodyAttrs, headExtra, footerColumns, inlineScripts
 */
export function page(site, opts) {
  const {
    title,
    description,
    path,
    body,
    schema = [],
    noindex = false,
    ogImage = "/assets/img/og-default.png",
    ogType = "website",
    bodyAttrs = "",
    headExtra = "",
    footerColumns = [],
    inlineScripts = [],
    prev = "",
    next = "",
    embeds = [],
    imageUrls = [],
    connectHosts = [],
    lcpPreload = "",
  } = opts;

  const canonical = `${site.url}${path}`;
  // Social cards do not render SVG; every scene has a JPEG beside it.
  const ogSource = ogImage.replace(/\/assets\/img\/scenes\/([a-z-]+)\.svg$/, "/assets/img/scenes/$1.jpg");
  const image = ogSource.startsWith("http") ? ogSource : `${site.url}${ogSource}`;
  const ads = Boolean(site.adsense?.enabled);
  const schemaTags = schema.filter(Boolean).map((s) => jsonLd(s));
  const schemaSources = schema.filter(Boolean).map((s) =>
    JSON.stringify(s, null, 0).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
  );
  const gaInline = gaInlineConfig(site);
  const analytics = Boolean(gaInline);
  const allInline = [...schemaSources, ...inlineScripts, DIRECTIONS_SCRIPT, CSS_LOADER, ...(gaInline ? [gaInline] : [])];

  return `<!doctype html>
<html lang="${attr(site.language)}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${cspMeta(allInline, {
  ads,
  analytics,
  embeds,
  tileOrigin: site.map?.enabled ? originOf(site.map?.tileUrl) : "",
  imgHosts: originsOf(imageUrls),
  connectHosts,
})}
<meta http-equiv="X-Content-Type-Options" content="nosniff">
<meta name="referrer" content="strict-origin-when-cross-origin">
${gaLoader(site)}
<title>${esc(titleCase(title))}</title>
<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${attr(canonical)}">
${noindex ? '<meta name="robots" content="noindex, follow">' : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'}
${prev ? `<link rel="prev" href="${attr(site.url + prev)}">` : ""}
${next ? `<link rel="next" href="${attr(site.url + next)}">` : ""}
<meta property="og:site_name" content="${attr(site.name)}">
<meta property="og:type" content="${attr(ogType)}">
<meta property="og:title" content="${attr(titleCase(title))}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${attr(canonical)}">
<meta property="og:image" content="${attr(image)}">
${/\/assets\/img\/stock\//.test(image) ? "" : `<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`}
<meta property="og:locale" content="${attr(site.locale)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(titleCase(title))}">
<meta name="twitter:description" content="${attr(description)}">
<meta name="twitter:image" content="${attr(image)}">
<meta name="theme-color" content="#2050c8">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://lh3.googleusercontent.com" crossorigin>
${embeds.includes("ridewithgps") ? '<link rel="preconnect" href="https://ridewithgps.com">' : ""}
${lcpPreload}
<style>${CRITICAL_CSS}</style>
<link rel="preload" href="${CSS_URL}" as="style">
<link rel="stylesheet" href="${CSS_URL}" id="main-css" media="print">
<script>${CSS_LOADER}</script>
<noscript><link rel="stylesheet" href="${CSS_URL}"></noscript>
${headExtra}
${schemaTags.join("\n")}
${adsenseLoader(site)}
</head>
<body${bodyAttrs ? ` ${bodyAttrs}` : ""} data-index="/data/listings.json"${
    site.map?.enabled && site.map?.tileUrl
      ? ` data-tile-url="${attr(site.map.tileUrl)}" data-tile-maxzoom="${attr(
          site.map.maxZoom || 18
        )}" data-tile-attribution="${attr(site.map.attribution || "")}" data-tile-attribution-url="${attr(
          site.map.attributionUrl || ""
        )}"`
      : ""
  }>
<a class="skip-link" href="#main">Skip to content</a>
${promoBanner(site)}
${header(path, site)}
<main id="main">
${body}
</main>
${footer(site, footerColumns)}
<script>${DIRECTIONS_SCRIPT}</script>
<script src="${JS_URL}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------- schema */

export function breadcrumbSchema(site, trail) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      item: `${site.url}${item.href}`,
    })),
  };
}

export function breadcrumbs(trail) {
  const items = trail
    .map((item, i) =>
      i === trail.length - 1
        ? `<li aria-current="page">${esc(item.label)}</li>`
        : `<li><a href="${attr(item.href)}">${esc(item.label)}</a></li>`
    )
    .join("");
  return `<nav class="crumbs" aria-label="Breadcrumb"><div class="wrap"><ol>${items}</ol></div></nav>`;
}

export function breadcrumbsBare(trail) {
  const items = trail
    .map((item, i) =>
      i === trail.length - 1
        ? `<li aria-current="page">${esc(item.label)}</li>`
        : `<li><a href="${attr(item.href)}">${esc(item.label)}</a></li>`
    )
    .join("");
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}
