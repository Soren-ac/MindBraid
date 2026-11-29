import type { LayoutOrientation, MindMapNode } from "../core/model";
import { resolveBilateralBranchSides } from "../layout/bilateral-layout";
import type { LayoutNodeInset, PositionedNode } from "../layout/layout";
import { resolveMindMapTimelineLayoutOptions } from "../layout/layout-options";
import {
	DEFAULT_MIND_MAP_BOUNDARY_PADDING,
	DEFAULT_MIND_MAP_SUMMARY_PADDING,
	estimateMindMapDecorationTextWidth,
	type MindMapSummaryBracketSide,
} from "./decorations";
import type { MindMapDecoration } from "./presentation";

const BOUNDARY_LABEL_HEIGHT_ALLOWANCE = 20;
const SUMMARY_BRACKET_CLEARANCE_ALLOWANCE = 10;

interface MutableNodeInset {
	top: number;
	right: number;
	bottom: number;
	left: number;
}

interface VisibleTreeIndex {
	readonly parentById: ReadonlyMap<string, string | null>;
	readonly visibleChildrenById: ReadonlyMap<string, readonly MindMapNode[]>;
	readonly siblingIndexById: ReadonlyMap<string, number>;
	readonly siblingCountById: ReadonlyMap<string, number>;
	readonly depthById: ReadonlyMap<string, number>;
	readonly preorderIndexById: ReadonlyMap<string, number>;
	readonly topLevelBranchIndexById: ReadonlyMap<string, number>;
}

export interface MindMapDecorationSceneMetadata {
	readonly expandedNodeIdsByDecorationId: ReadonlyMap<
		string,
		readonly string[]
	>;
	readonly summarySideByDecorationId: ReadonlyMap<
		string,
		MindMapSummaryBracketSide
	>;
}

export interface MindMapDecorationLayoutInput {
	readonly root: MindMapNode;
	readonly collapsedIds: ReadonlySet<string>;
	readonly decorations: readonly MindMapDecoration[];
	readonly engineId: string;
	readonly orientation: LayoutOrientation;
	readonly layoutOptions: Readonly<Record<string, unknown>>;
	readonly boundaryPadding?: number;
	readonly summaryPadding?: number;
	readonly placedNodes?: readonly PositionedNode[];
}

export function expandMindMapDecorationSubtreeNodeIds(
	root: MindMapNode,
	collapsedIds: ReadonlySet<string>,
	nodeIds: readonly string[],
): readonly string[] {
	const targetSet = new Set(nodeIds);
	if (targetSet.size === 0) {
		return [];
	}
	const expanded: string[] = [];
	const seen = new Set<string>();

	const visit = (node: MindMapNode, ancestorIncluded: boolean): void => {
		const included = ancestorIncluded || targetSet.has(node.id);
		if (included && !seen.has(node.id)) {
			seen.add(node.id);
			expanded.push(node.id);
		}
		if (collapsedIds.has(node.id)) {
			return;
		}
		for (const child of node.children) {
			visit(child, included);
		}
	};

	visit(root, false);
	return expanded;
}

export function resolveMindMapDecorationSceneMetadata(
	input: MindMapDecorationLayoutInput,
): MindMapDecorationSceneMetadata {
	const expandedNodeIdsByDecorationId = new Map<string, readonly string[]>();
	const summarySideByDecorationId = new Map<
		string,
		MindMapSummaryBracketSide
	>();

	const hasBoundaryOrSummary = input.decorations.some(
		(decoration) =>
			decoration.kind === "boundary" || decoration.kind === "summary",
	);
	if (!hasBoundaryOrSummary) {
		return { expandedNodeIdsByDecorationId, summarySideByDecorationId };
	}

	const treeIndex = indexVisibleTree(input.root, input.collapsedIds);
	const bilateralSides =
		input.engineId === "bilateral-tree"
			? resolveBilateralBranchSides(
					input.root,
					input.collapsedIds,
					input.layoutOptions,
				)
			: null;
	const placedById =
		input.placedNodes === undefined
			? null
			: new Map(input.placedNodes.map((node) => [node.node.id, node]));

	for (const decoration of input.decorations) {
		if (decoration.kind !== "boundary" && decoration.kind !== "summary") {
			continue;
		}
		const expandedIds = expandMindMapDecorationSubtreeNodeIds(
			input.root,
			input.collapsedIds,
			decoration.nodeIds,
		);
		expandedNodeIdsByDecorationId.set(
			decoration.id,
			expandedIds.length > 0 ? expandedIds : [...decoration.nodeIds],
		);
		if (decoration.kind === "summary") {
			summarySideByDecorationId.set(
				decoration.id,
				resolveSummarySideForDecoration(
					expandedIds.length > 0 ? expandedIds : decoration.nodeIds,
					input,
					treeIndex,
					bilateralSides,
					placedById,
				),
			);
		}
	}

	return { expandedNodeIdsByDecorationId, summarySideByDecorationId };
}

export function computeMindMapDecorationLayoutInsets(
	input: MindMapDecorationLayoutInput,
): ReadonlyMap<string, LayoutNodeInset> {
	const activeDecorations = input.decorations.filter(
		(decoration) =>
			decoration.kind === "boundary" || decoration.kind === "summary",
	);
	if (activeDecorations.length === 0) {
		return new Map();
	}

	const boundaryPadding =
		input.boundaryPadding ?? DEFAULT_MIND_MAP_BOUNDARY_PADDING;
	const summaryPadding =
		input.summaryPadding ?? DEFAULT_MIND_MAP_SUMMARY_PADDING;

	const treeIndex = indexVisibleTree(input.root, input.collapsedIds);
	const bilateralSides =
		input.engineId === "bilateral-tree"
			? resolveBilateralBranchSides(
					input.root,
					input.collapsedIds,
					input.layoutOptions,
				)
			: null;
	const metadata = resolveMindMapDecorationSceneMetadata(input);

	const insets = new Map<string, MutableNodeInset>();
	const boundaryMemberIds = new Set<string>();
	const verticalListLayout = isVerticalListLayout(
		input.engineId,
		input.orientation,
	);
	const verticalGrowthTree = isVerticalGrowthTree(
		input.engineId,
		input.orientation,
	);

	// 1. Reserve space for boundaries first
	for (const decoration of activeDecorations) {
		if (decoration.kind !== "boundary") {
			continue;
		}
		const expandedIds =
			metadata.expandedNodeIdsByDecorationId.get(decoration.id) ??
			decoration.nodeIds;
		const memberIds = expandedIds.filter((id) =>
			treeIndex.preorderIndexById.has(id),
		);
		if (memberIds.length === 0) {
			continue;
		}
		for (const id of memberIds) {
			boundaryMemberIds.add(id);
		}
		const labelAllowance =
			decoration.label !== undefined ? BOUNDARY_LABEL_HEIGHT_ALLOWANCE : 0;

		applyBoundaryInsets(
			insets,
			new Set(memberIds),
			memberIds,
			treeIndex,
			{
				verticalListLayout,
				verticalGrowthTree,
				orientation: input.orientation,
				engineId: input.engineId,
				layoutOptions: input.layoutOptions,
				bilateralSides,
			},
			boundaryPadding,
			labelAllowance,
		);
	}

	// 2. Reserve space for summaries on top of boundary space so columns/branches clear both
	const accumulatedSummaryByNodeSide = new Map<string, MutableNodeInset>();

	for (const decoration of activeDecorations) {
		if (decoration.kind !== "summary") {
			continue;
		}
		const expandedIds =
			metadata.expandedNodeIdsByDecorationId.get(decoration.id) ??
			decoration.nodeIds;
		const memberIds = expandedIds.filter((id) =>
			treeIndex.preorderIndexById.has(id),
		);
		if (memberIds.length === 0) {
			continue;
		}
		const side = metadata.summarySideByDecorationId.get(decoration.id) ?? "right";
		const hasSharedBoundary = memberIds.some((id) =>
			boundaryMemberIds.has(id),
		);
		const textWidth = estimateMindMapDecorationTextWidth(decoration.text);
		const clearanceBoost = hasSharedBoundary
			? SUMMARY_BRACKET_CLEARANCE_ALLOWANCE
			: 0;
		const requiredSpan =
			side === "left" || side === "right"
				? summaryPadding + 16 + textWidth + 14 + clearanceBoost
				: summaryPadding + 28 + clearanceBoost;

		const memberSet = new Set(memberIds);
		const anchorIds = resolveSummaryInsetAnchorNodeIds(
			memberIds,
			memberSet,
			side,
			treeIndex,
			verticalListLayout,
		);
		for (const id of anchorIds) {
			const acc = ensureMutableInset(accumulatedSummaryByNodeSide, id);
			acc[side] += requiredSpan;
		}
	}

	for (const [nodeId, summaryInset] of accumulatedSummaryByNodeSide) {
		const target = ensureMutableInset(insets, nodeId);
		target.top += summaryInset.top;
		target.right += summaryInset.right;
		target.bottom += summaryInset.bottom;
		target.left += summaryInset.left;
	}

	return insets;
}

function resolveSummarySideForDecoration(
	memberIds: readonly string[],
	input: MindMapDecorationLayoutInput,
	treeIndex: VisibleTreeIndex,
	bilateralSides: ReadonlyMap<string, "positive" | "negative"> | null,
	placedById: ReadonlyMap<string, PositionedNode> | null,
): MindMapSummaryBracketSide {
	switch (input.engineId) {
		case "org-chart":
			return input.orientation === "bottom-to-top" ? "top" : "bottom";
		case "brace-tree":
		case "fishbone":
			return input.orientation === "right-to-left" ? "left" : "right";
		case "matrix":
			return "right";
		case "timeline": {
			if (
				input.orientation === "left-to-right" ||
				input.orientation === "right-to-left"
			) {
				return input.orientation === "right-to-left" ? "left" : "right";
			}
			const options = resolveMindMapTimelineLayoutOptions(input.layoutOptions);
			if (options.branchPlacement === "same-side") {
				return "right";
			}
			const allLeft = memberIds.every((id) => {
				const branchIndex = treeIndex.topLevelBranchIndexById.get(id);
				return branchIndex !== undefined && branchIndex % 2 === 1;
			});
			return allLeft ? "left" : "right";
		}
		case "bilateral-tree": {
			const allNegative =
				bilateralSides !== null &&
				memberIds.length > 0 &&
				memberIds.every((id) => bilateralSides.get(id) === "negative");
			const horizontal =
				input.orientation === "left-to-right" ||
				input.orientation === "right-to-left";
			if (horizontal) {
				const positiveSide =
					input.orientation === "right-to-left" ? "left" : "right";
				const negativeSide = positiveSide === "right" ? "left" : "right";
				return allNegative ? negativeSide : positiveSide;
			}
			const positiveSide =
				input.orientation === "bottom-to-top" ? "top" : "bottom";
			const negativeSide = positiveSide === "bottom" ? "top" : "bottom";
			return allNegative ? negativeSide : positiveSide;
		}
		case "radial": {
			if (placedById !== null) {
				const rootPlaced = placedById.get(input.root.id);
				const rootCx =
					rootPlaced !== undefined
						? rootPlaced.x + rootPlaced.width / 2
						: 0;
				const rootCy =
					rootPlaced !== undefined
						? rootPlaced.y + rootPlaced.height / 2
						: 0;
				let sumX = 0;
				let sumY = 0;
				let count = 0;
				for (const id of memberIds) {
					const placed = placedById.get(id);
					if (placed === undefined) {
						continue;
					}
					sumX += placed.x + placed.width / 2;
					sumY += placed.y + placed.height / 2;
					count += 1;
				}
				if (count > 0) {
					const dx = sumX / count - rootCx;
					const dy = sumY / count - rootCy;
					if (Math.abs(dx) >= Math.abs(dy)) {
						return dx >= 0 ? "right" : "left";
					}
					return dy >= 0 ? "bottom" : "top";
				}
			}
			return "right";
		}
		default:
			switch (input.orientation) {
				case "right-to-left":
					return "left";
				case "top-to-bottom":
					return "bottom";
				case "bottom-to-top":
					return "top";
				default:
					return "right";
			}
	}
}

function applyBoundaryInsets(
	insets: Map<string, MutableNodeInset>,
	memberSet: ReadonlySet<string>,
	memberIds: readonly string[],
	treeIndex: VisibleTreeIndex,
	context: {
		readonly verticalListLayout: boolean;
		readonly verticalGrowthTree: boolean;
		readonly orientation: LayoutOrientation;
		readonly engineId: string;
		readonly layoutOptions: Readonly<Record<string, unknown>>;
		readonly bilateralSides: ReadonlyMap<string, "positive" | "negative"> | null;
	},
	boundaryPadding: number,
	labelAllowance: number,
): void {
	if (context.verticalListLayout) {
		const ordered = [...memberIds].sort(
			(a, b) =>
				(treeIndex.preorderIndexById.get(a) ?? 0) -
				(treeIndex.preorderIndexById.get(b) ?? 0),
		);
		for (let index = 0; index < ordered.length; index += 1) {
			const nodeId = ordered[index];
			if (nodeId === undefined) {
				continue;
			}
			const inset = ensureMutableInset(insets, nodeId);
			inset.left += boundaryPadding;
			inset.right += boundaryPadding;

			const prevId = ordered[index - 1];
			const currPre = treeIndex.preorderIndexById.get(nodeId) ?? 0;
			const prevPre =
				prevId === undefined
					? -999
					: (treeIndex.preorderIndexById.get(prevId) ?? -999);
			if (index === 0 || prevPre !== currPre - 1) {
				inset.top += boundaryPadding + (index === 0 ? labelAllowance : 0);
			}

			const nextId = ordered[index + 1];
			const nextPre =
				nextId === undefined
					? -999
					: (treeIndex.preorderIndexById.get(nextId) ?? -999);
			if (index === ordered.length - 1 || nextPre !== currPre + 1) {
				inset.bottom += boundaryPadding;
			}
		}
		return;
	}

	if (context.verticalGrowthTree) {
		const inverted = context.orientation === "bottom-to-top";
		for (const nodeId of memberIds) {
			const inset = ensureMutableInset(insets, nodeId);
			const parentId = treeIndex.parentById.get(nodeId) ?? null;
			const parentInGroup = parentId !== null && memberSet.has(parentId);
			const children = treeIndex.visibleChildrenById.get(nodeId) ?? [];
			const hasChildInGroup = children.some((child) => memberSet.has(child.id));

			if (!parentInGroup) {
				if (inverted) {
					inset.bottom += boundaryPadding;
				} else {
					inset.top += boundaryPadding + labelAllowance;
				}
			}
			if (!hasChildInGroup) {
				if (inverted) {
					inset.top += boundaryPadding + labelAllowance;
				} else {
					inset.bottom += boundaryPadding;
				}
			}
			if (isOnLeadingSiblingContour(nodeId, memberSet, treeIndex)) {
				inset.left += boundaryPadding;
			}
			if (isOnTrailingSiblingContour(nodeId, memberSet, treeIndex)) {
				inset.right += boundaryPadding;
			}
		}
		return;
	}

	// Horizontal growth trees (tree L-R/R-L, bilateral horizontal, matrix, fishbone, vertical timeline, radial)
	const timelineOptions =
		context.engineId === "timeline"
			? resolveMindMapTimelineLayoutOptions(context.layoutOptions)
			: null;

	for (const nodeId of memberIds) {
		const inset = ensureMutableInset(insets, nodeId);
		const parentId = treeIndex.parentById.get(nodeId) ?? null;
		const parentInGroup = parentId !== null && memberSet.has(parentId);
		const children = treeIndex.visibleChildrenById.get(nodeId) ?? [];
		const hasChildInGroup = children.some((child) => memberSet.has(child.id));

		if (isOnLeadingSiblingContour(nodeId, memberSet, treeIndex)) {
			inset.top += boundaryPadding + labelAllowance;
		}
		if (isOnTrailingSiblingContour(nodeId, memberSet, treeIndex)) {
			inset.bottom += boundaryPadding;
		}

		const leftGrowing = isLeftGrowingNode(
			nodeId,
			context,
			treeIndex,
			timelineOptions?.branchPlacement === "same-side",
		);
		if (!parentInGroup) {
			if (leftGrowing) {
				inset.right += boundaryPadding;
			} else {
				inset.left += boundaryPadding;
			}
		}
		if (!hasChildInGroup) {
			if (leftGrowing) {
				inset.left += boundaryPadding;
			} else {
				inset.right += boundaryPadding;
			}
		}
	}
}

function resolveSummaryInsetAnchorNodeIds(
	memberIds: readonly string[],
	memberSet: ReadonlySet<string>,
	side: MindMapSummaryBracketSide,
	treeIndex: VisibleTreeIndex,
	verticalListLayout: boolean,
): readonly string[] {
	if (verticalListLayout && (side === "left" || side === "right")) {
		return memberIds;
	}

	const contour: string[] = [];
	for (const nodeId of memberIds) {
		const parentId = treeIndex.parentById.get(nodeId) ?? null;
		const parentInGroup = parentId !== null && memberSet.has(parentId);
		const children = treeIndex.visibleChildrenById.get(nodeId) ?? [];
		const hasChildInGroup = children.some((child) => memberSet.has(child.id));

		if (side === "right" || side === "left") {
			if (!hasChildInGroup || !parentInGroup) {
				// Prioritize leaf-side nodes so outward width grows directly beside summary edge
				if (!hasChildInGroup) {
					contour.push(nodeId);
				}
			}
		} else if (side === "bottom") {
			if (isOnTrailingSiblingContour(nodeId, memberSet, treeIndex) || !hasChildInGroup) {
				contour.push(nodeId);
			}
		} else if (side === "top") {
			if (isOnLeadingSiblingContour(nodeId, memberSet, treeIndex) || !parentInGroup) {
				contour.push(nodeId);
			}
		}
	}

	return contour.length > 0 ? contour : memberIds;
}

function isVerticalListLayout(
	engineId: string,
	orientation: LayoutOrientation,
): boolean {
	if (engineId === "brace-tree") {
		return true;
	}
	return (
		engineId === "timeline" &&
		(orientation === "left-to-right" || orientation === "right-to-left")
	);
}

function isVerticalGrowthTree(
	engineId: string,
	orientation: LayoutOrientation,
): boolean {
	if (engineId === "org-chart") {
		return true;
	}
	return (
		(engineId === "tree" || engineId === "bilateral-tree") &&
		(orientation === "top-to-bottom" || orientation === "bottom-to-top")
	);
}

function isLeftGrowingNode(
	nodeId: string,
	context: {
		readonly orientation: LayoutOrientation;
		readonly engineId: string;
		readonly bilateralSides: ReadonlyMap<string, "positive" | "negative"> | null;
	},
	treeIndex: VisibleTreeIndex,
	timelineSameSide: boolean,
): boolean {
	if (context.engineId === "bilateral-tree" && context.bilateralSides !== null) {
		const side = context.bilateralSides.get(nodeId) ?? "positive";
		if (context.orientation === "right-to-left") {
			return side === "positive";
		}
		return side === "negative";
	}
	if (context.engineId === "timeline") {
		if (timelineSameSide) {
			return false;
		}
		const branchIndex = treeIndex.topLevelBranchIndexById.get(nodeId);
		return branchIndex !== undefined && branchIndex % 2 === 1;
	}
	return context.orientation === "right-to-left";
}

function isOnLeadingSiblingContour(
	nodeId: string,
	memberSet: ReadonlySet<string>,
	treeIndex: VisibleTreeIndex,
): boolean {
	let currentId: string | null = nodeId;
	while (currentId !== null && memberSet.has(currentId)) {
		const parentId: string | null = treeIndex.parentById.get(currentId) ?? null;
		if (parentId !== null && memberSet.has(parentId)) {
			const siblingIndex = treeIndex.siblingIndexById.get(currentId) ?? 0;
			const siblings = treeIndex.visibleChildrenById.get(parentId) ?? [];
			const prevSibling = siblingIndex > 0 ? siblings[siblingIndex - 1] : undefined;
			if (prevSibling !== undefined && memberSet.has(prevSibling.id)) {
				return false;
			}
		}
		currentId = parentId;
	}
	return true;
}

function isOnTrailingSiblingContour(
	nodeId: string,
	memberSet: ReadonlySet<string>,
	treeIndex: VisibleTreeIndex,
): boolean {
	let currentId: string | null = nodeId;
	while (currentId !== null && memberSet.has(currentId)) {
		const parentId: string | null = treeIndex.parentById.get(currentId) ?? null;
		if (parentId !== null && memberSet.has(parentId)) {
			const siblingIndex = treeIndex.siblingIndexById.get(currentId) ?? 0;
			const siblings = treeIndex.visibleChildrenById.get(parentId) ?? [];
			const nextSibling =
				siblingIndex + 1 < siblings.length
					? siblings[siblingIndex + 1]
					: undefined;
			if (nextSibling !== undefined && memberSet.has(nextSibling.id)) {
				return false;
			}
		}
		currentId = parentId;
	}
	return true;
}

function ensureMutableInset(
	map: Map<string, MutableNodeInset>,
	nodeId: string,
): MutableNodeInset {
	const existing = map.get(nodeId);
	if (existing !== undefined) {
		return existing;
	}
	const created: MutableNodeInset = { top: 0, right: 0, bottom: 0, left: 0 };
	map.set(nodeId, created);
	return created;
}

function indexVisibleTree(
	root: MindMapNode,
	collapsedIds: ReadonlySet<string>,
): VisibleTreeIndex {
	const parentById = new Map<string, string | null>();
	const visibleChildrenById = new Map<string, readonly MindMapNode[]>();
	const siblingIndexById = new Map<string, number>();
	const siblingCountById = new Map<string, number>();
	const depthById = new Map<string, number>();
	const preorderIndexById = new Map<string, number>();
	const topLevelBranchIndexById = new Map<string, number>();
	let preorder = 0;

	const visit = (
		node: MindMapNode,
		parentId: string | null,
		siblingIndex: number,
		siblingCount: number,
		depth: number,
		branchIndex: number | null,
	): void => {
		parentById.set(node.id, parentId);
		siblingIndexById.set(node.id, siblingIndex);
		siblingCountById.set(node.id, siblingCount);
		depthById.set(node.id, depth);
		preorderIndexById.set(node.id, preorder);
		preorder += 1;
		if (branchIndex !== null) {
			topLevelBranchIndexById.set(node.id, branchIndex);
		}
		if (collapsedIds.has(node.id)) {
			visibleChildrenById.set(node.id, []);
			return;
		}
		const children = node.children;
		visibleChildrenById.set(node.id, children);
		for (let index = 0; index < children.length; index += 1) {
			const child = children[index];
			if (child !== undefined) {
				visit(
					child,
					node.id,
					index,
					children.length,
					depth + 1,
					depth === 0 ? index : branchIndex,
				);
			}
		}
	};

	visit(root, null, 0, 1, 0, null);
	return {
		parentById,
		visibleChildrenById,
		siblingIndexById,
		siblingCountById,
		depthById,
		preorderIndexById,
		topLevelBranchIndexById,
	};
}
