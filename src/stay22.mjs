/**
 * Stay22 lodging maps and Allez booking links for listing pages.
 *
 * Location comes only from the listing's own coordinates or street address.
 * Callers skip the section when neither is present rather than guessing.
 * Campaign IDs use underscores because Stay22 splits hyphenated names.
 */
import { esc, attr } from "./util.mjs";

export const STAY22_AID = "mindfulmarketingagen";
export const STAY22_CAMPAIGN = "listing_page";
export const STAY22_EMBED_HEIGHT = 420;

export function hasListingCoords(listing) {
  const lat = listing?.lat;
  const lng = listing?.lng;
  if (typeof lat !== "number" || typeof lng !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function listingAddress(listing) {
  const address = String(listing?.address || "").trim();
  if (address) return address;
  const parts = [listing?.street, listing?.city, listing?.state || "FL", listing?.postal_code]
    .map((part) => String(part || "").trim())
    .filter(Boolean);
  return parts.length >= 2 ? parts.join(", ") : "";
}

export function hasListingLocation(listing) {
  return hasListingCoords(listing) || Boolean(listingAddress(listing));
}

function stayParams(listing) {
  const params = new URLSearchParams({
    aid: STAY22_AID,
    campaign: STAY22_CAMPAIGN,
  });
  if (hasListingCoords(listing)) {
    params.set("lat", String(listing.lat));
    params.set("lng", String(listing.lng));
  } else {
    const address = listingAddress(listing);
    if (!address) return null;
    params.set("address", address);
  }
  return params;
}

export function stay22EmbedUrl(listing) {
  const params = stayParams(listing);
  return params ? `https://www.stay22.com/embed/gm?${params}` : null;
}

export function stay22AllezUrl(listing) {
  const params = stayParams(listing);
  return params ? `https://www.stay22.com/allez/roam?${params}` : null;
}

export function googleMapsEmbedUrl(listing) {
  if (hasListingCoords(listing)) {
    return `https://www.google.com/maps?q=${listing.lat},${listing.lng}&z=15&output=embed`;
  }
  const address = listingAddress(listing);
  return address ? `https://www.google.com/maps?q=${encodeURIComponent(address)}&z=15&output=embed` : null;
}

export function googleMapsDirectionsUrl(listing) {
  if (hasListingCoords(listing)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${listing.lat},${listing.lng}`;
  }
  const address = listingAddress(listing);
  return address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}` : null;
}

/**
 * Shared directions anchor. The href is always the universal Google Maps
 * directions URL so crawlers and no-JS visitors still get a working link.
 * data-directions lets the sitewide script send iPhone/iPad taps to Apple Maps
 * and drop target=_blank on phones so the OS can hand off to the maps app.
 */
export function directionsLink(listing, { className = "", text = "Directions" } = {}) {
  const href = googleMapsDirectionsUrl(listing);
  if (!href) return "";
  const address = listingAddress(listing);
  const cls = className ? ` class="${attr(className)}"` : "";
  return `<a${cls} href="${attr(href)}" rel="nofollow noopener" target="_blank" data-directions${
    hasListingCoords(listing) ? ` data-lat="${attr(listing.lat)}" data-lng="${attr(listing.lng)}"` : ""
  }${address ? ` data-address="${attr(address)}"` : ""}${
    listing?.name ? ` data-name="${attr(listing.name)}"` : ""
  }>${esc(text)}</a>`;
}

export function listingMapLabel(listing) {
  const city = listing?.city || "Florida";
  const state = listing?.state || "FL";
  return `Map of ${listing.name} in ${city}, ${state}`;
}

export function stayIntro(listing) {
  const place = listing.city ? `${listing.city}, Florida` : "this area";
  return `${listing.name} is in ${place}. If you are visiting to ride, staying nearby keeps the shop, the beach or trail, and your rental pickup close together. Use the map to compare hotels and vacation rentals around this listing, then book the stay that fits your dates.`;
}

/** Small pinned map for a listing page. Empty when the listing has no real location. */
export function listingMinimap(listing) {
  const embed = googleMapsEmbedUrl(listing);
  const directions = googleMapsDirectionsUrl(listing);
  if (!embed || !directions) return "";
  const label = listingMapLabel(listing);
  const address = listingAddress(listing);
  return `<div class="listing-map">
  <div class="listing-map__frame">
    <iframe class="listing-map__embed" data-embed-src="${attr(embed)}" title="${attr(label)}" aria-label="${attr(label)}"
      width="100%" height="240" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
    <noscript><iframe class="listing-map__embed" src="${attr(embed)}" title="${attr(label)}" aria-label="${attr(label)}"
      width="100%" height="240" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></noscript>
  </div>
  <p class="listing-map__meta">
    ${address ? `<span>${esc(address)}</span>` : ""}
    ${directionsLink(listing, { text: "Get directions" })}
  </p>
</div>`;
}

/** Below-the-fold lodging section. Empty when the listing has no real location. */
export function whereToStay(listing) {
  const embed = stay22EmbedUrl(listing);
  const allez = stay22AllezUrl(listing);
  if (!embed || !allez) return "";
  const heading = `Where to Stay Near ${listing.name}`;
  return `<section class="where-to-stay" id="where-to-stay" aria-labelledby="where-to-stay-heading">
  <h2 id="where-to-stay-heading">${esc(heading)}</h2>
  <p>${esc(stayIntro(listing))}</p>
  <div class="where-to-stay__frame">
    <iframe class="where-to-stay__embed" data-embed-src="${attr(embed)}" title="${attr(`Places to stay near ${listing.name}`)}"
      width="100%" height="${STAY22_EMBED_HEIGHT}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
    <noscript><iframe class="where-to-stay__embed" src="${attr(embed)}" title="${attr(`Places to stay near ${listing.name}`)}"
      width="100%" height="${STAY22_EMBED_HEIGHT}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></noscript>
  </div>
  <p class="where-to-stay__cta">
    <a class="btn btn--primary" href="${attr(allez)}" rel="sponsored nofollow noopener" target="_blank">See stays near ${esc(listing.name)}</a>
  </p>
  <p class="where-to-stay__note small muted">Stay links are affiliate links. If you book through Stay22 we may earn a commission at no extra cost to you. See our <a href="/disclaimer/">disclaimer</a>.</p>
</section>`;
}
