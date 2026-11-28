import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import {
	createMindMapSlideshowPlan,
} from "../src/slideshow/slideshow-plan";
import type { MindMapSlideshowPlan } from "../src/slideshow/slideshow";

function parse(content: string) {
	return parseMarkdown(content, "Demo/Map.md", "Map");
}

function labels(plan: MindMapSlideshowPlan): string[] {
	return plan.steps.map((step) => step.targetNodeId);
}

describe("MindMap slideshow route generation", () => {
	it("creates a spatial branch-tour route with opening and closing overviews", () => {
		const document = parse("# A\n## B\n### C\n## D\n# E");
		const plan = createMindMapSlideshowPlan(document);

		expect(plan.strategy).toBe("branch-tour");
		expect(plan.steps[0]?.mode).toBe("overview");
		expect(plan.steps.at(-1)?.mode).toBe("overview");
		expect(plan.steps.at(-1)?.isClosingOverview).toBe(true);
		expect(plan.steps.map((step) => step.mode)).toEqual([
			"overview",
			"branch",
			"branch",
			"topic",
			"overview",
		]);
		expect(plan.steps.every((step) => step.focusRootNodeId === null)).toBe(true);
		expect(plan.steps.every((step) => step.visibleDepthLimit === null)).toBe(
			true,
		);
		expect(plan.steps.map((step) => step.breadcrumbNodeIds.length)).toEqual([
			1,
			2,
			3,
			2,
			1,
		]);
		expect(plan.steps[0]?.targetNodeId).toBe(document.root.id);
		expect(plan.startNodeId).toBe(document.root.id);
		expect(plan.path).toBe("Demo/Map.md");
		expect(plan.revision).toBe(document.sourceRevision);
		expect(plan.sourcePath).toBe(plan.path);
		expect(plan.sourceRevision).toBe(plan.revision);
	});

	it("supports progressive-build and explicit all-nodes strategies", () => {
		const document = parse("# A\n## B\n### C\n## D\n# E");
		const buildPlan = createMindMapSlideshowPlan(document, {
			strategy: "progressive-build",
		});

		expect(buildPlan.strategy).toBe("progressive-build");
		expect(buildPlan.steps[0]?.visibleNodeIds).toEqual([document.root.id]);
		const secondVisible = buildPlan.steps[1]?.visibleNodeIds ?? [];
		const thirdVisible = buildPlan.steps[2]?.visibleNodeIds ?? [];
		expect(secondVisible.length).toBeGreaterThan(1);
		expect(thirdVisible.length).toBeGreaterThan(secondVisible.length);
		expect(buildPlan.steps.at(-1)?.isClosingOverview).toBe(true);

		const allNodesPlan = createMindMapSlideshowPlan(document, {
			strategy: "all-nodes",
		});
		expect(allNodesPlan.strategy).toBe("all-nodes");
		expect(allNodesPlan.steps.map((step) => step.mode)).toEqual([
			"overview",
			"branch",
			"branch",
			"topic",
			"topic",
			"topic",
		]);
	});

	it("starts from a selected branch while keeping full-map spatial context", () => {
		const document = parse("# A\n## B\n### C\n# D");
		const selected = document.root.children[0]?.children[0];
		if (selected === undefined) {
			throw new Error("Expected selected topic.");
		}

		const plan = createMindMapSlideshowPlan(document, {
			selectedNodeId: selected.id,
		});

		expect(plan.startNodeId).toBe(selected.id);
		expect(plan.steps.map((step) => step.targetNodeId)).toEqual([
			document.root.id,
			selected.id,
			document.root.id,
		]);
		expect(plan.steps[1]?.focusRootNodeId).toBeNull();
		expect(plan.steps[1]?.focusNodeIds).toEqual([
			selected.id,
			selected.children[0]?.id,
		]);
		expect(plan.steps[1]?.contextNodeIds).toEqual([
			document.root.id,
			document.root.children[0]?.id,
		]);
	});

	it("uses IDs rather than labels, preserving duplicate topics", () => {
		const document = parse("# Same\n# Same\n- Same\n- Same");
		const plan = createMindMapSlideshowPlan(document, {
			strategy: "all-nodes",
		});
		const topicSteps = plan.steps.slice(1);

		expect(topicSteps.map((step) => step.targetNodeId)).toHaveLength(4);
		expect(new Set(labels(plan)).size).toBe(5);
		expect(topicSteps.map((step) => step.targetNodeId)).not.toEqual([
			"Same",
			"Same",
			"Same",
			"Same",
		]);
	});

	it("can cap a route explicitly for large-map protection", () => {
		const document = parse("# A\n## B\n## C\n## D");
		const plan = createMindMapSlideshowPlan(document, {
			strategy: "all-nodes",
			maxSteps: 2,
		});

		expect(plan.steps).toHaveLength(2);
		expect(plan.truncated).toBe(true);
		expect(plan.omittedNodeCount).toBe(3);
	});

	it("does not include an overview when explicitly disabled", () => {
		const document = parse("# A\n## B");
		const plan = createMindMapSlideshowPlan(document, {
			includeOverview: false,
		});

		expect(plan.steps[0]?.mode).toBe("branch");
		expect(plan.steps[0]?.targetNodeId).toBe(document.root.id);
	});

	it("rejects invalid route options", () => {
		const document = parse("# A");
		expect(() =>
			createMindMapSlideshowPlan(document, { branchDepth: -1 }),
		).toThrow(RangeError);
		expect(() =>
			createMindMapSlideshowPlan(document, { maxSteps: 0 }),
		).toThrow(RangeError);
	});
});
