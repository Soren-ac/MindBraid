import type { MindMapNode } from "../core/model";
import {
	calculateLayoutBounds,
	transformLayoutPath,
	type LayoutEdge,
	type LayoutEngineResolver,
	type LayoutRequest,
	type LayoutResult,
	type NodeSize,
	type PositionedNode,
} from "./layout";

export interface HybridMindMapLayoutRequest {
	readonly request: LayoutRequest;
	readonly layoutEngines: LayoutEngineResolver;
	readonly nodeLayouts?: ReadonlyMap<string, string>;
}

const DEFAULT_FALLBACK_SIZE: NodeSize = { width: 156, height: 42 };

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
): ReadonlyArray<{ readonly node: MindMapNode; readonly engineId: string; readonly depth: number }> {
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

/**
 * Computes a composite layout when individual non-root branches override the
 * document's default layout engine. Overridden subtrees are laid out with
 * their assigned engine, reserved at full bounding-box size in the parent
 * layout, and cleanly spliced into the final scene with zero overlap.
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

	const overriddenMap = new Map<string, LayoutResult>();
	const overriddenIds = new Set<string>();
	const syntheticSizes = new Map<string, NodeSize>(request.sizes);

	for (const { node, engineId } of overrides) {
		const subEngine = layoutEngines.resolve(engineId);
		const subRequest: LayoutRequest = {
			...request,
			layoutId: `${request.layoutId}:hybrid:${node.id}`,
			engineId,
			root: node,
		};
		// Support recursive subtree overrides cleanly if nested branches specify another engine.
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
	const parentResult = parentEngine.layout({
		...request,
		root: prunedRoot,
		sizes: syntheticSizes,
	});

	const finalNodes: PositionedNode[] = [];
	const finalEdges: LayoutEdge[] = [];
	const overriddenRootPositions = new Map<string, PositionedNode>();

	for (const positioned of parentResult.nodes) {
		const subResult = overriddenMap.get(positioned.node.id);
		if (subResult === undefined) {
			finalNodes.push(positioned);
			continue;
		}
		const shiftX = positioned.x - subResult.bounds.x;
		const shiftY = positioned.y - subResult.bounds.y;
		for (const subNode of subResult.nodes) {
			const spliced: PositionedNode = {
				...subNode,
				x: subNode.x + shiftX,
				y: subNode.y + shiftY,
				depth: positioned.depth + subNode.depth,
			};
			if (subNode.node.id === positioned.node.id) {
				overriddenRootPositions.set(positioned.node.id, spliced);
			}
			finalNodes.push(spliced);
		}
		for (const subEdge of subResult.edges) {
			finalEdges.push({
				...subEdge,
				path:
					subEdge.path === undefined
						? undefined
						: transformLayoutPath(subEdge.path, (point) => ({
								x: point.x + shiftX,
								y: point.y + shiftY,
							})),
			});
		}
	}

	const parentPlaceholderById = new Map(
		parentResult.nodes.map((node) => [node.node.id, node]),
	);
	for (const parentEdge of parentResult.edges) {
		const splicedTarget = overriddenRootPositions.get(parentEdge.toId);
		const placeholderTarget = parentPlaceholderById.get(parentEdge.toId);
		if (
			splicedTarget === undefined ||
			placeholderTarget === undefined ||
			parentEdge.path === undefined
		) {
			finalEdges.push(parentEdge);
			continue;
		}
		// Connect parent edge directly to the real spliced subtree root node center-edge.
		const targetDx =
			splicedTarget.x +
			splicedTarget.width / 2 -
			(placeholderTarget.x + placeholderTarget.width / 2);
		const targetDy =
			splicedTarget.y +
			splicedTarget.height / 2 -
			(placeholderTarget.y + placeholderTarget.height / 2);
		const lastSegmentIndex = parentEdge.path.segments.length - 1;
		finalEdges.push({
			...parentEdge,
			path: {
				start: parentEdge.path.start,
				segments: parentEdge.path.segments.map((segment, index) => {
					if (index !== lastSegmentIndex) {
						return segment;
					}
					if (segment.kind === "cubic") {
						return {
							kind: "cubic",
							control1: segment.control1,
							control2: {
								x: segment.control2.x + targetDx,
								y: segment.control2.y + targetDy,
							},
							to: {
								x: segment.to.x + targetDx,
								y: segment.to.y + targetDy,
							},
						};
					}
					return {
						...segment,
						to: {
							x: segment.to.x + targetDx,
							y: segment.to.y + targetDy,
						},
					};
				}),
			},
		});
	}

	return {
		...parentResult,
		nodes: finalNodes,
		edges: finalEdges,
		bounds: calculateLayoutBounds(finalNodes, finalEdges),
	};
}
