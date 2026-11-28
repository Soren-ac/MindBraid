import { describe, expect, it } from "vitest";

import { createMindMapDeckStore } from "../src/slideshow/deck";
import { MindMapDeckHistory } from "../src/slideshow/deck-history";
import { applyMindMapDeckPatch } from "../src/slideshow/deck-patch";

function addDeck(store: ReturnType<typeof createMindMapDeckStore>, title: string) {
	return applyMindMapDeckPatch(store, {
		type: "add-deck",
		definition: { documentPath: "Deck.md", title },
	});
}

describe("saved deck history", () => {
	it("keeps a bounded deck-only undo/redo stack with detached snapshots", () => {
		const initial = createMindMapDeckStore();
		const first = addDeck(initial, "First");
		const second = addDeck(first, "Second");
		const history = new MindMapDeckHistory(1);
		history.record(initial, first, { type: "add-deck" });
		history.record(first, second, { type: "add-deck" });

		expect(history.getState().undo).toHaveLength(1);
		expect(history.getAvailability()).toEqual({
			hasUndoEntry: true,
			hasRedoEntry: false,
			undoAction: { type: "add-deck" },
			redoAction: null,
		});
		const undone = history.undo(second);
		expect(undone).toMatchObject({ kind: "restored", direction: "undo" });
		if (undone.kind !== "restored") {
			throw new Error("Expected restore.");
		}
		expect(undone.store.decks.map((deck) => deck.title)).toEqual(["First"]);
		(undone.store as unknown as { decks: Array<{ title: string }> }).decks[0]!.title =
			"Mutated";
		expect(history.peek("redo")?.after.decks[1]?.title).toBe("Second");

		const redone = history.redo(first);
		expect(redone).toMatchObject({ kind: "restored", direction: "redo" });
	});

	it("does not consume a history entry when an unrelated current deck store is newer", () => {
		const initial = createMindMapDeckStore();
		const next = addDeck(initial, "One");
		const unrelated = addDeck(next, "Two");
		const history = new MindMapDeckHistory();
		history.record(initial, next, { type: "add-deck" });

		expect(history.undo(unrelated)).toEqual({
			kind: "stale",
			direction: "undo",
			expectedRevision: next.revision,
			actualRevision: unrelated.revision,
		});
		expect(history.getAvailability().hasUndoEntry).toBe(true);
		expect(history.undo(next).kind).toBe("restored");
	});

	it("skips no-op records and validates the bounded limit", () => {
		const store = createMindMapDeckStore();
		const history = new MindMapDeckHistory();
		history.record(store, store, { type: "reconcile" });
		expect(history.getAvailability().hasUndoEntry).toBe(false);
		expect(() => new MindMapDeckHistory(0)).toThrow(RangeError);
	});
});
