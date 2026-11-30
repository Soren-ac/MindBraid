import type { LayoutOrientation, MindMapNode } from "../core/model";
import {
	BILATERAL_TREE_LAYOUT_ENGINE_ID,
	getBilateralSideOrientations,
	layoutBilateralTreeWithOverrides,
	resolveBilateralBranchSides,
} from "./bilateral-layout";
import { FISHBONE_LAYOUT_ENGINE_ID } from "./fishbone-layout";
import {
	TREE_LAYOUT_ENGINE_ID,
	calculateLayoutBounds,
	layoutTreeWithInternalOptions,
	transformLayoutPath,
	type LayoutEdge,
	type LayoutEngineResolver,
	type LayoutPath,
	type LayoutPathSegment,
	type LayoutPoint,
	type LayoutRequest,
	type LayoutResult,
	type NodeSize,
	type PositionedNode,
} from "./layout";
import { ORG_CHART_LAYOUT_ENGINE_ID } from "./org-chart-layout";
import {
	RADIAL_LAYOUT_ENGINE_ID,
	layoutRadialWithSector,
	type RadialSectorRange,
} from "./radial-layout";

export interface HybridMindMapLayoutRequest {
	readonly request: LayoutRequest;
	readonly layoutEngines: LayoutEngineResolver;
	readonly nodeLayouts?: ReadonlyMap<string, string>;
}

const DEFAULT_FALLBACK_SIZE: NodeSize = { width: 156, height: 42 };

function indexCanonicalNodes(
	root: MindMapNode,
): ReadonlyMap<string, MindMapNode> {
	const map = new Map<string, MindMapNode>();
	const visit = (node: MindMapNode): void => {
		map.set(node.id, node);
		for (const child of node.children) {
			visit(child);
		}
	};
	visit(root);
	return map;
}

function clonePrunedTree(
	node: MindMapNode,
	overriddenIds: ReadonlySet<string>,
	isRoot: boolean,
): MindMapNode {
	if (!isRoot && overriddenIds.has(node.id)) {
		return {
			...node,
			children: [],
		};
	}
	if (node.children.length === 0) {
		return node;
	}
	return {
		...node,
		children: node.children.map((child) =>
			clonePrunedTree(child, overriddenIds, false),
		),
	};
}

function collectActiveOverriddenNodes(
	root: MindMapNode,
	nodeLayouts: ReadonlyMap<string, string>,
	collapsedIds: ReadonlySet<string>,
	parentEngineId: string,
	layoutEngines: LayoutEngineResolver,
): ReadonlyArray<{
	readonly node: MindMapNode;
	readonly engineId: string;
	readonly depth: number;
}> {
	const matches: Array<{
		readonly node: MindMapNode;
		readonly engineId: string;
		readonly depth: number;
	}> = [];

	const visit = (node: MindMapNode, depth: number): void => {
		if (depth > 0) {
			const overrideId = nodeLayouts.get(node.id);
			if (
				overrideId !== undefined &&
				overrideId !== parentEngineId &&
				!collapsedIds.has(node.id) &&
				node.children.length > 0
			) {
				try {
					layoutEngines.resolve(overrideId);
					matches.push({ node, engineId: overrideId, depth });
					return;
				} catch {
					// Ignore unknown override engine IDs gracefully.
				}
			}
		}
		if (collapsedIds.has(node.id)) {
			return;
		}
		for (const child of node.children) {
			visit(child, depth + 1);
		}
	};

	visit(root, 0);
	return matches;
}

function buildSanitizedSubtreeOptions(
	parentOptions: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
	if (typeof parentOptions.compactness === "string") {
		return { compactness: parentOptions.compactness };
	}
	return {};
}

function resolveEmbeddedRadialSector(
	orientation: LayoutOrientation,
): RadialSectorRange {
	let centerAngle: number;
	switch (orientation) {
		case "right-to-left":
			centerAngle = Math.PI;
			break;
		case "top-to-bottom":
			centerAngle = Math.PI / 2;
			break;
		case "bottom-to-top":
			centerAngle = -Math.PI / 2;
			break;
		case "left-to-right":
		default:
			centerAngle = 0;
			break;
	}
	const halfSpan = (0.75 * Math.PI);
	return {
		startAngle: centerAngle - halfSpan,
		endAngle: centerAngle + halfSpan,
	};
}

function createDirectionalCurvePath(
	from: PositionedNode,
	to: PositionedNode,
	orientation: LayoutOrientation,
): LayoutPath {
	const horizontal =
		orientation === "left-to-right" || orientation === "right-to-left";
	if (horizontal) {
		const ltr = orientation === "left-to-right";
		const start: LayoutPoint = {
			x: ltr ? from.x + from.width : from.x,
			y: from.y + from.height / 2,
		};
		const end: LayoutPoint = {
			x: ltr ? to.x : to.x + to.width,
			y: to.y + to.height / 2,
		};
		const controlX = (start.x + end.x) / 2;
		return {
			start,
			segments: [
				{
					kind: "cubic",
					control1: { x: controlX, y: start.y },
					control2: { x: controlX, y: end.y },
					to: end,
				},
			],
		};
	}

	const ttb = orientation === "top-to-bottom";
	const start: LayoutPoint = {
		x: from.x + from.width / 2,
		y: ttb ? from.y + from.height : from.y,
	};
	const end: LayoutPoint = {
		x: to.x + to.width / 2,
		y: ttb ? to.y : to.y + to.height,
	};
	const controlY = (start.y + end.y) / 2;
	return {
		start,
		segments: [
			{
				kind: "cubic",
				control1: { x: start.x, y: controlY },
				control2: { x: end.x, y: controlY },
				to: end,
			},
		],
	};
}

function createRoundedCorridorPath(
	start: LayoutPoint,
	corridor: number,
	end: LayoutPoint,
	horizontalAxis: boolean,
): LayoutPath {
	if (horizontalAxis) {
		if (Math.abs(end.y - start.y) < 1) {
			return {
				start,
				segments: [{ kind: "line", to: end }],
			};
		}
		const dirX1 = Math.sign(corridor - start.x) || 1;
		const dirX2 = Math.sign(end.x - corridor) || dirX1;
		const dirY = Math.sign(end.y - start.y) || 1;
		const radius = Math.min(
			8,
			Math.abs(end.y - start.y) / 2,
			Math.abs(corridor - start.x) * 0.45,
			Math.abs(end.x - corridor) * 0.45,
		);
		if (radius < 1) {
			return {
				start,
				segments: [
					{ kind: "line", to: { x: corridor, y: start.y } },
					{ kind: "line", to: { x: corridor, y: end.y } },
					{ kind: "line", to: end },
				],
			};
		}
		return {
			start,
			segments: [
				{
					kind: "line",
					to: { x: corridor - dirX1 * radius, y: start.y },
				},
				{
					kind: "quadratic",
					control: { x: corridor, y: start.y },
					to: { x: corridor, y: start.y + dirY * radius },
				},
				{
					kind: "line",
					to: { x: corridor, y: end.y - dirY * radius },
				},
				{
					kind: "quadratic",
					control: { x: corridor, y: end.y },
					to: { x: corridor + dirX2 * radius, y: end.y },
				},
				{ kind: "line", to: end },
			],
		};
	}

	if (Math.abs(end.x - start.x) < 1) {
		return {
			start,
			segments: [{ kind: "line", to: end }],
		};
	}
	const dirY1 = Math.sign(corridor - start.y) || 1;
	const dirY2 = Math.sign(end.y - corridor) || dirY1;
	const dirX = Math.sign(end.x - start.x) || 1;
	const radius = Math.min(
		8,
		Math.abs(end.x - start.x) / 2,
		Math.abs(corridor - start.y) * 0.45,
		Math.abs(end.y - corridor) * 0.45,
	);
	if (radius < 1) {
		return {
			start,
			segments: [
				{ kind: "line", to: { x: start.x, y: corridor } },
				{ kind: "line", to: { x: end.x, y: corridor } },
				{ kind: "line", to: end },
			],
		};
	}
	return {
		start,
		segments: [
			{
				kind: "line",
				to: { x: start.x, y: corridor - dirY1 * radius },
			},
			{
				kind: "quadratic",
				control: { x: start.x, y: corridor },
				to: { x: start.x + dirX * radius, y: corridor },
			},
			{
				kind: "line",
				to: { x: end.x - dirX * radius, y: corridor },
			},
			{
				kind: "quadratic",
				control: { x: end.x, y: corridor },
				to: { x: end.x, y: corridor + dirY2 * radius },
			},
			{ kind: "line", to: end },
		],
	};
}

function createHybridParentEdgePath(options: {
	readonly parentEngineId: string;
	readonly originalEdgePath: LayoutPath | undefined;
	readonly parentNode: PositionedNode;
	readonly splicedTarget: PositionedNode;
	readonly placeholderTarget: PositionedNode;
	readonly subOrientation: LayoutOrientation;
}): { readonly path: LayoutPath; readonly preservePathGeometry: boolean } {
	const {
		parentEngineId,
		originalEdgePath,
		parentNode,
		splicedTarget,
		placeholderTarget,
		subOrientation,
	} = options;

	// If parent is a fishbone diagram (spine -> rib to branch bone), preserve its
	// spine leg and aim the angled rib cleanly at the spliced subtree root's
	// spine-facing border.
	if (
		parentEngineId === FISHBONE_LAYOUT_ENGINE_ID &&
		originalEdgePath !== undefined &&
		originalEdgePath.segments.length >= 2
	) {
		const spineAnchor =
			originalEdgePath.segments[originalEdgePath.segments.length - 2]?.to ??
			originalEdgePath.start;
		const targetCenterY = splicedTarget.y + splicedTarget.height / 2;
		const isAboveSpine = targetCenterY < spineAnchor.y;
		const ribEnd: LayoutPoint = {
			x: splicedTarget.x + splicedTarget.width / 2,
			y: isAboveSpine
				? splicedTarget.y + splicedTarget.height
				: splicedTarget.y,
		};
		const segments: LayoutPathSegment[] = [
			...originalEdgePath.segments.slice(0, -1),
			{ kind: "line", to: ribEnd },
		];
		return {
			path: {
				start: originalEdgePath.start,
				segments,
			},
			preservePathGeometry: true,
		};
	}

	const horizontal =
		subOrientation === "left-to-right" || subOrientation === "right-to-left";
	if (horizontal) {
		const ltr = subOrientation === "left-to-right";
		const start: LayoutPoint = {
			x: ltr ? parentNode.x + parentNode.width : parentNode.x,
			y: parentNode.y + parentNode.height / 2,
		};
		const end: LayoutPoint = {
			x: ltr ? splicedTarget.x : splicedTarget.x + splicedTarget.width,
			y: splicedTarget.y + splicedTarget.height / 2,
		};
		const leadingEdge = ltr
			? placeholderTarget.x
			: placeholderTarget.x + placeholderTarget.width;
		const recess = ltr ? end.x - leadingEdge : leadingEdge - end.x;
		if (recess <= 4) {
			const controlX = (start.x + end.x) / 2;
			return {
				path: {
					start,
					segments: [
						{
							kind: "cubic",
							control1: { x: controlX, y: start.y },
							control2: { x: controlX, y: end.y },
							to: end,
						},
					],
				},
				preservePathGeometry: parentEngineId !== BILATERAL_TREE_LAYOUT_ENGINE_ID,
			};
		}

		// Target root sits deeper inside the placeholder box (e.g. org-chart or
		// radial center). Route through the guaranteed empty parent/placeholder gap
		// up/down to the target's Y before entering the subtree corridor.
		const corridorX = (start.x + leadingEdge) / 2;
		return {
			path: createRoundedCorridorPath(start, corridorX, end, true),
			preservePathGeometry: true,
		};
	}

	const ttb = subOrientation === "top-to-bottom";
	const start: LayoutPoint = {
		x: parentNode.x + parentNode.width / 2,
		y: ttb ? parentNode.y + parentNode.height : parentNode.y,
	};
	const end: LayoutPoint = {
		x: splicedTarget.x + splicedTarget.width / 2,
		y: ttb ? splicedTarget.y : splicedTarget.y + splicedTarget.height,
	};
	const leadingEdge = ttb
		? placeholderTarget.y
		: placeholderTarget.y + placeholderTarget.height;
	const recess = ttb ? end.y - leadingEdge : leadingEdge - end.y;
	if (recess <= 4) {
		const controlY = (start.y + end.y) / 2;
		return {
			path: {
				start,
				segments: [
					{
						kind: "cubic",
						control1: { x: start.x, y: controlY },
						control2: { x: end.x, y: controlY },
						to: end,
					},
				],
			},
			preservePathGeometry: parentEngineId !== BILATERAL_TREE_LAYOUT_ENGINE_ID,
		};
	}

	const corridorY = (start.y + leadingEdge) / 2;
	return {
		path: createRoundedCorridorPath(start, corridorY, end, false),
		preservePathGeometry: true,
	};
}

/**
 * Computes a composite layout when individual non-root branches override the
 * document's default layout engine. Overridden subtrees are laid out in their
 * outward branch orientation, reserved at full bounding-box size in the parent
 * layout without distorting unrelated sibling columns, and cleanly spliced with
 * corridor-safe parent connectors.
 */
export function computeHybridMindMapLayout(
	input: HybridMindMapLayoutRequest,
): LayoutResult {
	const { request, layoutEngines, nodeLayouts } = input;
	const parentEngine = layoutEngines.resolve(request.engineId);
	if (nodeLayouts === undefined || nodeLayouts.size === 0) {
		return parentEngine.layout(request);
	}

	const overrides = collectActiveOverriddenNodes(
		request.root,
		nodeLayouts,
		request.collapsedIds,
		request.engineId,
		layoutEngines,
	);
	if (overrides.length === 0) {
		return parentEngine.layout(request);
	}

	const canonicalById = indexCanonicalNodes(request.root);
	const isBilateralParent =
		request.engineId === BILATERAL_TREE_LAYOUT_ENGINE_ID;
	const bilateralSides = isBilateralParent
		? resolveBilateralBranchSides(
				request.root,
				request.collapsedIds,
				request.options,
			)
		: undefined;
	const [positiveOrientation, negativeOrientation] = isBilateralParent
		? getBilateralSideOrientations(request.orientation)
		: [request.orientation, request.orientation];

	const overriddenMap = new Map<string, LayoutResult>();
	const subOrientationByNodeId = new Map<string, LayoutOrientation>();
	const overriddenIds = new Set<string>();
	const syntheticSizes = new Map<string, NodeSize>(request.sizes);

	for (const { node, engineId } of overrides) {
		const subOrientation: LayoutOrientation =
			bilateralSides !== undefined
				? bilateralSides.get(node.id) === "negative"
					? negativeOrientation
					: positiveOrientation
				: request.engineId === ORG_CHART_LAYOUT_ENGINE_ID
					? request.orientation === "bottom-to-top"
						? "bottom-to-top"
						: "top-to-bottom"
					: request.orientation;
		subOrientationByNodeId.set(node.id, subOrientation);

		const subEngine = layoutEngines.resolve(engineId);
		const subRequest: LayoutRequest = {
			...request,
			layoutId: `${request.layoutId}:hybrid:${node.id}`,
			engineId,
			root: node,
			orientation: subOrientation,
			options: buildSanitizedSubtreeOptions(request.options),
		};

		const childOverrides = collectActiveOverriddenNodes(
			node,
			nodeLayouts,
			request.collapsedIds,
			engineId,
			layoutEngines,
		);
		const subResult =
			childOverrides.length > 0
				? computeHybridMindMapLayout({
						request: subRequest,
						layoutEngines,
						nodeLayouts,
					})
				: engineId === RADIAL_LAYOUT_ENGINE_ID
					? layoutRadialWithSector(
							subRequest,
							resolveEmbeddedRadialSector(subOrientation),
						)
					: subEngine.layout(subRequest);

		overriddenMap.set(node.id, subResult);
		overriddenIds.add(node.id);
		const ownSize = request.sizes.get(node.id) ?? DEFAULT_FALLBACK_SIZE;
		syntheticSizes.set(node.id, {
			width: Math.max(ownSize.width, subResult.bounds.width),
			height: Math.max(ownSize.height, subResult.bounds.height),
		});
	}

	const prunedRoot = clonePrunedTree(request.root, overriddenIds, true);
	let parentNodeInsets = request.nodeInsets;
	if (parentNodeInsets !== undefined && parentNodeInsets.size > 0) {
		const filtered = new Map(parentNodeInsets);
		for (const id of overriddenIds) {
			filtered.delete(id);
		}
		parentNodeInsets = filtered;
	}
	const parentRequest: LayoutRequest = {
		...request,
		root: prunedRoot,
		sizes: syntheticSizes,
		nodeInsets: parentNodeInsets,
	};
	const parentResult = isBilateralParent
		? layoutBilateralTreeWithOverrides(parentRequest, {
				branchSides: bilateralSides,
				nonAligningNodeIds: overriddenIds,
			})
		: request.engineId === TREE_LAYOUT_ENGINE_ID
			? layoutTreeWithInternalOptions(parentRequest, {
					nonAligningNodeIds: overriddenIds,
				})
			: parentEngine.layout(parentRequest);

	const finalNodes: PositionedNode[] = [];
	const finalNodeById = new Map<string, PositionedNode>();
	const finalEdges: LayoutEdge[] = [];
	const overriddenRootPositions = new Map<string, PositionedNode>();

	for (const positioned of parentResult.nodes) {
		const canonicalNode = canonicalById.get(positioned.node.id) ?? positioned.node;
		const subResult = overriddenMap.get(positioned.node.id);
		if (subResult === undefined) {
			const restored: PositionedNode =
				canonicalNode === positioned.node
					? positioned
					: { ...positioned, node: canonicalNode };
			finalNodes.push(restored);
			finalNodeById.set(restored.node.id, restored);
			continue;
		}

		const shiftX = positioned.x - subResult.bounds.x;
		const shiftY = positioned.y - subResult.bounds.y;
		const subOrientation =
			subOrientationByNodeId.get(positioned.node.id) ?? request.orientation;
		const splicedById = new Map<string, PositionedNode>();

		for (const subNode of subResult.nodes) {
			const canonicalSubNode =
				canonicalById.get(subNode.node.id) ?? subNode.node;
			const spliced: PositionedNode = {
				...subNode,
				node: canonicalSubNode,
				x: subNode.x + shiftX,
				y: subNode.y + shiftY,
				depth: positioned.depth + subNode.depth,
			};
			if (subNode.node.id === positioned.node.id) {
				overriddenRootPositions.set(positioned.node.id, spliced);
			}
			finalNodes.push(spliced);
			finalNodeById.set(spliced.node.id, spliced);
			splicedById.set(spliced.node.id, spliced);
		}

		for (const subEdge of subResult.edges) {
			let path: LayoutPath | undefined;
			if (subEdge.path !== undefined) {
				path = transformLayoutPath(subEdge.path, (point) => ({
					x: point.x + shiftX,
					y: point.y + shiftY,
				}));
			} else {
				const from = splicedById.get(subEdge.fromId);
				const to = splicedById.get(subEdge.toId);
				if (from !== undefined && to !== undefined) {
					path = createDirectionalCurvePath(from, to, subOrientation);
				}
			}
			finalEdges.push({
				...subEdge,
				...(path !== undefined ? { path } : {}),
				preservePathGeometry: true,
			});
		}
	}

	const parentPlaceholderById = new Map(
		parentResult.nodes.map((node) => [node.node.id, node]),
	);
	for (const parentEdge of parentResult.edges) {
		const splicedTarget = overriddenRootPositions.get(parentEdge.toId);
		const placeholderTarget = parentPlaceholderById.get(parentEdge.toId);
		const parentNode = finalNodeById.get(parentEdge.fromId);
		if (
			splicedTarget === undefined ||
			placeholderTarget === undefined ||
			parentNode === undefined
		) {
			finalEdges.push(parentEdge);
			continue;
		}
		const subOrientation =
			subOrientationByNodeId.get(parentEdge.toId) ?? request.orientation;
		const reconnected = createHybridParentEdgePath({
			parentEngineId: request.engineId,
			originalEdgePath: parentEdge.path,
			parentNode,
			splicedTarget,
			placeholderTarget,
			subOrientation,
		});
		finalEdges.push({
			...parentEdge,
			path: reconnected.path,
			preservePathGeometry: reconnected.preservePathGeometry,
		});
	}

	return {
		...parentResult,
		nodes: finalNodes,
		edges: finalEdges,
		bounds: calculateLayoutBounds(finalNodes, finalEdges, request.nodeInsets),
	};
}
