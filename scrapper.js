// package.json -> { "type": "module" }
// npm i puppeteer fs-extra node-fetch
// If you're on Node 18+, you can remove node-fetch and use global fetch.

import puppeteer from "puppeteer";
import fs from "fs-extra";
import fetch from "node-fetch";
import path from "path";
import os from "os";

// ---------- helpers ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sanitize(name) {
  return name
    .trim()
    .replace(/[<>:"/\\|?*]+/g, "_")
    .replace(/\s+/g, " ")
    .slice(0, 180); // keep paths sane
}

function toAbsolute(href, base) {
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

function extFromContentType(ct) {
  if (!ct) return "";
  if (ct.includes("jpeg")) return ".jpg";
  if (ct.includes("png")) return ".png";
  if (ct.includes("webp")) return ".webp";
  if (ct.includes("gif")) return ".gif";
  return "";
}

async function downloadTo(filePath, url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const contentType = res.headers.get("content-type") || "";
  let ext = path.extname(new URL(url).pathname);
  if (!ext || ext === ".") ext = extFromContentType(contentType) || ".bin";
  const fp = filePath + ext;
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(fp, buf);
  return fp;
}

// Extract the real image URL accounting for lazy-load attributes
function pickImageUrlFromImgEl(img) {
  const pick = (...names) =>
    names.map((n) => img.getAttribute(n)).find(Boolean);
  return (
    img.src ||
    pick("data-src", "data-image", "data-orig-src", "data-lazy", "data-original")
  );
}

// ---------- scraping ----------
async function collectProductUrls(page, categoryUrl) {
  await page.goto(categoryUrl, { waitUntil: "networkidle2", timeout: 60_000 });

  // Some Weebly grids lazy-load — scroll to bottom a couple of times
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(800);
  }

  await page.waitForSelector(
    "#wsite-com-category-product-group a.wsite-com-link.wsite-com-category-product-link",
    { timeout: 30_000 }
  );

  const hrefs = await page.$$eval(
    "#wsite-com-category-product-group a.wsite-com-link.wsite-com-category-product-link",
    (as) => as.map((a) => a.getAttribute("href")).filter(Boolean)
  );

  const absolute = hrefs
    .map((h) => toAbsolute(h, categoryUrl))
    .filter(Boolean);

  // De-duplicate while preserving order
  const seen = new Set();
  const unique = [];
  for (const u of absolute) {
    if (!seen.has(u)) {
      seen.add(u);
      unique.push(u);
    }
  }
  return unique;
}

async function run() {
  const categoryUrl = "https://www.example.com/store/c4/Fabrics.html";

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      // Helpful in some CI/macOS contexts
      "--no-sandbox",
      "--disable-setuid-sandbox",
    ],
  });
  const page = await browser.newPage();

  // A realistic UA sometimes avoids being served reduced markup
  await page.setUserAgent(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
  );

  const productUrls = await collectProductUrls(page, categoryUrl);
  console.log(`Found ${productUrls.length} product URL(s).`);

  // Process products one by one (you can batch with Promise pools if desired)
  // save the product urls to a file
  fs.writeFileSync("Grasscloths.txt", productUrls.join("\n"));

  await browser.close();
  console.log("\nDone.");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});