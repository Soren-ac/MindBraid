import {
	allocateMindMapDeckId,
	allocateMindMapDeckSlideId,
	cloneMindMapDeck,
	cloneMindMapDeckSlide,
	cloneMindMapDeckSlideDefinition,
	cloneMindMapDeckStore,
	createMindMapDeck,
	createMindMapDeckSlide,
	createMindMapDeckSlideDefinition,
	createMindMapDeckStore,
	getMindMapDeck,
	getMindMapDeckSlide,
	MAX_MIND_MAP_DECK_TITLE_LENGTH,
	nextMindMapDeckRevision,
	type MindMapDeck,
	type MindMapDeckAspectRatio,
	type MindMapDeckChromeTheme,
	type MindMapDeckRevision,
	type MindMapDeckSlide,
	type MindMapDeckSlideDefinition,
	type MindMapDeckStore,
	type MindMapDeckTransition,
} from "./deck";

/** Editable deck fields. A deck's document path is immutable after creation. */
export interface MindMapDeckDefinition {
	readonly title?: string;
	readonly aspectRatio?: MindMapDeckAspectRatio;
	readonly chromeTheme?: MindMapDeckChromeTheme;
	readonly transition?: MindMapDeckTransition;
}

export interface CreateMindMapDeckPatchDefinition
	extends MindMapDeckDefinition {
	readonly documentPath: string;
}

interface MindMapDeckPatchBase {
	/** Optional snapshot guard for order/default mutations without a deck entry. */
	readonly expectedStoreRevision?: MindMapDeckRevision;
}

export type MindMapDeckPatch =
	| (MindMapDeckPatchBase & {
			readonly type: "add-deck";
			readonly definition: CreateMindMapDeckPatchDefinition;
			readonly makeDefault?: boolean;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "delete-deck";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "copy-deck";
			readonly sourceDeckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly title?: string;
			readonly makeDefault?: boolean;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "rename-deck";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly title: string;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "update-deck";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly definition: MindMapDeckDefinition;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "reorder-decks";
			readonly deckId: string;
			readonly toIndex: number;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "set-default-deck";
			readonly deckId: string | null;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "add-slide";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly definition: MindMapDeckSlideDefinition;
			readonly index?: number;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "delete-slide";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly slideId: string;
			readonly expectedSlideRevision: MindMapDeckRevision;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "copy-slide";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly sourceSlideId: string;
			readonly expectedSlideRevision: MindMapDeckRevision;
			readonly title?: string;
			readonly index?: number;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "rename-slide";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly slideId: string;
			readonly expectedSlideRevision: MindMapDeckRevision;
			readonly title: string;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "update-slide";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly slideId: string;
			readonly expectedSlideRevision: MindMapDeckRevision;
			readonly definition: MindMapDeckSlideDefinition;
	  })
	| (MindMapDeckPatchBase & {
			readonly type: "reorder-slides";
			readonly deckId: string;
			readonly expectedDeckRevision: MindMapDeckRevision;
			readonly slideId: string;
			readonly toIndex: number;
	  });

export type MindMapDeckRevisionConflictEntryKind = "store" | "deck" | "slide";

export interface MindMapDeckRevisionConflict {
	readonly entryKind: MindMapDeckRevisionConflictEntryKind;
	readonly entryId: string;
	readonly expectedRevision: MindMapDeckRevision;
	readonly actualRevision: MindMapDeckRevision | null;
	readonly reason: "revision-mismatch" | "entry-missing";
}

/** A normal, recoverable stale-edit result; no store snapshot is changed. */
export class MindMapDeckRevisionConflictError extends Error {
	public constructor(public readonly conflict: MindMapDeckRevisionConflict) {
		super(createConflictMessage(conflict));
		this.name = "MindMapDeckRevisionConflictError";
	}
}

export interface MindMapDeckPatchResult {
	readonly store: MindMapDeckStore;
	readonly deck: MindMapDeck | null;
	readonly slide: MindMapDeckSlide | null;
	readonly removedDeck: MindMapDeck | null;
	readonly removedSlide: MindMapDeckSlide | null;
	readonly changed: boolean;
}

export type MindMapDeckPatchAttempt =
	| { readonly applied: true; readonly result: MindMapDeckPatchResult }
	| { readonly applied: false; readonly conflict: MindMapDeckRevisionConflict };

/** Applies exactly one immutable presentation-authoring operation. */
export function applyMindMapDeckPatch(
	store: MindMapDeckStore,
	patch: MindMapDeckPatch,
): MindMapDeckStore {
	return applyMindMapDeckPatchDetailed(store, patch).store;
}

export function applyMindMapDeckPatchDetailed(
	store: MindMapDeckStore,
	patch: MindMapDeckPatch,
): MindMapDeckPatchResult {
	const current = cloneMindMapDeckStore(store);
	assertStoreRevision(current, patch.expectedStoreRevision);

	switch (patch.type) {
		case "add-deck":
			return addDeck(current, patch);
		case "delete-deck":
			return deleteDeck(current, patch);
		case "copy-deck":
			return copyDeck(current, patch);
		case "rename-deck":
			return updateDeck(current, {
				...patch,
				type: "update-deck",
				definition: { title: patch.title },
			});
		case "update-deck":
			return updateDeck(current, patch);
		case "reorder-decks":
			return reorderDecks(current, patch);
		case "set-default-deck":
			return setDefaultDeck(current, patch);
		case "add-slide":
			return addSlide(current, patch);
		case "delete-slide":
			return deleteSlide(current, patch);
		case "copy-slide":
			return copySlide(current, patch);
		case "rename-slide": {
			const deck = getRequiredDeck(
				current,
				patch.deckId,
				patch.expectedDeckRevision,
			);
			const slide = getRequiredSlide(
				deck,
				patch.slideId,
				patch.expectedSlideRevision,
			);
			return updateSlide(current, {
				...patch,
				type: "update-slide",
				definition: {
					...createMindMapDeckSlideDefinition(slide),
					title: patch.title,
				},
			});
		}
		case "update-slide":
			return updateSlide(current, patch);
		case "reorder-slides":
			return reorderSlides(current, patch);
	}
}

/** Converts expected stale-edit failures into a result suitable for any UI. */
export function tryApplyMindMapDeckPatch(
	store: MindMapDeckStore,
	patch: MindMapDeckPatch,
): MindMapDeckPatchAttempt {
	try {
		return { applied: true, result: applyMindMapDeckPatchDetailed(store, patch) };
	} catch (error) {
		if (error instanceof MindMapDeckRevisionConflictError) {
			return { applied: false, conflict: error.conflict };
		}
		throw error;
	}
}

/** Detaches a patch captured by a UI before it waits behind a persistence queue. */
export function cloneMindMapDeckPatch(patch: MindMapDeckPatch): MindMapDeckPatch {
	const base =
		patch.expectedStoreRevision === undefined
			? {}
			: { expectedStoreRevision: patch.expectedStoreRevision };
	switch (patch.type) {
		case "add-deck":
			return {
				...base,
				type: "add-deck",
				definition: { ...patch.definition },
				...(patch.makeDefault === undefined
					? {}
					: { makeDefault: patch.makeDefault }),
			};
		case "delete-deck":
			return { ...base, ...patch };
		case "copy-deck":
			return { ...base, ...patch };
		case "rename-deck":
			return { ...base, ...patch };
		case "update-deck":
			return {
				...base,
				...patch,
				definition: { ...patch.definition },
			};
		case "reorder-decks":
			return { ...base, ...patch };
		case "set-default-deck":
			return { ...base, ...patch };
		case "add-slide":
			return {
				...base,
				...patch,
				definition: cloneMindMapDeckSlideDefinition(patch.definition),
			};
		case "delete-slide":
			return { ...base, ...patch };
		case "copy-slide":
			return { ...base, ...patch };
		case "rename-slide":
			return { ...base, ...patch };
		case "update-slide":
			return {
				...base,
				...patch,
				definition: cloneMindMapDeckSlideDefinition(patch.definition),
			};
		case "reorder-slides":
			return { ...base, ...patch };
	}
}

function addDeck(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "add-deck" }>,
): MindMapDeckPatchResult {
	if (patch.makeDefault !== undefined && typeof patch.makeDefault !== "boolean") {
		throw new TypeError("makeDefault must be a boolean.");
	}
	const allocation = allocateMindMapDeckId(store);
	const deck = createMindMapDeck({
		id: allocation.id,
		documentPath: patch.definition.documentPath,
		title: patch.definition.title,
		aspectRatio: patch.definition.aspectRatio,
		chromeTheme: patch.definition.chromeTheme,
		transition: patch.definition.transition,
	});
	const defaultDeckId =
		patch.makeDefault === true ||
		(store.defaultDeckId === null && patch.makeDefault !== false)
			? deck.id
			: store.defaultDeckId;
	return result(
		createChangedStore(store, {
			nextDeckOrdinal: allocation.nextDeckOrdinal,
			defaultDeckId,
			decks: [...store.decks, deck],
		}),
		deck,
		null,
		null,
		null,
		true,
	);
}

function deleteDeck(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "delete-deck" }>,
): MindMapDeckPatchResult {
	const index = requireDeckIndex(store, patch.deckId, patch.expectedDeckRevision);
	const removed = store.decks[index];
	if (removed === undefined) {
		throw new Error("Deck lookup unexpectedly failed.");
	}
	const decks = store.decks.slice();
	decks.splice(index, 1);
	return result(
		createChangedStore(store, {
			defaultDeckId:
				store.defaultDeckId === removed.id ? null : store.defaultDeckId,
			decks,
		}),
		null,
		null,
		removed,
		null,
		true,
	);
}

function copyDeck(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "copy-deck" }>,
): MindMapDeckPatchResult {
	const source = getRequiredDeck(store, patch.sourceDeckId, patch.expectedDeckRevision);
	if (patch.makeDefault !== undefined && typeof patch.makeDefault !== "boolean") {
		throw new TypeError("makeDefault must be a boolean.");
	}
	const deckAllocation = allocateMindMapDeckId(store);
	const copiedSlides: MindMapDeckSlide[] = [];
	let ordinal = 1;
	for (const sourceSlide of source.slides) {
		const copied = createMindMapDeckSlide(
			`slide-${String(ordinal)}`,
			createMindMapDeckSlideDefinition(sourceSlide),
		);
		copiedSlides.push(copied);
		ordinal += 1;
	}
	const deck = createMindMapDeck({
		id: deckAllocation.id,
		documentPath: source.documentPath,
		title: patch.title ?? createCopyTitle(source.title),
		aspectRatio: source.aspectRatio,
		chromeTheme: source.chromeTheme,
		transition: source.transition,
		nextSlideOrdinal: ordinal,
		slides: copiedSlides,
	});
	const defaultDeckId =
		patch.makeDefault === true ||
		(store.defaultDeckId === null && patch.makeDefault !== false)
			? deck.id
			: store.defaultDeckId;
	return result(
		createChangedStore(store, {
			nextDeckOrdinal: deckAllocation.nextDeckOrdinal,
			defaultDeckId,
			decks: [...store.decks, deck],
		}),
		deck,
		null,
		null,
		null,
		true,
	);
}

function updateDeck(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "update-deck" }>,
): MindMapDeckPatchResult {
	const current = getRequiredDeck(store, patch.deckId, patch.expectedDeckRevision);
	const definition = patch.definition;
	if (
		definition.title === undefined &&
		definition.aspectRatio === undefined &&
		definition.chromeTheme === undefined &&
		definition.transition === undefined
	) {
		throw new TypeError("A deck update must change at least one field.");
	}
	const deck = createMindMapDeck({
		id: current.id,
		documentPath: current.documentPath,
		title: definition.title ?? current.title,
		aspectRatio: definition.aspectRatio ?? current.aspectRatio,
		chromeTheme: definition.chromeTheme ?? current.chromeTheme,
		transition: definition.transition ?? current.transition,
		revision: nextMindMapDeckRevision(current.revision),
		nextSlideOrdinal: current.nextSlideOrdinal,
		slides: current.slides,
	});
	return result(
		replaceStoreDeck(store, deck),
		deck,
		null,
		null,
		null,
		true,
	);
}

function reorderDecks(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "reorder-decks" }>,
): MindMapDeckPatchResult {
	const index = requireDeckIndex(store, patch.deckId);
	assertIndex(patch.toIndex, store.decks.length, "Deck reorder index");
	const deck = store.decks[index];
	if (deck === undefined) {
		throw new Error("Deck lookup unexpectedly failed.");
	}
	if (index === patch.toIndex) {
		return result(store, deck, null, null, null, false);
	}
	const decks = moveAtIndex(store.decks, index, patch.toIndex);
	return result(
		createChangedStore(store, { decks }),
		deck,
		null,
		null,
		null,
		true,
	);
}

function setDefaultDeck(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "set-default-deck" }>,
): MindMapDeckPatchResult {
	if (patch.deckId !== null && getMindMapDeck(store, patch.deckId) === null) {
		throwRevisionConflict("deck", patch.deckId, 0, null, "entry-missing");
	}
	if (patch.deckId === store.defaultDeckId) {
		return result(
			store,
			patch.deckId === null ? null : getMindMapDeck(store, patch.deckId),
			null,
			null,
			null,
			false,
		);
	}
	return result(
		createChangedStore(store, { defaultDeckId: patch.deckId }),
		patch.deckId === null ? null : getMindMapDeck(store, patch.deckId),
		null,
		null,
		null,
		true,
	);
}

function addSlide(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "add-slide" }>,
): MindMapDeckPatchResult {
	const current = getRequiredDeck(store, patch.deckId, patch.expectedDeckRevision);
	const index = patch.index ?? current.slides.length;
	assertInsertionIndex(index, current.slides.length, "Slide insertion index");
	const allocation = allocateMindMapDeckSlideId(current);
	const slide = createMindMapDeckSlide(allocation.id, patch.definition);
	const slides = current.slides.slice();
	slides.splice(index, 0, slide);
	const deck = createChangedDeck(current, {
		nextSlideOrdinal: allocation.nextSlideOrdinal,
		slides,
	});
	return result(replaceStoreDeck(store, deck), deck, slide, null, null, true);
}

function deleteSlide(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "delete-slide" }>,
): MindMapDeckPatchResult {
	const current = getRequiredDeck(store, patch.deckId, patch.expectedDeckRevision);
	const index = requireSlideIndex(current, patch.slideId, patch.expectedSlideRevision);
	const removed = current.slides[index];
	if (removed === undefined) {
		throw new Error("Slide lookup unexpectedly failed.");
	}
	const slides = current.slides.slice();
	slides.splice(index, 1);
	const deck = createChangedDeck(current, { slides });
	return result(replaceStoreDeck(store, deck), deck, null, null, removed, true);
}

function copySlide(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "copy-slide" }>,
): MindMapDeckPatchResult {
	const current = getRequiredDeck(store, patch.deckId, patch.expectedDeckRevision);
	const source = getRequiredSlide(
		current,
		patch.sourceSlideId,
		patch.expectedSlideRevision,
	);
	const index = patch.index ?? current.slides.length;
	assertInsertionIndex(index, current.slides.length, "Slide insertion index");
	const allocation = allocateMindMapDeckSlideId(current);
	const definition = createMindMapDeckSlideDefinition(source);
	const slide = createMindMapDeckSlide(allocation.id, {
		...definition,
		title: patch.title ?? createCopyTitle(source.title),
	});
	const slides = current.slides.slice();
	slides.splice(index, 0, slide);
	const deck = createChangedDeck(current, {
		nextSlideOrdinal: allocation.nextSlideOrdinal,
		slides,
	});
	return result(replaceStoreDeck(store, deck), deck, slide, null, null, true);
}

function updateSlide(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "update-slide" }>,
): MindMapDeckPatchResult {
	const current = getRequiredDeck(store, patch.deckId, patch.expectedDeckRevision);
	const index = requireSlideIndex(
		current,
		patch.slideId,
		patch.expectedSlideRevision,
	);
	const previous = current.slides[index];
	if (previous === undefined) {
		throw new Error("Slide lookup unexpectedly failed.");
	}
	const slide = createMindMapDeckSlide(
		previous.id,
		patch.definition,
		nextMindMapDeckRevision(previous.revision),
	);
	const slides = current.slides.slice();
	slides[index] = slide;
	const deck = createChangedDeck(current, { slides });
	return result(replaceStoreDeck(store, deck), deck, slide, null, null, true);
}

function reorderSlides(
	store: MindMapDeckStore,
	patch: Extract<MindMapDeckPatch, { readonly type: "reorder-slides" }>,
): MindMapDeckPatchResult {
	const current = getRequiredDeck(store, patch.deckId, patch.expectedDeckRevision);
	const index = requireSlideIndex(current, patch.slideId);
	assertIndex(patch.toIndex, current.slides.length, "Slide reorder index");
	const slide = current.slides[index];
	if (slide === undefined) {
		throw new Error("Slide lookup unexpectedly failed.");
	}
	if (index === patch.toIndex) {
		return result(store, current, slide, null, null, false);
	}
	const deck = createChangedDeck(current, {
		slides: moveAtIndex(current.slides, index, patch.toIndex),
	});
	return result(replaceStoreDeck(store, deck), deck, slide, null, null, true);
}

function createChangedDeck(
	deck: MindMapDeck,
	changes: {
		readonly nextSlideOrdinal?: number;
		readonly slides?: readonly MindMapDeckSlide[];
	},
): MindMapDeck {
	return createMindMapDeck({
		id: deck.id,
		documentPath: deck.documentPath,
		title: deck.title,
		aspectRatio: deck.aspectRatio,
		chromeTheme: deck.chromeTheme,
		transition: deck.transition,
		revision: nextMindMapDeckRevision(deck.revision),
		nextSlideOrdinal: changes.nextSlideOrdinal ?? deck.nextSlideOrdinal,
		slides: changes.slides ?? deck.slides,
	});
}

function createCopyTitle(sourceTitle: string): string {
	const prefix = "Copy of ";
	return `${prefix}${sourceTitle.slice(
		0,
		MAX_MIND_MAP_DECK_TITLE_LENGTH - prefix.length,
	)}`;
}

function replaceStoreDeck(
	store: MindMapDeckStore,
	replacement: MindMapDeck,
): MindMapDeckStore {
	const index = store.decks.findIndex((deck) => deck.id === replacement.id);
	if (index < 0) {
		throw new Error("Cannot replace a missing deck.");
	}
	const decks = store.decks.slice();
	decks[index] = replacement;
	return createChangedStore(store, { decks });
}

function createChangedStore(
	store: MindMapDeckStore,
	changes: {
		readonly nextDeckOrdinal?: number;
		readonly defaultDeckId?: string | null;
		readonly decks?: readonly MindMapDeck[];
	},
): MindMapDeckStore {
	return createMindMapDeckStore({
		revision: nextMindMapDeckRevision(store.revision),
		nextDeckOrdinal: changes.nextDeckOrdinal ?? store.nextDeckOrdinal,
		defaultDeckId:
			changes.defaultDeckId === undefined
				? store.defaultDeckId
				: changes.defaultDeckId,
		decks: changes.decks ?? store.decks,
	});
}

function getRequiredDeck(
	store: MindMapDeckStore,
	deckId: string,
	expectedRevision?: MindMapDeckRevision,
): MindMapDeck {
	const deck = getMindMapDeck(store, deckId);
	if (deck === null) {
		throwRevisionConflict("deck", deckId, expectedRevision ?? 0, null, "entry-missing");
	}
	if (expectedRevision !== undefined && deck.revision !== expectedRevision) {
		throwRevisionConflict(
			"deck",
			deckId,
			expectedRevision,
			deck.revision,
			"revision-mismatch",
		);
	}
	return deck;
}

function getRequiredSlide(
	deck: MindMapDeck,
	slideId: string,
	expectedRevision?: MindMapDeckRevision,
): MindMapDeckSlide {
	const slide = getMindMapDeckSlide(deck, slideId);
	if (slide === null) {
		throwRevisionConflict("slide", slideId, expectedRevision ?? 0, null, "entry-missing");
	}
	if (expectedRevision !== undefined && slide.revision !== expectedRevision) {
		throwRevisionConflict(
			"slide",
			slideId,
			expectedRevision,
			slide.revision,
			"revision-mismatch",
		);
	}
	return slide;
}

function requireDeckIndex(
	store: MindMapDeckStore,
	deckId: string,
	expectedRevision?: MindMapDeckRevision,
): number {
	getRequiredDeck(store, deckId, expectedRevision);
	const index = store.decks.findIndex((deck) => deck.id === deckId);
	if (index < 0) {
		throw new Error("Deck lookup unexpectedly failed.");
	}
	return index;
}

function requireSlideIndex(
	deck: MindMapDeck,
	slideId: string,
	expectedRevision?: MindMapDeckRevision,
): number {
	getRequiredSlide(deck, slideId, expectedRevision);
	const index = deck.slides.findIndex((slide) => slide.id === slideId);
	if (index < 0) {
		throw new Error("Slide lookup unexpectedly failed.");
	}
	return index;
}

function assertStoreRevision(
	store: MindMapDeckStore,
	expectedRevision: MindMapDeckRevision | undefined,
): void {
	if (expectedRevision === undefined) {
		return;
	}
	if (store.revision !== expectedRevision) {
		throwRevisionConflict(
			"store",
			"deck-store",
			expectedRevision,
			store.revision,
			"revision-mismatch",
		);
	}
}

function assertIndex(index: number, length: number, name: string): void {
	if (!Number.isSafeInteger(index) || index < 0 || index >= length) {
		throw new RangeError(`${name} is outside the collection.`);
	}
}

function assertInsertionIndex(index: number, length: number, name: string): void {
	if (!Number.isSafeInteger(index) || index < 0 || index > length) {
		throw new RangeError(`${name} is outside the collection.`);
	}
}

function moveAtIndex<T>(
	values: readonly T[],
	from: number,
	to: number,
): readonly T[] {
	const next = values.slice();
	const [item] = next.splice(from, 1);
	if (item === undefined) {
		throw new Error("Cannot move a missing collection item.");
	}
	next.splice(to, 0, item);
	return next;
}

function result(
	store: MindMapDeckStore,
	deck: MindMapDeck | null,
	slide: MindMapDeckSlide | null,
	removedDeck: MindMapDeck | null,
	removedSlide: MindMapDeckSlide | null,
	changed: boolean,
): MindMapDeckPatchResult {
	return {
		store: cloneMindMapDeckStore(store),
		deck: deck === null ? null : cloneMindMapDeck(deck),
		slide: slide === null ? null : cloneMindMapDeckSlide(slide),
		removedDeck: removedDeck === null ? null : cloneMindMapDeck(removedDeck),
		removedSlide:
			removedSlide === null ? null : cloneMindMapDeckSlide(removedSlide),
		changed,
	};
}

function throwRevisionConflict(
	entryKind: MindMapDeckRevisionConflictEntryKind,
	entryId: string,
	expectedRevision: MindMapDeckRevision,
	actualRevision: MindMapDeckRevision | null,
	reason: MindMapDeckRevisionConflict["reason"],
): never {
	throw new MindMapDeckRevisionConflictError({
		entryKind,
		entryId,
		expectedRevision,
		actualRevision,
		reason,
	});
}

function createConflictMessage(conflict: MindMapDeckRevisionConflict): string {
	return conflict.reason === "entry-missing"
		? `Deck ${conflict.entryKind} "${conflict.entryId}" no longer exists.`
		: `Deck ${conflict.entryKind} "${conflict.entryId}" changed before this edit.`;
}
