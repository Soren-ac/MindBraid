import type { MindMapNode } from "../core/model";
import {
	calculateLayoutBounds,
	createLayoutEdgeId,
	resolveAxisAlignedNodeDropPlacement,
	resolveLayoutNodeInset,
	type LayoutEdge,
	type LayoutEngine,
	type LayoutNodeInset,
	type LayoutPath,
	type LayoutPoint,
	type LayoutRequest,
	type LayoutResult,
	type NodeSize,
	type PositionedNode,
} from "./layout";

export const RADIAL_LAYOUT_ENGINE_ID = "radial";

const DEFAULT_NODE_WIDTH = 152;
const DEFAULT_NODE_HEIGHT = 42;

function getSize(sizes: ReadonlyMap<string, NodeSize>, nodeId: string): NodeSize {
	return sizes.get(nodeId) ?? {
		width: DEFAULT_NODE_WIDTH,
		height: DEFAULT_NODE_HEIGHT,
	};
}

function measureLeafWeights(
	node: MindMapNode,
	collapsedIds: ReadonlySet<string>,
	weights: Map<string, number>,
): number {
	if (collapsedIds.has(node.id) || node.children.length === 0) {
		weights.set(node.id, 1);
		return 1;
	}
	let total = 0;
	for (const child of node.children) {
		total += measureLeafWeights(child, collapsedIds, weights);
	}
	const effective = Math.max(1, total);
	weights.set(node.id, effective);
	return effective;
}

function computeDepthRadii(
	root: MindMapNode,
	collapsedIds: ReadonlySet<string>,
	sizes: ReadonlyMap<string, NodeSize>,
	nodeInsets: ReadonlyMap<string, LayoutNodeInset> | undefined,
	ringStep: number,
): number[] {
	const maxDiagByDepth = new Map<number, number>();
	const countByDepth = new Map<number, number>();

	const visit = (node: MindMapNode, depth: number): void => {
		const size = getSize(sizes, node.id);
		const inset = resolveLayoutNodeInset(nodeInsets, node.id);
		const diag = Math.hypot(
			size.width + inset.left + inset.right,
			size.height + inset.top + inset.bottom,
		);
		maxDiagByDepth.set(depth, Math.max(maxDiagByDepth.get(depth) ?? 0, diag));
		countByDepth.set(depth, (countByDepth.get(depth) ?? 0) + 1);
		if (collapsedIds.has(node.id)) {
			return;
		}
		for (const child of node.children) {
			visit(child, depth + 1);
		}
	};
	visit(root, 0);

	const maxDepth = Math.max(0, ...maxDiagByDepth.keys());
	const radii = new Array<number>(maxDepth + 1).fill(0);
	for (let depth = 1; depth <= maxDepth; depth += 1) {
		const prevRadius = radii[depth - 1] ?? 0;
		const prevDiag = maxDiagByDepth.get(depth - 1) ?? 80;
		const currDiag = maxDiagByDepth.get(depth) ?? 80;
		const minClearanceRadius = prevRadius + (prevDiag + currDiag) * 0.42 + ringStep;
		const ringCount = countByDepth.get(depth) ?? 1;
		const circumferenceRadius =
			ringCount > 1 ? (ringCount * Math.max(96, currDiag * 0.72)) / (2 * Math.PI) : 0;
		radii[depth] = Math.max(minClearanceRadius, circumferenceRadius);
	}
	return radii;
}

function createRadialEdgePath(
	parentCenter: LayoutPoint,
	childCenter: LayoutPoint,
	parentRadius: number,
	childRadius: number,
	angle: number,
): LayoutPath {
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	const handleRatio = 0.45;
	const delta = childRadius - parentRadius;
	const control1: LayoutPoint = {
		x: parentCenter.x + cos * Math.max(24, delta * handleRatio),
		y: parentCenter.y + sin * Math.max(24, delta * handleRatio),
	};
	const control2: LayoutPoint = {
		x: childCenter.x - cos * Math.max(24, delta * handleRatio),
		y: childCenter.y - sin * Math.max(24, delta * handleRatio),
	};
	return {
		start: parentCenter,
		segments: [
			{
				kind: "cubic",
				control1,
				control2,
				to: childCenter,
			},
		],
	};
}

/**
 * Concentric weighted-wedge radial layout engine. Places root at `(0, 0)` and
 * distributes descendant branches radially without ring overlap.
 */
export const RADIAL_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
	id: RADIAL_LAYOUT_ENGINE_ID,
	resolveNodeDropPlacement: resolveAxisAlignedNodeDropPlacement,
	layout(request: LayoutRequest): LayoutResult {
		const weights = new Map<string, number>();
		measureLeafWeights(request.root, request.collapsedIds, weights);

		const ringStep = Math.max(48, request.spacing.primaryGap * 0.9);
		const radii = computeDepthRadii(
			request.root,
			request.collapsedIds,
			request.sizes,
			request.nodeInsets,
			ringStep,
		);

		const nodes: PositionedNode[] = [];
		const edges: LayoutEdge[] = [];
		const centers = new Map<string, LayoutPoint>();

		const rootSize = getSize(sizesMap(request.sizes), request.root.id);
		const rootNode: PositionedNode = {
			node: request.root,
			x: -rootSize.width / 2,
			y: -rootSize.height / 2,
			width: rootSize.width,
			height: rootSize.height,
			depth: 0,
		};
		nodes.push(rootNode);
		centers.set(request.root.id, { x: 0, y: 0 });

		const layoutSubtree = (
			node: MindMapNode,
			depth: number,
			startAngle: number,
			endAngle: number,
		): void => {
			if (request.collapsedIds.has(node.id) || node.children.length === 0) {
				return;
			}
			const totalWeight = node.children.reduce(
				(sum, child) => sum + (weights.get(child.id) ?? 1),
				0,
			);
			const radius = radii[depth + 1] ?? 180;
			const parentRadius = radii[depth] ?? 0;
			const parentCenter = centers.get(node.id) ?? { x: 0, y: 0 };

			let cursorAngle = startAngle;
			for (const child of node.children) {
				const childWeight = weights.get(child.id) ?? 1;
				const span =
					totalWeight > 0
						? ((endAngle - startAngle) * childWeight) / totalWeight
						: (endAngle - startAngle) / node.children.length;
				const midAngle = cursorAngle + span / 2;
				const childCenter: LayoutPoint = {
					x: Math.cos(midAngle) * radius,
					y: Math.sin(midAngle) * radius,
				};
				const childSize = getSize(request.sizes, child.id);
				nodes.push({
					node: child,
					x: childCenter.x - childSize.width / 2,
					y: childCenter.y - childSize.height / 2,
					width: childSize.width,
					height: childSize.height,
					depth: depth + 1,
				});
				centers.set(child.id, childCenter);
				edges.push({
					id: createLayoutEdgeId(node.id, child.id),
					fromId: node.id,
					toId: child.id,
					path: createRadialEdgePath(
						parentCenter,
						childCenter,
						parentRadius,
						radius,
						midAngle,
					),
				});

				layoutSubtree(child, depth + 1, cursorAngle, cursorAngle + span);
				cursorAngle += span;
			}
		};

		layoutSubtree(request.root, 0, -Math.PI / 2, (3 * Math.PI) / 2);

		return {
			nodes,
			edges,
			bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
		};
	},
});

function sizesMap(sizes: ReadonlyMap<string, NodeSize>): ReadonlyMap<string, NodeSize> {
	return sizes;
}
