import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import {
	BILATERAL_TREE_LAYOUT_ENGINE,
	BILATERAL_TREE_LAYOUT_ENGINE_ID,
} from "../src/layout/bilateral-layout";
import {
	DEFAULT_LAYOUT_SPACING,
	type NodeSize,
	type PositionedNode,
} from "../src/layout/layout";
import {
	ORG_CHART_LAYOUT_ENGINE,
	ORG_CHART_LAYOUT_ENGINE_ID,
} from "../src/layout/org-chart-layout";
import {
	TIMELINE_LAYOUT_ENGINE,
	TIMELINE_LAYOUT_ENGINE_ID,
} from "../src/layout/timeline-layout";
import {
	computeMindMapDecorationLayoutInsets,
	expandMindMapDecorationSubtreeNodeIds,
	resolveMindMapDecorationSceneMetadata,
} from "../src/presentation/decoration-layout";
import {
	estimateMindMapDecorationTextWidth,
	resolveMindMapDecorationGeometry,
} from "../src/presentation/decorations";
import type { MindMapDecoration } from "../src/presentation/presentation";

interface Box {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}

function boxesOverlap(a: Box, b: Box): boolean {
	return (
		a.x < b.x + b.width &&
		a.x + a.width > b.x &&
		a.y < b.y + b.height &&
		a.y + a.height > b.y
	);
}

function resolveWithInsets(
	markdown: string,
	engineId: string,
	decorations: readonly MindMapDecoration[],
	options: {
		readonly orientation?: "left-to-right" | "right-to-left" | "top-to-bottom" | "bottom-to-top";
		readonly collapsedIds?: ReadonlySet<string>;
		readonly sizes?: ReadonlyMap<string, NodeSize>;
	} = {},
) {
	const doc = parseMarkdown(markdown, "Plan.md", "Plan");
	const orientation = options.orientation ?? "left-to-right";
	const collapsedIds = options.collapsedIds ?? new Set<string>();
	const sizes = options.sizes ?? new Map<string, NodeSize>();
	const nodeInsets = computeMindMapDecorationLayoutInsets({
		root: doc.root,
		collapsedIds,
		decorations,
		engineId,
		orientation,
		layoutOptions: {},
	});
	const engine =
		engineId === TIMELINE_LAYOUT_ENGINE_ID
			? TIMELINE_LAYOUT_ENGINE
			: engineId === BILATERAL_TREE_LAYOUT_ENGINE_ID
				? BILATERAL_TREE_LAYOUT_ENGINE
				: ORG_CHART_LAYOUT_ENGINE;
	const layoutResult = engine.layout({
		layoutId: `test:${engineId}`,
		documentId: doc.root.id,
		revision: 1,
		engineId,
		root: doc.root,
		sizes,
		orientation,
		collapsedIds,
		spacing: DEFAULT_LAYOUT_SPACING,
		nodeInsets,
		options: {},
	});
	const metadata = resolveMindMapDecorationSceneMetadata({
		root: doc.root,
		collapsedIds,
		decorations,
		engineId,
		orientation,
		layoutOptions: {},
		placedNodes: layoutResult.nodes,
	});
	const resolution = resolveMindMapDecorationGeometry(decorations, {
		nodeBounds: layoutResult.nodes.map((positioned) => ({
			id: positioned.node.id,
			x: positioned.x,
			y: positioned.y,
			width: positioned.width,
			height: positioned.height,
		})),
		orientation,
		expandedNodeIdsByDecorationId: metadata.expandedNodeIdsByDecorationId,
		summarySideByDecorationId: metadata.summarySideByDecorationId,
	});
	const byText = new Map<string, PositionedNode>(
		layoutResult.nodes.map((placed) => [placed.node.text, placed]),
	);
	return { doc, layoutResult, resolution, byText };
}

describe("Layout-aware decoration spacing & topology direction", () => {
	it("separates timeline boundary labels, boundary frames, and summaries from parent, siblings, and adjacent columns", () => {
		const markdown = [
			"# Rich Visual Nodes",
			"## Inline MathJax: E = mc^2",
			"## Highlight key decisions",
			"# Focus & Rhythm",
			"## Focus breadcrumb",
			"# Studio Aesthetics",
			"## 13 visual styles × 14 color palettes",
			"## Independent controls",
		].join("\n");

		const parsed = parseMarkdown(markdown, "Plan.md", "Plan");
		const richNodes = parsed.root.children[0]!;
		const inlineMath = richNodes.children[0]!;
		const highlightDecisions = richNodes.children[1]!;
		const studioAesthetics = parsed.root.children[2]!;
		const stylesChild = studioAesthetics.children[0]!;

		const sizes = new Map<string, NodeSize>([
			[parsed.root.id, { width: 150, height: 48 }],
			[richNodes.id, { width: 180, height: 34 }],
			[inlineMath.id, { width: 230, height: 52 }],
			[highlightDecisions.id, { width: 220, height: 36 }],
			[studioAesthetics.id, { width: 190, height: 34 }],
			[stylesChild.id, { width: 260, height: 32 }],
		]);

		const decorations: readonly MindMapDecoration[] = [
			{
				id: "boundary-1",
				kind: "boundary",
				nodeIds: [inlineMath.id],
				label: "123123",
			},
			{
				id: "summary-1",
				kind: "summary",
				nodeIds: [inlineMath.id],
				text: "123123",
			},
		];

		const { resolution, layoutResult, byText } = resolveWithInsets(
			markdown,
			TIMELINE_LAYOUT_ENGINE_ID,
			decorations,
			{ sizes },
		);

		const boundary = resolution.descriptors.find(
			(d) => d.id === "boundary-1",
		);
		const summary = resolution.descriptors.find((d) => d.id === "summary-1");
		if (boundary?.kind !== "boundary" || summary?.kind !== "summary") {
			throw new Error("Expected resolved boundary and summary descriptors.");
		}

		const parentBox = byText.get("Rich Visual Nodes")!;
		const siblingBox = byText.get("Highlight key decisions")!;
		const adjacentColHeader = byText.get("Studio Aesthetics")!;
		const adjacentColChild = byText.get("13 visual styles × 14 color palettes")!;

		const pillBox: Box = {
			x: boundary.labelAnchor!.x,
			y: boundary.labelAnchor!.y - 8,
			width: Math.max(
				28,
				estimateMindMapDecorationTextWidth(boundary.label!) + 14,
			),
			height: 16,
		};

		// Boundary label pill never intersects parent or grouped child
		expect(boxesOverlap(pillBox, parentBox)).toBe(false);
		expect(boxesOverlap(pillBox, byText.get("Inline MathJax: E = mc^2")!)).toBe(
			false,
		);
		// Boundary outline never touches sibling below
		expect(boxesOverlap(boundary.bounds, siblingBox)).toBe(false);

		// Summary bracket & text stay strictly clear of adjacent top-row column
		const summaryTextBox: Box = {
			x: summary.textAnchor.x,
			y: summary.textAnchor.y - 10,
			width: estimateMindMapDecorationTextWidth(summary.text),
			height: 20,
		};
		expect(boxesOverlap(summaryTextBox, adjacentColHeader)).toBe(false);
		expect(boxesOverlap(summaryTextBox, adjacentColChild)).toBe(false);
		expect(layoutResult.bounds.width).toBeGreaterThan(500);
	});

	it("places bilateral left-branch summaries on the left and right-branch summaries on the right", () => {
		const markdown = [
			"# East Branch",
			"## East Child",
			"# West Branch",
			"## West Child",
		].join("\n");
		const parsed = parseMarkdown(markdown, "Plan.md", "Plan");
		const east = parsed.root.children[0]!;
		const west = parsed.root.children[1]!;

		const { resolution } = resolveWithInsets(
			markdown,
			BILATERAL_TREE_LAYOUT_ENGINE_ID,
			[
				{
					id: "summary-east",
					kind: "summary",
					nodeIds: [east.id],
					text: "East Sum",
				},
				{
					id: "summary-west",
					kind: "summary",
					nodeIds: [west.id],
					text: "West Sum",
				},
			],
		);

		const eastSummary = resolution.descriptors.find(
			(d) => d.id === "summary-east",
		);
		const westSummary = resolution.descriptors.find(
			(d) => d.id === "summary-west",
		);
		if (eastSummary?.kind !== "summary" || westSummary?.kind !== "summary") {
			throw new Error("Expected east and west summary descriptors.");
		}
		expect(eastSummary.side).toBe("right");
		expect(westSummary.side).toBe("left");
	});

	it("places org-chart summaries on bottom/top and keeps parent connector bus clear of child boundaries", () => {
		const markdown = [
			"# Team A",
			"## Dev 1",
			"# Team B",
		].join("\n");
		const parsed = parseMarkdown(markdown, "Plan.md", "Plan");
		const teamA = parsed.root.children[0]!;
		const teamB = parsed.root.children[1]!;

		const { resolution, byText } = resolveWithInsets(
			markdown,
			ORG_CHART_LAYOUT_ENGINE_ID,
			[
				{
					id: "boundary-team-a",
					kind: "boundary",
					nodeIds: [teamA.id],
					label: "Dept A",
				},
				{
					id: "summary-team-a",
					kind: "summary",
					nodeIds: [teamA.id],
					text: "Org Summary",
				},
			],
			{ orientation: "top-to-bottom" },
		);

		const boundary = resolution.descriptors.find(
			(d) => d.id === "boundary-team-a",
		);
		const summary = resolution.descriptors.find(
			(d) => d.id === "summary-team-a",
		);
		if (boundary?.kind !== "boundary" || summary?.kind !== "summary") {
			throw new Error("Expected boundary and summary descriptors.");
		}
		expect(summary.side).toBe("bottom");
		// XMind subtree expansion encloses Dev 1 inside Team A boundary
		const dev1Box = byText.get("Dev 1")!;
		expect(boundary.bounds.y + boundary.bounds.height).toBeGreaterThanOrEqual(
			dev1Box.y + dev1Box.height,
		);
		// Sibling Team B does not overlap Team A's expanded boundary
		expect(boxesOverlap(boundary.bounds, byText.get(teamB.text)!)).toBe(false);
	});

	it("expands boundaries and summaries over visible descendants (XMind style) while respecting collapse state", () => {
		const doc = parseMarkdown(
			["# Branch", "## Child 1", "## Child 2"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const branch = doc.root.children[0]!;
		const child1 = branch.children[0]!;
		const child2 = branch.children[1]!;

		expect(
			expandMindMapDecorationSubtreeNodeIds(doc.root, new Set(), [branch.id]),
		).toEqual([branch.id, child1.id, child2.id]);
		expect(
			expandMindMapDecorationSubtreeNodeIds(
				doc.root,
				new Set([branch.id]),
				[branch.id],
			),
		).toEqual([branch.id]);
	});

	it("pushes summary brackets past arbitrary non-member obstacle nodes after layout", () => {
		const resolution = resolveMindMapDecorationGeometry(
			[
				{
					id: "summary-1",
					kind: "summary",
					nodeIds: ["a"],
					text: "Summary",
				},
			],
			{
				orientation: "left-to-right",
				nodeBounds: [
					{ id: "a", x: 0, y: 0, width: 100, height: 40 },
					// Unrelated node placed directly inside the default summary zone
					{ id: "obstacle", x: 120, y: -10, width: 110, height: 60 },
				],
			},
		);
		const summary = resolution.descriptors[0];
		if (summary?.kind !== "summary") {
			throw new Error("Expected summary descriptor.");
		}
		expect(summary.bracket[0]!.x).toBeGreaterThanOrEqual(120 + 110 + 12);
		expect(summary.textAnchor.x).toBeGreaterThan(230);
	});
});
