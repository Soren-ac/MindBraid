import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const sourceDirectory = dirname(fileURLToPath(import.meta.url));
const outputDirectory = resolve(sourceDirectory, "..");
const htmlPath = join(sourceDirectory, "index.html");

await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1242, height: 1656 },
  deviceScaleFactor: 1,
});

await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
await page.evaluate(async () => {
  await document.fonts.ready;
  const images = Array.from(document.images);
  await Promise.all(images.map((image) => image.complete
    ? Promise.resolve()
    : new Promise((resolveImage) => {
      image.addEventListener("load", resolveImage, { once: true });
      image.addEventListener("error", resolveImage, { once: true });
    })));
});

const cards = page.locator(".promo-card");
const cardCount = await cards.count();

for (let index = 0; index < cardCount; index += 1) {
  const card = cards.nth(index);
  const name = await card.getAttribute("data-name");
  if (name === null) {
    throw new Error(`Card ${index + 1} has no data-name.`);
  }
  await card.screenshot({
    path: join(outputDirectory, `${name}.png`),
    animations: "disabled",
  });
}

await browser.close();
console.log(`Rendered ${cardCount} cards to ${outputDirectory}`);
