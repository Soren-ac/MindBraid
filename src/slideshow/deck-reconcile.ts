import type { MindMapDocument, MindMapNode } from "../core/model";
import {
	resolveMindMapNodeLocatorDetailed,
	type MindMapNodeLocatorMatchStrategy,
} from "../topic/node-identity";
import {
	cloneMindMapDeck,
	cloneMindMapDeckSlide,
	cloneMindMapDeckStore,
	createMindMapDeck,
	createMindMapDeckNodeTarget,
	createMindMapDeckSlide,
	createMindMapDeckStore,
	getMindMapDeckSlideTargets,
	nextMindMapDeckRevision,
	type MindMapDeck,
	type MindMapDeckEntryStatus,
	type MindMapDeckNodeTarget,
	type MindMapDeckSlide,
	type MindMapDeckStore,
} from "./deck";

export interface MindMapDeckResolvedTarget {
	readonly nodeId: string | null;
	readonly strategy: MindMapNodeLocatorMatchStrategy | null;
	readonly status: MindMapDeckEntryStatus;
}

export type MindMapDeckRevealStageKind = "all" | "initial" | "layer" | "child";

/** One deterministic, renderer-neutral cumulative reveal phase. */
export interface MindMapDeckRevealStage {
	readonly index: number;
	readonly kind: MindMapDeckRevealStageKind;
	/** Effective descendant depth visible after this stage. */
	readonly visibleDepth: number;
	/** The direct child that triggered this phase, when mode is `by-child`. */
	readonly triggerNodeId: string | null;
	/** Nodes newly made visible by this phase, in stable document order. */
	readonly revealedNodeIds: readonly string[];
	/** Complete cumulative visible projection after this phase. */
	readonly visibleNodeIds: readonly string[];
}

/** Runtime-only target IDs paired with one refreshed persistent slide. */
export interface MindMapDeckReconciledSlide {
	readonly slide: MindMapDeckSlide;
	readonly targetNodeIds: readonly string[];
	readonly targets: readonly MindMapDeckResolvedTarget[];
	/** Stable root-to-parent framing requested by `ancestorContextDepth`. */
	readonly ancestorContextNodeIds: readonly string[];
	/** Direct child order used by `by-child` reveal controls. */
	readonly directChildNodeIds: readonly string[];
	readonly revealStages: readonly MindMapDeckRevealStage[];
}

interface IndexedMindMapNode {
	readonly id: string;
	readonly parentId: string | null;
	readonly childIds: readonly string[];
}

interface MindMapDeckDocumentIndex {
	readonly byId: ReadonlyMap<string, IndexedMindMapNode>;
}

export interface MindMapDeckReconciliation {
	readonly deck: MindMapDeck;
	/** False means a caller supplied a different document; no targets were changed. */
	readonly sourceMatches: boolean;
	readonly changed: boolean;
	readonly slides: readonly MindMapDeckReconciledSlide[];
	readonly orphanedTargetCount: number;
	readonly orphanedSlideCount: number;
}

export interface MindMapDeckStoreReconciliation {
	readonly store: MindMapDeckStore;
	readonly decks: readonly MindMapDeckReconciliation[];
	readonly changed: boolean;
	readonly changedDeckIds: readonly string[];
	readonly orphanedTargetCount: number;
	readonly orphanedSlideCount: number;
}

export interface MindMapDeckReconciliationOptions {
	/**
	 * Resolve locator/status data without allocating playback-only reveal
	 * projections. Frame hydration and persistence maintenance should disable it.
	 */
	readonly materializeRevealStages?: boolean;
	/**
	 * Maximum cumulative reveal phases materialized for one slide. Very broad
	 * `by-child` branches are deterministically batched once this limit is hit.
	 */
	readonly maximumRevealStages?: number;
	/** Maximum topic IDs retained in any one cumulative reveal projection. */
	readonly maximumVisibleNodeIds?: number;
}

const DEFAULT_MAXIMUM_DECK_REVEAL_STAGES = 256;
const DEFAULT_MAXIMUM_DECK_REVEAL_VISIBLE_NODE_IDS = 10_000;

interface ResolvedMindMapDeckReconciliationOptions {
	readonly materializeRevealStages: boolean;
	readonly maximumRevealStages: number;
	readonly maximumVisibleNodeIds: number;
}

/**
 * Resolve one saved deck against one current parsed document. A path mismatch
 * is intentionally a no-op: a deck must never be orphaned merely because a
 * different note is active in another tab.
 */
export function reconcileMindMapDeck(
	deck: MindMapDeck,
	document: MindMapDocument,
	options: MindMapDeckReconciliationOptions = {},
): MindMapDeckReconciliation {
	const resolvedOptions = resolveReconciliationOptions(options);
	const original = cloneMindMapDeck(deck);
	if (original.documentPath !== document.root.source.path) {
		return {
			deck: original,
			sourceMatches: false,
			changed: false,
			slides: original.slides.map((slide) => ({
				slide: cloneMindMapDeckSlide(slide),
				targetNodeIds: [],
				targets: [],
				ancestorContextNodeIds: [],
				directChildNodeIds: [],
				revealStages: [],
			})),
			orphanedTargetCount: 0,
			orphanedSlideCount: 0,
		};
	}

	let changed = false;
	let orphanedTargetCount = 0;
	let orphanedSlideCount = 0;
	const index = createDocumentIndex(document);
	const reconciledSlides: MindMapDeckReconciledSlide[] = [];
	for (const slide of original.slides) {
		const reconciled = reconcileSlide(
			slide,
			document,
			index,
			resolvedOptions,
		);
		reconciledSlides.push(reconciled);
		changed ||= !slidesEqual(slide, reconciled.slide);
		orphanedTargetCount += reconciled.targets.filter(
			(target) => target.status === "orphaned",
		).length;
		orphanedSlideCount += reconciled.slide.status === "orphaned" ? 1 : 0;
	}

	const nextDeck = changed
		? createMindMapDeck({
				id: original.id,
				documentPath: original.documentPath,
				title: original.title,
				aspectRatio: original.aspectRatio,
				chromeTheme: original.chromeTheme,
				transition: original.transition,
				revision: nextMindMapDeckRevision(original.revision),
				nextSlideOrdinal: original.nextSlideOrdinal,
				slides: reconciledSlides.map(({ slide }) => slide),
			})
		: original;

	return {
		deck: nextDeck,
		sourceMatches: true,
		changed,
		slides: reconciledSlides.map((entry) => ({
			slide: cloneMindMapDeckSlide(entry.slide),
			targetNodeIds: [...entry.targetNodeIds],
			targets: entry.targets.map((target) => ({ ...target })),
			ancestorContextNodeIds: [...entry.ancestorContextNodeIds],
			directChildNodeIds: [...entry.directChildNodeIds],
			revealStages: entry.revealStages.map(cloneRevealStage),
		})),
		orphanedTargetCount,
		orphanedSlideCount,
	};
}

/**
 * Purely reconcile every saved deck bound to the currently parsed document
 * path. The returned store is an in-memory projection; this function never
 * authorizes a plugin-data write.
 */
export function reconcileMindMapDeckStore(
	store: MindMapDeckStore,
	document: MindMapDocument,
	options: MindMapDeckReconciliationOptions = {},
): MindMapDeckStoreReconciliation {
	const resolvedOptions = resolveReconciliationOptions(options);
	const current = cloneMindMapDeckStore(store);
	const reconciliations = current.decks
		.filter((deck) => deck.documentPath === document.root.source.path)
		.map((deck) => reconcileMindMapDeck(deck, document, resolvedOptions));
	const byId = new Map(
		reconciliations.map((reconciliation) => [
			reconciliation.deck.id,
			reconciliation,
		]),
	);
	const changedDeckIds = reconciliations
		.filter((reconciliation) => reconciliation.changed)
		.map((reconciliation) => reconciliation.deck.id);
	const changed = changedDeckIds.length > 0;
	const decks = current.decks.map((deck) => {
		const reconciliation = byId.get(deck.id);
		return reconciliation === undefined
			? cloneMindMapDeck(deck)
			: cloneMindMapDeck(reconciliation.deck);
	});
	const nextStore = changed
		? createMindMapDeckStore({
				revision: nextMindMapDeckRevision(current.revision),
				nextDeckOrdinal: current.nextDeckOrdinal,
				defaultDeckId: current.defaultDeckId,
				decks,
			})
		: current;
	return {
		store: nextStore,
		decks: reconciliations.map(cloneReconciliation),
		changed,
		changedDeckIds,
		orphanedTargetCount: reconciliations.reduce(
			(total, reconciliation) => total + reconciliation.orphanedTargetCount,
			0,
		),
		orphanedSlideCount: reconciliations.reduce(
			(total, reconciliation) => total + reconciliation.orphanedSlideCount,
			0,
		),
	};
}

function reconcileSlide(
	slide: MindMapDeckSlide,
	document: MindMapDocument,
	index: MindMapDeckDocumentIndex,
	options: ResolvedMindMapDeckReconciliationOptions,
): MindMapDeckReconciledSlide {
	if (slide.kind === "overview") {
		const targetNodeIds = [document.root.id];
		const projection = createRevealProjection(
			slide,
			targetNodeIds,
			index,
			options,
		);
		return {
			slide: cloneMindMapDeckSlide(slide),
			targetNodeIds,
			targets: [],
			ancestorContextNodeIds: projection.ancestorContextNodeIds,
			directChildNodeIds: projection.directChildNodeIds,
			revealStages: projection.revealStages,
		};
	}
	const targets = getMindMapDeckSlideTargets(slide);
	const nextTargets: MindMapDeckNodeTarget[] = [];
	const resolvedTargets: MindMapDeckResolvedTarget[] = [];
	const targetNodeIds: string[] = [];
	for (const target of targets) {
		const resolution = resolveMindMapNodeLocatorDetailed(document, target.locator);
		if (resolution === null) {
			nextTargets.push(createMindMapDeckNodeTarget(target.locator, "orphaned"));
			resolvedTargets.push({
				nodeId: null,
				strategy: null,
				status: "orphaned",
			});
			continue;
		}
		nextTargets.push(createMindMapDeckNodeTarget(resolution.locator, "attached"));
		resolvedTargets.push({
			nodeId: resolution.node.id,
			strategy: resolution.strategy,
			status: "attached",
		});
		targetNodeIds.push(resolution.node.id);
	}
	const common = {
		title: slide.title,
		notes: slide.notes,
		visibleDepth: slide.visibleDepth,
		ancestorContextDepth: slide.ancestorContextDepth,
		durationMs: slide.durationMs,
		progressiveReveal: slide.progressiveReveal,
		camera: slide.camera,
	};
	let nextDefinition;
	switch (slide.kind) {
		case "topic": {
			const target = nextTargets[0];
			if (target === undefined) {
				throw new Error("A topic slide unexpectedly lost its target.");
			}
			nextDefinition = { ...common, kind: "topic" as const, target };
			break;
		}
		case "branch": {
			const target = nextTargets[0];
			if (target === undefined) {
				throw new Error("A branch slide unexpectedly lost its target.");
			}
			nextDefinition = { ...common, kind: "branch" as const, target };
			break;
		}
		case "selection":
			nextDefinition = {
				...common,
				kind: "selection" as const,
				targets: nextTargets,
			};
			break;
	}
	const candidate = createMindMapDeckSlide(slide.id, nextDefinition, slide.revision);
	const changed = !slidesEqual(slide, candidate);
	const refreshed = changed
		? createMindMapDeckSlide(
			slide.id,
			nextDefinition,
			nextMindMapDeckRevision(slide.revision),
		)
		: candidate;
	const projection = createRevealProjection(
		refreshed,
		targetNodeIds,
		index,
		options,
	);
	return {
		slide: refreshed,
		targetNodeIds,
		targets: resolvedTargets,
		ancestorContextNodeIds: projection.ancestorContextNodeIds,
		directChildNodeIds: projection.directChildNodeIds,
		revealStages: projection.revealStages,
	};
}

function createRevealProjection(
	slide: MindMapDeckSlide,
	targetNodeIds: readonly string[],
	index: MindMapDeckDocumentIndex,
	options: ResolvedMindMapDeckReconciliationOptions,
): {
	readonly ancestorContextNodeIds: readonly string[];
	readonly directChildNodeIds: readonly string[];
	readonly revealStages: readonly MindMapDeckRevealStage[];
} {
	const roots = uniqueKnownNodeIds(targetNodeIds, index);
	if (roots.length === 0) {
		return {
			ancestorContextNodeIds: [],
			directChildNodeIds: [],
			revealStages: [],
		};
	}
	if (!options.materializeRevealStages) {
		return {
			ancestorContextNodeIds: [],
			directChildNodeIds: [],
			revealStages: [],
		};
	}
	const maximumDepth = resolveMaximumVisibleDepth(slide, roots, index);
	const ancestorContextNodeIds = collectAncestorContextNodeIds(
		roots,
		slide.ancestorContextDepth,
		index,
	);
	const directChildNodeIds =
		maximumDepth < 1 ? [] : collectDirectChildNodeIds(roots, index);
	return {
		ancestorContextNodeIds,
		directChildNodeIds,
		revealStages: createRevealStages(
			slide,
			roots,
			directChildNodeIds,
			maximumDepth,
			index,
			options,
		),
	};
}

function createRevealStages(
	slide: MindMapDeckSlide,
	roots: readonly string[],
	directChildNodeIds: readonly string[],
	maximumDepth: number,
	index: MindMapDeckDocumentIndex,
	options: ResolvedMindMapDeckReconciliationOptions,
): readonly MindMapDeckRevealStage[] {
	const visibleLimit = options.maximumVisibleNodeIds;
	if (slide.progressiveReveal.mode === "all") {
		const visibleNodeIds = collectVisibleNodeIds(
			roots,
			maximumDepth,
			index,
			visibleLimit,
		);
		return [
			{
				index: 0,
				kind: "all",
				visibleDepth: maximumDepth,
				triggerNodeId: null,
				revealedNodeIds: visibleNodeIds,
				visibleNodeIds,
			},
		];
	}

	const initialDepth = Math.min(
		slide.progressiveReveal.initialVisibleDepth,
		maximumDepth,
	);
	const initialVisible = collectVisibleNodeIds(
		roots,
		initialDepth,
		index,
		visibleLimit,
	);
	const stages: MindMapDeckRevealStage[] = [
		{
			index: 0,
			kind: "initial",
			visibleDepth: initialDepth,
			triggerNodeId: null,
			revealedNodeIds: initialVisible,
			visibleNodeIds: initialVisible,
		},
	];

	if (slide.progressiveReveal.mode === "by-layer") {
		let previousDepth = initialDepth;
		let previousVisibleNodeIds = initialVisible;
		while (
			previousDepth < maximumDepth &&
			stages.length < options.maximumRevealStages
		) {
			const remainingStageCount =
				options.maximumRevealStages - stages.length;
			const adaptiveDepthIncrement = Math.max(
				slide.progressiveReveal.depthIncrement,
				Math.ceil((maximumDepth - previousDepth) / remainingStageCount),
			);
			const nextDepth = Math.min(
				maximumDepth,
				previousDepth + adaptiveDepthIncrement,
			);
			const visibleNodeIds = collectVisibleNodeIds(
				roots,
				nextDepth,
				index,
				visibleLimit,
			);
			const previouslyVisible = new Set(previousVisibleNodeIds);
			const revealedNodeIds = visibleNodeIds.filter(
				(nodeId) => !previouslyVisible.has(nodeId),
			);
			stages.push({
				index: stages.length,
				kind: "layer",
				visibleDepth: nextDepth,
				triggerNodeId: null,
				revealedNodeIds,
				visibleNodeIds,
			});
			previousDepth = nextDepth;
			previousVisibleNodeIds = visibleNodeIds;
		}
		return stages;
	}

	const visible = [...initialVisible];
	const visibleSet = new Set(visible);
	const pendingChildNodeIds = directChildNodeIds.filter(
		(childId) => !visibleSet.has(childId),
	);
	const availableChildStages = Math.max(
		0,
		options.maximumRevealStages - stages.length,
	);
	const batchSize =
		availableChildStages === 0
			? pendingChildNodeIds.length + 1
			: Math.max(
					1,
					Math.ceil(pendingChildNodeIds.length / availableChildStages),
				);
	for (
		let childIndex = 0;
		childIndex < pendingChildNodeIds.length &&
		stages.length < options.maximumRevealStages &&
		visible.length < visibleLimit;
		childIndex += batchSize
	) {
		const childBatch = pendingChildNodeIds.slice(
			childIndex,
			childIndex + batchSize,
		);
		const revealedNodeIds: string[] = [];
		for (const childId of childBatch) {
			const remaining = visibleLimit - visible.length;
			if (remaining <= 0) {
				break;
			}
			const childSlice = collectVisibleNodeIds(
				[childId],
				Math.max(0, maximumDepth - 1),
				index,
				remaining,
			).filter((nodeId) => !visibleSet.has(nodeId));
			for (const nodeId of childSlice) {
				visibleSet.add(nodeId);
				visible.push(nodeId);
				revealedNodeIds.push(nodeId);
			}
		}
		if (revealedNodeIds.length === 0) {
			continue;
		}
		stages.push({
			index: stages.length,
			kind: "child",
			visibleDepth: maximumDepth,
			triggerNodeId: childBatch[0] ?? null,
			revealedNodeIds,
			visibleNodeIds: [...visible],
		});
	}
	return stages;
}

function resolveMaximumVisibleDepth(
	slide: MindMapDeckSlide,
	roots: readonly string[],
	index: MindMapDeckDocumentIndex,
): number {
	const available = maximumRelativeDepth(roots, index);
	return slide.visibleDepth === null
		? available
		: Math.min(slide.visibleDepth, available);
}

function maximumRelativeDepth(
	roots: readonly string[],
	index: MindMapDeckDocumentIndex,
): number {
	let maximum = 0;
	const visited = new Set<string>();
	const pending = roots
		.slice()
		.reverse()
		.map((id) => ({ id, depth: 0 }));
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined || visited.has(current.id)) {
			continue;
		}
		const node = index.byId.get(current.id);
		if (node === undefined) {
			continue;
		}
		visited.add(current.id);
		maximum = Math.max(maximum, current.depth);
		for (let childIndex = node.childIds.length - 1; childIndex >= 0; childIndex -= 1) {
			const childId = node.childIds[childIndex];
			if (childId !== undefined) {
				pending.push({ id: childId, depth: current.depth + 1 });
			}
		}
	}
	return maximum;
}

function collectVisibleNodeIds(
	roots: readonly string[],
	maximumDepth: number,
	index: MindMapDeckDocumentIndex,
	maximumResults: number,
): readonly string[] {
	return collectNodesInDepthRange(
		roots,
		-1,
		maximumDepth,
		index,
		maximumResults,
	);
}

function collectNodesInDepthRange(
	roots: readonly string[],
	exclusiveMinimumDepth: number,
	inclusiveMaximumDepth: number,
	index: MindMapDeckDocumentIndex,
	maximumResults: number,
): readonly string[] {
	const result: string[] = [];
	const visited = new Set<string>();
	const pending = roots
		.slice()
		.reverse()
		.map((id) => ({ id, depth: 0 }));
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined || visited.has(current.id)) {
			continue;
		}
		const node = index.byId.get(current.id);
		if (node === undefined) {
			continue;
		}
		visited.add(current.id);
		if (
			current.depth > exclusiveMinimumDepth &&
			current.depth <= inclusiveMaximumDepth
		) {
			result.push(current.id);
			if (result.length >= maximumResults) {
				return result;
			}
		}
		if (current.depth >= inclusiveMaximumDepth) {
			continue;
		}
		for (let childIndex = node.childIds.length - 1; childIndex >= 0; childIndex -= 1) {
			const childId = node.childIds[childIndex];
			if (childId !== undefined) {
				pending.push({ id: childId, depth: current.depth + 1 });
			}
		}
	}
	return result;
}

function collectAncestorContextNodeIds(
	roots: readonly string[],
	depth: number,
	index: MindMapDeckDocumentIndex,
): readonly string[] {
	if (depth === 0) {
		return [];
	}
	const result: string[] = [];
	const seen = new Set<string>();
	for (const rootId of roots) {
		const path: string[] = [];
		let parentId = index.byId.get(rootId)?.parentId ?? null;
		for (let count = 0; count < depth && parentId !== null; count += 1) {
			path.unshift(parentId);
			parentId = index.byId.get(parentId)?.parentId ?? null;
		}
		for (const nodeId of path) {
			if (!seen.has(nodeId)) {
				seen.add(nodeId);
				result.push(nodeId);
			}
		}
	}
	return result;
}

function collectDirectChildNodeIds(
	roots: readonly string[],
	index: MindMapDeckDocumentIndex,
): readonly string[] {
	const result: string[] = [];
	const seen = new Set<string>();
	for (const rootId of roots) {
		const node = index.byId.get(rootId);
		if (node === undefined) {
			continue;
		}
		for (const childId of node.childIds) {
			if (!seen.has(childId)) {
				seen.add(childId);
				result.push(childId);
			}
		}
	}
	return result;
}

function uniqueKnownNodeIds(
	nodeIds: readonly string[],
	index: MindMapDeckDocumentIndex,
): readonly string[] {
	const result: string[] = [];
	const seen = new Set<string>();
	for (const nodeId of nodeIds) {
		if (!seen.has(nodeId) && index.byId.has(nodeId)) {
			seen.add(nodeId);
			result.push(nodeId);
		}
	}
	return result;
}

function createDocumentIndex(document: MindMapDocument): MindMapDeckDocumentIndex {
	const byId = new Map<string, IndexedMindMapNode>();
	const pending: Array<{ readonly node: MindMapNode; readonly parentId: string | null }> = [
		{ node: document.root, parentId: null },
	];
	for (let cursor = 0; cursor < pending.length; cursor += 1) {
		const current = pending[cursor];
		if (current === undefined || byId.has(current.node.id)) {
			continue;
		}
		const childIds = current.node.children.map((child) => child.id);
		byId.set(current.node.id, {
			id: current.node.id,
			parentId: current.parentId,
			childIds,
		});
		for (const child of current.node.children) {
			pending.push({ node: child, parentId: current.node.id });
		}
	}
	return { byId };
}

function cloneReconciliation(
	reconciliation: MindMapDeckReconciliation,
): MindMapDeckReconciliation {
	return {
		deck: cloneMindMapDeck(reconciliation.deck),
		sourceMatches: reconciliation.sourceMatches,
		changed: reconciliation.changed,
		slides: reconciliation.slides.map((slide) => ({
			slide: cloneMindMapDeckSlide(slide.slide),
			targetNodeIds: [...slide.targetNodeIds],
			targets: slide.targets.map((target) => ({ ...target })),
			ancestorContextNodeIds: [...slide.ancestorContextNodeIds],
			directChildNodeIds: [...slide.directChildNodeIds],
			revealStages: slide.revealStages.map(cloneRevealStage),
		})),
		orphanedTargetCount: reconciliation.orphanedTargetCount,
		orphanedSlideCount: reconciliation.orphanedSlideCount,
	};
}

function cloneRevealStage(stage: MindMapDeckRevealStage): MindMapDeckRevealStage {
	return {
		index: stage.index,
		kind: stage.kind,
		visibleDepth: stage.visibleDepth,
		triggerNodeId: stage.triggerNodeId,
		revealedNodeIds: [...stage.revealedNodeIds],
		visibleNodeIds: [...stage.visibleNodeIds],
	};
}

function slidesEqual(left: MindMapDeckSlide, right: MindMapDeckSlide): boolean {
	return JSON.stringify(left) === JSON.stringify(right);
}

function resolveReconciliationOptions(
	options: MindMapDeckReconciliationOptions,
): ResolvedMindMapDeckReconciliationOptions {
	if (
		options.materializeRevealStages !== undefined &&
		typeof options.materializeRevealStages !== "boolean"
	) {
		throw new TypeError("materializeRevealStages must be a boolean.");
	}
	const maximumRevealStages =
		options.maximumRevealStages ?? DEFAULT_MAXIMUM_DECK_REVEAL_STAGES;
	const maximumVisibleNodeIds =
		options.maximumVisibleNodeIds ??
		DEFAULT_MAXIMUM_DECK_REVEAL_VISIBLE_NODE_IDS;
	if (
		!Number.isSafeInteger(maximumRevealStages) ||
		maximumRevealStages < 1 ||
		maximumRevealStages > DEFAULT_MAXIMUM_DECK_REVEAL_STAGES
	) {
		throw new RangeError(
			`maximumRevealStages must be between 1 and ${String(DEFAULT_MAXIMUM_DECK_REVEAL_STAGES)}.`,
		);
	}
	if (
		!Number.isSafeInteger(maximumVisibleNodeIds) ||
		maximumVisibleNodeIds < 1 ||
		maximumVisibleNodeIds > DEFAULT_MAXIMUM_DECK_REVEAL_VISIBLE_NODE_IDS
	) {
		throw new RangeError(
			`maximumVisibleNodeIds must be between 1 and ${String(DEFAULT_MAXIMUM_DECK_REVEAL_VISIBLE_NODE_IDS)}.`,
		);
	}
	return {
		materializeRevealStages: options.materializeRevealStages !== false,
		maximumRevealStages,
		maximumVisibleNodeIds,
	};
}
