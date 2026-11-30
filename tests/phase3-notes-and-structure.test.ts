// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import {
	planInlineMarkdownVisibleEdit,
	tokenizeMindMapInlineDisplay,
} from "../src/core/inline-markdown";
import type {
	MindMapNode,
	MindMapNodeEditSnapshot,
} from "../src/core/model";
import { createMarkdownSourceRevision, parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	type MindMapInteractionEvent,
} from "../src/presentation/presentation";
import {
	NodeBodyNoteError,
	planNodeBodyNoteUpdateInContent,
} from "../src/topic/mutation/node-body-note";
import {
	NodeConvertError,
	planNodeKindConvertInContent,
} from "../src/topic/mutation/node-convert";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

function createHtmlEl(tag: string): HTMLElement {
	return document.createElementNS("http://www.w3.org/1999/xhtml", tag);
}

function toEditSnapshot(
	node: MindMapNode,
	sourceRevision: string,
): MindMapNodeEditSnapshot {
	if (node.kind === "root") {
		return {
			id: node.id,
			kind: "root",
			source: node.source,
			sourceRevision,
			text: node.text,
		};
	}
	if (node.kind === "heading") {
		return {
			id: node.id,
			kind: "heading",
			source: node.source,
			sourceRevision,
			text: node.text,
			level: node.level,
			sourceLine: node.sourceLine,
		};
	}
	return {
		id: node.id,
		kind: "list",
		source: node.source,
		sourceRevision,
		text: node.text,
		sourceLine: node.sourceLine,
		marker: node.marker,
		ordered: node.ordered,
		ordinal: node.ordinal,
		taskState: node.taskState,
	};
}

describe("Phase 3: syntax completion, body-note editor & node conversion", () => {
	it("extracts YAML frontmatter summary, pipe tables, display math, and hides %%comments%%", () => {
		const markdown = [
			"---",
			"title: Architecture Blueprint",
			"status: in-review",
			"tags: [core, mindmap]",
			"---",
			"",
			"# System Overview %%internal reviewer note%%",
			"",
			"| Layer | Owner | Status |",
			"| --- | --- | --- |",
			"| Core | @alice | Ready |",
			"| UI | @bob | WIP |",
			"",
			"$$",
			"E = mc^2",
			"$$",
			"",
			"- Single line math",
			"  $$a^2 + b^2 = c^2$$",
		].join("\n");

		const doc = parseMarkdown(markdown, "arch.md", "Fallback Title");
		expect(doc.frontmatter).toBeDefined();
		expect(doc.frontmatter?.tags).toEqual(["core", "mindmap"]);
		expect(
			doc.frontmatter?.properties.some(
				(prop) => prop.key === "status" && prop.value === "in-review",
			),
		).toBe(true);

		const overview = doc.root.children[0]!;
		const tokens = tokenizeMindMapInlineDisplay(overview.rawText ?? overview.text);
		const renderedInlineText = tokens
			.map((token) =>
				token.kind === "math"
					? token.latex
					: token.kind === "tag"
						? token.tag
						: token.kind === "link"
							? token.label
							: token.text,
			)
			.join("");
		expect(renderedInlineText.trim()).toBe("System Overview");

		const editPlan = planInlineMarkdownVisibleEdit(
			overview.rawText ?? overview.text,
			overview.text,
			"Updated Overview",
		);
		expect(editPlan?.source).toContain("%%internal reviewer note%%");

		const tableBlock = overview.bodyNotes?.find((block) => block.kind === "table");
		expect(tableBlock?.text).toContain("| Layer | Owner | Status |");
		expect(tableBlock?.text).toContain("| Core | @alice | Ready |");

		const multiMath = overview.bodyNotes?.find((block) => block.kind === "math");
		expect(multiMath?.text).toBe("E = mc^2");

		const listNode = overview.children[0]!;
		const singleMath = listNode.bodyNotes?.find((block) => block.kind === "math");
		expect(singleMath?.text).toBe("a^2 + b^2 = c^2");
	});

	it("plans stale-checked body-note insert, update, and removal across headings and lists", () => {
		const initial = [
			"# Roadmap",
			"",
			"Initial heading paragraph.",
			"",
			"- Task item",
		].join("\n");
		const rev1 = createMarkdownSourceRevision(initial);
		const doc1 = parseMarkdown(initial, "roadmap.md", "Roadmap");
		const heading = doc1.root.children[0]!;

		// Update existing heading note
		const updatePlan = planNodeBodyNoteUpdateInContent({
			node: toEditSnapshot(heading, rev1),
			content: initial,
			noteText: "Updated paragraph\n> Callout detail",
		});
		expect(updatePlan.changed).toBe(true);
		const doc2 = parseMarkdown(updatePlan.updatedContent, "roadmap.md", "Roadmap");
		expect(doc2.root.children[0]?.bodyNotes?.map((b) => b.kind)).toEqual([
			"paragraph",
			"blockquote",
		]);
		expect(doc2.root.children[0]?.children[0]?.text).toBe("Task item");

		// Insert note onto list node
		const rev2 = updatePlan.updatedSourceRevision;
		const listTarget = doc2.root.children[0]!.children[0]!;
		const insertPlan = planNodeBodyNoteUpdateInContent({
			node: toEditSnapshot(listTarget, rev2),
			content: updatePlan.updatedContent,
			noteText: "List body remark",
		});
		const doc3 = parseMarkdown(insertPlan.updatedContent, "roadmap.md", "Roadmap");
		expect(doc3.root.children[0]?.children[0]?.bodyNotes?.[0]?.text).toBe(
			"List body remark",
		);

		// Reject stale source revision
		expect(() =>
			planNodeBodyNoteUpdateInContent({
				node: toEditSnapshot(listTarget, rev1),
				content: insertPlan.updatedContent,
				noteText: "Should fail",
			}),
		).toThrow(NodeBodyNoteError);
	});

	it("converts between list, task, and heading while validating round-trip safety", () => {
		const content = [
			"# Alpha",
			"- First bullet",
			"- Second bullet",
			"## Beta",
			"### Gamma",
		].join("\n");
		const rev = createMarkdownSourceRevision(content);
		const doc = parseMarkdown(content, "conv.md", "Conv");
		const alpha = doc.root.children[0]!;
		const first = alpha.children[0]!;
		const beta = alpha.children[2]!;
		const gamma = beta.children[0]!;

		// Convert list -> task
		const toTask = planNodeKindConvertInContent({
			document: doc,
			content,
			sourceRevision: rev,
			nodeIds: [first.id],
			targetKind: "task",
		});
		expect(toTask.updatedContent).toContain("- [ ] First bullet");

		// Convert list -> heading
		const toHeading = planNodeKindConvertInContent({
			document: doc,
			content,
			sourceRevision: rev,
			nodeIds: [first.id],
			targetKind: "heading",
		});
		expect(toHeading.updatedContent).toContain("## First bullet");

		// Convert leaf heading -> list
		const toList = planNodeKindConvertInContent({
			document: doc,
			content,
			sourceRevision: rev,
			nodeIds: [gamma.id],
			targetKind: "list",
		});
		expect(toList.updatedContent).toContain("- Gamma");

		// Reject converting root
		expect(() =>
			planNodeKindConvertInContent({
				document: doc,
				content,
				sourceRevision: rev,
				nodeIds: [doc.root.id],
				targetKind: "list",
			}),
		).toThrow(NodeConvertError);
	});

	it("renders frontmatter badge, table/math note popover blocks, and commits edited body notes", () => {
		const markdown = [
			"---",
			"owner: Product",
			"tags: [roadmap]",
			"---",
			"# Release Plan",
			"",
			"| Metric | Target |",
			"| --- | --- |",
			"| Latency | < 10ms |",
			"",
			"$$x_0 + y_0 = z_0$$",
		].join("\n");
		const doc = parseMarkdown(markdown, "plan.md", "Plan");
		const releaseNode = doc.root.children[0]!;
		const container = createHtmlEl("div");
		document.body.append(container);

		const events: MindMapInteractionEvent[] = [];
		const renderer = new DomSvgMindMapRenderer(
			{
				interaction: (event) => {
					events.push(event);
				},
			},
			{
				richContentAdapter: {
					renderBlockMath: (latex, el) => {
						const block = createHtmlEl("span");
						block.className = "mjx-block-rendered";
						block.textContent = `BLOCK(${latex})`;
						el.replaceChildren(block);
						return true;
					},
				},
			},
		);
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			frontmatter: doc.frontmatter,
			language: "en",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const rootEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${doc.root.id}"]`,
		)!;
		const rootNoteTrigger = rootEl.querySelector<HTMLButtonElement>(
			".obmind-node-note-trigger",
		)!;
		expect(rootNoteTrigger.hidden).toBe(false);
		rootNoteTrigger.click();
		const fmPanel = container.querySelector<HTMLElement>(
			".obmind-node-note-frontmatter",
		);
		expect(fmPanel).not.toBeNull();
		expect(fmPanel?.textContent).toContain("owner: Product");

		const releaseEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${releaseNode.id}"]`,
		)!;
		const trigger = releaseEl.querySelector<HTMLButtonElement>(
			".obmind-node-note-trigger",
		)!;
		trigger.click();

		const popover = container.querySelector<HTMLElement>(
			".obmind-node-note-popover",
		)!;
		expect(popover.querySelector(".obmind-node-note-table")).not.toBeNull();
		expect(
			popover.querySelector(".obmind-node-note-block-math .mjx-block-rendered")
				?.textContent,
		).toBe("BLOCK(x_0 + y_0 = z_0)");

		// Switch popover to edit mode and commit a note update
		const editBtn = popover.querySelector<HTMLButtonElement>(
			".obmind-node-note-popover-edit",
		)!;
		editBtn.click();

		expect(popover.classList.contains("obmind-node-note-popover-editing")).toBe(
			true,
		);
		expect(popover.querySelector(".obmind-node-note-editor-hint")).not.toBeNull();
		const textarea = popover.querySelector<HTMLTextAreaElement>(
			".obmind-node-note-editor",
		)!;
		expect(textarea).not.toBeNull();
		textarea.focus();
		expect(
			renderer.handleKeyboardGesture({
				key: "Backspace",
			}),
		).toBe(false);
		expect(
			events.some((event) => event.type === "topic-command-request"),
		).toBe(false);
		textarea.value = "Committed note text";
		const saveBtn = popover.querySelector<HTMLButtonElement>(
			".obmind-node-note-popover-save",
		)!;
		saveBtn.click();

		const commitEvent = events.find(
			(event) => event.type === "node-body-note-commit",
		);
		expect(commitEvent).toMatchObject({
			type: "node-body-note-commit",
			nodeId: releaseNode.id,
			noteText: "Committed note text",
		});

		renderer.destroy();
		container.remove();
	});
});
