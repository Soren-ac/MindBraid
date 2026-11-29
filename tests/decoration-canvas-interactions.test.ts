// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";

import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import { parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	type MindMapInteractionEvent,
} from "../src/presentation/presentation";
import { BasicMindMapFrontend } from "../src/ui/basic-frontend";
import type {
	MindMapFrontendEvent,
	MindMapFrontendFrame,
} from "../src/ui/frontend";
import {
	DomSvgMindMapRenderer,
	type MindMapRendererCallbacks,
} from "../src/ui/renderer";

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
}

function createHtmlEl<K extends keyof HTMLElementTagNameMap>(
	tagName: K,
): HTMLElementTagNameMap[K] {
	const factory: HtmlElementFactory = document;
	return factory.createElement(tagName);
}

describe("Direct canvas decoration interactions", () => {
	afterEach(() => {
		document.body.innerHTML = "";
	});

	it("supports toolbar actions, inline double-click editing, context menu, and Delete key on canvas decorations", () => {
		const doc = parseMarkdown(
			["# Phase 1", "## Design", "## Build", "## Launch"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const phase = doc.root.children[0]!;
		const design = phase.children[0]!;
		const build = phase.children[1]!;

		const basePresentation = createDefaultMindMapPresentation("left-to-right");
		const presentation = {
			...basePresentation,
			decorations: [
				{
					id: "boundary-1",
					kind: "boundary" as const,
					nodeIds: [design.id],
					label: "Old Group",
				},
				{
					id: "summary-1",
					kind: "summary" as const,
					nodeIds: [design.id, build.id],
					text: "Summary",
				},
			],
		};

		const events: MindMapInteractionEvent[] = [];
		const container = createHtmlEl("div");
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => {
				events.push(event);
			},
		});
		renderer.mount(container);
		renderer.setViewActive(true);

		const interaction = {
			...createDefaultMindMapInteractionState(),
			selectedNodeIds: new Set([design.id, build.id]),
			primarySelectedNodeId: design.id,
			selectedDecorationId: "summary-1",
		};
		const renderInput = {
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en" as const,
			colorScheme: "light" as const,
			presentation,
			interaction,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render(renderInput);

		// 1. Selected decoration shows floating mini-toolbar
		const toolbar = container.querySelector<HTMLElement>(
			".obmind-decoration-toolbar",
		);
		expect(toolbar).not.toBeNull();
		expect(toolbar?.dataset.obmindDecorationToolbarFor).toBe("summary-1");

		// 2. Click summary text selects decoration and clicking toolbar Delete deletes it
		const summaryGroup = container.querySelector<SVGGElement>(
			'[data-obmind-decoration-id="summary-1"]',
		)!;
		const summaryText = summaryGroup.querySelector(".obmind-decoration-label")!;
		summaryText.dispatchEvent(
			new MouseEvent("click", { bubbles: true, cancelable: true }),
		);
		expect(events).toContainEqual({
			type: "decoration-select",
			decorationId: "summary-1",
		});

		// Pressing Backspace/Delete while decoration has focus deletes the decoration (not Markdown nodes!)
		const deleteHandled = renderer.handleKeyboardGesture({
			key: "Backspace",
			altKey: false,
			ctrlKey: false,
			metaKey: false,
			shiftKey: false,
		});
		expect(deleteHandled).toBe(true);
		expect(events).toContainEqual({
			type: "decoration-delete",
			decorationId: "summary-1",
		});
		expect(
			events.some((event) => event.type === "topic-command-request"),
		).toBe(false);

		// 3. Double-clicking boundary label opens inline editor & submits updated text
		renderer.render({
			...renderInput,
			interaction: {
				...interaction,
				selectedDecorationId: "boundary-1",
			},
		});
		const boundaryGroup = container.querySelector<SVGGElement>(
			'[data-obmind-decoration-id="boundary-1"]',
		)!;
		boundaryGroup.dispatchEvent(
			new MouseEvent("dblclick", { bubbles: true, cancelable: true }),
		);
		const inlineInput = container.querySelector<HTMLInputElement>(
			".obmind-decoration-inline-input",
		)!;
		expect(inlineInput).not.toBeNull();
		expect(inlineInput.value).toBe("Old Group");
		inlineInput.value = "Updated Group";
		inlineInput
			.closest("form")!
			.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
		expect(events).toContainEqual({
			type: "decoration-update-text",
			decorationId: "boundary-1",
			text: "Updated Group",
		});

		// 4. Toolbar Rebind button emits decoration-rebind-targets with current selected nodes
		const rebindButton = container.querySelector<HTMLButtonElement>(
			'button[data-obmind-decoration-action="rebind"]',
		)!;
		rebindButton.click();
		expect(events).toContainEqual({
			type: "decoration-rebind-targets",
			decorationId: "boundary-1",
			nodeIds: [design.id, build.id],
		});

		// 5. Right-clicking decoration opens context menu with Edit / Rebind / Delete
		boundaryGroup.dispatchEvent(
			new MouseEvent("contextmenu", {
				bubbles: true,
				cancelable: true,
				clientX: 40,
				clientY: 40,
			}),
		);
		const contextMenu = container.querySelector<HTMLElement>(
			".obmind-decoration-context-menu",
		);
		expect(contextMenu).not.toBeNull();
		expect(
			contextMenu?.querySelectorAll("[data-obmind-decoration-menu-action]")
				.length,
		).toBe(3);

		renderer.destroy();
	});

	it("applies decoration-update-text, decoration-rebind-targets, and decoration-delete through BasicMindMapFrontend", async () => {
		const doc = parseMarkdown(
			["# Phase 1", "## Design", "## Build", "## Launch"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const phase = doc.root.children[0]!;
		const design = phase.children[0]!;
		const build = phase.children[1]!;

		const emitted: MindMapFrontendEvent[] = [];
		const container = createHtmlEl("div");
		document.body.append(container);
		const frontend = new BasicMindMapFrontend(
			(event) => {
				emitted.push(event);
			},
			undefined,
			() => undefined,
		);
		frontend.mount(container);

		const basePresentation = createDefaultMindMapPresentation("left-to-right");
		const frame: MindMapFrontendFrame = {
			language: "en",
			document: {
				status: "ready",
				source: {
					path: "Plan.md",
					basename: "Plan",
					name: "Plan.md",
					extension: "md",
				},
				document: doc,
			},
			appearanceMode: "system",
			colorScheme: "light",
			presentation: {
				...basePresentation,
				decorations: [
					{
						id: "boundary-1",
						kind: "boundary",
						nodeIds: [design.id],
						label: "Old Group",
					},
					{
						id: "summary-1",
						kind: "summary",
						nodeIds: [design.id],
						text: "Summary",
					},
				],
			},
			capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
			presentationHistoryAvailability: {
				hasUndoEntry: false,
				hasRedoEntry: false,
				undoAction: null,
				redoAction: null,
			},
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedNodeIds: new Set([design.id, build.id]),
				primarySelectedNodeId: design.id,
				selectedDecorationId: "summary-1",
			},
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
			interactionMode: "edit",
		};
		frontend.update(frame);

		// Inline text edit on summary-1
		const editBtn = container.querySelector<HTMLButtonElement>(
			'button[data-obmind-decoration-action="edit-text"]',
		)!;
		editBtn.click();
		const input = container.querySelector<HTMLInputElement>(
			".obmind-decoration-inline-input",
		)!;
		input.value = "Milestone Delivery";
		input
			.closest("form")!
			.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

		await vi.waitFor(() => {
			const textPatch = emitted.find(
				(
					event,
				): event is Extract<
					MindMapFrontendEvent,
					{ readonly type: "apply-presentation-patch" }
				> =>
					event.type === "apply-presentation-patch" &&
					event.patch.decorations?.some(
						(item) =>
							item.id === "summary-1" &&
							item.kind === "summary" &&
							item.text === "Milestone Delivery",
					) === true,
			);
			expect(textPatch).toBeDefined();
		});

		// Rebind on boundary-1
		frontend.update({
			...frame,
			interaction: {
				...frame.interaction,
				selectedDecorationId: "boundary-1",
			},
		});
		container
			.querySelector<HTMLButtonElement>(
				'button[data-obmind-decoration-action="rebind"]',
			)!
			.click();
		await vi.waitFor(() => {
			const rebindPatch = emitted.find(
				(
					event,
				): event is Extract<
					MindMapFrontendEvent,
					{ readonly type: "apply-presentation-patch" }
				> =>
					event.type === "apply-presentation-patch" &&
					event.patch.decorations?.some(
						(item) =>
							item.id === "boundary-1" &&
							item.kind === "boundary" &&
							item.nodeIds.length === 2,
					) === true,
			);
			expect(rebindPatch).toBeDefined();
		});

		// Delete on boundary-1
		container
			.querySelector<HTMLButtonElement>(
				'button[data-obmind-decoration-action="delete"]',
			)!
			.click();
		await vi.waitFor(() => {
			const deletePatch = emitted.find(
				(
					event,
				): event is Extract<
					MindMapFrontendEvent,
					{ readonly type: "apply-presentation-patch" }
				> =>
					event.type === "apply-presentation-patch" &&
					event.patch.decorations?.every((item) => item.id !== "boundary-1") ===
						true,
			);
			expect(deletePatch).toBeDefined();
		});

		frontend.destroy();
	});

	it("renders boundary label backdrop pill on top border clear of node text", () => {
		const doc = parseMarkdown(
			["# Root", "## Child A", "## Child B"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const childA = doc.root.children[0]!;
		const container = createHtmlEl("div");
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);

		const presentation = {
			...createDefaultMindMapPresentation("left-to-right"),
			decorations: [
				{
					id: "boundary-1",
					kind: "boundary" as const,
					nodeIds: [childA.id],
					label: "Group Pill",
				},
			],
		};

		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			colorScheme: "light",
			presentation,
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const backdropSvg = container.querySelector<SVGSVGElement>(
			".obmind-renderer-decorations-backdrop",
		);
		const overlaySvg = container.querySelector<SVGSVGElement>(
			".obmind-renderer-decorations-overlay",
		);
		const nodesLayer = container.querySelector<HTMLElement>(
			".obmind-renderer-nodes",
		);
		expect(backdropSvg).not.toBeNull();
		expect(overlaySvg).not.toBeNull();
		expect(nodesLayer).not.toBeNull();
		const sceneChildren = Array.from(nodesLayer?.parentElement?.children ?? []);
		expect(sceneChildren.indexOf(backdropSvg!)).toBeLessThan(
			sceneChildren.indexOf(nodesLayer!),
		);
		expect(sceneChildren.indexOf(overlaySvg!)).toBeGreaterThan(
			sceneChildren.indexOf(nodesLayer!),
		);

		const outline = backdropSvg?.querySelector<SVGRectElement>(
			'[data-obmind-decoration-id="boundary-1"] .obmind-decoration-outline',
		);
		const pill = overlaySvg?.querySelector<SVGRectElement>(
			'[data-obmind-decoration-id="boundary-1"] .obmind-decoration-boundary-label-bg',
		);
		expect(pill).not.toBeNull();
		expect(outline).not.toBeNull();
		const outlineY = Number(outline?.getAttribute("y"));
		const pillY = Number(pill?.getAttribute("y"));
		const pillHeight = Number(pill?.getAttribute("height"));
		// Pill straddles the top border cleanly and stays above node interior (which starts at outlineY + 16)
		expect(pillY).toBeLessThan(outlineY);
		expect(pillY + pillHeight).toBeLessThan(outlineY + 16);

		renderer.destroy();
	});

	it("selects existing summary/boundary on identical nodeIds instead of creating duplicates", async () => {
		const doc = parseMarkdown(
			["# Phase 1", "## Design", "## Build", "## Launch"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const phase = doc.root.children[0]!;
		const design = phase.children[0]!;
		const build = phase.children[1]!;

		const emitted: MindMapFrontendEvent[] = [];
		const container = createHtmlEl("div");
		document.body.append(container);
		let capturedCallbacks: MindMapRendererCallbacks | undefined;
		const frontend = new BasicMindMapFrontend(
			(event) => {
				emitted.push(event);
			},
			{
				create: (callbacks) => {
					capturedCallbacks = callbacks;
					return new DomSvgMindMapRenderer(callbacks);
				},
			},
			() => undefined,
		);
		frontend.mount(container);

		const frame: MindMapFrontendFrame = {
			language: "en",
			document: {
				status: "ready",
				source: {
					path: "Plan.md",
					basename: "Plan",
					name: "Plan.md",
					extension: "md",
				},
				document: doc,
			},
			appearanceMode: "system",
			colorScheme: "light",
			presentation: {
				...createDefaultMindMapPresentation("left-to-right"),
				decorations: [
					{
						id: "boundary-1",
						kind: "boundary",
						nodeIds: [design.id],
						label: "Existing Group",
					},
					{
						id: "summary-1",
						kind: "summary",
						nodeIds: [design.id],
						text: "Existing Summary",
					},
				],
			},
			capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
			presentationHistoryAvailability: {
				hasUndoEntry: false,
				hasRedoEntry: false,
				undoAction: null,
				redoAction: null,
			},
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedNodeIds: new Set([design.id]),
				primarySelectedNodeId: design.id,
			},
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
			interactionMode: "edit",
		};
		frontend.update(frame);
		emitted.length = 0;

		capturedCallbacks?.interaction({
			type: "decoration-quick-create",
			kind: "summary",
			nodeIds: [design.id],
		});
		capturedCallbacks?.interaction({
			type: "decoration-quick-create",
			kind: "boundary",
			nodeIds: [design.id],
		});

		await vi.waitFor(() => {
			expect(emitted).toContainEqual({
				type: "select-decoration",
				decorationId: "summary-1",
			});
			expect(emitted).toContainEqual({
				type: "select-decoration",
				decorationId: "boundary-1",
			});
		});
		expect(
			emitted.some((event) => event.type === "apply-presentation-patch"),
		).toBe(false);

		// Creating a summary on a broader subset still creates a new summary
		capturedCallbacks?.interaction({
			type: "decoration-quick-create",
			kind: "summary",
			nodeIds: [design.id, build.id],
		});
		await vi.waitFor(() => {
			expect(
				emitted.some(
					(event) =>
						event.type === "apply-presentation-patch" &&
						event.patch.decorations?.some((item) => item.id === "summary-2"),
				),
			).toBe(true);
		});

		frontend.destroy();
	});

	it("dismisses floating decoration toolbar on blank-canvas and outside pointerdown for both boundary and summary", () => {
		const doc = parseMarkdown(
			["# Phase 1", "## Design", "## Build"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const phase = doc.root.children[0]!;
		const design = phase.children[0]!;

		const events: MindMapInteractionEvent[] = [];
		const container = createHtmlEl("div");
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => {
				events.push(event);
			},
		});
		renderer.mount(container);

		const presentation = {
			...createDefaultMindMapPresentation("left-to-right"),
			decorations: [
				{
					id: "boundary-1",
					kind: "boundary" as const,
					nodeIds: [design.id],
					label: "Group",
				},
				{
					id: "summary-1",
					kind: "summary" as const,
					nodeIds: [design.id],
					text: "Summary",
				},
			],
		};
		const baseRenderInput = {
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en" as const,
			colorScheme: "light" as const,
			presentation,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: true,
				hasCopiedNodeStyle: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};

		// 1. Boundary toolbar stays open on inside click, closes on blank canvas click
		renderer.render({
			...baseRenderInput,
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedDecorationId: "boundary-1",
			},
		});
		const toolbar1 = container.querySelector<HTMLElement>(
			".obmind-decoration-toolbar",
		);
		expect(toolbar1).not.toBeNull();
		toolbar1?.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				cancelable: true,
				isPrimary: true,
				button: 0,
				pointerType: "mouse",
			}),
		);
		expect(container.querySelector(".obmind-decoration-toolbar")).not.toBeNull();

		events.length = 0;
		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		)!;
		surface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				cancelable: true,
				isPrimary: true,
				button: 0,
				pointerId: 1,
				pointerType: "mouse",
			}),
		);
		expect(container.querySelector(".obmind-decoration-toolbar")).toBeNull();
		expect(events).toContainEqual({
			type: "decoration-select",
			decorationId: null,
		});
		surface.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				cancelable: true,
				isPrimary: true,
				button: 0,
				pointerId: 1,
				pointerType: "mouse",
			}),
		);
		expect(events).toContainEqual({
			type: "nodes-select",
			mode: "replace",
			nodeIds: [],
			primaryNodeId: null,
		});

		// 2. Summary toolbar in inline-editing mode closes on outside pointerdown too
		renderer.render({
			...baseRenderInput,
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedDecorationId: "summary-1",
			},
		});
		const summaryGroup = container.querySelector<SVGGElement>(
			'[data-obmind-decoration-id="summary-1"]',
		)!;
		summaryGroup.dispatchEvent(
			new MouseEvent("dblclick", { bubbles: true, cancelable: true }),
		);
		expect(
			container.querySelector(".obmind-decoration-inline-input"),
		).not.toBeNull();

		const outsideEl = createHtmlEl("div");
		document.body.append(outsideEl);
		events.length = 0;
		outsideEl.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				cancelable: true,
				isPrimary: true,
				button: 0,
				pointerType: "mouse",
			}),
		);
		expect(container.querySelector(".obmind-decoration-toolbar")).toBeNull();
		expect(events).toContainEqual({
			type: "decoration-select",
			decorationId: null,
		});

		renderer.destroy();
	});

	it("toggles boundary group with Ctrl/Cmd+G and branch summary with Ctrl/Cmd+] while respecting input and slideshow guards", async () => {
		const doc = parseMarkdown(
			["# Phase 1", "## Design", "## Build"].join("\n"),
			"Plan.md",
			"Plan",
		);
		const phase = doc.root.children[0]!;
		const design = phase.children[0]!;

		const emitted: MindMapFrontendEvent[] = [];
		const container = createHtmlEl("div");
		document.body.append(container);
		const frontend = new BasicMindMapFrontend(
			(event) => {
				emitted.push(event);
			},
			undefined,
			() => undefined,
		);
		frontend.mount(container);
		frontend.execute({ type: "set-view-active", active: true });

		const makeFrame = (
			decorations: MindMapFrontendFrame["presentation"]["decorations"],
			selectedDecorationId: string | null = null,
			interactionMode: "edit" | "slideshow" = "edit",
		): MindMapFrontendFrame => ({
			language: "en",
			document: {
				status: "ready",
				source: {
					path: "Plan.md",
					basename: "Plan",
					name: "Plan.md",
					extension: "md",
				},
				document: doc,
			},
			appearanceMode: "system",
			colorScheme: "light",
			presentation: {
				...createDefaultMindMapPresentation("left-to-right"),
				decorations,
			},
			capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
			presentationHistoryAvailability: {
				hasUndoEntry: false,
				hasRedoEntry: false,
				undoAction: null,
				redoAction: null,
			},
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedNodeIds: new Set([design.id]),
				primarySelectedNodeId: design.id,
				selectedDecorationId,
			},
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
			interactionMode,
		});

		// 1. Ctrl+G creates boundary when none exists for selected node
		frontend.update(makeFrame([]));
		emitted.length = 0;
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "g", ctrlKey: true },
			}),
		).toBe(true);
		await vi.waitFor(() => {
			expect(emitted).toContainEqual(
				expect.objectContaining({
					type: "apply-presentation-patch",
					patch: {
						decorations: [
							expect.objectContaining({
								kind: "boundary",
								nodeIds: [design.id],
							}),
						],
					},
				}),
			);
		});

		// 2. Ctrl+G again while same nodes are selected removes the boundary (ungroup)
		const withBoundary: MindMapFrontendFrame["presentation"]["decorations"] = [
			{ id: "boundary-1", kind: "boundary", nodeIds: [design.id] },
		];
		frontend.update(makeFrame(withBoundary));
		emitted.length = 0;
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "G", metaKey: true },
			}),
		).toBe(true);
		await vi.waitFor(() => {
			expect(emitted).toContainEqual(
				expect.objectContaining({
					type: "apply-presentation-patch",
					patch: { decorations: [] },
				}),
			);
		});

		// 3. Ctrl+G also ungroups when the boundary itself is selected (even with no nodes selected)
		const boundarySelectedFrame = makeFrame(withBoundary, "boundary-1");
		frontend.update({
			...boundarySelectedFrame,
			interaction: {
				...boundarySelectedFrame.interaction,
				selectedNodeIds: new Set(),
				primarySelectedNodeId: null,
			},
		});
		emitted.length = 0;
		expect(frontend.execute({ type: "toggle-boundary-group" })).toBe(true);
		await vi.waitFor(() => {
			expect(emitted).toContainEqual(
				expect.objectContaining({
					type: "apply-presentation-patch",
					patch: { decorations: [] },
				}),
			);
		});

		// 4. Ctrl+] (and Chinese IME 】) toggles summary creation and removal
		frontend.update(makeFrame([]));
		emitted.length = 0;
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "]", ctrlKey: true },
			}),
		).toBe(true);
		await vi.waitFor(() => {
			expect(emitted).toContainEqual(
				expect.objectContaining({
					type: "apply-presentation-patch",
					patch: {
						decorations: [
							expect.objectContaining({
								kind: "summary",
								nodeIds: [design.id],
							}),
						],
					},
				}),
			);
		});

		frontend.update(
			makeFrame([{ id: "summary-1", kind: "summary", nodeIds: [design.id], text: "Summary" }]),
		);
		emitted.length = 0;
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "】", ctrlKey: true },
			}),
		).toBe(true);
		await vi.waitFor(() => {
			expect(emitted).toContainEqual(
				expect.objectContaining({
					type: "apply-presentation-patch",
					patch: { decorations: [] },
				}),
			);
		});

		// 5. Does not trigger while focused inside an <input> or during slideshow read-only mode
		const input = createHtmlEl("input");
		container.append(input);
		input.focus();
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "g", ctrlKey: true },
			}),
		).toBe(false);
		input.remove();

		frontend.update(makeFrame([], null, "slideshow"));
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "g", ctrlKey: true },
			}),
		).toBe(false);
		expect(frontend.execute({ type: "toggle-branch-summary" })).toBe(false);

		// 6. Shortcuts Help lists Ctrl/Cmd + G and Ctrl/Cmd + ]
		frontend.update(makeFrame([]));
		frontend.execute({ type: "toggle-shortcuts-help" });
		const panelText =
			container.querySelector(".obmind-shortcuts-panel")?.textContent ?? "";
		expect(panelText).toContain("Ctrl/Cmd + G");
		expect(panelText).toContain("Ctrl/Cmd + ]");

		frontend.destroy();
	});
});
