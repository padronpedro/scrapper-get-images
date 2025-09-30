// package.json -> { "type": "module" }
// npm install puppeteer fs-extra node-fetch

import puppeteer from "puppeteer";
import fs from "fs-extra";
import fetch from "node-fetch";
import path from "path";

const folderName = "Wallpapers";

async function run(url) {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  // A realistic UA helps with some CDNs
  const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";
  await page.setUserAgent(UA);

  await page.goto(url, { waitUntil: "networkidle2", timeout: 60_000 });

  // Get product name
  const productName = await page.$eval("#wsite-com-product-title", (el) => el.textContent.trim());

  // Make a safe folder name
  const safeName = productName.replace(/[<>:"/\\|?*]+/g, "_");
  const folderPath = path.join(process.cwd(), `/${folderName}/${safeName}`);
  await fs.ensureDir(folderPath);

  // Wait for images
  await page.waitForSelector("div.wslide-slides img", { timeout: 30_000 });

  // Get image URLs (handle lazy load attrs)
  const imageUrls = await page.$$eval("div.wslide-slides img", (imgs) =>
    imgs.map((img) => {
      return (
        img.src ||
        img.getAttribute("data-src") ||
        img.getAttribute("data-image") ||
        img.getAttribute("data-orig-src") ||
        img.getAttribute("data-lazy") ||
        img.getAttribute("data-original")
      );
    }).filter(Boolean)
  );

  console.log(`Downloading ${imageUrls.length} images for "${productName}"...`);

  const cookies = await page.cookies();
  const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join("; ");
  const pageUrl = page.url();
  // Headers to mimic a browser request from that product page
  const dlHeaders = {
    "User-Agent": UA,
    "Referer": pageUrl,
    "Cookie": cookieHeader,
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
  };

  // Download each image
  for (let i = 0; i < imageUrls.length; i++) {
    const url = imageUrls[i];
    const filePath = path.join(folderPath, `image_${i + 1}${path.extname(new URL(url).pathname)}`);
    try {
      const saved = await downloadWithHeaders(url, filePath, dlHeaders);
      if (saved) {
        console.log(`  ✓ Saved ${saved}`);
        // success++;
      }
    } catch (e) {
      console.warn(`  ✖ Failed ${url}: ${e.message}`);
    }
    // brief pause to be polite
    setTimeout(() => { }, 150);
  }

  await browser.close();
}

async function downloadWithHeaders(url, fileBasePath, headers) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    console.warn(`  ✖ HTTP ${res.status} for ${url}`);
    return null;
  }

  // Read as arrayBuffer so we can detect empties
  const ab = await res.arrayBuffer();
  if (ab.byteLength === 0) {
    console.warn(`  ✖ Empty body for ${url}`);
    return null;
  }

  // Decide extension: URL path first, then content-type
  let ext = "";
  try {
    const u = new URL(url);
    ext = path.extname(u.pathname);
  } catch { /* ignore */ }
  if (!ext) {
    const ct = res.headers.get("content-type") || "";
    ext = pickExtFromContentType(ct) || ".bin";
  }

  const outPath = `${fileBasePath}`;
  await fs.writeFile(outPath, Buffer.from(ab));
  return outPath;
}


// read the file productUrls.txt and for each line, run the run function
const productUrls = fs.readFileSync(`${folderName}.txt`, "utf8").split("\n");
for (const url of productUrls) {
  await run(url);
}
