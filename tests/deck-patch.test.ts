import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createMindMapNodeLocator } from "../src/topic/node-identity";
import {
	createMindMapDeckNodeTarget,
	createMindMapDeckStore,
	getMindMapDeck,
	MAX_MIND_MAP_DECK_TITLE_LENGTH,
} from "../src/slideshow/deck";
import {
	applyMindMapDeckPatchDetailed,
	MindMapDeckRevisionConflictError,
	type MindMapDeckPatchAttempt,
	tryApplyMindMapDeckPatch,
} from "../src/slideshow/deck-patch";

function fixture() {
	return parseMarkdown("# Alpha\n## Beta\n# Gamma", "Deck.md", "Deck");
}

function target() {
	const document = fixture();
	const node = document.root.children[0];
	if (node === undefined) {
		throw new Error("Expected target node.");
	}
	const locator = createMindMapNodeLocator(document, node.id);
	if (locator === null) {
		throw new Error("Expected target locator.");
	}
	return createMindMapDeckNodeTarget(locator);
}

describe("saved deck patch API", () => {
	it("adds, edits, copies, reorders, and removes decks/slides without mutation", () => {
		const empty = createMindMapDeckStore();
		const addedDeck = applyMindMapDeckPatchDetailed(empty, {
			type: "add-deck",
			definition: {
				documentPath: "Deck.md",
				title: "Launch",
				aspectRatio: "16:10",
				chromeTheme: "minimal",
				transition: "fade",
			},
		});
		expect(empty.decks).toHaveLength(0);
		expect(addedDeck.store.defaultDeckId).toBe("deck-1");
		expect(addedDeck.deck).toMatchObject({ id: "deck-1", revision: 1 });
		const deck = addedDeck.deck;
		if (deck === null) {
			throw new Error("Expected added deck.");
		}

		const addedSlide = applyMindMapDeckPatchDetailed(addedDeck.store, {
			type: "add-slide",
			deckId: deck.id,
			expectedDeckRevision: deck.revision,
			definition: {
				kind: "branch",
				target: target(),
				title: "A branch",
				durationMs: 8_000,
				visibleDepth: 2,
				ancestorContextDepth: 1,
				progressiveReveal: {
					mode: "by-layer",
					initialVisibleDepth: 0,
					depthIncrement: 1,
				},
				camera: { padding: 80, alignment: "left" },
			},
		});
		const slide = addedSlide.slide;
		const deckAfterAdd = addedSlide.deck;
		if (slide === null || deckAfterAdd === null) {
			throw new Error("Expected added slide and deck.");
		}
		expect(slide.id).toBe("slide-1");
		expect(deckAfterAdd.revision).toBe(2);

		const renamed = applyMindMapDeckPatchDetailed(addedSlide.store, {
			type: "rename-slide",
			deckId: deckAfterAdd.id,
			expectedDeckRevision: deckAfterAdd.revision,
			slideId: slide.id,
			expectedSlideRevision: slide.revision,
			title: "Branch one",
		});
		const renamedDeck = renamed.deck;
		const renamedSlide = renamed.slide;
		if (renamedDeck === null || renamedSlide === null) {
			throw new Error("Expected renamed slide.");
		}
		expect(renamedSlide).toMatchObject({ title: "Branch one", revision: 2 });
		expect(renamedDeck.revision).toBe(3);

		const copiedSlide = applyMindMapDeckPatchDetailed(renamed.store, {
			type: "copy-slide",
			deckId: renamedDeck.id,
			expectedDeckRevision: renamedDeck.revision,
			sourceSlideId: renamedSlide.id,
			expectedSlideRevision: renamedSlide.revision,
			title: "Branch one copy",
			index: 0,
		});
		const deckWithCopy = copiedSlide.deck;
		if (deckWithCopy === null) {
			throw new Error("Expected copied deck.");
		}
		expect(deckWithCopy.slides.map((item) => item.id)).toEqual([
			"slide-2",
			"slide-1",
		]);

		const reordered = applyMindMapDeckPatchDetailed(copiedSlide.store, {
			type: "reorder-slides",
			deckId: deckWithCopy.id,
			expectedDeckRevision: deckWithCopy.revision,
			slideId: "slide-1",
			toIndex: 0,
		});
		const reorderedDeck = reordered.deck;
		if (reorderedDeck === null) {
			throw new Error("Expected reordered deck.");
		}
		expect(reorderedDeck.slides.map((item) => item.id)).toEqual([
			"slide-1",
			"slide-2",
		]);

		const copiedDeck = applyMindMapDeckPatchDetailed(reordered.store, {
			type: "copy-deck",
			sourceDeckId: reorderedDeck.id,
			expectedDeckRevision: reorderedDeck.revision,
			title: "Launch copy",
		});
		expect(copiedDeck.store.decks.map((item) => item.id)).toEqual([
			"deck-1",
			"deck-2",
		]);
		expect(copiedDeck.deck?.slides.map((item) => item.id)).toEqual([
			"slide-1",
			"slide-2",
		]);

		const removed = applyMindMapDeckPatchDetailed(copiedDeck.store, {
			type: "delete-deck",
			deckId: "deck-2",
			expectedDeckRevision: copiedDeck.deck?.revision ?? 0,
		});
		expect(removed.removedDeck?.id).toBe("deck-2");
		expect(getMindMapDeck(removed.store, "deck-2")).toBeNull();
	});

	it("uses entry revisions to reject stale mutations without changing the current store", () => {
		const added = applyMindMapDeckPatchDetailed(createMindMapDeckStore(), {
			type: "add-deck",
			definition: { documentPath: "Deck.md", title: "Current" },
		});
		const deck = added.deck;
		if (deck === null) {
			throw new Error("Expected deck.");
		}
		const stale = {
			type: "rename-deck" as const,
			deckId: deck.id,
			expectedDeckRevision: deck.revision + 1,
			title: "Stale",
		};
		expect(() => applyMindMapDeckPatchDetailed(added.store, stale)).toThrow(
			MindMapDeckRevisionConflictError,
		);
		const attempt: MindMapDeckPatchAttempt = tryApplyMindMapDeckPatch(
			added.store,
			stale,
		);
		expect(attempt.applied).toBe(false);
		if (attempt.applied) {
			throw new Error("Expected stale patch to return a conflict.");
		}
		expect(attempt.conflict).toMatchObject({
			entryKind: "deck",
			reason: "revision-mismatch",
		});
		expect(added.store.decks[0]?.title).toBe("Current");
	});

	it("makes default and order changes store-guardable without changing deck content", () => {
		const first = applyMindMapDeckPatchDetailed(createMindMapDeckStore(), {
			type: "add-deck",
			definition: { documentPath: "Deck.md", title: "First" },
		});
		const second = applyMindMapDeckPatchDetailed(first.store, {
			type: "add-deck",
			definition: { documentPath: "Deck.md", title: "Second" },
		});
		const reordered = applyMindMapDeckPatchDetailed(second.store, {
			type: "reorder-decks",
			expectedStoreRevision: second.store.revision,
			deckId: "deck-2",
			toIndex: 0,
		});
		expect(reordered.store.decks.map((deck) => deck.id)).toEqual([
			"deck-2",
			"deck-1",
		]);
		expect(reordered.store.decks[0]?.revision).toBe(1);
		const defaulted = applyMindMapDeckPatchDetailed(reordered.store, {
			type: "set-default-deck",
			expectedStoreRevision: reordered.store.revision,
			deckId: "deck-2",
		});
		expect(defaulted.store.defaultDeckId).toBe("deck-2");
	});

	it("bounds automatic copy titles when an authored title is already at its limit", () => {
		const sourceTitle = "x".repeat(MAX_MIND_MAP_DECK_TITLE_LENGTH);
		const addedDeck = applyMindMapDeckPatchDetailed(createMindMapDeckStore(), {
			type: "add-deck",
			definition: { documentPath: "Deck.md", title: sourceTitle },
		});
		const sourceDeck = addedDeck.deck;
		if (sourceDeck === null) {
			throw new Error("Expected source deck.");
		}
		const addedSlide = applyMindMapDeckPatchDetailed(addedDeck.store, {
			type: "add-slide",
			deckId: sourceDeck.id,
			expectedDeckRevision: sourceDeck.revision,
			definition: { kind: "branch", target: target(), title: sourceTitle },
		});
		const deckWithSlide = addedSlide.deck;
		const sourceSlide = addedSlide.slide;
		if (deckWithSlide === null || sourceSlide === null) {
			throw new Error("Expected source slide.");
		}
		const copiedSlide = applyMindMapDeckPatchDetailed(addedSlide.store, {
			type: "copy-slide",
			deckId: deckWithSlide.id,
			expectedDeckRevision: deckWithSlide.revision,
			sourceSlideId: sourceSlide.id,
			expectedSlideRevision: sourceSlide.revision,
		});
		expect(copiedSlide.slide?.title).toHaveLength(
			MAX_MIND_MAP_DECK_TITLE_LENGTH,
		);

		const deckAfterSlideCopy = copiedSlide.deck;
		if (deckAfterSlideCopy === null) {
			throw new Error("Expected copied slide deck.");
		}
		const copiedDeck = applyMindMapDeckPatchDetailed(copiedSlide.store, {
			type: "copy-deck",
			sourceDeckId: deckAfterSlideCopy.id,
			expectedDeckRevision: deckAfterSlideCopy.revision,
		});
		expect(copiedDeck.deck?.title).toHaveLength(
			MAX_MIND_MAP_DECK_TITLE_LENGTH,
		);
	});
});
