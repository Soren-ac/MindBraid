import type { LayoutOrientation, MindMapNode } from "../core/model";
import {
	BUILT_IN_TREE_LAYOUT_ENGINE,
	TREE_LAYOUT_ENGINE_ID,
	calculateLayoutBounds,
	createLayoutEdgeId,
	resolveAxisAlignedNodeDropPlacement,
	transformLayoutPath,
	type LayoutEdge,
	type LayoutEngine,
	type LayoutPath,
	type LayoutRequest,
	type LayoutResult,
	type PositionedNode,
} from "./layout";

export const MATRIX_LAYOUT_ENGINE_ID = "matrix";

const DEFAULT_NODE_WIDTH = 160;
const DEFAULT_NODE_HEIGHT = 44;

function normalizeMatrixOrientation(
	orientation: LayoutOrientation,
): "top-to-bottom" | "left-to-right" {
	return orientation === "left-to-right" || orientation === "right-to-left"
		? "left-to-right"
		: "top-to-bottom";
}

function createQuadrantEdgePath(
	fromNode: PositionedNode,
	toNode: PositionedNode,
	orientation: "top-to-bottom" | "left-to-right",
): LayoutPath {
	const startX =
		orientation === "left-to-right"
			? fromNode.x + fromNode.width
			: fromNode.x + fromNode.width / 2;
	const startY =
		orientation === "left-to-right"
			? fromNode.y + fromNode.height / 2
			: fromNode.y + fromNode.height;
	const endX = toNode.x;
	const endY = toNode.y + toNode.height / 2;
	const midX = startX + (endX - startX) * 0.45;
	return {
		start: { x: startX, y: startY },
		segments: [
			{
				kind: "cubic",
				control1: { x: midX, y: startY },
				control2: { x: midX, y: endY },
				to: { x: endX, y: endY },
			},
		],
	};
}

function shiftDepths(node: PositionedNode, delta: number): PositionedNode {
	return {
		...node,
		depth: node.depth + delta,
	};
}

/**
 * Arranges depth-1 branches into a clean 2-column matrix / quadrant grid while
 * laying out each quadrant's internal hierarchy with the core tree engine.
 */
export const MATRIX_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
	id: MATRIX_LAYOUT_ENGINE_ID,
	resolveNodeDropPlacement: resolveAxisAlignedNodeDropPlacement,
	layout(request: LayoutRequest): LayoutResult {
		const orientation = normalizeMatrixOrientation(request.orientation);
		const rootSize = request.sizes.get(request.root.id) ?? {
			width: DEFAULT_NODE_WIDTH,
			height: DEFAULT_NODE_HEIGHT,
		};
		const rootCollapsed = request.collapsedIds.has(request.root.id);
		const visibleBranches: readonly MindMapNode[] = rootCollapsed
			? []
			: request.root.children;

		const rootNode: PositionedNode = {
			node: request.root,
			x: -rootSize.width / 2,
			y: 0,
			width: rootSize.width,
			height: rootSize.height,
			depth: 0,
		};

		if (visibleBranches.length === 0) {
			const nodes = [rootNode];
			return {
				nodes,
				edges: [],
				bounds: calculateLayoutBounds(nodes, []),
			};
		}

		const cellResults = visibleBranches.map((branch) =>
			BUILT_IN_TREE_LAYOUT_ENGINE.layout({
				...request,
				engineId: TREE_LAYOUT_ENGINE_ID,
				root: branch,
				orientation: "left-to-right",
			}),
		);

		const columnCount = visibleBranches.length >= 2 ? 2 : 1;
		const rowCount = Math.ceil(visibleBranches.length / columnCount);
		const colWidths = new Array<number>(columnCount).fill(0);
		const rowHeights = new Array<number>(rowCount).fill(0);

		for (let index = 0; index < cellResults.length; index += 1) {
			const cell = cellResults[index]!;
			const col = index % columnCount;
			const row = Math.floor(index / columnCount);
			colWidths[col] = Math.max(colWidths[col] ?? 0, cell.bounds.width);
			rowHeights[row] = Math.max(rowHeights[row] ?? 0, cell.bounds.height);
		}

		const colGap = Math.max(48, request.spacing.subtreeGap ?? 48);
		const rowGap = Math.max(36, request.spacing.siblingGap ?? 36);
		const totalMatrixWidth =
			colWidths.reduce((sum, w) => sum + w, 0) +
			Math.max(0, columnCount - 1) * colGap;

		const startY =
			orientation === "top-to-bottom"
				? rootNode.y + rootNode.height + Math.max(48, request.spacing.primaryGap)
				: 0;
		const startX =
			orientation === "left-to-right"
				? rootNode.x + rootNode.width + Math.max(64, request.spacing.primaryGap)
				: -totalMatrixWidth / 2;

		const nodes: PositionedNode[] = [];
		const edges: LayoutEdge[] = [];

		// Position root nicely aligned to matrix center when left-to-right.
		const totalMatrixHeight =
			rowHeights.reduce((sum, h) => sum + h, 0) +
			Math.max(0, rowCount - 1) * rowGap;
		const finalRoot: PositionedNode =
			orientation === "left-to-right"
				? {
						...rootNode,
						x: 0,
						y: Math.max(0, (totalMatrixHeight - rootNode.height) / 2),
					}
				: rootNode;
		const effectiveStartX =
			orientation === "left-to-right"
				? finalRoot.width + Math.max(64, request.spacing.primaryGap)
				: startX;

		nodes.push(finalRoot);

		let currentY = startY;
		for (let row = 0; row < rowCount; row += 1) {
			let currentX = effectiveStartX;
			const rowH = rowHeights[row] ?? 0;
			for (let col = 0; col < columnCount; col += 1) {
				const cellIndex = row * columnCount + col;
				if (cellIndex >= cellResults.length) {
					break;
				}
				const cell = cellResults[cellIndex]!;
				const colW = colWidths[col] ?? 0;
				const offsetX = currentX - cell.bounds.x;
				const offsetY =
					currentY + (rowH - cell.bounds.height) / 2 - cell.bounds.y;

				let positionedBranchRoot: PositionedNode | null = null;
				for (const cellNode of cell.nodes) {
					const shifted = shiftDepths(
						{
							...cellNode,
							x: cellNode.x + offsetX,
							y: cellNode.y + offsetY,
						},
						1,
					);
					if (cellNode.node.id === visibleBranches[cellIndex]!.id) {
						positionedBranchRoot = shifted;
					}
					nodes.push(shifted);
				}

				for (const cellEdge of cell.edges) {
					edges.push({
						...cellEdge,
						path:
							cellEdge.path === undefined
								? undefined
								: transformLayoutPath(cellEdge.path, (point) => ({
										x: point.x + offsetX,
										y: point.y + offsetY,
									})),
					});
				}

				if (positionedBranchRoot !== null) {
					edges.push({
						id: createLayoutEdgeId(
							finalRoot.node.id,
							positionedBranchRoot.node.id,
						),
						fromId: finalRoot.node.id,
						toId: positionedBranchRoot.node.id,
						path: createQuadrantEdgePath(
							finalRoot,
							positionedBranchRoot,
							orientation,
						),
					});
				}

				currentX += colW + colGap;
			}
			currentY += rowH + rowGap;
		}

		return {
			nodes,
			edges,
			bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
		};
	},
});
