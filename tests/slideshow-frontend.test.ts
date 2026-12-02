// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
} from "../src/presentation/presentation";
import { createMindMapSlideshowPlan } from "../src/slideshow/slideshow-plan";
import { MindMapSlideshowSession } from "../src/slideshow/slideshow-session";
import { MindMapSlideshowSpeakerSession } from "../src/slideshow/speaker-session";
import type {
	MindMapAuthoredDeckFrame,
	MindMapAuthoredDeckExportFrame,
	MindMapFrontendEvent,
	MindMapFrontendFrame,
	MindMapSlideshowPresenterFrame,
} from "../src/ui/frontend";
import { BasicMindMapFrontend } from "../src/ui/basic-frontend";
import {
	BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION,
} from "../src/application/composition/built-in-composition";
import type {
	MindMapRenderer,
	MindMapRendererFactory,
	MindMapRendererViewportTransitionOptions,
} from "../src/ui/renderer";

const documentModel = parseMarkdown(
	"# Alpha\n## Beta\n- Gamma\n# Delta",
	"Demo.md",
	"Demo",
);

const renderer: MindMapRenderer = {
	mount: () => undefined,
	render: () => undefined,
	fitView: () => undefined,
	getViewport: () => null,
	setViewport: () => true,
	setViewActive: () => undefined,
	focusNode: () => false,
	beginNodeEdit: () => false,
	handleKeyboardGesture: () => false,
	destroy: () => undefined,
};

const rendererFactory: MindMapRendererFactory = {
	create: () => renderer,
};

function createFrame(
	slideshow?: MindMapFrontendFrame["slideshow"],
	options: {
		readonly authoredDecks?: MindMapAuthoredDeckFrame;
		readonly authoredDeckExport?: MindMapAuthoredDeckExportFrame;
		readonly interaction?: MindMapFrontendFrame["interaction"];
		readonly presenter?: MindMapSlideshowPresenterFrame;
	} = {},
): MindMapFrontendFrame {
	return {
		document: {
			status: "ready",
			source: {
				path: "Demo.md",
				basename: "Demo",
				name: "Demo.md",
				extension: "md",
			},
			document: documentModel,
		},
		language: "en",
		appearanceMode: "system",
		colorScheme: "dark",
		presentation: createDefaultMindMapPresentation("left-to-right"),
		interaction: options.interaction ?? createDefaultMindMapInteractionState(),
		interactionMode: slideshow === undefined ? "edit" : "slideshow",
		slideshow,
		presenter: options.presenter,
		authoredDecks: options.authoredDecks,
		authoredDeckExport: options.authoredDeckExport,
		capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
		topicCommandAvailability: {
			hasInternalClipboard: false,
			hasUndoEntry: false,
			hasRedoEntry: false,
		},
		presentationHistoryAvailability: {
			hasUndoEntry: false,
			hasRedoEntry: false,
			undoAction: null,
			redoAction: null,
		},
	};
}

function createDeckExportFrame(
	progress: MindMapAuthoredDeckExportFrame["progress"] = {
		status: "idle",
		deckId: null,
		format: null,
		fileName: null,
		completed: 0,
		total: 0,
		fraction: null,
		error: null,
	},
): MindMapAuthoredDeckExportFrame {
	return {
		capabilities: {
			formats: ["pdf", "png-sequence", "jpeg-sequence", "webm"],
			supportsWebm: true,
			maxSlides: 256,
			defaultFramesPerSecond: 30,
		},
		progress,
	};
}

function createPresenterFrame(
	overrides: Partial<
		Omit<MindMapSlideshowPresenterFrame, "speaker" | "currentPage" | "nextPage" | "pages" | "visuals">
	> & {
		readonly speaker?: MindMapSlideshowPresenterFrame["speaker"];
		readonly panel?: MindMapSlideshowPresenterFrame["panel"];
		readonly fullscreen?: boolean;
	} = {},
): MindMapSlideshowPresenterFrame {
	const plan = createMindMapSlideshowPlan(documentModel);
	const speakerSession = new MindMapSlideshowSpeakerSession();
	const speaker =
		overrides.speaker ??
		speakerSession.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 8_000 },
		});
	const pages = plan.steps.map((step, index) => ({
		id: step.id,
		index,
		title: index === 0 ? "Project overview" : `Topic ${String(index)}`,
		notes: index === 0 ? "Open with the map context." : `Notes for ${step.id}.`,
	}));
	return {
		speaker,
		fullscreen: overrides.fullscreen ?? false,
		panel: overrides.panel ?? "speaker",
		...(overrides.quickRouteStrategy === undefined
			? {}
			: { quickRouteStrategy: overrides.quickRouteStrategy }),
		...(overrides.breadcrumbs === undefined
			? {}
			: { breadcrumbs: [...overrides.breadcrumbs] }),
		...(overrides.hasCurrentPageNotes === undefined
			? {}
			: { hasCurrentPageNotes: overrides.hasCurrentPageNotes }),
		...(overrides.stage === undefined ? {} : { stage: { ...overrides.stage } }),
		currentPage: pages[speaker.currentStepIndex] ?? null,
		nextPage: pages[speaker.currentStepIndex + 1] ?? null,
		pages,
		visuals: {
			spotlightCenter: { x: 0.35, y: 0.6 },
			spotlightRadiusPx: 128,
			laserPointerPosition: { x: 0.4, y: 0.55 },
		},
	};
}

function createDeckFrame(): MindMapAuthoredDeckFrame {
	const alpha = documentModel.root.children[0];
	const beta = alpha?.children[0];
	if (alpha === undefined || beta === undefined) {
		throw new Error("Deck fixture needs two topics.");
	}
	return {
		storeRevision: 19,
		decks: [
			{
				id: "deck-product",
				revision: 7,
				title: "Product story",
				aspectRatio: "16:9",
				chromeTheme: "minimal",
				transition: "fade",
				slides: [
					{
						id: "slide-overview",
						revision: 3,
						kind: "overview",
						title: "",
						notes: "Open with the big picture.",
						targetNodeIds: [],
						targetLabel: "Demo",
						status: "attached",
						visibleDepth: null,
						ancestorContextDepth: 0,
						progressiveReveal: {
							mode: "all",
							initialVisibleDepth: 0,
							depthIncrement: 1,
						},
						camera: { padding: 48, alignment: "center" },
						durationMs: null,
					},
					{
						id: "slide-topic",
						revision: 4,
						kind: "topic",
						title: "Alpha focus",
						notes: "Introduce the core idea.",
						targetNodeIds: [alpha.id],
						targetLabel: alpha.text,
						status: "attached",
						visibleDepth: 2,
						ancestorContextDepth: 1,
						progressiveReveal: {
							mode: "by-layer",
							initialVisibleDepth: 1,
							depthIncrement: 1,
						},
						camera: { padding: 36, alignment: "top-right" },
						durationMs: 3_000,
					},
				],
			},
		],
		selectedDeckId: "deck-product",
		selectedSlideId: "slide-topic",
		history: { hasUndoEntry: true, hasRedoEntry: true },
	};
}

function createSelectedDeckInteraction(): MindMapFrontendFrame["interaction"] {
	const alpha = documentModel.root.children[0];
	if (alpha === undefined) {
		throw new Error("Deck fixture needs a selected topic.");
	}
	const baseline = createDefaultMindMapInteractionState();
	return {
		...baseline,
		selectedNodeIds: new Set([alpha.id]),
		primarySelectedNodeId: alpha.id,
		selectionAnchorNodeId: alpha.id,
	};
}

async function settle(): Promise<void> {
	await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
}

afterEach(() => {
	document.body.replaceChildren();
});

describe("BasicMindMapFrontend slideshow controls", () => {
	it("fits each generated presentation step without persisting its viewport", () => {
		const fitViewTransient = vi.fn<
			(options?: MindMapRendererViewportTransitionOptions) => void
		>();
		const localRenderer: MindMapRenderer = {
			...renderer,
			fitViewTransient,
		};
		const frontend = new BasicMindMapFrontend(
			() => undefined,
			{ create: () => localRenderer },
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		frontend.update(createFrame());
		fitViewTransient.mockClear();

		const session = new MindMapSlideshowSession();
		const plan = createMindMapSlideshowPlan(documentModel);
		frontend.update(
			createFrame(
				session.start(plan, {
					interaction: createDefaultMindMapInteractionState(),
				}),
			),
		);
		expect(fitViewTransient).toHaveBeenCalledTimes(1);

		session.next({
			path: "Demo.md",
			revision: documentModel.sourceRevision,
		});
		frontend.update(createFrame(session.getState()));
		expect(fitViewTransient).toHaveBeenCalledTimes(2);
		frontend.destroy();
	});

	it("applies authored stage, camera, and no-motion transition settings", () => {
		const fitViewTransient = vi.fn<
			(options?: MindMapRendererViewportTransitionOptions) => void
		>();
		const localRenderer: MindMapRenderer = {
			...renderer,
			fitViewTransient,
		};
		const frontend = new BasicMindMapFrontend(
			() => undefined,
			{ create: () => localRenderer },
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const body = document.querySelector<HTMLElement>(".obmind-body");
		if (body === null) {
			throw new Error("Expected the mind-map body.");
		}
		Object.defineProperties(body, {
			clientWidth: { configurable: true, value: 1_000 },
			clientHeight: { configurable: true, value: 700 },
		});

		const plan = createMindMapSlideshowPlan(documentModel);
		const route = new MindMapSlideshowSession().start(plan, {
			interaction: createDefaultMindMapInteractionState(),
		});
		const basePresenter = createPresenterFrame({
			stage: { aspectRatio: "16:9", chromeTheme: "dark" },
		});
		const pages = basePresenter.pages.map((page) => ({
			...page,
			camera: { padding: 72, alignment: "top-right" as const },
			transition: "none" as const,
		}));
		frontend.update(
			createFrame(route, {
				presenter: {
					...basePresenter,
					currentPage: pages[0] ?? null,
					nextPage: pages[1] ?? null,
					pages,
				},
			}),
		);

		const root = document.querySelector<HTMLElement>(".obmind-frontend");
		const canvas = document.querySelector<HTMLElement>(".obmind-canvas");
		expect(root?.dataset.obmindPresenterAspectRatio).toBe("16:9");
		expect(root?.dataset.obmindPresenterChrome).toBe("dark");
		expect(root?.classList.contains("obmind-presenter-fixed-stage")).toBe(true);
		expect(canvas?.style.width).toBe("952px");
		expect(canvas?.style.height).not.toBe("");
		const cameraOptions = fitViewTransient.mock.lastCall?.[0];
		expect(cameraOptions?.padding).toBe(72);
		expect(cameraOptions?.alignment).toBe("top-right");
		expect(cameraOptions?.motion?.prefersReducedMotion).toBe(true);
		expect(
			canvas?.classList.contains("obmind-presenter-page-transition-fade"),
		).toBe(false);
		frontend.destroy();
	});

	it("starts a route from the toolbar and emits navigation controls", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		frontend.update(createFrame());

		const start = document.querySelector<HTMLButtonElement>(
			".obmind-slideshow-start-button",
		);
		expect(start).not.toBeNull();
		start?.click();
		await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
		expect(events.some((event) => event.type === "start-slideshow")).toBe(true);

		const session = new MindMapSlideshowSession();
		const plan = createMindMapSlideshowPlan(documentModel);
		const active = session.start(plan, {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update(createFrame(active));

		expect(
			document.querySelector<HTMLElement>(".obmind-slideshow-controls")?.hidden,
		).toBe(false);
		document
			.querySelector<HTMLButtonElement>(".obmind-slideshow-next-button")
		?.click();
		await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
		expect(
			events.some(
				(event) =>
					event.type === "slideshow-control" && event.action === "next",
			),
		).toBe(true);
		frontend.destroy();
	});

	it("maps keyboard route shortcuts and shows stale state", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const session = new MindMapSlideshowSession();
		const active = session.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update(createFrame(active));

		const root = document.querySelector<HTMLElement>(".obmind-frontend");
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
		);
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
		);
		await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
		expect(
			events.some(
				(event) =>
					event.type === "slideshow-control" && event.action === "next",
			),
		).toBe(true);
		expect(
			events.some(
				(event) =>
					event.type === "slideshow-control" && event.action === "exit",
			),
		).toBe(true);
		const eventCountBeforeInactiveKey = events.length;
		frontend.execute({ type: "set-view-active", active: false });
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
		);
		await Promise.resolve();
		expect(events).toHaveLength(eventCountBeforeInactiveKey);

		const stale = session.markSourceStale();
		frontend.update(createFrame(stale));
		expect(
			document.querySelector<HTMLElement>(".obmind-slideshow-status")?.textContent,
		).toContain("out of date");
		frontend.destroy();
	});

	it("keeps the settings sidebar out of the tab sequence during playback", () => {
		const frontend = new BasicMindMapFrontend(
			() => undefined,
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		frontend.update(createFrame());

		const sidebar = document.querySelector<HTMLElement>(".obmind-sidebar");
		const toggle = document.querySelector<HTMLButtonElement>(
			'button[aria-label="Toggle settings panel"]',
		);
		const search = document.querySelector<HTMLInputElement>(
			".obmind-toolbar-search-input",
		);
		if (sidebar === null || toggle === null || search === null) {
			throw new Error("Expected settings sidebar controls.");
		}
		toggle.click();
		expect(sidebar.inert).toBe(false);
		expect(search.disabled).toBe(false);

		const session = new MindMapSlideshowSession();
		const active = session.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update(createFrame(active));
		expect(sidebar.inert).toBe(true);
		expect(sidebar.getAttribute("aria-hidden")).toBe("true");
		expect(search.disabled).toBe(true);
		expect(toggle.disabled).toBe(true);

		// The pre-presentation chrome state must stay intact; a disabled control
		// cannot close or reopen the sidebar while its contents are inert.
		toggle.click();
		toggle.click();
		expect(sidebar.inert).toBe(true);
		expect(
			document
				.querySelector<HTMLElement>(".obmind-frontend")
				?.classList.contains("obmind-sidebar-open"),
		).toBe(true);

		frontend.update(createFrame());
		expect(sidebar.inert).toBe(false);
		expect(sidebar.getAttribute("aria-hidden")).toBe("false");
		expect(search.disabled).toBe(false);
		expect(toggle.disabled).toBe(false);
		frontend.destroy();
	});

	it("does not treat modified navigation keys as presentation controls", () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const session = new MindMapSlideshowSession();
		frontend.update(
			createFrame(
				session.start(createMindMapSlideshowPlan(documentModel), {
					interaction: createDefaultMindMapInteractionState(),
				}),
			),
		);

		const root = document.querySelector<HTMLElement>(".obmind-frontend");
		root?.dispatchEvent(
			new KeyboardEvent("keydown", {
				bubbles: true,
				ctrlKey: true,
				key: "ArrowRight",
			}),
		);
		expect(
			events.some(
				(event) =>
					event.type === "slideshow-control" && event.action === "next",
			),
		).toBe(false);
		frontend.destroy();
	});

	it("renders an immutable presenter frame with timer, notes, and current/next pages", () => {
		const frontend = new BasicMindMapFrontend(() => undefined, rendererFactory);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		const speakerSession = new MindMapSlideshowSpeakerSession();
		speakerSession.start(createMindMapSlideshowPlan(documentModel), 0, {
			autoPlay: { enabled: true, intervalMs: 8_000 },
		});
		const progressedSpeaker = speakerSession.tick(2_500);
		frontend.update(
			createFrame(quick, {
				presenter: createPresenterFrame({ speaker: progressedSpeaker }),
			}),
		);

		const controls = document.querySelector<HTMLElement>(
			".obmind-presenter-controls",
		);
		const speakerPanel = document.querySelector<HTMLElement>(
			".obmind-presenter-speaker-panel",
		);
		expect(controls?.hidden).toBe(false);
		expect(speakerPanel?.hidden).toBe(false);
		expect(speakerPanel?.textContent).toContain("Project overview");
		expect(speakerPanel?.textContent).toContain("Open with the map context.");
		expect(speakerPanel?.textContent).toContain("00:02");
		expect(speakerPanel?.textContent).toContain("00:05");
		expect(
			document.querySelector<HTMLElement>(".obmind-presenter-spotlight")
				?.style.getPropertyValue("--obmind-presenter-pointer-x"),
		).toBe("35%");
		frontend.destroy();
	});

	it("emits only semantic presenter controls, outline navigation, and normalized pointer intents", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		const speakerSession = new MindMapSlideshowSpeakerSession();
		speakerSession.start(createMindMapSlideshowPlan(documentModel), 0);
		speakerSession.setSpotlight({
			enabled: true,
			center: { x: 0, y: 0 },
			radius: 120,
		});
		speakerSession.setLaserPointer({
			enabled: true,
			position: { x: 0, y: 0 },
		});
		const presenter = createPresenterFrame({
			panel: "outline",
			fullscreen: true,
			speaker: speakerSession.getState(),
		});
		frontend.update(createFrame(quick, { presenter }));
		const topbar = document.querySelector<HTMLElement>(".obmind-topbar");
		const fit = document.querySelector<HTMLButtonElement>(
			'[aria-label="Fit mind map to view"]',
		);
		expect(topbar?.inert).toBe(true);
		expect(topbar?.getAttribute("aria-hidden")).toBe("true");
		expect(fit?.disabled).toBe(true);
		expect(
			document
				.querySelector<HTMLElement>(".obmind-presenter-overlay")
				?.getAttribute("aria-live"),
		).toBeNull();
		fit?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
		expect(events).not.toContainEqual({ type: "fit-view" });

		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-presenter-control="toggle-auto-play"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-presenter-control="toggle-fullscreen"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'.obmind-presenter-outline-item[data-obmind-presenter-page-index="1"]',
			)
			?.click();

		const canvas = document.querySelector<HTMLElement>(".obmind-canvas");
		if (canvas === null) {
			throw new Error("Expected presenter canvas.");
		}
		Object.defineProperty(canvas, "getBoundingClientRect", {
			configurable: true,
			value: () => ({ left: 10, top: 20, width: 200, height: 100 }),
		});
		canvas.dispatchEvent(
			new MouseEvent("pointermove", {
				bubbles: true,
				clientX: 110,
				clientY: 70,
			}),
		);
		canvas.dispatchEvent(new MouseEvent("pointerleave", { bubbles: true }));
		await settle();

		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "toggle-auto-play",
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "toggle-fullscreen",
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-go-to-page",
			pageIndex: 1,
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-pointer",
			tool: "spotlight",
			position: { x: 0.5, y: 0.5 },
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-pointer",
			tool: "laser-pointer",
			position: null,
		});
		expect(
			document
				.querySelector<HTMLElement>(".obmind-frontend")
				?.classList.contains("obmind-presenter-fullscreen"),
		).toBe(true);
		frontend.destroy();
	});

	it("maps presenter keyboard shortcuts and keeps the compact Quick Presentation path intact", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update(createFrame(quick, { presenter: createPresenterFrame() }));
		const root = document.querySelector<HTMLElement>(".obmind-frontend");
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "p" }),
		);
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "h" }),
		);
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }),
		);
		await settle();
		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "pause",
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "toggle-help",
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "next",
		});
		frontend.destroy();
	});

	it("localizes presenter chrome from the immutable frontend language input", () => {
		const frontend = new BasicMindMapFrontend(() => undefined, rendererFactory);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update({
			...createFrame(quick, { presenter: createPresenterFrame() }),
			language: "zh-CN",
		});
		expect(
			document.querySelector<HTMLElement>(".obmind-presenter-speaker-panel")
				?.textContent,
		).toContain("演讲者视图");
		expect(
			document.querySelector<HTMLButtonElement>(
				'[data-obmind-presenter-control="toggle-auto-play"]',
			)?.getAttribute("aria-label"),
		).toContain("自动前进");
		frontend.destroy();
	});

	it("opens a cancellable saved-deck export dialog and emits host-owned requests", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		frontend.update(
			createFrame(undefined, {
				authoredDecks: createDeckFrame(),
				authoredDeckExport: createDeckExportFrame(),
			}),
		);
		document
			.querySelector<HTMLButtonElement>('[data-obmind-sidebar-tab="deck"]')
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[aria-label="Toggle settings panel"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>('[data-obmind-sidebar-tab="deck"]')
			?.click();
		const exportOpener = document.querySelector<HTMLButtonElement>(
			'[data-obmind-deck-action="export"]',
		);
		if (exportOpener === null) {
			throw new Error("Expected the saved-deck export opener.");
		}
		exportOpener.focus();
		exportOpener.click();

		const dialog = document.querySelector<HTMLElement>(
			".obmind-deck-export-dialog",
		);
		if (dialog === null) {
			throw new Error("Expected saved-deck export dialog.");
		}
		const fileName = document.querySelector<HTMLInputElement>(
			".obmind-deck-export-file-name",
		);
		const format = document.querySelector<HTMLSelectElement>(
			".obmind-deck-export-format",
		);
		if (fileName === null || format === null) {
			throw new Error("Expected saved-deck export controls.");
		}
		const topbar = document.querySelector<HTMLElement>(".obmind-topbar");
		const fpsField = document.querySelector<HTMLElement>(
			".obmind-deck-export-fps",
		)?.closest<HTMLElement>(".obmind-deck-export-field") ?? null;
		const confirm = document.querySelector<HTMLButtonElement>(
			".obmind-deck-export-actions button[type=submit]",
		);
		if (fpsField === null || confirm === null) {
			throw new Error("Expected saved-deck export FPS and confirmation controls.");
		}
		expect(document.activeElement).toBe(fileName);
		expect(topbar?.inert).toBe(true);
		expect(topbar?.getAttribute("aria-hidden")).toBe("true");
		expect(fpsField.hidden).toBe(true);
		format.value = "webm";
		format.dispatchEvent(new Event("change", { bubbles: true }));
		expect(fpsField.hidden).toBe(false);
		format.value = "png-sequence";
		format.dispatchEvent(new Event("change", { bubbles: true }));
		expect(fpsField.hidden).toBe(true);
		confirm.focus();
		confirm.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "Tab" }),
		);
		expect(document.activeElement).toBe(fileName);
		fileName.focus();
		fileName.dispatchEvent(
			new KeyboardEvent("keydown", {
				bubbles: true,
				key: "Tab",
				shiftKey: true,
			}),
		);
		expect(document.activeElement).toBe(confirm);
		fileName.value = "Demo deck";
		format.value = "png-sequence";
		dialog
			.querySelector<HTMLFormElement>("form")
			?.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
		await settle();
		expect(events).toContainEqual({
			type: "request-authored-deck-export",
			deckId: "deck-product",
			format: "png-sequence",
			fileName: "Demo deck",
			framesPerSecond: 30,
		});

		frontend.update(
			createFrame(undefined, {
				authoredDecks: createDeckFrame(),
				authoredDeckExport: createDeckExportFrame({
					status: "capturing",
					deckId: "deck-product",
					format: "png-sequence",
					fileName: "Demo deck",
					completed: 1,
					total: 2,
					fraction: 0.5,
					error: null,
				}),
			}),
		);
		expect(topbar?.inert).toBe(true);
		expect(topbar?.getAttribute("aria-hidden")).toBe("true");
		const progress = document.querySelector<HTMLElement>(
			".obmind-deck-export-progress",
		);
		const progressMessage = document.querySelector<HTMLElement>(
			".obmind-deck-export-progress-message",
		);
		const progressTrack = document.querySelector<HTMLProgressElement>(
			".obmind-deck-export-progress-track",
		);
		expect(progressTrack?.value).toBe(0.5);
		expect(progress?.getAttribute("role")).toBe("status");
		expect(progressTrack?.getAttribute("aria-labelledby")).toBe(
			progressMessage?.id,
		);
		expect(progressTrack?.getAttribute("aria-valuetext")).toContain(
			"Capturing slides",
		);
		document
			.querySelector<HTMLButtonElement>(
				".obmind-deck-export-actions button[type=button]",
			)
			?.click();
		await settle();
		expect(events).toContainEqual({
			type: "cancel-authored-deck-export",
			deckId: "deck-product",
		});
		expect(topbar?.inert).toBe(false);
		expect(topbar?.getAttribute("aria-hidden")).toBe("false");
		expect(document.activeElement).toBe(exportOpener);
		frontend.destroy();
	});
});

describe("BasicMindMapFrontend authored deck surface", () => {
	it("shows a fourth presentation tab and keeps it explicit when a host has no deck adapter", () => {
		const frontend = new BasicMindMapFrontend(() => undefined, rendererFactory);
		frontend.mount(document.body);
		frontend.update(createFrame());

		const tab = document.querySelector<HTMLButtonElement>(
			'[data-obmind-sidebar-tab="deck"]',
		);
		expect(tab?.textContent).toContain("Present");
		tab?.click();
		expect(
			document.querySelector<HTMLElement>(".obmind-deck-unavailable")?.hidden,
		).toBe(false);
		expect(
			document.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="create"]',
			)?.disabled,
		).toBe(true);
		frontend.destroy();
	});

	it("renders deck thumbnails and emits semantic authoring commands", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		frontend.update(
			createFrame(undefined, {
				authoredDecks: createDeckFrame(),
				interaction: createSelectedDeckInteraction(),
			}),
		);
		document
			.querySelector<HTMLButtonElement>('[data-obmind-sidebar-tab="deck"]')
			?.click();

		expect(
			document.querySelectorAll(".obmind-deck-slide-card"),
		).toHaveLength(2);
		expect(
			document.querySelector<HTMLInputElement>(
				'[data-obmind-deck-slide-field="duration"]',
			)?.value,
		).toBe("3");
		expect(
			document.querySelector<HTMLSelectElement>(
				'[data-obmind-deck-setting="transition"]',
			)?.value,
		).toBe("fade");

		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="create"]',
			)
			?.click();
		const deckTitle = document.querySelector<HTMLInputElement>(
			'[data-obmind-deck-title="true"]',
		);
		if (deckTitle === null) {
			throw new Error("Expected the deck rename editor.");
		}
		deckTitle.value = "Refined story";
		deckTitle.dispatchEvent(new Event("change", { bubbles: true }));
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="undo"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="redo"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="delete"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="generate-topics"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="add-overview"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="add-branch"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-action="add-selection"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-slide-id="slide-topic"] [data-obmind-deck-action="play"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-slide-id="slide-topic"] [data-obmind-deck-action="duplicate"]',
			)
			?.click();
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-slide-id="slide-overview"] [data-obmind-deck-action="delete-slide"]',
			)
			?.click();

		const title = document.querySelector<HTMLInputElement>(
			'[data-obmind-deck-slide-field="title"]',
		);
		if (title === null) {
			throw new Error("Expected the selected slide title editor.");
		}
		title.value = "Refined Alpha";
		// An unrelated immutable frame must not replace a focused dirty control.
		frontend.update(
			createFrame(undefined, {
				authoredDecks: createDeckFrame(),
				interaction: createSelectedDeckInteraction(),
			}),
		);
		expect(
			document.querySelector<HTMLInputElement>(
				'[data-obmind-deck-slide-field="title"]',
			),
		).toBe(title);
		expect(title.value).toBe("Refined Alpha");
		title.dispatchEvent(new Event("change", { bubbles: true }));
		document
			.querySelector<HTMLButtonElement>(
				'[data-obmind-deck-slide-id="slide-topic"] [data-obmind-deck-action="move-up"]',
			)
			?.click();

		const type = document.querySelector<HTMLSelectElement>(
			'[data-obmind-deck-slide-field="kind"]',
		);
		if (type === null) {
			throw new Error("Expected the selected slide type editor.");
		}
		type.value = "branch";
		type.dispatchEvent(new Event("change", { bubbles: true }));

		const duration = document.querySelector<HTMLInputElement>(
			'[data-obmind-deck-slide-field="duration"]',
		);
		if (duration === null) {
			throw new Error("Expected the selected slide duration editor.");
		}
		duration.value = "4.5";
		duration.dispatchEvent(new Event("change", { bubbles: true }));

		const reveal = document.querySelector<HTMLSelectElement>(
			'[data-obmind-deck-slide-field="reveal-mode"]',
		);
		if (reveal === null) {
			throw new Error("Expected the selected slide reveal control.");
		}
		reveal.value = "by-child";
		reveal.dispatchEvent(new Event("change", { bubbles: true }));

		const transition = document.querySelector<HTMLSelectElement>(
			'[data-obmind-deck-setting="transition"]',
		);
		if (transition === null) {
			throw new Error("Expected the deck transition control.");
		}
		transition.value = "slide";
		transition.dispatchEvent(new Event("change", { bubbles: true }));

		const topicCard = document.querySelector<HTMLElement>(
			'[data-obmind-deck-slide-id="slide-topic"]',
		);
		const overviewCard = document.querySelector<HTMLElement>(
			'[data-obmind-deck-slide-id="slide-overview"]',
		);
		if (topicCard === null || overviewCard === null) {
			throw new Error("Expected cards for deck drag reorder.");
		}
		topicCard.dispatchEvent(new Event("dragstart", { bubbles: true }));
		overviewCard.dispatchEvent(
			new Event("dragover", { bubbles: true, cancelable: true }),
		);
		overviewCard.dispatchEvent(
			new Event("drop", { bubbles: true, cancelable: true }),
		);
		await settle();

		expect(events).toContainEqual({
			type: "create-authored-deck",
			expectedStoreRevision: 19,
			title: "Untitled presentation",
		});
		expect(events).toContainEqual({
			type: "rename-authored-deck",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
			title: "Refined story",
		});
		expect(events).toContainEqual({
			type: "authored-deck-history",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			direction: "undo",
		});
		expect(events).toContainEqual({
			type: "authored-deck-history",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			direction: "redo",
		});
		expect(events).toContainEqual({
			type: "delete-authored-deck",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
		});
		expect(events).toContainEqual({
			type: "generate-authored-deck-slides",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
			kind: "topic",
		});
		expect(events).toContainEqual({
			type: "add-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
			kind: "overview",
			targetNodeIds: [],
		});
		expect(events).toContainEqual({
			type: "add-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
			kind: "branch",
			targetNodeIds: [documentModel.root.children[0]?.id],
		});
		expect(events).toContainEqual({
			type: "add-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
			kind: "selection",
			targetNodeIds: [documentModel.root.children[0]?.id],
		});
		expect(events).toContainEqual({
			type: "play-authored-deck-slide",
			deckId: "deck-product",
			slideId: "slide-topic",
		});
		expect(events).toContainEqual({
			type: "duplicate-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-topic",
			expectedDeckRevision: 7,
			expectedSlideRevision: 4,
		});
		expect(events).toContainEqual({
			type: "delete-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-overview",
			expectedDeckRevision: 7,
			expectedSlideRevision: 3,
		});
		expect(events).toContainEqual({
			type: "update-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-topic",
			expectedDeckRevision: 7,
			expectedSlideRevision: 4,
			patch: { title: "Refined Alpha" },
		});
		expect(events).toContainEqual({
			type: "update-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-topic",
			expectedDeckRevision: 7,
			expectedSlideRevision: 4,
			patch: {
				kind: "branch",
				targetNodeIds: [documentModel.root.children[0]?.id],
			},
		});
		expect(events).toContainEqual({
			type: "update-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-topic",
			expectedDeckRevision: 7,
			expectedSlideRevision: 4,
			patch: { durationMs: 4_500 },
		});
		expect(events).toContainEqual({
			type: "update-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-topic",
			expectedDeckRevision: 7,
			expectedSlideRevision: 4,
			patch: {
				progressiveReveal: {
					mode: "by-child",
					initialVisibleDepth: 1,
					depthIncrement: 1,
				},
			},
		});
		expect(events).toContainEqual({
			type: "update-authored-deck-settings",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			expectedDeckRevision: 7,
			patch: { transition: "slide" },
		});
		expect(events).toContainEqual({
			type: "reorder-authored-deck-slide",
			expectedStoreRevision: 19,
			deckId: "deck-product",
			slideId: "slide-topic",
			expectedDeckRevision: 7,
			destinationIndex: 0,
		});
		frontend.destroy();
	});

	it("uses focusNodesTransient, unified dock, breadcrumb, stage overlay, and incremental timer updates", async () => {
		const events: MindMapFrontendEvent[] = [];
		const focusNodesTransient = vi.fn<
			(
				nodeIds: readonly string[],
				options?: MindMapRendererViewportTransitionOptions,
			) => boolean
		>(() => true);
		const localRenderer = {
			...renderer,
			focusNodesTransient,
		};
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			{ create: () => localRenderer },
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const body = document.querySelector<HTMLElement>(".obmind-body");
		if (body !== null) {
			Object.defineProperties(body, {
				clientWidth: { configurable: true, value: 1_000 },
				clientHeight: { configurable: true, value: 700 },
			});
		}

		const plan = createMindMapSlideshowPlan(documentModel);
		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(plan, {
			interaction: createDefaultMindMapInteractionState(),
		});
		const speakerSession = new MindMapSlideshowSpeakerSession();
		speakerSession.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 5_000 },
		});
		const focusedNode = documentModel.root.children[0]!;
		const presenter = createPresenterFrame({
			panel: "outline",
			quickRouteStrategy: "branch-tour",
			breadcrumbs: ["Demo", "Alpha"],
			hasCurrentPageNotes: true,
			stage: { aspectRatio: "16:9", chromeTheme: "dark" },
			speaker: speakerSession.getState(),
		});

		frontend.update(
			createFrame(quick, {
				presenter,
				interaction: {
					...createDefaultMindMapInteractionState(),
				},
			}),
		);
		const nextQuick = quickSession.next({
			path: "Demo.md",
			revision: documentModel.sourceRevision,
		});
		frontend.update({
			...createFrame(nextQuick, { presenter }),
			slideshowCameraTarget: {
				nodeId: focusedNode.id,
				nodeIds: [focusedNode.id],
				padding: 56,
				maxScale: 1.45,
				mode: "focus",
			},
		});

		expect(focusNodesTransient).toHaveBeenCalledWith(
			[focusedNode.id],
			expect.objectContaining({ maxScale: 1.45 }),
		);
		expect(
			document.querySelector(".obmind-presentation-dock .obmind-slideshow-controls"),
		).not.toBeNull();
		expect(
			document.querySelector(".obmind-presentation-dock .obmind-presenter-controls"),
		).not.toBeNull();
		expect(
			Array.from(
				document.querySelectorAll<HTMLElement>(
					".obmind-slideshow-breadcrumb-item",
				),
				(el) => el.textContent,
			),
		).toEqual(["Demo", "Alpha"]);
		const canvas = document.querySelector<HTMLElement>(".obmind-canvas");
		const stageOverlay = document.querySelector<HTMLElement>(
			".obmind-presenter-stage-overlay",
		);
		expect(stageOverlay?.style.width).toBe(canvas?.style.width);
		expect(
			document
				.querySelector<HTMLButtonElement>(
					'[data-obmind-presenter-control="toggle-speaker-panel"]',
				)
				?.classList.contains("obmind-presenter-has-notes"),
		).toBe(true);

		const firstOutlineButton = document.querySelector<HTMLButtonElement>(
			".obmind-presenter-outline-item",
		);
		const progressedSpeaker = speakerSession.tick(2_000);
		frontend.execute({
			type: "update-presenter-timers",
			speaker: progressedSpeaker,
		});
		expect(
			document.querySelector<HTMLButtonElement>(
				".obmind-presenter-outline-item",
			),
		).toBe(firstOutlineButton);
		expect(
			document.querySelector<HTMLElement>(".obmind-presenter-speaker-panel")
				?.textContent,
		).toContain("00:02");

		const root = document.querySelector<HTMLElement>(".obmind-frontend");
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "c" }),
		);
		root?.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "0" }),
		);
		document
			.querySelector<HTMLButtonElement>(".obmind-slideshow-strategy-button")
			?.click();
		document
			.querySelector<HTMLButtonElement>(".obmind-slideshow-recenter-button")
			?.click();
		await settle();

		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "recenter",
		});
		expect(events).toContainEqual({
			type: "slideshow-presenter-control",
			action: "toggle-route-strategy",
		});
		frontend.destroy();
	});

	it("hides reveal depth and step rows unless progressive reveal is by-layer", () => {
		const frontend = new BasicMindMapFrontend(() => undefined, rendererFactory);
		frontend.mount(document.body);
		const deckFrame = createDeckFrame();
		const selectedDeck = deckFrame.decks[0]!;
		const selectedSlide = selectedDeck.slides[1]!;
		frontend.update(
			createFrame(undefined, {
				authoredDecks: {
					...deckFrame,
					decks: [
						{
							...selectedDeck,
							slides: [
								selectedDeck.slides[0]!,
								{
									...selectedSlide,
									progressiveReveal: {
										mode: "all",
										initialVisibleDepth: 0,
										depthIncrement: 1,
									},
								},
							],
						},
					],
				},
			}),
		);
		const initialDepthRow = document
			.querySelector('[data-obmind-deck-slide-field="reveal-initial-depth"]')
			?.closest<HTMLElement>(".obmind-sidebar-row");
		const revealStepRow = document
			.querySelector('[data-obmind-deck-slide-field="reveal-step"]')
			?.closest<HTMLElement>(".obmind-sidebar-row");
		expect(initialDepthRow?.hidden).toBe(true);
		expect(revealStepRow?.hidden).toBe(true);

		frontend.update(
			createFrame(undefined, {
				authoredDecks: {
					...deckFrame,
					storeRevision: deckFrame.storeRevision + 1,
					decks: [
						{
							...selectedDeck,
							revision: selectedDeck.revision + 1,
							slides: [
								selectedDeck.slides[0]!,
								{
									...selectedSlide,
									revision: selectedSlide.revision + 1,
									progressiveReveal: {
										mode: "by-layer",
										initialVisibleDepth: 1,
										depthIncrement: 1,
									},
								},
							],
						},
					],
				},
			}),
		);
		expect(
			document
				.querySelector('[data-obmind-deck-slide-field="reveal-initial-depth"]')
				?.closest<HTMLElement>(".obmind-sidebar-row")?.hidden,
		).toBe(false);
		expect(
			document
				.querySelector('[data-obmind-deck-slide-field="reveal-step"]')
				?.closest<HTMLElement>(".obmind-sidebar-row")?.hidden,
		).toBe(false);
		frontend.destroy();
	});

	it("toggles obmind-presenter-laser-active only while presenter laser pointer is enabled", () => {
		const frontend = new BasicMindMapFrontend(() => undefined, rendererFactory);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const root = document.querySelector<HTMLElement>(".obmind-frontend")!;

		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		const speakerSession = new MindMapSlideshowSpeakerSession();
		speakerSession.start(createMindMapSlideshowPlan(documentModel), 0);
		speakerSession.setLaserPointer({
			enabled: true,
			position: { x: 0.5, y: 0.5 },
		});

		frontend.update(
			createFrame(quick, {
				presenter: createPresenterFrame({
					speaker: speakerSession.getState(),
				}),
			}),
		);
		expect(root.classList.contains("obmind-presenter-laser-active")).toBe(
			true,
		);

		speakerSession.setLaserPointer({ enabled: false, position: null });
		frontend.update(
			createFrame(quick, {
				presenter: createPresenterFrame({
					speaker: speakerSession.getState(),
				}),
			}),
		);
		expect(root.classList.contains("obmind-presenter-laser-active")).toBe(
			false,
		);

		speakerSession.setLaserPointer({
			enabled: true,
			position: { x: 0.25, y: 0.25 },
		});
		frontend.update(createFrame());
		expect(root.classList.contains("obmind-presenter-laser-active")).toBe(
			false,
		);

		frontend.destroy();
	});

	it("adjusts spotlight radius via Alt+wheel, bracket shortcuts, and compact toolbar slider", async () => {
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(document.body);
		frontend.execute({ type: "set-view-active", active: true });
		const root = document.querySelector<HTMLElement>(".obmind-frontend")!;
		const canvas = document.querySelector<HTMLElement>(".obmind-canvas")!;
		const sizeControl = document.querySelector<HTMLElement>(
			".obmind-presenter-spotlight-size",
		)!;
		const slider = document.querySelector<HTMLInputElement>(
			".obmind-presenter-spotlight-slider",
		)!;
		const valueEl = document.querySelector<HTMLElement>(
			".obmind-presenter-spotlight-value",
		)!;

		const quickSession = new MindMapSlideshowSession();
		const quick = quickSession.start(createMindMapSlideshowPlan(documentModel), {
			interaction: createDefaultMindMapInteractionState(),
		});
		const speakerSession = new MindMapSlideshowSpeakerSession();
		speakerSession.start(createMindMapSlideshowPlan(documentModel), 0);

		const createSpotlightWheelEvent = (options: {
			readonly deltaY: number;
			readonly altKey?: boolean;
		}): WheelEvent => {
			const wheelEvent = new WheelEvent("wheel", {
				bubbles: true,
				cancelable: true,
				deltaY: options.deltaY,
				deltaMode: 0,
			});
			Object.defineProperties(wheelEvent, {
				altKey: { configurable: true, value: options.altKey ?? false },
				ctrlKey: { configurable: true, value: false },
				metaKey: { configurable: true, value: false },
			});
			return wheelEvent;
		};

		// Spotlight disabled: slider hidden and Alt+wheel ignored.
		frontend.update(
			createFrame(quick, {
				presenter: createPresenterFrame({
					speaker: speakerSession.getState(),
				}),
			}),
		);
		expect(sizeControl.hidden).toBe(true);
		const disabledWheel = createSpotlightWheelEvent({
			altKey: true,
			deltaY: -100,
		});
		canvas.dispatchEvent(disabledWheel);
		expect(disabledWheel.defaultPrevented).toBe(false);
		expect(events).toHaveLength(0);

		// Enable spotlight: slider appears at 128px and responds to Alt+wheel, [ / ], and input.
		speakerSession.setSpotlight({
			enabled: true,
			center: { x: 0.5, y: 0.5 },
			radius: 128,
		});
		frontend.update(
			createFrame(quick, {
				presenter: createPresenterFrame({
					speaker: speakerSession.getState(),
				}),
			}),
		);
		expect(sizeControl.hidden).toBe(false);
		expect(slider.value).toBe("128");
		expect(valueEl.textContent).toBe("128px");

		// Alt + wheel up enlarges spotlight radius and prevents canvas scrolling/panning.
		const enlargeWheel = createSpotlightWheelEvent({
			altKey: true,
			deltaY: -100,
		});
		canvas.dispatchEvent(enlargeWheel);
		expect(enlargeWheel.defaultPrevented).toBe(true);
		await vi.waitFor(() => {
			expect(events.at(-1)).toEqual({
				type: "slideshow-presenter-spotlight-radius",
				radius: 153,
			});
		});

		// Plain wheel without Alt leaves canvas pan untouched.
		events.length = 0;
		const plainWheel = createSpotlightWheelEvent({
			deltaY: -100,
		});
		canvas.dispatchEvent(plainWheel);
		expect(plainWheel.defaultPrevented).toBe(false);
		await Promise.resolve();
		expect(events).toHaveLength(0);

		// Bracket keys (including Chinese fullwidth 【 / 】) adjust radius by ±20px.
		root.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "]" }),
		);
		await vi.waitFor(() => {
			expect(events.at(-1)).toEqual({
				type: "slideshow-presenter-spotlight-radius",
				radius: 148,
			});
		});
		root.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "【" }),
		);
		await vi.waitFor(() => {
			expect(events.at(-1)).toEqual({
				type: "slideshow-presenter-spotlight-radius",
				radius: 108,
			});
		});

		// Slider input dispatches clamped radius.
		slider.value = "280";
		slider.dispatchEvent(new Event("input", { bubbles: true }));
		await vi.waitFor(() => {
			expect(events.at(-1)).toEqual({
				type: "slideshow-presenter-spotlight-radius",
				radius: 280,
			});
		});

		frontend.destroy();
	});

	it("dismisses transient overlays on Escape before exiting slideshow", async () => {
		const host = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(host);
		const events: MindMapFrontendEvent[] = [];
		let overlayCount = 2;
		const customFactory: MindMapRendererFactory = {
			create: () => ({
				...renderer,
				dismissTransientOverlay: () => {
					if (overlayCount > 0) {
						overlayCount -= 1;
						return true;
					}
					return false;
				},
			}),
		};
		const frontend = new BasicMindMapFrontend((event) => {
			events.push(event);
		}, customFactory);
		frontend.mount(host);
		frontend.execute({ type: "set-view-active", active: true });

		const plan = createMindMapSlideshowPlan(documentModel);
		if (plan === null) {
			throw new Error("Expected slideshow plan.");
		}
		const session = new MindMapSlideshowSession();
		const active = session.start(plan, {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update(createFrame(active));

		const root = host.querySelector<HTMLElement>(".obmind-frontend")!;
		// First Escape via DOM keydown closes overlay #1 without exiting slideshow.
		root.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
		);
		await Promise.resolve();
		expect(overlayCount).toBe(1);
		expect(
			events.some(
				(e) => e.type === "slideshow-control" && e.action === "exit",
			),
		).toBe(false);

		// Second Escape via host keyboard-gesture closes overlay #2 without exiting slideshow.
		expect(
			frontend.execute({
				type: "keyboard-gesture",
				gesture: { key: "Escape" },
			}),
		).toBe(true);
		await Promise.resolve();
		expect(overlayCount).toBe(0);
		expect(
			events.some(
				(e) => e.type === "slideshow-control" && e.action === "exit",
			),
		).toBe(false);

		// Third Escape with no open overlay exits slideshow normally.
		root.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
		);
		await vi.waitFor(() => {
			expect(
				events.some(
					(e) => e.type === "slideshow-control" && e.action === "exit",
				),
			).toBe(true);
		});

		frontend.destroy();
	});

	it("navigates previous/next slides across arrow, page, Space, and Backspace keys even from HUD buttons", async () => {
		const host = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(host);
		const events: MindMapFrontendEvent[] = [];
		const frontend = new BasicMindMapFrontend(
			(event) => {
				events.push(event);
			},
			rendererFactory,
		);
		frontend.mount(host);
		frontend.execute({ type: "set-view-active", active: true });

		// Render edit mode and focus the topbar slideshow button before entering slideshow.
		frontend.update(createFrame(undefined));
		const startBtn = host.querySelector<HTMLButtonElement>(
			".obmind-slideshow-start-button",
		);
		startBtn?.focus();

		const plan = createMindMapSlideshowPlan(documentModel);
		if (plan === null) {
			throw new Error("Expected slideshow plan.");
		}
		const session = new MindMapSlideshowSession();
		const active = session.start(plan, {
			interaction: createDefaultMindMapInteractionState(),
		});
		frontend.update(
			createFrame(active, {
				presenter: createPresenterFrame(),
			}),
		);

		const root = host.querySelector<HTMLElement>(".obmind-frontend")!;
		expect(document.activeElement).toBe(root);

		const expectedMappings: ReadonlyArray<
			readonly [string, "next" | "previous" | "first" | "last"]
		> = [
			["ArrowRight", "next"],
			["ArrowDown", "next"],
			["PageDown", "next"],
			[" ", "next"],
			["ArrowLeft", "previous"],
			["ArrowUp", "previous"],
			["PageUp", "previous"],
			["Backspace", "previous"],
			["Home", "first"],
			["End", "last"],
		];

		for (const [key, expectedAction] of expectedMappings) {
			events.length = 0;
			root.dispatchEvent(
				new KeyboardEvent("keydown", { bubbles: true, key }),
			);
			await vi.waitFor(() => {
				expect(events.at(-1)).toEqual({
					type: "slideshow-presenter-control",
					action: expectedAction,
				});
			});

			events.length = 0;
			expect(
				frontend.execute({
					type: "keyboard-gesture",
					gesture: { key },
				}),
			).toBe(true);
			await vi.waitFor(() => {
				expect(events.at(-1)).toEqual({
					type: "slideshow-presenter-control",
					action: expectedAction,
				});
			});
		}

		// Arrow / Page / Backspace still navigate when focus sits on a presenter HUD button.
		const hudBtn = host.querySelector<HTMLButtonElement>(
			'[data-obmind-presenter-control="toggle-auto-play"]',
		)!;
		expect(hudBtn).not.toBeNull();
		for (const [key, expectedAction] of [
			["ArrowLeft", "previous"],
			["ArrowUp", "previous"],
			["PageUp", "previous"],
			["Backspace", "previous"],
			["ArrowRight", "next"],
			["ArrowDown", "next"],
			["PageDown", "next"],
		] as const) {
			events.length = 0;
			hudBtn.dispatchEvent(
				new KeyboardEvent("keydown", { bubbles: true, key }),
			);
			await vi.waitFor(() => {
				expect(events.at(-1)).toEqual({
					type: "slideshow-presenter-control",
					action: expectedAction,
				});
			});
		}

		// Space on a focused HUD button is left to native button activation (not hijacked as slide nav).
		events.length = 0;
		hudBtn.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: " " }),
		);
		await Promise.resolve();
		expect(events).toHaveLength(0);

		// Arrows inside range/input controls remain owned by the input.
		const slider = host.querySelector<HTMLInputElement>(
			".obmind-presenter-spotlight-slider",
		)!;
		events.length = 0;
		slider.dispatchEvent(
			new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }),
		);
		await Promise.resolve();
		expect(events).toHaveLength(0);

		frontend.destroy();
	});
});
