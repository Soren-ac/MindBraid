import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createMindMapSlideshowPlan } from "../src/slideshow/slideshow-plan";
import { projectMindMapSlideshowStep } from "../src/slideshow/slideshow-projection";

function parseFixture() {
	return parseMarkdown(
		"# A\n## B\n### C\n#### D\n## E",
		"Demo.md",
		"Demo",
	);
}

function baseline(rootId: string) {
	return {
		collapsedNodeIds: new Set([rootId]),
		selectedNodeIds: new Set<string>(),
		primarySelectedNodeId: null,
		selectionAnchorNodeId: null,
		focusedNodeId: null,
		hoveredNodeId: null,
		focusRootNodeId: null,
		visibleDepthLimit: null,
		selectedDecorationId: null,
		minimapVisible: true,
		viewport: { centerX: 50, centerY: 60, scale: 2 },
	} as const;
}

describe("MindMap slideshow projection", () => {
	it("projects an overview without mutating the baseline or source tree", () => {
		const document = parseFixture();
		const plan = createMindMapSlideshowPlan(document);
		const originalChildren = document.root.children[0]?.children.length;
		const base = baseline(document.root.id);
		const projection = projectMindMapSlideshowStep(
			document.root,
			plan.steps[0]!,
			base,
		);

		if (projection === null) {
			throw new Error("Expected overview projection.");
		}
		expect(projection.root).not.toBeUndefined();
		expect(projection.root.children[0]?.children[0]?.children[0]).toBeDefined();
		expect(projection.visibleNodeIds.size).toBe(6);
		expect(projection.interaction.selectedNodeIds).toEqual(
			new Set([document.root.id]),
		);
		expect(base.collapsedNodeIds).toEqual(new Set([document.root.id]));
		expect(base.viewport).toEqual({ centerX: 50, centerY: 60, scale: 2 });
		expect(document.root.children[0]?.children.length).toBe(originalChildren);
	});

	it("keeps intact map topology and illuminates only the requested branch depth", () => {
		const document = parseFixture();
		const plan = createMindMapSlideshowPlan(document, { branchDepth: 1 });
		const branchStep = plan.steps.find((step) => step.mode === "branch");
		if (branchStep === undefined) {
			throw new Error("Expected branch step.");
		}
		const projection = projectMindMapSlideshowStep(
			document.root,
			branchStep,
			baseline(document.root.id),
		);

		if (projection === null) {
			throw new Error("Expected branch projection.");
		}
		const targetBranch = document.root.children[0];
		expect(projection.root.id).toBe(document.root.id);
		expect(projection.focusRootNodeId).toBeNull();
		expect(projection.slideshowFocus.focusedNodeIds).toEqual(
			new Set([
				branchStep.targetNodeId,
				targetBranch?.children[0]?.id,
				targetBranch?.children[1]?.id,
			]),
		);
		expect(projection.slideshowFocus.contextNodeIds).toEqual(
			new Set([document.root.id]),
		);
		expect(projection.interaction.collapsedNodeIds).toEqual(new Set());
		expect(projection.viewportTarget).toMatchObject({
			nodeId: branchStep.targetNodeId,
			nodeIds: [
				branchStep.targetNodeId,
				targetBranch?.children[0]?.id,
				targetBranch?.children[1]?.id,
			],
			maxScale: 1.45,
			mode: "focus",
		});
	});

	it("honors a stricter large-map depth guard", () => {
		const document = parseFixture();
		const plan = createMindMapSlideshowPlan(document, { branchDepth: 3 });
		const branchStep = plan.steps.find((step) => step.mode === "branch");
		if (branchStep === undefined) {
			throw new Error("Expected branch step.");
		}
		const projection = projectMindMapSlideshowStep(
			document.root,
			branchStep,
			baseline(document.root.id),
			{ maximumVisibleDepth: 0 },
		);

		if (projection === null) {
			throw new Error("Expected guarded projection.");
		}
		expect(projection.visibleDepthLimit).toBe(0);
		expect(projection.focusRootNodeId).toBe(branchStep.targetNodeId);
		expect(projection.root.children).toEqual([]);
	});

	it("returns null for a stale target and rejects invalid guard depths", () => {
		const document = parseFixture();
		const plan = createMindMapSlideshowPlan(document);
		const projection = projectMindMapSlideshowStep(
			document.root,
			{ ...plan.steps[0]!, targetNodeId: "missing" },
			baseline(document.root.id),
		);
		expect(projection).toBeNull();
		expect(() =>
			projectMindMapSlideshowStep(
				document.root,
				plan.steps[0]!,
				baseline(document.root.id),
				{ maximumVisibleDepth: -1 },
			),
		).toThrow(RangeError);
	});
});
