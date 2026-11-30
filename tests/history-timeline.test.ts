import { describe, expect, it } from "vitest";
import { MindMapUnifiedHistoryTimeline } from "../src/application/history/history-timeline";

describe("MindMapUnifiedHistoryTimeline", () => {
	it("resolves presentation-only undo and redo when no Markdown mutations exist", () => {
		const timeline = new MindMapUnifiedHistoryTimeline();
		timeline.record("Map.md", "presentation");

		expect(
			timeline.resolve("Map.md", "undo", {
				hasSource: false,
				hasPresentation: true,
			}),
		).toBe("presentation");

		timeline.consume("Map.md", "presentation", "undo");
		expect(
			timeline.resolve("Map.md", "redo", {
				hasSource: false,
				hasPresentation: true,
			}),
		).toBe("presentation");
	});

	it("interleaves Markdown source and visual presentation edits in reverse chronological order", () => {
		const timeline = new MindMapUnifiedHistoryTimeline();

		// 1. Source edit -> 2. Layout/style change -> 3. Boundary/summary decoration -> 4. Source edit
		timeline.record("Notes/Plan.md", "source");
		timeline.record("Notes/Plan.md", "presentation");
		timeline.record("Notes/Plan.md", "presentation");
		timeline.record("Notes/Plan.md", "source");

		expect(
			timeline.resolve("Notes/Plan.md", "undo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("source");
		timeline.consume("Notes/Plan.md", "source", "undo");

		expect(
			timeline.resolve("Notes/Plan.md", "undo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("presentation");
		timeline.consume("Notes/Plan.md", "presentation", "undo");

		expect(
			timeline.resolve("Notes/Plan.md", "undo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("presentation");
		timeline.consume("Notes/Plan.md", "presentation", "undo");

		expect(
			timeline.resolve("Notes/Plan.md", "undo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("source");
		timeline.consume("Notes/Plan.md", "source", "undo");

		// Redo walks forward in exact reverse order of the undone operations.
		expect(
			timeline.resolve("Notes/Plan.md", "redo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("source");
		timeline.consume("Notes/Plan.md", "source", "redo");

		expect(
			timeline.resolve("Notes/Plan.md", "redo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("presentation");
		timeline.consume("Notes/Plan.md", "presentation", "redo");

		expect(
			timeline.resolve("Notes/Plan.md", "redo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("presentation");
		timeline.consume("Notes/Plan.md", "presentation", "redo");

		expect(
			timeline.resolve("Notes/Plan.md", "redo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("source");
	});

	it("falls back cleanly to available domain when the other domain is stale or unavailable", () => {
		const timeline = new MindMapUnifiedHistoryTimeline();
		timeline.record("Doc.md", "presentation");
		timeline.record("Doc.md", "source");

		// External text edit makes source undo stale while presentation undo remains valid.
		expect(
			timeline.resolve("Doc.md", "undo", {
				hasSource: false,
				hasPresentation: true,
			}),
		).toBe("presentation");

		// Clearing only presentation leaves source history intact.
		timeline.clearDomain("presentation");
		expect(
			timeline.resolve("Doc.md", "undo", {
				hasSource: true,
				hasPresentation: false,
			}),
		).toBe("source");
	});

	it("handles rename, delete, clear, and document LRU eviction", () => {
		const timeline = new MindMapUnifiedHistoryTimeline(10, 2);
		timeline.record("A.md", "presentation");
		timeline.record("B.md", "source");
		timeline.rename("A.md", "A-renamed.md");
		expect(
			timeline.resolve("A-renamed.md", "undo", {
				hasSource: true,
				hasPresentation: true,
			}),
		).toBe("presentation");

		// Evicts B.md (oldest untouched beyond documentLimit = 2).
		timeline.record("C.md", "presentation");
		timeline.delete("C.md");
		timeline.clear();
		expect(
			timeline.resolve("A-renamed.md", "undo", {
				hasSource: false,
				hasPresentation: false,
			}),
		).toBeNull();
	});
});
