import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../../src/application/composition/built-in-composition";
import { parseMarkdown } from "../../src/core/parser";
import type {
	LayoutOrientation,
	MindMapNode,
} from "../../src/core/model";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
	type MindMapInteractionState,
	type MindMapPresentation,
} from "../../src/presentation/presentation";
import { BasicMindMapFrontend } from "../../src/ui/basic-frontend";
import { OBMIND_ICON_ID } from "../../src/ui/branding";
import type {
	MindMapAuthoredDeckFrame,
	MindMapFrontend,
	MindMapFrontendEvent,
	MindMapSlideshowPresenterControlAction,
	MindMapSlideshowPresenterFrame,
	MindMapSlideshowPresenterPanel,
} from "../../src/ui/frontend";
import type { MindMapLargeMapGuardState } from "../../src/layout/large-map-policy";
import { createMindMapSlideshowPlan } from "../../src/slideshow/slideshow-plan";
import { MindMapSlideshowSession } from "../../src/slideshow/slideshow-session";
import { MindMapSlideshowSpeakerSession } from "../../src/slideshow/speaker-session";
import {
	getMindMapSlideshowCurrentStep,
	isMindMapSlideshowActive,
	type MindMapSlideshowRouteStrategy,
	type MindMapSlideshowState,
	type MindMapSlideshowVisualFocus,
} from "../../src/slideshow/slideshow";
import {
	projectMindMapSlideshowStep,
	type MindMapSlideshowViewportTarget,
} from "../../src/slideshow/slideshow-projection";

export type MindBraidVisualStyleId =
	| "colorful"
	| "pencil-sketch"
	| "atlas-cards"
	| "editorial-serif"
	| "underline-tree"
	| "linear-wire"
	| "chromatic-type"
	| "sticky-studio";

export type MindBraidVisualPaletteId =
	| "colorful"
	| "morandi-mint"
	| "retro-autumn"
	| "song-celadon"
	| "swiss-mono"
	| "linear-dusk"
	| "studio-pastel";

export interface MindBraidVisualFixtureOptions {
	readonly colorScheme?: "light" | "dark";
	readonly paletteId?: MindBraidVisualPaletteId;
	readonly styleId?: MindBraidVisualStyleId;
	readonly useStyleDefaults?: boolean;
	readonly layoutEngineId?: string;
	readonly layoutOrientation?: LayoutOrientation;
	readonly documentPreset?: "default" | "multi-branch";
}

type SidebarTabId = "appearance" | "topic" | "layout" | "deck";

const VISUAL_FIXTURE_PATH = "Visual regression.md";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const VISUAL_FIXTURE_DOCUMENT = parseMarkdown(
	`# Product strategy
## Discover the problem
- [x] Read customer interviews
- [ ] This deliberately long topic demonstrates adaptive topic sizing, natural wrapping, and stable connector placement without allowing the label to overflow its visible node shape
  - Preserve the critical source details
  - Capture the decision context
## Design the map
- Keep themes and palettes independent
- Use disclosure controls for complex branches
## Ship with confidence
- Verify light and dark appearances
- Export a shareable result`,
	VISUAL_FIXTURE_PATH,
	"Visual regression",
);
const VISUAL_MULTI_BRANCH_DOCUMENT = parseMarkdown(
	`# Q1 Discovery
- [x] Customer interviews
- Architecture spike
# Q2 Design
- Layout engine contracts
- Palette contrast check
# Q3 Build
- Fishbone & Timeline
- Interactive drag preview
# Q4 Launch
- Vector SVG & PDF export
- Release checklist`,
	"Roadmap.md",
	"Roadmap",
);

const VISUAL_TOPIC_IDS = Object.freeze({
	productStrategy: findNodeId("Product strategy"),
	discoverProblem: findNodeId("Discover the problem"),
	longTask: findNodeId(
		"This deliberately long topic demonstrates adaptive topic sizing, natural wrapping, and stable connector placement without allowing the label to overflow its visible node shape",
	),
	designMap: findNodeId("Design the map"),
});

let activeFixture: MindBraidVisualFixture | null = null;

export function mountVisualFixture(
	container: HTMLElement,
	options: MindBraidVisualFixtureOptions = {},
): void {
	activeFixture?.destroy();
	activeFixture = new MindBraidVisualFixture(container, options);
}

export function resetVisualFixture(
	options: MindBraidVisualFixtureOptions = {},
): void {
	activeFixture?.reset(options);
}

export function selectVisualTopic(topic: keyof typeof VISUAL_TOPIC_IDS): boolean {
	return activeFixture?.selectTopic(VISUAL_TOPIC_IDS[topic]) ?? false;
}

export function beginEditingVisualTopic(
	topic: keyof typeof VISUAL_TOPIC_IDS,
): boolean {
	return activeFixture?.beginEditingTopic(VISUAL_TOPIC_IDS[topic]) ?? false;
}

export function collapseVisualTopic(
	topic: keyof typeof VISUAL_TOPIC_IDS,
): boolean {
	return activeFixture?.collapseTopic(VISUAL_TOPIC_IDS[topic]) ?? false;
}

export function showVisualSidebar(tab: SidebarTabId): boolean {
	return activeFixture?.showSidebar(tab) ?? false;
}

export function showVisualLargeMapGuard(): void {
	activeFixture?.showLargeMapGuard();
}

export function startVisualSlideshow(): boolean {
	return activeFixture?.startSlideshow() ?? false;
}

/**
 * Starts the same real BasicFrontend presentation surface used by the host,
 * with deterministic authored-deck metadata, speaker notes, and a spotlight.
 * The fixture does not fabricate markup: all chrome is rendered by the
 * production frontend from immutable frames.
 */
export function startVisualPresenter(): boolean {
	return activeFixture?.startPresenter() ?? false;
}

export function advanceVisualSlideshow(): boolean {
	return activeFixture?.advanceSlideshow() ?? false;
}

export function exitVisualSlideshow(): boolean {
	return activeFixture?.exitSlideshow() ?? false;
}

export async function waitForVisualFixture(): Promise<void> {
	await new Promise<void>((resolve) => {
		window.requestAnimationFrame(() =>
			window.requestAnimationFrame(() => resolve()),
		);
	});
	await document.fonts?.ready;
}

export function destroyVisualFixture(): void {
	activeFixture?.destroy();
	activeFixture = null;
}

class MindBraidVisualFixture {
	private readonly container: HTMLElement;
	private frontend: MindMapFrontend;
	private colorScheme: "light" | "dark";
	private paletteId: MindBraidVisualPaletteId;
	private styleId: MindBraidVisualStyleId;
	private useStyleDefaults: boolean;
	private layoutEngineId: string | null = null;
	private layoutOrientation: LayoutOrientation | null = null;
	private documentPreset: "default" | "multi-branch" = "default";
	private interaction: MindMapInteractionState =
		createDefaultMindMapInteractionState();
	private presentation: MindMapPresentation;
	private largeMapGuard: MindMapLargeMapGuardState | null = null;
	private readonly slideshow = new MindMapSlideshowSession();
	private readonly speaker = new MindMapSlideshowSpeakerSession();
	private presenterPanel: MindMapSlideshowPresenterPanel = "none";
	private presenterFullscreen = false;
	private quickSlideshowStrategy: MindMapSlideshowRouteStrategy = "branch-tour";
	private slideshowBreadcrumbs: readonly string[] = [];
	private readonly authoredDecks = createVisualAuthoredDeckFrame();

	public constructor(
		container: HTMLElement,
		options: MindBraidVisualFixtureOptions,
	) {
		this.container = container;
		this.colorScheme = options.colorScheme ?? "light";
		this.styleId = options.styleId ?? "colorful";
		this.paletteId = options.paletteId ?? "colorful";
		this.useStyleDefaults = options.useStyleDefaults ?? false;
		this.layoutEngineId = options.layoutEngineId ?? null;
		this.layoutOrientation = options.layoutOrientation ?? null;
		this.documentPreset = options.documentPreset ?? "default";
		this.presentation = this.createPresentation();
		this.applySchemeClass();
		this.frontend = new BasicMindMapFrontend(
			(event) => {
				this.handleFrontendEvent(event);
			},
			undefined,
			renderVisualFixtureIcon,
		);
		this.frontend.mount(container);
		this.update();
	}

	public reset(options: MindBraidVisualFixtureOptions): void {
		this.slideshow.reset();
		this.speaker.reset();
		this.presenterPanel = "none";
		this.presenterFullscreen = false;
		this.colorScheme = options.colorScheme ?? "light";
		this.styleId = options.styleId ?? "colorful";
		this.paletteId = options.paletteId ?? "colorful";
		this.useStyleDefaults = options.useStyleDefaults ?? false;
		this.layoutEngineId = options.layoutEngineId ?? null;
		this.layoutOrientation = options.layoutOrientation ?? null;
		this.documentPreset = options.documentPreset ?? "default";
		this.interaction = createDefaultMindMapInteractionState();
		this.largeMapGuard = null;
		this.presentation = this.createPresentation();
		this.applySchemeClass();
		this.update();
	}

	public selectTopic(nodeId: string): boolean {
		const button = this.findTopicElement(nodeId)?.querySelector<HTMLButtonElement>(
			".obmind-node-content",
		);
		if (button === null || button === undefined) {
			return false;
		}
		button.click();
		return true;
	}

	public beginEditingTopic(nodeId: string): boolean {
		const topic = this.findTopicElement(nodeId);
		if (topic === null) {
			return false;
		}
		if (!topic.classList.contains("obmind-node-selected")) {
			if (!this.selectTopic(nodeId)) {
				return false;
			}
		}
		const button = this.findTopicElement(nodeId)?.querySelector<HTMLButtonElement>(
			".obmind-node-content",
		);
		if (button === null || button === undefined) {
			return false;
		}
		button.click();
		return true;
	}

	public collapseTopic(nodeId: string): boolean {
		const toggle = this.findTopicElement(nodeId)?.querySelector<HTMLButtonElement>(
			".obmind-node-toggle",
		);
		if (toggle === null || toggle === undefined) {
			return false;
		}
		toggle.click();
		return true;
	}

	public showSidebar(tab: SidebarTabId): boolean {
		const root = this.container.querySelector<HTMLElement>(".obmind-frontend");
		if (root === null) {
			return false;
		}
		if (!root.classList.contains("obmind-sidebar-open")) {
			const toggle = this.container.querySelector<HTMLButtonElement>(
				'button[aria-label="Toggle settings panel"]',
			);
			if (toggle === null) {
				return false;
			}
			toggle.click();
		}
		const sidebarTab = this.container.querySelector<HTMLButtonElement>(
			`button[data-obmind-sidebar-tab="${tab}"]`,
		);
		if (sidebarTab === null) {
			return false;
		}
		sidebarTab.click();
		return true;
	}

	public showLargeMapGuard(): void {
		this.interaction = {
			...this.interaction,
			visibleDepthLimit: 3,
		};
		this.largeMapGuard = {
			fullMapConfirmed: false,
			protection: {
				hiddenNodeCount: 9_300,
				initialVisibleDepthLimit: 3,
				initialVisibleNodeCount: 700,
				level: "guarded",
				nodeCount: 10_000,
				requiresExplicitFullRender: true,
			},
		};
		this.update();
	}

	public startSlideshow(): boolean {
		if (this.slideshow.isActive()) {
			return false;
		}
		const plan = createMindMapSlideshowPlan(VISUAL_FIXTURE_DOCUMENT, {
			strategy: this.quickSlideshowStrategy,
		});
		this.slideshow.start(plan, { interaction: this.interaction });
		this.update();
		return true;
	}

	public startPresenter(): boolean {
		if (this.slideshow.isActive() || this.speaker.isActive()) {
			return false;
		}
		const plan = createMindMapSlideshowPlan(VISUAL_FIXTURE_DOCUMENT, {
			strategy: this.quickSlideshowStrategy,
		});
		this.slideshow.start(plan, { interaction: this.interaction });
		this.speaker.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 45_000 },
		});
		this.speaker.setSpotlight({
			enabled: true,
			center: { x: 0, y: 0 },
			radius: 144,
		});
		this.presenterPanel = "speaker";
		this.presenterFullscreen = false;
		this.update();
		return true;
	}

	public advanceSlideshow(): boolean {
		if (!isMindMapSlideshowActive(this.slideshow.getState())) {
			return false;
		}
		this.slideshow.next({
			path: VISUAL_FIXTURE_PATH,
			revision: VISUAL_FIXTURE_DOCUMENT.sourceRevision,
		});
		if (this.speaker.isActive()) {
			this.speaker.next(0, {
				path: VISUAL_FIXTURE_PATH,
				revision: VISUAL_FIXTURE_DOCUMENT.sourceRevision,
			});
		}
		this.update();
		return true;
	}

	public exitSlideshow(): boolean {
		if (this.slideshow.getState().status === "inactive") {
			return false;
		}
		const result = this.slideshow.exit();
		if (result.baseline !== null) {
			this.interaction = result.baseline.interaction;
		}
		this.speaker.reset();
		this.presenterPanel = "none";
		this.presenterFullscreen = false;
		this.update();
		return true;
	}

	public destroy(): void {
		this.frontend.destroy();
		this.container.replaceChildren();
	}

	private createPresentation(): MindMapPresentation {
		const base = createDefaultMindMapPresentation("left-to-right");
		const targetEngineId = this.layoutEngineId ?? base.layout.engineId;
		const layoutCapability =
			BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities.layouts.find(
				({ engineId }) => engineId === targetEngineId,
			);
		const supportedOrientations = layoutCapability?.orientations ?? [
			base.layout.orientation,
		];
		const targetOrientation =
			this.layoutOrientation !== null &&
			supportedOrientations.includes(this.layoutOrientation)
				? this.layoutOrientation
				: supportedOrientations.includes(base.layout.orientation)
					? base.layout.orientation
					: supportedOrientations[0] ?? base.layout.orientation;
		return {
			...base,
			layout: {
				...base.layout,
				engineId: targetEngineId,
				orientation: targetOrientation,
				options:
					targetEngineId === base.layout.engineId
						? base.layout.options
						: {},
			},
			theme:
				BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.themeComposition.compose(
					this.styleId,
					this.paletteId,
				),
			formatting: this.useStyleDefaults
				? BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.formatting.compose(
						"style-default",
						"style-default",
						"style-default",
					)
				: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.formatting.compose(
						"system-sans",
						"medium",
						"uniform",
					),
		};
	}

	private createPresenterFrame(): MindMapSlideshowPresenterFrame | undefined {
		const speaker = this.speaker.getState();
		if (speaker.plan === null || speaker.status === "inactive") {
			return undefined;
		}
		const pages = speaker.plan.steps.map((step, index) => ({
			id: step.id,
			index,
			title: getVisualPresenterPageTitle(step.targetNodeId, step.mode),
			notes: getVisualPresenterPageNotes(index, step.mode),
			camera: {
				padding: 48,
				alignment: "center" as const,
			},
			transition: index === 0 ? ("fade" as const) : ("slide" as const),
		}));
		const currentPage = pages[speaker.currentStepIndex] ?? null;
		const nextPage = pages[speaker.currentStepIndex + 1] ?? null;
		return {
			speaker,
			fullscreen: this.presenterFullscreen,
			panel: this.presenterPanel,
			quickRouteStrategy: this.quickSlideshowStrategy,
			breadcrumbs: this.slideshowBreadcrumbs,
			hasCurrentPageNotes: (currentPage?.notes.trim().length ?? 0) > 0,
			stage: {
				aspectRatio: "16:9",
				chromeTheme: "minimal",
			},
			currentPage,
			nextPage,
			pages,
			visuals: {
				spotlightCenter: { x: 0.54, y: 0.43 },
				spotlightRadiusPx: speaker.spotlight.radius,
				laserPointerPosition: null,
			},
		};
	}

	private handlePresenterControl(
		action: MindMapSlideshowPresenterControlAction,
	): void {
		if (!this.speaker.isActive()) {
			return;
		}
		const source = {
			path: VISUAL_FIXTURE_PATH,
			revision: VISUAL_FIXTURE_DOCUMENT.sourceRevision,
		};
		switch (action) {
			case "first":
				this.slideshow.first(source);
				this.speaker.first(0, source);
				break;
			case "previous":
				this.slideshow.previous(source);
				this.speaker.previous(0, source);
				break;
			case "next":
				this.slideshow.next(source);
				this.speaker.next(0, source);
				break;
			case "last":
				this.slideshow.last(source);
				this.speaker.last(0, source);
				break;
			case "recenter":
				this.frontend.execute({ type: "recenter-slideshow-camera" });
				return;
			case "restart":
				this.slideshow.first(source);
				this.speaker.first(0, source);
				break;
			case "toggle-route-strategy": {
				this.quickSlideshowStrategy =
					this.quickSlideshowStrategy === "branch-tour"
						? "progressive-build"
						: "branch-tour";
				const nextPlan = createMindMapSlideshowPlan(VISUAL_FIXTURE_DOCUMENT, {
					strategy: this.quickSlideshowStrategy,
				});
				const baseline = this.slideshow.getState().baseline ?? {
					interaction: this.interaction,
				};
				this.slideshow.start(nextPlan, baseline);
				break;
			}
			case "exit":
				this.exitSlideshow();
				return;
			case "pause":
				this.slideshow.pause(source);
				this.speaker.pause(0, source);
				break;
			case "resume":
				this.slideshow.resume(source);
				this.speaker.resume(0, source);
				break;
			case "toggle-auto-play":
				this.speaker.toggleAutoPlay(0, source);
				break;
			case "toggle-fullscreen":
				this.presenterFullscreen = !this.presenterFullscreen;
				break;
			case "toggle-blackout":
				this.speaker.toggleBlackout();
				break;
			case "toggle-spotlight": {
				const spotlight = this.speaker.getState().spotlight;
				this.speaker.setSpotlight({
					...spotlight,
					enabled: !spotlight.enabled,
					center:
						spotlight.center ??
						({ x: 0, y: 0 } as const),
				});
				break;
			}
			case "toggle-laser-pointer": {
				const laserPointer = this.speaker.getState().laserPointer;
				this.speaker.setLaserPointer({
					...laserPointer,
					enabled: !laserPointer.enabled,
					position:
						laserPointer.position ??
						({ x: 0, y: 0 } as const),
				});
				break;
			}
			case "toggle-speaker-panel":
				this.presenterPanel =
					this.presenterPanel === "speaker" ? "none" : "speaker";
				break;
			case "toggle-outline":
				this.presenterPanel =
					this.presenterPanel === "outline" ? "none" : "outline";
				break;
			case "toggle-help":
				this.presenterPanel =
					this.presenterPanel === "help" ? "none" : "help";
				break;
		}
		this.update();
	}

	private update(): void {
		const slideshowState = this.slideshow.getState();
		let interaction = this.interaction;
		let slideshowFocus: MindMapSlideshowVisualFocus | undefined;
		let slideshowCameraTarget: MindMapSlideshowViewportTarget | undefined;
		this.slideshowBreadcrumbs = [];
		if (
			isMindMapSlideshowActive(slideshowState) &&
			slideshowState.baseline !== null
		) {
			const step = getMindMapSlideshowCurrentStep(slideshowState);
			const projection =
				step === null
					? null
					: projectMindMapSlideshowStep(
							VISUAL_FIXTURE_DOCUMENT.root,
							step,
							slideshowState.baseline.interaction,
					  );
			if (projection !== null) {
				interaction = projection.interaction;
				slideshowFocus = projection.slideshowFocus;
				slideshowCameraTarget = projection.viewportTarget;
				this.slideshowBreadcrumbs = projection.breadcrumbs.map(
					(crumb) => crumb.text,
				);
			}
		}
		this.frontend.update({
			appearanceMode: this.colorScheme,
			capabilities:
				BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities,
			colorScheme: this.colorScheme,
			document: {
				status: "ready",
				source: {
					basename: "Visual regression",
					extension: "md",
					name: VISUAL_FIXTURE_PATH,
					path: VISUAL_FIXTURE_PATH,
				},
				document:
					this.documentPreset === "multi-branch"
						? VISUAL_MULTI_BRANCH_DOCUMENT
						: VISUAL_FIXTURE_DOCUMENT,
			},
			interaction,
			interactionMode:
				slideshowState.status === "inactive"
					? "edit"
					: "slideshow",
			largeMapGuard: this.largeMapGuard,
			language: "en",
			presentation: this.presentation,
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasRedoEntry: false,
				hasUndoEntry: false,
			},
			presentationHistoryAvailability: {
				hasUndoEntry: false,
				hasRedoEntry: false,
				undoAction: null,
				redoAction: null,
			},
			authoredDecks: this.authoredDecks,
			presenter: this.createPresenterFrame(),
			slideshow: toVisualSlideshowFrame(slideshowState),
			...(slideshowFocus === undefined ? {} : { slideshowFocus }),
			...(slideshowCameraTarget === undefined
				? {}
				: { slideshowCameraTarget }),
		});
	}

	private handleFrontendEvent(event: MindMapFrontendEvent): void {
		switch (event.type) {
			case "start-slideshow":
				this.startSlideshow();
				return;
			case "slideshow-control":
				switch (event.action) {
					case "next":
						this.advanceSlideshow();
						return;
					case "recenter":
						this.frontend.execute({ type: "recenter-slideshow-camera" });
						return;
					case "restart": {
						const source = {
							path: VISUAL_FIXTURE_PATH,
							revision: VISUAL_FIXTURE_DOCUMENT.sourceRevision,
						};
						this.slideshow.first(source);
						if (this.speaker.isActive()) {
							this.speaker.first(0, source);
						}
						this.update();
						return;
					}
					case "toggle-route-strategy": {
						this.quickSlideshowStrategy =
							this.quickSlideshowStrategy === "branch-tour"
								? "progressive-build"
								: "branch-tour";
						const nextPlan = createMindMapSlideshowPlan(
							VISUAL_FIXTURE_DOCUMENT,
							{ strategy: this.quickSlideshowStrategy },
						);
						const baseline = this.slideshow.getState().baseline ?? {
							interaction: this.interaction,
						};
						this.slideshow.start(nextPlan, baseline);
						this.update();
						return;
					}
					case "exit":
						this.exitSlideshow();
						return;
					default:
						return;
				}
			case "slideshow-presenter-control":
				this.handlePresenterControl(event.action);
				return;
			case "change-appearance":
				if (event.appearanceMode !== "system") {
					this.colorScheme = event.appearanceMode;
					this.applySchemeClass();
					this.update();
				}
				return;
			case "change-style":
				if (isVisualStyleId(event.styleId)) {
					this.styleId = event.styleId;
					this.presentation = this.createPresentation();
					this.update();
				}
				return;
			case "change-palette":
				if (isVisualPaletteId(event.paletteId)) {
					this.paletteId = event.paletteId;
					this.presentation = this.createPresentation();
					this.update();
				}
				return;
			case "change-layout":
				this.presentation = {
					...this.presentation,
					layout: event.layout,
				};
				this.update();
				return;
			case "toggle-node":
				this.toggleCollapsedNode(event.nodeId);
				return;
			case "expand-all":
				this.interaction = {
					...this.interaction,
					collapsedNodeIds: new Set(),
				};
				this.update();
				return;
			case "collapse-all":
				this.interaction = {
					...this.interaction,
					collapsedNodeIds: new Set([VISUAL_FIXTURE_DOCUMENT.root.id]),
				};
				this.update();
				return;
			case "selection-change":
				this.interaction = {
					...this.interaction,
					primarySelectedNodeId: event.primaryNodeId,
					selectedNodeIds: new Set(event.selectedNodeIds),
					selectionAnchorNodeId: event.anchorNodeId,
				};
				this.update();
				return;
			case "focus-change":
				this.interaction = {
					...this.interaction,
					focusedNodeId: event.nodeId,
				};
				this.update();
				return;
			case "hover-change":
				this.interaction = {
					...this.interaction,
					hoveredNodeId: event.nodeId,
				};
				this.update();
				return;
			case "change-visible-depth":
				this.interaction = {
					...this.interaction,
					visibleDepthLimit: event.depth,
				};
				this.update();
				return;
			case "show-full-large-map":
				if (this.largeMapGuard !== null) {
					this.largeMapGuard = {
						...this.largeMapGuard,
						fullMapConfirmed: true,
					};
					this.interaction = {
						...this.interaction,
						visibleDepthLimit: null,
					};
					this.update();
				}
				return;
			case "change-minimap-visibility":
				this.interaction = {
					...this.interaction,
					minimapVisible: event.visible,
				};
				this.update();
				return;
			case "select-decoration":
				this.interaction = {
					...this.interaction,
					selectedDecorationId: event.decorationId,
				};
				this.update();
				return;
			case "viewport-change":
				this.interaction = {
					...this.interaction,
					viewport: event.viewport,
				};
				return;
			default:
				return;
		}
	}

	private toggleCollapsedNode(nodeId: string): void {
		const collapsedNodeIds = new Set(this.interaction.collapsedNodeIds);
		if (collapsedNodeIds.has(nodeId)) {
			collapsedNodeIds.delete(nodeId);
		} else {
			collapsedNodeIds.add(nodeId);
		}
		this.interaction = {
			...this.interaction,
			collapsedNodeIds,
		};
		this.update();
	}

	private findTopicElement(nodeId: string): HTMLElement | null {
		for (const element of Array.from(
			this.container.querySelectorAll<HTMLElement>("[data-obmind-node-id]"),
		)) {
			if (element.dataset.obmindNodeId === nodeId) {
				return element;
			}
		}
		return null;
	}

	private applySchemeClass(): void {
		this.container.classList.toggle(
			"obmind-appearance-light",
			this.colorScheme === "light",
		);
		this.container.classList.toggle(
			"obmind-appearance-dark",
			this.colorScheme === "dark",
		);
	}
}

function toVisualSlideshowFrame(
	state: MindMapSlideshowState,
): MindMapSlideshowState | undefined {
	return state.status === "inactive" ? undefined : state;
}

/**
 * A compact but complete host projection for the saved-deck inspector. This
 * intentionally mirrors the public frontend contract rather than creating
 * test-only markup, so visual coverage catches regressions in the actual
 * Deck editor and settings controls.
 */
function createVisualAuthoredDeckFrame(): MindMapAuthoredDeckFrame {
	const camera = { padding: 48, alignment: "center" as const };
	const progressiveReveal = {
		mode: "by-child" as const,
		initialVisibleDepth: 1,
		depthIncrement: 1,
	};
	return {
		storeRevision: 7,
		decks: [
			{
				id: "visual-product-strategy-deck",
				revision: 5,
				title: "Product strategy review",
				aspectRatio: "16:9",
				chromeTheme: "minimal",
				transition: "fade",
				slides: [
					{
						id: "visual-deck-overview",
						revision: 1,
						kind: "overview",
						title: "Set the strategic context",
						notes:
							"Open with the goal, audience, and the decision this review must unlock.",
						targetNodeIds: [],
						targetLabel: "Product strategy",
						status: "attached",
						visibleDepth: 2,
						ancestorContextDepth: 0,
						progressiveReveal: { ...progressiveReveal, mode: "all" },
						camera,
						durationMs: 30_000,
					},
					{
						id: "visual-deck-discovery",
						revision: 3,
						kind: "branch",
						title: "Discover the problem",
						notes:
							"Highlight the evidence first, then reveal the supporting tasks one at a time.",
						targetNodeIds: [VISUAL_TOPIC_IDS.discoverProblem],
						targetLabel: "Discover the problem",
						status: "attached",
						visibleDepth: 2,
						ancestorContextDepth: 1,
						progressiveReveal,
						camera,
						durationMs: 45_000,
					},
					{
						id: "visual-deck-design",
						revision: 2,
						kind: "topic",
						title: "Design the map",
						notes:
							"Connect the visual system to the collaboration workflow and next review.",
						targetNodeIds: [VISUAL_TOPIC_IDS.designMap],
						targetLabel: "Design the map",
						status: "attached",
						visibleDepth: null,
						ancestorContextDepth: 1,
						progressiveReveal: { ...progressiveReveal, mode: "by-layer" },
						camera: { ...camera, alignment: "top" },
						durationMs: null,
					},
				],
			},
		],
		selectedDeckId: "visual-product-strategy-deck",
		selectedSlideId: "visual-deck-discovery",
		history: { hasUndoEntry: true, hasRedoEntry: false },
	};
}

function getVisualPresenterPageTitle(
	targetNodeId: string,
	mode: "overview" | "topic" | "branch",
): string {
	if (mode === "overview") {
		return "Product strategy overview";
	}
	const targetText = findVisualNodeText(targetNodeId);
	return targetText ?? "Untitled presentation page";
}

function getVisualPresenterPageNotes(
	index: number,
	mode: "overview" | "topic" | "branch",
): string {
	if (index === 0 || mode === "overview") {
		return "Frame the outcome before moving through the supporting branches.";
	}
	if (mode === "branch") {
		return "Reveal one child at a time, pausing for discussion after each decision.";
	}
	return "Keep this detail concise and connect it back to the central decision.";
}

function findVisualNodeText(nodeId: string): string | null {
	const pending: MindMapNode[] = [VISUAL_FIXTURE_DOCUMENT.root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		if (node.id === nodeId) {
			return node.text;
		}
		for (const child of node.children) {
			pending.push(child);
		}
	}
	return null;
}

function findNodeId(text: string): string {
	const pending: MindMapNode[] = [VISUAL_FIXTURE_DOCUMENT.root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		if (node.text === text) {
			return node.id;
		}
		for (const child of node.children) {
			pending.push(child);
		}
	}
	throw new Error(`Visual fixture topic not found: ${text}`);
}

function isVisualStyleId(value: string): value is MindBraidVisualStyleId {
	return value === "colorful" || value === "pencil-sketch" || value === "atlas-cards";
}

function isVisualPaletteId(value: string): value is MindBraidVisualPaletteId {
	return value === "colorful" || value === "morandi-mint" || value === "retro-autumn";
}

/**
 * The production adapter injects Obsidian's Lucide renderer. Browser tests do
 * not load Obsidian, so this tiny deterministic adapter keeps the same SVG
 * footprint without introducing icon text that would obscure the real chrome.
 */
function renderVisualFixtureIcon(element: HTMLElement, iconId: string): void {
	const svg = createVisualSvgElement(element.ownerDocument, "svg");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("fill", "none");
	svg.setAttribute("stroke", "currentColor");
	svg.setAttribute("stroke-width", "2");
	svg.setAttribute("stroke-linecap", "round");
	svg.setAttribute("stroke-linejoin", "round");
	svg.setAttribute("aria-hidden", "true");

	if (iconId === OBMIND_ICON_ID) {
		appendSvgPath(svg, "M15 3C8.5 1 3 6 3 12s5.5 11 12 9");
		appendSvgPath(svg, "M8 10h7v4H8z");
		appendSvgPath(svg, "M15 12h2c2 0 2-4 4-4m-4 4c2 0 2 4 4 4");
		appendSvgCircle(svg, 21, 8, 1);
		appendSvgCircle(svg, 21, 16, 1);
	} else {
		const path = iconPath(iconId);
		appendSvgPath(svg, path);
	}
	element.replaceChildren(svg);
}

function appendSvgPath(svg: SVGSVGElement, data: string): void {
	const path = createVisualSvgElement(svg.ownerDocument, "path");
	path.setAttribute("d", data);
	svg.append(path);
}

function appendSvgCircle(
	svg: SVGSVGElement,
	cx: number,
	cy: number,
	radius: number,
): void {
	const circle = createVisualSvgElement(svg.ownerDocument, "circle");
	circle.setAttribute("cx", String(cx));
	circle.setAttribute("cy", String(cy));
	circle.setAttribute("r", String(radius));
	circle.setAttribute("fill", "currentColor");
	circle.setAttribute("stroke", "none");
	svg.append(circle);
}

/**
 * The real adapter uses Obsidian's `Document.win.createSvg`. Chromium's
 * standalone DOM has no such extension, so the test bridge invokes the native
 * DOM operation through its prototype without pretending it is an Obsidian
 * host document.
 */
function createVisualSvgElement<K extends keyof SVGElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
): SVGElementTagNameMap[K] {
	const createElementNs = Reflect.get(
		Document.prototype,
		"createElementNS",
	) as (this: Document, namespaceUri: string, qualifiedName: K) => SVGElementTagNameMap[K];
	return Reflect.apply(createElementNs, ownerDocument, [
		SVG_NAMESPACE,
		tagName,
	]);
}

function iconPath(iconId: string): string {
	switch (iconId) {
		case "undo-2":
			return "M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6";
		case "redo-2":
			return "m15 7 5 5-5 5m5-5H10a6 6 0 0 0-6 6";
		case "maximize":
			return "M4 9V4h5M20 9V4h-5M4 15v5h5m11-5v5h-5";
		case "chevrons-up-down":
			return "m7 15 5 5 5-5M7 9l5-5 5 5";
		case "chevrons-down-up":
			return "m7 4 5 5 5-5m-10 16 5-5 5 5";
		case "panel-right":
			return "M4 4h16v16H4zM15 4v16";
		case "palette":
			return "M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h2a3 3 0 0 0 0-6z";
		case "square-pen":
			return "M4 20h4L19 9l-4-4L4 16zM13 7l4 4";
		case "network":
			return "M12 4v6m0 4v6M6 7l6 3 6-3M6 17l6-3 6 3M4 5h4v4H4zM10 10h4v4h-4zM16 5h4v4h-4zM4 15h4v4H4zM16 15h4v4h-4z";
		case "play":
			return "M6 4l14 8-14 8z";
		case "skip-back":
			return "M19 20 9 12l10-8v16zM5 19V5";
		case "chevron-left":
			return "m15 18-6-6 6-6";
		case "chevron-right":
			return "m9 18 6-6-6-6";
		case "skip-forward":
			return "M5 4l10 8-10 8V4zM19 5v14";
		case "locate-fixed":
			return "M12 2v3m0 14v3M2 12h3m14 0h3M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0";
		case "rotate-ccw":
			return "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5";
		case "git-branch":
			return "M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9";
		case "layers":
			return "m12 2 10 5-10 5L2 7l10-5zM2 12l10 5 10-5M2 17l10 5 10-5";
		case "pause":
			return "M8 5h3v14H8zM13 5h3v14h-3z";
		case "eye-off":
			return "M9.9 4.2A10 10 0 0 1 12 4c7 0 10 8 10 8a18 18 0 0 1-2.6 3.9M6.6 6.6A18 18 0 0 0 2 12s3 8 10 8a10 10 0 0 0 5.4-1.6M2 2l20 20";
		case "crosshair":
			return "M12 2v4m0 12v4M2 12h4m12 0h4M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0";
		case "pointer":
			return "M5 3l14 9-6 1.5L10 19z";
		case "list-tree":
			return "M21 12h-8M21 6H8M21 18h-8M3 6v4c0 1 1 2 2 2h3M3 10v6c0 1 1 2 2 2h3";
		case "help-circle":
			return "M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0-20 0M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01";
		case "maximize-2":
			return "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7";
		case "minimize-2":
			return "M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7";
		case "presentation":
			return "M2 3h20M4 3v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V3M12 16v5m-4 0l4-4 4 4";
		case "x":
			return "M6 6l12 12M18 6 6 18";
		case "search":
			return "M11 11m-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M21 21l-4.3-4.3";
		case "arrow-up":
			return "M12 19V5M5 12l7-7 7 7";
		case "arrow-down":
			return "M12 5v14M19 12l-7 7-7-7";
		case "copy":
			return "M9 9h11v11H9zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1";
		case "trash-2":
			return "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6";
		case "download":
			return "M12 3v12m0 0 4-4m-4 4-4-4M5 20h14";
		default:
			return "M5 5h14v14H5zM8 12h8M12 8v8";
	}
}
