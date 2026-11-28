import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import {
	getMindMapAuthoredSlideRevealStageCount,
	projectMindMapAuthoredSlide,
} from "../src/slideshow/slide-projection";

function fixture() {
	return parseMarkdown(
		"# Alpha\n## A1\n### A1a\n## A2\n### A2a\n# Beta\n## B1",
		"Deck.md",
		"Deck",
	);
}

describe("authored slide projection", () => {
	it("keeps configured ancestor context around a focused branch", () => {
		const document = fixture();
		const alpha = document.root.children[0]!;
		const a1 = alpha.children[0]!;
		const projection = projectMindMapAuthoredSlide(document.root, {
			kind: "branch",
			targetNodeIds: [a1.id],
			visibleDepth: 1,
			ancestorContextDepth: 1,
			reveal: {
				mode: "all",
				initialVisibleDepth: 0,
				depthIncrement: 1,
				stage: 0,
			},
		});

		expect(projection?.root.id).toBe(alpha.id);
		expect(projection?.root.children.map((node) => node.id)).toEqual([a1.id]);
		expect(projection?.root.children[0]?.children).toHaveLength(1);
	});

	it("reveals direct child branches one by one in document order", () => {
		const document = fixture();
		const alpha = document.root.children[0]!;
		const request = {
			kind: "branch" as const,
			targetNodeIds: [alpha.id],
			visibleDepth: 2,
			ancestorContextDepth: 0,
			reveal: {
				mode: "by-child" as const,
				initialVisibleDepth: 0,
				depthIncrement: 1,
				stage: 1,
			},
		};
		const first = projectMindMapAuthoredSlide(document.root, request);
		const second = projectMindMapAuthoredSlide(document.root, {
			...request,
			reveal: { ...request.reveal, stage: 2 },
		});

		expect(first?.stageCount).toBe(2);
		expect(first?.root.children.map((node) => node.text)).toEqual(["A1"]);
		expect(first?.root.children[0]?.children[0]?.text).toBe("A1a");
		expect([...first!.revealedNodeIds]).toEqual([
			alpha.children[0]!.id,
			alpha.children[0]!.children[0]!.id,
		]);
		expect(second?.root.children.map((node) => node.text)).toEqual(["A1", "A2"]);
	});

	it("reveals by layer and creates a minimal multi-selection context", () => {
		const document = fixture();
		const alpha = document.root.children[0]!;
		const beta = document.root.children[1]!;
		const projection = projectMindMapAuthoredSlide(document.root, {
			kind: "selection",
			targetNodeIds: [beta.children[0]!.id, alpha.children[0]!.id],
			visibleDepth: 1,
			ancestorContextDepth: 0,
			reveal: {
				mode: "by-layer",
				initialVisibleDepth: 0,
				depthIncrement: 1,
				stage: 1,
			},
		});

		expect(projection?.root.id).toBe(document.root.id);
		expect(projection?.targetNodeIds).toEqual([
			alpha.children[0]!.id,
			beta.children[0]!.id,
		]);
		expect(projection?.root.children.map((node) => node.text)).toEqual([
			"Alpha",
			"Beta",
		]);
	});

	it("counts stages without mutating the source and rejects stale targets", () => {
		const document = fixture();
		const alpha = document.root.children[0]!;
		const before = JSON.stringify(document.root);
		expect(
			getMindMapAuthoredSlideRevealStageCount(document.root, {
				kind: "branch",
				targetNodeIds: [alpha.id],
				visibleDepth: 2,
				ancestorContextDepth: 0,
				reveal: {
					mode: "by-child",
					initialVisibleDepth: 0,
					depthIncrement: 1,
				},
			}),
		).toBe(2);
		expect(
			projectMindMapAuthoredSlide(document.root, {
				kind: "topic",
				targetNodeIds: ["missing"],
				visibleDepth: 0,
				ancestorContextDepth: 0,
				reveal: {
					mode: "all",
					initialVisibleDepth: 0,
					depthIncrement: 1,
					stage: 0,
				},
			}),
		).toBeNull();
		expect(JSON.stringify(document.root)).toBe(before);
	});
});
