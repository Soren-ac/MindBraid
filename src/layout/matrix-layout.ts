import type { LayoutOrientation, MindMapNode } from "../core/model";
import {
	BUILT_IN_TREE_LAYOUT_ENGINE,
	TREE_LAYOUT_ENGINE_ID,
	calculateLayoutBounds,
	createLayoutEdgeId,
	orientLayoutNodeInsets,
	resolveAxisAlignedNodeDropPlacement,
	resolveLayoutNodeInset,
	transformLayoutPath,
	type LayoutEdge,
	type LayoutEngine,
	type LayoutPath,
	type LayoutPathSegment,
	type LayoutPoint,
	type LayoutRequest,
	type LayoutResult,
	type PositionedNode,
} from "./layout";

export const MATRIX_LAYOUT_ENGINE_ID = "matrix";

const DEFAULT_NODE_WIDTH = 160;
const DEFAULT_NODE_HEIGHT = 44;

function shiftDepths(node: PositionedNode, delta: number): PositionedNode {
	return {
		...node,
		depth: node.depth + delta,
	};
}

function createHorizontalCellEdgePath(
	fromNode: PositionedNode,
	toNode: PositionedNode,
): LayoutPath {
	const start: LayoutPoint = {
		x: fromNode.x + fromNode.width,
		y: fromNode.y + fromNode.height / 2,
	};
	const end: LayoutPoint = {
		x: toNode.x,
		y: toNode.y + toNode.height / 2,
	};
	const midX = (start.x + end.x) / 2;
	return {
		start,
		segments: [
			{
				kind: "cubic",
				control1: { x: midX, y: start.y },
				control2: { x: midX, y: end.y },
				to: end,
			},
		],
	};
}

function createRoundedPolylinePath(
	rawPoints: readonly LayoutPoint[],
	maxRadius = 8,
): LayoutPath {
	const points: LayoutPoint[] = [];
	for (const pt of rawPoints) {
		const prev = points[points.length - 1];
		if (prev !== undefined && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.5) {
			continue;
		}
		points.push(pt);
	}
	if (points.length <= 1) {
		return { start: points[0] ?? { x: 0, y: 0 }, segments: [] };
	}

	const simplified: LayoutPoint[] = [points[0]!];
	for (let i = 1; i < points.length - 1; i += 1) {
		const a = simplified[simplified.length - 1]!;
		const b = points[i]!;
		const c = points[i + 1]!;
		const abx = b.x - a.x;
		const aby = b.y - a.y;
		const bcx = c.x - b.x;
		const bcy = c.y - b.y;
		const cross = Math.abs(abx * bcy - aby * bcx);
		const lenMax = Math.max(Math.hypot(abx, aby), Math.hypot(bcx, bcy));
		if (cross <= 0.5 * lenMax) {
			continue;
		}
		simplified.push(b);
	}
	simplified.push(points[points.length - 1]!);

	if (simplified.length === 2) {
		return {
			start: simplified[0]!,
			segments: [{ kind: "line", to: simplified[1]! }],
		};
	}

	const segments: LayoutPathSegment[] = [];
	for (let i = 1; i < simplified.length - 1; i += 1) {
		const prev = simplified[i - 1]!;
		const corner = simplified[i]!;
		const next = simplified[i + 1]!;
		const inDx = corner.x - prev.x;
		const inDy = corner.y - prev.y;
		const inLen = Math.hypot(inDx, inDy);
		const outDx = next.x - corner.x;
		const outDy = next.y - corner.y;
		const outLen = Math.hypot(outDx, outDy);
		const radius = Math.min(maxRadius, inLen * 0.45, outLen * 0.45);
		if (radius < 1) {
			segments.push({ kind: "line", to: corner });
			continue;
		}
		const enter: LayoutPoint = {
			x: corner.x - (inDx / inLen) * radius,
			y: corner.y - (inDy / inLen) * radius,
		};
		const exit: LayoutPoint = {
			x: corner.x + (outDx / outLen) * radius,
			y: corner.y + (outDy / outLen) * radius,
		};
		segments.push({ kind: "line", to: enter });
		segments.push({ kind: "quadratic", control: corner, to: exit });
	}
	segments.push({ kind: "line", to: simplified[simplified.length - 1]! });
	return {
		start: simplified[0]!,
		segments,
	};
}

function createQuadrantEdgePath(options: {
	readonly fromNode: PositionedNode;
	readonly toNode: PositionedNode;
	readonly orientation: "top-to-bottom" | "left-to-right";
	readonly col: number;
	readonly row: number;
	readonly columnCount: number;
	readonly rowCount: number;
	readonly rowTop: number;
	readonly colGap: number;
	readonly rowGap: number;
	readonly totalMatrixHeight: number;
	readonly trunkX: number;
	readonly gutterX: number;
	readonly busTopY: number;
}): LayoutPath {
	const {
		fromNode,
		toNode,
		orientation,
		col,
		row,
		columnCount,
		rowCount,
		rowTop,
		rowGap,
		totalMatrixHeight,
		trunkX,
		gutterX,
		busTopY,
	} = options;

	if (orientation === "left-to-right") {
		const start: LayoutPoint = {
			x: fromNode.x + fromNode.width,
			y: fromNode.y + fromNode.height / 2,
		};
		const end: LayoutPoint = {
			x: toNode.x,
			y: toNode.y + toNode.height / 2,
		};
		if (col === 0) {
			const controlX = trunkX;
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

		// Route column 1+ branches through empty horizontal row lanes and the
		// vertical inter-column gutter so connectors never cut across column 0 nodes.
		const laneY =
			row === 0
				? -Math.max(18, rowGap * 0.5)
				: row === rowCount - 1
					? totalMatrixHeight + Math.max(18, rowGap * 0.5)
					: rowTop - rowGap * 0.5;
		return createRoundedPolylinePath([
			start,
			{ x: trunkX, y: start.y },
			{ x: trunkX, y: laneY },
			{ x: gutterX, y: laneY },
			{ x: gutterX, y: end.y },
			end,
		]);
	}

	const start: LayoutPoint = {
		x: fromNode.x + fromNode.width / 2,
		y: fromNode.y + fromNode.height,
	};
	const end: LayoutPoint = {
		x: toNode.x + toNode.width / 2,
		y: toNode.y,
	};
	if (columnCount === 1) {
		return createRoundedPolylinePath([
			start,
			{ x: start.x, y: busTopY },
			{ x: end.x, y: busTopY },
			end,
		]);
	}

	const laneY = row === 0 ? busTopY : rowTop - rowGap * 0.5;
	return createRoundedPolylinePath([
		start,
		{ x: gutterX, y: laneY },
		{ x: end.x, y: laneY },
		end,
	]);
}

function layoutCanonicalMatrix(
	request: LayoutRequest,
	orientation: "top-to-bottom" | "left-to-right",
): LayoutResult {
	const rootSize = request.sizes.get(request.root.id) ?? {
		width: DEFAULT_NODE_WIDTH,
		height: DEFAULT_NODE_HEIGHT,
	};
	const rootInset = resolveLayoutNodeInset(request.nodeInsets, request.root.id);
	const rootCollapsed = request.collapsedIds.has(request.root.id);
	const visibleBranches: readonly MindMapNode[] = rootCollapsed
		? []
		: request.root.children;

	const initialRoot: PositionedNode = {
		node: request.root,
		x: -rootSize.width / 2,
		y: 0,
		width: rootSize.width,
		height: rootSize.height,
		depth: 0,
	};

	if (visibleBranches.length === 0) {
		const nodes = [initialRoot];
		return {
			nodes,
			edges: [],
			bounds: calculateLayoutBounds(nodes, [], request.nodeInsets),
		};
	}

	const cellResults = visibleBranches.map((branch) =>
		BUILT_IN_TREE_LAYOUT_ENGINE.layout({
			...request,
			layoutId: `${request.layoutId}:matrix:${branch.id}`,
			engineId: TREE_LAYOUT_ENGINE_ID,
			root: branch,
			orientation: "left-to-right",
			options: {
				compactness: "comfortable",
				alignSameLevel: false,
			},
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
	const rootGap =
		orientation === "left-to-right"
			? Math.max(64, request.spacing.primaryGap)
			: Math.max(48, request.spacing.primaryGap);
	const totalMatrixHeight =
		rowHeights.reduce((sum, h) => sum + h, 0) +
		Math.max(0, rowCount - 1) * rowGap;

	const effectiveStartX =
		orientation === "left-to-right"
			? rootSize.width + rootInset.right + rootGap
			: 0;
	const gutterX =
		columnCount === 2
			? effectiveStartX + (colWidths[0] ?? 0) + colGap * 0.5
			: (colWidths[0] ?? 0) / 2;
	const finalRoot: PositionedNode =
		orientation === "left-to-right"
			? {
					...initialRoot,
					x: 0,
					y: Math.max(0, (totalMatrixHeight - rootSize.height) / 2),
				}
			: {
					...initialRoot,
					x: gutterX - rootSize.width / 2,
					y: 0,
				};
	const startY =
		orientation === "top-to-bottom"
			? finalRoot.y + finalRoot.height + rootInset.bottom + rootGap
			: 0;
	const trunkX = finalRoot.x + finalRoot.width + rootInset.right + rootGap * 0.45;
	const busTopY = finalRoot.y + finalRoot.height + rootInset.bottom + rootGap * 0.5;

	const nodes: PositionedNode[] = [finalRoot];
	const edges: LayoutEdge[] = [];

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
			const shiftedNodeById = new Map<string, PositionedNode>();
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
				shiftedNodeById.set(shifted.node.id, shifted);
			}

			for (const cellEdge of cell.edges) {
				const from = shiftedNodeById.get(cellEdge.fromId);
				const to = shiftedNodeById.get(cellEdge.toId);
				const path =
					cellEdge.path !== undefined
						? transformLayoutPath(cellEdge.path, (point) => ({
								x: point.x + offsetX,
								y: point.y + offsetY,
							}))
						: from !== undefined && to !== undefined
							? createHorizontalCellEdgePath(from, to)
							: undefined;
				edges.push({
					...cellEdge,
					path,
					preservePathGeometry: true,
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
					preservePathGeometry: true,
					path: createQuadrantEdgePath({
						fromNode: finalRoot,
						toNode: positionedBranchRoot,
						orientation,
						col,
						row,
						columnCount,
						rowCount,
						rowTop: currentY,
						colGap,
						rowGap,
						totalMatrixHeight,
						trunkX,
						gutterX,
						busTopY,
					}),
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
}

export function normalizeMatrixOrientation(
	orientation: LayoutOrientation,
): LayoutOrientation {
	switch (orientation) {
		case "right-to-left":
		case "top-to-bottom":
		case "bottom-to-top":
			return orientation;
		default:
			return "left-to-right";
	}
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
		const canonicalOrientation: "left-to-right" | "top-to-bottom" =
			orientation === "left-to-right" || orientation === "right-to-left"
				? "left-to-right"
				: "top-to-bottom";
		const canonical = layoutCanonicalMatrix(
			{
				...request,
				nodeInsets: orientLayoutNodeInsets(request.nodeInsets, orientation),
			},
			canonicalOrientation,
		);
		if (
			orientation === "left-to-right" ||
			orientation === "top-to-bottom"
		) {
			return canonical;
		}

		const mirrorPoint = (point: LayoutPoint): LayoutPoint =>
			orientation === "right-to-left"
				? { x: -point.x, y: point.y }
				: { x: point.x, y: -point.y };
		const nodes = canonical.nodes.map((positioned): PositionedNode =>
			orientation === "right-to-left"
				? { ...positioned, x: -(positioned.x + positioned.width) }
				: { ...positioned, y: -(positioned.y + positioned.height) },
		);
		const edges = canonical.edges.map((edge): LayoutEdge =>
			edge.path === undefined
				? edge
				: {
						...edge,
						path: transformLayoutPath(edge.path, mirrorPoint),
					},
		);
		return {
			nodes,
			edges,
			bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
		};
	},
});
