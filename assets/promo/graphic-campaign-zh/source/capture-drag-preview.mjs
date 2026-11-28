import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { chromium } from "@playwright/test";

const sourceDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(sourceDirectory, "../../../..");
const hostCssSource = await readFile(
  resolve(repositoryRoot, "tests/visual/host-css.ts"),
  "utf8",
);
const hostCssMatch = hostCssSource.match(
  /export const MIND_BRAID_VISUAL_HOST_CSS = `([\s\S]*?)`;/u,
);
if (hostCssMatch?.[1] === undefined) {
  throw new Error("Could not read the visual host CSS fixture.");
}

const browser = await chromium.launch({
  headless: true,
  args: ["--force-color-profile=srgb", "--font-render-hinting=none"],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 1,
});

await page.setContent('<div id="obmind-visual-root" class="obmind-view"></div>');
await page.addStyleTag({ content: hostCssMatch[1] });
await page.addStyleTag({ path: resolve(repositoryRoot, "styles.css") });
await page.addScriptTag({
  path: resolve(repositoryRoot, "node_modules/.cache/mindbraid-visual/fixture.js"),
});
await page.evaluate(() => {
  const container = document.querySelector("#obmind-visual-root");
  if (!(container instanceof HTMLElement)) {
    throw new Error("Visual fixture root is missing.");
  }
  window.MindBraidVisualFixture.mountVisualFixture(container, {
    colorScheme: "light",
    paletteId: "retro-autumn",
    styleId: "atlas-cards",
  });
});
await page.evaluate(() => window.MindBraidVisualFixture.waitForVisualFixture());

const source = page
  .locator(".obmind-node-content")
  .filter({ hasText: "Keep themes and palettes independent" })
  .first();
const target = page
  .locator(".obmind-node-content")
  .filter({ hasText: "Discover the problem" })
  .first();

const sourceBox = await source.boundingBox();
const targetBox = await target.boundingBox();
if (sourceBox === null || targetBox === null) {
  throw new Error("Could not resolve the drag source or destination bounds.");
}

await page.mouse.move(
  sourceBox.x + sourceBox.width / 2,
  sourceBox.y + sourceBox.height / 2,
);
await page.mouse.down();
await page.mouse.move(
  targetBox.x + targetBox.width / 2,
  targetBox.y + targetBox.height / 2,
  { steps: 36 },
);

await page.locator("#obmind-visual-root").screenshot({
  path: resolve(sourceDirectory, "../04-drag-preview-real.png"),
  animations: "disabled",
});

await page.mouse.up();
await browser.close();
console.log("Captured the real renderer drag preview.");
