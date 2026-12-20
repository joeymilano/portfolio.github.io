import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const origin = "https://joeyzhao.cc";
const failures = [];

const casePages = [
  "borrowedlight.html",
  "yao.html",
  "billvampire.html",
  "collov.html",
  "cryptocopilot.html",
  "ctrip.html",
  "pleasurecontract.html",
  "signals.html",
  "signals-ai.html",
  "signals-lineage.html",
  "unifyux.html",
  "weneed.html",
];

const articleSlugs = [
  "chemdraw-sally-evans",
  "ai4s-drug-discovery-rentosertib",
  "neon-dream-ai-music-notes",
  "silk-circuit-ai-music-notes",
  "seven-eleven-layout-psychology",
  "starbucks-cup-perceived-value",
  "casino-design-four-traps",
  "ikea-one-way-layout",
  "apple-store-invisible-door",
  "ai-designers-cannot-only-sell-screens",
  "mcdonalds-seating-business-tradeoffs",
  "finfold-one-brief-eleven-platforms",
  "elevator-mirrors-four-problems",
  "portfolio-as-evidence",
];

const intentionallyNonIndexablePages = [
  "yiyuduochi.html",
  "writing/repurpose-one-brief-eleven-platforms.html",
  "en/writing/repurpose-one-brief-eleven-platforms.html",
  "vw-id-aura/model-test.html",
];

function publicUrlForFile(file) {
  if (file === "index.html") return `${origin}/`;
  return `${origin}/${file.replace(/(?:^|\/)index\.html$/, "").replace(/\.html$/, "")}`;
}

const publicPages = [
  { file: "tesserax/index.html", url: `${origin}/tesserax/`, lang: "zh-CN", schema: "CreativeWork", alternate: `${origin}/en/tesserax/` },
  { file: "en/tesserax/index.html", url: `${origin}/en/tesserax/`, lang: "en", schema: "CreativeWork", alternate: `${origin}/tesserax/` },
  { file: "elf-echo/index.html", url: `${origin}/elf-echo/`, lang: "en", schema: "CreativeWork" },
  { file: "index.html", url: `${origin}/`, lang: "en", schema: "Person" },
  { file: "explore/index.html", url: `${origin}/explore/`, lang: "en", schema: "ProfilePage" },
  ...casePages.map((file) => ({
    file,
    url: publicUrlForFile(file),
    lang: "en",
    schema: "CreativeWork",
  })),
  { file: "delivery-chaos.html", url: `${origin}/delivery-chaos`, lang: "zh-CN", schema: "CreativeWork", alternate: `${origin}/en/delivery-chaos`, defaultAlternate: `${origin}/delivery-chaos` },
  { file: "en/delivery-chaos.html", url: `${origin}/en/delivery-chaos`, lang: "en", schema: "CreativeWork", alternate: `${origin}/delivery-chaos`, defaultAlternate: `${origin}/delivery-chaos` },
  { file: "missionget-glasses.html", url: `${origin}/missionget-glasses`, lang: "zh-CN", schema: "CreativeWork", alternate: `${origin}/en/missionget-glasses`, defaultAlternate: `${origin}/missionget-glasses` },
  { file: "en/missionget-glasses.html", url: `${origin}/en/missionget-glasses`, lang: "en", schema: "CreativeWork", alternate: `${origin}/missionget-glasses`, defaultAlternate: `${origin}/missionget-glasses` },
  { file: "finfold.html", url: `${origin}/finfold`, lang: "zh-CN", schema: "CreativeWork", alternate: `${origin}/en/finfold`, defaultAlternate: `${origin}/finfold` },
  { file: "en/finfold.html", url: `${origin}/en/finfold`, lang: "en", schema: "CreativeWork", alternate: `${origin}/finfold`, defaultAlternate: `${origin}/finfold` },
  {
    file: "vw-id-aura/index.html",
    url: `${origin}/vw-id-aura/`,
    lang: "en",
    schema: "CreativeWork",
  },
  {
    file: "writing/index.html",
    url: `${origin}/writing/`,
    lang: "zh-CN",
    schema: "CollectionPage",
    alternate: `${origin}/en/writing/`,
  },
  {
    file: "en/writing/index.html",
    url: `${origin}/en/writing/`,
    lang: "en",
    schema: "CollectionPage",
    alternate: `${origin}/writing/`,
  },
  ...articleSlugs.flatMap((slug) => [
    {
      file: `writing/${slug}.html`,
      url: `${origin}/writing/${slug}`,
      lang: "zh-CN",
      schema: "BlogPosting",
      alternate: `${origin}/en/writing/${slug}`,
    },
    {
      file: `en/writing/${slug}.html`,
      url: `${origin}/en/writing/${slug}`,
      lang: "en",
      schema: "BlogPosting",
      alternate: `${origin}/writing/${slug}`,
    },
  ]),
];

function read(relativePath) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    failures.push(`Missing ${relativePath}`);
    return "";
  }
  return fs.readFileSync(absolutePath, "utf8");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function requirePattern(content, pattern, label, file) {
  if (!pattern.test(content)) failures.push(`${file}: missing ${label}`);
}

function extractMetaDescription(html) {
  const match = html.match(
    /<meta\s+name="description"\s+content="([^"]*)"\s*\/?>/i,
  );
  return match?.[1] ?? null;
}

function parseJsonLd(html, file) {
  const blocks = [];
  for (const match of html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch (error) {
      failures.push(`${file}: invalid JSON-LD (${error.message})`);
    }
  }
  return blocks.flatMap((block) => (Array.isArray(block) ? block : [block]));
}

function schemaContainsType(value, expectedType) {
  if (!value || typeof value !== "object") return false;
  if (value["@type"] === expectedType) return true;
  if (Array.isArray(value["@graph"])) {
    return value["@graph"].some((entry) => schemaContainsType(entry, expectedType));
  }
  return false;
}

function schemaContainsUrl(value, expectedUrl) {
  if (!value || typeof value !== "object") return false;
  if (
    value.url === expectedUrl ||
    value["@id"] === expectedUrl ||
    value.mainEntityOfPage === expectedUrl ||
    value.mainEntityOfPage?.["@id"] === expectedUrl
  ) {
    return true;
  }
  return Object.values(value).some((entry) => {
    if (Array.isArray(entry)) {
      return entry.some((item) => schemaContainsUrl(item, expectedUrl));
    }
    return schemaContainsUrl(entry, expectedUrl);
  });
}

function localReferenceExists(target, htmlFile) {
  if (/^(?:https?:|mailto:|tel:|data:|#|\/\/)/.test(target)) return true;
  const cleanTarget = decodeURIComponent(target.split("#")[0].split("?")[0]);
  if (!cleanTarget) return true;
  const resolved = cleanTarget.startsWith("/")
    ? path.join(root, cleanTarget.slice(1))
    : path.resolve(root, path.dirname(htmlFile), cleanTarget);
  return fs.existsSync(resolved) || (!path.extname(cleanTarget) && fs.existsSync(`${resolved}.html`));
}

function validateLocalReferences(html, file) {
  for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    if (!localReferenceExists(match[1], file)) {
      failures.push(`${file}: missing local reference ${match[1]}`);
    }
  }
}

function validateAbsoluteSiteAssets(html, file) {
  for (const match of html.matchAll(/https:\/\/joeyzhao\.cc\/([^"'<>\s?#]+(?:\?[^"'<>\s]*)?)/g)) {
    const assetPath = decodeURIComponent(match[1].split("?")[0]);
    if (!assetPath || assetPath.endsWith("/")) continue;
    const resolved = path.join(root, assetPath);
    if (!fs.existsSync(resolved) && (path.extname(assetPath) || !fs.existsSync(`${resolved}.html`))) {
      failures.push(`${file}: missing site asset https://joeyzhao.cc/${assetPath}`);
    }
  }
}

const sitemap = read("sitemap.xml");
if (/<\/(?:url|loc|lastmod|changefreq|priority)>\s*[^<\s]/.test(sitemap)) {
  failures.push("sitemap.xml: unexpected text between sitemap elements");
}
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const sitemapUrls = new Set(locations);
if (sitemapUrls.size !== locations.length) failures.push("sitemap.xml: duplicate URL");
const textMap = locations.join("\n") + "\n";
const writeTextMap = process.argv.includes("--write-text-sitemap");
if (!writeTextMap && read("sitemap.txt").replace(/\r\n/g, "\n") !== textMap) {
  failures.push("sitemap.txt: run npm run validate:seo -- --write-text-sitemap after changing sitemap URLs");
}

const validatedUrls = new Set(publicPages.map((page) => page.url));
for (const url of sitemapUrls) {
  if (!validatedUrls.has(url)) failures.push(`sitemap.xml: no SEO validation coverage for ${url}`);
}

for (const page of publicPages) {
  const html = read(page.file);
  if (!html) continue;
  if (/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*\b(?:noindex|nofollow|none)\b/i.test(html)) {
    failures.push(`${page.file}: public page blocks indexing or link discovery`);
  }
  if (page.file === "explore/index.html") {
    requirePattern(html, /<h1[ >][\s\S]*?Joey Zhao[\s\S]*?<\/h1>/i, "crawlable identity heading", page.file);
    for (const target of ["/finfold", "/signals", "/collov", "/unifyux", "/writing/", "/en/writing/"]) {
      requirePattern(html, new RegExp(`<a[^>]+href=["']${escapeRegex(target)}["']`, "i"), `static discovery link ${target}`, page.file);
    }
  }

  requirePattern(
    html,
    /<script[^>]+src=["']https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-M8F4G6B3C6["'][^>]*><\/script>/i,
    "official GA4 loader",
    page.file,
  );
  requirePattern(
    html,
    /productionHosts\.includes\(window\.location\.hostname\)[\s\S]*?gtag\(["']config["'],\s*["']G-M8F4G6B3C6["']\)/i,
    "production-only GA4 configuration",
    page.file,
  );

  requirePattern(
    html,
    new RegExp(`<html[^>]+lang=["']${escapeRegex(page.lang)}["']`, "i"),
    `html lang="${page.lang}"`,
    page.file,
  );
  requirePattern(html, /<title>[^<]{25,}<\/title>/i, "descriptive title", page.file);
  if (/<img[^>]+src=["']\s*["']/i.test(html)) {
    failures.push(`${page.file}: image has an empty src attribute`);
  }

  const description = extractMetaDescription(html);
  if (description === null) {
    failures.push(`${page.file}: missing or malformed meta description`);
  } else {
    const minimumDescriptionLength = page.lang === "zh-CN" ? 60 : 100;
    if ([...description].length < minimumDescriptionLength) {
      failures.push(
        `${page.file}: meta description is too short (${[...description].length}; minimum ${minimumDescriptionLength})`,
      );
    }
  }
  requirePattern(
    html,
    new RegExp(
      `<link[^>]+rel=["']canonical["'][^>]+href=["']${escapeRegex(page.url)}["']`,
      "i",
    ),
    `self canonical ${page.url}`,
    page.file,
  );
  requirePattern(
    html,
    /<meta[^>]+property=["']og:image["'][^>]+content=["']https:\/\/joeyzhao\.cc\/[^"']+["']/i,
    "absolute Open Graph image",
    page.file,
  );
  requirePattern(
    html,
    /<meta[^>]+name=["']twitter:card["'][^>]+content=["']summary_large_image["']/i,
    "Twitter large-image card",
    page.file,
  );

  const jsonLd = parseJsonLd(html, page.file);
  if (!jsonLd.some((block) => schemaContainsType(block, page.schema))) {
    failures.push(`${page.file}: missing ${page.schema} JSON-LD`);
  }
  if (!jsonLd.some((block) => schemaContainsUrl(block, page.url))) {
    failures.push(`${page.file}: JSON-LD does not identify canonical URL ${page.url}`);
  }

  if (page.schema === "CreativeWork") {
    requirePattern(html, /<h1(?:\s[^>]*)?>[\s\S]*?<\/h1>/i, "primary h1", page.file);
  }

  validateAbsoluteSiteAssets(html, page.file);

  if (page.alternate) {
    const ownChinese =
      page.lang === "zh-CN" ? page.url : page.alternate;
    const ownEnglish =
      page.lang === "en" ? page.url : page.alternate;
    requirePattern(
      html,
      new RegExp(
        `<link[^>]+rel=["']alternate["'][^>]+hreflang=["']zh-CN["'][^>]+href=["']${escapeRegex(ownChinese)}["']`,
        "i",
      ),
      "zh-CN hreflang",
      page.file,
    );
    requirePattern(
      html,
      new RegExp(
        `<link[^>]+rel=["']alternate["'][^>]+hreflang=["']en["'][^>]+href=["']${escapeRegex(ownEnglish)}["']`,
        "i",
      ),
      "English hreflang",
      page.file,
    );
    requirePattern(
      html,
      new RegExp(
        `<link[^>]+rel=["']alternate["'][^>]+hreflang=["']x-default["'][^>]+href=["']${escapeRegex(page.defaultAlternate || ownEnglish)}["']`,
        "i",
      ),
      "x-default hreflang",
      page.file,
    );
    requirePattern(
      html,
      new RegExp(
        `<a[^>]+href=["'][^"']*${escapeRegex(
          new URL(page.alternate).pathname,
        )}["'][^>]*>`,
        "i",
      ),
      "crawlable language link",
      page.file,
    );
  }

  if (!sitemapUrls.has(page.url)) {
    failures.push(`sitemap.xml: missing ${page.url}`);
  }
  validateLocalReferences(html, page.file);
}

for (const file of intentionallyNonIndexablePages) {
  const html = read(file);
  requirePattern(
    html,
    /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex[^"']*["']/i,
    "noindex directive",
    file,
  );
}

const robots = read("robots.txt");
const home = read("index.html");
const signalsCaseStudy = read("signals.html");
const baiduVerificationFile = read("baidu_verify_codeva-jgksB88SjU.html");
const faviconPath = path.join(root, "favicon.ico");
if (!fs.existsSync(faviconPath) || fs.statSync(faviconPath).size === 0) {
  failures.push("favicon.ico: missing root search-result favicon");
}
requirePattern(
  robots,
  /User-agent:\s*OAI-SearchBot[\s\S]*?Allow:\s*\//i,
  "explicit OAI-SearchBot allow rule",
  "robots.txt",
);
requirePattern(
  robots,
  /User-agent:\s*Baiduspider[\s\S]*?Allow:\s*\//i,
  "explicit Baiduspider allow rule",
  "robots.txt",
);
requirePattern(
  home,
  /<title>Joey Zhao\s*\|[^<]+<\/title>/i,
  "brand-first homepage title",
  "index.html",
);
requirePattern(
  home,
  /<meta[^>]+name=["']baidu-site-verification["'][^>]+content=["']codeva-HguMyGP5v2["']/i,
  "Baidu site verification tag",
  "index.html",
);
if (baiduVerificationFile.trim() !== "7d04c964252bfc06f467e1ac64e91bf8") {
  failures.push("baidu_verify_codeva-jgksB88SjU.html: invalid verification token");
}
requirePattern(
  signalsCaseStudy,
  /<title>Signals — Scientific AI & Lineage Design\s*\|\s*Joey Zhao<\/title>/i,
  "search-intent-aligned Signals title",
  "signals.html",
);

const indexNowKeyFiles = fs.readdirSync(root).filter((file) => {
  if (!/^[A-Za-z0-9-]{8,128}\.txt$/.test(file)) return false;
  const key = path.basename(file, ".txt");
  return read(file).trim() === key;
});
if (indexNowKeyFiles.length !== 1) {
  failures.push(
    `IndexNow: expected one valid ownership key file, found ${indexNowKeyFiles.length}`,
  );
}

const indexNowScript = read("scripts/submit-indexnow.mjs");
requirePattern(
  indexNowScript,
  /https:\/\/api\.indexnow\.org\/indexnow/,
  "IndexNow endpoint",
  "scripts/submit-indexnow.mjs",
);
if (indexNowKeyFiles[0]) {
  requirePattern(
    indexNowScript,
    new RegExp(escapeRegex(path.basename(indexNowKeyFiles[0], ".txt"))),
    "published ownership key",
    "scripts/submit-indexnow.mjs",
  );
}
requirePattern(
  robots,
  /Sitemap:\s*https:\/\/joeyzhao\.cc\/sitemap\.xml/i,
  "sitemap declaration",
  "robots.txt",
);

requirePattern(robots, /^Sitemap: https:\/\/joeyzhao\.cc\/sitemap\.txt$/m, "text sitemap", "robots.txt");

const llms = read("llms.txt");
requirePattern(llms, /^# Joey Zhao/m, "site identity heading", "llms.txt");
requirePattern(
  llms,
  /https:\/\/joeyzhao\.cc\/writing\//,
  "Chinese Writing hub",
  "llms.txt",
);
requirePattern(
  llms,
  /https:\/\/joeyzhao\.cc\/en\/writing\//,
  "English Writing hub",
  "llms.txt",
);

const feed = read("feed.xml");
for (const slug of articleSlugs) {
  const url = `${origin}/writing/${slug}`;
  if (!llms.includes(origin + "/en/writing/" + slug)) failures.push("llms.txt: missing English article " + slug);
  if (!feed.includes(url)) failures.push(`feed.xml: missing ${url}`);
}

for (const url of sitemapUrls) {
  if (url.endsWith(".html")) failures.push(`sitemap.xml: non-canonical .html URL ${url}`);
}

if (failures.length) {
  console.error(`SEO validation failed (${failures.length}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

if (writeTextMap) fs.writeFileSync(path.join(root, "sitemap.txt"), textMap);

console.log(
  `SEO validation passed: ${publicPages.length} public pages, ${articleSlugs.length} bilingual article pairs.`,
);
