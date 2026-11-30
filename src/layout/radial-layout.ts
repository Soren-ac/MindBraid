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
const DEFAULT_RADIAL_SECTOR = {
	startAngle: -Math.PI / 2,
	endAngle: (3 * Math.PI) / 2,
} as const;

export interface RadialSectorRange {
	readonly startAngle: number;
	readonly endAngle: number;
}

interface RadialNodeDescriptor {
	readonly node: MindMapNode;
	readonly parentId: string | null;
	readonly depth: number;
	readonly angle: number;
	readonly size: NodeSize;
	readonly inset: LayoutNodeInset;
}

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

function paddedExtents(descriptor: RadialNodeDescriptor): {
	readonly width: number;
	readonly height: number;
	readonly diag: number;
} {
	const width =
		descriptor.size.width + descriptor.inset.left + descriptor.inset.right;
	const height =
		descriptor.size.height + descriptor.inset.top + descriptor.inset.bottom;
	return {
		width,
		height,
		diag: Math.hypot(width, height),
	};
}

function computeMinimumRingRadiusForInnerBox(
	candidate: RadialNodeDescriptor,
	innerCenter: LayoutPoint,
	innerExtents: { readonly width: number; readonly height: number },
	currentRadius: number,
	padding: number,
): number {
	const candExt = paddedExtents(candidate);
	const candHalfW = candExt.width / 2;
	const candHalfH = candExt.height / 2;
	const innerHalfW = innerExtents.width / 2;
	const innerHalfH = innerExtents.height / 2;
	const requiredDx = candHalfW + innerHalfW + padding;
	const requiredDy = candHalfH + innerHalfH + padding;

	const cos = Math.cos(candidate.angle);
	const sin = Math.sin(candidate.angle);
	const cx = cos * currentRadius;
	const cy = sin * currentRadius;
	if (
		Math.abs(cx - innerCenter.x) >= requiredDx ||
		Math.abs(cy - innerCenter.y) >= requiredDy
	) {
		return currentRadius;
	}

	let bestNext = Number.POSITIVE_INFINITY;
	if (Math.abs(cos) > 1e-6) {
		const rx = (innerCenter.x + Math.sign(cos) * requiredDx) / cos;
		if (rx > currentRadius) {
			bestNext = Math.min(bestNext, rx);
		}
	}
	if (Math.abs(sin) > 1e-6) {
		const ry = (innerCenter.y + Math.sign(sin) * requiredDy) / sin;
		if (ry > currentRadius) {
			bestNext = Math.min(bestNext, ry);
		}
	}
	return Number.isFinite(bestNext) ? bestNext + 0.5 : currentRadius;
}

function computeDepthRadii(
	descriptorsByDepth: ReadonlyMap<number, readonly RadialNodeDescriptor[]>,
	ringStep: number,
	siblingGap: number,
): number[] {
	const maxDepth = Math.max(0, ...descriptorsByDepth.keys());
	const radii = new Array<number>(maxDepth + 1).fill(0);

	const maxDiagByDepth = new Map<number, number>();
	for (const [depth, entries] of descriptorsByDepth) {
		let maxDiag = 0;
		for (const entry of entries) {
			maxDiag = Math.max(maxDiag, paddedExtents(entry).diag);
		}
		maxDiagByDepth.set(depth, maxDiag);
	}

	const placedInnerCenters: Array<{
		readonly descriptor: RadialNodeDescriptor;
		readonly center: LayoutPoint;
		readonly extents: { readonly width: number; readonly height: number };
	}> = [];
	const rootEntries = descriptorsByDepth.get(0) ?? [];
	for (const rootEntry of rootEntries) {
		const extents = paddedExtents(rootEntry);
		placedInnerCenters.push({
			descriptor: rootEntry,
			center: { x: 0, y: 0 },
			extents,
		});
	}

	for (let depth = 1; depth <= maxDepth; depth += 1) {
		const ringEntries = descriptorsByDepth.get(depth) ?? [];
		const prevRadius = radii[depth - 1] ?? 0;
		const prevDiag = maxDiagByDepth.get(depth - 1) ?? 80;
		const currDiag = maxDiagByDepth.get(depth) ?? 80;

		let radius = prevRadius + (prevDiag + currDiag) * 0.5 + ringStep;

		// Ensure zero horizontal/vertical bounding-box overlap among all nodes
		// on the same ring, even when leaf weights create narrow angular wedges.
		for (let i = 0; i < ringEntries.length; i += 1) {
			const a = ringEntries[i]!;
			const aExt = paddedExtents(a);
			const cosA = Math.cos(a.angle);
			const sinA = Math.sin(a.angle);
			for (let j = i + 1; j < ringEntries.length; j += 1) {
				const b = ringEntries[j]!;
				const bExt = paddedExtents(b);
				const cosDiff = Math.abs(cosA - Math.cos(b.angle));
				const sinDiff = Math.abs(sinA - Math.sin(b.angle));
				const reqDx = (aExt.width + bExt.width) / 2 + siblingGap;
				const reqDy = (aExt.height + bExt.height) / 2 + siblingGap;
				const rForX =
					cosDiff > 1e-6 ? reqDx / cosDiff : Number.POSITIVE_INFINITY;
				const rForY =
					sinDiff > 1e-6 ? reqDy / sinDiff : Number.POSITIVE_INFINITY;
				const required = Math.min(rForX, rForY);
				if (Number.isFinite(required) && required > radius) {
					radius = required;
				}
			}
		}

		// Verify clearance against every node placed on earlier rings.
		const ringPadding = Math.max(12, siblingGap * 0.65);
		for (let pass = 0; pass < 8; pass += 1) {
			let updated = false;
			for (const entry of ringEntries) {
				for (const inner of placedInnerCenters) {
					const nextRadius = computeMinimumRingRadiusForInnerBox(
						entry,
						inner.center,
						inner.extents,
						radius,
						ringPadding,
					);
					if (nextRadius > radius) {
						radius = nextRadius;
						updated = true;
					}
				}
			}
			if (!updated) {
				break;
			}
		}

		radii[depth] = radius;
		for (const entry of ringEntries) {
			placedInnerCenters.push({
				descriptor: entry,
				center: {
					x: Math.cos(entry.angle) * radius,
					y: Math.sin(entry.angle) * radius,
				},
				extents: paddedExtents(entry),
			});
		}
	}

	return radii;
}

function projectPointToBoxBorder(
	node: PositionedNode,
	targetPoint: LayoutPoint,
): LayoutPoint {
	const centerX = node.x + node.width / 2;
	const centerY = node.y + node.height / 2;
	const dx = targetPoint.x - centerX;
	const dy = targetPoint.y - centerY;
	const halfW = node.width / 2;
	const halfH = node.height / 2;
	if (Math.hypot(dx, dy) < 1e-3 || halfW <= 0 || halfH <= 0) {
		return { x: centerX, y: centerY };
	}
	const tx = Math.abs(dx) > 1e-6 ? halfW / Math.abs(dx) : Number.POSITIVE_INFINITY;
	const ty = Math.abs(dy) > 1e-6 ? halfH / Math.abs(dy) : Number.POSITIVE_INFINITY;
	const t = Math.min(tx, ty);
	return {
		x: centerX + dx * t,
		y: centerY + dy * t,
	};
}

function createRadialEdgePath(
	parentNode: PositionedNode,
	childNode: PositionedNode,
	angle: number,
): LayoutPath {
	const parentCenter: LayoutPoint = {
		x: parentNode.x + parentNode.width / 2,
		y: parentNode.y + parentNode.height / 2,
	};
	const childCenter: LayoutPoint = {
		x: childNode.x + childNode.width / 2,
		y: childNode.y + childNode.height / 2,
	};
	const start = projectPointToBoxBorder(parentNode, childCenter);
	const end = projectPointToBoxBorder(childNode, parentCenter);
	const dist = Math.hypot(end.x - start.x, end.y - start.y);
	const handle = Math.min(dist * 0.42, Math.max(12, dist * 0.36));
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	const control1: LayoutPoint = {
		x: start.x + cos * handle,
		y: start.y + sin * handle,
	};
	const control2: LayoutPoint = {
		x: end.x - cos * handle,
		y: end.y - sin * handle,
	};
	return {
		start,
		segments: [
			{
				kind: "cubic",
				control1,
				control2,
				to: end,
			},
		],
	};
}

/**
 * Computes a concentric radial layout constrained to an optional angular sector.
 * Standalone radial documents span 360°; embedded radial branches in hybrid trees
 * use a 270° outward sector leaving a clean entry wedge for the parent connector.
 */
export function layoutRadialWithSector(
	request: LayoutRequest,
	sector: RadialSectorRange = DEFAULT_RADIAL_SECTOR,
): LayoutResult {
	const weights = new Map<string, number>();
	measureLeafWeights(request.root, request.collapsedIds, weights);

	const descriptors: RadialNodeDescriptor[] = [
		{
			node: request.root,
			parentId: null,
			depth: 0,
			angle: (sector.startAngle + sector.endAngle) / 2,
			size: getSize(request.sizes, request.root.id),
			inset: resolveLayoutNodeInset(request.nodeInsets, request.root.id),
		},
	];
	const descriptorsByDepth = new Map<number, RadialNodeDescriptor[]>([
		[0, [descriptors[0]!]],
	]);

	const collectDescriptors = (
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
		let cursorAngle = startAngle;
		for (const child of node.children) {
			const childWeight = weights.get(child.id) ?? 1;
			const span =
				totalWeight > 0
					? ((endAngle - startAngle) * childWeight) / totalWeight
					: (endAngle - startAngle) / node.children.length;
			const midAngle = cursorAngle + span / 2;
			const entry: RadialNodeDescriptor = {
				node: child,
				parentId: node.id,
				depth: depth + 1,
				angle: midAngle,
				size: getSize(request.sizes, child.id),
				inset: resolveLayoutNodeInset(request.nodeInsets, child.id),
			};
			descriptors.push(entry);
			const list = descriptorsByDepth.get(entry.depth);
			if (list === undefined) {
				descriptorsByDepth.set(entry.depth, [entry]);
			} else {
				list.push(entry);
			}
			collectDescriptors(child, depth + 1, cursorAngle, cursorAngle + span);
			cursorAngle += span;
		}
	};

	collectDescriptors(request.root, 0, sector.startAngle, sector.endAngle);

	const ringStep = Math.max(48, request.spacing.primaryGap * 0.9);
	const siblingGap = Math.max(
		18,
		request.spacing.siblingGap ?? request.spacing.secondaryGap,
	);
	const radii = computeDepthRadii(descriptorsByDepth, ringStep, siblingGap);

	const nodes: PositionedNode[] = [];
	const positionedById = new Map<string, PositionedNode>();
	const edges: LayoutEdge[] = [];

	for (const entry of descriptors) {
		const radius = radii[entry.depth] ?? 0;
		const center: LayoutPoint =
			entry.depth === 0
				? { x: 0, y: 0 }
				: {
						x: Math.cos(entry.angle) * radius,
						y: Math.sin(entry.angle) * radius,
					};
		const positioned: PositionedNode = {
			node: entry.node,
			x: center.x - entry.size.width / 2,
			y: center.y - entry.size.height / 2,
			width: entry.size.width,
			height: entry.size.height,
			depth: entry.depth,
		};
		nodes.push(positioned);
		positionedById.set(entry.node.id, positioned);

		if (entry.parentId !== null) {
			const parentPositioned = positionedById.get(entry.parentId);
			if (parentPositioned !== undefined) {
				edges.push({
					id: createLayoutEdgeId(entry.parentId, entry.node.id),
					fromId: entry.parentId,
					toId: entry.node.id,
					preservePathGeometry: true,
					path: createRadialEdgePath(
						parentPositioned,
						positioned,
						entry.angle,
					),
				});
			}
		}
	}

	return {
		nodes,
		edges,
		bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
	};
}

/**
 * Concentric weighted-wedge radial layout engine. Places root at `(0, 0)` and
 * distributes descendant branches radially without ring or sibling overlap.
 */
export const RADIAL_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
	id: RADIAL_LAYOUT_ENGINE_ID,
	resolveNodeDropPlacement: resolveAxisAlignedNodeDropPlacement,
	layout(request: LayoutRequest): LayoutResult {
		return layoutRadialWithSector(request, DEFAULT_RADIAL_SECTOR);
	},
});
