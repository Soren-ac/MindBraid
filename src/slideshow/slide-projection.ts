import type { MindMapNode } from "../core/model";

export type MindMapAuthoredSlideProjectionKind =
	| "overview"
	| "topic"
	| "branch"
	| "selection";

export type MindMapAuthoredSlideRevealMode = "all" | "by-layer" | "by-child";

export interface MindMapAuthoredSlideProjectionRequest {
	readonly kind: MindMapAuthoredSlideProjectionKind;
	readonly targetNodeIds: readonly string[];
	readonly visibleDepth: number | null;
	readonly ancestorContextDepth: number;
	readonly reveal: {
		readonly mode: MindMapAuthoredSlideRevealMode;
		readonly initialVisibleDepth: number;
		readonly depthIncrement: number;
		/** Zero is the initial state; positive values reveal later stages. */
		readonly stage: number;
	};
}

export interface MindMapAuthoredSlideProjection {
	readonly root: MindMapNode;
	readonly targetNodeIds: readonly string[];
	readonly primaryTargetNodeId: string;
	readonly visibleNodeIds: ReadonlySet<string>;
	readonly revealedNodeIds: ReadonlySet<string>;
	readonly stageCount: number;
	readonly stage: number;
}

interface IndexedNode {
	readonly node: MindMapNode;
	readonly parentId: string | null;
	readonly childIds: readonly string[];
	readonly depth: number;
	readonly order: number;
}

/**
 * Resolves one saved slide into a temporary, renderer-neutral tree.
 *
 * The source tree is never mutated. Duplicate labels are harmless because all
 * matching and reveal ordering use stable node IDs and source child order.
 */
export function projectMindMapAuthoredSlide(
	documentRoot: MindMapNode,
	request: MindMapAuthoredSlideProjectionRequest,
): MindMapAuthoredSlideProjection | null {
	assertProjectionRequest(request);
	const index = createNodeIndex(documentRoot);
	const targetIds = resolveTargetNodeIds(documentRoot, request, index);
	if (targetIds.length === 0) {
		return null;
	}

	const primaryTargetId = targetIds[0]!;
	const projectionRootId = resolveProjectionRootId(
		documentRoot.id,
		targetIds,
		request.ancestorContextDepth,
		index,
	);
	const baseVisible = collectStructuralContext(
		projectionRootId,
		targetIds,
		index,
	);
	const reveal = resolveRevealState(targetIds, request, index);
	for (const nodeId of reveal.visibleNodeIds) {
		baseVisible.add(nodeId);
	}
	const projected = cloneVisibleTree(
		index.get(projectionRootId)?.node ?? documentRoot,
		baseVisible,
	);
	if (projected === null) {
		return null;
	}

	return {
		root: projected,
		targetNodeIds: [...targetIds],
		primaryTargetNodeId: primaryTargetId,
		visibleNodeIds: baseVisible,
		revealedNodeIds: reveal.revealedNodeIds,
		stageCount: reveal.stageCount,
		stage: reveal.stage,
	};
}

export function getMindMapAuthoredSlideRevealStageCount(
	documentRoot: MindMapNode,
	request: Omit<MindMapAuthoredSlideProjectionRequest, "reveal"> & {
		readonly reveal: Omit<MindMapAuthoredSlideProjectionRequest["reveal"], "stage">;
	},
): number {
	const projection = projectMindMapAuthoredSlide(documentRoot, {
		...request,
		reveal: { ...request.reveal, stage: Number.MAX_SAFE_INTEGER },
	});
	return projection?.stageCount ?? 0;
}

function resolveTargetNodeIds(
	documentRoot: MindMapNode,
	request: MindMapAuthoredSlideProjectionRequest,
	index: ReadonlyMap<string, IndexedNode>,
): readonly string[] {
	if (request.kind === "overview") {
		return [documentRoot.id];
	}
	const seen = new Set<string>();
	const targets = request.targetNodeIds.filter((nodeId) => {
		if (!index.has(nodeId) || seen.has(nodeId)) {
			return false;
		}
		seen.add(nodeId);
		return true;
	});
	if (request.kind !== "selection") {
		return targets.slice(0, 1);
	}
	return [...targets].sort(
		(left, right) =>
			(index.get(left)?.order ?? 0) - (index.get(right)?.order ?? 0),
	);
}

function resolveProjectionRootId(
	documentRootId: string,
	targetIds: readonly string[],
	ancestorContextDepth: number,
	index: ReadonlyMap<string, IndexedNode>,
): string {
	const paths = targetIds.map((targetId) => createAncestorPath(targetId, index));
	let common = documentRootId;
	const shortest = Math.min(...paths.map((path) => path.length));
	for (let pathIndex = 0; pathIndex < shortest; pathIndex += 1) {
		const candidate = paths[0]?.[pathIndex];
		if (
			candidate === undefined ||
			!paths.every((path) => path[pathIndex] === candidate)
		) {
			break;
		}
		common = candidate;
	}
	if (targetIds.length > 1) {
		return common;
	}
	let rootId = targetIds[0] ?? documentRootId;
	for (let depth = 0; depth < ancestorContextDepth; depth += 1) {
		const parentId = index.get(rootId)?.parentId ?? null;
		if (parentId === null) {
			break;
		}
		rootId = parentId;
	}
	return rootId;
}

function collectStructuralContext(
	projectionRootId: string,
	targetIds: readonly string[],
	index: ReadonlyMap<string, IndexedNode>,
): Set<string> {
	const visible = new Set<string>([projectionRootId]);
	for (const targetId of targetIds) {
		let currentId: string | null = targetId;
		while (currentId !== null) {
			visible.add(currentId);
			if (currentId === projectionRootId) {
				break;
			}
			currentId = index.get(currentId)?.parentId ?? null;
		}
	}
	return visible;
}

function resolveRevealState(
	targetIds: readonly string[],
	request: MindMapAuthoredSlideProjectionRequest,
	index: ReadonlyMap<string, IndexedNode>,
): {
	readonly visibleNodeIds: ReadonlySet<string>;
	readonly revealedNodeIds: ReadonlySet<string>;
	readonly stageCount: number;
	readonly stage: number;
} {
	const maximumDepth = resolveMaximumVisibleDepth(request);
	if (request.kind === "topic") {
		return {
			visibleNodeIds: new Set(targetIds),
			revealedNodeIds: new Set(),
			stageCount: 0,
			stage: 0,
		};
	}
	if (request.reveal.mode === "by-child") {
		return resolveChildReveal(targetIds, maximumDepth, request.reveal.stage, index);
	}

	const maximumAvailableDepth = Math.max(
		0,
		...targetIds.map((targetId) => getMaximumDescendantDepth(targetId, index)),
	);
	const cappedMaximum = Math.min(maximumAvailableDepth, maximumDepth);
	const initialDepth = Math.min(
		cappedMaximum,
		request.reveal.mode === "all"
			? cappedMaximum
			: request.reveal.initialVisibleDepth,
	);
	const stageCount =
		request.reveal.mode === "all"
			? 0
			: Math.ceil(
					Math.max(0, cappedMaximum - initialDepth) /
						request.reveal.depthIncrement,
				);
	const stage = Math.min(request.reveal.stage, stageCount);
	const effectiveDepth =
		request.reveal.mode === "all"
			? cappedMaximum
			: Math.min(
					cappedMaximum,
					initialDepth + stage * request.reveal.depthIncrement,
				);
	const previousDepth =
		stage === 0 || request.reveal.mode === "all"
			? effectiveDepth
			: Math.max(initialDepth, effectiveDepth - request.reveal.depthIncrement);
	const visible = collectDescendants(targetIds, effectiveDepth, index);
	const previous = collectDescendants(targetIds, previousDepth, index);
	return {
		visibleNodeIds: visible,
		revealedNodeIds: difference(visible, previous),
		stageCount,
		stage,
	};
}

function resolveChildReveal(
	targetIds: readonly string[],
	maximumDepth: number,
	requestedStage: number,
	index: ReadonlyMap<string, IndexedNode>,
): {
	readonly visibleNodeIds: ReadonlySet<string>;
	readonly revealedNodeIds: ReadonlySet<string>;
	readonly stageCount: number;
	readonly stage: number;
} {
	const childGroups: Array<{ readonly rootId: string; readonly ids: ReadonlySet<string> }> = [];
	for (const targetId of targetIds) {
		const target = index.get(targetId);
		for (const childId of target?.childIds ?? []) {
			childGroups.push({
				rootId: childId,
				ids: collectDescendants([childId], Math.max(0, maximumDepth - 1), index),
			});
		}
	}
	const stageCount = childGroups.length;
	const stage = Math.min(requestedStage, stageCount);
	const visible = new Set(targetIds);
	for (const group of childGroups.slice(0, stage)) {
		for (const nodeId of group.ids) {
			visible.add(nodeId);
		}
	}
	const revealed = new Set<string>();
	const latest = childGroups[stage - 1];
	if (latest !== undefined) {
		for (const nodeId of latest.ids) {
			revealed.add(nodeId);
		}
	}
	return { visibleNodeIds: visible, revealedNodeIds: revealed, stageCount, stage };
}

function resolveMaximumVisibleDepth(
	request: MindMapAuthoredSlideProjectionRequest,
): number {
	if (request.visibleDepth !== null) {
		return request.visibleDepth;
	}
	return Number.MAX_SAFE_INTEGER;
}

function collectDescendants(
	rootIds: readonly string[],
	maximumDepth: number,
	index: ReadonlyMap<string, IndexedNode>,
): Set<string> {
	const visible = new Set<string>();
	const pending = rootIds.map((nodeId) => ({ nodeId, depth: 0 }));
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined || visible.has(current.nodeId)) {
			continue;
		}
		visible.add(current.nodeId);
		if (current.depth >= maximumDepth) {
			continue;
		}
		const node = index.get(current.nodeId);
		for (let childIndex = (node?.childIds.length ?? 0) - 1; childIndex >= 0; childIndex -= 1) {
			const childId = node?.childIds[childIndex];
			if (childId !== undefined) {
				pending.push({ nodeId: childId, depth: current.depth + 1 });
			}
		}
	}
	return visible;
}

function getMaximumDescendantDepth(
	rootId: string,
	index: ReadonlyMap<string, IndexedNode>,
): number {
	let maximum = 0;
	const pending = [{ nodeId: rootId, depth: 0 }];
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined) {
			continue;
		}
		maximum = Math.max(maximum, current.depth);
		for (const childId of index.get(current.nodeId)?.childIds ?? []) {
			pending.push({ nodeId: childId, depth: current.depth + 1 });
		}
	}
	return maximum;
}

function cloneVisibleTree(
	node: MindMapNode,
	visible: ReadonlySet<string>,
): MindMapNode | null {
	if (!visible.has(node.id)) {
		return null;
	}
	return {
		...node,
		source: { ...node.source },
		links: node.links.map((link) => ({ ...link })),
		children: node.children
			.map((child) => cloneVisibleTree(child, visible))
			.filter((child): child is MindMapNode => child !== null),
	};
}

function createNodeIndex(root: MindMapNode): ReadonlyMap<string, IndexedNode> {
	const index = new Map<string, IndexedNode>();
	let order = 0;
	const pending: Array<{
		readonly node: MindMapNode;
		readonly parentId: string | null;
		readonly depth: number;
	}> = [{ node: root, parentId: null, depth: 0 }];
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined || index.has(current.node.id)) {
			continue;
		}
		index.set(current.node.id, {
			node: current.node,
			parentId: current.parentId,
			depth: current.depth,
			order,
			childIds: current.node.children.map((child) => child.id),
		});
		order += 1;
		for (let childIndex = current.node.children.length - 1; childIndex >= 0; childIndex -= 1) {
			const child = current.node.children[childIndex];
			if (child !== undefined) {
				pending.push({
					node: child,
					parentId: current.node.id,
					depth: current.depth + 1,
				});
			}
		}
	}
	return index;
}

function createAncestorPath(
	nodeId: string,
	index: ReadonlyMap<string, IndexedNode>,
): readonly string[] {
	const reversed: string[] = [];
	let currentId: string | null = nodeId;
	while (currentId !== null) {
		reversed.push(currentId);
		currentId = index.get(currentId)?.parentId ?? null;
	}
	return reversed.reverse();
}

function difference(
	left: ReadonlySet<string>,
	right: ReadonlySet<string>,
): ReadonlySet<string> {
	return new Set([...left].filter((value) => !right.has(value)));
}

function assertProjectionRequest(request: MindMapAuthoredSlideProjectionRequest): void {
	if (
		request.kind !== "overview" &&
		request.kind !== "topic" &&
		request.kind !== "branch" &&
		request.kind !== "selection"
	) {
		throw new TypeError("Unknown authored slide projection kind.");
	}
	for (const [name, value] of [
		["ancestorContextDepth", request.ancestorContextDepth],
		["initialVisibleDepth", request.reveal.initialVisibleDepth],
		["stage", request.reveal.stage],
	] as const) {
		if (!Number.isSafeInteger(value) || value < 0) {
			throw new RangeError(`${name} must be a non-negative safe integer.`);
		}
	}
	if (
		request.visibleDepth !== null &&
		(!Number.isSafeInteger(request.visibleDepth) || request.visibleDepth < 0)
	) {
		throw new RangeError("visibleDepth must be null or a non-negative safe integer.");
	}
	if (!Number.isSafeInteger(request.reveal.depthIncrement) || request.reveal.depthIncrement < 1) {
		throw new RangeError("depthIncrement must be a positive safe integer.");
	}
}
