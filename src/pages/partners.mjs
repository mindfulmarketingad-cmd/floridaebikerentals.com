import { bikeIcon } from "../bike-icons.mjs";
import {
  esc, attr, formatReviews, formatRating, phoneHref, hostOf, trackedUrl, plural, clamp, commaList, ratingBlock,
} from "../util.mjs";
import { page, breadcrumbs, breadcrumbsBare, breadcrumbSchema } from "../layout.mjs";
import { contactButtons, isServiceOnly,
  scoreBars, listicle, mapPanel, listingMinimap, whereToStay, faqBlock, faqSchema, linkCard, linkCloud, statRow, photo,
  directionsLink, googleMapsDirectionsUrl,
  adSlot, adSlotScript, ADSENSE_INLINE, itemListSchema, localBusinessSchema, tagList,
  summaryFor, metaDescriptionFor, logoMark,
} from "../components.mjs";
import { statsFor, nearbyListings, isIndexableListing, reviewUrl } from "../data.mjs";
import { photoFor, secondPhotoFor, figure, banner, sceneForRegion } from "../images.mjs";

const HOME_CRUMB = { href: "/", label: "Home" };
const PARTNERS_CRUMB = { href: "/partners/", label: "Partners" };
export const PER_PAGE = 40;

/* -------------------------------------------------------- partner hub */

export function partnersHub(site, { listings, index, pageNumber, totalPages }) {
  const stats = statsFor(listings);
  const start = (pageNumber - 1) * PER_PAGE;
  const slice = listings.slice(start, start + PER_PAGE);
  const path = pageNumber === 1 ? "/partners/" : `/partners/page/${pageNumber}/`;
  const crumbs = [HOME_CRUMB, PARTNERS_CRUMB];
  if (pageNumber > 1) crumbs.push({ href: path, label: `Page ${pageNumber}` });

  const pagination = `<nav class="pagelink-cloud mt-3" aria-label="Partner directory pages" style="justify-content:center">
    ${Array.from({ length: totalPages }, (_, i) => i + 1)
      .map((n) => {
        const href = n === 1 ? "/partners/" : `/partners/page/${n}/`;
        return `<li><a href="${attr(href)}"${n === pageNumber ? ' aria-current="page" style="border-color:var(--blue-500);background:var(--blue-50)"' : ""}>Page ${n}</a></li>`;
      })
      .join("")}
  </nav>`;

  const body = `
${breadcrumbs(crumbs)}
<section class="section" style="padding-top:1.2rem">
  <div class="wrap">
    <div class="section__head">
      <span class="eyebrow">Partner directory</span>
      <h1>${pageNumber === 1 ? "Florida E-Bike Rental Partners" : `Florida E-Bike Rental Partners - Page ${pageNumber}`}</h1>
      <p>Every rental shop, electric bike store and tour operator in the directory — ${esc(
        String(stats.total)
      )} businesses across ${esc(String(stats.cities))} Florida towns, numbered by our ranking of Google
      rating against review volume. Showing ${esc(String(start + 1))} to ${esc(
    String(Math.min(start + PER_PAGE, listings.length))
  )}.</p>
    </div>
    ${statRow([
      { value: String(stats.total), label: "Rental partners" },
      { value: String(stats.cities), label: "Towns covered" },
      { value: stats.avgRating, label: "Average rating" },
      { value: formatReviews(stats.reviews), label: "Google reviews" },
    ])}
    ${banner(photoFor(`partners-${pageNumber}`), {
      alt: `Florida e-bike rental partners - ${photoFor(`partners-${pageNumber}`).alt}`,
    })}
  </div>
</section>

<section class="section section--tint">
  <div class="wrap" data-nearby-sort>
    <div class="nearby-bar">
      <p data-nearby-status>Allow location and this page re-sorts to show the e-bike rentals closest to you.</p>
      <button class="btn btn--blue btn--sm" type="button" data-nearby-button>Sort by distance from me</button>
      <span class="muted small">We never send your location anywhere — the sorting happens in your browser.</span>
      <a class="small" href="/find/ebike-rentals-near-me/">E-bike rentals near me</a>
    </div>
    ${mapPanel(slice, { id: `map-partners-${pageNumber}`, zoom: 7 })}
    <form class="filterbar" data-filter-form>
      <div class="field">
        <label for="p-q">Search this page</label>
        <input type="search" id="p-q" name="q" placeholder="Shop name, town or service" autocomplete="off">
      </div>
      <div class="field">
        <label for="p-city">Town</label>
        <select id="p-city" name="city">
          <option value="">All towns</option>
          ${[...new Set(slice.map((l) => l.city))]
            .sort()
            .map((c) => `<option value="${attr(c)}">${esc(c)}</option>`)
            .join("")}
        </select>
      </div>
      <div class="field">
        <label for="p-tag">Service</label>
        <select id="p-tag" name="tag">
          <option value="">All services</option>
          ${[...new Set(slice.flatMap((l) => l.tags || []))]
            .sort()
            .map((t) => `<option value="${attr(t)}">${esc(t)}</option>`)
            .join("")}
        </select>
      </div>
      <div class="field">
        <label for="p-sort">Sort by</label>
        <select id="p-sort" name="sort">
          <option value="">Our ranking</option>
          <option value="rating">Star rating</option>
          <option value="reviews">Review count</option>
          <option value="name">Name A-Z</option>
        </select>
      </div>
    </form>
    <p class="result-count" data-filter-count data-noun="partners" aria-live="polite"></p>
    ${listicle(slice, { start: start + 1 })}
    ${pagination}
  </div>
</section>

${adSlot(site, "")}

<section class="section">
  <div class="wrap">
    ${figure(secondPhotoFor(`partners-${pageNumber}`), {
      alt: `Riding a rented e-bike in Florida - ${secondPhotoFor(`partners-${pageNumber}`).alt}`,
    })}
    <h2>Jump to a town</h2>
    ${linkCloud(
      index.cities.slice(0, 60).map((c) => ({ href: c.url, label: c.name, count: c.listings.length }))
    )}
    <p class="mt-2"><a class="btn btn--outline btn--sm" href="/cities/">All ${esc(
      String(index.cities.length + index.thinCities.length)
    )} towns</a></p>
    <h2 class="mt-3">Browse by region</h2>
    ${linkCloud(index.regions.map((r) => ({ href: r.url, label: r.name, count: r.listings.length })))}
  </div>
</section>
${adSlotScript(site, 1)}
`;

  return page(site, {
    title:
      pageNumber === 1
        ? `Florida E-Bike Rental Partners - All ${stats.total} Shops`
        : `Florida E-Bike Rental Partners - Page ${pageNumber} of ${totalPages}`,
    description: clamp(
      pageNumber === 1
        ? `The full directory of ${stats.total} e-bike and bike rental partners across ${stats.cities} Florida towns. Hours, ratings, services and directions for every shop.`
        : `Florida e-bike rental partners ${start + 1} to ${Math.min(start + PER_PAGE, listings.length)} of ${stats.total}, ranked by Google rating and review volume, with hours and directions.`
    ),
    path,
    body,
    ogImage: photoFor(`partners-${pageNumber}`).src,
    prev: pageNumber === 2 ? "/partners/" : pageNumber > 2 ? `/partners/page/${pageNumber - 1}/` : "",
    next: pageNumber < totalPages ? `/partners/page/${pageNumber + 1}/` : "",
    inlineScripts: site.adsense?.enabled ? [ADSENSE_INLINE] : [],
    schema: [
      breadcrumbSchema(site, crumbs),
      itemListSchema(site, slice, { name: "Florida e-bike rental partners", url: path }),
    ],
  });
}

/* ------------------------------------------------------- partner page */

export function hoursTable(listing) {
  if (!listing.hours || !listing.hours.length) {
    return "";
  }
  return `<table class="hours" data-hours-today>
  <caption class="visually-hidden">Opening hours for ${esc(listing.name)}</caption>
  <tbody>
    ${listing.hours
      .map(
        (row) =>
          `<tr${row.closed ? ' class="is-closed"' : ""}><th scope="row">${esc(row.day)}</th><td>${esc(
            row.hours
          )}</td></tr>`
      )
      .join("")}
  </tbody>
</table>`;
}

/** "Monday to Friday 10 AM to 6 PM, Saturday 10 AM to 3 PM, Sunday closed" from the hours rows. */
function serviceHoursLine(listing) {
  const rows = listing.hours || [];
  const fmt = (h) => (h.closed ? "closed" : h.hours.replace(/(\d)(AM|PM)/g, "$1 $2").replace(/\s*-\s*/, " to "));
  const out = [];
  for (let i = 0; i < rows.length; ) {
    let j = i;
    while (j + 1 < rows.length && fmt(rows[j + 1]) === fmt(rows[i])) j++;
    out.push(`${rows[i].day}${j > i ? ` to ${rows[j].day}` : ""} ${fmt(rows[i])}`);
    i = j + 1;
  }
  return out.join(", ");
}

function featureGroups(listing) {
  if (!listing.about || !listing.about.length) return "";
  return `<div class="feature-groups">${listing.about
    .map(
      (group) => `<div>
    <h3>${esc(group.group)}</h3>
    <ul class="tag-row">${group.items.map((i) => `<li><span class="tag">${esc(i)}</span></li>`).join("")}</ul>
  </div>`
    )
    .join("")}</div>`;
}

export function partnerPage(site, listing, { listings, index, blog, cityLinker, cityTypeList = [] }) {
  const city = index.citiesBySlug.get(listing.citySlug);
  const region = index.regionsBySlug.get(listing.regionSlug);
  const service = isServiceOnly(listing);
  const nearby = nearbyListings(listing, listings.filter((l) => !isServiceOnly(l)), 6);
  const crumbs = [
    HOME_CRUMB,
    { href: "/cities/", label: "Cities" },
    ...(city ? [{ href: city.url, label: listing.city }] : []),
    { href: listing.url, label: listing.name },
  ];
  // Every category this shop is listed under, at the most local page there is.
  const listedUnder = (index.categories || [])
    .filter((c) => c.match(listing))
    .map((c) => {
      const town = c.towns.find((t) => t.city.slug === listing.citySlug);
      return town
        ? { href: town.pageUrl || town.url, label: `${c.name} in ${listing.city}` }
        : { href: c.url, label: `${c.name} in Florida` };
    })
    .filter((item, i, all) => all.findIndex((x) => x.href === item.href) === i);
  const tel = listing.phone ? phoneHref(listing.phone) : "";
  const rankInCity = city && !service ? city.listings.findIndex((l) => l.slug === listing.slug) + 1 : 0;

  const faqs = [
    {
      q: `Where is ${listing.name} located?`,
      a: `<p>${esc(listing.name)} is at ${esc(listing.address || `${listing.city}, Florida`)}${
        listing.neighborhood && listing.neighborhood !== listing.city
          ? `, in the ${esc(listing.neighborhood)} area of ${esc(listing.city)}`
          : ""
      }. ${
        googleMapsDirectionsUrl(listing)
          ? `${directionsLink(listing, { text: "Open directions in Google Maps" })}.`
          : ""
      }</p>`,
    },
    listing.hours && listing.hours.length
      ? {
          q: `What are ${listing.name}'s opening hours?`,
          a: `<p>Published hours are: ${esc(
            listing.hours.map((h) => `${h.day} ${h.hours}`).join("; ")
          )}. Florida beach town hours change seasonally, so check before you travel.</p>`,
        }
      : null,
    listing.rating
      ? {
          q: `How is ${listing.name} rated?`,
          a: `<p>${esc(listing.name)} holds ${formatRating(listing.rating)} stars from ${formatReviews(
            listing.reviews
          )} Google ${plural(listing.reviews, "review")}${
            rankInCity ? `, which places it number ${rankInCity} of ${city.listings.length} in ${esc(listing.city)}` : ""
          }. The star breakdown is on this page.</p>`,
        }
      : null,
    {
      q: service ? `How do I book a repair or service at ${listing.name}?` : `How do I rent from ${listing.name}?`,
      a: `<p>${
        tel ? `Call ${esc(listing.name)} on <a href="tel:${attr(tel)}">${esc(listing.phone)}</a>` : `Contact ${esc(listing.name)} directly`
      }${
        listing.booking_link && listing.booking_link !== listing.website
          ? `, or <a href="${attr(trackedUrl(listing.booking_link, "listing", "booking"))}" rel="nofollow noopener" target="_blank" data-out="booking" data-partner="${attr(listing.name)}">book online</a>`
          : listing.website
          ? `, or check <a href="${attr(trackedUrl(listing.website, "listing"))}" rel="nofollow noopener" target="_blank" data-out="website" data-partner="${attr(listing.name)}">its website</a>`
          : ""
      }. You can also ${
        googleMapsDirectionsUrl(listing)
          ? `get ${directionsLink(listing, { text: "directions in Google Maps" })} and walk in`
          : `visit at ${esc(listing.address || listing.city)}`
      }. ${service ? `${esc(listing.name)} sells and repairs bikes, including e-bikes, but does not rent them. Ask about turnaround time and the price of parts and labour before you drop a bike off.` : "Ask about the price, the deposit and what the rental includes before you pay."}</p>`,
    },
  ].filter(Boolean);

  const body = `
<section class="detail-hero">
  <div class="wrap">
    ${breadcrumbsBare(crumbs)}
    <div class="detail-hero__title">${logoMark(listing)}<h1>${esc(listing.seoTitle || listing.pageTitle)}</h1></div>
    <div class="detail-hero__meta">
      ${listing.rating ? ratingBlock(listing) : ""}
      <span>${esc(listing.address || `${listing.city}, FL`)}</span>
      ${rankInCity ? `<span>Ranked #${rankInCity} of ${city.listings.length} in ${esc(listing.city)}</span>` : ""}
    </div>
    <p class="detail-hero__biz">${contactButtons(listing, { size: "", campaign: "listing" })}${
      googleMapsDirectionsUrl(listing) ? ` ${directionsLink(listing, { className: "btn btn--outline-light", text: "Directions" })}` : ""
    } <a class="btn btn--outline-light" href="${attr(reviewUrl(listing))}">Reviews</a></p>
  </div>
</section>

<div class="wrap detail-layout">
  <div>
    ${
      listing.photo || listing.logo
        ? `<div class="photo-hero mb-2">${photo(listing, { eager: true, prefer: "photo" })}</div>`
        : // No photo of its own: the shop's region scene (Atlantic surf for
          // Daytona, Gulf sunset for the west coast), not a random one.
          banner(sceneForRegion(listing.regionSlug), {
            alt: `E-bike rentals in ${listing.city}, Florida - ${sceneForRegion(listing.regionSlug).alt}`,
          })
    }

    <div class="prose">
      <h2>About ${esc(listing.name)}</h2>
      <p>${esc(summaryFor(listing))}</p>
      ${listing.description ? `<p>${esc(listing.description)}</p>` : ""}
      <p>${esc(listing.name)} appears in our directory ${service ? `as a ${esc((listing.service_label || "Bike sales, service & e-bike repair").toLowerCase())} shop in ${esc(listing.city)}, not a rental` : `for ${
        city
          ? `<a href="${attr(city.url)}">e-bike rentals in ${esc(listing.city)}</a>`
          : esc(listing.city)
      }`}${
        region ? ` and in the wider <a href="${attr(region.url)}">${esc(listing.region)}</a> region` : ""
      }. ${
        listing.tags && listing.tags.length
          ? `Public data lists it under ${esc(commaList(listing.tags.map((t) => t.toLowerCase())))}.`
          : ""
      }</p>
      <p class="small muted">Details below come from this business's public Google listing and are
      refreshed periodically. ${service ? "Confirm services, prices and turnaround directly with the shop." : "Confirm prices, availability and rental terms directly with the shop."}
      Spot an error? <a href="/contact/">Tell us</a>.</p>
    </div>

    ${service ? "" : bikePanel(listing, cityTypeList)}

    ${
      service && (listing.services || []).length
        ? `<div class="panel mt-2"><h2>Services at ${esc(listing.name)}</h2>
      <ul>${listing.services.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
      ${listing.not_offered ? `<p><strong>Please note:</strong> ${esc(listing.not_offered)}</p>` : ""}
      <p><strong>Rentals:</strong> ${esc(listing.name)} does not rent bikes or e-bikes.</p>
      ${(listing.hours || []).length ? `<p><strong>Hours:</strong> ${esc(serviceHoursLine(listing))}</p>` : ""}
      ${listing.details_from_shop ? `<p class="small muted">Services, address, phone and hours confirmed by ${esc(listing.name)} in ${esc(listing.details_from_shop)}.</p>` : ""}
    </div>`
        : ""
    }

    ${reviewsPanel(listing)}

    ${featureGroups(listing) ? `<div class="panel mt-2"><h2>Services and features</h2>${featureGroups(listing)}</div>` : ""}

    ${
      // Keyless Google Maps embed, independent of the site-wide Leaflet flag.
      listingMinimap(listing)
        ? `<h2 class="mt-3">Where to find ${esc(listing.name)}</h2>${listingMinimap(listing)}`
        : ""
    }

    <h2 class="mt-3">${esc(listing.name)} FAQs</h2>
    ${faqBlock(faqs)}

    ${adSlot(site, "")}

    ${
      listedUnder.length
        ? `<h2 class="mt-3">Where we list ${esc(listing.name)}</h2>
    <ul class="pagelink-cloud">${listedUnder
      .map((l) => `<li><a href="${attr(l.href)}">${esc(l.label)}</a></li>`)
      .join("")}</ul>`
        : ""
    }

    <h2 class="mt-3">${service ? "E-bike rentals" : "Other e-bike rentals"} near ${esc(listing.city)}</h2>
    <div class="town-cards town-cards--3">
      ${nearby
        .map(
          (l) => `<a class="town-card" href="${attr(l.url)}">
        <span class="town-card__media">${photo(l)}</span>
        <span class="town-card__body">
          <span class="town-card__name">${esc(l.name)}</span>
          <span class="town-card__meta">${esc(l.city)}, FL${typeof l.distance === "number" ? ` · ${l.distance.toFixed(1)} mi away` : ""}${
            l.rating ? ` · ${l.rating.toFixed(1)} stars` : ""
          }</span>
        </span>
      </a>`
        )
        .join("")}
    </div>

    ${whereToStay(listing)}
  </div>

  <aside class="sidebar">
    <div class="panel panel--cta">
      <h2>Contact ${esc(listing.name)}</h2>
      <dl class="datalist">
        ${listing.phone ? `<div><dt>Phone</dt><dd><a href="tel:${attr(tel)}">${esc(listing.phone)}</a></dd></div>` : ""}
        ${listing.website ? `<div><dt>Website</dt><dd><a href="${attr(trackedUrl(listing.website, "listing"))}" rel="nofollow noopener" target="_blank" data-out="website" data-partner="${attr(listing.name)}">${esc(hostOf(listing.website))}</a></dd></div>` : ""}
        ${listing.booking_link && listing.booking_link !== listing.website ? `<div><dt>Booking</dt><dd><a href="${attr(trackedUrl(listing.booking_link, "listing", "booking"))}" rel="nofollow noopener" target="_blank" data-out="booking" data-partner="${attr(listing.name)}">Book online</a></dd></div>` : ""}
        <div><dt>Address</dt><dd>${esc(listing.address || `${listing.city}, FL`)}</dd></div>
      </dl>
      <div class="panel-actions">${contactButtons(listing, { size: "btn--block", campaign: "listing" })}${
        googleMapsDirectionsUrl(listing)
          ? directionsLink(listing, { className: "btn btn--outline btn--block", text: "Get directions" })
          : ""
      }</div>
      <p class="sent-you">When you call ${esc(listing.name)}, tell them Florida Ebike Rentals sent you &#128578;</p>
      <p class="small muted">${listing.details_from_shop ? `Details confirmed by ${esc(listing.name)} in ${esc(listing.details_from_shop)}.` : `Details from ${esc(listing.name)}'s public Google listing.`} Confirm prices and availability with the shop.</p>
    </div>

    <div class="panel">
      <h2>Business details</h2>
      <dl class="datalist">
        <div><dt>Address</dt><dd>${esc(listing.address || `${listing.city}, FL`)}</dd></div>
        <div><dt>Town</dt><dd>${city ? `<a href="${attr(city.url)}">${esc(listing.city)}</a>` : esc(listing.city)}, FL</dd></div>
        <div><dt>Region</dt><dd>${region ? `<a href="${attr(region.url)}">${esc(listing.region)}</a>` : esc(listing.region)}</dd></div>
        ${listing.type ? `<div><dt>Category</dt><dd>${esc(listing.type)}</dd></div>` : ""}
        ${listing.price_range ? `<div><dt>Price</dt><dd>${esc(listing.price_range)}</dd></div>` : ""}
        ${listing.time_spent ? `<div><dt>Typical visit</dt><dd>${esc(listing.time_spent)}</dd></div>` : ""}
        ${listing.verified ? "<div><dt>Google</dt><dd>Claimed by the owner</dd></div>" : ""}
      </dl>
      ${tagList(listing.tags, 8)}
    </div>

    ${
      listing.hours && listing.hours.length
        ? `<div class="panel">
      <h2>Opening hours</h2>
      ${hoursTable(listing)}
      <p class="small muted mt-2 mb-0">Seasonal hours change often in Florida. Call to confirm.</p>
    </div>`
        : ""
    }

    ${
      listing.rating
        ? `<div class="panel">
      <h2>Google rating</h2>
      <div class="big-score"><strong>${formatRating(listing.rating)}</strong><div>${ratingBlock(listing)}</div></div>
      ${scoreBars(listing)}
      <p class="small muted">From the shop's public Google profile. Read recent one- and two-star reviews on Google before you book.</p>
      <p class="mb-0"><a href="${attr(reviewUrl(listing))}">Reviews of ${esc(listing.name)}</a></p>
    </div>`
        : `<div class="panel">
      <h2>Google reviews</h2>
      <p class="mb-0"><a href="${attr(reviewUrl(listing))}">Reviews of ${esc(listing.name)}</a></p>
    </div>`
    }
  </aside>
</div>

<div class="action-bar">
  ${contactButtons(listing, { size: "", campaign: "listing" })}
  ${
    googleMapsDirectionsUrl(listing)
      ? directionsLink(listing, { className: "btn btn--outline", text: "Directions" })
      : ""
  }
</div>
${city && cityLinker ? cityLinker.section(city, { title: `More about ${city.name}`, current: listing.url }) : ""}
${adSlotScript(site, 1)}
`;

  return page(site, {
    title: listing.seoTitle || listing.pageTitle,
    description: metaDescriptionFor(listing),
    path: listing.url,
    noindex: !isIndexableListing(listing),
    body,
    bodyAttrs: 'class="has-action-bar"',
    ogType: "business.business",
    lcpPreload: listing.photo
      ? `<link rel="preload" as="image" href="${attr(listing.photo)}" fetchpriority="high">`
      : listing.logoWebp || listing.logo
        ? `<link rel="preload" as="image" href="${attr(listing.logoWebp || listing.logo)}" fetchpriority="high">`
        : "",
    ogImage: listing.photo || sceneForRegion(listing.regionSlug).og || sceneForRegion(listing.regionSlug).src,
    inlineScripts: site.adsense?.enabled ? [ADSENSE_INLINE] : [],
    embeds: [
      ...(listingMinimap(listing) ? ["googlemaps"] : []),
      ...(whereToStay(listing) ? ["stay22"] : []),
    ],
    schema: [breadcrumbSchema(site, crumbs), localBusinessSchema(site, listing), faqSchema(faqs)],
  });
}

/**
 * Google reviews of this shop, as written, newest first.
 * `all` shows every stored review (the review page). The listing page keeps
 * the shorter set and links to the review page.
 */
export function reviewsPanel(listing, { all = false } = {}) {
  const reviews = (listing.googleReviews || []).filter((r) => r && String(r.text || "").trim());
  if (!reviews.length) return "";
  const stars = (n) => `<span class="review-card__stars" aria-label="${n} out of 5 stars">${"&#9733;".repeat(n)}<span aria-hidden="true">${"&#9733;".repeat(5 - n)}</span></span>`;
  const when = (d) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : "");
  const card = (r) => `<li class="review-card">
      <div class="review-card__head">
        <span class="review-card__avatar" aria-hidden="true">${esc(r.author.charAt(0))}</span>
        <span><strong>${esc(r.author)}</strong><span class="review-card__date">${esc(when(r.date))}</span></span>
        ${stars(Math.max(1, Math.min(5, Number(r.rating) || 0)))}
      </div>
      <p class="review-card__text">${esc(r.text)}</p>
      ${r.reply ? `<p class="review-card__reply"><strong>Reply from the owner:</strong> ${esc(r.reply)}</p>` : ""}
      ${r.link ? `<a class="review-card__link small" href="${attr(r.link)}" rel="nofollow noopener" target="_blank">Read on Google</a>` : ""}
    </li>`;
  const shown = all || reviews.length <= 6 ? reviews.length : 4;
  const first = reviews.slice(0, shown), rest = reviews.slice(shown);
  return `<section class="panel mt-2 reviews-panel" id="reviews">
      <h2>What Riders Say About ${esc(listing.name)}</h2>
      <p class="small muted">${reviews.length} recent Google ${plural(reviews.length, "review")}, shown as written${
        listing.reviews ? `, from ${formatReviews(listing.reviews)} in total` : ""
      }.${
        all ? "" : ` <a href="${attr(reviewUrl(listing))}">Review page for ${esc(listing.name)}</a>.`
      }${listing.reviews_link ? ` <a href="${attr(listing.reviews_link)}" rel="nofollow noopener" target="_blank">See every review on Google</a>.` : ""}</p>
      <ul class="review-list">${first.map(card).join("")}</ul>
      ${
        rest.length
          ? `<details class="reviews-more"><summary>Show ${rest.length} more ${plural(rest.length, "review")}</summary><ul class="review-list">${rest.map(card).join("")}</ul></details>`
          : ""
      }
    </section>`;
}

/**
 * The bikes this shop offers, as icons. Specific styles show only when the
 * shop's Google profile names them or the site owner has confirmed them; each
 * links to that style's page for the shop's town where there is one.
 */
const possessive = (name) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

function bikePanel(listing, cityTypeList) {
  const list = listing.bikeTypes || [];
  if (!list.length) return "";
  const pageFor = (style) => cityTypeList.find((x) => x.city.slug === listing.citySlug && x.type.style === style);
  const specific = list.filter((t) => !t.general);
  return `<div class="panel mt-2 bike-panel">
    <h2>Bikes at ${esc(listing.name)}</h2>
    <ul class="bike-types bike-types--large">${list
      .map((t) => {
        const p = t.general ? null : pageFor(t.style);
        const inner = `${bikeIcon(t.style)}<span>${esc(t.label)}</span>`;
        return `<li class="bike-types__item">${p ? `<a href="${attr(p.url)}">${inner}</a>` : inner}</li>`;
      })
      .join("")}</ul>
    <p class="small muted">${
      specific.length
        ? `${specific.some((t) => t.source === "owner") ? "Styles confirmed by us or named" : "Styles named"} in ${esc(possessive(listing.name))} own Google profile. Fleets change, so confirm before you go.`
        : `${esc(possessive(listing.name))} public listing doesn't say which styles it rents, so we show only the general kind. Call the shop to ask which styles it has today.`
    }</p>
  </div>`;
}
