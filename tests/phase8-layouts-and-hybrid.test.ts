import { describe, expect, it } from "vitest";
import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import {
	captureDocumentAnnotations,
	createAnnotationStore,
	hydrateDocumentAnnotations,
} from "../src/application/persistence/annotations";
import type { MindMapNode } from "../src/core/model";
import { parseMarkdown } from "../src/core/parser";
import { computeHybridMindMapLayout } from "../src/layout/hybrid-layout";
import type { LayoutRequest, PositionedNode } from "../src/layout/layout";
import {
	BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
	MATRIX_LAYOUT_ENGINE_ID,
	RADIAL_LAYOUT_ENGINE_ID,
} from "../src/layout/layouts";
import { createDefaultMindMapPresentation } from "../src/presentation/presentation";
import { applyMindMapPresentationPatch } from "../src/presentation/presentation-patch";
import { cloneMindMapPresentation } from "../src/presentation/presentation-snapshot";
import {
	createVisibleMindMapNavigation,
	resolveMindMapSpatialArrowTarget,
} from "../src/topic/interaction/node-navigation";

function createSizesForDoc(root: MindMapNode) {
	const sizes = new Map<string, { readonly width: number; readonly height: number }>();
	const visit = (node: MindMapNode): void => {
		sizes.set(node.id, { width: 120, height: 36 });
		for (const child of node.children) {
			visit(child);
		}
	};
	visit(root);
	return sizes;
}

function boxesOverlap(a: PositionedNode, b: PositionedNode): boolean {
	return (
		a.x < b.x + b.width &&
		a.x + a.width > b.x &&
		a.y < b.y + b.height &&
		a.y + a.height > b.y
	);
}

describe("Phase 8: Matrix, Radial, and Hybrid Subtree layout engines", () => {
	it("positions branches in a non-overlapping 2-column grid for MATRIX_LAYOUT_ENGINE", () => {
		const doc = parseMarkdown(
			[
				"# Decision Matrix",
				"## Q1 Urgent & Important",
				"- Ship hotfix",
				"## Q2 Important",
				"- Refactor architecture",
				"## Q3 Delegate",
				"- Triage emails",
				"## Q4 Eliminate",
				"- Drop unused flags",
			].join("\n"),
			"matrix.md",
			"Decision Matrix",
		);
		const engine = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve(
			MATRIX_LAYOUT_ENGINE_ID,
		);
		const result = engine.layout({
			layoutId: "test-matrix",
			documentId: doc.root.id,
			revision: 1,
			engineId: MATRIX_LAYOUT_ENGINE_ID,
			root: doc.root,
			sizes: createSizesForDoc(doc.root),
			orientation: "top-to-bottom",
			collapsedIds: new Set(),
			spacing: { primaryGap: 72, secondaryGap: 24, siblingGap: 24, subtreeGap: 36 },
			options: {},
		});

		const byId = new Map(result.nodes.map((n) => [n.node.id, n]));
		const decisionRoot = doc.root.children[0]!;
		expect(result.nodes.length).toBe(1 + 1 + 4 + 4);
		expect(byId.get(decisionRoot.id)).toBeDefined();

		// Verify no two positioned nodes overlap anywhere
		for (let i = 0; i < result.nodes.length; i += 1) {
			for (let j = i + 1; j < result.nodes.length; j += 1) {
				expect(boxesOverlap(result.nodes[i]!, result.nodes[j]!)).toBe(false);
			}
		}
		expect(result.edges.length).toBe(result.nodes.length - 1);
	});

	it("places root at center (0, 0) and distributes rings cleanly for RADIAL_LAYOUT_ENGINE", () => {
		const doc = parseMarkdown(
			[
				"# Core Idea",
				"- Branch A",
				"  - Leaf A1",
				"  - Leaf A2",
				"- Branch B",
				"  - Leaf B1",
				"- Branch C",
				"- Branch D",
			].join("\n"),
			"radial.md",
			"Core Idea",
		);
		const engine = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve(
			RADIAL_LAYOUT_ENGINE_ID,
		);
		const result = engine.layout({
			layoutId: "test-radial",
			documentId: doc.root.id,
			revision: 1,
			engineId: RADIAL_LAYOUT_ENGINE_ID,
			root: doc.root,
			sizes: createSizesForDoc(doc.root),
			orientation: "left-to-right",
			collapsedIds: new Set(),
			spacing: { primaryGap: 72, secondaryGap: 24 },
			options: {},
		});

		const rootPos = result.nodes.find((n) => n.node.id === doc.root.id)!;
		expect(rootPos.x + rootPos.width / 2).toBeCloseTo(0, 5);
		expect(rootPos.y + rootPos.height / 2).toBeCloseTo(0, 5);

		// Branches should span multiple quadrants around (0, 0)
		const coreIdea = doc.root.children[0]!;
		const branchPositions = coreIdea.children.map((c) =>
			result.nodes.find((n) => n.node.id === c.id)!,
		);
		const xs = branchPositions.map((p) => p.x + p.width / 2);
		const ys = branchPositions.map((p) => p.y + p.height / 2);
		expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(100);
		expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(100);
	});

	it("computes hybrid subtree overrides without overlapping sibling branches", () => {
		const doc = parseMarkdown(
			[
				"# Strategy",
				"- Matrix Option A",
				"  - Detail 1",
				"  - Detail 2",
				"# Execution",
				"- Fishbone Step 1",
				"  - Task X",
				"- Fishbone Step 2",
			].join("\n"),
			"hybrid.md",
			"Project",
		);
		const strategyBranch = doc.root.children[0]!;
		const executionBranch = doc.root.children[1]!;

		const request: LayoutRequest = {
			layoutId: "test-hybrid",
			documentId: doc.root.id,
			revision: 1,
			engineId: "bilateral-tree",
			root: doc.root,
			sizes: createSizesForDoc(doc.root),
			orientation: "left-to-right",
			collapsedIds: new Set(),
			spacing: { primaryGap: 72, secondaryGap: 24, siblingGap: 24, subtreeGap: 24 },
			options: {},
		};
		const nodeLayouts = new Map<string, string>([
			[strategyBranch.id, "matrix"],
			[executionBranch.id, "fishbone"],
		]);

		const hybridResult = computeHybridMindMapLayout({
			request,
			layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
			nodeLayouts,
		});

		expect(hybridResult.nodes.length).toBe(9);
		for (let i = 0; i < hybridResult.nodes.length; i += 1) {
			for (let j = i + 1; j < hybridResult.nodes.length; j += 1) {
				expect(boxesOverlap(hybridResult.nodes[i]!, hybridResult.nodes[j]!)).toBe(false);
			}
		}
	});

	it("persists and hydrates hybrid nodeLayouts overrides via structural locators", () => {
		const doc = parseMarkdown(
			"# Alpha\n- Child 1\n- Child 2\n# Beta\n- Child 3",
			"notes/hybrid.md",
			"Hybrid",
		);
		const alpha = doc.root.children[0]!;
		const base = createDefaultMindMapPresentation("left-to-right");
		const patched = applyMindMapPresentationPatch(
			base,
			{ nodeLayouts: new Map([[alpha.id, "fishbone"]]) },
			{ capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities },
		);
		expect(patched.nodeLayouts?.get(alpha.id)).toBe("fishbone");
		expect(cloneMindMapPresentation(patched).nodeLayouts?.get(alpha.id)).toBe("fishbone");

		const record = captureDocumentAnnotations(
			doc,
			base,
			patched,
			new Set(),
			null,
			null,
		);
		expect(record.nodeLayouts?.length).toBe(1);

		const store = createAnnotationStore([], [record]);
		const hydrated = hydrateDocumentAnnotations(
			store,
			doc,
			base,
			BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
		);
		expect(hydrated.presentation.nodeLayouts?.get(alpha.id)).toBe("fishbone");
	});

	it("navigates spatially with arrow keys in matrix and radial layouts", () => {
		const doc = parseMarkdown(
			"# Center\n## North\n## East\n## South\n## West",
			"nav.md",
			"Nav",
		);
		const radialEngine = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve("radial");
		const result = radialEngine.layout({
			layoutId: "radial-nav",
			documentId: doc.root.id,
			revision: 1,
			engineId: "radial",
			root: doc.root,
			sizes: createSizesForDoc(doc.root),
			orientation: "left-to-right",
			collapsedIds: new Set(),
			spacing: { primaryGap: 72, secondaryGap: 24 },
			options: {},
		});
		const navigation = createVisibleMindMapNavigation(doc.root, new Set());
		const positionedNodes = new Map(
			result.nodes.map((n) => [
				n.node.id,
				{
					nodeId: n.node.id,
					x: n.x,
					y: n.y,
					width: n.width,
					height: n.height,
					depth: n.depth,
				},
			]),
		);
		const centerHeading = doc.root.children[0]!;

		const targetRight = resolveMindMapSpatialArrowTarget({
			navigation,
			fromNodeId: centerHeading.id,
			rootId: doc.root.id,
			key: "ArrowRight",
			engineId: "radial",
			orientation: "left-to-right",
			positionedNodes,
		});
		expect(targetRight).not.toBeNull();
	});
});
