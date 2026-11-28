import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import {
	BUILT_IN_MIND_MAP_DECK_TEMPLATES,
	createMindMapDeckTemplatePlan,
	getMindMapDeckTemplate,
} from "../src/slideshow/deck-templates";

const document = parseMarkdown(
	"# Alpha\n## A1\n### A1a\n## A2\n# Beta",
	"Deck.md",
	"Deck",
);

describe("authored deck templates", () => {
	it("builds an overview plus direct branch route with child reveal", () => {
		const plan = createMindMapDeckTemplatePlan(document, "overview-branches");
		expect(plan.slides.map((slide) => slide.title)).toEqual([
			"Deck",
			"Alpha",
			"Beta",
		]);
		expect(plan.slides[1]).toMatchObject({
			kind: "branch",
			progressiveReveal: { mode: "by-child" },
		});
	});

	it("builds a source-order topic walkthrough without text IDs", () => {
		const plan = createMindMapDeckTemplatePlan(document, "topic-walkthrough");
		expect(plan.slides.map((slide) => slide.title)).toEqual([
			"Deck",
			"Alpha",
			"A1",
			"A1a",
			"A2",
			"Beta",
		]);
		expect(new Set(plan.slides.flatMap((slide) => slide.targetNodeIds)).size).toBe(
			plan.slides.length,
		);
	});

	it("caps generated pages and reports omitted work for large maps", () => {
		const plan = createMindMapDeckTemplatePlan(
			document,
			"topic-walkthrough",
			3,
		);
		expect(plan).toMatchObject({
			truncated: true,
			omittedSlideCount: 3,
		});
		expect(plan.slides).toHaveLength(3);
	});

	it("exposes stable registered IDs and rejects unsafe limits", () => {
		expect(BUILT_IN_MIND_MAP_DECK_TEMPLATES).toHaveLength(2);
		expect(getMindMapDeckTemplate("overview-branches").routeKind).toBe("branch");
		expect(() =>
			createMindMapDeckTemplatePlan(document, "topic-walkthrough", 0),
		).toThrow(RangeError);
	});
});
