export const DEFAULT_UNIFIED_HISTORY_LIMIT = 50;
export const DEFAULT_UNIFIED_HISTORY_DOCUMENT_LIMIT = 20;

export type MindMapHistoryDomain = "source" | "presentation";
export type MindMapHistoryDirection = "undo" | "redo";

export interface MindMapUnifiedHistoryAvailability {
	readonly hasSource: boolean;
	readonly hasPresentation: boolean;
}

interface PathTimeline {
	sourceUndo: number[];
	sourceRedo: number[];
	presentationUndo: number[];
	presentationRedo: number[];
}

function createEmptyPathTimeline(): PathTimeline {
	return {
		sourceUndo: [],
		sourceRedo: [],
		presentationUndo: [],
		presentationRedo: [],
	};
}

function clonePathTimeline(timeline: PathTimeline): PathTimeline {
	return {
		sourceUndo: [...timeline.sourceUndo],
		sourceRedo: [...timeline.sourceRedo],
		presentationUndo: [...timeline.presentationUndo],
		presentationRedo: [...timeline.presentationRedo],
	};
}

function pushBoundedSequence(
	stack: number[],
	sequence: number,
	limit: number,
): void {
	stack.push(sequence);
	if (stack.length > limit) {
		stack.splice(0, stack.length - limit);
	}
}

/**
 * Tracks relative chronological order between independent Markdown source
 * history and presentation history per document without owning either domain's
 * snapshots or persistence.
 */
export class MindMapUnifiedHistoryTimeline {
	private readonly timelines = new Map<string, PathTimeline>();
	private nextSequence = 0;

	public constructor(
		private readonly limit = DEFAULT_UNIFIED_HISTORY_LIMIT,
		private readonly documentLimit = DEFAULT_UNIFIED_HISTORY_DOCUMENT_LIMIT,
	) {
		if (!Number.isInteger(limit) || limit < 1) {
			throw new RangeError(
				"Unified history timeline entry limit must be positive.",
			);
		}
		if (!Number.isInteger(documentLimit) || documentLimit < 1) {
			throw new RangeError(
				"Unified history timeline document limit must be positive.",
			);
		}
	}

	public record(path: string, domain: MindMapHistoryDomain): void {
		const entry = this.getOrCreate(path);
		const sequence = ++this.nextSequence;
		if (domain === "source") {
			pushBoundedSequence(entry.sourceUndo, sequence, this.limit);
			entry.sourceRedo = [];
			return;
		}
		pushBoundedSequence(entry.presentationUndo, sequence, this.limit);
		entry.presentationRedo = [];
	}

	public consume(
		path: string,
		domain: MindMapHistoryDomain,
		direction: MindMapHistoryDirection,
	): void {
		const entry = this.getOrCreate(path);
		const sequence = ++this.nextSequence;
		if (domain === "source") {
			if (direction === "undo") {
				entry.sourceUndo.pop();
				pushBoundedSequence(entry.sourceRedo, sequence, this.limit);
			} else {
				entry.sourceRedo.pop();
				pushBoundedSequence(entry.sourceUndo, sequence, this.limit);
			}
			return;
		}
		if (direction === "undo") {
			entry.presentationUndo.pop();
			pushBoundedSequence(entry.presentationRedo, sequence, this.limit);
		} else {
			entry.presentationRedo.pop();
			pushBoundedSequence(entry.presentationUndo, sequence, this.limit);
		}
	}

	public resolve(
		path: string,
		direction: MindMapHistoryDirection,
		availability: MindMapUnifiedHistoryAvailability,
	): MindMapHistoryDomain | null {
		if (!availability.hasSource && !availability.hasPresentation) {
			return null;
		}
		if (availability.hasSource && !availability.hasPresentation) {
			return "source";
		}
		if (!availability.hasSource && availability.hasPresentation) {
			return "presentation";
		}

		const entry = this.timelines.get(path);
		if (entry === undefined) {
			return "source";
		}
		const sourceTop =
			(direction === "undo"
				? entry.sourceUndo.at(-1)
				: entry.sourceRedo.at(-1)) ?? -1;
		const presentationTop =
			(direction === "undo"
				? entry.presentationUndo.at(-1)
				: entry.presentationRedo.at(-1)) ?? -1;
		return sourceTop >= presentationTop ? "source" : "presentation";
	}

	public delete(path: string): void {
		this.timelines.delete(path);
	}

	public rename(oldPath: string, newPath: string): void {
		const existing = this.timelines.get(oldPath);
		this.timelines.delete(oldPath);
		if (existing !== undefined && oldPath !== newPath) {
			this.timelines.delete(newPath);
			this.timelines.set(newPath, clonePathTimeline(existing));
			this.evictOldestIfNeeded();
		}
	}

	public clearDomain(domain: MindMapHistoryDomain): void {
		for (const entry of this.timelines.values()) {
			if (domain === "source") {
				entry.sourceUndo = [];
				entry.sourceRedo = [];
			} else {
				entry.presentationUndo = [];
				entry.presentationRedo = [];
			}
		}
	}

	public clear(): void {
		this.timelines.clear();
		this.nextSequence = 0;
	}

	private getOrCreate(path: string): PathTimeline {
		const existing = this.timelines.get(path);
		if (existing !== undefined) {
			// Refresh LRU order.
			this.timelines.delete(path);
			this.timelines.set(path, existing);
			return existing;
		}
		const created = createEmptyPathTimeline();
		this.timelines.set(path, created);
		this.evictOldestIfNeeded();
		return created;
	}

	private evictOldestIfNeeded(): void {
		while (this.timelines.size > this.documentLimit) {
			const oldestKey = this.timelines.keys().next().value;
			if (oldestKey === undefined) {
				break;
			}
			this.timelines.delete(oldestKey);
		}
	}
}
