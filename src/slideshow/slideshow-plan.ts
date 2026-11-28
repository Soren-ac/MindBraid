import type { MindMapDocument, MindMapNode } from "../core/model";
import {
	cloneMindMapSlideshowPlan,
	type MindMapSlideshowPlan,
	type MindMapSlideshowRouteStrategy,
	type MindMapSlideshowStep,
} from "./slideshow";

export interface MindMapSlideshowPlanOptions {
	/** Selected node becomes the first branch/topic in the route. */
	readonly selectedNodeId?: string | null;
	/** Include a full-map overview as the first step. Defaults to true. */
	readonly includeOverview?: boolean;
	/** Include a closing overview step after the last branch. Defaults to true when overview is enabled. */
	readonly includeClosingOverview?: boolean;
	/** Number of descendants shown by a branch step. Defaults to one. */
	readonly branchDepth?: number;
	/** Route generation strategy. Defaults to `"branch-tour"`. */
	readonly strategy?: MindMapSlideshowRouteStrategy;
	/** Optional explicit route cap for large-map protection. */
	readonly maxSteps?: number;
}

interface IndexedNode {
	readonly node: MindMapNode;
	readonly parentId: string | null;
	readonly path: readonly string[];
}

/**
 * Generate a deterministic, topology-preserving route from one document.
 *
 * The algorithm uses source node IDs and child order only. Labels are never
 * used as keys, so duplicate headings/list items remain distinct stops.
 * By default (`branch-tour`), isolated leaf children are grouped into their
 * parent branch spotlight rather than producing empty solo-leaf slides.
 */
export function createMindMapSlideshowPlan(
	document: MindMapDocument,
	options: MindMapSlideshowPlanOptions = {},
): MindMapSlideshowPlan {
	const branchDepth = normalizeNonNegativeInteger(
		options.branchDepth ?? 1,
		"branchDepth",
	);
	const maxSteps =
		options.maxSteps === undefined
			? undefined
			: normalizePositiveInteger(options.maxSteps, "maxSteps");
	const strategy: MindMapSlideshowRouteStrategy =
		options.strategy ?? "branch-tour";
	const indexed = indexMindMapTree(document.root);
	const allDocumentNodeIds = collectPreorder(
		document.root,
		indexed.byId,
	).map((entry) => entry.node.id);
	const requestedStart =
		options.selectedNodeId === null || options.selectedNodeId === undefined
			? undefined
			: indexed.byId.get(options.selectedNodeId);
	const start = requestedStart?.node ?? document.root;
	const includeOverview = options.includeOverview !== false;
	const includeClosingOverview =
		includeOverview &&
		options.includeClosingOverview !== false &&
		strategy !== "all-nodes";
	const routeNodes = collectPreorder(start, indexed.byId);

	let steps: MindMapSlideshowStep[];
	switch (strategy) {
		case "branch-tour":
			steps = buildBranchTourSteps(
				document.root,
				start,
				routeNodes,
				allDocumentNodeIds,
				indexed.byId,
				branchDepth,
				includeOverview,
				includeClosingOverview,
			);
			break;
		case "progressive-build":
			steps = buildProgressiveBuildSteps(
				document.root,
				start,
				routeNodes,
				allDocumentNodeIds,
				indexed.byId,
				branchDepth,
				includeClosingOverview,
			);
			break;
		case "all-nodes":
			steps = buildAllNodesSteps(
				document.root,
				start,
				routeNodes,
				allDocumentNodeIds,
				branchDepth,
				includeOverview,
			);
			break;
	}

	const totalRouteSteps = steps.length;
	const limitedSteps =
		maxSteps === undefined ? steps : steps.slice(0, maxSteps);
	return {
		path: document.root.source.path,
		revision: document.sourceRevision,
		sourcePath: document.root.source.path,
		sourceRevision: document.sourceRevision,
		startNodeId: start.id,
		strategy,
		steps: limitedSteps.map((step) => ({
			...step,
			breadcrumbNodeIds: [...step.breadcrumbNodeIds],
			...(step.focusNodeIds === undefined
				? {}
				: { focusNodeIds: [...step.focusNodeIds] }),
			...(step.contextNodeIds === undefined
				? {}
				: { contextNodeIds: [...step.contextNodeIds] }),
			...(step.visibleNodeIds === undefined
				? {}
				: {
						visibleNodeIds:
							step.visibleNodeIds === null ? null : [...step.visibleNodeIds],
				  }),
		})),
		nodeCount: routeNodes.length,
		truncated: limitedSteps.length < totalRouteSteps,
		omittedNodeCount: Math.max(0, totalRouteSteps - limitedSteps.length),
	};
}

/** Return a defensive copy for a route handed across an adapter boundary. */
export function copyMindMapSlideshowPlan(
	plan: MindMapSlideshowPlan,
): MindMapSlideshowPlan {
	return cloneMindMapSlideshowPlan(plan);
}

function buildBranchTourSteps(
	documentRoot: MindMapNode,
	start: MindMapNode,
	routeNodes: readonly IndexedNode[],
	allDocumentNodeIds: readonly string[],
	byId: ReadonlyMap<string, IndexedNode>,
	branchDepth: number,
	includeOverview: boolean,
	includeClosingOverview: boolean,
): MindMapSlideshowStep[] {
	const steps: MindMapSlideshowStep[] = [];
	if (includeOverview) {
		steps.push(createOverviewStep(documentRoot, allDocumentNodeIds, false));
	}
	const candidates = collectBranchTourCandidates(
		documentRoot,
		start,
		routeNodes,
		byId,
		includeOverview,
	);
	const contentSteps: MindMapSlideshowStep[] = candidates.map((entry) =>
		createSpatialNodeStep(entry, branchDepth),
	);
	steps.push(...contentSteps);
	if (includeClosingOverview && contentSteps.length > 0) {
		steps.push(createOverviewStep(documentRoot, allDocumentNodeIds, true));
	}
	if (steps.length === 0) {
		steps.push(createOverviewStep(documentRoot, allDocumentNodeIds, false));
	}
	return steps;
}

function buildProgressiveBuildSteps(
	documentRoot: MindMapNode,
	start: MindMapNode,
	routeNodes: readonly IndexedNode[],
	allDocumentNodeIds: readonly string[],
	byId: ReadonlyMap<string, IndexedNode>,
	branchDepth: number,
	includeClosingOverview: boolean,
): MindMapSlideshowStep[] {
	const startEntry = byId.get(start.id);
	const seedPath = startEntry?.path ?? [documentRoot.id];
	const revealed = new Set<string>(seedPath);
	const steps: MindMapSlideshowStep[] = [
		{
			id: `build-seed:${start.id}`,
			targetNodeId: start.id,
			mode: "topic",
			focusRootNodeId: null,
			visibleDepthLimit: null,
			parentNodeId: startEntry?.parentId ?? null,
			breadcrumbNodeIds: [...seedPath],
			focusNodeIds: [start.id],
			contextNodeIds: seedPath.slice(0, -1),
			visibleNodeIds: [...revealed],
		},
	];

	const candidates = collectBranchTourCandidates(
		documentRoot,
		start,
		routeNodes,
		byId,
		true,
	);
	for (const entry of candidates) {
		const focusGroup = collectDescendantsWithinDepth(entry.node, branchDepth);
		const focusSet = new Set(focusGroup);
		for (const ancestorId of entry.path) {
			revealed.add(ancestorId);
		}
		for (const nodeId of focusGroup) {
			revealed.add(nodeId);
		}
		const visibleSnapshot = [...revealed];
		const contextIds = visibleSnapshot.filter((id) => !focusSet.has(id));
		steps.push({
			id: `build:${entry.node.id}`,
			targetNodeId: entry.node.id,
			mode: entry.node.children.length > 0 ? "branch" : "topic",
			focusRootNodeId: null,
			visibleDepthLimit: null,
			parentNodeId: entry.parentId,
			breadcrumbNodeIds: [...entry.path],
			focusNodeIds: focusGroup,
			contextNodeIds: contextIds,
			visibleNodeIds: visibleSnapshot,
		});
	}

	if (includeClosingOverview && steps.length > 1) {
		steps.push(createOverviewStep(documentRoot, allDocumentNodeIds, true));
	}
	return steps;
}

function buildAllNodesSteps(
	documentRoot: MindMapNode,
	start: MindMapNode,
	routeNodes: readonly IndexedNode[],
	allDocumentNodeIds: readonly string[],
	branchDepth: number,
	includeOverview: boolean,
): MindMapSlideshowStep[] {
	const steps: MindMapSlideshowStep[] = [];
	if (includeOverview) {
		steps.push(createOverviewStep(documentRoot, allDocumentNodeIds, false));
	}
	for (const entry of routeNodes) {
		if (
			includeOverview &&
			start.id === documentRoot.id &&
			entry.node.id === start.id
		) {
			continue;
		}
		steps.push(createSpatialNodeStep(entry, branchDepth));
	}
	if (steps.length === 0) {
		steps.push(createOverviewStep(documentRoot, allDocumentNodeIds, false));
	}
	return steps;
}

function collectBranchTourCandidates(
	documentRoot: MindMapNode,
	start: MindMapNode,
	routeNodes: readonly IndexedNode[],
	_byId: ReadonlyMap<string, IndexedNode>,
	skipRootWithOverview: boolean,
): readonly IndexedNode[] {
	return routeNodes.filter((entry) => {
		if (
			skipRootWithOverview &&
			start.id === documentRoot.id &&
			entry.node.id === documentRoot.id
		) {
			return false;
		}
		if (entry.node.children.length > 0) {
			return true;
		}
		if (
			skipRootWithOverview &&
			start.id === documentRoot.id &&
			entry.parentId === documentRoot.id
		) {
			return true;
		}
		return start.id !== documentRoot.id && entry.node.id === start.id;
	});
}

function createOverviewStep(
	documentRoot: MindMapNode,
	allDocumentNodeIds: readonly string[],
	isClosingOverview: boolean,
): MindMapSlideshowStep {
	return {
		id: isClosingOverview
			? `overview-closing:${documentRoot.id}`
			: `overview:${documentRoot.id}`,
		targetNodeId: documentRoot.id,
		mode: "overview",
		focusRootNodeId: null,
		visibleDepthLimit: null,
		parentNodeId: null,
		breadcrumbNodeIds: [documentRoot.id],
		focusNodeIds: [...allDocumentNodeIds],
		contextNodeIds: [],
		visibleNodeIds: null,
		...(isClosingOverview ? { isClosingOverview: true } : {}),
	};
}

function createSpatialNodeStep(
	entry: IndexedNode,
	branchDepth: number,
): MindMapSlideshowStep {
	const hasChildren = entry.node.children.length > 0;
	const focusNodeIds = hasChildren
		? collectDescendantsWithinDepth(entry.node, branchDepth)
		: [entry.node.id];
	return {
		id: `node:${entry.node.id}`,
		targetNodeId: entry.node.id,
		mode: hasChildren ? "branch" : "topic",
		focusRootNodeId: null,
		visibleDepthLimit: null,
		parentNodeId: entry.parentId,
		breadcrumbNodeIds: [...entry.path],
		focusNodeIds,
		contextNodeIds: entry.path.slice(0, -1),
		visibleNodeIds: null,
	};
}

function collectDescendantsWithinDepth(
	root: MindMapNode,
	maxDepth: number,
): readonly string[] {
	const ids: string[] = [];
	const pending: Array<{ readonly node: MindMapNode; readonly depth: number }> = [
		{ node: root, depth: 0 },
	];
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined) {
			continue;
		}
		ids.push(current.node.id);
		if (current.depth >= maxDepth) {
			continue;
		}
		for (
			let index = current.node.children.length - 1;
			index >= 0;
			index -= 1
		) {
			const child = current.node.children[index];
			if (child !== undefined) {
				pending.push({ node: child, depth: current.depth + 1 });
			}
		}
	}
	return ids;
}

function collectPreorder(
	root: MindMapNode,
	byId: ReadonlyMap<string, IndexedNode>,
): readonly IndexedNode[] {
	const result: IndexedNode[] = [];
	const pending: string[] = [root.id];
	while (pending.length > 0) {
		const nodeId = pending.pop();
		if (nodeId === undefined) {
			continue;
		}
		const entry = byId.get(nodeId);
		if (entry === undefined) {
			continue;
		}
		result.push(entry);
		for (let index = entry.node.children.length - 1; index >= 0; index -= 1) {
			const child = entry.node.children[index];
			if (child !== undefined) {
				pending.push(child.id);
			}
		}
	}
	return result;
}

function indexMindMapTree(root: MindMapNode): {
	readonly byId: ReadonlyMap<string, IndexedNode>;
} {
	const byId = new Map<string, IndexedNode>();
	const pending: Array<{
		readonly node: MindMapNode;
		readonly parentId: string | null;
		readonly path: readonly string[];
	}> = [{ node: root, parentId: null, path: [root.id] }];

	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined) {
			continue;
		}
		if (byId.has(current.node.id)) {
			throw new Error(`Duplicate mind-map node id "${current.node.id}".`);
		}
		byId.set(current.node.id, {
			node: current.node,
			parentId: current.parentId,
			path: [...current.path],
		});
		for (let index = current.node.children.length - 1; index >= 0; index -= 1) {
			const child = current.node.children[index];
			if (child !== undefined) {
				pending.push({
					node: child,
					parentId: current.node.id,
					path: [...current.path, child.id],
				});
			}
		}
	}
	return { byId };
}

function normalizeNonNegativeInteger(value: number, name: string): number {
	if (!Number.isSafeInteger(value) || value < 0) {
		throw new RangeError(`${name} must be a non-negative integer.`);
	}
	return value;
}

function normalizePositiveInteger(value: number, name: string): number {
	if (!Number.isSafeInteger(value) || value <= 0) {
		throw new RangeError(`${name} must be a positive integer.`);
	}
	return value;
}
