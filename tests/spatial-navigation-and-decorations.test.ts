// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";

import {
	captureDocumentAnnotations,
	createAnnotationStore,
	hydrateDocumentAnnotations,
} from "../src/application/persistence/annotations";
import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import { parseMarkdown } from "../src/core/parser";
import {
	applyMindMapDecorationCommand,
	createMindMapDecorationCommandState,
	createMindMapRelationshipDecorationDraft,
	resolveMindMapDecorationGeometry,
} from "../src/presentation/decorations";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	type MindMapInteractionEvent,
} from "../src/presentation/presentation";
import {
	createVisibleMindMapNavigation,
	resolveMindMapNavigationKeyIntent,
	resolveMindMapSpatialArrowTarget,
	type MindMapSpatialNavigationNode,
} from "../src/topic/interaction/node-navigation";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

afterEach(() => {
	document.body.replaceChildren();
});

const TREE_MARKDOWN = [
	"# Branch Left",
	"- Left Child",
	"# Branch Right",
	"- Right Child",
	"- Right Second",
].join("\n");

describe("spatial arrow navigation", () => {
	it("navigates both sides symmetrically in bilateral-tree", () => {
		const doc = parseMarkdown(TREE_MARKDOWN, "Center.md", "Center");
		const navigation = createVisibleMindMapNavigation(doc.root, new Set());
		const leftBranch = doc.root.children[0]!;
		const leftChild = leftBranch.children[0]!;
		const rightBranch = doc.root.children[1]!;
		const positioned = new Map<string, MindMapSpatialNavigationNode>([
			[
				doc.root.id,
				{ nodeId: doc.root.id, x: 0, y: 0, width: 100, height: 40, depth: 0 },
			],
			[
				leftBranch.id,
				{ nodeId: leftBranch.id, x: -200, y: 0, width: 100, height: 36, depth: 1 },
			],
			[
				leftChild.id,
				{ nodeId: leftChild.id, x: -360, y: 0, width: 100, height: 32, depth: 2 },
			],
			[
				rightBranch.id,
				{ nodeId: rightBranch.id, x: 200, y: 0, width: 100, height: 36, depth: 1 },
			],
		]);

		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "bilateral-tree",
				orientation: "left-to-right",
				key: "ArrowLeft",
				fromNodeId: doc.root.id,
				navigation,
				positionedNodes: positioned,
				rootId: doc.root.id,
			}),
		).toBe(leftBranch.id);

		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "bilateral-tree",
				orientation: "left-to-right",
				key: "ArrowRight",
				fromNodeId: doc.root.id,
				navigation,
				positionedNodes: positioned,
				rootId: doc.root.id,
			}),
		).toBe(rightBranch.id);

		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "bilateral-tree",
				orientation: "left-to-right",
				key: "ArrowRight",
				fromNodeId: leftBranch.id,
				navigation,
				positionedNodes: positioned,
				rootId: doc.root.id,
			}),
		).toBe(doc.root.id);
	});

	it("follows reading order for brace-tree and spine axes for timeline & fishbone", () => {
		const doc = parseMarkdown(TREE_MARKDOWN, "Center.md", "Center");
		const navigation = createVisibleMindMapNavigation(doc.root, new Set());
		const leftBranch = doc.root.children[0]!;
		const leftChild = leftBranch.children[0]!;
		const rightBranch = doc.root.children[1]!;

		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "brace-tree",
				orientation: "left-to-right",
				key: "ArrowDown",
				fromNodeId: leftBranch.id,
				navigation,
				rootId: doc.root.id,
			}),
		).toBe(leftChild.id);

		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "timeline",
				orientation: "left-to-right",
				key: "ArrowRight",
				fromNodeId: leftBranch.id,
				navigation,
				rootId: doc.root.id,
			}),
		).toBe(rightBranch.id);

		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "timeline",
				orientation: "left-to-right",
				key: "ArrowDown",
				fromNodeId: leftBranch.id,
				navigation,
				rootId: doc.root.id,
			}),
		).toBe(leftChild.id);

		const positionedFishbone = new Map<string, MindMapSpatialNavigationNode>([
			[
				doc.root.id,
				{ nodeId: doc.root.id, x: 0, y: 0, width: 100, height: 40, depth: 0 },
			],
			[
				leftBranch.id,
				{ nodeId: leftBranch.id, x: 180, y: -120, width: 100, height: 36, depth: 1 },
			],
		]);
		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "fishbone",
				orientation: "left-to-right",
				key: "ArrowRight",
				fromNodeId: leftBranch.id,
				navigation,
				positionedNodes: positionedFishbone,
				rootId: doc.root.id,
			}),
		).toBe(rightBranch.id);
		expect(
			resolveMindMapSpatialArrowTarget({
				engineId: "fishbone",
				orientation: "left-to-right",
				key: "ArrowUp",
				fromNodeId: leftBranch.id,
				navigation,
				positionedNodes: positionedFishbone,
				rootId: doc.root.id,
			}),
		).toBe(doc.root.id);
	});

	it("supports Alt+ArrowLeft/Right sibling reordering on vertical orientations", () => {
		expect(
			resolveMindMapNavigationKeyIntent({
				key: "ArrowLeft",
				altKey: true,
				orientation: "top-to-bottom",
			}),
		).toEqual({ type: "move-sibling", direction: "previous" });
		expect(
			resolveMindMapNavigationKeyIntent({
				key: "ArrowRight",
				altKey: true,
				orientation: "top-to-bottom",
			}),
		).toEqual({ type: "move-sibling", direction: "next" });
	});
});

describe("relationship controlOffset and direct canvas handles", () => {
	it("validates, persists, hydrates, and applies controlOffset on relationships", () => {
		const doc = parseMarkdown("# One\n# Two", "Map.md", "Map");
		const one = doc.root.children[0]!;
		const two = doc.root.children[1]!;

		const state = createMindMapDecorationCommandState([], null);
		const created = applyMindMapDecorationCommand(
			state,
			{
				type: "create",
				decoration: createMindMapRelationshipDecorationDraft([one.id, two.id], {
					id: "rel-curve",
					label: "Depends",
					controlOffset: { x: 40, y: -60 },
				}),
			},
			{ nodeIds: new Set([one.id, two.id]) },
		);

		const defaultResolution = resolveMindMapDecorationGeometry(
			[
				{
					id: "rel-default",
					kind: "relationship",
					fromNodeId: one.id,
					toNodeId: two.id,
				},
			],
			{
				nodeBounds: [
					{ id: one.id, x: 0, y: 0, width: 100, height: 40 },
					{ id: two.id, x: 240, y: 0, width: 100, height: 40 },
				],
			},
		);
		const offsetResolution = resolveMindMapDecorationGeometry(
			created.decorations,
			{
				nodeBounds: [
					{ id: one.id, x: 0, y: 0, width: 100, height: 40 },
					{ id: two.id, x: 240, y: 0, width: 100, height: 40 },
				],
			},
		);

		const relDefault = defaultResolution.descriptors[0]!;
		const relOffset = offsetResolution.descriptors[0]!;
		expect(relDefault.kind).toBe("relationship");
		expect(relOffset.kind).toBe("relationship");
		if (
			relDefault.kind === "relationship" &&
			relOffset.kind === "relationship"
		) {
			expect(relOffset.control.x).toBeCloseTo(relDefault.control.x + 40, 1);
			expect(relOffset.control.y).toBeCloseTo(relDefault.control.y - 60, 1);
		}

		const basePresentation = createDefaultMindMapPresentation("left-to-right");
		const presentation = {
			...basePresentation,
			decorations: [...created.decorations],
		};
		const captured = captureDocumentAnnotations(
			doc,
			basePresentation,
			presentation,
			new Set(),
			null,
		);
		const store = createAnnotationStore([], [captured]);
		const hydrated = hydrateDocumentAnnotations(
			store,
			doc,
			basePresentation,
			BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
		);
		const hydratedRel = hydrated.presentation.decorations[0];
		expect(hydratedRel?.kind).toBe("relationship");
		if (hydratedRel?.kind === "relationship") {
			expect(hydratedRel.controlOffset).toEqual({ x: 40, y: -60 });
		}
	});

	it("renders a draggable SVG handle on selected relationships", () => {
		const doc = parseMarkdown("# Source\n# Target", "Map.md", "Map");
		const src = doc.root.children[0]!;
		const dst = doc.root.children[1]!;
		const events: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => events.push(event),
		});
		renderer.mount(container);

		const presentation = {
			...createDefaultMindMapPresentation("left-to-right"),
			decorations: [
				{
					id: "rel-1",
					kind: "relationship" as const,
					fromNodeId: src.id,
					toNodeId: dst.id,
				},
			],
		};
		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			colorScheme: "light",
			presentation,
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedDecorationId: "rel-1",
			},
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const handle = container.querySelector<SVGCircleElement>(
			"[data-obmind-decoration-handle='relationship-control']",
		);
		expect(handle).not.toBeNull();
		expect(
			handle?.closest(".obmind-decoration")?.classList.contains(
				"obmind-decoration-selected",
			),
		).toBe(true);
		renderer.destroy();
	});
});
