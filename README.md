# scrapper get images from URL

A Node.js scraper built with [Puppeteer](https://pptr.dev/) that downloads product image galleries from Weebly-based online stores (like [charlesvoysey.com](https://www.charlesvoysey.com)).

The script automates:
1. Scraping **all product URLs** from a category page.
2. Visiting each product page.
3. Extracting the product title and downloading all images from the slideshow gallery.
4. Saving images into a dedicated folder named after the product.

---

## ✨ Features

- **Automatic product discovery** – crawls category pages for all product links.
- **Folder organization** – each product has its own folder named after its title.
- **Lazy-load support** – scrolls and waits for images to load before downloading.
- **Robust downloads** – saves only non-empty files with correct extensions.
- **Custom headers** – mimics browser requests to bypass hotlink protection.
- **Configurable** – easily adjust category URLs, timeouts, and output directories.

---

## 🚀 Getting Started

### Prerequisites
- Node.js **18+** (recommended)
- npm or yarn

### Installation
```bash
git clone https://github.com/<your-username>/scrapper-get-images.git
cd scrapper-get-images
npm install
```

## Usage

Update the CATEGORY_URL in the script (or pass it as an argument), then run:

```bash
node scrape.js
```

The script will:
-	Fetch all product links from the category page.
-	Visit each product page.
-	Download the images into a folder named after the product (e.g., Bird_&_Butterfly_Wallpaper/).

