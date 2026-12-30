import { chromium, devices } from "playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, "dist");
const TYPES={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon",".xml":"application/xml",".txt":"text/plain",".webmanifest":"application/manifest+json"};
const server=createServer((q,r)=>{let p=decodeURIComponent(q.url.split("?")[0]);let f=join(DIST,p);if(existsSync(f)&&statSync(f).isDirectory())f=join(f,"index.html");if(!existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{"Content-Type":TYPES[extname(f)]||"application/octet-stream"});r.end(readFileSync(f));});
await new Promise(r=>server.listen(8099,r));
const b=await chromium.launch();
const ok=(n,c)=>console.log((c?"PASS":"FAIL")+" - "+n);

// 1. site search
let page=await b.newPage();
await page.goto("http://localhost:8099/search/");
await page.fill("input[name=q]","key west");
await page.click("button[type=submit]");
await page.waitForTimeout(900);
const results=await page.$$eval("[data-search-results] a.card",a=>a.length);
const summary=await page.textContent("[data-search-summary]");
ok(`search returns results (${results}) — "${summary.trim().slice(0,60)}"`, results>3);
await page.close();

// 2. filter bar on a city page
page=await b.newPage();
await page.goto("http://localhost:8099/cities/key-west/");
await page.waitForTimeout(400);
const before=await page.$$eval("[data-filter-item]",n=>n.filter(x=>!x.hidden).length);
await page.fill("[data-filter-form] input[name=q]","eaton");
await page.waitForTimeout(300);
const after=await page.$$eval("[data-filter-item]",n=>n.filter(x=>!x.hidden).length);
const count=await page.textContent("[data-filter-count]");
ok(`filter narrows list ${before} -> ${after} (${count.trim()})`, after>0 && after<before);
await page.close();

// 3. maps are switched off site-wide: no map markup, no Leaflet request
page=await b.newPage();
const asked=[];
page.on("request",r=>{ if(/leaflet|cartocdn|tile/i.test(r.url())) asked.push(r.url()); });
await page.goto("http://localhost:8099/cities/key-west/",{waitUntil:"load"});
await page.waitForTimeout(600);
const mapBits=await page.evaluate(()=>document.querySelectorAll(".map,.map-panel,[data-map-toggle]").length);
ok(`maps removed (0 map nodes, ${asked.length} tile/library requests)`, mapBits===0&&asked.length===0);
await page.close();

// 4. home hero: rider photo, no listing carousel, no decoration bubbles, and no location prompt on landing
{
  const ctx=await b.newContext({viewport:{width:1366,height:900}});
  page=await ctx.newPage();
  let askedLocation=false;
  await page.exposeFunction("__geo",()=>{askedLocation=true;});
  await page.addInitScript(()=>{ const g=navigator.geolocation; if(g){ const f=g.getCurrentPosition.bind(g); g.getCurrentPosition=(...a)=>{window.__geo();return f(...a);}; } });
  await page.goto("http://localhost:8099/",{waitUntil:"load"});
  await page.waitForTimeout(1200);
  const hero=await page.evaluate(()=>{const h=document.querySelector(".hero"); const img=h.querySelector(".hero__bg img");
    return {carousel:h.querySelectorAll(".carousel,.slide").length, bubbles:document.querySelectorAll(".bubbles").length,
      bg:img&&img.currentSrc, loaded:!!(img&&img.naturalWidth), rentNow:!!h.querySelector('form[data-finder] input[data-town-input]')};});
  ok(`home hero: photo ${hero.bg&&hero.bg.split("/").pop()} loaded, ${hero.carousel} carousel nodes, ${hero.bubbles} bubbles, location asked: ${askedLocation}`,
     hero.loaded && /hero-ebike-waterfront\.(avif|jpg)$/.test(hero.bg) && hero.carousel===0 && hero.bubbles===0 && hero.rentNow && !askedLocation);
  await page.close(); await ctx.close();
}

// 4d. the partners page re-sorts itself to the visitor's location
const near=await b.newContext({permissions:["geolocation"],geolocation:{latitude:30.3671,longitude:-86.2216},viewport:{width:1200,height:900}});
page=await near.newPage();
await page.goto("http://localhost:8099/partners/",{waitUntil:"load"});
await page.waitForTimeout(2000);
const status=await page.textContent("[data-nearby-status]");
const firstCard=await page.$eval("[data-filter-item]",e=>({name:e.getAttribute("data-name"),d:parseFloat(e.dataset.distance||"NaN"),badge:(e.querySelector(".distance-badge")||{}).textContent||""}));
const ordered=await page.$$eval("[data-filter-item]",n=>{const d=n.map(x=>parseFloat(x.dataset.distance)).filter(v=>isFinite(v));return d.every((v,i)=>i===0||v>=d[i-1]);});
ok(`partners page auto-sorts by distance (#1 ${firstCard.name} ${firstCard.badge.trim()})`, /closest first/i.test(status)&&ordered&&firstCard.d<40);
await page.close(); await near.close();

// 4e. city listicle posts pull live directory data through the shortcode
page=await b.newPage();
await page.goto("http://localhost:8099/blog/best-ebike-rentals-destin-florida/",{waitUntil:"domcontentloaded"});
await page.waitForTimeout(300);
const postBits=await page.evaluate(()=>({
  items:document.querySelectorAll(".listicle__item").length,
  faqs:document.querySelectorAll(".faq__item").length,
  author:(document.querySelector(".byline a[rel=author]")||{}).textContent||"",
  toc:document.querySelectorAll(".toc a").length,
  imgs:document.querySelectorAll("main img:not([src*=logo])").length,
  shortcodes:document.body.innerHTML.includes("{{"),
}));
ok(`Destin listicle: ${postBits.items} shops, ${postBits.faqs} FAQs, ${postBits.toc} TOC links, by ${postBits.author.trim()}, ${postBits.imgs} images`,
   postBits.items>=8&&postBits.faqs>=5&&postBits.toc>=3&&postBits.author&&postBits.imgs>=2&&!postBits.shortcodes);
await page.close();

// 4f. one button style: header CTA, hero Search and every primary button share colour and shape
page=await b.newPage();
await page.goto("http://localhost:8099/",{waitUntil:"domcontentloaded"});
const look=(sel)=>page.$eval(sel,e=>{const c=getComputedStyle(e);return c.backgroundColor+"|"+c.borderTopLeftRadius+"|"+c.color;});
const lookHeader=await look(".site-header .header-call"), lookSearch=await look(".finder__go"), lookPrimary=await look("main .btn--primary");
const rentNow=await page.$eval('.hero .finder__go',e=>e.textContent.trim());
ok(`CTAs are one style (header ${lookHeader}, search ${lookSearch}, primary ${lookPrimary}) and the hero search button reads "${rentNow}"`,
   lookHeader===lookSearch && lookSearch===lookPrimary && /^Search$/.test(rentNow));
await page.close();

// 4g. sitewide promo banner: present, correctly attributed, dismissible
const promoCtx=await b.newContext({viewport:{width:1200,height:900}});
page=await promoCtx.newPage();
await page.goto("http://localhost:8099/",{waitUntil:"domcontentloaded"});
await page.waitForTimeout(300);
const promo=await page.evaluate(()=>{
  const p=document.getElementById("promo-banner");
  const a=p&&p.querySelector(".promo__link");
  return p?{text:p.querySelector(".promo__text").textContent.trim(), href:a.href, rel:a.rel,
            target:a.target,
            aboveHeader:p.getBoundingClientRect().top<document.querySelector(".site-header").getBoundingClientRect().top,
            // The in-banner label is optional (promoBanner.disclosure), but the
            // Amazon Associates statement must stay in the footer sitewide.
            footerStatement:/Amazon Services LLC Associates Program/.test(document.body.textContent)}:null;
});
ok(`promo banner "${promo&&promo.text}" links out with rel="${promo&&promo.rel}"`,
   promo&&/amzn\.to/.test(promo.href)&&/sponsored/.test(promo.rel)&&/nofollow/.test(promo.rel)
   &&promo.target==="_blank"&&promo.aboveHeader);
ok("Amazon Associates statement still present in the footer", promo&&promo.footerStatement);
await page.click("[data-promo-close]");
await page.goto("http://localhost:8099/find/",{waitUntil:"domcontentloaded"});
await page.waitForTimeout(300);
const dismissed=await page.evaluate(()=>document.getElementById("promo-banner").hidden);
ok("promo banner stays dismissed across pages in a session", dismissed);
await page.close(); await promoCtx.close();

// 4h. Viator booking CTA on the homepage and every trail guide
for (const path of ["/", "/trails/timpoochee-trail-30a/", "/trails/cross-seminole-trail/"]) {
  page=await b.newPage({viewport:{width:1200,height:900}});
  await page.goto("http://localhost:8099"+path,{waitUntil:"domcontentloaded"});
  await page.waitForTimeout(250);
  const cta=await page.evaluate(()=>{
    const a=document.querySelector('.booking-cta a[href*="viator.com"]');
    if(!a) return null;
    const box=a.closest(".booking-cta");
    return {rel:a.rel, target:a.target, pid:new URL(a.href).searchParams.get("pid"),
            disclosure:!!box.querySelector(".booking-cta__disclosure")};
  });
  ok(`Viator CTA on ${path} (pid=${cta&&cta.pid}, disclosed=${cta&&cta.disclosure})`,
     cta&&/sponsored/.test(cta.rel)&&/nofollow/.test(cta.rel)&&cta.target==="_blank"
     &&cta.pid==="P00320180"&&cta.disclosure);
  await page.close();
}

// 4i. /tours/ is a static browse page with town guides; no catch-all redirect sends it away
{
  const { readFileSync, existsSync: has } = await import("node:fs");
  const vercel=JSON.parse(readFileSync(ROOT + "/vercel.json","utf8")).redirects||[];
  const blocked=vercel.some(r=>r.source==="/tours/"||r.source==="/tours/:slug/");
  const home=readFileSync(DIST+"/index.html","utf8");
  ok("/tours/ exists, is linked from the header and the homepage carousel, and nothing redirects it",
     !blocked&&has(DIST+"/tours/index.html")&&home.includes('href="/tours/"')&&home.includes("data-tours-track"));
}

// 4l. /find/ebike-rentals-near-me/ sorts by distance from three different
// corners of the state, and stands up on its own when location is declined
for (const [place,latitude,longitude,within] of [
  ["Key West",24.5551,-81.78,5],["Pensacola",30.4213,-87.2169,5],["Orlando",28.5383,-81.3792,8]]) {
  const geo=await b.newContext({permissions:["geolocation"],geolocation:{latitude,longitude},viewport:{width:1280,height:1000}});
  page=await geo.newPage();
  await page.goto("http://localhost:8099/find/ebike-rentals-near-me/",{waitUntil:"load"});
  await page.waitForTimeout(1800);
  const list=await page.$$eval("[data-filter-item]",n=>n.map(x=>({
    d:parseFloat(x.dataset.distance),
    badge:x.querySelector(".distance-badge")?.textContent.trim()||""})));
  const sorted=list.every((v,i)=>i===0||!(v.d<list[i-1].d));
  ok(`near-me page from ${place}: closest is ${list[0].badge}, ${list.length} shops in distance order`,
     list.length>20 && sorted && list[0].d<=within && /mi away/.test(list[0].badge));
  await page.close(); await geo.close();
}

// no location: still a complete, indexable ranking rather than an empty shell
const noGeo=await b.newContext({permissions:[],viewport:{width:1280,height:1000}});
page=await noGeo.newPage();
await page.goto("http://localhost:8099/find/ebike-rentals-near-me/",{waitUntil:"load"});
await page.waitForTimeout(2200);
const shops=await page.$$eval("[data-filter-item]",n=>n.length);
const badges=(await page.$$(".distance-badge")).length;
const nearH1=(await page.textContent("h1")).trim();
const towns=await page.$$eval("[data-filter-item]",n=>new Set(n.map(x=>x.dataset.city)).size);
ok(`near-me page without location: "${nearH1}", ${shops} shops across ${towns} towns, ${badges} distance badges`,
   nearH1==="E-Bike Rentals Near Me" && shops>20 && towns>=30 && badges===0);
await page.close(); await noGeo.close();

// 4m. /find town page: title and search bar first, already set to the town,
// and the search narrows the list, the service filter narrows it, and "Where"
// moves to another town
page=await b.newPage({viewport:{width:1366,height:900}});
await page.goto("http://localhost:8099/cities/daytona-beach/",{waitUntil:"load"});
const dTitle=await page.title();
const dH1=(await page.textContent("h1")).replace(/\s+/g," ").trim();
const where=await page.$eval("[data-destination]",s=>s.options[s.selectedIndex].text);
const heroFirst=await page.evaluate(()=>{
  const main=document.querySelector("main"); const first=main.firstElementChild;
  return first && first.classList.contains("find-hero") && !!first.querySelector("h1") && !!first.querySelector("form");
});
const statRows=await page.$$eval(".stat-row,.stats,.statrow",n=>n.length);
ok(`Daytona page: "${dTitle}" / H1 "${dH1}"`,
   /^Bike & E-Bike Rentals in Daytona Beach, FL \(\d+ Shops?\)$/.test(dTitle) && dH1==="Bike & E-Bike Rentals in Daytona Beach, Florida");
ok(`Daytona page opens on the title + search bar, "Where" preset to "${where}", no stat callouts`,
   heroFirst && where==="Daytona Beach" && statRows===0);

const allShops=await page.$$eval("[data-filter-item]",n=>n.filter(x=>!x.hidden).length);
const noRestaurant=!(await page.content()).includes("Food Trends Restaurant");
const facetsOpen=await page.$eval(".facets",d=>d.open); if(!facetsOpen) throw new Error("city filters should be open by default");
await page.check('.facets input[value="scooters"]');
await page.waitForTimeout(250);
const scooterShops=await page.$$eval("[data-filter-item]",n=>n.filter(x=>!x.hidden).length);
await page.locator('.facets input[name="f"]:not([value="scooters"])').first().check();
await page.waitForTimeout(250);
const both=await page.$$eval("[data-filter-item]",n=>n.filter(x=>!x.hidden).length);
const groups=await page.$$eval(".facets__group legend",n=>n.map(x=>x.textContent));
ok(`Daytona filters narrow ${allShops} -> ${scooterShops} scooter shops -> ${both} with a second filter; groups: ${groups.join(", ")}; restaurant listing excluded`,
   scooterShops>0 && scooterShops<allShops && both<=scooterShops && groups.includes("Hours") && groups.includes("Rentals and services") && noRestaurant);
await page.click("[data-facet-clear]");
await page.fill("#fs-q","avocado");
await page.waitForTimeout(250);
const typed=await page.$$eval("[data-filter-item]",n=>n.filter(x=>!x.hidden).length);
ok(`Daytona text search narrows ${allShops} -> ${typed}`, typed===1);
await Promise.all([page.waitForURL(/ormond-beach/),page.selectOption("[data-destination]","/cities/ormond-beach/")]);
const moved=await page.$eval("[data-destination]",s=>s.options[s.selectedIndex].text);
ok(`"Where" goes to another town's page (${new URL(page.url()).pathname}, preset "${moved}")`, moved==="Ormond Beach");
await page.close();

// the hub gets the same hero, with just the destination picker
page=await b.newPage({viewport:{width:1366,height:900}});
await page.goto("http://localhost:8099/find/",{waitUntil:"load"});
const hubWhere=await page.$eval("[data-destination]",s=>s.options[s.selectedIndex].text);
await Promise.all([page.waitForURL(/key-west/),page.selectOption("[data-destination]","/cities/key-west/")]);
ok(`/find/ hub: "Where" preset "${hubWhere}" and picking a town opens it`, hubWhere==="All of Florida" && /key-west/.test(page.url()));
await page.close();

// 4n. thin towns: no page, and a permanent redirect to the town's one shop in both
// host formats; old listicle URLs redirect to the town page that replaced them
{
  const { readFileSync, existsSync: has } = await import("node:fs");
  const vercel=JSON.parse(readFileSync(ROOT + "/vercel.json","utf8")).redirects||[];
  const netlify=readFileSync(DIST+"/_redirects","utf8");
  const thin="/find/ebike-rentals-in-daytona-beach-shores/";
  const legacy="/blog/5-best-ebike-rental-shops-in-daytona-beach-florida/";
  const vThin=vercel.find(r=>r.source===thin), vLegacy=vercel.find(r=>r.source===legacy);
  const shop="/cities/daytona-beach-shores/blue-coast-shop/";
  ok(`thin town page removed and redirected to its shop (${vercel.length} redirects in vercel.json)`,
     !has(DIST+thin+"index.html") && vThin && vThin.destination===shop && vThin.permanent===true && netlify.includes(`${thin}  ${shop}  301!`));
  ok(`legacy Daytona listicle URL redirects to the town page`,
     vLegacy && vLegacy.destination==="/cities/daytona-beach/");
}

// 4o. featured images are stock photos at least 1,400px wide, so heroes never stretch
page=await b.newPage({viewport:{width:1366,height:900}});
await page.goto("http://localhost:8099/blog/",{waitUntil:"load"});
const blogBanner=await page.$eval(".page-banner img, .find-hero__art",i=>[i.getAttribute("src"),+i.getAttribute("width")]).catch(()=>["",0]);
await page.goto("http://localhost:8099/cities/key-west/",{waitUntil:"load"});
const keysHero=await page.$eval(".find-hero__art",i=>[i.getAttribute("src"),+i.getAttribute("width")]);
const og=await page.$eval('meta[property="og:image"]',m=>m.content);
const svgs=(await import("node:child_process")).execSync(`grep -rl 'scenes/[a-z]*\\.svg' ${DIST} --include=*.html | wc -l`).toString().trim();
ok(`featured images are wide stock photos (blog ${blogBanner[0].split("/").pop()} ${blogBanner[1]}px, Key West hero ${keysHero[0].split("/").pop()} ${keysHero[1]}px; pages with illustrations: ${svgs})`,
   /\/stock\//.test(blogBanner[0]) && blogBanner[1]>=1400 && /\/stock\/scene-keys\.jpg$/.test(keysHero[0]) && keysHero[1]>=1400 && !/\.svg$/.test(og) && svgs==="0");
await page.close();

// 4p. AdSense quality fixes: one canonical host, no search-result URLs in the
// sitemap, review pages only when they have real review data, no invented authors
{
  const { readFileSync, readdirSync, existsSync: has } = await import("node:fs");
  const sitemaps=readdirSync(DIST).filter(f=>/^sitemap-.*\.xml$/.test(f));
  const locs=sitemaps.flatMap(f=>[...readFileSync(DIST+"/"+f,"utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
  const offHost=locs.filter(u=>!u.startsWith("https://www.floridaebikerentals.com/"));
  const searchLocs=locs.filter(u=>/\/search\/[^/]+\/$/.test(u));
  const reviewLocs=locs.filter(u=>/\/reviews\//.test(u));
  const hubInSitemap=reviewLocs.some(u=>u.endsWith("/reviews/"));
  ok(`sitemap: ${locs.length} URLs, all on www, no search results, ${reviewLocs.length} review URLs including the hub`,
     locs.length>300 && offHost.length===0 && searchLocs.length===0 && hubInSitemap && reviewLocs.length>1);

  const vercel=JSON.parse(readFileSync(ROOT + "/vercel.json","utf8")).redirects||[];
  const rv=vercel.find(r=>r.source==="/reviews/bike-man-bike-rentals/");
  const pv=vercel.find(r=>r.source==="/partners/bike-man-bike-rentals/");
  const closedReview=vercel.find(r=>r.source==="/reviews/ocean-e-bikes/");
  const removedReview=vercel.find(r=>r.source==="/reviews/louies-bicycles/");
  const venomReview=vercel.find(r=>r.source==="/reviews/venom-e-bikes-and-mobility-scooters/");
  const streetsideReview=vercel.find(r=>r.source==="/reviews/streetside-scooters-powersports/");
  const mergedReview=vercel.find(r=>r.source==="/reviews/electric-bike-miami/");
  const catchAll=vercel.find(r=>r.source==="/reviews/:slug/" || r.source==="/reviews/");
  ok("/partners/<shop>/ still redirects to the listing; live /reviews/<shop>/ does not",
     !rv && pv && pv.destination==="/cities/key-west/bike-man-bike-rentals/" && pv.permanent && !catchAll);
  ok("closed and removed review URLs still leave the shop; merged slugs go to the surviving review page",
     closedReview && closedReview.destination==="/cities/punta-gorda/" &&
     venomReview && venomReview.destination==="/cities/bradenton/" &&
     streetsideReview && streetsideReview.destination==="/cities/largo/" &&
     removedReview && removedReview.destination==="/cities/" &&
     mergedReview && mergedReview.destination==="/reviews/haulover-bike-rentals/" &&
     !has(DIST+"/reviews/ocean-e-bikes/index.html") &&
     !has(DIST+"/reviews/venom-e-bikes-and-mobility-scooters/index.html") &&
     !has(DIST+"/reviews/louies-bicycles/index.html") &&
     !has(DIST+"/reviews/streetside-scooters-powersports/index.html"));

  page=await b.newPage();
  await page.goto("http://localhost:8099/cities/key-west/bike-man-bike-rentals/",{waitUntil:"domcontentloaded"});
  const bars=(await page.$$(".score-bars .row")).length;
  const robots=await page.getAttribute('meta[name="robots"]',"content");
  const ld=await page.$$eval('script[type="application/ld+json"]',n=>n.map(x=>x.textContent).join(""));
  const toReviews=await page.$('a[href="/reviews/bike-man-bike-rentals/"]');
  ok(`partner page carries the star breakdown (${bars} rows), is indexable, links to its review page, and marks up no third-party rating`,
     bars===5 && /^index/.test(robots) && !/aggregateRating/.test(ld) && !!toReviews);
  await page.goto("http://localhost:8099/reviews/rideit-electric-bike-rentals-sales/",{waitUntil:"domcontentloaded"});
  const reviewBars=(await page.$$(".score-bars .row")).length;
  const reviewCanon=await page.getAttribute('link[rel="canonical"]',"href");
  const toListing=await page.$('a[href="/cities/santa-rosa-beach/rideit-electric-bike-rentals-sales/"]');
  const reviewRobots=await page.getAttribute('meta[name="robots"]',"content");
  const hours=await page.$("table.hours");
  const reviewHtml=await page.content();
  ok("quoted review page is a 200, indexable, shows the star breakdown, hours and listing link, and no placeholder copy",
     reviewBars===5 && reviewCanon.endsWith("/reviews/rideit-electric-bike-rentals-sales/") && !!toListing && /^index/.test(reviewRobots) && !!hours && !/No written Google reviews are stored/.test(reviewHtml));
  await page.goto("http://localhost:8099/reviews/bike-man-bike-rentals/",{waitUntil:"domcontentloaded"});
  const thinReviewRobots=await page.getAttribute('meta[name="robots"]',"content");
  const thinReviewHtml=await page.content();
  ok("review page without written reviews stays live, noindex, and shows real shop facts",
     /^noindex/.test(thinReviewRobots) && /Bike Man Bike Rentals/.test(thinReviewHtml) && /Opening hours/.test(thinReviewHtml) && !/No written Google reviews are stored/.test(thinReviewHtml) && !reviewLocs.some(u=>u.includes("/reviews/bike-man-bike-rentals/")));
  await page.goto("http://localhost:8099/reviews/",{waitUntil:"domcontentloaded"});
  const tableRows=await page.$$eval("table.reviews-table tbody tr",n=>n.length);
  const footerReviews=await page.$('footer a[href="/reviews/"]');
  ok(`reviews hub is a table of live shops (${tableRows} rows) and the footer links to it`,
     tableRows>500 && !!footerReviews);
  await page.close();

  const thinHtml=readFileSync(DIST+"/reviews/grit-bike-lab/index.html","utf8");
  const quoted=readFileSync(DIST+"/reviews/rideit-electric-bike-rentals-sales/index.html","utf8");
  ok("thin review pages stay noindex; quoted review text is the rider's own words",
     /<meta name="robots" content="noindex/.test(thinHtml) &&
     !reviewLocs.some(u=>u.includes("/reviews/grit-bike-lab/")) &&
     quoted.includes("Melany L.") && quoted.includes("Had the best time!") &&
     quoted.includes('href="/cities/santa-rosa-beach/rideit-electric-bike-rentals-sales/"') &&
     !/No written Google reviews are stored/.test(quoted) && !/No written Google reviews are stored/.test(thinHtml));
  const shopsDup=vercel.find(r=>r.source==="/find/ebike-shops/santa-rosa-beach/");
  ok("near-duplicate Santa Rosa Beach e-bike shops town page 301s to the rentals page and is not built",
     shopsDup && shopsDup.destination==="/find/ebike-rentals/santa-rosa-beach/" && shopsDup.permanent &&
     !has(DIST+"/find/ebike-shops/santa-rosa-beach/index.html") &&
     has(DIST+"/find/ebike-rentals/santa-rosa-beach/index.html"));

  let personas=0;
  const walk=(d)=>{for(const e of readdirSync(d,{withFileTypes:true})){const f=d+"/"+e.name;
    if(e.isDirectory()) walk(f); else if(f.endsWith(".html")&&/Dev Okafor|Marisa Donnelly|Priya Raman/.test(readFileSync(f,"utf8"))) personas++;}};
  walk(DIST);
  ok(`no invented author personas anywhere on the site (${personas} pages)`, personas===0);
}

// 4q. page-two fixes: local guides linked from their town pages, the homepage
// pointing at the 30A guide and the near-me page, and no unverified age rule
{
  const { readFileSync, readdirSync } = await import("node:fs");
  const read=(u)=>readFileSync(DIST+u+"index.html","utf8");
  const main=(h)=>(/<main id="main">([\s\S]*?)<\/main>/.exec(h)||[])[1]||"";
  ok("Orlando town page links the Orlando guide", main(read("/cities/orlando/")).includes('href="/blog/best-ebike-rentals-orlando-florida/"'));
  ok("Santa Rosa Beach town page links the 30A guide", main(read("/cities/santa-rosa-beach/")).includes('href="/blog/30a-ebike-rentals-guide/"'));
  const home=main(read("/"));
  ok("homepage links the 30A guide and the near-me page",
     home.includes('href="/blog/30a-ebike-rentals-guide/"') && home.includes('href="/find/ebike-rentals-near-me/"'));
  let claims=0;
  const walk=(d)=>{for(const e of readdirSync(d,{withFileTypes:true})){const f=d+"/"+e.name;
    if(e.isDirectory()) walk(f); else if(f.endsWith(".html")&&/Class\s+3[^.<]{0,40}(has|have|carry|carries|subject\s+to)\s+a\s+minimum\s+(operating\s+)?age|minimum\s+(operating\s+)?age\s+of\s+16|16\s+(year\s+old\s+)?minimum\s+operating\s+age|may\s+operate\s+a\s+Class\s+3/i.test(readFileSync(f,"utf8"))) claims++;}};
  walk(DIST);
  ok(`no page states the unverified Class 3 minimum age (${claims} pages)`, claims===0);
}

// 4r. /cities/ and /find/ restructure, photos and the header call button
{
  const { readFileSync, existsSync: has, readdirSync } = await import("node:fs");
  const vercel=JSON.parse(readFileSync(ROOT + "/vercel.json","utf8")).redirects||[];
  const to=(src)=>(vercel.find(r=>r.source===src)||{}).destination;
  const sources=new Set(vercel.map(r=>r.source));
  const chained=vercel.filter(r=>sources.has(r.destination.split("#")[0]));
  ok(`old town, region and topic URLs redirect in one hop (${vercel.length} rules, ${chained.length} chains)`,
     to("/find/ebike-rentals-in-key-west/")==="/cities/key-west/" &&
     to("/find/ebike-rentals-in-the-florida-keys/")==="/blog/best-ebike-rentals-in-florida-keys/" &&
     to("/trails/gainesville-hawthorne-trail/")==="/trails/e-bike-routes-rules-in-gainesville-florida/" &&
     to("/rules/")==="/blog/florida-ebike-laws/" &&
     !vercel.some(r=>r.destination==="/") &&
     to("/find/guided-ebike-tours-in-florida/")==="/find/ebike-tours/" &&
     chained.length===0 && vercel.length<2000);
  ok("one-shop town: /cities/<town>/ and its old /find/ URL redirect to its shop",
     to("/cities/daytona-beach-shores/")==="/cities/daytona-beach-shores/blue-coast-shop/" &&
     to("/find/ebike-rentals-in-daytona-beach-shores/")==="/cities/daytona-beach-shores/blue-coast-shop/" && has(DIST+"/cities/daytona-beach-shores/blue-coast-shop/index.html"));
  ok("no page lives at an old /partners/<shop>/ or /find/ebike-rentals-in-<town>/ address",
     !has(DIST+"/partners/bike-man-bike-rentals") && !has(DIST+"/find/ebike-rentals-in-key-west"));

  page=await b.newPage({viewport:{width:1366,height:900}});
  await page.goto("http://localhost:8099/cities/",{waitUntil:"load"});
  const hub=await page.evaluate(()=>({
    h1:document.querySelector("h1").textContent.trim(),
    mapTowns:document.querySelectorAll(".fl-map__town[href^='/cities/']").length,
    areas:document.querySelectorAll(".fl-map__area").length,
    cards:document.querySelectorAll(".city-region .town-card").length,
    counted:[...document.querySelectorAll(".city-region .town-card__meta")].every(m=>/\d+ listings?/.test(m.textContent)),
  }));
  ok(`/cities/ hub: map links ${hub.mapTowns} towns (${hub.areas} drawn on their town limits), ${hub.cards} town cards, each with its listing count`, hub.mapTowns>150 && hub.areas>=70 && hub.cards>150 && hub.counted);

  await page.goto("http://localhost:8099/find/",{waitUntil:"load"});
  const tiles=await page.$$eval(".category-tile .category-tile__name",n=>n.map(x=>x.textContent.trim()));
  ok(`/find/ is a category grid: ${tiles.join(", ")}`, tiles.includes("E-bike tours") && tiles.includes("Family-friendly") && tiles.includes("Delivery"));

  await page.goto("http://localhost:8099/find/delivery/",{waitUntil:"load"});
  const catWhere=await page.$eval("[data-destination]",s=>s.value);
  const townLink=await page.$eval('.pagelink-cloud a[href^="/find/delivery/"]',a=>a.getAttribute("href"));
  ok(`category page links its town pages (${townLink}) and "Where" stays in the category`, catWhere==="/find/delivery/" && /^\/find\/delivery\/[a-z-]+\/$/.test(townLink));
  await page.goto("http://localhost:8099"+townLink,{waitUntil:"load"});
  const ct=await page.evaluate(()=>({where:document.querySelector("[data-destination]").value,
    crumbs:[...document.querySelectorAll(".crumbs a, nav[aria-label=Breadcrumb] a")].map(a=>a.getAttribute("href")),
    items:document.querySelectorAll("[data-filter-item]").length}));
  ok(`category + town page: ${ct.items} shops, "Where" preset to itself, crumbs back to category and /find/`,
     ct.where===townLink && ct.items>=2 && ct.crumbs.includes("/find/delivery/") && ct.crumbs.includes("/find/"));

  // Listing pages: breadcrumb through the city, photo never upscaled
  await page.goto("http://localhost:8099/cities/key-west/bike-man-bike-rentals/",{waitUntil:"load"});
  const lp=await page.evaluate(()=>({crumbs:[...document.querySelectorAll(".crumbs a, nav[aria-label=Breadcrumb] a")].map(a=>a.getAttribute("href"))}));
  ok("listing page breadcrumb runs Home > Cities > Key West", lp.crumbs.includes("/cities/") && lp.crumbs.includes("/cities/key-west/"));
  const listingHtml=await page.content();
  const stayCta=await page.$('#where-to-stay a[rel="sponsored nofollow noopener"]');
  ok("listing page has a lazy minimap, Get directions, and a Stay22 Where to Stay section after the listing",
     /<iframe[^>]*class="listing-map__embed"[^>]*loading="lazy"/.test(listingHtml) &&
     /Map of Bike Man Bike Rentals in Key West, FL/.test(listingHtml) &&
     />Get directions</.test(listingHtml) &&
     /id="where-to-stay"/.test(listingHtml) &&
     /Where to Stay Near Bike Man Bike Rentals/.test(listingHtml) &&
     /stay22\.com\/embed\/gm\?[^"]*aid=mindfulmarketingagen/.test(listingHtml) &&
     /campaign=listing_page/.test(listingHtml) &&
     !!stayCta &&
     listingHtml.indexOf("About Bike Man Bike Rentals") < listingHtml.indexOf('id="where-to-stay"'));
  const stayBefore=await page.$eval("iframe.where-to-stay__embed", f=>({src:f.getAttribute("src"), defer:f.getAttribute("data-embed-src")}));
  ok("Stay22 embed stays unloaded until the Where to Stay section is scrolled into view",
     !stayBefore.src && /stay22\.com\/embed\/gm\?[^"]*aid=mindfulmarketingagen/.test(stayBefore.defer||""));
  await page.$eval("#where-to-stay", el=>el.scrollIntoView());
  await page.waitForTimeout(400);
  const stayAfter=await page.$eval("iframe.where-to-stay__embed", f=>f.getAttribute("src")||"");
  ok("Stay22 embed loads with aid mindfulmarketingagen after scroll",
     /stay22\.com\/embed\/gm\?[^"]*aid=mindfulmarketingagen/.test(stayAfter) && /campaign=listing_page/.test(stayAfter));

  const desktopDirs=await page.$$eval("a[data-directions]",n=>n.map(a=>({href:a.getAttribute("href"),target:a.getAttribute("target"),lat:a.getAttribute("data-lat"),lng:a.getAttribute("data-lng")})));
  ok(`listing page desktop directions stay on Google Maps in a new tab (${desktopDirs.length} links)`,
     desktopDirs.length>=4 && desktopDirs.every(a=>/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=-?\d/.test(a.href||"") && a.target==="_blank" && a.lat && a.lng));

  // No listing image anywhere is hotlinked or drawn wider than its file
  await page.goto("http://localhost:8099/cities/daytona-beach/",{waitUntil:"load"});
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await page.waitForTimeout(600);
  const imgs=await page.$$eval("main img",n=>n.map(i=>({src:i.getAttribute("src"),w:i.clientWidth,nw:i.naturalWidth,ok:i.complete&&i.naturalWidth>0})));
  const remote=imgs.filter(i=>/^https?:/.test(i.src) && !/tripadvisor\.com|viator\.com/.test(i.src));
  const broken=imgs.filter(i=>!i.ok);
  const stretched=imgs.filter(i=>i.nw && !/\.svg$/.test(i.src) && i.w>i.nw*1.05);
  ok(`Daytona page: ${imgs.length} images, ${remote.length} hotlinked, ${broken.length} broken, ${stretched.length} upscaled`,
     imgs.length>3 && remote.length===0 && broken.length===0 && stretched.length===0);
  await page.close();

  // Header call button on every page
  page=await b.newPage({viewport:{width:390,height:800}});
  for (const path of ["/","/cities/","/blog/florida-ebike-laws/"]) {
    await page.goto("http://localhost:8099"+path,{waitUntil:"domcontentloaded"});
    const call=await page.evaluate(()=>{const a=document.querySelector(".site-header .header-call");
      if(!a) return null; const r=a.getBoundingClientRect();
      return {href:a.getAttribute("href"),text:a.textContent.replace(/\s+/g," ").trim(),visible:r.width>0&&r.right<=innerWidth,overflow:document.documentElement.scrollWidth>innerWidth};});
    ok(`${path}: header shows "${call&&call.text}" -> ${call&&call.href} at 390px`,
       call && call.href==="/#finder" && call.text==="Find an E-bike" && call.visible && !call.overflow);
  }
  await page.close();
}

// 4s. town pages carry location & directions for every shop and an honest pricing section
{
  const { readFileSync } = await import("node:fs");
  const h=readFileSync(DIST+"/cities/key-west/index.html","utf8");
  const shops=(h.match(/data-filter-item/g)||[]).length;
  const rows=((/<section[^>]*id="location"[\s\S]*?<\/section>/.exec(h)||[""])[0].match(/<tr>/g)||[]).length-1; // less the header row
  ok(`Key West: location table has a row per shop (${rows}/${shops}) and a pricing section that quotes no rate`,
     rows===shops && /id="pricing"/.test(h) && !/id="pricing"[\s\S]{0,1500}\$\d/.test(h));
}

// 4t. listings show each shop's own phone and website, and every link out to a shop is UTM-tagged
{
  const { readFileSync, readdirSync } = await import("node:fs");
  const L=JSON.parse(readFileSync(ROOT + "/data/listings.json","utf8")).listings;
  const phones=new Set(L.filter(l=>l.phone).map(l=>l.phone.replace(/\D/g,"").slice(-10)));
  let leaks=0, tels=new Set();
  const walk=(d)=>{for(const e of readdirSync(d,{withFileTypes:true})){const f=d+"/"+e.name;
    if(e.isDirectory()) walk(f); else if(f.endsWith(".html")){const t=readFileSync(f,"utf8");
      for(const m of t.matchAll(/href="tel:([^"]+)"/g)) tels.add(m[1]);
      for(const m of t.matchAll(/\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g)) if(phones.has(m[0].replace(/\D/g,"").slice(-10))) leaks++;}}};
  walk(DIST);
  const lp=readFileSync(DIST+"/cities/santa-rosa-beach/rideit-electric-bike-rentals-sales/index.html","utf8");
  const shop=L.find(l=>l.slug==="rideit-electric-bike-rentals-sales");
  const outs=[...lp.matchAll(/<a [^>]*data-out="(website|booking)"[^>]*>/g)].map(m=>m[0]);
  ok(`listing pages show the shop's own phone (${shop.phone}) and website; ${outs.length} outbound links, all UTM-tagged; ${tels.size} distinct tel: links site-wide`,
     lp.includes(shop.phone) && outs.length>0 && outs.every(a=>/utm_source=floridaebikerentals\.com&amp;utm_medium=referral&amp;utm_campaign=listing/.test(a)) && tels.size>100);
}

// 4u. /business/: header link, Costs out of the header, a Stripe checkout per open region
{
  const { readFileSync } = await import("node:fs");
  const h=readFileSync(DIST+"/business/index.html","utf8");
  const nav=(/<nav class="main-nav"[\s\S]*?<\/nav>/.exec(h)||[""])[0];
  const links=[...h.matchAll(/href="(https:\/\/buy\.stripe\.com\/[^"]+)"/g)].map(m=>m[1]);
  const offer=JSON.parse(readFileSync(ROOT + "/data/business.json","utf8"));
  const open=offer.regions.filter(r=>r.status==="open").length;
  ok(`/business/: out of the header but in the footer, Gallery in the header (Costs removed), $29.99/mo, ${links.length} Stripe links for ${open} open regions, each tagged with its region`,
     !nav.includes('href="/business/"') && nav.includes('href="/gallery/"') && /<footer[\s\S]*href="\/business\/"/.test(h) && !nav.includes('href="/costs/"') && h.includes("$29.99") &&
     links.length===open && links.every(u=>/client_reference_id=region-\d-/.test(u)) &&
     h.includes('src="/assets/video/how-priority-calls-work.mp4"') && h.includes('class="data-table region-table"'));
  const lp=readFileSync(DIST+"/cities/miami-beach/"+(await import("node:fs")).readdirSync(DIST+"/cities/miami-beach").find(d=>!d.includes("."))+"/index.html","utf8");
  ok("listing page: hero has the shop's Call button and its website or booking link, and no 'Get more leads' CTA",
     /class="detail-hero__biz"><a [^>]*href="tel:/.test(lp) && /data-out="(website|booking)"/.test(lp) && !/get more leads/i.test(lp));
}

// 4v. /cities/: typing a city filters the town cards; Enter on an exact name opens that town
{
  const pg=await b.newPage();
  await pg.goto("http://localhost:8099/cities/");
  await pg.fill("#town-q","naples");
  const shown=await pg.$$eval("[data-town]",cs=>cs.filter(c=>c.offsetParent).map(c=>c.dataset.town));
  await Promise.all([pg.waitForURL(/\/cities\/naples\/$/), pg.press("#town-q","Enter")]);
  ok(`/cities/ town search: "naples" shows ${shown.join(", ")} and Enter opens /cities/naples/`, shown.length===1 && shown[0]==="Naples");
  await pg.close();
}

// 4w. GA4 tag on every page, allowed by the page's CSP
{
  const pg=await b.newPage(); const blocked=[]; const ga=[];
  pg.on("console",m=>{ if(/Content Security Policy/.test(m.text()) && /google/.test(m.text())) blocked.push(m.text()); });
  pg.on("request",r=>{ if(/googletagmanager\.com\/gtag\/js\?id=G-DX557E1PNG/.test(r.url())) ga.push(r.url()); });
  await pg.goto("http://localhost:8099/cities/key-west/");
  // gtag.js is deferred until after load + idle (at most ~2 s), so wait for it rather than a fixed pause.
  await pg.waitForRequest(r=>/googletagmanager\.com\/gtag\/js/.test(r.url()),{timeout:6000}).catch(()=>{}); await pg.waitForTimeout(300);
  const dl=await pg.evaluate(()=>(window.dataLayer||[]).map(a=>Array.from(a)[0]));
  ok(`GA4 tag G-DX557E1PNG loads (deferred until after load) and configures, no CSP blocks (${blocked.length})`, ga.length===1 && dl.includes("config") && blocked.length===0);
  await pg.close();
}

// 4x. Rent Now: request form, CTAs on city and listing pages, private lead desk
{
  const { readFileSync } = await import("node:fs");
  const rent=readFileSync(DIST+"/rent/index.html","utf8");
  const city=readFileSync(DIST+"/cities/key-west/index.html","utf8");
  const adm=readFileSync(DIST+"/admin/leads/index.html","utf8");
  const robots=readFileSync(DIST+"/robots.txt","utf8");
  const sitemap=readFileSync(DIST+"/sitemap-pages.xml","utf8");
  const shops=JSON.parse(readFileSync(DIST+"/admin/shops.json","utf8"));
  const fields=["town","service","start_date","duration","bikes","name","phone","email","notes","consent"].every(n=>rent.includes(`name="${n}"`));
  ok(`/rent/: form with every field, in the sitemap; city hero opens the finder for the town; /admin/ noindex, disallowed, ${shops.shops.length} shops for matching`,
     fields && sitemap.includes("/rent/</loc>") && /class="find-hero__cta"><a [^>]*href="\/\?town=key-west#results"/.test(city) &&
     /<meta name="robots" content="noindex/.test(adm) && !sitemap.includes("/admin/") && robots.includes("Disallow: /admin/") && shops.shops.length>400);
}

// 4x2. robots.txt: Google longest-match lets versioned CSS/JS through, query pages stay blocked
{
  const { readFileSync } = await import("node:fs");
  const { robotsAllows } = await import("./verify.mjs");
  const robots=readFileSync(DIST+"/robots.txt","utf8");
  const home=readFileSync(DIST+"/index.html","utf8");
  const css=(home.match(/href="(\/assets\/css\/main\.css\?v=[^"]+)"/)||[])[1];
  const js=(home.match(/src="(\/assets\/js\/app\.js\?v=[^"]+)"/)||[])[1];
  const finder=(home.match(/data-src="(\/data\/finder\.json\?v=[^"]+)"/)||[])[1];
  const assetsOk=css && js && robotsAllows(robots, css, "Googlebot") && robotsAllows(robots, js, "Googlebot")
    && finder && robotsAllows(robots, finder, "Googlebot");
  const blocked=["/?q=test","/?town=key-west","/cities/?x=1","/404.html","/admin/"];
  const stillBlocked=blocked.every(p=>!robotsAllows(robots, p, "Googlebot"));
  const rulesKept=["Disallow: /*?q=","Disallow: /*?*","Disallow: /404.html","Disallow: /admin/"].every(r=>robots.includes(r));
  const oneGroup=(robots.match(/^User-agent:/gim)||[]).length===1;
  ok(`robots.txt allows versioned CSS/JS (${css||"missing"}, ${js||"missing"}) and keeps query URLs, /404.html, and /admin/ blocked`,
     assetsOk && stillBlocked && rulesKept && oneGroup && robots.includes("Allow: /assets/"));
}

// 4z. town + bike type pages, the town link block, and Book Now right under each type guide's description
{
  const { readFileSync, existsSync } = await import("node:fs");
  const R=(u)=>readFileSync(DIST+u+"index.html","utf8");
  const types=["fat-tire-electric-bike-rentals","beach-cruiser-rentals","step-through-electric-bike-rentals","cargo-electric-bike-rentals","commuter-electric-bike-rentals"];
  const hubHtml=R("/cities/sarasota/");
  const allLinked=types.every(t=>hubHtml.includes(`href="/cities/sarasota/${t}/"`)&&existsSync(DIST+`/cities/sarasota/${t}/index.html`));
  const ft=R("/cities/sarasota/fat-tire-electric-bike-rentals/");
  const ftOk=/<title>Fat Tire Electric Bike Rentals Near Sarasota, Florida<\/title>/.test(ft) && /<h1[^>]*>Fat Tire Electric Bike Rentals Near Sarasota, Florida<\/h1>/.test(ft) &&
    /<form class="quick-rent"[\s\S]*?name="type" value="fat-tire"[\s\S]*?<option value="sarasota" selected>/.test(ft) && ft.includes('href="/cities/sarasota/"') && ft.includes("More about Sarasota");
  // Town + type pages are all noindex until shop-bike-types.json has data, so none is in a sitemap.
  const smN=existsSync(DIST+"/sitemap-bike-type-towns.xml") ? (readFileSync(DIST+"/sitemap-bike-type-towns.xml","utf8").match(/<loc>/g)||[]).length : 0;
  const idx=readFileSync(DIST+"/sitemap.xml","utf8").includes("sitemap-bike-type-towns.xml");
  const noindex=types.every(t=>/<meta name="robots" content="noindex, follow">/.test(R(`/cities/sarasota/${t}/`)));
  const guide=R("/electric-bike-types/fat-tire-electric-bikes/");
  const afterLede=/<p class="lede muted">[^<]*<\/p>\s*<form class="quick-rent"/.test(guide);
  const listing=R("/cities/sarasota/legacy-trail-e-bike-rentals/");
  const backLinks=listing.includes("More about Sarasota") && listing.includes('href="/cities/sarasota/beach-cruiser-rentals/"') &&
    R("/find/delivery/sarasota/").includes('href="/cities/sarasota/cargo-electric-bike-rentals/"');
  ok(`town + type pages: Sarasota hub links all 5 (${allLinked}), fat-tire page title/form ok (${ftOk}), all noindex (${noindex}), ${smN} in sitemap (index lists it: ${idx}), guide Book Now under description (${afterLede}), back-links (${backLinks})`,
     allLinked && ftOk && noindex && smN===0 && !idx && afterLede && backLinks);
}

// 4y. every page title and H1 is in Title Case (shop names keep their own spelling)
{
  const fs=await import("node:fs"); const path=await import("node:path");
  const small=new Set("a an and as at but by en for if in nor of on or per so the to up via vs yet from into onto with".split(" "));
  let pages=0; const bad=new Set();
  (function walk(d){ for(const f of fs.readdirSync(d)){ const p=path.join(d,f);
    if(fs.statSync(p).isDirectory()) { if(!p.includes("/cities/")||p.split("/").length<8) walk(p); }
    else if(f==="index.html"){ const h=fs.readFileSync(p,"utf8"); if(h.includes("<body data-redirect>")) continue; pages++;
      for(const re of [/<title>([^<]*)<\/title>/,/<h1[^>]*>([\s\S]*?)<\/h1>/]){ const m=h.match(re); if(!m) continue;
        const words=m[1].replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&#39;/g,"'").replace(/&quot;/g,'"').split(/\s+/);
        words.forEach((w,i)=>{ const b=w.replace(/^[^A-Za-z]+/,""); const bare=b.toLowerCase().replace(/[^a-z]/g,"");
          if(/^\d+(st|nd|rd|th)$/i.test(w.replace(/[^A-Za-z0-9]/g,""))) return;
          if(/^['"]/.test(w)) return;
          if(/^[a-z]/.test(b) && !(small.has(bare)&&i>0&&i<words.length-1) && !/[@/]|\.\w/.test(b) && !/^[a-z]+[A-Z]/.test(b)) bad.add(p.replace(DIST,"")); }); } } } })(DIST);
  ok(`title case: ${pages} page titles and H1s checked (listing pages keep shop names as written), ${bad.size} with a lowercase word${bad.size?": "+[...bad].slice(0,3).join(", "):""}`, bad.size===0);
}

// 4z. every indexable page is in a sitemap, and the e-bike types cluster is complete
{
  const fs=await import("node:fs"); const path=await import("node:path");
  const inMaps=new Set();
  for (const f of fs.readdirSync(DIST).filter(f=>/^sitemap-.*\.xml$/.test(f)))
    for (const m of fs.readFileSync(path.join(DIST,f),"utf8").matchAll(/<loc>https:\/\/www\.floridaebikerentals\.com([^<]*)<\/loc>/g)) inMaps.add(m[1]);
  const missing=[];
  (function walk(d){ for(const f of fs.readdirSync(d)){ const p=path.join(d,f);
    if(fs.statSync(p).isDirectory()) walk(p);
    else if(f==="index.html"){ const h=fs.readFileSync(p,"utf8");
      if(h.includes("<body data-redirect>") || /<meta name="robots" content="noindex/.test(h)) continue;
      const u=p.replace(DIST,"").replace(/index\.html$/,""); if(!inMaps.has(u)) missing.push(u); } } })(DIST);
  const types=[...inMaps].filter(u=>u.startsWith("/electric-bike-types/"));
  const hub=fs.readFileSync(DIST+"/electric-bike-types/index.html","utf8");
  ok(`sitemaps cover every indexable page (${missing.length} missing${missing.length?": "+missing.slice(0,3).join(", "):""}); e-bike types cluster: ${types.length} URLs, hub H1 and title`,
     missing.length===0 && types.length===10 && /<h1[^>]*>Types of Electric Bicycles \(Ebikes\)<\/h1>/.test(hub) && hub.includes("<title>Types of Electric Bicycles (Ebikes)</title>"));
}

// 5. nav toggle on mobile
page=await b.newPage({viewport:{width:390,height:800}});
await page.goto("http://localhost:8099/");
await page.click(".nav-toggle");
await page.waitForTimeout(250);
const navOpen=await page.isVisible("#site-nav a[href='/find/']");
ok("mobile menu opens", navOpen);
await page.close();

// 5b. the promo strip carries both offers and turns them over on a timer
page=await b.newPage({viewport:{width:1280,height:900}});
await page.goto("http://localhost:8099/",{waitUntil:"load"});
// The cursor starts at 0,0, which is inside the strip; park it away from the
// offers so the hover pause does not hold the rotation still.
await page.mouse.move(640,600);
const promoText=()=>page.textContent(".promo__link.is-current .promo__text");
const slideCount=(await page.$$(".promo__link")).length;
const firstOffer=(await promoText()).trim();
await page.waitForTimeout(7600);
const secondOffer=(await promoText()).trim();
const viator=await page.getAttribute(".promo__link:nth-child(2)","href");
const relAttrs=await page.$$eval(".promo__link",n=>n.map(a=>a.rel));
ok(`promo rotates ${slideCount} offers: "${firstOffer}" -> "${secondOffer}"`,
   slideCount===2&&firstOffer!==secondOffer&&/Book Local E-bike Tours/.test(secondOffer));
ok("Viator promo is a sponsored link to the affiliate search",
   /viator\.com\/searchResults/.test(viator||"")&&/pid=P00320180/.test(viator||"")
   &&relAttrs.every(r=>/sponsored/.test(r)&&/nofollow/.test(r)));

// the change is a slide, not a swap: sample the offers' positions through a
// turn and check the incoming one travels in from the edge of the strip
const travel=await page.evaluate(()=>new Promise(res=>{
  const deck=document.querySelector(".promo__deck");
  const slides=[...deck.querySelectorAll(".promo__link")];
  const seen=[];
  const iv=setInterval(()=>{
    const left=deck.getBoundingClientRect().left;
    seen.push(slides.map(s=>Math.round(s.getBoundingClientRect().left-left)));
  },100);
  setTimeout(()=>{clearInterval(iv);res({seen,w:Math.round(deck.getBoundingClientRect().width)});},9000);
}));
const flat=travel.seen.map(r=>r.join("|"));
const moving=travel.seen.filter(r=>r.some(x=>x>4&&x<travel.w-4)).length;
const parked=travel.seen[0].some(x=>Math.abs(x-travel.w)<4);
const landed=travel.seen[travel.seen.length-1].some(x=>Math.abs(x)<4);
ok(`offers slide across the ${travel.w}px strip (${moving} frames in motion, ${new Set(flat).size} distinct positions)`,
   parked&&landed&&moving>=2);

// hovering holds the offer still, so a visitor reading one is not interrupted
await page.hover(".promo__deck");
const held=(await promoText()).trim();
await page.waitForTimeout(7600);
ok("promo pauses while hovered", (await promoText()).trim()===held);
await page.close();

// 6. FAQ accordion + internal nav
page=await b.newPage();
await page.goto("http://localhost:8099/");
await page.click(".faq__item summary");
await page.waitForTimeout(200);
const open=await page.$eval(".faq__item","e"in{}?0:(e)=>e.hasAttribute("open"));
ok("FAQ accordion opens", open);
await page.close();
// Directions links: iPhone/iPad open Apple Maps in the same tab; Android keeps
// the Google Maps URL and also stays in the same tab so the OS can hand off.
{
  const iphone=await b.newContext({...devices["iPhone 13"]});
  page=await iphone.newPage();
  await page.goto("http://localhost:8099/cities/key-west/bike-man-bike-rentals/",{waitUntil:"load"});
  const iosDirs=await page.$$eval("a[data-directions]",n=>n.map(a=>({href:a.getAttribute("href"),target:a.getAttribute("target"),lat:a.getAttribute("data-lat"),lng:a.getAttribute("data-lng"),name:a.getAttribute("data-name")})));
  ok(`iPhone listing directions open Apple Maps in the same tab (${iosDirs.length} links)${iosDirs[0]?" — "+iosDirs[0].href:""}`,
     iosDirs.length>=4 && iosDirs.every(a=>a.href===`https://maps.apple.com/?daddr=${a.lat},${a.lng}&q=${encodeURIComponent(a.name||"")}` && !a.target));
  await iphone.close();

  const ipad=await b.newContext({
    userAgent:"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    viewport:{width:1024,height:1366},
    hasTouch:true,
  });
  page=await ipad.newPage();
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"platform",{get:()=>"MacIntel"});
    Object.defineProperty(navigator,"maxTouchPoints",{get:()=>5});
  });
  await page.goto("http://localhost:8099/cities/key-west/bike-man-bike-rentals/",{waitUntil:"load"});
  const ipadDirs=await page.$$eval("a[data-directions]",n=>n.map(a=>({href:a.getAttribute("href"),target:a.getAttribute("target")})));
  ok(`iPadOS reporting as Mac with touch opens Apple Maps in the same tab (${ipadDirs.length} links)`,
     ipadDirs.length>=4 && ipadDirs.every(a=>/^https:\/\/maps\.apple\.com\/\?daddr=/.test(a.href||"") && !a.target));
  await ipad.close();

  const android=await b.newContext({...devices["Pixel 7"]});
  page=await android.newPage();
  await page.goto("http://localhost:8099/cities/key-west/bike-man-bike-rentals/",{waitUntil:"load"});
  const andDirs=await page.$$eval("a[data-directions]",n=>n.map(a=>({href:a.getAttribute("href"),target:a.getAttribute("target")})));
  ok(`Android listing directions keep Google Maps and open in the same tab (${andDirs.length} links)`,
     andDirs.length>=4 && andDirs.every(a=>/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/.test(a.href||"") && !a.target));
  await android.close();

  page=await b.newPage();
  await page.goto("http://localhost:8099/cities/key-west/",{waitUntil:"load"});
  const townDirs=await page.$$eval("a[data-directions]",n=>n.length);
  const townGoogle=await page.$$eval("a[data-directions]",n=>n.every(a=>/google\.com\/maps\/dir/.test(a.getAttribute("href")||"")));
  ok(`Key West town page directions links use the shared Google Maps URL (${townDirs})`, townDirs>=2 && townGoogle);
  await page.close();
}

await b.close();server.close();
