// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";
import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import type { LayoutOrientation, MindMapNode } from "../src/core/model";
import { parseMarkdown } from "../src/core/parser";
import { serializeMindMapExportSceneToSvg } from "../src/export/svg";
import { computeHybridMindMapLayout } from "../src/layout/hybrid-layout";
import {
	TREE_LAYOUT_ENGINE_ID,
	getLayoutPathPoints,
	type LayoutNodeInset,
	type LayoutPath,
	type LayoutPoint,
	type LayoutRequest,
	type LayoutResult,
	type NodeSize,
	type PositionedNode,
} from "../src/layout/layout";
import {
	BILATERAL_TREE_LAYOUT_ENGINE_ID,
	BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
	FISHBONE_LAYOUT_ENGINE_ID,
	MATRIX_LAYOUT_ENGINE_ID,
	ORG_CHART_LAYOUT_ENGINE_ID,
	RADIAL_LAYOUT_ENGINE_ID,
} from "../src/layout/layouts";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
} from "../src/presentation/presentation";
import { applyMindMapPresentationPatch } from "../src/presentation/presentation-patch";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

afterEach(() => {
	document.body.replaceChildren();
});

function createVariableSizes(root: MindMapNode): ReadonlyMap<string, NodeSize> {
	const sizes = new Map<string, NodeSize>();
	const visit = (node: MindMapNode, index: number): void => {
		const width =
			node.kind === "root"
				? 176
				: 108 + ((node.text.length * 7 + index * 13) % 96);
		const height = node.kind === "root" ? 52 : 34 + (index % 3) * 10;
		sizes.set(node.id, { width, height });
		node.children.forEach((child, childIndex) => {
			visit(child, index + childIndex + 1);
		});
	};
	visit(root, 0);
	return sizes;
}

function createSampleInsets(root: MindMapNode): ReadonlyMap<string, LayoutNodeInset> {
	const insets = new Map<string, LayoutNodeInset>();
	const visit = (node: MindMapNode, depth: number): void => {
		if (depth > 0) {
			insets.set(node.id, { top: 4, right: 6, bottom: 4, left: 6 });
		}
		for (const child of node.children) {
			visit(child, depth + 1);
		}
	};
	visit(root, 0);
	return insets;
}

function collectNodes(root: MindMapNode): MindMapNode[] {
	const list: MindMapNode[] = [];
	const visit = (node: MindMapNode): void => {
		list.push(node);
		for (const child of node.children) {
			visit(child);
		}
	};
	visit(root);
	return list;
}

function assertZeroOverlaps(nodes: readonly PositionedNode[]): void {
	const epsilon = 0.01;
	for (let i = 0; i < nodes.length; i += 1) {
		const a = nodes[i]!;
		for (let j = i + 1; j < nodes.length; j += 1) {
			const b = nodes[j]!;
			const overlapX =
				a.x < b.x + b.width - epsilon && a.x + a.width > b.x + epsilon;
			const overlapY =
				a.y < b.y + b.height - epsilon && a.y + a.height > b.y + epsilon;
			expect(
				overlapX && overlapY,
				`Nodes "${a.node.text}" and "${b.node.text}" overlap`,
			).toBe(false);
		}
	}
}

function assertBoundsContainScene(result: LayoutResult): void {
	const tolerance = 0.5;
	for (const node of result.nodes) {
		expect(node.x).toBeGreaterThanOrEqual(result.bounds.x - tolerance);
		expect(node.y).toBeGreaterThanOrEqual(result.bounds.y - tolerance);
		expect(node.x + node.width).toBeLessThanOrEqual(
			result.bounds.x + result.bounds.width + tolerance,
		);
		expect(node.y + node.height).toBeLessThanOrEqual(
			result.bounds.y + result.bounds.height + tolerance,
		);
	}
	for (const edge of result.edges) {
		if (edge.path === undefined) {
			continue;
		}
		for (const point of getLayoutPathPoints(edge.path)) {
			expect(point.x).toBeGreaterThanOrEqual(result.bounds.x - tolerance);
			expect(point.y).toBeGreaterThanOrEqual(result.bounds.y - tolerance);
			expect(point.x).toBeLessThanOrEqual(
				result.bounds.x + result.bounds.width + tolerance,
			);
			expect(point.y).toBeLessThanOrEqual(
				result.bounds.y + result.bounds.height + tolerance,
			);
		}
	}
}

function getPathEnd(path: LayoutPath): LayoutPoint {
	const last = path.segments[path.segments.length - 1];
	return last === undefined ? path.start : last.to;
}

function pointDistanceToBoxBorder(point: LayoutPoint, box: PositionedNode): number {
	const dx =
		point.x < box.x
			? box.x - point.x
			: point.x > box.x + box.width
				? point.x - (box.x + box.width)
				: 0;
	const dy =
		point.y < box.y
			? box.y - point.y
			: point.y > box.y + box.height
				? point.y - (box.y + box.height)
				: 0;
	const outsideDist = Math.hypot(dx, dy);
	if (outsideDist > 0) {
		return outsideDist;
	}
	return Math.min(
		Math.abs(point.x - box.x),
		Math.abs(box.x + box.width - point.x),
		Math.abs(point.y - box.y),
		Math.abs(box.y + box.height - point.y),
	);
}

function segmentIntersectsRect(
	a: LayoutPoint,
	b: LayoutPoint,
	rect: PositionedNode,
	margin = 1,
): boolean {
	const minX = Math.min(a.x, b.x);
	const maxX = Math.max(a.x, b.x);
	const minY = Math.min(a.y, b.y);
	const maxY = Math.max(a.y, b.y);
	if (
		maxX <= rect.x + margin ||
		minX >= rect.x + rect.width - margin ||
		maxY <= rect.y + margin ||
		minY >= rect.y + rect.height - margin
	) {
		return false;
	}
	return true;
}

function createRichTestDoc() {
	return parseMarkdown(
		[
			"# Alpha Strategy",
			"## Research",
			"- User interviews",
			"- Competitor audit",
			"## Architecture",
			"- Core engine",
			"## Rollout",
			"- Beta launch",
			"# Beta Execution",
			"## Cause One",
			"- Subcause 1A",
			"- Subcause 1B",
			"## Cause Two",
			"- Subcause 2A",
			"## Cause Three",
			"- Subcause 3A",
			"# Gamma Normal",
			"## Normal Child A",
			"- Normal Grandchild",
			"## Normal Child B",
			"# Delta Metrics",
			"## Revenue",
			"- MRR",
			"## Engagement",
			"- DAU",
		].join("\n"),
		"hybrid-rich.md",
		"Central Topic",
	);
}

describe("Hybrid branch sub-layouts & engine fixes", () => {
	it("orients left-side fishbone branches right-to-left in bilateral-tree and attaches cleanly to fish head", () => {
		const doc = parseMarkdown(
			[
				"# Right Summary",
				"- Point 1",
				"- Point 2",
				"- Point 3",
				"# Left Fishbone",
				"## People",
				"- Training gap",
				"- Onboarding time",
				"## Process",
				"- Manual handoff",
				"## Tools",
				"- Missing automation",
			].join("\n"),
			"fishbone-bilateral.md",
			"Root Hub",
		);
		const rightBranch = doc.root.children[0]!;
		const leftFishbone = doc.root.children[1]!;

		const result = computeHybridMindMapLayout({
			request: {
				layoutId: "hybrid-fishbone-ltr",
				documentId: doc.root.id,
				revision: 1,
				engineId: BILATERAL_TREE_LAYOUT_ENGINE_ID,
				root: doc.root,
				sizes: createVariableSizes(doc.root),
				orientation: "left-to-right",
				collapsedIds: new Set(),
				spacing: {
					primaryGap: 72,
					secondaryGap: 24,
					siblingGap: 24,
					subtreeGap: 32,
				},
				options: { alignSameLevel: true },
			},
			layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
			nodeLayouts: new Map([[leftFishbone.id, FISHBONE_LAYOUT_ENGINE_ID]]),
		});

		assertZeroOverlaps(result.nodes);
		assertBoundsContainScene(result);

		const byId = new Map(result.nodes.map((node) => [node.node.id, node]));
		const rootPos = byId.get(doc.root.id)!;
		const fishHead = byId.get(leftFishbone.id)!;
		const rightPos = byId.get(rightBranch.id)!;

		expect(rightPos.x).toBeGreaterThan(rootPos.x + rootPos.width);
		expect(fishHead.x + fishHead.width).toBeLessThan(rootPos.x);

		// All fishbone descendants on the left side must extend further left than the fish head.
		for (const descendant of collectNodes(leftFishbone).slice(1)) {
			const pos = byId.get(descendant.id)!;
			expect(pos.x + pos.width).toBeLessThanOrEqual(fishHead.x + fishHead.width + 1);
			expect(pos.x).toBeLessThan(fishHead.x);
		}

		// Parent edge from root connects root's left edge to fish head's right edge.
		const parentEdge = result.edges.find(
			(edge) => edge.fromId === doc.root.id && edge.toId === leftFishbone.id,
		)!;
		expect(parentEdge.path).toBeDefined();
		expect(Math.abs(parentEdge.path!.start.x - rootPos.x)).toBeLessThan(1);
		const end = getPathEnd(parentEdge.path!);
		expect(Math.abs(end.x - (fishHead.x + fishHead.width))).toBeLessThan(1);
		expect(
			Math.abs(end.y - (fishHead.y + fishHead.height / 2)),
		).toBeLessThan(1);
	});

	it("preserves bilateral side assignments, prevents alignSameLevel sibling bloat, and restores canonical nodes", () => {
		const doc = createRichTestDoc();
		const alpha = doc.root.children[0]!; // positive
		const beta = doc.root.children[1]!; // negative
		const gamma = doc.root.children[2]!; // normal branch

		const baseRequest: LayoutRequest = {
			layoutId: "hybrid-stability",
			documentId: doc.root.id,
			revision: 1,
			engineId: BILATERAL_TREE_LAYOUT_ENGINE_ID,
			root: doc.root,
			sizes: createVariableSizes(doc.root),
			orientation: "left-to-right",
			collapsedIds: new Set(),
			spacing: {
				primaryGap: 72,
				secondaryGap: 24,
				siblingGap: 24,
				subtreeGap: 32,
			},
			options: { alignSameLevel: true },
		};

		const baseline = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve(
			BILATERAL_TREE_LAYOUT_ENGINE_ID,
		).layout(baseRequest);
		const baselineById = new Map(baseline.nodes.map((n) => [n.node.id, n]));
		const baselineRoot = baselineById.get(doc.root.id)!;

		const hybrid = computeHybridMindMapLayout({
			request: baseRequest,
			layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
			nodeLayouts: new Map([
				[alpha.id, MATRIX_LAYOUT_ENGINE_ID],
				[beta.id, FISHBONE_LAYOUT_ENGINE_ID],
			]),
		});

		assertZeroOverlaps(hybrid.nodes);
		assertBoundsContainScene(hybrid);

		const hybridById = new Map(hybrid.nodes.map((n) => [n.node.id, n]));
		const hybridRoot = hybridById.get(doc.root.id)!;

		// No branch should flip left/right relative to root when overriding its subtree.
		for (const branch of doc.root.children) {
			const baseSide = Math.sign(
				baselineById.get(branch.id)!.x - baselineRoot.x,
			);
			const hybridSide = Math.sign(
				hybridById.get(branch.id)!.x - hybridRoot.x,
			);
			expect(hybridSide).toBe(baseSide);
		}

		// Canonical node objects (including children) must be preserved for every node.
		for (const canonical of collectNodes(doc.root)) {
			const positioned = hybridById.get(canonical.id);
			expect(positioned).toBeDefined();
			expect(positioned!.node).toBe(canonical);
		}

		// Normal sibling Gamma's children must NOT be shoved hundreds of px away by Beta/Alpha's synthetic width.
		const gammaPos = hybridById.get(gamma.id)!;
		const gammaChildPos = hybridById.get(gamma.children[0]!.id)!;
		const dx =
			gammaPos.x > hybridRoot.x
				? gammaChildPos.x - (gammaPos.x + gammaPos.width)
				: gammaPos.x - (gammaChildPos.x + gammaChildPos.width);
		expect(dx).toBeGreaterThanOrEqual(70);
		expect(dx).toBeLessThan(180);
	});

	it("supports all 4 sub-layout engines cleanly on left and right sides of bilateral-tree and on tree orientations", () => {
		const subEngines = [
			FISHBONE_LAYOUT_ENGINE_ID,
			MATRIX_LAYOUT_ENGINE_ID,
			ORG_CHART_LAYOUT_ENGINE_ID,
			RADIAL_LAYOUT_ENGINE_ID,
		] as const;

		for (const subEngine of subEngines) {
			const doc = createRichTestDoc();
			const rightBranch = doc.root.children[0]!;
			const leftBranch = doc.root.children[1]!;

			const bilateralResult = computeHybridMindMapLayout({
				request: {
					layoutId: `bilateral-${subEngine}`,
					documentId: doc.root.id,
					revision: 1,
					engineId: BILATERAL_TREE_LAYOUT_ENGINE_ID,
					root: doc.root,
					sizes: createVariableSizes(doc.root),
					nodeInsets: createSampleInsets(doc.root),
					orientation: "left-to-right",
					collapsedIds: new Set(),
					spacing: {
						primaryGap: 72,
						secondaryGap: 24,
						siblingGap: 24,
						subtreeGap: 32,
					},
					options: {},
				},
				layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
				nodeLayouts: new Map([
					[rightBranch.id, subEngine],
					[leftBranch.id, subEngine],
				]),
			});

			assertZeroOverlaps(bilateralResult.nodes);
			assertBoundsContainScene(bilateralResult);

			const byId = new Map(bilateralResult.nodes.map((n) => [n.node.id, n]));
			for (const branchId of [rightBranch.id, leftBranch.id]) {
				const edge = bilateralResult.edges.find(
					(e) => e.fromId === doc.root.id && e.toId === branchId,
				)!;
				expect(edge.path).toBeDefined();
				const parentPos = byId.get(edge.fromId)!;
				const targetPos = byId.get(edge.toId)!;
				expect(
					pointDistanceToBoxBorder(edge.path!.start, parentPos),
				).toBeLessThan(1);
				expect(
					pointDistanceToBoxBorder(getPathEnd(edge.path!), targetPos),
				).toBeLessThan(1);
			}
		}

		const orientations: LayoutOrientation[] = [
			"left-to-right",
			"right-to-left",
			"top-to-bottom",
			"bottom-to-top",
		];
		for (const orientation of orientations) {
			const doc = createRichTestDoc();
			const branchA = doc.root.children[0]!;
			const branchB = doc.root.children[1]!;
			const branchC = doc.root.children[2]!;
			const branchD = doc.root.children[3]!;

			const treeHybrid = computeHybridMindMapLayout({
				request: {
					layoutId: `tree-${orientation}`,
					documentId: doc.root.id,
					revision: 1,
					engineId: TREE_LAYOUT_ENGINE_ID,
					root: doc.root,
					sizes: createVariableSizes(doc.root),
					orientation,
					collapsedIds: new Set(),
					spacing: {
						primaryGap: 72,
						secondaryGap: 24,
						siblingGap: 24,
						subtreeGap: 32,
					},
					options: { alignSameLevel: true },
				},
				layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
				nodeLayouts: new Map([
					[branchA.id, MATRIX_LAYOUT_ENGINE_ID],
					[branchB.id, FISHBONE_LAYOUT_ENGINE_ID],
					[branchC.id, ORG_CHART_LAYOUT_ENGINE_ID],
					[branchD.id, RADIAL_LAYOUT_ENGINE_ID],
				]),
			});

			assertZeroOverlaps(treeHybrid.nodes);
			assertBoundsContainScene(treeHybrid);
			expect(treeHybrid.nodes.length).toBe(collectNodes(doc.root).length);
		}
	});

	it("supports nested subtree layout overrides without overlap", () => {
		const doc = parseMarkdown(
			[
				"# Parent Branch",
				"## Nested Fishbone",
				"- Cause A",
				"  - Leaf A1",
				"- Cause B",
				"  - Leaf B1",
				"## Normal Sibling",
				"- Detail X",
				"# Opposite Branch",
				"- Item 1",
			].join("\n"),
			"nested.md",
			"Root",
		);
		const parentBranch = doc.root.children[0]!;
		const nestedFishbone = parentBranch.children[0]!;

		const result = computeHybridMindMapLayout({
			request: {
				layoutId: "nested-hybrid",
				documentId: doc.root.id,
				revision: 1,
				engineId: BILATERAL_TREE_LAYOUT_ENGINE_ID,
				root: doc.root,
				sizes: createVariableSizes(doc.root),
				orientation: "left-to-right",
				collapsedIds: new Set(),
				spacing: {
					primaryGap: 72,
					secondaryGap: 24,
					siblingGap: 24,
					subtreeGap: 32,
				},
				options: {},
			},
			layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
			nodeLayouts: new Map([
				[parentBranch.id, ORG_CHART_LAYOUT_ENGINE_ID],
				[nestedFishbone.id, FISHBONE_LAYOUT_ENGINE_ID],
			]),
		});

		assertZeroOverlaps(result.nodes);
		assertBoundsContainScene(result);
		expect(result.nodes.length).toBe(collectNodes(doc.root).length);
	});

	it("mirrors standalone matrix across all 4 orientations and routes column-1 connectors around column-0 nodes", () => {
		const doc = parseMarkdown(
			[
				"# Q1 High Impact",
				"- Launch core feature",
				"# Q2 Strategic",
				"- Platform refactor",
				"# Q3 Operations",
				"- Automate billing",
				"# Q4 Nice To Have",
				"- Polish tooltips",
			].join("\n"),
			"matrix-all.md",
			"Decision Matrix",
		);
		const matrixEngine = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve(
			MATRIX_LAYOUT_ENGINE_ID,
		);
		const sizes = createVariableSizes(doc.root);
		const orientations: LayoutOrientation[] = [
			"left-to-right",
			"right-to-left",
			"top-to-bottom",
			"bottom-to-top",
		];

		for (const orientation of orientations) {
			const result = matrixEngine.layout({
				layoutId: `matrix-${orientation}`,
				documentId: doc.root.id,
				revision: 1,
				engineId: MATRIX_LAYOUT_ENGINE_ID,
				root: doc.root,
				sizes,
				orientation,
				collapsedIds: new Set(),
				spacing: {
					primaryGap: 72,
					secondaryGap: 24,
					siblingGap: 24,
					subtreeGap: 36,
				},
				options: {},
			});

			assertZeroOverlaps(result.nodes);
			assertBoundsContainScene(result);

			const byId = new Map(result.nodes.map((n) => [n.node.id, n]));
			const rootPos = byId.get(doc.root.id)!;
			const q1Pos = byId.get(doc.root.children[0]!.id)!;
			const q2Pos = byId.get(doc.root.children[1]!.id)!;

			if (orientation === "right-to-left") {
				expect(q1Pos.x + q1Pos.width).toBeLessThan(rootPos.x);
				expect(q2Pos.x + q2Pos.width).toBeLessThan(rootPos.x);
			} else if (orientation === "left-to-right") {
				expect(q1Pos.x).toBeGreaterThan(rootPos.x + rootPos.width);
			} else if (orientation === "bottom-to-top") {
				expect(q1Pos.y + q1Pos.height).toBeLessThan(rootPos.y);
			} else {
				expect(q1Pos.y).toBeGreaterThan(rootPos.y + rootPos.height);
			}

			// Edge from root to Q2 (column 1) must NOT pass straight through Q1 (column 0).
			const q2Edge = result.edges.find(
				(e) => e.fromId === doc.root.id && e.toId === q2Pos.node.id,
			)!;
			expect(q2Edge.preservePathGeometry).toBe(true);
			const pts = [q2Edge.path!.start, ...q2Edge.path!.segments.map((s) => s.to)];
			for (let i = 0; i < pts.length - 1; i += 1) {
				expect(segmentIntersectsRect(pts[i]!, pts[i + 1]!, q1Pos, 1)).toBe(false);
			}
		}
	});

	it("prevents skewed radial leaf weights from overlapping and anchors radial edges on node borders", () => {
		const doc = parseMarkdown(
			[
				"# Heavy Branch",
				"- L1",
				"- L2",
				"- L3",
				"- L4",
				"- L5",
				"- L6",
				"- L7",
				"- L8",
				"# Small A",
				"# Small B",
				"# Small C",
				"# Small D",
			].join("\n"),
			"radial-skewed.md",
			"Radial Center",
		);
		const engine = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve(
			RADIAL_LAYOUT_ENGINE_ID,
		);
		const result = engine.layout({
			layoutId: "radial-skew",
			documentId: doc.root.id,
			revision: 1,
			engineId: RADIAL_LAYOUT_ENGINE_ID,
			root: doc.root,
			sizes: createVariableSizes(doc.root),
			orientation: "left-to-right",
			collapsedIds: new Set(),
			spacing: {
				primaryGap: 72,
				secondaryGap: 24,
				siblingGap: 24,
				subtreeGap: 32,
			},
			options: {},
		});

		assertZeroOverlaps(result.nodes);
		assertBoundsContainScene(result);

		const byId = new Map(result.nodes.map((n) => [n.node.id, n]));
		for (const edge of result.edges) {
			expect(edge.preservePathGeometry).toBe(true);
			const from = byId.get(edge.fromId)!;
			const to = byId.get(edge.toId)!;
			expect(pointDistanceToBoxBorder(edge.path!.start, from)).toBeLessThan(1);
			expect(pointDistanceToBoxBorder(getPathEnd(edge.path!), to)).toBeLessThan(1);
		}
	});

	it("preserves hybrid fishbone and matrix SVG edge paths in DomSvgMindMapRenderer and export", async () => {
		const doc = parseMarkdown(
			[
				"# Right Branch",
				"- R1",
				"- R2",
				"# Left Fishbone",
				"## People",
				"- Experience",
				"## Method",
				"- Checklist",
			].join("\n"),
			"render-hybrid.md",
			"Root Topic",
		);
		const leftFishbone = doc.root.children[1]!;

		let presentation = createDefaultMindMapPresentation("left-to-right");
		presentation = applyMindMapPresentationPatch(
			presentation,
			{
				styleId: "technical-draft",
				layout: {
					...presentation.layout,
					engineId: BILATERAL_TREE_LAYOUT_ENGINE_ID,
					orientation: "left-to-right",
				},
				nodeLayouts: new Map([[leftFishbone.id, FISHBONE_LAYOUT_ENGINE_ID]]),
			},
			{
				capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
			},
		);
		expect(presentation.theme.tokens.edge.routing).toBe("orthogonal");

		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.appendChild(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		const input = {
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en" as const,
			colorScheme: "light" as const,
			presentation,
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.mount(container);
		renderer.render(input);

		// Verify rendered SVG preserves the 2-segment fishbone spine->rib path (not overwritten with horizontal/orthogonal elbow).
		const peopleId = leftFishbone.children[0]!.id;
		const fishEdgeEl = container.querySelector<SVGPathElement>(
			`path[data-obmind-edge-to="${peopleId}"]`,
		);
		expect(fishEdgeEl).not.toBeNull();
		const d = fishEdgeEl!.getAttribute("d") ?? "";
		const lineSegments = d.match(/ L /gu) ?? [];
		expect(lineSegments.length).toBe(2);

		// Verify export scene capture also preserves the same angled fishbone rib path.
		const scene = await renderer.captureExportScene({ scope: "full-map" });
		const serialized = serializeMindMapExportSceneToSvg(scene, {
			background: "transparent",
			padding: 24,
		});
		expect(serialized.svg).toContain(d);

		renderer.destroy();
	});
});
