// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { createMarkdownSourceRevision, parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	type MindMapInteractionEvent,
} from "../src/presentation/presentation";
import {
	NodeExtractError,
	planBranchExtractionInContent,
	resolveExternalDropTopicText,
} from "../src/topic/mutation/node-extract";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

function createHtmlEl(tag: string): HTMLElement {
	return document.createElementNS("http://www.w3.org/1999/xhtml", tag);
}

describe("Phase 7: Obsidian deep integration (hover-link, external drop, extract-branch)", () => {
	it("extracts heading and list branches cleanly into standalone note Markdown", () => {
		const markdown = [
			"# Product Plan",
			"## Architecture Spec",
			"- API Gateway",
			"```markdown",
			"### Sample heading",
			"```",
			"### Storage Engine",
			"- [x] B-Tree Index",
			"## Marketing",
			"- Launch post",
		].join("\n");
		const rev = createMarkdownSourceRevision(markdown);
		const doc = parseMarkdown(markdown, "plan.md", "Plan");
		const product = doc.root.children[0]!;
		const archSpec = product.children[0]!;

		const plan = planBranchExtractionInContent({
			document: doc,
			content: markdown,
			sourceRevision: rev,
			nodeId: archSpec.id,
			linkTarget: "Architecture Spec 2",
		});

		expect(plan.suggestedNoteTitle).toBe("Architecture Spec");
		expect(plan.extractedNoteContent).toBe(
			[
				"# Architecture Spec",
				"- API Gateway",
				"```markdown",
				"### Sample heading",
				"```",
				"## Storage Engine",
				"- [x] B-Tree Index",
				"",
			].join("\n"),
		);
		expect(plan.updatedContent).toBe(
			[
				"# Product Plan",
				"## [[Architecture Spec 2]]",
				"## Marketing",
				"- Launch post",
			].join("\n"),
		);

		// List subtree extraction preserves outer indentation
		const listMarkdown = [
			"# Work",
			"  - Subtree Root",
			"    - Leaf 1",
			"    - Leaf 2",
			"  - Sibling",
		].join("\n");
		const listRev = createMarkdownSourceRevision(listMarkdown);
		const listDoc = parseMarkdown(listMarkdown, "work.md", "Work");
		const subtreeNode = listDoc.root.children[0]!.children[0]!;

		const listPlan = planBranchExtractionInContent({
			document: listDoc,
			content: listMarkdown,
			sourceRevision: listRev,
			nodeId: subtreeNode.id,
		});
		expect(listPlan.extractedNoteContent).toBe(
			["# Subtree Root", "- Leaf 1", "- Leaf 2", ""].join("\n"),
		);
		expect(listPlan.updatedContent).toBe(
			["# Work", "  - [[Subtree Root]]", "  - Sibling"].join("\n"),
		);
	});

	it("rejects extracting root or using a stale source revision", () => {
		const markdown = "# Topic\n- Detail";
		const rev = createMarkdownSourceRevision(markdown);
		const doc = parseMarkdown(markdown, "t.md", "Topic");

		expect(() =>
			planBranchExtractionInContent({
				document: doc,
				content: markdown,
				sourceRevision: rev,
				nodeId: doc.root.id,
			}),
		).toThrow(NodeExtractError);

		expect(() =>
			planBranchExtractionInContent({
				document: doc,
				content: `${markdown}\n- Changed`,
				sourceRevision: rev,
				nodeId: doc.root.children[0]!.id,
			}),
		).toThrow(NodeExtractError);
	});

	it("resolves Obsidian URIs, file paths, images, and plain text on external drag-drop", () => {
		expect(
			resolveExternalDropTopicText({
				droppedText: "",
				obsidianUri: "obsidian://open?vault=Notes&file=Projects%2FLaunch.md",
			}),
		).toBe("[[Projects/Launch]]");

		expect(
			resolveExternalDropTopicText({
				droppedText: "",
				obsidianUri: "obsidian://open?vault=Notes&file=assets%2Fdiagram.png",
			}),
		).toBe("![[assets/diagram.png]]");

		expect(
			resolveExternalDropTopicText({
				droppedText: "diagram.webp",
			}),
		).toBe("![[diagram.webp]]");

		expect(
			resolveExternalDropTopicText({
				droppedText: "   First line topic \nSecond line ignored  ",
			}),
		).toBe("First line topic");

		expect(
			resolveExternalDropTopicText({
				droppedText: "   \n  ",
			}),
		).toBeNull();
	});

	it("emits node-link-hover, node-external-drop, and node-extract-branch from DomSvgMindMapRenderer", () => {
		const markdown = "# Overview\n- [[Design Spec]]";
		const doc = parseMarkdown(markdown, "home.md", "Home");
		const overview = doc.root.children[0]!;
		const linkedNode = overview.children[0]!;

		const container = createHtmlEl("div");
		document.body.append(container);
		const events: MindMapInteractionEvent[] = [];
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => {
				events.push(event);
			},
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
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

		const linkedEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${linkedNode.id}"]`,
		)!;
		const linkBtn = linkedEl.querySelector<HTMLButtonElement>(
			".obmind-node-link",
		)!;
		linkBtn.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
		expect(
			events.some(
				(e) => e.type === "node-link-hover" && e.nodeId === linkedNode.id,
			),
		).toBe(true);

		// Simulate HTML5 drop of an Obsidian note onto overview node
		const overviewEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${overview.id}"]`,
		)!;
		const dt = {
			getData: (mime: string): string => {
				if (mime === "text/uri-list") {
					return "obsidian://open?vault=V&file=Notes%2FApi.md";
				}
				if (mime === "text/plain") {
					return "Notes/Api.md";
				}
				return "";
			},
		};
		const dropEvent = new Event("drop", {
			bubbles: true,
			cancelable: true,
		});
		Object.defineProperty(dropEvent, "dataTransfer", {
			value: dt,
		});
		overviewEl.dispatchEvent(dropEvent);
		const dropMsg = events.find((e) => e.type === "node-external-drop");
		expect(dropMsg).toMatchObject({
			type: "node-external-drop",
			nodeId: overview.id,
			droppedText: "Notes/Api.md",
			obsidianUri: "obsidian://open?vault=V&file=Notes%2FApi.md",
		});

		// Trigger extract-branch via contextmenu item on .obmind-node-content
		const overviewContent = overviewEl.querySelector<HTMLElement>(
			".obmind-node-content",
		)!;
		overviewContent.dispatchEvent(
			new MouseEvent("contextmenu", {
				bubbles: true,
				cancelable: true,
				clientX: 120,
				clientY: 120,
			}),
		);
		const extractBtn = container.querySelector<HTMLButtonElement>(
			'button[data-obmind-context-action="extract-branch"]',
		);
		expect(extractBtn).not.toBeNull();
		extractBtn?.click();
		expect(
			events.some(
				(e) => e.type === "node-extract-branch" && e.nodeId === overview.id,
			),
		).toBe(true);

		renderer.destroy();
		container.remove();
	});
});
