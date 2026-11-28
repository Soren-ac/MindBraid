import {
	cloneMindMapDeckStore,
	type MindMapDeckStore,
} from "./deck";
import type { MindMapDeckPatch } from "./deck-patch";

/** Saved-deck authoring history is deliberately separate from Markdown history. */
export const DEFAULT_MIND_MAP_DECK_HISTORY_LIMIT = 50;

export type MindMapDeckHistoryDirection = "undo" | "redo";

/** Locale-independent operation metadata; adapters may translate it on display. */
export interface MindMapDeckHistoryAction {
	readonly type: MindMapDeckPatch["type"] | "reconcile";
}

export interface MindMapDeckHistoryEntry {
	readonly before: MindMapDeckStore;
	readonly after: MindMapDeckStore;
	readonly action: MindMapDeckHistoryAction;
}

export interface MindMapDeckHistoryState {
	readonly undo: readonly MindMapDeckHistoryEntry[];
	readonly redo: readonly MindMapDeckHistoryEntry[];
}

export interface MindMapDeckHistoryAvailability {
	readonly hasUndoEntry: boolean;
	readonly hasRedoEntry: boolean;
	readonly undoAction: MindMapDeckHistoryAction | null;
	readonly redoAction: MindMapDeckHistoryAction | null;
}

export type MindMapDeckHistoryRestoreResult =
	| {
			readonly kind: "restored";
			readonly direction: MindMapDeckHistoryDirection;
			readonly store: MindMapDeckStore;
			readonly action: MindMapDeckHistoryAction;
	  }
	| {
			readonly kind: "empty";
			readonly direction: MindMapDeckHistoryDirection;
	  }
	| {
			readonly kind: "stale";
			readonly direction: MindMapDeckHistoryDirection;
			readonly expectedRevision: number;
			readonly actualRevision: number;
	  };

/**
 * Bounded in-memory history for authored saved decks. It stores no Markdown,
 * never reads or writes plugin data, and refuses to replay across an unrelated
 * current store snapshot.
 */
export class MindMapDeckHistory {
	private undoEntries: MindMapDeckHistoryEntry[] = [];
	private redoEntries: MindMapDeckHistoryEntry[] = [];

	public constructor(private readonly limit = DEFAULT_MIND_MAP_DECK_HISTORY_LIMIT) {
		if (!Number.isSafeInteger(limit) || limit < 1) {
			throw new RangeError("Deck history limit must be a positive safe integer.");
		}
	}

	public record(
		before: MindMapDeckStore,
		after: MindMapDeckStore,
		action: MindMapDeckHistoryAction,
	): void {
		if (storesEqual(before, after)) {
			return;
		}
		const entry = cloneEntry({ before, after, action });
		this.undoEntries.push(entry);
		if (this.undoEntries.length > this.limit) {
			this.undoEntries.splice(0, this.undoEntries.length - this.limit);
		}
		this.redoEntries = [];
	}

	public recordPatch(
		before: MindMapDeckStore,
		after: MindMapDeckStore,
		patch: MindMapDeckPatch,
	): void {
		this.record(before, after, { type: patch.type });
	}

	public peek(
		direction: MindMapDeckHistoryDirection,
	): MindMapDeckHistoryEntry | null {
		const entries = direction === "undo" ? this.undoEntries : this.redoEntries;
		const entry = entries.at(-1);
		return entry === undefined ? null : cloneEntry(entry);
	}

	public restore(
		direction: MindMapDeckHistoryDirection,
		current: MindMapDeckStore,
	): MindMapDeckHistoryRestoreResult {
		const source = direction === "undo" ? this.undoEntries : this.redoEntries;
		const destination = direction === "undo" ? this.redoEntries : this.undoEntries;
		const entry = source.at(-1);
		if (entry === undefined) {
			return { kind: "empty", direction };
		}
		const expected = direction === "undo" ? entry.after : entry.before;
		if (!storesEqual(current, expected)) {
			return {
				kind: "stale",
				direction,
				expectedRevision: expected.revision,
				actualRevision: current.revision,
			};
		}
		source.pop();
		destination.push(entry);
		const restored = direction === "undo" ? entry.before : entry.after;
		return {
			kind: "restored",
			direction,
			store: cloneMindMapDeckStore(restored),
			action: cloneAction(entry.action),
		};
	}

	public undo(current: MindMapDeckStore): MindMapDeckHistoryRestoreResult {
		return this.restore("undo", current);
	}

	public redo(current: MindMapDeckStore): MindMapDeckHistoryRestoreResult {
		return this.restore("redo", current);
	}

	public getState(): MindMapDeckHistoryState {
		return {
			undo: this.undoEntries.map(cloneEntry),
			redo: this.redoEntries.map(cloneEntry),
		};
	}

	public getAvailability(): MindMapDeckHistoryAvailability {
		const undo = this.undoEntries.at(-1);
		const redo = this.redoEntries.at(-1);
		return {
			hasUndoEntry: undo !== undefined,
			hasRedoEntry: redo !== undefined,
			undoAction: undo === undefined ? null : cloneAction(undo.action),
			redoAction: redo === undefined ? null : cloneAction(redo.action),
		};
	}

	public clear(): void {
		this.undoEntries = [];
		this.redoEntries = [];
	}
}

function cloneEntry(entry: MindMapDeckHistoryEntry): MindMapDeckHistoryEntry {
	return {
		before: cloneMindMapDeckStore(entry.before),
		after: cloneMindMapDeckStore(entry.after),
		action: cloneAction(entry.action),
	};
}

function cloneAction(action: MindMapDeckHistoryAction): MindMapDeckHistoryAction {
	return { type: action.type };
}

function storesEqual(
	left: MindMapDeckStore,
	right: MindMapDeckStore,
): boolean {
	return JSON.stringify(left) === JSON.stringify(right);
}
