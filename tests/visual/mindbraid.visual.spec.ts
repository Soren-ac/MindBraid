import { expect, test, type Page } from "@playwright/test";

import { MIND_BRAID_VISUAL_HOST_CSS } from "./host-css";

type FixtureOptions = {
	readonly colorScheme?: "light" | "dark";
	readonly paletteId?:
		| "colorful"
		| "morandi-mint"
		| "retro-autumn"
		| "song-celadon"
		| "swiss-mono"
		| "linear-dusk"
		| "studio-pastel";
	readonly styleId?:
		| "colorful"
		| "pencil-sketch"
		| "atlas-cards"
		| "editorial-serif"
		| "underline-tree"
		| "linear-wire"
		| "chromatic-type"
		| "sticky-studio";
	readonly useStyleDefaults?: boolean;
	readonly layoutEngineId?: string;
	readonly layoutOrientation?:
		| "left-to-right"
		| "right-to-left"
		| "top-to-bottom"
		| "bottom-to-top";
	readonly documentPreset?: "default" | "multi-branch";
};

type VisualFixtureApi = {
	mountVisualFixture(container: HTMLElement, options?: FixtureOptions): void;
	selectVisualTopic(topic: "productStrategy" | "discoverProblem" | "longTask" | "designMap"): boolean;
	beginEditingVisualTopic(topic: "productStrategy" | "discoverProblem" | "longTask" | "designMap"): boolean;
	collapseVisualTopic(topic: "productStrategy" | "discoverProblem" | "longTask" | "designMap"): boolean;
	showVisualSidebar(tab: "appearance" | "topic" | "layout" | "deck"): boolean;
	showVisualLargeMapGuard(): void;
	startVisualSlideshow(): boolean;
	startVisualPresenter(): boolean;
	advanceVisualSlideshow(): boolean;
	exitVisualSlideshow(): boolean;
	waitForVisualFixture(): Promise<void>;
};

declare global {
	interface Window {
		MindBraidVisualFixture: VisualFixtureApi;
	}
}

const VISUAL_ROOT = "#obmind-visual-root";
const FIXTURE_BUNDLE = "node_modules/.cache/mindbraid-visual/fixture.js";

test.describe("MindBraid visual regression", () => {
	test("renders a light colorful map with wrapped text and task control", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "colorful",
			styleId: "colorful",
		});

		await expect(
			page.locator(".obmind-node-task-checkbox:not([hidden]):not(:disabled)").first(),
		).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"light-colorful-spectrum.png",
		);
	});

	test("renders a dark pencil map with a Morandi palette", async ({ page }) => {
		await mountFixture(page, {
			colorScheme: "dark",
			paletteId: "morandi-mint",
			styleId: "pencil-sketch",
		});

		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"dark-pencil-morandi.png",
		);
	});

	test("renders selected, inline-editing, and collapsed topic states", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "retro-autumn",
			styleId: "atlas-cards",
		});

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.selectVisualTopic("longTask"),
			),
		).toBe(true);
		await page.locator(".obmind-node-selected .obmind-node-content").hover();
		await waitForFixture(page);
		await expect(page.locator(".obmind-node-selected .obmind-node-toggle")).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"selected-long-topic.png",
		);

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.beginEditingVisualTopic("longTask"),
			),
		).toBe(true);
		await expect(page.locator(".obmind-node-editor")).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"inline-topic-editor.png",
		);

		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "retro-autumn",
			styleId: "atlas-cards",
		});
		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.collapseVisualTopic("discoverProblem"),
			),
		).toBe(true);
		await waitForFixture(page);
		await expect(page.locator(".obmind-node-collapsed .obmind-node-toggle")).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"collapsed-disclosure-count.png",
		);
	});

	test("renders the Appearance and Layout inspector panels", async ({ page }) => {
		await mountFixture(page, {
			colorScheme: "dark",
			paletteId: "morandi-mint",
			styleId: "pencil-sketch",
		});

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.showVisualSidebar("appearance"),
			),
		).toBe(true);
		await waitForFixture(page);
		const presetCardBoxes = await page
			.locator(".obmind-preset-card")
			.evaluateAll((elements) =>
				elements.map((element) => element.getBoundingClientRect().height),
			);
		expect(presetCardBoxes.length).toBeGreaterThanOrEqual(4);
		for (const cardHeight of presetCardBoxes) {
			expect(cardHeight).toBeGreaterThanOrEqual(80);
		}
		await expect(page.locator(".obmind-sidebar")).toHaveScreenshot(
			"sidebar-appearance.png",
		);

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.showVisualSidebar("layout"),
			),
		).toBe(true);
		await waitForFixture(page);
		await expect(page.locator(".obmind-sidebar")).toHaveScreenshot(
			"sidebar-layout.png",
		);
	});

	test("renders and explicitly acknowledges the large-map safety notice", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "dark",
			paletteId: "retro-autumn",
			styleId: "atlas-cards",
		});
		await page.evaluate(() => window.MindBraidVisualFixture.showVisualLargeMapGuard());
		await waitForFixture(page);

		const notice = page.locator(".obmind-large-map-notice");
		await expect(notice).toBeVisible();
		await expect(notice).toHaveScreenshot("large-map-protection.png");
		await notice.locator(".obmind-large-map-notice-action").click();
		await expect(notice).toBeHidden();
	});

	test("renders the read-only presentation controls and advances a step", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await mountFixture(page, {
			colorScheme: "dark",
			paletteId: "morandi-mint",
			styleId: "pencil-sketch",
		});
		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.startVisualSlideshow(),
			),
		).toBe(true);
		await waitForFixture(page);
		await expect(page.locator(".obmind-presentation-dock")).toBeVisible();
		await expect(page.locator(".obmind-slideshow-controls")).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"presentation-overview-controls.png",
		);

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.advanceVisualSlideshow(),
			),
		).toBe(true);
		await waitForFixture(page);
		await expect(page.locator(".obmind-slideshow-progress")).toContainText(
			"Step 2 of",
		);
		await expect(page.locator(".obmind-slideshow-breadcrumb")).toBeVisible();
		await expect(
			page.locator(".obmind-node.obmind-node-slideshow-focused").first(),
		).toBeVisible();
		await expect(
			page.locator(".obmind-node.obmind-node-slideshow-dimmed").first(),
		).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"presentation-branch-controls.png",
		);
		await page.evaluate(() => window.MindBraidVisualFixture.exitVisualSlideshow());
		await waitForFixture(page);
		await expect(page.locator(".obmind-slideshow-controls")).toBeHidden();
	});

	test("renders the authored presenter speaker panel, notes, and spotlight", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await mountFixture(page, {
			colorScheme: "dark",
			paletteId: "morandi-mint",
			styleId: "pencil-sketch",
		});

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.startVisualPresenter(),
			),
		).toBe(true);
		await waitForFixture(page);

		await expect(page.locator(".obmind-presenter-controls")).toBeVisible();
		await expect(page.locator(".obmind-presenter-speaker-panel")).toBeVisible();
		const presenterTitles = page.locator(".obmind-presenter-page-title");
		await expect(presenterTitles.first()).toContainText(
			"Product strategy overview",
		);
		await expect(presenterTitles.nth(1)).toBeVisible();
		await expect(page.locator(".obmind-presenter-page-notes").first()).toContainText(
			"Frame the outcome",
		);
		await expect(page.locator(".obmind-presenter-spotlight")).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"presentation-speaker-spotlight.png",
		);
	});

	test("renders the authored Deck list and selected page editor", async ({ page }) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "retro-autumn",
			styleId: "atlas-cards",
		});

		expect(
			await page.evaluate(() =>
				window.MindBraidVisualFixture.showVisualSidebar("deck"),
			),
		).toBe(true);
		await waitForFixture(page);

		const sidebar = page.locator(".obmind-sidebar");
		await expect(page.locator(".obmind-deck-slide-list")).toBeVisible();
		await expect(
			page.locator(".obmind-deck-slide-list [data-obmind-deck-slide-id]"),
		).toHaveCount(3);
		await expect(page.locator(".obmind-deck-editor")).toContainText(
			"Discover the problem",
		);
		await expect(sidebar).toHaveScreenshot("sidebar-presentation-deck-list.png");

		await page.locator(".obmind-sidebar-scroll").evaluate((element) => {
			element.scrollTop = element.scrollHeight;
		});
		await waitForFixture(page);
		await expect(page.locator(".obmind-deck-settings")).toBeVisible();
		await expect(sidebar).toHaveScreenshot(
			"sidebar-presentation-deck-editor-settings.png",
		);
	});

	test("shows visible selection rings when marquee-selecting borderless topics", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "colorful",
			styleId: "colorful",
		});

		const borderlessNode = page
			.locator('.obmind-node[data-obmind-node-shape="none"]')
			.last();
		await expect(borderlessNode).toBeVisible();
		const box = await borderlessNode.boundingBox();
		if (box === null) {
			throw new Error("Expected visible borderless node bounding box.");
		}
		const startPoint = await page.evaluate(
			({ x, y, width, height }) => {
				const candidates = [
					{ x: x + width + 18, y: y + height + 18 },
					{ x: x + width + 18, y: y - 18 },
					{ x: x - 18, y: y + height + 18 },
				];
				for (const point of candidates) {
					const hit = document.elementFromPoint(point.x, point.y);
					if (hit?.closest(".obmind-node") === null) {
						return point;
					}
				}
				return { x: x + width + 18, y: y + height + 18 };
			},
			box,
		);

		await page.mouse.move(startPoint.x, startPoint.y);
		await page.mouse.down();
		await page.mouse.move(box.x - 8, box.y - 8, { steps: 6 });

		const previewContent = page
			.locator(
				'.obmind-node[data-obmind-node-shape="none"].obmind-node-marquee-preview .obmind-node-content',
			)
			.first();
		await expect(previewContent).toBeVisible();
		const previewStyle = await previewContent.evaluate((element) => {
			const computed = window.getComputedStyle(element);
			return {
				boxShadow: computed.boxShadow,
				backgroundColor: computed.backgroundColor,
			};
		});
		expect(previewStyle.boxShadow).not.toBe("none");
		expect(previewStyle.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");

		await page.mouse.up();
		await waitForFixture(page);

		await expect(page.locator(".obmind-node-marquee-preview")).toHaveCount(0);
		const selectedContent = page
			.locator(
				'.obmind-node[data-obmind-node-shape="none"].obmind-node-selected .obmind-node-content',
			)
			.first();
		await expect(selectedContent).toBeVisible();
		const selectedStyle = await selectedContent.evaluate((element) => {
			const computed = window.getComputedStyle(element);
			return {
				boxShadow: computed.boxShadow,
				backgroundColor: computed.backgroundColor,
			};
		});
		expect(selectedStyle.boxShadow).not.toBe("none");
		expect(selectedStyle.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");

		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"marquee-selected-borderless.png",
		);
	});

	test("renders Editorial Serif with Song Celadon in light mode", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "song-celadon",
			styleId: "editorial-serif",
			useStyleDefaults: true,
		});

		await expect(
			page.locator(".obmind-renderer[data-obmind-canvas-effect='paper-grain']"),
		).toBeVisible();
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"light-editorial-serif-celadon.png",
		);
	});

	test("renders Sticky Studio with Studio Pastel and dashed branches", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "studio-pastel",
			styleId: "sticky-studio",
			useStyleDefaults: true,
		});

		const firstEdgeDashArray = await page
			.locator(".obmind-edge")
			.first()
			.evaluate((element) => window.getComputedStyle(element).strokeDasharray);
		expect(firstEdgeDashArray).not.toBe("none");
		expect(firstEdgeDashArray).not.toBe("");
		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"light-sticky-studio-pastel.png",
		);
	});

	test("renders Org chart layout cleanly in light mode", async ({ page }) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "colorful",
			styleId: "atlas-cards",
			layoutEngineId: "org-chart",
			layoutOrientation: "top-to-bottom",
		});

		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"layout-org-chart.png",
		);
	});

	test("renders Fishbone layout cleanly in light mode", async ({ page }) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "retro-autumn",
			styleId: "colorful",
			layoutEngineId: "fishbone",
			layoutOrientation: "left-to-right",
			documentPreset: "multi-branch",
		});

		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"layout-fishbone.png",
		);
	});

	test("renders Timeline layout cleanly in light mode", async ({ page }) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "linear-dusk",
			styleId: "linear-wire",
			layoutEngineId: "timeline",
			layoutOrientation: "left-to-right",
			documentPreset: "multi-branch",
		});

		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"layout-timeline.png",
		);
	});

	test("renders Outline brace-tree layout cleanly in light mode", async ({
		page,
	}) => {
		await mountFixture(page, {
			colorScheme: "light",
			paletteId: "morandi-mint",
			styleId: "underline-tree",
			layoutEngineId: "brace-tree",
			layoutOrientation: "left-to-right",
		});

		await expect(page.locator(VISUAL_ROOT)).toHaveScreenshot(
			"layout-brace-tree.png",
		);
	});
});

async function mountFixture(page: Page, options: FixtureOptions): Promise<void> {
	await page.setContent('<div id="obmind-visual-root" class="obmind-view"></div>');
	await page.addStyleTag({ content: MIND_BRAID_VISUAL_HOST_CSS });
	await page.addStyleTag({ path: "styles.css" });
	await page.addScriptTag({ path: FIXTURE_BUNDLE });
	await page.evaluate((fixtureOptions) => {
		const container = document.querySelector<HTMLElement>("#obmind-visual-root");
		if (container === null) {
			throw new Error("Visual fixture root is missing.");
		}
		window.MindBraidVisualFixture.mountVisualFixture(container, fixtureOptions);
	}, options);
	await waitForFixture(page);
}

async function waitForFixture(page: Page): Promise<void> {
	await page.evaluate(() => window.MindBraidVisualFixture.waitForVisualFixture());
}
