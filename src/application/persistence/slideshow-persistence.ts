import type { MindMapDocument } from "../../core/model";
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
	type MindMapDeckNodeTarget,
	type MindMapDeckRevision,
	type MindMapDeckSlide,
	type MindMapDeckStore,
} from "../../slideshow/deck";
import {
	reconcileMindMapDeckStore,
	type MindMapDeckReconciliationOptions,
	type MindMapDeckStoreReconciliation,
} from "../../slideshow/deck-reconcile";
import {
	createMindMapNodeLocator,
	type MindMapNodeLocator,
} from "../../topic/node-identity";
import {
	applyMindMapDeckPatchDetailed,
	cloneMindMapDeckPatch,
	MindMapDeckRevisionConflictError,
	type MindMapDeckPatch,
	type MindMapDeckPatchResult,
	type MindMapDeckRevisionConflict,
} from "../../slideshow/deck-patch";

/**
 * A request captured by a deck editor before it enters the host's serialized
 * plugin-data queue. The queue must plan it against its latest committed deck
 * store, never write the caller's whole stale snapshot.
 */
export interface MindMapSlideshowDeckPersistenceRequest {
	readonly expectedStoreRevision: MindMapDeckRevision;
	readonly patch: MindMapDeckPatch;
}

export interface MindMapSlideshowDeckPersistencePlan {
	readonly previous: MindMapDeckStore;
	readonly next: MindMapDeckStore;
	readonly patchResult: MindMapDeckPatchResult;
}

export interface MindMapSlideshowDeckReconciliationPersistencePlan {
	readonly previous: MindMapDeckStore;
	readonly next: MindMapDeckStore;
	readonly reconciliation: MindMapDeckStoreReconciliation;
}

export interface MindMapSlideshowDeckPersistenceConflict {
	readonly expectedStoreRevision: MindMapDeckRevision;
	readonly actualStoreRevision: MindMapDeckRevision;
	readonly reason: "store-revision-mismatch";
}

/** A recoverable queue-boundary conflict. No plugin-data write should follow. */
export class MindMapSlideshowDeckPersistenceConflictError extends Error {
	public constructor(
		public readonly conflict: MindMapSlideshowDeckPersistenceConflict,
	) {
		super("The saved presentation changed before this edit could be persisted.");
		this.name = "MindMapSlideshowDeckPersistenceConflictError";
	}
}

export type MindMapSlideshowDeckPersistenceAttempt =
	| { readonly applied: true; readonly plan: MindMapSlideshowDeckPersistencePlan }
	| {
			readonly applied: false;
			readonly conflict:
				| MindMapSlideshowDeckPersistenceConflict
				| MindMapDeckRevisionConflict;
	  };

export interface MindMapDeckDocumentSnapshot {
	readonly path: string;
	readonly store: MindMapDeckStore;
	readonly reconciliation: MindMapDeckStoreReconciliation;
	readonly decks: readonly MindMapDeck[];
}

/**
 * Hydrates only the decks belonging to the current Markdown document as a
 * detached in-memory projection. Locator refreshes are display data, not
 * authorization to write plugin data: frame and playback hydration must stay
 * read-only. An explicit Deck command may persist a fresh reconciliation as
 * part of its own atomic write.
 */
export function hydrateMindMapDeckDocument(
	store: MindMapDeckStore,
	document: MindMapDocument,
	options: MindMapDeckReconciliationOptions = {},
): MindMapDeckDocumentSnapshot {
	const reconciliation = reconcileMindMapDeckStore(store, document, options);
	const path = document.root.source.path;
	return {
		path,
		store: cloneMindMapDeckStore(reconciliation.store),
		reconciliation,
		decks: reconciliation.store.decks
			.filter((deck) => deck.documentPath === path)
			.map(cloneMindMapDeck),
	};
}

/** Capture checked, metadata-free targets from the current immutable document. */
export function createMindMapDeckTargetsFromNodeIds(
	document: MindMapDocument,
	nodeIds: readonly string[],
): readonly MindMapDeckNodeTarget[] {
	const seen = new Set<string>();
	return nodeIds.map((nodeId) => {
		if (seen.has(nodeId)) {
			throw new TypeError(`Duplicate authored-deck node id "${nodeId}".`);
		}
		seen.add(nodeId);
		const locator = createMindMapNodeLocator(document, nodeId);
		if (locator === null) {
			throw new TypeError(
				`Cannot create an authored-deck target for unknown node "${nodeId}".`,
			);
		}
		return createMindMapDeckNodeTarget(locator, "attached");
	});
}

/** Migrate deck and locator paths after an explicit Vault rename event. */
export function migrateMindMapDeckStorePath(
	store: MindMapDeckStore,
	previousPath: string,
	nextPath: string,
): { readonly store: MindMapDeckStore; readonly changedDeckIds: readonly string[] } {
	if (previousPath === nextPath) {
		return { store: cloneMindMapDeckStore(store), changedDeckIds: [] };
	}
	const changedDeckIds: string[] = [];
	const decks = store.decks.map((deck) => {
		if (deck.documentPath !== previousPath) {
			return cloneMindMapDeck(deck);
		}
		changedDeckIds.push(deck.id);
		return createMindMapDeck({
			id: deck.id,
			documentPath: nextPath,
			title: deck.title,
			aspectRatio: deck.aspectRatio,
			chromeTheme: deck.chromeTheme,
			transition: deck.transition,
			revision: nextMindMapDeckRevision(deck.revision),
			nextSlideOrdinal: deck.nextSlideOrdinal,
			slides: deck.slides.map((slide) =>
				migrateMindMapDeckSlidePath(slide, previousPath, nextPath),
			),
		});
	});
	return {
		store:
			changedDeckIds.length === 0
				? cloneMindMapDeckStore(store)
				: createMindMapDeckStore({
					revision: nextMindMapDeckRevision(store.revision),
					nextDeckOrdinal: store.nextDeckOrdinal,
					defaultDeckId: store.defaultDeckId,
					decks,
				}),
		changedDeckIds,
	};
}

/** Remove only saved decks for a deleted Markdown document. */
export function removeMindMapDecksForDocument(
	store: MindMapDeckStore,
	path: string,
): MindMapDeckStore {
	const decks = store.decks.filter((deck) => deck.documentPath !== path);
	if (decks.length === store.decks.length) {
		return cloneMindMapDeckStore(store);
	}
	const defaultDeckId =
		store.defaultDeckId !== null &&
		decks.some((deck) => deck.id === store.defaultDeckId)
			? store.defaultDeckId
			: null;
	return createMindMapDeckStore({
		revision: nextMindMapDeckRevision(store.revision),
		nextDeckOrdinal: store.nextDeckOrdinal,
		defaultDeckId,
		decks,
	});
}

function migrateMindMapDeckSlidePath(
	slide: MindMapDeckSlide,
	previousPath: string,
	nextPath: string,
): MindMapDeckSlide {
	if (slide.kind === "overview") {
		return cloneMindMapDeckSlide(slide);
	}
	const targets = getMindMapDeckSlideTargets(slide).map((target) =>
		createMindMapDeckNodeTarget(
			migrateLocatorPath(target.locator, previousPath, nextPath),
			target.status,
		),
	);
	const common = {
		title: slide.title,
		notes: slide.notes,
		visibleDepth: slide.visibleDepth,
		ancestorContextDepth: slide.ancestorContextDepth,
		durationMs: slide.durationMs,
		progressiveReveal: slide.progressiveReveal,
		camera: slide.camera,
	};
	const definition =
		slide.kind === "selection"
			? { ...common, kind: "selection" as const, targets }
			: {
					...common,
					kind: slide.kind,
					target: requireSingleTarget(targets),
			  };
	return createMindMapDeckSlide(
		slide.id,
		definition,
		nextMindMapDeckRevision(slide.revision),
	);
}

function migrateLocatorPath(
	locator: MindMapNodeLocator,
	previousPath: string,
	nextPath: string,
): MindMapNodeLocator {
	return locator.documentPath === previousPath
		? { ...locator, documentPath: nextPath }
		: locator;
}

function requireSingleTarget(
	targets: readonly MindMapDeckNodeTarget[],
): MindMapDeckNodeTarget {
	const target = targets[0];
	if (target === undefined || targets.length !== 1) {
		throw new TypeError("A topic or branch deck slide requires one target.");
	}
	return target;
}

/** Captures the exact store revision shown to a deck editor. */
export function createMindMapSlideshowDeckPersistenceRequest(
	store: MindMapDeckStore,
	patch: MindMapDeckPatch,
): MindMapSlideshowDeckPersistenceRequest {
	return {
		expectedStoreRevision: store.revision,
		patch: cloneMindMapDeckPatch(patch),
	};
}

/**
 * Pure queue-boundary planning for one explicit user deck operation.
 *
 * This performs no plugin-data save and never changes Markdown. The Obsidian
 * host should serialize it through its existing plugin-data persistence queue,
 * writing only `plan.next` after the plan succeeds.
 */
export function planMindMapSlideshowDeckPersistence(
	current: MindMapDeckStore,
	request: MindMapSlideshowDeckPersistenceRequest,
): MindMapSlideshowDeckPersistencePlan {
	const previous = cloneMindMapDeckStore(current);
	if (previous.revision !== request.expectedStoreRevision) {
		throw new MindMapSlideshowDeckPersistenceConflictError({
			expectedStoreRevision: request.expectedStoreRevision,
			actualStoreRevision: previous.revision,
			reason: "store-revision-mismatch",
		});
	}
	const patchResult = applyMindMapDeckPatchDetailed(previous, request.patch);
	return {
		previous,
		next: cloneMindMapDeckStore(patchResult.store),
		patchResult: clonePatchResult(patchResult),
	};
}

/** Turns expected stale edit outcomes into a non-throwing adapter result. */
export function tryPlanMindMapSlideshowDeckPersistence(
	current: MindMapDeckStore,
	request: MindMapSlideshowDeckPersistenceRequest,
): MindMapSlideshowDeckPersistenceAttempt {
	try {
		return {
			applied: true,
			plan: planMindMapSlideshowDeckPersistence(current, request),
		};
	} catch (error) {
		if (error instanceof MindMapSlideshowDeckPersistenceConflictError) {
			return { applied: false, conflict: error.conflict };
		}
		if (error instanceof MindMapDeckRevisionConflictError) {
			return { applied: false, conflict: error.conflict };
		}
		throw error;
	}
}

/**
 * Plan source-driven locator maintenance independently from authored edits.
 * The document is read-only input. This plan does not authorize a write;
 * hosts may persist it only at an explicit user-authorized Deck command
 * boundary, in that command's serialized atomic write.
 */
export function planMindMapSlideshowDeckReconciliationPersistence(
	current: MindMapDeckStore,
	document: MindMapDocument,
	expectedStoreRevision?: MindMapDeckRevision,
): MindMapSlideshowDeckReconciliationPersistencePlan {
	const previous = cloneMindMapDeckStore(current);
	if (
		expectedStoreRevision !== undefined &&
		previous.revision !== expectedStoreRevision
	) {
		throw new MindMapSlideshowDeckPersistenceConflictError({
			expectedStoreRevision,
			actualStoreRevision: previous.revision,
			reason: "store-revision-mismatch",
		});
	}
	const reconciliation = reconcileMindMapDeckStore(previous, document, {
		materializeRevealStages: false,
	});
	return {
		previous,
		next: cloneMindMapDeckStore(reconciliation.store),
		reconciliation: cloneReconciliation(reconciliation),
	};
}

function clonePatchResult(result: MindMapDeckPatchResult): MindMapDeckPatchResult {
	return {
		store: cloneMindMapDeckStore(result.store),
		deck: result.deck === null ? null : cloneMindMapDeck(result.deck),
		slide: result.slide === null ? null : cloneMindMapDeckSlide(result.slide),
		removedDeck:
			result.removedDeck === null
				? null
				: cloneMindMapDeck(result.removedDeck),
		removedSlide:
			result.removedSlide === null
				? null
				: cloneMindMapDeckSlide(result.removedSlide),
		changed: result.changed,
	};
}

function cloneReconciliation(
	reconciliation: MindMapDeckStoreReconciliation,
): MindMapDeckStoreReconciliation {
	return {
		store: cloneMindMapDeckStore(reconciliation.store),
		decks: reconciliation.decks.map((deck) => ({
			deck: cloneMindMapDeck(deck.deck),
			sourceMatches: deck.sourceMatches,
			changed: deck.changed,
			slides: deck.slides.map((slide) => ({
				slide: cloneMindMapDeckSlide(slide.slide),
				targetNodeIds: [...slide.targetNodeIds],
				targets: slide.targets.map((target) => ({ ...target })),
				ancestorContextNodeIds: [...slide.ancestorContextNodeIds],
				directChildNodeIds: [...slide.directChildNodeIds],
				revealStages: slide.revealStages.map((stage) => ({
					index: stage.index,
					kind: stage.kind,
					visibleDepth: stage.visibleDepth,
					triggerNodeId: stage.triggerNodeId,
					revealedNodeIds: [...stage.revealedNodeIds],
					visibleNodeIds: [...stage.visibleNodeIds],
				})),
			})),
			orphanedTargetCount: deck.orphanedTargetCount,
			orphanedSlideCount: deck.orphanedSlideCount,
		})),
		changed: reconciliation.changed,
		changedDeckIds: [...reconciliation.changedDeckIds],
		orphanedTargetCount: reconciliation.orphanedTargetCount,
		orphanedSlideCount: reconciliation.orphanedSlideCount,
	};
}
