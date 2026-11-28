import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { resolveMindMapSlideshowMotionPolicy } from "../src/slideshow/motion-policy";
import {
	createMindMapSlideshowChildRevealTimeline,
	resolveMindMapSlideshowChildRevealState,
} from "../src/slideshow/reveal-timeline";

describe("MindMap slideshow child reveal timeline", () => {
	it("reveals direct children in source order through deterministic stages", () => {
		const document = parseMarkdown("# A\n# B\n# C", "Demo.md", "Demo");
		const timeline = createMindMapSlideshowChildRevealTimeline(document.root, {
			initialDelayMs: 100,
			childRevealDurationMs: 200,
			childRevealGapMs: 50,
		});
		const childIds = document.root.children.map((child) => child.id);

		expect(timeline.stages.map((stage) => stage.startAtMs)).toEqual([
			100,
			350,
			600,
		]);
		expect(timeline.stages.map((stage) => stage.endAtMs)).toEqual([
			300,
			550,
			800,
		]);
		expect(timeline.totalDurationMs).toBe(800);

		expect(resolveMindMapSlideshowChildRevealState(timeline, 99)).toMatchObject({
			phase: "waiting",
			visibleChildNodeIds: new Set(),
		});
		const first = resolveMindMapSlideshowChildRevealState(timeline, 200);
		expect(first).toMatchObject({
			phase: "revealing",
			activeChildNodeId: childIds[0],
			activeChildProgress: 0.5,
			visibleChildNodeIds: new Set([childIds[0]]),
		});
		expect(resolveMindMapSlideshowChildRevealState(timeline, 325)).toMatchObject({
			phase: "holding",
			visibleChildNodeIds: new Set([childIds[0]]),
		});
		expect(resolveMindMapSlideshowChildRevealState(timeline, 350)).toMatchObject({
			phase: "revealing",
			activeChildNodeId: childIds[1],
			visibleChildNodeIds: new Set([childIds[0], childIds[1]]),
		});
		expect(resolveMindMapSlideshowChildRevealState(timeline, 800)).toMatchObject({
			phase: "complete",
			complete: true,
			visibleChildNodeIds: new Set(childIds),
		});
	});

	it("collapses staged timing into an immediate complete state for reduced motion", () => {
		const document = parseMarkdown("# A\n# B", "Demo.md", "Demo");
		const timeline = createMindMapSlideshowChildRevealTimeline(document.root, {
			initialDelayMs: 500,
			motion: resolveMindMapSlideshowMotionPolicy({
				prefersReducedMotion: true,
			}),
		});

		expect(timeline).toMatchObject({
			initialDelayMs: 0,
			childRevealDurationMs: 0,
			childRevealGapMs: 0,
			totalDurationMs: 0,
		});
		expect(resolveMindMapSlideshowChildRevealState(timeline, 0)).toMatchObject({
			phase: "complete",
			complete: true,
			visibleChildNodeIds: new Set(
				document.root.children.map((child) => child.id),
			),
		});
	});
});
