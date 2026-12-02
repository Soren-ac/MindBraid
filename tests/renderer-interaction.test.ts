// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	literalColor,
	type MindMapInteractionEvent,
	type MindMapNodePresentation,
} from "../src/presentation/presentation";
import {
	DomSvgMindMapRenderer,
	type MindMapRenderInput,
} from "../src/ui/renderer";
import { resolveMindMapSlideshowMotionPolicy } from "../src/slideshow/motion-policy";

afterEach(() => {
	document.body.replaceChildren();
});

describe("DOM/SVG renderer slideshow transitions", () => {
	it("animates a newly revealed child and connector from its parent", async () => {
		const mindMap = parseMarkdown("# Parent\n## Child", "Map.md", "Map");
		const parent = mindMap.root.children[0];
		const child = parent?.children[0];
		if (parent === undefined || child === undefined) {
			throw new Error("Expected reveal fixture nodes.");
		}
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({ interaction: () => undefined });
		renderer.mount(container);
		const base = {
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN" as const,
			colorScheme: "dark" as const,
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			interactionMode: "slideshow" as const,
			slideshowMotion: resolveMindMapSlideshowMotionPolicy({
				prefersReducedMotion: false,
				childRevealDurationMs: 180,
			}),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render({
			...base,
			root: { ...parent, children: [] },
		});
		renderer.render({ ...base, root: parent });

		const childElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${child.id}"]`,
		);
		const edge = container.querySelector<SVGElement>(
			`[data-obmind-edge-id]`,
		);
		expect(childElement?.classList.contains("obmind-node-layout-animated")).toBe(
			true,
		);
		expect(childElement?.classList.contains("obmind-node-layout-entering")).toBe(
			true,
		);
		expect(edge?.classList.contains("obmind-edge-reveal")).toBe(true);

		await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
		expect(childElement?.classList.contains("obmind-node-layout-entering")).toBe(
			false,
		);
		renderer.destroy();
	});

	it("skips reveal classes for reduced motion", () => {
		const mindMap = parseMarkdown("# Parent\n## Child", "Map.md", "Map");
		const parent = mindMap.root.children[0];
		if (parent === undefined) {
			throw new Error("Expected reduced-motion fixture.");
		}
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({ interaction: () => undefined });
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: parent,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN",
			colorScheme: "dark",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			interactionMode: "slideshow",
			slideshowMotion: resolveMindMapSlideshowMotionPolicy({
				prefersReducedMotion: true,
			}),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});
		expect(container.querySelector(".obmind-node-layout-animated")).toBeNull();
		expect(container.querySelector(".obmind-edge-reveal")).toBeNull();
		renderer.destroy();
	});
});

describe("DOM/SVG renderer canvas focus", () => {
	it("routes Space only to the active renderer when an old tab retains focus", () => {
		const mindMap = parseMarkdown("# Topic", "Map.md", "Map");
		const topic = mindMap.root.children[0];
		if (topic === undefined) {
			throw new Error("Renderer fixture is missing its topic node.");
		}
		const input = {
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN" as const,
			colorScheme: "dark" as const,
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		const firstContainer = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		const secondContainer = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(firstContainer, secondContainer);
		const firstRenderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		const secondInteractions: MindMapInteractionEvent[] = [];
		const secondRenderer = new DomSvgMindMapRenderer({
			interaction: (event) => secondInteractions.push(event),
		});
		firstRenderer.mount(firstContainer);
		secondRenderer.mount(secondContainer);
		firstRenderer.render(input);
		secondRenderer.render(input);
		firstRenderer.setViewActive(false);
		secondRenderer.setViewActive(true);

		const firstTopicButton = firstContainer.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-content`,
		);
		const secondTopicButton = secondContainer.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-content`,
		);
		const firstSurface = firstContainer.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		const secondSurface = secondContainer.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		if (
			firstTopicButton === null ||
			secondTopicButton === null ||
			firstSurface === null ||
			secondSurface === null
		) {
			throw new Error("Renderer fixture is missing its topics or canvases.");
		}
		const setPointerCapture = vi.fn();
		const releasePointerCapture = vi.fn();
		Object.defineProperties(secondSurface, {
			setPointerCapture: {
				configurable: true,
				value: setPointerCapture,
			},
			releasePointerCapture: {
				configurable: true,
				value: releasePointerCapture,
			},
			hasPointerCapture: {
				configurable: true,
				value: vi.fn(() => true),
			},
		});

		firstTopicButton.focus();
		expect(document.activeElement).toBe(firstTopicButton);
		const spaceDown = new KeyboardEvent("keydown", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		firstTopicButton.dispatchEvent(spaceDown);

		expect(spaceDown.defaultPrevented).toBe(true);
		expect(firstSurface.classList.contains("obmind-renderer-space-pan")).toBe(
			false,
		);
		expect(secondSurface.classList.contains("obmind-renderer-space-pan")).toBe(
			true,
		);

		const spaceUp = new KeyboardEvent("keyup", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		firstTopicButton.dispatchEvent(spaceUp);
		expect(spaceUp.defaultPrevented).toBe(true);
		expect(secondSurface.classList.contains("obmind-renderer-space-pan")).toBe(
			false,
		);

		firstTopicButton.dispatchEvent(
			new KeyboardEvent("keydown", {
				bubbles: true,
				cancelable: true,
				key: " ",
			}),
		);
		expect(secondSurface.classList.contains("obmind-renderer-space-pan")).toBe(
			true,
		);
		secondSurface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: 100,
				clientY: 100,
				isPrimary: true,
				pointerId: 41,
				pointerType: "mouse",
			}),
		);
		expect(secondSurface.classList.contains("obmind-renderer-panning")).toBe(
			true,
		);
		secondRenderer.setViewActive(false);
		expect(secondSurface.classList.contains("obmind-renderer-space-pan")).toBe(
			false,
		);
		expect(secondSurface.classList.contains("obmind-renderer-panning")).toBe(
			false,
		);
		expect(releasePointerCapture).toHaveBeenCalledWith(41);

		secondRenderer.setViewActive(true);
		secondTopicButton.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: 20,
				clientY: 20,
				isPrimary: true,
				pointerId: 42,
				pointerType: "mouse",
			}),
		);
		secondSurface.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				button: 0,
				clientX: 80,
				clientY: 80,
				isPrimary: true,
				pointerId: 42,
				pointerType: "mouse",
			}),
		);
		expect(
			secondSurface.classList.contains("obmind-renderer-node-dragging"),
		).toBe(true);
		secondRenderer.setViewActive(false);
		expect(
			secondSurface.classList.contains("obmind-renderer-node-dragging"),
		).toBe(false);
		secondSurface.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				button: 0,
				clientX: 80,
				clientY: 80,
				isPrimary: true,
				pointerId: 42,
				pointerType: "mouse",
			}),
		);
		expect(
			secondInteractions.some(({ type }) => type === "node-move-request"),
		).toBe(false);

		firstRenderer.destroy();
		secondRenderer.destroy();
	});

	it("moves focus off a cleared topic so Space remains a canvas pan gesture", () => {
		const mindMap = parseMarkdown("# Topic", "Map.md", "Map");
		const topic = mindMap.root.children[0];
		if (topic === undefined) {
			throw new Error("Renderer fixture is missing its topic node.");
		}

		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);

		const selectedInteraction = {
			...createDefaultMindMapInteractionState(),
			selectedNodeIds: new Set([topic.id]),
			primarySelectedNodeId: topic.id,
			selectionAnchorNodeId: topic.id,
			focusedNodeId: topic.id,
		};
		const baseInput = {
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN" as const,
			colorScheme: "dark" as const,
			presentation: createDefaultMindMapPresentation("left-to-right"),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render({ ...baseInput, interaction: selectedInteraction });

		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		const topicButton = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-content`,
		);
		if (surface === null || topicButton === null) {
			throw new Error("Renderer fixture is missing its canvas or topic button.");
		}

		Object.defineProperties(surface, {
			setPointerCapture: { configurable: true, value: vi.fn() },
			releasePointerCapture: { configurable: true, value: vi.fn() },
			hasPointerCapture: {
				configurable: true,
				value: vi.fn(() => false),
			},
		});

		topicButton.focus();
		expect(document.activeElement).toBe(topicButton);

		surface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: 500,
				clientY: 500,
				isPrimary: true,
				pointerId: 17,
				pointerType: "mouse",
			}),
		);
		expect(document.activeElement).toBe(surface);

		surface.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				button: 0,
				clientX: 500,
				clientY: 500,
				isPrimary: true,
				pointerId: 17,
				pointerType: "mouse",
			}),
		);
		renderer.render({
			...baseInput,
			interaction: createDefaultMindMapInteractionState(),
		});
		interactions.length = 0;

		// Electron can retain or restore the old button as the native keyboard
		// target even though the renderer moved focus and cleared logical state.
		// Recreate that host behavior: canvas ownership must still win.
		topicButton.focus();
		expect(document.activeElement).toBe(topicButton);

		const spaceDown = new KeyboardEvent("keydown", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		topicButton.dispatchEvent(spaceDown);

		expect(spaceDown.defaultPrevented).toBe(true);
		expect(surface.classList.contains("obmind-renderer-space-pan")).toBe(true);
		expect(interactions.some(({ type }) => type === "node-select")).toBe(false);

		surface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: 500,
				clientY: 500,
				isPrimary: true,
				pointerId: 31,
				pointerType: "mouse",
			}),
		);
		expect(surface.classList.contains("obmind-renderer-panning")).toBe(true);
		surface.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				button: 0,
				clientX: 540,
				clientY: 525,
				isPrimary: true,
				pointerId: 31,
				pointerType: "mouse",
			}),
		);
		surface.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				button: 0,
				clientX: 540,
				clientY: 525,
				isPrimary: true,
				pointerId: 31,
				pointerType: "mouse",
			}),
		);
		expect(surface.classList.contains("obmind-renderer-panning")).toBe(false);
		expect(interactions.some(({ type }) => type === "node-select")).toBe(false);

		const spaceUp = new KeyboardEvent("keyup", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		topicButton.dispatchEvent(spaceUp);
		expect(spaceUp.defaultPrevented).toBe(true);
		expect(surface.classList.contains("obmind-renderer-space-pan")).toBe(false);

		renderer.destroy();
	});

	it("keeps Space as an edit shortcut after an explicit node interaction", () => {
		const mindMap = parseMarkdown("# Topic", "Map.md", "Map");
		const topic = mindMap.root.children[0];
		if (topic === undefined) {
			throw new Error("Renderer fixture is missing its topic node.");
		}

		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		const interaction = {
			...createDefaultMindMapInteractionState(),
			selectedNodeIds: new Set([topic.id]),
			primarySelectedNodeId: topic.id,
			selectionAnchorNodeId: topic.id,
			focusedNodeId: topic.id,
		};
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN",
			colorScheme: "dark",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const topicButton = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-content`,
		);
		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		if (surface === null || topicButton === null) {
			throw new Error("Renderer fixture is missing its canvas or topic button.");
		}

		// Pointer ownership marks this as an intentional node keyboard context.
		topicButton.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				isPrimary: true,
				pointerId: 23,
				pointerType: "mouse",
			}),
		);
		topicButton.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				button: 0,
				isPrimary: true,
				pointerId: 23,
				pointerType: "mouse",
			}),
		);
		topicButton.focus();
		const spaceDown = new KeyboardEvent("keydown", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		topicButton.dispatchEvent(spaceDown);

		expect(container.querySelector(".obmind-node-editor")).not.toBeNull();
		expect(surface.classList.contains("obmind-renderer-space-pan")).toBe(false);

		renderer.destroy();
	});

	it("does not steal Space from host text controls outside the canvas", () => {
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		const input = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"input",
		) as HTMLInputElement;
		document.body.append(container, input);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);
		renderer.setViewActive(true);

		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		if (surface === null) {
			throw new Error("Renderer fixture is missing its canvas.");
		}
		input.focus();
		const spaceDown = new KeyboardEvent("keydown", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		input.dispatchEvent(spaceDown);

		expect(spaceDown.defaultPrevented).toBe(false);
		expect(surface.classList.contains("obmind-renderer-space-pan")).toBe(false);

		renderer.destroy();
	});

	it("does not turn Space on a focused task checkbox into canvas panning", () => {
		const mindMap = parseMarkdown("- [ ] Task", "Map.md", "Map");
		const task = mindMap.root.children[0];
		if (task === undefined) {
			throw new Error("Renderer fixture is missing its task node.");
		}
		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN",
			colorScheme: "dark",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		const taskCheckbox = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${task.id}"] .obmind-node-task-checkbox`,
		);
		if (surface === null || taskCheckbox === null) {
			throw new Error("Renderer fixture is missing its task checkbox.");
		}

		taskCheckbox.focus();
		const spaceDown = new KeyboardEvent("keydown", {
			bubbles: true,
			cancelable: true,
			key: " ",
		});
		taskCheckbox.dispatchEvent(spaceDown);

		expect(spaceDown.defaultPrevented).toBe(false);
		expect(surface.classList.contains("obmind-renderer-space-pan")).toBe(false);
		taskCheckbox.click();
		expect(interactions).toContainEqual(
			expect.objectContaining({
				type: "node-task-toggle",
				nodeId: task.id,
			}),
		);
		expect(interactions).not.toContainEqual(
			expect.objectContaining({ type: "node-focus" }),
		);
		expect(interactions).not.toContainEqual(
			expect.objectContaining({ type: "viewport-change" }),
		);

		renderer.destroy();
	});

	it("keeps slideshow frames read-only while retaining canvas navigation", () => {
		const mindMap = parseMarkdown(
			"# Topic [Plan](Plan.md)\n## Child\n- [ ] Task",
			"Map.md",
			"Map",
		);
		const topic = mindMap.root.children[0];
		const child = topic?.children[0];
		const task = child?.children[0];
		if (topic === undefined || child === undefined || task === undefined) {
			throw new Error("Renderer fixture is missing slideshow nodes.");
		}

		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN",
			interactionMode: "slideshow",
			colorScheme: "dark",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		const topicButton = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-content`,
		);
		const taskCheckbox = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${task.id}"] .obmind-node-task-checkbox`,
		);
		const toggleButton = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-toggle`,
		);
		const linkButton = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-link`,
		);
		if (
			surface === null ||
			topicButton === null ||
			taskCheckbox === null ||
			toggleButton === null ||
			linkButton === null
		) {
			throw new Error("Renderer fixture is missing slideshow controls.");
		}

		expect(surface.dataset.obmindInteractionMode).toBe("slideshow");
		expect(surface.classList.contains("obmind-renderer-slideshow-readonly")).toBe(
			true,
		);
		expect(
			container.querySelector<HTMLElement>(".obmind-renderer-nodes")?.getAttribute(
				"aria-readonly",
			),
		).toBe("true");
		expect(taskCheckbox.disabled).toBe(true);
		expect(renderer.beginNodeEdit(topic.id)).toBe(false);
		expect(container.querySelector(".obmind-node-editor")).toBeNull();

		const mutations = (): MindMapInteractionEvent[] =>
			interactions.filter((event) =>
				[
					"node-activate",
					"node-link-activate",
					"node-toggle",
					"node-task-toggle",
					"node-create-request",
					"node-move-request",
					"node-edit-commit",
					"topic-command-request",
				].includes(event.type),
			);

		for (const [name, target] of [
			["topic", topicButton],
			["task", taskCheckbox],
			["toggle", toggleButton],
			["link", linkButton],
		] as const) {
			const click = new MouseEvent("click", {
				bubbles: true,
				cancelable: true,
			});
			target.dispatchEvent(click);
			if (name !== "task" && name !== "toggle") {
				expect(click.defaultPrevented, name).toBe(true);
			}
		}
		const doubleClick = new MouseEvent("dblclick", {
			bubbles: true,
			cancelable: true,
		});
		topicButton.dispatchEvent(doubleClick);
		expect(doubleClick.defaultPrevented).toBe(true);
		const contextMenu = new MouseEvent("contextmenu", {
			bubbles: true,
			cancelable: true,
			clientX: 30,
			clientY: 30,
		});
		topicButton.dispatchEvent(contextMenu);
		expect(contextMenu.defaultPrevented).toBe(true);
		expect(container.querySelector(".obmind-node-context-menu")).toBeNull();
		expect(mutations()).toHaveLength(0);

		Object.defineProperties(surface, {
			setPointerCapture: { configurable: true, value: vi.fn() },
			releasePointerCapture: { configurable: true, value: vi.fn() },
			hasPointerCapture: {
				configurable: true,
				value: vi.fn(() => false),
			},
		});
		topicButton.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: 20,
				clientY: 20,
				isPrimary: true,
				pointerId: 91,
				pointerType: "mouse",
			}),
		);
		surface.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				button: 0,
				clientX: 180,
				clientY: 180,
				isPrimary: true,
				pointerId: 91,
				pointerType: "mouse",
			}),
		);
		expect(
			surface.classList.contains("obmind-renderer-node-dragging"),
		).toBe(false);
		expect(mutations()).toHaveLength(0);

		// Blank-canvas panning remains available in slideshow mode.
		surface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: 200,
				clientY: 200,
				isPrimary: true,
				pointerId: 92,
				pointerType: "mouse",
			}),
		);
		expect(surface.classList.contains("obmind-renderer-panning")).toBe(true);
		surface.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				button: 0,
				clientX: 220,
				clientY: 220,
				isPrimary: true,
				pointerId: 92,
				pointerType: "mouse",
			}),
		);
		expect(surface.classList.contains("obmind-renderer-panning")).toBe(false);

		renderer.destroy();
	});
});

describe("DOM/SVG renderer wheel gestures", () => {
	function mountWheelFixture(): {
		renderer: DomSvgMindMapRenderer;
		surface: HTMLElement;
		interactions: MindMapInteractionEvent[];
	} {
		const mindMap = parseMarkdown("# Topic", "Map.md", "Map");
		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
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
		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		if (surface === null) {
			throw new Error("Renderer fixture is missing its canvas.");
		}
		Object.defineProperties(surface, {
			clientWidth: { configurable: true, value: 800 },
			clientHeight: { configurable: true, value: 600 },
			getBoundingClientRect: {
				configurable: true,
				value: () => new DOMRect(0, 0, 800, 600),
			},
		});
		return { renderer, surface, interactions };
	}

	/**
	 * happy-dom's `WheelEvent` extends `UIEvent` directly rather than
	 * `MouseEvent`, so its constructor silently drops `ctrlKey`, `shiftKey`,
	 * `clientX`, and `clientY` even though the real DOM spec (and the
	 * ambient TypeScript lib this file compiles against) inherits them from
	 * `MouseEvent`. Layer them onto the instance directly so these tests
	 * exercise the same modifier/pointer-position combinations a real
	 * browser would deliver.
	 */
	function createWheelEvent(init: {
		deltaX?: number;
		deltaY?: number;
		deltaMode?: number;
		ctrlKey?: boolean;
		shiftKey?: boolean;
		clientX?: number;
		clientY?: number;
	}): WheelEvent {
		const event = new WheelEvent("wheel", {
			bubbles: true,
			cancelable: true,
			deltaX: init.deltaX ?? 0,
			deltaY: init.deltaY ?? 0,
			deltaMode: init.deltaMode ?? 0,
		});
		Object.defineProperties(event, {
			ctrlKey: { configurable: true, value: init.ctrlKey ?? false },
			shiftKey: { configurable: true, value: init.shiftKey ?? false },
			clientX: { configurable: true, value: init.clientX ?? 0 },
			clientY: { configurable: true, value: init.clientY ?? 0 },
		});
		return event;
	}

	it("pans on a plain wheel/trackpad scroll instead of zooming", () => {
		const { renderer, surface, interactions } = mountWheelFixture();
		const before = renderer.getViewport();
		if (before === null) {
			throw new Error("Expected an initial viewport.");
		}

		surface.dispatchEvent(
			createWheelEvent({
				deltaX: 12,
				deltaY: 24,
				clientX: 400,
				clientY: 300,
			}),
		);

		const after = renderer.getViewport();
		expect(after).not.toBeNull();
		expect(after?.scale).toBe(before.scale);
		expect(after?.centerX).not.toBe(before.centerX);
		expect(after?.centerY).not.toBe(before.centerY);
		const viewportChanges = interactions.filter(
			(event) => event.type === "viewport-change",
		);
		expect(viewportChanges).toHaveLength(1);
		expect(viewportChanges[0]).toMatchObject({ reason: "pan" });

		renderer.destroy();
	});

	it("zooms on Ctrl/Cmd + wheel or a trackpad pinch gesture", () => {
		const { renderer, surface, interactions } = mountWheelFixture();
		const before = renderer.getViewport();
		if (before === null) {
			throw new Error("Expected an initial viewport.");
		}

		// A trackpad pinch is delivered as a wheel event with ctrlKey forced
		// true by the browser; an explicit Ctrl/Cmd held while scrolling with
		// a plain mouse wheel requests the same zoom intent.
		surface.dispatchEvent(
			createWheelEvent({
				deltaY: -100,
				ctrlKey: true,
				clientX: 400,
				clientY: 300,
			}),
		);

		const after = renderer.getViewport();
		expect(after).not.toBeNull();
		expect(after?.scale).not.toBe(before.scale);
		const viewportChanges = interactions.filter(
			(event) => event.type === "viewport-change",
		);
		expect(viewportChanges).toHaveLength(1);
		expect(viewportChanges[0]).toMatchObject({ reason: "zoom" });

		renderer.destroy();
	});

	it("remaps a plain vertical wheel delta to horizontal pan when Shift is held", () => {
		const { renderer, surface, interactions } = mountWheelFixture();
		const before = renderer.getViewport();
		if (before === null) {
			throw new Error("Expected an initial viewport.");
		}

		surface.dispatchEvent(
			createWheelEvent({
				deltaX: 0,
				deltaY: 40,
				shiftKey: true,
				clientX: 400,
				clientY: 300,
			}),
		);

		const after = renderer.getViewport();
		expect(after).not.toBeNull();
		expect(after?.scale).toBe(before.scale);
		expect(after?.centerY).toBe(before.centerY);
		expect(after?.centerX).not.toBe(before.centerX);
		const viewportChanges = interactions.filter(
			(event) => event.type === "viewport-change",
		);
		expect(viewportChanges[0]).toMatchObject({ reason: "pan" });

		renderer.destroy();
	});
});

describe("DOM/SVG renderer node links", () => {
	it("renders only Vault-local links inside the topic and preserves source indexes", () => {
		const mindMap = parseMarkdown(
			"# [Website](https://example.com) [Plan](Notes/Plan.md) [[Wiki]]",
			"Map.md",
			"Map",
		);
		const topic = mindMap.root.children[0];
		if (topic === undefined) {
			throw new Error("Renderer fixture is missing its linked topic node.");
		}
		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		const presentation = createDefaultMindMapPresentation("left-to-right");
		const nodePresentations: ReadonlyMap<string, MindMapNodePresentation> =
			new Map([
				[
					topic.id,
					{
						paddingInline: 13,
						textColor: literalColor("#112233"),
					},
				],
			]);
		const renderInput: MindMapRenderInput = {
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN" as const,
			colorScheme: "light" as const,
			presentation: {
				...presentation,
				nodes: nodePresentations,
			},
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render(renderInput);

		const nodeElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${topic.id}"]`,
		);
		const linkButtons = Array.from(
			nodeElement?.querySelectorAll<HTMLButtonElement>(
				".obmind-node-link",
			) ?? [],
		);
		expect(linkButtons).toHaveLength(2);
		expect(
			linkButtons.map(({ dataset }) => dataset.obmindNodeLinkIndex),
		).toEqual(["1", "2"]);
		expect(
			linkButtons.every(
				(button) => button.querySelector(".obmind-node-link-icon") !== null,
			),
		).toBe(true);
		expect(nodeElement?.classList.contains("obmind-node-has-links")).toBe(
			true,
		);
		expect(
			nodeElement?.style.getPropertyValue("--obmind-node-link-reserve"),
		).toBe("42px");
		expect(
			nodeElement?.style.getPropertyValue("--obmind-node-link-color"),
		).toBe("#112233");
		expect(
			nodeElement?.style.getPropertyValue("--obmind-node-link-inset"),
		).toBe("13px");
		expect(
			nodeElement?.style.getPropertyValue(
				"--obmind-node-link-control-size",
			),
		).toBe("18px");
		expect(
			nodeElement?.style.getPropertyValue(
				"--obmind-node-link-control-gap",
			),
		).toBe("2px");
		expect(
			nodeElement?.style.getPropertyValue("--obmind-node-link-label-gap"),
		).toBe("4px");

		linkButtons[0]?.click();
		expect(interactions).toContainEqual({
			type: "node-link-activate",
			nodeId: topic.id,
			linkIndex: 1,
		});
		expect(
			interactions.some(
				(event) =>
					event.type === "node-link-activate" && event.linkIndex === 0,
			),
		).toBe(false);

		expect(renderer.beginNodeEdit(topic.id)).toBe(true);
		expect(nodeElement?.classList.contains("obmind-node-editing")).toBe(true);
		renderer.render({
			...renderInput,
			interaction: {
				...renderInput.interaction,
				hoveredNodeId: topic.id,
			},
		});
		const links = nodeElement?.querySelector<HTMLElement>(
			".obmind-node-links",
		);
		expect(links?.hidden).toBe(false);
		expect(nodeElement?.classList.contains("obmind-node-has-links")).toBe(
			true,
		);
		expect(
			nodeElement?.style.getPropertyValue("--obmind-node-link-reserve"),
		).toBe("42px");
		const editor = nodeElement?.querySelector<HTMLTextAreaElement>(
			".obmind-node-editor",
		);
		if (editor === null || editor === undefined) {
			throw new Error("Expected the inline topic editor.");
		}
		editor.value = "";
		editor.dispatchEvent(new Event("input", { bubbles: true }));
		editor.dispatchEvent(
			new KeyboardEvent("keydown", {
				bubbles: true,
				cancelable: true,
				key: "Enter",
			}),
		);
		expect(editor.getAttribute("aria-invalid")).toBe("true");
		expect(
			nodeElement?.classList.contains("obmind-node-edit-invalid"),
		).toBe(true);
		editor.value = topic.text;
		editor.dispatchEvent(new Event("input", { bubbles: true }));
		expect(editor.hasAttribute("aria-invalid")).toBe(false);
		expect(
			nodeElement?.classList.contains("obmind-node-edit-invalid"),
		).toBe(false);
		editor?.dispatchEvent(
			new KeyboardEvent("keydown", {
				bubbles: true,
				cancelable: true,
				key: "Escape",
			}),
		);
		expect(nodeElement?.classList.contains("obmind-node-editing")).toBe(
			false,
		);
		expect(links?.hidden).toBe(false);
		expect(nodeElement?.classList.contains("obmind-node-has-links")).toBe(
			true,
		);

		interactions.length = 0;
		links
			?.querySelector<HTMLButtonElement>(
				'[data-obmind-node-link-index="2"]',
			)
			?.click();
		expect(interactions).toContainEqual({
			type: "node-link-activate",
			nodeId: topic.id,
			linkIndex: 2,
		});
		renderer.destroy();
	});

	it("keeps an external-only Markdown link as readable topic text without an action", () => {
		const mindMap = parseMarkdown(
			"# [Website](https://example.com)",
			"Map.md",
			"Map",
		);
		const topic = mindMap.root.children[0];
		if (topic === undefined) {
			throw new Error("Renderer fixture is missing its external-link topic.");
		}
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "zh-CN",
			colorScheme: "dark",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const nodeElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${topic.id}"]`,
		);
		expect(
			nodeElement?.querySelector(".obmind-node-label")?.textContent,
		).toBe("Website");
		expect(nodeElement?.querySelector(".obmind-node-link")).toBeNull();
		expect(nodeElement?.classList.contains("obmind-node-has-links")).toBe(
			false,
		);
		expect(
			nodeElement?.style.getPropertyValue("--obmind-node-link-reserve"),
		).toBe("");

		renderer.destroy();
	});

	it("applies slideshow spatial focus classes and frames focusNodesTransient within maxScale", () => {
		const mindMap = parseMarkdown(
			"# Branch A\n## Child A1\n# Branch B\n## Child B1",
			"Map.md",
			"Map",
		);
		const branchA = mindMap.root.children[0]!;
		const branchB = mindMap.root.children[1]!;
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);

		const renderer = new DomSvgMindMapRenderer({
			interaction: () => undefined,
		});
		renderer.mount(container);
		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		if (surface === null) {
			throw new Error("Expected renderer surface.");
		}
		Object.defineProperties(surface, {
			clientWidth: { configurable: true, value: 1_000 },
			clientHeight: { configurable: true, value: 600 },
			getBoundingClientRect: {
				configurable: true,
				value: () => new DOMRect(0, 0, 1_000, 600),
			},
		});
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "en",
			colorScheme: "dark",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
			slideshowFocus: {
				mode: "spotlight",
				focusedNodeIds: new Set([branchA.id, branchA.children[0]!.id]),
				contextNodeIds: new Set([mindMap.root.id]),
				visibleNodeIds: null,
			},
		});

		const branchAElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${branchA.id}"]`,
		);
		const rootElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${mindMap.root.id}"]`,
		);
		const branchBElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${branchB.id}"]`,
		);
		expect(
			branchAElement?.classList.contains("obmind-node-slideshow-focused"),
		).toBe(true);
		expect(
			rootElement?.classList.contains("obmind-node-slideshow-context"),
		).toBe(true);
		expect(
			branchBElement?.classList.contains("obmind-node-slideshow-dimmed"),
		).toBe(true);

		const focusedEdge = container.querySelector<SVGPathElement>(
			`[data-obmind-edge-from="${branchA.id}"]`,
		);
		const dimmedEdge = container.querySelector<SVGPathElement>(
			`[data-obmind-edge-to="${branchB.id}"]`,
		);
		expect(
			focusedEdge?.classList.contains("obmind-edge-slideshow-focused"),
		).toBe(true);
		expect(
			dimmedEdge?.classList.contains("obmind-edge-slideshow-dimmed"),
		).toBe(true);

		renderer.focusNodesTransient([branchA.id], { maxScale: 1.45 });
		const viewport = renderer.getViewport();
		expect(viewport).not.toBeNull();
		expect(viewport?.scale ?? 0).toBeLessThanOrEqual(1.45);
		renderer.destroy();
	});

	it("tracks live marquee preview classes on intersected topics until release or cancel", () => {
		const mindMap = parseMarkdown(
			"# Root\n## First Topic\n## Second Topic",
			"Map.md",
			"Map",
		);
		const first = mindMap.root.children[0];
		if (first === undefined) {
			throw new Error("Expected first child topic.");
		}
		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);
		renderer.render({
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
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

		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		);
		const firstElement = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${first.id}"]`,
		);
		if (surface === null || firstElement === null) {
			throw new Error("Expected renderer surface and topic element.");
		}
		Object.defineProperties(surface, {
			clientWidth: { configurable: true, value: 1_000 },
			clientHeight: { configurable: true, value: 800 },
			getBoundingClientRect: {
				configurable: true,
				value: () => new DOMRect(0, 0, 1_000, 800),
			},
			setPointerCapture: { configurable: true, value: vi.fn() },
			releasePointerCapture: { configurable: true, value: vi.fn() },
			hasPointerCapture: { configurable: true, value: vi.fn(() => false) },
		});

		const firstX = Number.parseFloat(firstElement.style.left || "0");
		const firstY = Number.parseFloat(firstElement.style.top || "0");
		const firstW = Number.parseFloat(firstElement.style.width || "120");
		const firstH = Number.parseFloat(firstElement.style.height || "40");
		const viewport = renderer.getViewport() ?? {
			centerX: 0,
			centerY: 0,
			scale: 1,
		};
		const tx = 500 - viewport.centerX * viewport.scale;
		const ty = 400 - viewport.centerY * viewport.scale;
		const leftPx = firstX * viewport.scale + tx - 10;
		const topPx = firstY * viewport.scale + ty - 10;
		const rightPx = (firstX + firstW) * viewport.scale + tx + 10;
		const bottomPx = (firstY + firstH) * viewport.scale + ty + 10;

		surface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: leftPx,
				clientY: topPx,
				isPrimary: true,
				pointerId: 77,
				pointerType: "mouse",
			}),
		);
		surface.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				button: 0,
				clientX: rightPx,
				clientY: bottomPx,
				isPrimary: true,
				pointerId: 77,
				pointerType: "mouse",
			}),
		);
		expect(
			firstElement.classList.contains("obmind-node-marquee-preview"),
		).toBe(true);

		surface.dispatchEvent(
			new PointerEvent("pointercancel", {
				bubbles: true,
				button: 0,
				clientX: rightPx,
				clientY: bottomPx,
				isPrimary: true,
				pointerId: 77,
				pointerType: "mouse",
			}),
		);
		expect(
			firstElement.classList.contains("obmind-node-marquee-preview"),
		).toBe(false);
		expect(
			interactions.some((event) => event.type === "nodes-select"),
		).toBe(false);

		surface.dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				button: 0,
				clientX: leftPx,
				clientY: topPx,
				isPrimary: true,
				pointerId: 78,
				pointerType: "mouse",
			}),
		);
		surface.dispatchEvent(
			new PointerEvent("pointermove", {
				bubbles: true,
				button: 0,
				clientX: rightPx,
				clientY: bottomPx,
				isPrimary: true,
				pointerId: 78,
				pointerType: "mouse",
			}),
		);
		expect(
			firstElement.classList.contains("obmind-node-marquee-preview"),
		).toBe(true);
		surface.dispatchEvent(
			new PointerEvent("pointerup", {
				bubbles: true,
				button: 0,
				clientX: rightPx,
				clientY: bottomPx,
				isPrimary: true,
				pointerId: 78,
				pointerType: "mouse",
			}),
		);
		expect(
			firstElement.classList.contains("obmind-node-marquee-preview"),
		).toBe(false);
		const selectEvent = interactions.find(
			(event): event is Extract<MindMapInteractionEvent, { type: "nodes-select" }> =>
				event.type === "nodes-select",
		);
		expect(selectEvent?.nodeIds).toContain(first.id);
		renderer.destroy();
	});

	it("smoothly centers the editing node when beginNodeEdit requests centerViewport", async () => {
		const doc = parseMarkdown(
			`## Alpha
- Leaf One
- Leaf Two
## Beta
- Leaf Three`,
			"CenterEdit.md",
			"CenterEdit",
		);
		const target = doc.root.children[1]!.children[0]!;
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const interactions: MindMapInteractionEvent[] = [];
		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);

		const surface = container.querySelector<HTMLElement>(
			".obmind-renderer-surface",
		)!;
		Object.defineProperty(surface, "clientWidth", { value: 960, configurable: true });
		Object.defineProperty(surface, "clientHeight", { value: 640, configurable: true });

		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: {
				...createDefaultMindMapInteractionState(),
				selectedNodeIds: new Set([target.id]),
				primarySelectedNodeId: target.id,
				focusedNodeId: target.id,
			},
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		expect(renderer.focusNode(target.id)).toBe(true);
		const expectedViewport = renderer.getViewport()!;
		expect(expectedViewport.centerX).not.toBe(-200);

		renderer.setViewport({ centerX: -200, centerY: -150, scale: 1 });
		const beforeCenter = renderer.getViewport()!;

		// Without centerViewport, beginNodeEdit must leave the viewport intact
		expect(renderer.beginNodeEdit(target.id)).toBe(true);
		await new Promise<void>((resolve) =>
			window.requestAnimationFrame(() => resolve()),
		);
		expect(renderer.getViewport()).toEqual(beforeCenter);
		surface
			.querySelector<HTMLTextAreaElement>(".obmind-node-editor")
			?.dispatchEvent(
				new KeyboardEvent("keydown", {
					bubbles: true,
					cancelable: true,
					key: "Escape",
				}),
			);

		const beforeInteractionCount = interactions.length;
		// With centerViewport, beginNodeEdit smoothly glides to center the target node
		expect(
			renderer.beginNodeEdit(target.id, undefined, { centerViewport: true }),
		).toBe(true);

		const deadline = Date.now() + 1_200;
		while (Date.now() < deadline) {
			await new Promise<void>((resolve) => window.setTimeout(resolve, 25));
			const current = renderer.getViewport()!;
			const settled = interactions
				.slice(beforeInteractionCount)
				.some((event) => event.type === "viewport-change");
			if (
				settled &&
				Math.abs(current.centerX - expectedViewport.centerX) < 0.5 &&
				Math.abs(current.centerY - expectedViewport.centerY) < 0.5
			) {
				break;
			}
		}

		const finalViewport = renderer.getViewport()!;
		expect(finalViewport.centerX).toBeCloseTo(expectedViewport.centerX, 0);
		expect(finalViewport.centerY).toBeCloseTo(expectedViewport.centerY, 0);
		expect(finalViewport.scale).toBe(1);
		expect(
			interactions
				.slice(beforeInteractionCount)
				.some((event) => event.type === "viewport-change"),
		).toBe(true);

		renderer.destroy();
		container.remove();
	});

	it("routes Ctrl+Z / Cmd+Z to undo when focus is on a select control while preserving native undo in text inputs", () => {
		const doc = parseMarkdown("- Child A", "SelectUndo.md", "SelectUndo");
		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		const select = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"select",
		) as HTMLSelectElement;
		const input = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"input",
		) as HTMLInputElement;
		document.body.append(container, select, input);

		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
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
				hasUndoEntry: true,
				hasRedoEntry: false,
			},
		});

		select.focus();
		expect(
			renderer.handleKeyboardGesture({
				key: "z",
				ctrlKey: true,
			}),
		).toBe(true);
		expect(interactions).toContainEqual(
			expect.objectContaining({
				type: "topic-command-request",
				command: "undo",
			}),
		);

		interactions.length = 0;
		input.focus();
		expect(
			renderer.handleKeyboardGesture({
				key: "z",
				ctrlKey: true,
			}),
		).toBe(false);
		expect(interactions).toHaveLength(0);

		renderer.destroy();
		container.remove();
		select.remove();
		input.remove();
	});

	it("suppresses hover tooltips, link-hover previews, and node-hover events during slideshow mode", () => {
		const mindMap = parseMarkdown(
			"# Topic [Plan](Plan.md)\n\nAttached note\n\n## Child\n- [ ] Task",
			"Map.md",
			"Map",
		);
		const topic = mindMap.root.children[0]!;
		const child = topic.children[0]!;
		const interactions: MindMapInteractionEvent[] = [];
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);

		const renderer = new DomSvgMindMapRenderer({
			interaction: (event) => interactions.push(event),
		});
		renderer.mount(container);
		renderer.setViewActive(true);

		const baseInput: MindMapRenderInput = {
			root: mindMap.root,
			sourceRevision: mindMap.sourceRevision,
			language: "en",
			interactionMode: "slideshow",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			showTaskProgressRollup: true,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render(baseInput);

		const topicContent = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-content`,
		)!;
		const linkBtn = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-link`,
		)!;
		const noteBtn = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-note-trigger`,
		)!;
		const toggleBtn = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-toggle`,
		)!;
		const taskCheckbox = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${child.children[0]!.id}"] .obmind-node-task-checkbox`,
		)!;
		const rollupChip = container.querySelector<HTMLElement>(
			`[data-obmind-node-id="${child.id}"] .obmind-node-task-rollup`,
		)!;

		expect(topicContent.title).toBe("");
		expect(topicContent.getAttribute("aria-label")).toBeTruthy();
		expect(linkBtn.title).toBe("");
		expect(linkBtn.getAttribute("aria-label")).toBeTruthy();
		expect(noteBtn.title).toBe("");
		expect(toggleBtn.title).toBe("");
		expect(taskCheckbox.title).toBe("");
		expect(rollupChip.title).toBe("");

		linkBtn.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
		topicContent.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
		expect(
			interactions.some(
				(e) => e.type === "node-link-hover" || e.type === "node-hover",
			),
		).toBe(false);

		// Exiting slideshow restores tooltips and hover interactions normally.
		renderer.render({
			...baseInput,
			interactionMode: "edit",
		});
		const restoredLinkBtn = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-link`,
		)!;
		expect(topicContent.title.length).toBeGreaterThan(0);
		expect(restoredLinkBtn.title.length).toBeGreaterThan(0);
		expect(noteBtn.title.length).toBeGreaterThan(0);
		expect(toggleBtn.title.length).toBeGreaterThan(0);
		expect(taskCheckbox.title.length).toBeGreaterThan(0);
		expect(rollupChip.title.length).toBeGreaterThan(0);

		restoredLinkBtn.dispatchEvent(
			new PointerEvent("pointerover", { bubbles: true }),
		);
		expect(
			interactions.some((e) => e.type === "node-link-hover"),
		).toBe(true);
		expect(
			interactions.some((e) => e.type === "node-hover"),
		).toBe(true);

		renderer.destroy();
		container.remove();
	});

	it("opens zoomable image lightbox in edit and slideshow modes and read-only body notes in slideshow mode", () => {
		const markdown = [
			"# Presentation Deck",
			"## Topic with Note ![[diagram.png]]",
			"",
			"Body note paragraph.",
			"",
			"```ts",
			"const x = 1;",
			"```",
			"",
			"## Second Slide",
		].join("\n");
		const doc = parseMarkdown(markdown, "Deck.md", "Deck");
		const deckHeading = doc.root.children[0]!;
		const topic = deckHeading.children[0]!;
		const second = deckHeading.children[1]!;

		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);

		const renderer = new DomSvgMindMapRenderer(
			{ interaction: () => undefined },
			{
				richContentAdapter: {
					resolveLocalImageUrl: (_sourcePath, target) =>
						target === "diagram.png" ? "app://local/diagram.png" : null,
				},
			},
		);
		renderer.mount(container);
		renderer.setViewActive(true);

		const editInput: MindMapRenderInput = {
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			interactionMode: "edit",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		};
		renderer.render(editInput);

		// 1. Clicking node image in edit mode opens lightbox mounted inside .obmind-canvas-surface
		const nodeImage = container.querySelector<HTMLImageElement>(
			`[data-obmind-node-id="${topic.id}"] img.obmind-node-image`,
		)!;
		expect(nodeImage).not.toBeNull();
		nodeImage.click();

		const lightbox = container.querySelector<HTMLElement>(
			".obmind-renderer-surface > .obmind-image-lightbox",
		)!;
		expect(lightbox).not.toBeNull();
		const resetBtn = lightbox.querySelector<HTMLButtonElement>(
			'[data-obmind-lightbox-action="reset"]',
		)!;
		expect(resetBtn.textContent).toBe("100%");

		// Zoom in button increments zoom scale
		lightbox
			.querySelector<HTMLButtonElement>('[data-obmind-lightbox-action="zoom-in"]')
			?.click();
		expect(resetBtn.textContent).toBe("125%");
		expect(lightbox.classList.contains("obmind-image-lightbox-zoomed")).toBe(true);

		// Reset button restores 100%
		resetBtn.click();
		expect(resetBtn.textContent).toBe("100%");

		// dismissTransientOverlay closes lightbox
		expect(renderer.dismissTransientOverlay()).toBe(true);
		expect(container.querySelector(".obmind-image-lightbox")).toBeNull();
		expect(renderer.dismissTransientOverlay()).toBe(false);

		// 2. Slideshow mode allows read-only body note popover + image lightbox
		const slideshowInput: MindMapRenderInput = {
			...editInput,
			interactionMode: "slideshow",
			slideshowFocus: {
				mode: "spotlight",
				focusedNodeIds: new Set([topic.id]),
				contextNodeIds: new Set([doc.root.id]),
				visibleNodeIds: null,
			},
		};
		renderer.render(slideshowInput);

		const noteTrigger = container.querySelector<HTMLButtonElement>(
			`[data-obmind-node-id="${topic.id}"] .obmind-node-note-trigger`,
		)!;
		noteTrigger.click();

		const popover = container.querySelector<HTMLElement>(
			".obmind-node-note-popover.obmind-node-note-popover-readonly",
		);
		expect(popover).not.toBeNull();
		expect(
			popover?.querySelector(".obmind-node-note-popover-edit"),
		).toBeNull();
		expect(
			popover?.querySelector(".obmind-node-note-popover-action"),
		).toBeNull();
		expect(
			popover?.querySelector(".obmind-node-note-block-paragraph")?.textContent,
		).toBe("Body note paragraph.");

		// Same-slide presenter re-render (e.g. timer tick) preserves the open popover
		renderer.render({
			...slideshowInput,
			slideshowFocus: {
				mode: "spotlight",
				focusedNodeIds: new Set([topic.id]),
				contextNodeIds: new Set([doc.root.id]),
				visibleNodeIds: null,
			},
		});
		expect(container.querySelector(".obmind-node-note-popover")).toBe(popover);

		// Opening node image in slideshow opens lightbox on top, Escape priority dismisses lightbox then popover
		nodeImage.click();
		expect(container.querySelector(".obmind-image-lightbox")).not.toBeNull();
		expect(renderer.dismissTransientOverlay()).toBe(true);
		expect(container.querySelector(".obmind-image-lightbox")).toBeNull();
		expect(container.querySelector(".obmind-node-note-popover")).not.toBeNull();

		// Changing slide closes popover automatically
		renderer.render({
			...slideshowInput,
			slideshowFocus: {
				mode: "spotlight",
				focusedNodeIds: new Set([second.id]),
				contextNodeIds: new Set([doc.root.id]),
				visibleNodeIds: null,
			},
		});
		expect(container.querySelector(".obmind-node-note-popover")).toBeNull();

		renderer.destroy();
		container.remove();
	});
});
