// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";

import { serializeMindMapExportSceneToSvg } from "../src/export/svg";
import { parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	type MindMapInteractionEvent,
} from "../src/presentation/presentation";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

afterEach(() => {
	document.body.replaceChildren();
});

describe("DOM/SVG renderer rich content, notes popover, sync, and context menu", () => {
	it("renders rich inline tokens, image thumbnails, note popover, editor sync, and context menu actions", () => {
		const markdown = [
			"# Launch ==Beta== #release $x^2$",
			"",
			"Overview **bold** ==note== paragraph.",
			"",
			"> [!tip] Callout **body**",
			"",
			"- [ ] Subtask with media ![[arch.png]]",
			"  - Child step",
		].join("\n");
		const doc = parseMarkdown(markdown, "Map.md", "Map");
		const heading = doc.root.children[0]!;
		const taskNode = heading.children[0]!;

		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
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
					resolveLocalImageUrl: (_sourcePath, target) =>
						target === "arch.png" ? "app://local/arch.png" : null,
					renderInlineMath: (latex, el) => {
						const span = el.ownerDocument.createElementNS(
							"http://www.w3.org/1999/xhtml",
							"span",
						);
						span.className = "mjx-rendered";
						span.textContent = `MATH(${latex})`;
						el.replaceChildren(span);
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
			language: "en",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			editorSyncedNodeId: heading.id,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: true,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const headingEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${heading.id}"]`,
		)!;
		expect(headingEl.classList.contains("obmind-node-editor-synced")).toBe(
			true,
		);
		expect(
			headingEl.querySelector(".obmind-node-text-run-highlight")?.textContent,
		).toBe("Beta");
		expect(
			headingEl.querySelector(".obmind-node-text-run-tag")?.textContent,
		).toBe("#release");
		expect(
			headingEl.querySelector(".obmind-node-text-run-math .mjx-rendered")
				?.textContent,
		).toBe("MATH(x^2)");

		const taskEl = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${taskNode.id}"]`,
		)!;
		const img = taskEl.querySelector<HTMLImageElement>(
			".obmind-node-media img.obmind-node-image",
		);
		expect(img?.getAttribute("src")).toBe("app://local/arch.png");

		const noteTrigger = headingEl.querySelector<HTMLButtonElement>(
			".obmind-node-note-trigger",
		)!;
		expect(noteTrigger.hidden).toBe(false);
		noteTrigger.click();

		const popover = container.querySelector<HTMLElement>(
			".obmind-node-note-popover",
		);
		expect(popover).not.toBeNull();
		const para = popover?.querySelector(
			".obmind-node-note-block-paragraph",
		);
		expect(para?.textContent).toBe("Overview bold note paragraph.");
		expect(
			para?.querySelector(".obmind-node-text-run-bold")?.textContent,
		).toBe("bold");
		expect(
			para?.querySelector(".obmind-node-text-run-highlight")?.textContent,
		).toBe("note");
		const callout = popover?.querySelector(
			".obmind-node-note-block-callout",
		);
		expect(callout).not.toBeNull();
		expect(
			callout?.querySelector(".obmind-node-note-callout-badge")?.textContent,
		).toBe("TIP");
		expect(
			callout?.querySelector(".obmind-node-text-run-bold")?.textContent,
		).toBe("body");

		popover
			?.querySelector<HTMLButtonElement>(".obmind-node-note-popover-action")
			?.click();
		expect(
			events.some(
				(event) =>
					event.type === "node-activate" && event.nodeId === heading.id,
			),
		).toBe(true);
		expect(container.querySelector(".obmind-node-note-popover")).toBeNull();

		// Update synced node via fast path
		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			editorSyncedNodeId: taskNode.id,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: true,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});
		expect(headingEl.classList.contains("obmind-node-editor-synced")).toBe(
			false,
		);
		expect(taskEl.classList.contains("obmind-node-editor-synced")).toBe(
			true,
		);

		// Context menu actions
		const taskContent = taskEl.querySelector<HTMLButtonElement>(
			".obmind-node-content",
		)!;
		taskContent.dispatchEvent(
			new MouseEvent("contextmenu", {
				bubbles: true,
				cancelable: true,
				clientX: 40,
				clientY: 40,
			}),
		);
		const menu = container.querySelector<HTMLElement>(
			".obmind-node-context-menu",
		)!;
		expect(menu).not.toBeNull();
		expect(
			menu.querySelector<HTMLButtonElement>(
				'button[data-obmind-topic-command="paste-child"]',
			)?.disabled,
		).toBe(false);
		expect(
			menu.querySelector<HTMLButtonElement>(
				'button[data-obmind-context-action="paste-style"]',
			)?.disabled,
		).toBe(false);
		menu
			.querySelector<HTMLButtonElement>(
				'button[data-obmind-context-action="focus-branch"]',
			)
			?.click();
		expect(events).toContainEqual({
			type: "node-focus-branch",
			nodeId: taskNode.id,
		});

		renderer.destroy();
	});

	it("preserves node shapes and visible text in batched >48-edge export captures", async () => {
		const style = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"style",
		);
		style.textContent =
			".obmind-view .obmind-node-content { color: #1f2937; background-color: #ffffff; border: 1px solid #475569; }";
		document.head.append(style);
		const lines = ["# Rich Formula $E = mc^2$ ==Key== #tag"];
		for (let index = 1; index <= 58; index += 1) {
			lines.push(`- Branch topic ${String(index)} with [Link](target.md)`);
		}
		const doc = parseMarkdown(lines.join("\n"), "LargeMap.md", "LargeMap");
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		);
		container.className = "obmind-view";
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);
		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const scene = await renderer.captureExportScene({ scope: "visible-map" });
		const textPrimitives = scene.primitives.filter(
			(primitive) => primitive.kind === "text",
		);
		expect(textPrimitives.length).toBeGreaterThanOrEqual(59);
		for (const primitive of textPrimitives) {
			expect(primitive.fill).not.toBe("");
			expect(primitive.fill).not.toBe("transparent");
		}
		const shapePrimitives = scene.primitives.filter(
			(primitive) =>
				(primitive.kind === "rect" || primitive.kind === "ellipse") &&
				primitive.id?.endsWith(":shape"),
		);
		expect(shapePrimitives.length).toBeGreaterThan(0);

		const { svg } = serializeMindMapExportSceneToSvg(scene, {
			background: "theme",
			padding: 24,
		});
		expect(svg).toContain("LargeMap");
		expect(svg).toContain("Branch topic 58");
		expect(svg).toContain("E = mc^2");
		renderer.destroy();
	});
});
