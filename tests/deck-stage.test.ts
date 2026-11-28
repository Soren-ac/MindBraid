import { describe, expect, it } from "vitest";

import type { MindMapExportScene } from "../src/export/types";
import {
	createMindMapDeckStageScene,
	resolveMindMapDeckAspectRatio,
} from "../src/slideshow/deck-stage";

const scene: MindMapExportScene = {
	sourcePath: "Deck.md",
	sourceRevision: "r1",
	presentationRevision: 1,
	scope: "full-map",
	bounds: { x: 10, y: 20, width: 400, height: 300 },
	backgroundColor: "#000000",
	canvasTexture: null,
	primitives: [],
	nodeShapes: [],
};

describe("presentation stage composition", () => {
	it("expands around the scene center to an exact aspect ratio", () => {
		const stage = createMindMapDeckStageScene(scene, {
			aspectRatio: "16:9",
			chromeTheme: "light",
			hostColorScheme: "dark",
			padding: 40,
		});
		expect(stage.bounds.width / stage.bounds.height).toBeCloseTo(16 / 9, 10);
		expect(stage.bounds.x + stage.bounds.width / 2).toBe(
			scene.bounds.x + scene.bounds.width / 2,
		);
		expect(stage.backgroundColor).toBe("#f7f7f5");
		expect(scene.bounds).toEqual({ x: 10, y: 20, width: 400, height: 300 });
	});

	it("keeps automatic stages content-sized and resolves every built-in ratio", () => {
		const automatic = createMindMapDeckStageScene(scene, {
			aspectRatio: "auto",
			chromeTheme: "auto",
			hostColorScheme: "dark",
			padding: 20,
		});
		expect(automatic.bounds).toMatchObject({ width: 440, height: 340 });
		expect(automatic.backgroundColor).toBe("#171717");
		expect(resolveMindMapDeckAspectRatio("16:10")).toBe(1.6);
		expect(resolveMindMapDeckAspectRatio("4:3")).toBeCloseTo(4 / 3);
		expect(resolveMindMapDeckAspectRatio("1:1")).toBe(1);
	});

	it("places content against the requested camera-aligned stage edge", () => {
		const topLeft = createMindMapDeckStageScene(scene, {
			aspectRatio: "16:9",
			chromeTheme: "auto",
			hostColorScheme: "light",
			padding: 24,
			alignment: "top-left",
		});
		expect(topLeft.bounds.x).toBe(scene.bounds.x - 24);
		expect(topLeft.bounds.y).toBe(scene.bounds.y - 24);

		const bottomRight = createMindMapDeckStageScene(scene, {
			aspectRatio: "16:9",
			chromeTheme: "auto",
			hostColorScheme: "light",
			padding: 24,
			alignment: "bottom-right",
		});
		expect(bottomRight.bounds.x + bottomRight.bounds.width).toBe(
			scene.bounds.x + scene.bounds.width + 24,
		);
		expect(bottomRight.bounds.y + bottomRight.bounds.height).toBe(
			scene.bounds.y + scene.bounds.height + 24,
		);
	});

	it("rejects unbounded padding", () => {
		expect(() =>
			createMindMapDeckStageScene(scene, {
				aspectRatio: "16:9",
				chromeTheme: "minimal",
				hostColorScheme: "light",
				padding: Number.POSITIVE_INFINITY,
			}),
		).toThrow(RangeError);
	});
});
