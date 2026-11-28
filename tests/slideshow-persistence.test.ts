import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createMindMapNodeLocator } from "../src/topic/node-identity";
import {
	createMindMapDeck,
	createMindMapDeckNodeTarget,
	createMindMapDeckSlide,
	createMindMapDeckStore,
} from "../src/slideshow/deck";
import {
	MindMapSlideshowDeckPersistenceConflictError,
	createMindMapDeckTargetsFromNodeIds,
	createMindMapSlideshowDeckPersistenceRequest,
	hydrateMindMapDeckDocument,
	migrateMindMapDeckStorePath,
	planMindMapSlideshowDeckPersistence,
	planMindMapSlideshowDeckReconciliationPersistence,
	removeMindMapDecksForDocument,
	tryPlanMindMapSlideshowDeckPersistence,
} from "../src/application/persistence/slideshow-persistence";

describe("saved deck persistence planning", () => {
	it("plans an explicit patch against the exact queued store revision without mutating it", () => {
		const current = createMindMapDeckStore();
		const request = createMindMapSlideshowDeckPersistenceRequest(current, {
			type: "add-deck",
			definition: { documentPath: "Deck.md", title: "Queued" },
		});
		const plan = planMindMapSlideshowDeckPersistence(current, request);
		expect(current.decks).toHaveLength(0);
		expect(plan.previous).toEqual(current);
		expect(plan.next.decks[0]).toMatchObject({
			id: "deck-1",
			title: "Queued",
		});
		expect(plan.patchResult.changed).toBe(true);
	});

	it("returns recoverable store and entry conflicts instead of permitting stale writes", () => {
		const current = createMindMapDeckStore();
		const request = createMindMapSlideshowDeckPersistenceRequest(current, {
			type: "add-deck",
			definition: { documentPath: "Deck.md", title: "First" },
		});
		const advanced = planMindMapSlideshowDeckPersistence(current, request).next;
		expect(() => planMindMapSlideshowDeckPersistence(advanced, request)).toThrow(
			MindMapSlideshowDeckPersistenceConflictError,
		);
		const staleStoreAttempt = tryPlanMindMapSlideshowDeckPersistence(
			advanced,
			request,
		);
		expect(staleStoreAttempt.applied).toBe(false);
		if (staleStoreAttempt.applied) {
			throw new Error("Expected a stale store conflict.");
		}
		expect(staleStoreAttempt.conflict.reason).toBe(
			"store-revision-mismatch",
		);

		const deck = advanced.decks[0];
		if (deck === undefined) {
			throw new Error("Expected deck.");
		}
		const staleEntry = {
			expectedStoreRevision: advanced.revision,
			patch: {
				type: "rename-deck" as const,
				deckId: deck.id,
				expectedDeckRevision: deck.revision + 1,
				title: "Stale",
			},
		};
		const staleEntryAttempt = tryPlanMindMapSlideshowDeckPersistence(
			advanced,
			staleEntry,
		);
		expect(staleEntryAttempt.applied).toBe(false);
		if (
			staleEntryAttempt.applied ||
			!("entryKind" in staleEntryAttempt.conflict)
		) {
			throw new Error("Expected a stale deck-entry conflict.");
		}
		expect(staleEntryAttempt.conflict.entryKind).toBe("deck");
		expect(staleEntryAttempt.conflict.reason).toBe("revision-mismatch");
	});

	it("plans locator maintenance from a read-only parsed document", () => {
		const first = parseMarkdown("# Alpha", "Deck.md", "Deck");
		const alpha = first.root.children[0];
		if (alpha === undefined) {
			throw new Error("Expected Alpha.");
		}
		const locator = createMindMapNodeLocator(first, alpha.id);
		if (locator === null) {
			throw new Error("Expected locator.");
		}
		const deck = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deck.md",
			title: "Saved",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "topic",
					target: createMindMapDeckNodeTarget(locator),
				}),
			],
		});
		const current = createMindMapDeckStore({
			defaultDeckId: deck.id,
			nextDeckOrdinal: 2,
			decks: [deck],
		});
		const shifted = parseMarkdown("# Intro\n# Alpha", "Deck.md", "Deck");
		const plan = planMindMapSlideshowDeckReconciliationPersistence(
			current,
			shifted,
			current.revision,
		);
		expect(current.decks[0]?.slides[0]?.revision).toBe(1);
		expect(plan.next.decks[0]?.slides[0]?.revision).toBe(2);
		expect(plan.reconciliation.changedDeckIds).toEqual(["deck-1"]);
	});

	it("rejects stale reconciliation planning before it can publish an old locator refresh", () => {
		const current = createMindMapDeckStore();
		const document = parseMarkdown("# Alpha", "Deck.md", "Deck");

		expect(() =>
			planMindMapSlideshowDeckReconciliationPersistence(
				current,
				document,
				current.revision + 1,
			),
		).toThrow(MindMapSlideshowDeckPersistenceConflictError);
		expect(current).toEqual(createMindMapDeckStore());
	});

	it("hydrates only the active document decks as a detached read-only reconciliation projection", () => {
		const first = parseMarkdown("# Alpha\n## Beta", "Deck.md", "Deck");
		const alpha = first.root.children[0];
		const beta = alpha?.children[0];
		if (alpha === undefined || beta === undefined) {
			throw new Error("Expected fixture nodes.");
		}
		const matching = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deck.md",
			title: "Matching",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "branch",
					target: target(first, beta.id),
				}),
			],
		});
		const other = createMindMapDeck({
			id: "deck-2",
			documentPath: "Other.md",
			title: "Other",
		});
		const store = createMindMapDeckStore({
			defaultDeckId: matching.id,
			nextDeckOrdinal: 3,
			decks: [matching, other],
		});
		const persistedBeforeHydration = structuredClone(store);

		const shifted = parseMarkdown(
			"Introduction\n# Alpha\n## Beta",
			"Deck.md",
			"Deck",
		);
		const hydrated = hydrateMindMapDeckDocument(store, shifted);
		const slide = hydrated.decks[0]?.slides[0];
		if (slide === undefined || slide.kind !== "branch") {
			throw new Error("Expected hydrated branch slide.");
		}

		expect(hydrated.path).toBe("Deck.md");
		expect(hydrated.decks.map(({ id }) => id)).toEqual(["deck-1"]);
		expect(hydrated.reconciliation.changedDeckIds).toEqual(["deck-1"]);
		expect(slide.target.locator.sourceAnchor.line).toBe(2);
		expect(store.decks[0]?.slides[0]?.revision).toBe(1);
		expect(store).toEqual(persistedBeforeHydration);
		expect(hydrated.store.revision).toBe(store.revision + 1);
		expect(hydrated.store.decks[1]).toEqual(other);
		expect(hydrated.store).not.toBe(hydrated.reconciliation.store);
		expect(hydrated.decks[0]).not.toBe(hydrated.store.decks[0]);
	});

	it("keeps unresolved targets as recoverable orphans and reattaches them when the source returns", () => {
		const first = parseMarkdown("# Alpha\n## Beta", "Deck.md", "Deck");
		const alpha = first.root.children[0];
		const beta = alpha?.children[0];
		if (alpha === undefined || beta === undefined) {
			throw new Error("Expected fixture nodes.");
		}
		const deck = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deck.md",
			title: "Selection",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "selection",
					targets: [target(first, alpha.id), target(first, beta.id)],
				}),
			],
		});
		const store = createMindMapDeckStore({
			defaultDeckId: deck.id,
			nextDeckOrdinal: 2,
			decks: [deck],
		});

		const withoutBeta = hydrateMindMapDeckDocument(
			store,
			parseMarkdown("# Alpha", "Deck.md", "Deck"),
		);
		const orphaned = withoutBeta.decks[0]?.slides[0];
		if (orphaned === undefined || orphaned.kind !== "selection") {
			throw new Error("Expected selection slide.");
		}
		expect(orphaned.status).toBe("attached");
		expect(orphaned.targets.map(({ status }) => status)).toEqual([
			"attached",
			"orphaned",
		]);
		expect(withoutBeta.reconciliation.orphanedTargetCount).toBe(1);
		expect(withoutBeta.reconciliation.orphanedSlideCount).toBe(0);

		const restored = hydrateMindMapDeckDocument(
			withoutBeta.store,
			parseMarkdown("# Intro\n# Alpha\n## Beta", "Deck.md", "Deck"),
		);
		const reattached = restored.decks[0]?.slides[0];
		if (reattached === undefined || reattached.kind !== "selection") {
			throw new Error("Expected reattached selection slide.");
		}
		expect(reattached.targets.map(({ status }) => status)).toEqual([
			"attached",
			"attached",
		]);
		expect(restored.reconciliation.orphanedTargetCount).toBe(0);
	});

	it("captures only known unique node IDs as metadata-free deck targets", () => {
		const document = parseMarkdown("# Alpha", "Deck.md", "Deck");
		const alpha = document.root.children[0];
		if (alpha === undefined) {
			throw new Error("Expected fixture node.");
		}

		const targets = createMindMapDeckTargetsFromNodeIds(document, [alpha.id]);
		expect(targets[0]?.locator.documentPath).toBe("Deck.md");
		expect(() =>
			createMindMapDeckTargetsFromNodeIds(document, [alpha.id, alpha.id]),
		).toThrow(/Duplicate authored-deck node id/);
		expect(() =>
			createMindMapDeckTargetsFromNodeIds(document, ["missing-node"]),
		).toThrow(/Cannot create an authored-deck target/);
	});

	it("migrates deck and locator paths without touching other documents or the input", () => {
		const source = parseMarkdown("# Alpha\n## Beta", "Deck.md", "Deck");
		const alpha = source.root.children[0];
		const beta = alpha?.children[0];
		if (alpha === undefined || beta === undefined) {
			throw new Error("Expected fixture nodes.");
		}
		const renamed = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deck.md",
			title: "Renamed",
			nextSlideOrdinal: 3,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "topic",
					target: target(source, alpha.id),
				}),
				createMindMapDeckSlide("slide-2", {
					kind: "selection",
					targets: [target(source, alpha.id), target(source, beta.id)],
				}),
			],
		});
		const other = createMindMapDeck({
			id: "deck-2",
			documentPath: "Other.md",
			title: "Other",
		});
		const store = createMindMapDeckStore({
			defaultDeckId: renamed.id,
			nextDeckOrdinal: 3,
			decks: [renamed, other],
		});

		const result = migrateMindMapDeckStorePath(
			store,
			"Deck.md",
			"Archive/Deck.md",
		);
		const migratedDeck = result.store.decks[0];
		if (migratedDeck === undefined) {
			throw new Error("Expected migrated deck.");
		}

		expect(result.changedDeckIds).toEqual(["deck-1"]);
		expect(result.store.revision).toBe(store.revision + 1);
		expect(result.store.defaultDeckId).toBe("deck-1");
		expect(migratedDeck.documentPath).toBe("Archive/Deck.md");
		expect(migratedDeck.revision).toBe(renamed.revision + 1);
		expect(migratedDeck.slides.map(({ revision }) => revision)).toEqual([2, 2]);
		expect(allTargetPaths(migratedDeck)).toEqual([
			"Archive/Deck.md",
			"Archive/Deck.md",
			"Archive/Deck.md",
		]);
		expect(result.store.decks[1]).toEqual(other);
		expect(store.decks[0]?.documentPath).toBe("Deck.md");

		const noOp = migrateMindMapDeckStorePath(
			store,
			"Deck.md",
			"Deck.md",
		);
		expect(noOp.changedDeckIds).toEqual([]);
		expect(noOp.store).toEqual(store);
		expect(noOp.store).not.toBe(store);
	});

	it("removes only deleted-document decks and clears a deleted default safely", () => {
		const first = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deleted.md",
			title: "Deleted",
		});
		const second = createMindMapDeck({
			id: "deck-2",
			documentPath: "Keep.md",
			title: "Keep",
		});
		const store = createMindMapDeckStore({
			defaultDeckId: first.id,
			nextDeckOrdinal: 3,
			decks: [first, second],
		});

		const removed = removeMindMapDecksForDocument(store, "Deleted.md");
		expect(removed.decks.map(({ id }) => id)).toEqual(["deck-2"]);
		expect(removed.defaultDeckId).toBeNull();
		expect(removed.revision).toBe(store.revision + 1);
		expect(removed.nextDeckOrdinal).toBe(store.nextDeckOrdinal);
		expect(store.decks).toHaveLength(2);

		const noOp = removeMindMapDecksForDocument(store, "Missing.md");
		expect(noOp).toEqual(store);
		expect(noOp).not.toBe(store);
	});
});

function target(document: ReturnType<typeof parseMarkdown>, nodeId: string) {
	const locator = createMindMapNodeLocator(document, nodeId);
	if (locator === null) {
		throw new Error("Expected locator.");
	}
	return createMindMapDeckNodeTarget(locator);
}

function allTargetPaths(deck: ReturnType<typeof createMindMapDeck>): string[] {
	return deck.slides.flatMap((slide) => {
		switch (slide.kind) {
			case "overview":
				return [];
			case "topic":
			case "branch":
				return [slide.target.locator.documentPath];
			case "selection":
				return slide.targets.map(({ locator }) => locator.documentPath);
		}
	});
}
