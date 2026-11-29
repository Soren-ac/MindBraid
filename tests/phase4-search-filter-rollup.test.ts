// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { normalizeObMindSettings } from "../src/application/config";
import { parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
} from "../src/presentation/presentation";
import { computeMindMapTaskRollups } from "../src/presentation/task-control";
import {
	createMindMapDocumentSearchIndex,
	filterMindMapDocument,
	searchMindMapDocument,
} from "../src/topic/interaction/node-search";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

function createHtmlEl(tag: string): HTMLElement {
	return document.createElementNS("http://www.w3.org/1999/xhtml", tag);
}

describe("Phase 4: full-text search, focus filters & task progress rollup", () => {
	it("searches bodyNotes and reports title vs body vs both match sources", () => {
		const markdown = [
			"# Launch Checklist",
			"",
			"Detailed benchmark methodology lives here #perf.",
			"",
			"- Benchmark review",
			"  Benchmark latency metrics recorded cleanly.",
			"- Final approval",
		].join("\n");
		const doc = parseMarkdown(markdown, "launch.md", "Launch");
		const index = createMindMapDocumentSearchIndex(doc);

		const results = searchMindMapDocument(index, "benchmark");
		expect(results.map((r) => [r.text, r.matchSource])).toEqual([
			["Launch Checklist", "body"],
			["Benchmark review", "both"],
		]);

		const approvalResults = searchMindMapDocument(index, "approval");
		expect(approvalResults.map((r) => [r.text, r.matchSource])).toEqual([
			["Final approval", "title"],
		]);
	});

	it("filters by task state, tag, and body notes while preserving ancestor context", () => {
		const markdown = [
			"---",
			"tags: [project]",
			"---",
			"# Engineering",
			"- [x] Build parser #backend",
			"- [ ] Tune renderer #ui",
			"  Important performance note.",
			"# Marketing",
			"- Write announcement",
		].join("\n");
		const doc = parseMarkdown(markdown, "plan.md", "Plan");
		const index = createMindMapDocumentSearchIndex(doc);
		const eng = doc.root.children[0]!;
		const buildTask = eng.children[0]!;
		const tuneTask = eng.children[1]!;

		const openResult = filterMindMapDocument(index, {
			taskFilter: "open",
			tag: null,
			onlyWithNotes: false,
		});
		expect(openResult.active).toBe(true);
		expect(openResult.matchingNodeIds.has(tuneTask.id)).toBe(true);
		expect(openResult.matchingNodeIds.has(buildTask.id)).toBe(false);
		expect(openResult.contextNodeIds.has(eng.id)).toBe(true);
		expect(openResult.contextNodeIds.has(doc.root.id)).toBe(true);
		expect(openResult.availableTags).toContain("backend");
		expect(openResult.availableTags).toContain("ui");
		expect(openResult.availableTags).toContain("project");

		const tagNotesResult = filterMindMapDocument(index, {
			taskFilter: "all",
			tag: "ui",
			onlyWithNotes: true,
		});
		expect([...tagNotesResult.matchingNodeIds]).toEqual([tuneTask.id]);
	});

	it("computes task rollups only for immediate parents of direct tasks", () => {
		const markdown = [
			"# Release",
			"## Phase A",
			"- [x] Spec ready",
			"  - [x] Nested subtask done",
			"  - [ ] Nested subtask open",
			"- [ ] Implement API",
			"## Phase B",
			"- [x] QA verification",
			"- Plain bullet",
		].join("\n");
		const doc = parseMarkdown(markdown, "rel.md", "Release");
		const rollups = computeMindMapTaskRollups(doc.root);
		const releaseHeading = doc.root.children[0]!;
		const phaseA = releaseHeading.children[0]!;
		const phaseB = releaseHeading.children[1]!;
		const specTask = phaseA.children[0]!;
		const nestedOpenTask = specTask.children[1]!;

		expect(rollups.has(doc.root.id)).toBe(false);
		expect(rollups.has(releaseHeading.id)).toBe(false);
		expect(rollups.get(phaseA.id)).toMatchObject({ completed: 1, total: 2 });
		expect(rollups.get(phaseB.id)).toMatchObject({ completed: 1, total: 1 });
		expect(rollups.get(specTask.id)).toMatchObject({ completed: 1, total: 2 });
		expect(rollups.has(nestedOpenTask.id)).toBe(false);
	});

	it("renders task rollup chips and fast-path focus filter dimming classes", () => {
		const markdown = [
			"# Roadmap",
			"- [x] Done item",
			"- [ ] Open item",
		].join("\n");
		const doc = parseMarkdown(markdown, "road.md", "Road");
		const roadmap = doc.root.children[0]!;
		const doneItem = roadmap.children[0]!;
		const openItem = roadmap.children[1]!;

		const container = createHtmlEl("div");
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);
		renderer.setViewActive(true);

		const baseInput = {
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en" as const,
			colorScheme: "light" as const,
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			showTaskProgressRollup: true,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render(baseInput);

		const rootEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${doc.root.id}"]`,
		)!;
		const rootRollupChip = rootEl.querySelector<HTMLElement>(
			".obmind-node-task-rollup",
		)!;
		expect(rootRollupChip.hidden).toBe(true);

		const roadmapEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${roadmap.id}"]`,
		)!;
		const rollupChip = roadmapEl.querySelector<HTMLElement>(
			".obmind-node-task-rollup",
		)!;
		expect(rollupChip.hidden).toBe(false);
		expect(rollupChip.textContent).toBe("1/2");

		// Fast-path focus filter highlight update
		renderer.render({
			...baseInput,
			filterHighlight: {
				active: true,
				matchingNodeIds: new Set([openItem.id]),
				contextNodeIds: new Set([roadmap.id, doc.root.id]),
			},
		});

		const openEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${openItem.id}"]`,
		)!;
		const doneEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${doneItem.id}"]`,
		)!;
		expect(openEl.classList.contains("obmind-node-filter-match")).toBe(true);
		expect(roadmapEl.classList.contains("obmind-node-filter-context")).toBe(
			true,
		);
		expect(doneEl.classList.contains("obmind-node-filter-dimmed")).toBe(true);

		renderer.destroy();
		container.remove();
	});

	it("persists and defaults showTaskProgressRollup in settings normalization", () => {
		expect(
			normalizeObMindSettings({}).showTaskProgressRollup ?? true,
		).toBe(true);
		expect(
			normalizeObMindSettings({ showTaskProgressRollup: false })
				.showTaskProgressRollup,
		).toBe(false);
		expect(
			normalizeObMindSettings({ showTaskProgressRollup: true })
				.showTaskProgressRollup,
		).toBe(true);
	});
});
