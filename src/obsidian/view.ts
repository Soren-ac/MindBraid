import { ItemView, Scope, type WorkspaceLeaf } from "obsidian";

import { findMindMapNodeForSourceLine } from "../core/parser";
import { isLocalMindMapLinkTarget } from "../core/link-target";
import { OBMIND_ICON_ID } from "../ui/branding";
import type { ObMindAppearanceMode } from "../application/config";
import type {
	DocumentAnnotationField,
} from "../application/persistence/annotations";
import type {
	MindMapViewState,
	MindMapViewStateListener,
} from "../application/controller";
import type {
	MindMapAuthoredDeckAspectRatio,
	MindMapAuthoredDeckChromeTheme,
	MindMapAuthoredDeckFrame,
	MindMapAuthoredDeck,
	MindMapAuthoredDeckExportFormat,
	MindMapAuthoredDeckExportFrame,
	MindMapAuthoredDeckExportProgress,
	MindMapAuthoredDeckSlideKind,
	MindMapAuthoredDeckSlidePatch,
	MindMapAuthoredDeckTransition,
	MindMapFrontend,
	MindMapFrontendCapabilities,
	MindMapFrontendDocumentState,
	MindMapFrontendEvent,
	MindMapFrontendEventSink,
	MindMapPresentationScope,
	MindMapPresentationLibraryCommand,
	MindMapPresentationLibraryCommandResult,
	MindMapSlideshowPresenterCanvasPoint,
	MindMapSlideshowPresenterControlAction,
	MindMapSlideshowPresenterFrame,
	MindMapSlideshowPresenterPage,
	MindMapSlideshowPresenterPanel,
	MindMapTopicCommandAvailability,
	MindMapTopicCommandAvailabilitySource,
} from "../ui/frontend";
import { resolveMindMapColorScheme } from "../ui/frontend";
import {
	createObMindTranslator,
	ObMindLocalizedError,
	type ObMindLanguage,
	type ObMindTranslationKey,
	type ObMindTranslationValues,
} from "../i18n/i18n";
import { createLayoutEdgeId } from "../layout/layout";
import {
	createMindMapExportArtifact,
	createBrowserMindMapExporterDependencies,
} from "../export/exporter";
import { createBrowserDownloadMindMapDeckExportSink } from "../export/download";
import {
	MindMapExportError,
	throwIfMindMapExportAborted,
	type MindMapExportCaptureRequest,
	type MindMapExportExecutionContext,
} from "../export/types";
import {
	createMindMapDeckExportArtifact,
	type MindMapDeckExportFrame,
} from "../slideshow/deck-export";
import { createMindMapDeckStageScene } from "../slideshow/deck-stage";
import { createBrowserMindMapDeckVideoEncoder } from "../ui/slideshow-video";
import type { MindMapRenderInput } from "../ui/render-contract";
import type {
	MindMapDocument,
	MindMapInlineLink,
	MindMapNode,
	MindMapNodeEditSnapshot,
	RootMindMapNode,
	SourceLocation,
} from "../core/model";
import {
	runMindMapNodeEditWorkflow,
	type MindMapNodeCreationResult,
	type MindMapNodeEditResult,
} from "../topic/mutation/node-edit-workflow";
import type { NodeConvertTargetKind } from "../topic/mutation/node-convert";
import type { NodeCreateKind } from "../topic/mutation/node-insert";
import type {
	MindMapNodeMoveResult,
	NodeMovePlacement,
} from "../topic/mutation/node-move";
import type {
	MindMapColorScheme,
	MindMapLayoutSpec,
	MindMapInteractionState,
	MindMapPresentation,
	MindMapViewportState,
} from "../presentation/presentation";
import {
	applyMindMapPresentationPatch,
	createMindMapPresentationPatch,
	type MindMapPresentationPatch,
} from "../presentation/presentation-patch";
import {
	beginPresentationGesture,
	cancelPresentationGestureState,
	commitPresentationGesture,
	updatePresentationGesture,
	type PresentationGestureAdapter,
	type PresentationGestureState,
} from "../presentation/presentation-gesture";
import { cloneMindMapPresentation } from "../presentation/presentation-snapshot";
import {
	createMindMapPresentationHistoryAction,
	type MindMapPresentationHistoryAction,
	type MindMapPresentationHistoryAvailability,
} from "../presentation/presentation-history";
import { MindMapViewSession } from "../application/session";
import { resolveMindMapLargeMapProtection } from "../layout/large-map-policy";
import { createMindMapSlideshowPlan } from "../slideshow/slideshow-plan";
import { MindMapSlideshowSession } from "../slideshow/slideshow-session";
import {
	getMindMapSlideshowCurrentStep,
	isMindMapSlideshowActive,
	isMindMapSlideshowSourceCurrent,
	type MindMapSlideshowBaseline,
	type MindMapSlideshowPlan,
	type MindMapSlideshowRouteStrategy,
	type MindMapSlideshowSource,
	type MindMapSlideshowState,
	type MindMapSlideshowStatus,
	type MindMapSlideshowStaleReason,
	type MindMapSlideshowVisualFocus,
} from "../slideshow/slideshow";
import {
	projectMindMapSlideshowStep,
	type MindMapSlideshowViewportTarget,
} from "../slideshow/slideshow-projection";
import { limitMindMapSlideshowVisibleNodeIds } from "../slideshow/large-map-guard";
import {
	MindMapSlideshowSpeakerSession,
	clampMindMapSlideshowSpotlightRadius,
	isMindMapSlideshowSpeakerActive,
	type MindMapSlideshowLaserPointerState,
	type MindMapSlideshowScenePoint,
	type MindMapSlideshowSpeakerState,
	type MindMapSlideshowSpotlightState,
} from "../slideshow/speaker-session";
import {
	canActivateMindMapTopicCommandResult,
	type MindMapTopicCommandRequest,
	type MindMapTopicCommandResult,
} from "../topic/interaction/topic-command";

export const VIEW_TYPE_MIND_MAP = "obmind-mind-map";
const VIEWPORT_PERSISTENCE_DEBOUNCE_MS = 250;
/** Host clock cadence for active autoplay vs idle speaker timer display. */
const PRESENTER_AUTO_PLAY_TICK_INTERVAL_MS = 250;
const PRESENTER_TIMER_TICK_INTERVAL_MS = 1_000;
const PRESENTER_DEFAULT_SPOTLIGHT_RADIUS_PX = 120;
const AUTHORED_DECK_EXPORT_MAX_SLIDES = 256;
const AUTHORED_DECK_EXPORT_DEFAULT_FPS = 30;
const AUTHORED_DECK_EXPORT_DEFAULT_DPI = 96;
const AUTHORED_DECK_EXPORT_DEFAULT_STAGE_PADDING = 48;
const AUTHORED_DECK_EXPORT_DEFAULT_DURATION_MS = 1_000;
const AUTHORED_DECK_MAX_TARGET_PATH_NODES = 4_096;

export interface MindMapPersistedDocumentState {
	readonly presentationOverride: MindMapPresentation | null;
	readonly collapsedNodeIds: ReadonlySet<string>;
	readonly viewport: MindMapViewportState | null;
}

export interface MindMapDocumentStatePersistenceRequest {
	readonly document: MindMapDocument;
	readonly basePresentation: MindMapPresentation;
	readonly presentation: MindMapPresentation;
	/**
	 * Document-layer snapshot captured immediately before this operation.
	 * The host uses it to derive the exact node/edge IDs owned by a stale-safe
	 * sparse merge instead of replacing another tab's unrelated overrides.
	 */
	readonly previousPresentation?: MindMapPresentation;
	readonly interaction: MindMapInteractionState;
	/**
	 * Stable history metadata for document-presentation fields. Interaction-only
	 * persistence deliberately omits this because it is not presentation history.
	 */
	readonly presentationHistoryAction?: MindMapPresentationHistoryAction;
	readonly fields: readonly DocumentAnnotationField[];
	readonly previousCollapsedNodeIds?: ReadonlySet<string>;
}

/**
 * Semantic authored-deck commands crossing the ItemView/Obsidian host
 * boundary. Raw DOM events remain in `ui/frontend.ts`; this contract contains
 * only document-bound intent and never exposes plugin-data stores to a
 * replaceable frontend.
 */
export type MindMapAuthoredDeckCommand =
	| {
			readonly type: "create-deck";
			readonly expectedStoreRevision: number | null;
			readonly title: string;
	  }
	| {
			readonly type: "rename-deck";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly title: string;
	  }
	| {
			readonly type: "delete-deck";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
	  }
	| {
			readonly type: "add-slide";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly kind: MindMapAuthoredDeckSlideKind;
			readonly targetNodeIds: readonly string[];
	  }
	| {
			readonly type: "generate-slides";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly kind: "topic" | "branch";
	  }
	| {
			readonly type: "copy-slide";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly slideId: string;
			readonly expectedSlideRevision: number;
	  }
	| {
			readonly type: "delete-slide";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly slideId: string;
			readonly expectedSlideRevision: number;
	  }
	| {
			readonly type: "reorder-slides";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly slideId: string;
			readonly destinationIndex: number;
	  }
	| {
			readonly type: "update-slide";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly slideId: string;
			readonly expectedSlideRevision: number;
			readonly patch: MindMapAuthoredDeckSlidePatch;
	  }
	| {
			readonly type: "update-deck";
			readonly expectedStoreRevision: number | null;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly patch: {
				readonly aspectRatio?: MindMapAuthoredDeckAspectRatio;
				readonly chromeTheme?: MindMapAuthoredDeckChromeTheme;
				readonly transition?: MindMapAuthoredDeckTransition;
			};
	  };

export interface MindMapAuthoredDeckCommandResult {
	readonly outcome: "applied" | "stale";
	readonly selectedDeckId: string | null;
	readonly selectedSlideId: string | null;
}

/**
 * A temporary authored-deck playback route. Visibility is per-step transient
 * state: it is never persisted as a collapse annotation and it lets the
 * renderer animate direct children appearing one at a time.
 */
export interface MindMapAuthoredDeckPlayback {
	readonly plan: MindMapSlideshowPlan;
	readonly visibleNodeIdsByStep: ReadonlyMap<string, ReadonlySet<string>>;
	readonly initialStepIndex: number;
}

interface ActivePresentationGesture {
	readonly state: PresentationGestureState<MindMapPresentation>;
	readonly previousViewOverride: MindMapPresentation | null;
	readonly previousViewport: MindMapViewportState | null;
	readonly action: MindMapPresentationHistoryAction;
}

interface DocumentPersistenceBaseline {
	readonly previousCollapsedNodeIds?: ReadonlySet<string>;
	readonly previousPresentation?: MindMapPresentation;
}

/**
 * The ItemView consumes this host port instead of the concrete plugin or
 * controller. A future frontend can be selected in the plugin composition root
 * without changing Obsidian lifecycle and navigation code.
 */
export interface MindMapViewHost {
	registerMindMapView(view: MindMapView): void;
	unregisterMindMapView(view: MindMapView): void;
	subscribeMindMapState(listener: MindMapViewStateListener): () => void;
	createMindMapFrontend(eventSink: MindMapFrontendEventSink): MindMapFrontend;
	getMindMapFrontendCapabilities(): MindMapFrontendCapabilities;
	getMindMapAppearanceMode(): ObMindAppearanceMode;
	setAppearanceMode(appearanceMode: ObMindAppearanceMode): Promise<void>;
	getMindMapLanguage(): ObMindLanguage;
	setMindMapLanguage(language: ObMindLanguage): Promise<void>;
	getMindMapShowTaskProgressRollup(): boolean;
	scrollVisibleMarkdownEditorToLine(sourcePath: string, line: number): void;
	getMindMapTopicCommandAvailability(
		source: MindMapTopicCommandAvailabilitySource | null,
	): MindMapTopicCommandAvailability;
	getMindMapPresentationHistoryAvailability(
		path: string | null,
	): MindMapPresentationHistoryAvailability;
	getMindMapAuthoredDeckFrame(
		document: MindMapDocument,
		selectedDeckId: string | null,
		selectedSlideId: string | null,
	): MindMapAuthoredDeckFrame;
	executeMindMapAuthoredDeckCommand(
		document: MindMapDocument,
		command: MindMapAuthoredDeckCommand,
	): Promise<MindMapAuthoredDeckCommandResult>;
	restoreMindMapAuthoredDeckHistory(
		document: MindMapDocument,
		direction: "undo" | "redo",
		expectedStoreRevision: number,
	): Promise<boolean>;
	createMindMapAuthoredDeckPlayback(
		document: MindMapDocument,
		deckId: string,
		slideId: string,
	): MindMapAuthoredDeckPlayback | null;
	createMindMapPresentation(state: MindMapViewState): MindMapPresentation;
	hydrateMindMapDocumentState(
		document: MindMapDocument,
		basePresentation: MindMapPresentation,
	): MindMapPersistedDocumentState;
	persistMindMapDocumentState(
		request: MindMapDocumentStatePersistenceRequest,
	): Promise<void>;
	restoreMindMapDocumentPresentation(
		document: MindMapDocument,
		direction: "undo" | "redo",
	): Promise<boolean>;
	setDefaultMindMapLayout(layout: MindMapLayoutSpec): Promise<void>;
	setDefaultMindMapStyle(styleId: string): Promise<boolean>;
	setDefaultMindMapPalette(paletteId: string): Promise<boolean>;
	executeMindMapPresentationLibraryCommand(
		command: MindMapPresentationLibraryCommand,
	): Promise<MindMapPresentationLibraryCommandResult>;
	navigateToSource(source: SourceLocation): Promise<void>;
	openMindMapLink(sourcePath: string, link: MindMapInlineLink): Promise<void>;
	editMindMapNode(
		node: MindMapNodeEditSnapshot,
		newText: string,
	): Promise<MindMapNodeEditResult>;
	updateMindMapNodeBodyNote(
		node: MindMapNodeEditSnapshot,
		noteText: string,
	): Promise<MindMapNodeEditResult>;
	convertMindMapNodes(
		document: MindMapDocument,
		nodeIds: readonly string[],
		targetKind: NodeConvertTargetKind,
		sourceRevision: string,
	): Promise<MindMapTopicCommandResult>;
	dropExternalTextOntoNode(
		document: MindMapDocument,
		node: MindMapNodeEditSnapshot,
		droppedText: string,
		obsidianUri?: string,
	): Promise<MindMapTopicCommandResult>;
	extractBranchToNewNote(
		document: MindMapDocument,
		nodeId: string,
		sourceRevision: string,
	): Promise<MindMapTopicCommandResult>;
	toggleMindMapTask(
		node: MindMapNodeEditSnapshot,
	): Promise<MindMapNodeEditResult>;
	createMindMapNode(
		document: MindMapDocument,
		node: MindMapNodeEditSnapshot,
		createKind: NodeCreateKind,
	): Promise<MindMapNodeCreationResult>;
	moveMindMapNode(
		document: MindMapDocument,
		source: MindMapNodeEditSnapshot,
		target: MindMapNodeEditSnapshot,
		placement: NodeMovePlacement,
	): Promise<MindMapNodeMoveResult>;
	executeMindMapTopicCommand(
		document: MindMapDocument,
		request: MindMapTopicCommandRequest,
	): Promise<MindMapTopicCommandResult>;
}

export class MindMapView extends ItemView {
	public navigation = false;

	private readonly host: MindMapViewHost;
	private readonly session = new MindMapViewSession();
	/** Per-tab, temporary read-only presentation route. */
	private readonly slideshow = new MindMapSlideshowSession();
	/** Per-tab presenter companion; it owns no timer or browser resources. */
	private readonly speaker = new MindMapSlideshowSpeakerSession();

	private frontend: MindMapFrontend | null = null;
	private unsubscribe: (() => void) | null = null;
	private currentState: MindMapViewState | null = null;
	private currentFilePath: string | null = null;
	private structuralEditInFlight = false;
	private viewActive = false;
	private resourcesReleased = false;
	private splitSyncEnabled = false;
	private editorSyncedNodeId: string | null = null;
	private activePresentationGesture: ActivePresentationGesture | null = null;
	private selectedAuthoredDeckId: string | null = null;
	private selectedAuthoredSlideId: string | null = null;
	private authoredDeckFrame: MindMapAuthoredDeckFrame | null = null;
	private authoredDeckExportProgress: MindMapAuthoredDeckExportProgress =
		createIdleMindMapAuthoredDeckExportProgress();
	private authoredDeckExportAbortController: AbortController | null = null;
	private authoredDeckExportGeneration = 0;
	private readonly slideshowVisibleNodeIdsByStep = new Map<
		string,
		ReadonlySet<string>
	>();
	private quickSlideshowStrategy: MindMapSlideshowRouteStrategy =
		"branch-tour";
	private isAuthoredDeckPlayback = false;
	private slideshowBreadcrumbs: readonly string[] = [];
	private presenterPages: readonly MindMapSlideshowPresenterPage[] = [];
	private readonly presenterDurationByStepId = new Map<string, number | null>();
	private presenterPanel: MindMapSlideshowPresenterPanel = "none";
	private presenterFullscreen = false;
	private presenterTickTimer: number | null = null;
	private presenterTickTimerWindow: Window | null = null;
	private presenterTickIntervalMs = 0;
	private presenterFullscreenDocument: Document | null = null;
	private presenterFullscreenRequestGeneration = 0;
	private pendingViewportPersistence: {
		readonly timer: number;
		readonly timerWindow: Window;
		readonly request: MindMapDocumentStatePersistenceRequest;
	} | null = null;

	public constructor(leaf: WorkspaceLeaf, host: MindMapViewHost) {
		super(leaf);
		this.host = host;
		this.scope = new Scope(this.app.scope);
		for (const key of [
			"Tab",
			"Enter",
			"Escape",
			"F2",
			" ",
			"ArrowLeft",
			"ArrowRight",
			"ArrowUp",
			"ArrowDown",
			"Home",
			"End",
			"PageUp",
			"PageDown",
			"Delete",
			"Backspace",
			"0",
			"c",
			"x",
			"v",
			"z",
			"y",
			"g",
			"p",
			"a",
			"f",
			"b",
			"r",
			"l",
			"o",
			"s",
			"h",
			"[",
			"]",
			"【",
			"】",
		]) {
			this.scope.register(
				null,
				key,
				this.handleScopedKeyboardGesture,
			);
		}
	}

	public getViewType(): string {
		return VIEW_TYPE_MIND_MAP;
	}

	public getDisplayText(): string {
		const translator = createObMindTranslator(
			this.host.getMindMapLanguage(),
		);
		const state = this.currentState;
		if (state !== null && "source" in state && state.source !== null) {
			return translator.t("view.title-for-file", {
				name: state.source.basename,
			});
		}

		return translator.t("view.title");
	}

	public getIcon(): string {
		return OBMIND_ICON_ID;
	}

	public filePathMatches(path: string): boolean {
		return this.currentFilePath === path;
	}

	public refreshVisuals(): void {
		this.applyAppearanceMode();
		this.hydrateCurrentDocument();
		this.renderCurrentFrame();
	}

	/**
	 * Re-publishes chrome copy without rehydrating presentation annotations or
	 * changing the per-tab session. A frontend can preserve an active inline
	 * editor while replacing its static labels.
	 */
	public refreshLanguage(): void {
		this.renderCurrentFrame();
	}

	public refreshPersistedState(path: string): void {
		if (
			this.currentState?.status !== "ready" ||
			this.currentState.source.path !== path
		) {
			return;
		}
		if (this.activePresentationGesture !== null) {
			this.cancelPresentationPreview(
				this.activePresentationGesture.state.id,
			);
		}
		this.hydrateCurrentDocument();
		this.renderCurrentFrame();
	}

	/** Re-render saved-deck controls without touching annotation/session state. */
	public refreshAuthoredDeckState(path: string): void {
		if (
			this.currentState?.status !== "ready" ||
			this.currentState.source.path !== path
		) {
			return;
		}
		this.renderCurrentFrame();
	}

	public prepareForStructuralSourceChange(path: string): void {
		if (this.currentFilePath === path) {
			this.session.prepareForStructuralSourceChange();
		}
	}

	public setViewActive(active: boolean): void {
		this.viewActive = active;
		this.frontend?.execute({
			type: "set-view-active",
			active,
		});
		if (active) {
			this.syncPresenterTickLifecycle();
		} else {
			this.stopPresenterTickTimer();
			// Invalidate even a request that has not resolved yet. Its continuation
			// checks this generation and exits only fullscreen still owned by this
			// tab, so switching tabs cannot leave a late native request active.
			void this.exitPresenterFullscreen();
		}
	}

	public releaseResources(): void {
		if (this.resourcesReleased) {
			return;
		}

		this.resourcesReleased = true;
		this.setViewActive(false);
		this.flushViewportPersistence();
		this.unsubscribe?.();
		this.unsubscribe = null;
		this.host.unregisterMindMapView(this);
		this.frontend?.destroy();
		this.frontend = null;
		this.stopPresenterTickTimer();
		this.cancelAuthoredDeckExport();
		this.detachPresenterFullscreenListener();
		void this.exitPresenterFullscreen();
		this.slideshow.reset();
		this.speaker.reset();
		this.slideshowVisibleNodeIdsByStep.clear();
		this.isAuthoredDeckPlayback = false;
		this.slideshowBreadcrumbs = [];
		this.presenterPages = [];
		this.presenterDurationByStepId.clear();
		this.presenterPanel = "none";
		this.presenterFullscreen = false;
		this.authoredDeckFrame = null;
		this.authoredDeckExportProgress =
			createIdleMindMapAuthoredDeckExportProgress();
		this.selectedAuthoredDeckId = null;
		this.selectedAuthoredSlideId = null;
		this.currentState = null;
		this.currentFilePath = null;
		this.structuralEditInFlight = false;
		this.splitSyncEnabled = false;
		this.editorSyncedNodeId = null;
		this.activePresentationGesture = null;
		this.session.resetAll();
		this.contentEl.classList.remove(
			"obmind-appearance-light",
			"obmind-appearance-dark",
			"theme-light",
			"theme-dark",
		);
		delete this.contentEl.dataset.obmindAppearance;
		this.contentEl.removeClass("obmind-view");
		this.contentEl.empty();
	}

	protected onOpen(): Promise<void> {
		this.resourcesReleased = false;
		this.contentEl.empty();
		this.contentEl.addClass("obmind-view");
		this.applyAppearanceMode();

		this.frontend = this.host.createMindMapFrontend(
			this.handleFrontendEvent,
		);
		this.attachPresenterFullscreenListener();
		this.frontend.mount(this.contentEl);
		this.frontend.execute({
			type: "set-view-active",
			active: this.viewActive,
		});

		this.host.registerMindMapView(this);
		this.unsubscribe = this.host.subscribeMindMapState((state) => {
			this.renderState(state);
		});

		return Promise.resolve();
	}

	protected onClose(): Promise<void> {
		this.releaseResources();
		return Promise.resolve();
	}

	private applyAppearanceMode(): void {
		const appearanceMode = this.host.getMindMapAppearanceMode();
		const forceLight = appearanceMode === "light";
		const forceDark = appearanceMode === "dark";
		this.contentEl.classList.toggle(
			"obmind-appearance-light",
			forceLight,
		);
		this.contentEl.classList.toggle(
			"obmind-appearance-dark",
			forceDark,
		);
		this.contentEl.classList.toggle("theme-light", forceLight);
		this.contentEl.classList.toggle("theme-dark", forceDark);
		this.contentEl.dataset.obmindAppearance = appearanceMode;
	}

	private renderState(state: MindMapViewState): void {
		const previousState = this.currentState;
		const nextFilePath =
			"source" in state && state.source !== null
				? state.source.path
				: null;
		const fileChanged = this.currentFilePath !== nextFilePath;
		const directionChanged =
			previousState !== null &&
			previousState.direction !== state.direction;
		const sourceRevisionChanged =
			previousState?.status === "ready" &&
			state.status === "ready" &&
			previousState.document.sourceRevision !==
				state.document.sourceRevision;
		if (
			this.slideshow.isActive() &&
			(fileChanged || state.status !== "ready" || sourceRevisionChanged)
		) {
			const reason = fileChanged
				? "source-path-changed"
				: state.status !== "ready"
					? "source-unavailable"
					: "source-revision-changed";
			this.slideshow.markSourceStale(reason);
			this.markPresenterSourceStale(reason);
		}
		if (
			this.speaker.isActive() &&
			(fileChanged || state.status !== "ready" || sourceRevisionChanged) &&
			!this.slideshow.isActive()
		) {
			this.markPresenterSourceStale(
				fileChanged
					? "source-path-changed"
					: state.status !== "ready"
						? "source-unavailable"
						: "source-revision-changed",
			);
		}
		if (
			this.activePresentationGesture !== null &&
			(fileChanged || state.status !== "ready" || sourceRevisionChanged)
		) {
			this.restoreActivePresentationPreview();
		}

		this.currentState = state;
		this.currentFilePath = nextFilePath;
		if (fileChanged || state.status !== "ready") {
			this.editorSyncedNodeId = null;
		}
		if (fileChanged || state.status !== "ready" || sourceRevisionChanged) {
			this.cancelAuthoredDeckExport();
		}
		if (fileChanged) {
			this.authoredDeckExportProgress =
				createIdleMindMapAuthoredDeckExportProgress();
			this.authoredDeckFrame = null;
			this.selectedAuthoredDeckId = null;
			this.selectedAuthoredSlideId = null;
			this.slideshowVisibleNodeIdsByStep.clear();
		}

		if (state.status !== "ready") {
			if (
				fileChanged ||
				state.status === "idle" ||
				state.status === "unsupported" ||
				state.status === "error"
			) {
				if (fileChanged) {
					this.session.resetForSource();
				} else {
					this.session.resetInteraction();
				}
			}
		} else if (fileChanged) {
			this.flushViewportPersistence();
			this.session.resetForSource();
		} else {
			if (previousState?.status === "ready") {
				this.session.reconcileDocument(
					previousState.document,
					state.document,
				);
			}
			if (
				directionChanged &&
				this.session.getPresentationOverride() === null
			) {
				this.clearViewportForGeometryChange();
			}
		}
		if (
			state.status === "ready" &&
			(fileChanged ||
				previousState?.status !== "ready" ||
				previousState.document.sourceRevision !==
					state.document.sourceRevision)
		) {
			this.hydrateCurrentDocument(
				state,
				!fileChanged && previousState?.status === "ready"
					? "preserve"
					: "replace",
			);
		}

		this.renderCurrentFrame();
	}

	private hydrateCurrentDocument(
		state: MindMapViewState | null = this.currentState,
		viewportPolicy: "replace" | "preserve" = "replace",
	): void {
		if (state?.status !== "ready") {
			return;
		}
		const basePresentation = this.host.createMindMapPresentation(state);
		const hydrated = this.host.hydrateMindMapDocumentState(
			state.document,
			basePresentation,
		);
		this.session.hydrateDocumentState(
			hydrated.presentationOverride,
			hydrated.collapsedNodeIds,
			hydrated.viewport,
			viewportPolicy,
		);
		this.session.applyLargeMapProtection(
			state.source.path,
			resolveMindMapLargeMapProtection(state.document.root),
		);
	}

	private renderCurrentFrame(): void {
		const state = this.currentState;
		if (state === null || this.frontend === null) {
			return;
		}

		let slideshowState = this.slideshow.getState();
		let interaction = this.session.getInteractionState();
		let frontendDocument = toFrontendDocumentState(state);
		let slideshowFocus: MindMapSlideshowVisualFocus | undefined;
		let slideshowCameraTarget: MindMapSlideshowViewportTarget | null = null;
		this.slideshowBreadcrumbs = [];
		const authoredDecks =
			state.status === "ready"
				? this.host.getMindMapAuthoredDeckFrame(
						state.document,
						this.selectedAuthoredDeckId,
						this.selectedAuthoredSlideId,
					)
				: undefined;
		if (authoredDecks !== undefined) {
			this.authoredDeckFrame = authoredDecks;
			this.selectedAuthoredDeckId = authoredDecks.selectedDeckId;
			this.selectedAuthoredSlideId = authoredDecks.selectedSlideId;
		} else {
			this.authoredDeckFrame = null;
		}
		if (
			state.status === "ready" &&
			isMindMapSlideshowActive(slideshowState) &&
			slideshowState.plan !== null &&
			slideshowState.baseline !== null
		) {
			const source: MindMapSlideshowSource = {
				path: state.source.path,
				revision: state.document.sourceRevision,
			};
			if (isMindMapSlideshowSourceCurrent(slideshowState.plan, source)) {
				const step = getMindMapSlideshowCurrentStep(slideshowState);
				if (step !== null) {
					const guard = this.session.getLargeMapGuardState(
						state.source.path,
					);
					const projection = projectMindMapSlideshowStep(
						state.document.root,
						step,
						slideshowState.baseline.interaction,
						{
							maximumVisibleDepth:
								guard?.protection.requiresExplicitFullRender === true &&
								!guard.fullMapConfirmed
									? guard.protection.initialVisibleDepthLimit
									: null,
						},
					);
					if (projection !== null) {
						interaction = projection.interaction;
						slideshowFocus = projection.slideshowFocus;
						slideshowCameraTarget = projection.viewportTarget;
						this.slideshowBreadcrumbs = projection.breadcrumbs.map(
							(breadcrumb) => breadcrumb.text,
						);
						const visibleNodeIds =
							this.slideshowVisibleNodeIdsByStep.get(step.id);
						if (visibleNodeIds !== undefined) {
							const guardedVisibleNodeIds =
								this.limitSlideshowVisibleNodeIds(
									state.document,
									step.targetNodeId,
									visibleNodeIds,
								);
							if (guardedVisibleNodeIds === null) {
								this.slideshow.markSourceStale("plan-invalid");
								this.markPresenterSourceStale("plan-invalid");
								interaction = slideshowState.baseline.interaction;
								slideshowFocus = undefined;
								slideshowCameraTarget = null;
								this.slideshowBreadcrumbs = [];
								slideshowState = this.slideshow.getState();
							}
						}
						if (
							slideshowState.status !== "stale" &&
							(projection.focusRootNodeId !== null ||
								projection.visibleDepthLimit !== null)
						) {
							frontendDocument = {
								status: "ready",
								source: state.source,
								document: createSlideshowVisibleDocument(
									state.document,
									projection.visibleNodeIds,
								),
							};
						}
					} else {
						this.slideshow.markSourceStale("plan-invalid");
						this.markPresenterSourceStale("plan-invalid");
						slideshowState = this.slideshow.getState();
					}
				}
			}
		}
		if (
			state.status === "ready" &&
			isMindMapSlideshowActive(slideshowState) &&
			slideshowState.plan !== null
		) {
			this.synchronizePresenterWithRoute(slideshowState, state);
			slideshowState = this.slideshow.getState();
		} else if (
			slideshowState.status === "inactive" &&
			this.speaker.getState().status !== "inactive"
		) {
			// A route exit is an explicit boundary. Keep no presenter-only state
			// alive if a host reset left the base route inactive.
			this.resetPresenterSession();
		}

		const effectivePresentation = this.getEffectivePresentation(state);
		if (
			interaction.selectedDecorationId !== null &&
			!effectivePresentation.decorations.some(
				(decoration) => decoration.id === interaction.selectedDecorationId,
			)
		) {
			interaction = { ...interaction, selectedDecorationId: null };
		}

		const presenter = this.createPresenterFrame();
		this.frontend.update({
			document: frontendDocument,
			language: this.host.getMindMapLanguage(),
			appearanceMode: this.host.getMindMapAppearanceMode(),
			colorScheme: this.resolveColorScheme(),
			presentation: effectivePresentation,
			interaction,
				interactionMode:
					isMindMapSlideshowActive(slideshowState) ||
					slideshowState.status === "stale"
						? "slideshow"
						: "edit",
				slideshow:
					slideshowState.status === "inactive"
						? undefined
						: slideshowState,
			...(slideshowFocus === undefined ? {} : { slideshowFocus }),
			...(slideshowCameraTarget === null ? {} : { slideshowCameraTarget }),
			...(presenter === null ? {} : { presenter }),
			largeMapGuard:
				state.status === "ready"
					? this.session.getLargeMapGuardState(state.source.path)
					: null,
			splitSyncEnabled: this.splitSyncEnabled,
			...(this.editorSyncedNodeId === null
				? {}
				: { editorSyncedNodeId: this.editorSyncedNodeId }),
			showTaskProgressRollup: this.host.getMindMapShowTaskProgressRollup(),
			capabilities: this.host.getMindMapFrontendCapabilities(),
			topicCommandAvailability:
				this.host.getMindMapTopicCommandAvailability(
					state.status === "ready"
						? {
								path: state.source.path,
								sourceRevision: state.document.sourceRevision,
							}
						: null,
				),
			presentationHistoryAvailability:
				this.host.getMindMapPresentationHistoryAvailability(
					state.status === "ready" ? state.source.path : null,
				),
			...(authoredDecks === undefined ? {} : { authoredDecks }),
			...(authoredDecks === undefined
				? {}
				: { authoredDeckExport: this.createAuthoredDeckExportFrame() }),
		});
	}

	private resolveColorScheme(): MindMapColorScheme {
		const appearanceMode = this.host.getMindMapAppearanceMode();
		const themeHost = this.contentEl.closest<HTMLElement>(
			".theme-light, .theme-dark",
		);
		const hostColorScheme =
			themeHost?.classList.contains("theme-light") === true
				? "light"
				: "dark";
		return resolveMindMapColorScheme(
			appearanceMode,
			hostColorScheme,
		);
	}

	private t(
		key: ObMindTranslationKey,
		values?: ObMindTranslationValues,
	): string {
		return createObMindTranslator(this.host.getMindMapLanguage()).t(
			key,
			values,
		);
	}

	private getEffectivePresentation(
		state: MindMapViewState,
	): MindMapPresentation {
		return (
			this.session.getViewPresentationOverride() ??
			this.session.getDocumentPresentationOverride() ??
			this.host.createMindMapPresentation(state)
		);
	}

	private readonly handleScopedKeyboardGesture = (
		event: KeyboardEvent,
	): false | void => {
		const target = event.target;
		const doc = this.contentEl.ownerDocument;
		const slideshowReadOnly = this.isSlideshowReadOnly();
		const targetInView =
			target !== null && this.contentEl.contains(target as Node);
		const targetIsNeutralBody =
			slideshowReadOnly &&
			(target === doc.body || target === doc.documentElement) &&
			doc.querySelector(".modal-container") === null;
		if (
			this.frontend === null ||
			(!targetInView && !targetIsNeutralBody)
		) {
			return;
		}
		if (
			target instanceof HTMLElement &&
			target.closest(".obmind-image-lightbox") !== null &&
			event.key !== "Escape"
		) {
			return;
		}
		if (
			!slideshowReadOnly &&
			isExternalEditableControlTarget(
				target,
				isUndoRedoKeyboardEvent(event),
			)
		) {
			return;
		}
		if (
			slideshowReadOnly &&
			target instanceof HTMLElement &&
			event.key !== "Escape"
		) {
			if (
				target.closest(
					"input, select, textarea, [contenteditable='true']",
				) !== null
			) {
				return;
			}
			if (
				target.closest("button") !== null &&
				(event.key === "Tab" ||
					((event.key === " " || event.key === "Enter") &&
						target.closest(".obmind-node-content") === null))
			) {
				return;
			}
		}

		const handled = this.frontend.execute({
			type: "keyboard-gesture",
			gesture: {
				altKey: event.altKey,
				ctrlKey: event.ctrlKey,
				isComposing: event.isComposing,
				key: event.key,
				metaKey: event.metaKey,
				repeat: event.repeat,
				shiftKey: event.shiftKey,
			},
		});
		// While a temporary presentation is active, this scope owns every
		// registered editing shortcut even when it is not a route-navigation
		// shortcut. Returning it to Obsidian here could otherwise let a workspace
		// command (for example Undo, Delete, or Tab) escape the read-only mode.
		if (
			!handled &&
			(!slideshowReadOnly || !shouldConsumeSlideshowAuthoringShortcut(event))
		) {
			return;
		}

		event.preventDefault();
		event.stopImmediatePropagation();
		return false;
	};

	private readonly handleFrontendEvent: MindMapFrontendEventSink = async (
		event: MindMapFrontendEvent,
	): Promise<void> => {
		switch (event.type) {
			case "start-slideshow":
				this.startSlideshow();
				return;
			case "slideshow-control":
				this.controlSlideshow(event.action);
				return;
			case "slideshow-presenter-control":
				await this.controlPresenter(event.action);
				return;
			case "slideshow-presenter-go-to-page":
				this.goToPresenterPage(event.pageIndex);
				return;
			case "slideshow-presenter-pointer":
				this.updatePresenterPointer(event.tool, event.position);
				return;
			case "slideshow-presenter-spotlight-radius":
				this.setPresenterSpotlightRadius(event.radius);
				return;
				case "select-authored-deck":
					if (!this.isSlideshowReadOnly()) {
						this.selectedAuthoredDeckId = event.deckId;
						this.selectedAuthoredSlideId = null;
						this.renderCurrentFrame();
					}
					return;
				case "select-authored-deck-slide":
					if (!this.isSlideshowReadOnly()) {
						this.selectedAuthoredDeckId = event.deckId;
						this.selectedAuthoredSlideId = event.slideId;
						this.renderCurrentFrame();
					}
					return;
				case "create-authored-deck":
					await this.executeAuthoredDeckCommand({
						type: "create-deck",
						expectedStoreRevision: event.expectedStoreRevision,
						title: event.title,
					});
					return;
				case "rename-authored-deck":
					await this.executeAuthoredDeckCommand({
						type: "rename-deck",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						title: event.title,
					});
					return;
				case "delete-authored-deck":
					await this.executeAuthoredDeckCommand({
						type: "delete-deck",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
					});
					return;
				case "add-authored-deck-slide":
					await this.executeAuthoredDeckCommand({
						type: "add-slide",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						kind: event.kind,
						targetNodeIds: [...event.targetNodeIds],
					});
					return;
				case "generate-authored-deck-slides":
					await this.executeAuthoredDeckCommand({
						type: "generate-slides",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						kind: event.kind,
					});
					return;
				case "duplicate-authored-deck-slide":
					await this.executeAuthoredDeckCommand({
						type: "copy-slide",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						slideId: event.slideId,
						expectedSlideRevision: event.expectedSlideRevision,
					});
					return;
				case "delete-authored-deck-slide":
					await this.executeAuthoredDeckCommand({
						type: "delete-slide",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						slideId: event.slideId,
						expectedSlideRevision: event.expectedSlideRevision,
					});
					return;
				case "reorder-authored-deck-slide":
					await this.executeAuthoredDeckCommand({
						type: "reorder-slides",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						slideId: event.slideId,
						destinationIndex: event.destinationIndex,
					});
					return;
				case "update-authored-deck-slide":
					await this.executeAuthoredDeckCommand({
						type: "update-slide",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						slideId: event.slideId,
						expectedSlideRevision: event.expectedSlideRevision,
						patch: event.patch,
					});
					return;
				case "update-authored-deck-settings":
					await this.executeAuthoredDeckCommand({
						type: "update-deck",
						expectedStoreRevision: event.expectedStoreRevision,
						deckId: event.deckId,
						expectedDeckRevision: event.expectedDeckRevision,
						patch: event.patch,
					});
					return;
				case "authored-deck-history":
					if (!this.isSlideshowReadOnly()) {
						await this.restoreAuthoredDeckHistory(
							event.direction,
							event.expectedStoreRevision,
						);
					}
					return;
				case "play-authored-deck-slide":
					await this.startAuthoredDeckPlayback(event.deckId, event.slideId);
					return;
				case "request-authored-deck-export":
					await this.startAuthoredDeckExport(event);
					return;
				case "cancel-authored-deck-export":
					this.cancelAuthoredDeckExport(event.deckId);
					return;
				case "change-appearance":
				await this.host.setAppearanceMode(event.appearanceMode);
				return;
			case "change-language":
				await this.host.setMindMapLanguage(event.language);
				return;
			case "navigate-to-source":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.host.navigateToSource(event.source);
				return;
			case "toggle-node":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.toggleNode(event.nodeId);
				return;
			case "toggle-task":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.toggleTask(event.nodeId, event.sourceSnapshot);
				return;
			case "reveal-node":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.revealNode(event.nodeId);
				return;
			case "open-node-link":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.host.openMindMapLink(event.sourcePath, event.link);
				return;
			case "edit-node-text":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.editNodeText(
					event.nodeId,
					event.expectedText,
					event.sourceSnapshot,
					event.text,
					event.continuation,
				);
				return;
			case "create-node":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.createNode(
					event.nodeId,
					event.relation,
					event.sourceSnapshot,
				);
				return;
			case "move-node":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.moveNode(
					event.sourceNodeId,
					event.targetNodeId,
					event.placement,
					event.sourceSnapshot,
					event.targetSnapshot,
				);
				return;
			case "execute-topic-command":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.executeTopicCommand(event);
				return;
			case "edit-node-body-note":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.updateNodeBodyNote(
					event.nodeId,
					event.sourceSnapshot,
					event.noteText,
				);
				return;
			case "convert-nodes":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.convertNodes(
					event.nodeIds,
					event.targetKind,
					event.sourceRevision,
				);
				return;
			case "hover-node-link":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				if (
					isLocalMindMapLinkTarget(event.link.target) &&
					event.targetElement instanceof HTMLElement
				) {
					const hoverWin = event.targetElement.ownerDocument.defaultView;
					const HoverEventCtor = hoverWin?.MouseEvent ?? MouseEvent;
					this.app.workspace.trigger("hover-link", {
						event: new HoverEventCtor("mouseover", { bubbles: true }),
						source: "obmind",
						hoverParent: this,
						targetEl: event.targetElement,
						linktext: event.link.target,
						sourcePath: event.sourcePath,
					});
				}
				return;
			case "drop-external-onto-node":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.dropExternalOntoNode(
					event.nodeId,
					event.sourceSnapshot,
					event.droppedText,
					event.obsidianUri,
				);
				return;
			case "extract-branch":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.extractBranch(event.nodeId, event.sourceRevision);
				return;
			case "expand-all":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.expandAll();
				return;
			case "collapse-all":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.collapseAll();
				return;
			case "fold-to-level":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.foldToLevel(event.level);
				return;
			case "set-subtree-collapsed":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.setSubtreeCollapsed(event.nodeId, event.collapsed);
				return;
			case "toggle-split-sync":
				this.toggleSplitSync();
				return;
			case "change-layout": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				if (event.scope === "default") {
					await this.applyDefaultLayoutChange(event.layout);
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				await this.applyPresentationChange(
					{
						...current,
						revision: current.revision + 1,
						layout: event.layout,
					},
					event.scope,
					["layout", "viewport"],
				);
				return;
			}
			case "change-style": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				if (event.scope === "default") {
					await this.applyDefaultStyleChange(event.styleId);
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				const changed = applyMindMapPresentationPatch(
					current,
					{ styleId: event.styleId },
					{ capabilities: this.host.getMindMapFrontendCapabilities() },
				);
				await this.applyPresentationChange(
					changed,
					event.scope,
					["style", "viewport"],
				);
				return;
			}
			case "change-palette": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				if (event.scope === "default") {
					await this.applyDefaultPaletteChange(event.paletteId);
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				const changed = applyMindMapPresentationPatch(
					current,
					{ paletteId: event.paletteId },
					{ capabilities: this.host.getMindMapFrontendCapabilities() },
				);
				await this.applyPresentationChange(
					changed,
					event.scope,
					["palette"],
					"preserve",
				);
				return;
			}
			case "change-global-font": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				const changed = applyMindMapPresentationPatch(
					current,
					{ fontFamilyId: event.fontFamilyId },
					{ capabilities: this.host.getMindMapFrontendCapabilities() },
				);
				await this.applyPresentationChange(
					changed,
					event.scope,
					["font-family", "viewport"],
					"clear",
				);
				return;
			}
			case "change-connector-width": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				const changed = applyMindMapPresentationPatch(
					current,
					{ connectorWidthId: event.connectorWidthId },
					{ capabilities: this.host.getMindMapFrontendCapabilities() },
				);
				await this.applyPresentationChange(
					changed,
					event.scope,
					["connector-width"],
					"preserve",
				);
				return;
			}
			case "change-connector-profile": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				const changed = applyMindMapPresentationPatch(
					current,
					{ connectorProfileId: event.connectorProfileId },
					{ capabilities: this.host.getMindMapFrontendCapabilities() },
				);
				await this.applyPresentationChange(
					changed,
					event.scope,
					["connector-profile"],
					"preserve",
				);
				return;
			}
			case "replace-presentation": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const current = this.getPresentationForScope(event.scope);
				await this.applySemanticPresentationPatch(
					createMindMapPresentationPatch(current, event.presentation),
					event.scope,
					createMindMapPresentationHistoryAction(
						"history.replace-presentation",
					),
				);
				return;
			}
			case "apply-presentation-patch":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.applySemanticPresentationPatch(
					event.patch,
					event.scope,
					event.action,
				);
				return;
			case "preview-presentation-patch":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				this.previewPresentationPatch(
					event.gestureId,
					event.patch,
					event.action,
				);
				return;
			case "commit-presentation-preview":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.commitPresentationPreview(event.gestureId);
				return;
			case "cancel-presentation-preview":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				this.cancelPresentationPreview(event.gestureId);
				return;
			case "manage-presentation-library": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const result =
					await this.host.executeMindMapPresentationLibraryCommand(
						event.command,
					);
				if (result.outcome === "stale") {
					// The host has left the library untouched. Rebuild this frame from
					// its authoritative registry before asking the frontend to discard
					// the old draft and explain the recoverable conflict.
					this.renderCurrentFrame();
					this.frontend?.execute({
						type: "presentation-library-conflict",
						conflict: result.conflict,
					});
					return;
				}
				if (result.selectedStyleId !== undefined) {
					await this.applySemanticPresentationPatch(
						{ styleId: result.selectedStyleId },
						"document",
						createMindMapPresentationHistoryAction(
							"history.create-custom-style",
						),
					);
				}
				if (result.selectedPaletteId !== undefined) {
					await this.applySemanticPresentationPatch(
						{ paletteId: result.selectedPaletteId },
						"document",
						createMindMapPresentationHistoryAction(
							"history.create-custom-palette",
						),
					);
				}
				return;
			}
			case "presentation-history":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				await this.restorePresentationHistory(event.direction);
				return;
			case "fit-view":
				this.frontend?.execute({ type: "fit-view" });
				return;
			case "change-focus-root": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const state = this.currentState;
				if (
					state?.status === "ready" &&
					this.session.setFocusRoot(
						state.document.root,
						event.nodeId,
					)
				) {
					this.renderCurrentFrame();
				}
				return;
			}
			case "change-visible-depth": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const state = this.currentState;
				const guard =
					state?.status === "ready"
						? this.session.getLargeMapGuardState(state.source.path)
						: null;
				if (
					event.depth === null &&
					state?.status === "ready" &&
					guard?.protection.requiresExplicitFullRender === true &&
					!guard.fullMapConfirmed
				) {
					if (this.session.confirmLargeMapFullRender(state.source.path)) {
						this.renderCurrentFrame();
					}
					return;
				}
				if (this.session.setVisibleDepthLimit(event.depth)) {
					this.renderCurrentFrame();
				}
				return;
			}
			case "show-full-large-map": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const state = this.currentState;
				if (
					state?.status === "ready" &&
					this.session.confirmLargeMapFullRender(
						state.source.path,
					)
				) {
					this.renderCurrentFrame();
				}
				return;
			}
			case "change-minimap-visibility":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				if (this.session.setMinimapVisible(event.visible)) {
					this.renderCurrentFrame();
				}
				return;
			case "select-decoration": {
				if (this.isSlideshowReadOnly()) {
					return;
				}
				const availableDecorations =
					this.currentState !== null
						? this.getEffectivePresentation(this.currentState).decorations
						: undefined;
				if (
					this.session.setSelectedDecoration(
						event.decorationId,
						availableDecorations,
					)
				) {
					this.renderCurrentFrame();
				}
				return;
			}
			case "selection-change":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				this.session.setSelection(
					event.selectedNodeIds,
					event.primaryNodeId,
					event.anchorNodeId,
				);
				this.renderCurrentFrame();
				if (
					this.splitSyncEnabled &&
					this.viewActive &&
					event.primaryNodeId !== null &&
					this.currentState?.status === "ready"
				) {
					const targetNode = findMindMapNodeInTree(
						this.currentState.document.root,
						event.primaryNodeId,
					);
					if (targetNode !== null) {
						const line =
							targetNode.kind === "root"
								? 0
								: targetNode.source.line;
						this.host.scrollVisibleMarkdownEditorToLine(
							this.currentState.source.path,
							line,
						);
					}
				}
				return;
			case "viewport-change":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				this.session.setViewport(event.viewport);
				this.scheduleViewportPersistence();
				return;
			case "focus-change":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				this.session.setFocusedNode(event.nodeId);
				this.renderCurrentFrame();
				return;
			case "hover-change":
				if (this.isSlideshowReadOnly()) {
					return;
				}
				this.session.setHoveredNode(event.nodeId);
				this.renderCurrentFrame();
				return;
		}
	};

	private isSlideshowReadOnly(): boolean {
		const state = this.slideshow.getState();
		return (
			isMindMapSlideshowActive(state) ||
			state.status === "stale" ||
			this.speaker.getState().status !== "inactive"
		);
	}

	private limitSlideshowVisibleNodeIds(
		document: MindMapDocument,
		targetNodeId: string,
		visibleNodeIds: ReadonlySet<string>,
	): ReadonlySet<string> | null {
		const guard = this.session.getLargeMapGuardState(document.root.source.path);
		if (
			guard?.protection.requiresExplicitFullRender !== true ||
			guard.fullMapConfirmed
		) {
			return visibleNodeIds;
		}
		return limitMindMapSlideshowVisibleNodeIds(
			document.root,
			visibleNodeIds,
			targetNodeId,
			{
				maximumTargetDepth:
					guard.protection.initialVisibleDepthLimit ?? 0,
				maximumVisibleNodes: Math.max(
					1,
					guard.protection.initialVisibleNodeCount,
				),
				maximumTargetPathNodes: AUTHORED_DECK_MAX_TARGET_PATH_NODES,
			},
		);
	}

	private async executeAuthoredDeckCommand(
		command: MindMapAuthoredDeckCommand,
	): Promise<void> {
		if (this.isSlideshowReadOnly()) {
			return;
		}
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			this.resourcesReleased ||
			command.expectedStoreRevision === null ||
			!Number.isSafeInteger(command.expectedStoreRevision) ||
			command.expectedStoreRevision < 1 ||
			("expectedDeckRevision" in command && command.expectedDeckRevision < 1) ||
			("expectedSlideRevision" in command && command.expectedSlideRevision < 1)
		) {
			this.renderCurrentFrame();
			return;
		}

		const result = await this.host.executeMindMapAuthoredDeckCommand(
			state.document,
			command,
		);
		if (this.resourcesReleased) {
			return;
		}
		if (result.outcome === "applied") {
			const previousDeckId = this.selectedAuthoredDeckId;
			const previousSlideId = this.selectedAuthoredSlideId;
			this.selectedAuthoredDeckId = result.selectedDeckId;
			// Deck-wide edits do not carry a slide ID. Retain the existing slide
			// selection when the command stayed in the same deck; the next immutable
			// frame still validates it and falls back safely after a deletion.
			this.selectedAuthoredSlideId =
				result.selectedSlideId ??
				(result.selectedDeckId === previousDeckId ? previousSlideId : null);
		}
		// A stale result deliberately rebuilds the immutable frame from the host's
		// current plugin-data snapshot. The frontend never retries a queued edit.
		this.renderCurrentFrame();
	}

	private async restoreAuthoredDeckHistory(
		direction: "undo" | "redo",
		expectedStoreRevision: number,
	): Promise<void> {
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			this.resourcesReleased ||
			!Number.isSafeInteger(expectedStoreRevision) ||
			expectedStoreRevision < 1
		) {
			return;
		}
		await this.host.restoreMindMapAuthoredDeckHistory(
			state.document,
			direction,
			expectedStoreRevision,
		);
		if (!this.resourcesReleased) {
			this.renderCurrentFrame();
		}
	}

	private createAuthoredDeckExportFrame(): MindMapAuthoredDeckExportFrame {
		const videoEncoder = createBrowserMindMapDeckVideoEncoder(
			this.contentEl.ownerDocument,
		);
		const formats: MindMapAuthoredDeckExportFormat[] = [
			"pdf",
			"png-sequence",
			"jpeg-sequence",
		];
		if (videoEncoder.supported) {
			formats.push("webm");
		}
		return {
			capabilities: {
				formats,
				supportsWebm: videoEncoder.supported,
				maxSlides: AUTHORED_DECK_EXPORT_MAX_SLIDES,
				defaultFramesPerSecond: AUTHORED_DECK_EXPORT_DEFAULT_FPS,
			},
			progress: {
				...this.authoredDeckExportProgress,
				deckId: this.authoredDeckExportProgress.deckId,
				format: this.authoredDeckExportProgress.format,
				fileName: this.authoredDeckExportProgress.fileName,
			},
		};
	}

	private async startAuthoredDeckExport(
		request: Extract<
			MindMapFrontendEvent,
			{ readonly type: "request-authored-deck-export" }
		>,
	): Promise<void> {
		const state = this.currentState;
		const deckFrame = this.authoredDeckFrame;
		const deck = deckFrame?.decks.find((candidate) => candidate.id === request.deckId);
		const capabilities = this.createAuthoredDeckExportFrame().capabilities;
		if (
			this.resourcesReleased ||
			state?.status !== "ready" ||
			this.isSlideshowReadOnly() ||
			deck === undefined ||
			deck.slides.length === 0 ||
			this.authoredDeckExportAbortController !== null ||
			!capabilities.formats.includes(request.format) ||
			!Number.isSafeInteger(request.framesPerSecond) ||
			request.framesPerSecond < 1 ||
			request.framesPerSecond > 60
		) {
			return;
		}

		const controller = new AbortController();
		const generation = ++this.authoredDeckExportGeneration;
		this.authoredDeckExportAbortController = controller;
		this.authoredDeckExportProgress = {
			status: "capturing",
			deckId: request.deckId,
			format: request.format,
			fileName: request.fileName,
			completed: 0,
			total: 0,
			fraction: 0,
			error: null,
		};
		this.renderCurrentFrame();

		void this.performAuthoredDeckExport(
			request,
			deck,
			state,
			generation,
			controller,
		).catch((error: unknown) => {
			if (controller.signal.aborted || isMindMapDeckExportAborted(error)) {
				return;
			}
			if (
				this.authoredDeckExportGeneration === generation &&
				!this.resourcesReleased
			) {
				this.authoredDeckExportProgress = {
					status: "error",
					deckId: request.deckId,
					format: request.format,
					fileName: request.fileName,
					completed: this.authoredDeckExportProgress.completed,
					total: this.authoredDeckExportProgress.total,
					fraction: this.authoredDeckExportProgress.fraction,
					error: { key: "frontend.deck.export.failed" },
				};
				this.renderCurrentFrame();
			}
		}).finally(() => {
			if (this.authoredDeckExportGeneration === generation) {
				this.authoredDeckExportAbortController = null;
			}
		});
	}

	private cancelAuthoredDeckExport(deckId?: string): void {
		const active = this.authoredDeckExportProgress;
		if (
			deckId !== undefined &&
			active.deckId !== null &&
			active.deckId !== deckId
		) {
			return;
		}
		const controller = this.authoredDeckExportAbortController;
		if (controller === null && !isMindMapDeckExportProgressActive(active.status)) {
			return;
		}
		this.authoredDeckExportGeneration += 1;
		controller?.abort();
		this.authoredDeckExportAbortController = null;
		if (!this.resourcesReleased) {
			this.authoredDeckExportProgress = {
				...active,
				status: "cancelled",
				error: null,
			};
			this.renderCurrentFrame();
		}
	}

	private async performAuthoredDeckExport(
		request: Extract<
			MindMapFrontendEvent,
			{ readonly type: "request-authored-deck-export" }
		>,
		deck: MindMapAuthoredDeck,
		state: Extract<MindMapViewState, { readonly status: "ready" }>,
		generation: number,
		controller: AbortController,
	): Promise<void> {
		const firstSlide =
			deck.slides.find((slide) => slide.status === "attached") ??
			deck.slides[0];
		if (firstSlide === undefined) {
			throw new MindMapExportError(
				"The saved presentation has no slides.",
				"invalid-options",
			);
		}
		const playback = this.host.createMindMapAuthoredDeckPlayback(
			state.document,
			deck.id,
			firstSlide.id,
		);
		if (playback === null || playback.plan.steps.length === 0) {
			throw new MindMapExportError(
				"The saved presentation has no attached slides.",
				"invalid-options",
			);
		}
		if (
			playback.plan.truncated ||
			playback.plan.steps.length > AUTHORED_DECK_EXPORT_MAX_SLIDES
		) {
			throw new MindMapExportError(
				"The saved presentation is too large to export.",
				"too-large",
			);
		}

		const ownerDocument = this.contentEl.ownerDocument;
		const renderer = this.frontend;
		if (renderer?.captureDetachedExportScene === undefined) {
			throw new MindMapExportError(
				"The frontend renderer is unavailable.",
				"scene-unavailable",
			);
		}
		const slideById = new Map(deck.slides.map((slide) => [slide.id, slide]));
		const dependencies = createBrowserMindMapExporterDependencies(ownerDocument);
		const captureRequest: MindMapExportCaptureRequest = { scope: "full-map" };
		const frames: MindMapDeckExportFrame[] = [];
		const total = playback.plan.steps.length;
		const scheme = this.resolveColorScheme();
		const presentation = this.getEffectivePresentation(state);
		const presentationRevision = presentation.revision;
		const baselineInteraction = this.session.getInteractionState();

		for (const [index, step] of playback.plan.steps.entries()) {
			this.assertAuthoredDeckExportCurrent(
				state,
				presentationRevision,
				generation,
				controller.signal,
			);
			this.publishAuthoredDeckExportProgress({
				status: "capturing",
				deckId: request.deckId,
				format: request.format,
				fileName: request.fileName,
				completed: index,
				total,
				fraction: index / total,
				error: null,
			});
			const projection = projectMindMapSlideshowStep(
				state.document.root,
				step,
				baselineInteraction,
			);
			if (projection === null) {
				throw new MindMapExportError(
					"The saved presentation route is stale.",
					"scene-unavailable",
				);
			}
			const requestedVisibleNodeIds =
				playback.visibleNodeIdsByStep.get(step.id) ?? projection.visibleNodeIds;
			const visibleNodeIds = this.limitSlideshowVisibleNodeIds(
				state.document,
				step.targetNodeId,
				requestedVisibleNodeIds,
			);
			if (visibleNodeIds === null) {
				throw new MindMapExportError(
					"The saved presentation target is too deeply nested to export safely.",
					"too-large",
				);
			}
			const visibleDocument = createSlideshowVisibleDocument(
				state.document,
				visibleNodeIds,
			);
			const input = this.createAuthoredDeckExportRenderInput(
				state,
				visibleDocument.root,
				projection.interaction,
				presentation,
				scheme,
			);
			const scene = await renderer.captureDetachedExportScene(
				input,
				captureRequest,
				controller.signal,
				(progress) => {
					const local = progress.total > 0
						? progress.completed / progress.total
						: progress.stage === "complete"
							? 1
							: 0;
					this.publishAuthoredDeckExportProgress({
						status: "capturing",
						deckId: request.deckId,
						format: request.format,
						fileName: request.fileName,
						completed: index,
						total,
						fraction: Math.min(1, (index + local * 0.8) / total),
						error: null,
					});
				},
			);
			const slideId = parseAuthoredDeckSlideId(step.id) ?? step.id;
			const slide = slideById.get(slideId);
			const stageScene = createMindMapDeckStageScene(scene, {
				aspectRatio: deck.aspectRatio,
				chromeTheme: deck.chromeTheme,
				hostColorScheme: scheme,
				padding: slide?.camera.padding ?? AUTHORED_DECK_EXPORT_DEFAULT_STAGE_PADDING,
				alignment: slide?.camera.alignment ?? "center",
			});
			const rasterFormat = request.format === "png-sequence" ? "png" : "jpeg";
			this.publishAuthoredDeckExportProgress({
				status: "encoding",
				deckId: request.deckId,
				format: request.format,
				fileName: request.fileName,
				completed: index,
				total,
				fraction: index / total,
				error: null,
			});
			const imageArtifact = await createMindMapExportArtifact(
				stageScene,
				{
					format: rasterFormat,
					fileName: `${request.fileName}-${String(index + 1)}`,
					background: "theme",
					padding: 0,
					scope: "full-map",
					dpi: AUTHORED_DECK_EXPORT_DEFAULT_DPI,
					...(rasterFormat === "jpeg" ? { jpegQuality: 0.94 } : {}),
				},
				dependencies,
				{
					signal: controller.signal,
					onProgress: (progress) => {
						const local = progress.state === "completed" ? 1 : progress.fraction ?? 0;
						this.publishAuthoredDeckExportProgress({
							status: "encoding",
							deckId: request.deckId,
							format: request.format,
							fileName: request.fileName,
							completed: index,
							total,
							fraction: Math.min(1, (index + local * 0.95) / total),
							error: null,
						});
					},
				} satisfies MindMapExportExecutionContext,
			);
			const stageCount = Math.max(1, playback.plan.steps.filter((candidate) =>
				(parseAuthoredDeckSlideId(candidate.id) ?? candidate.id) === slideId,
			).length);
			frames.push({
				slideId: `${slideId}:stage:${String(step.id)}`,
				title:
					slide?.title.trim() ||
					slide?.targetLabel ||
					this.t("frontend.presenter.page.number", { index: index + 1 }),
				bytes: new Uint8Array(imageArtifact.bytes),
				mimeType: rasterFormat === "png" ? "image/png" : "image/jpeg",
				pixelWidth: imageArtifact.width,
				pixelHeight: imageArtifact.height,
				dpi: AUTHORED_DECK_EXPORT_DEFAULT_DPI,
				durationMs: Math.max(
					250,
					Math.round(
						(slide?.durationMs ?? AUTHORED_DECK_EXPORT_DEFAULT_DURATION_MS) /
							stageCount,
					),
				),
			});
		}

		this.assertAuthoredDeckExportCurrent(
			state,
			presentationRevision,
			generation,
			controller.signal,
		);
		this.publishAuthoredDeckExportProgress({
			status: "encoding",
			deckId: request.deckId,
			format: request.format,
			fileName: request.fileName,
			completed: total,
			total,
			fraction: 0.95,
			error: null,
		});
		const videoEncoder = createBrowserMindMapDeckVideoEncoder(ownerDocument);
		const artifact = await createMindMapDeckExportArtifact(
			frames,
			{
				format: request.format,
				fileName: request.fileName,
				framesPerSecond: request.framesPerSecond,
			},
			request.format === "webm" ? { videoEncoder } : {},
			controller.signal,
			(completed, aggregateTotal) => {
				this.publishAuthoredDeckExportProgress({
					status: "encoding",
					deckId: request.deckId,
					format: request.format,
					fileName: request.fileName,
					completed: total,
					total,
					fraction:
						0.8 +
						0.15 * Math.min(1, aggregateTotal > 0 ? completed / aggregateTotal : 1),
					error: null,
				});
			},
		);
		this.assertAuthoredDeckExportCurrent(
			state,
			presentationRevision,
			generation,
			controller.signal,
		);
		this.publishAuthoredDeckExportProgress({
			status: "saving",
			deckId: request.deckId,
			format: request.format,
			fileName: request.fileName,
			completed: total,
			total,
			fraction: 0.98,
			error: null,
		});
		await createBrowserDownloadMindMapDeckExportSink(ownerDocument).save(artifact);
		this.assertAuthoredDeckExportCurrent(
			state,
			presentationRevision,
			generation,
			controller.signal,
		);
		this.publishAuthoredDeckExportProgress({
			status: "completed",
			deckId: request.deckId,
			format: request.format,
			fileName: artifact.fileName,
			completed: total,
			total,
			fraction: 1,
			error: null,
		});
	}

	private createAuthoredDeckExportRenderInput(
		state: Extract<MindMapViewState, { readonly status: "ready" }>,
		root: MindMapNode,
		interaction: MindMapInteractionState,
		presentation: MindMapPresentation,
		scheme: MindMapColorScheme,
	): MindMapRenderInput {
		return {
			root,
			sourceRevision: state.document.sourceRevision,
			language: this.host.getMindMapLanguage(),
			interactionMode: "slideshow",
			colorScheme: scheme,
			presentation,
			interaction: {
				...interaction,
				collapsedNodeIds: new Set(),
				selectedNodeIds: new Set(),
				primarySelectedNodeId: null,
				selectionAnchorNodeId: null,
				focusedNodeId: null,
				hoveredNodeId: null,
				focusRootNodeId: null,
				visibleDepthLimit: null,
				selectedDecorationId: null,
				viewport: null,
			},
			topicCommandAvailability: this.host.getMindMapTopicCommandAvailability({
				path: state.source.path,
				sourceRevision: state.document.sourceRevision,
			}),
		};
	}

	private assertAuthoredDeckExportCurrent(
		state: Extract<MindMapViewState, { readonly status: "ready" }>,
		presentationRevision: number,
		generation: number,
		signal: AbortSignal,
	): void {
		throwIfMindMapExportAborted(signal);
		if (
			this.resourcesReleased ||
			this.authoredDeckExportGeneration !== generation ||
			this.currentState?.status !== "ready" ||
			this.currentState.source.path !== state.source.path ||
			this.currentState.document.sourceRevision !== state.document.sourceRevision ||
			this.getEffectivePresentation(this.currentState).revision !==
				presentationRevision
		) {
			throw new MindMapExportError(
				"The presentation source changed during export.",
				"aborted",
			);
		}
	}

	private publishAuthoredDeckExportProgress(
		progress: MindMapAuthoredDeckExportProgress,
	): void {
		if (this.resourcesReleased) {
			return;
		}
		this.authoredDeckExportProgress = {
			...progress,
			error: progress.error === null ? null : { ...progress.error },
		};
		this.renderCurrentFrame();
	}

	private async startAuthoredDeckPlayback(
		deckId: string,
		slideId: string,
	): Promise<void> {
		const state = this.currentState;
		const currentStatus = this.slideshow.getState().status;
		if (
			state?.status !== "ready" ||
			(currentStatus !== "inactive" && currentStatus !== "finished") ||
			this.resourcesReleased ||
			this.frontend?.canStartSlideshow?.() === false
		) {
			return;
		}
		const playback = this.host.createMindMapAuthoredDeckPlayback(
			state.document,
			deckId,
			slideId,
		);
		if (playback === null || playback.plan.steps.length === 0) {
			this.renderCurrentFrame();
			return;
		}
		const previousBaseline =
			currentStatus === "finished"
				? this.slideshow.getState().baseline
				: null;
		const baseline: MindMapSlideshowBaseline =
			previousBaseline ?? {
				interaction: this.session.getInteractionState(),
			};
		this.selectedAuthoredDeckId = deckId;
		this.selectedAuthoredSlideId = slideId;
		this.isAuthoredDeckPlayback = true;
		this.slideshowVisibleNodeIdsByStep.clear();
		for (const [stepId, nodeIds] of playback.visibleNodeIdsByStep) {
			this.slideshowVisibleNodeIdsByStep.set(stepId, new Set(nodeIds));
		}
		this.slideshow.start(
			playback.plan,
			baseline,
			playback.initialStepIndex,
		);
		this.startPresenterForPlan(
			playback.plan,
			this.createPresenterPages(playback.plan, state.document),
			playback.initialStepIndex,
		);
		this.renderCurrentFrame();
	}

	private startSlideshow(options: {
		readonly strategy?: MindMapSlideshowRouteStrategy;
		readonly allowRestart?: boolean;
	} = {}): void {
		const state = this.currentState;
		const slideshowState = this.slideshow.getState();
		const allowRestart =
			options.allowRestart === true || slideshowState.status === "finished";
		if (
			state?.status !== "ready" ||
			(!allowRestart && this.slideshow.isActive()) ||
			this.resourcesReleased
		) {
			return;
		}
		if (this.frontend?.canStartSlideshow?.() === false) {
			return;
		}

		const guard = this.session.getLargeMapGuardState(state.source.path);
		const maxSteps =
			guard?.protection.requiresExplicitFullRender === true &&
			!guard.fullMapConfirmed
				? Math.max(1, guard.protection.initialVisibleNodeCount)
				: undefined;
		const strategy = options.strategy ?? this.quickSlideshowStrategy;
		this.quickSlideshowStrategy = strategy;
		const existingBaseline =
			allowRestart &&
			slideshowState.baseline !== null &&
			slideshowState.plan?.path === state.source.path
				? slideshowState.baseline
				: null;
		const plan = createMindMapSlideshowPlan(state.document, {
			selectedNodeId:
				existingBaseline === null
					? this.session.getInteractionState().primarySelectedNodeId
					: existingBaseline.interaction.primarySelectedNodeId,
			branchDepth: 1,
			strategy,
			maxSteps,
		});
		if (plan.steps.length === 0) {
			return;
		}
		const baseline: MindMapSlideshowBaseline = existingBaseline ?? {
			interaction: this.session.getInteractionState(),
		};
		this.isAuthoredDeckPlayback = false;
		this.slideshowVisibleNodeIdsByStep.clear();
		this.slideshow.start(plan, baseline);
		this.startPresenterForPlan(
			plan,
			this.createPresenterPages(plan, state.document),
		);
		this.renderCurrentFrame();
	}

	private controlSlideshow(
		action:
			| "previous"
			| "next"
			| "first"
			| "last"
			| "exit"
			| "recenter"
			| "restart"
			| "toggle-route-strategy",
	): void {
		const state = this.slideshow.getState();
		if (state.status === "inactive") {
			return;
		}
		if (action === "recenter") {
			this.frontend?.execute({ type: "recenter-slideshow-camera" });
			return;
		}
		if (action === "restart") {
			if (
				this.isAuthoredDeckPlayback &&
				this.selectedAuthoredDeckId !== null &&
				this.selectedAuthoredSlideId !== null
			) {
				const readyState = this.currentState;
				if (readyState?.status === "ready") {
					const playback = this.host.createMindMapAuthoredDeckPlayback(
						readyState.document,
						this.selectedAuthoredDeckId,
						this.selectedAuthoredSlideId,
					);
					if (playback !== null && playback.plan.steps.length > 0) {
						const baseline: MindMapSlideshowBaseline =
							state.baseline !== null &&
							state.plan?.path === readyState.source.path
								? state.baseline
								: { interaction: this.session.getInteractionState() };
						this.slideshowVisibleNodeIdsByStep.clear();
						for (const [stepId, nodeIds] of playback.visibleNodeIdsByStep) {
							this.slideshowVisibleNodeIdsByStep.set(stepId, new Set(nodeIds));
						}
						this.slideshow.start(
							playback.plan,
							baseline,
							playback.initialStepIndex,
						);
						this.startPresenterForPlan(
							playback.plan,
							this.createPresenterPages(playback.plan, readyState.document),
							playback.initialStepIndex,
						);
						this.renderCurrentFrame();
						return;
					}
				}
			}
			this.startSlideshow({ allowRestart: true });
			return;
		}
		if (action === "toggle-route-strategy") {
			const nextStrategy: MindMapSlideshowRouteStrategy =
				this.quickSlideshowStrategy === "branch-tour"
					? "progressive-build"
					: "branch-tour";
			this.startSlideshow({
				strategy: nextStrategy,
				allowRestart: true,
			});
			return;
		}
		if (action === "exit") {
			const result = this.slideshow.exit();
			this.slideshowVisibleNodeIdsByStep.clear();
			this.isAuthoredDeckPlayback = false;
			this.slideshowBreadcrumbs = [];
			this.resetPresenterSession();
			const current = this.currentState;
			const plan = result.previousState.plan;
			const sourceMatches =
				current?.status === "ready" &&
				plan !== null &&
				isMindMapSlideshowSourceCurrent(plan, {
					path: current.source.path,
					revision: current.document.sourceRevision,
				});
			if (sourceMatches && result.baseline !== null) {
				this.session.restoreInteractionState(result.baseline.interaction);
				const viewport =
					result.baseline.interaction.viewport ??
					result.baseline.viewport;
				if (viewport !== null && viewport !== undefined) {
					this.frontend?.execute({
						type: "restore-viewport",
						viewport,
					});
				}
			}
			this.renderCurrentFrame();
			return;
		}

		if (!isMindMapSlideshowActive(state) || state.plan === null) {
			return;
		}
		const current = this.currentState;
		const source: MindMapSlideshowSource | undefined =
			current?.status === "ready"
				? {
						path: current.source.path,
						revision: current.document.sourceRevision,
				  }
				: undefined;
		switch (action) {
			case "previous":
				this.slideshow.previous(source);
				break;
			case "next":
				this.slideshow.next(source);
				break;
			case "first":
				this.slideshow.first(source);
				break;
		case "last":
			this.slideshow.last(source);
			break;
		}
		this.synchronizeSpeakerToRoute(this.slideshow.getState(), source);
		this.renderCurrentFrame();
	}

	private startPresenterForPlan(
		plan: MindMapSlideshowPlan,
		pages: readonly MindMapSlideshowPresenterPage[],
		initialStepIndex = 0,
	): void {
		this.stopPresenterTickTimer();
		if (this.presenterFullscreen) {
			void this.exitBrowserFullscreen();
		}
		this.presenterFullscreenRequestGeneration += 1;
		this.speaker.reset();
		this.presenterPages = pages.map((page) => ({ ...page }));
		this.presenterPanel = "none";
		this.presenterFullscreen = false;
		this.speaker.start(plan, this.getPresenterNow(), {
			autoPlay: { enabled: false },
			initialStepIndex,
			stepTiming: [...this.presenterDurationByStepId].map(
				([stepId, durationMs]) => ({ stepId, durationMs }),
			),
		});
		this.syncPresenterTickLifecycle();
	}

	private synchronizePresenterWithRoute(
		route: MindMapSlideshowState,
		state: Extract<MindMapViewState, { readonly status: "ready" }>,
	): void {
		const plan = route.plan;
		if (plan === null) {
			return;
		}
		const source: MindMapSlideshowSource = {
			path: state.source.path,
			revision: state.document.sourceRevision,
		};
		const pages = this.createPresenterPages(plan, state.document);
		let speakerState = this.speaker.getState();
		if (
			speakerState.plan === null ||
			!areMindMapSlideshowPlansEquivalent(speakerState.plan, plan)
		) {
			this.startPresenterForPlan(plan, pages);
			speakerState = this.speaker.getState();
		} else {
			// Deck metadata (title, notes, and duration) can change without a
			// Markdown revision. Refresh only the display projection; the speaker
			// cursor, timer, and transient tools remain untouched.
			this.presenterPages = pages.map((page) => ({ ...page }));
		}
		if (speakerState.status === "stale") {
			this.stopPresenterTickTimer();
			return;
		}
		if (speakerState.currentStepIndex !== route.currentStepIndex) {
			this.moveSpeakerToIndex(
				route.currentStepIndex,
				route.status,
				source,
			);
		}
		speakerState = this.speaker.getState();
		if (route.status === "paused" && speakerState.status === "playing") {
			this.speaker.pause(this.getPresenterNow(), source);
		} else if (
			route.status === "playing" &&
			speakerState.status === "paused"
		) {
			this.speaker.resume(this.getPresenterNow(), source);
		} else if (
			route.status === "finished" &&
			speakerState.status !== "finished"
		) {
			this.speaker.last(this.getPresenterNow(), source);
		}
		this.syncPresenterTickLifecycle();
	}

	private synchronizeSpeakerToRoute(
		route: MindMapSlideshowState,
		source: MindMapSlideshowSource | undefined,
	): void {
		const speakerState = this.speaker.getState();
		if (
			speakerState.plan === null ||
			speakerState.status === "inactive" ||
			speakerState.status === "stale" ||
			route.plan === null ||
			!areMindMapSlideshowPlansEquivalent(speakerState.plan, route.plan)
		) {
			return;
		}
		this.moveSpeakerToIndex(
			route.currentStepIndex,
			route.status,
			source,
		);
		this.syncPresenterTickLifecycle();
	}

	private synchronizeRouteToSpeaker(
		speakerState: MindMapSlideshowSpeakerState,
		source: MindMapSlideshowSource | undefined,
	): void {
		const route = this.slideshow.getState();
		if (
			speakerState.plan === null ||
			speakerState.status === "inactive" ||
			speakerState.status === "stale" ||
			route.plan === null ||
			!areMindMapSlideshowPlansEquivalent(speakerState.plan, route.plan)
		) {
			return;
		}
		this.moveSlideshowToIndex(
			speakerState.currentStepIndex,
			speakerState.status,
			source,
		);
	}

	private moveSpeakerToIndex(
		index: number,
		desiredStatus: MindMapSlideshowStatus,
		source: MindMapSlideshowSource | undefined,
	): void {
		let state = this.speaker.getState();
		if (
			state.plan === null ||
			state.status === "inactive" ||
			state.status === "stale" ||
			!Number.isSafeInteger(index) ||
			index < 0 ||
			index >= state.plan.steps.length
		) {
			return;
		}
		const now = this.getPresenterNow();
		state = this.speaker.goTo(index, now, source);
		if (desiredStatus === "paused" && state.status === "playing") {
			state = this.speaker.pause(now, source);
		} else if (desiredStatus === "playing" && state.status === "paused") {
			state = this.speaker.resume(now, source);
		}
	}

	private moveSlideshowToIndex(
		index: number,
		desiredStatus: MindMapSlideshowSpeakerState["status"],
		source: MindMapSlideshowSource | undefined,
	): void {
		let state = this.slideshow.getState();
		if (
			state.plan === null ||
			!isMindMapSlideshowActive(state) ||
			state.status === "stale" ||
			!Number.isSafeInteger(index) ||
			index < 0 ||
			index >= state.plan.steps.length
		) {
			return;
		}
		state = this.slideshow.goTo(index, source);
		if (desiredStatus === "paused" && state.status === "playing") {
			state = this.slideshow.pause(source);
		} else if (
			desiredStatus === "playing" &&
			state.status === "paused"
		) {
			state = this.slideshow.resume(source);
		} else if (desiredStatus === "finished") {
			state = this.slideshow.last(source);
		}
	}

	private goToPresenterPage(pageIndex: number): void {
		const state = this.speaker.getState();
		if (
			state.plan === null ||
			state.status === "inactive" ||
			state.status === "stale" ||
			!Number.isSafeInteger(pageIndex) ||
			pageIndex < 0 ||
			pageIndex >= state.plan.steps.length
		) {
			return;
		}
		if (!this.ensurePresenterSourceCurrent()) {
			this.renderCurrentFrame();
			return;
		}
		const source = this.getCurrentSlideshowSource();
		this.moveSpeakerToIndex(
			pageIndex,
			this.slideshow.getState().status,
			source,
		);
		const nextSpeaker = this.speaker.getState();
		this.synchronizeRouteToSpeaker(nextSpeaker, source);
		this.syncPresenterTickLifecycle();
		this.renderCurrentFrame();
	}

	private updatePresenterPointer(
		tool: "spotlight" | "laser-pointer",
		position: MindMapSlideshowPresenterCanvasPoint | null,
	): void {
		const state = this.speaker.getState();
		if (
			state.status === "inactive" ||
			state.status === "stale" ||
			(tool === "spotlight" && !state.spotlight.enabled) ||
			(tool === "laser-pointer" && !state.laserPointer.enabled)
		) {
			return;
		}
		if (!this.ensurePresenterSourceCurrent()) {
			this.renderCurrentFrame();
			return;
		}
		const scenePoint = normalizePresenterScenePoint(position);
		if (tool === "spotlight") {
			const spotlight: MindMapSlideshowSpotlightState = {
				...state.spotlight,
				center: scenePoint,
			};
			this.speaker.setSpotlight(spotlight);
		} else {
			const laserPointer: MindMapSlideshowLaserPointerState = {
				...state.laserPointer,
				position: scenePoint,
			};
			this.speaker.setLaserPointer(laserPointer);
		}
		this.renderCurrentFrame();
	}

	private setPresenterSpotlightRadius(radius: number): void {
		const state = this.speaker.getState();
		if (
			!isMindMapSlideshowSpeakerActive(state) ||
			state.status === "stale" ||
			!state.spotlight.enabled
		) {
			return;
		}
		if (!this.ensurePresenterSourceCurrent()) {
			this.renderCurrentFrame();
			return;
		}
		const nextRadius = clampMindMapSlideshowSpotlightRadius(radius);
		if (state.spotlight.radius === nextRadius) {
			return;
		}
		this.speaker.setSpotlight({
			...state.spotlight,
			radius: nextRadius,
		});
		this.renderCurrentFrame();
	}

	private async controlPresenter(
		action: MindMapSlideshowPresenterControlAction,
	): Promise<void> {
		const state = this.speaker.getState();
		if (state.status === "inactive") {
			return;
		}
		if (action === "exit") {
			this.controlSlideshow("exit");
			return;
		}
		if (
			action === "first" ||
			action === "previous" ||
			action === "next" ||
			action === "last" ||
			action === "recenter" ||
			action === "restart" ||
			action === "toggle-route-strategy"
		) {
			this.controlSlideshow(action);
			return;
		}
		if (state.status === "stale") {
			return;
		}
		if (!this.ensurePresenterSourceCurrent()) {
			this.renderCurrentFrame();
			return;
		}
		const source = this.getCurrentSlideshowSource();
		const now = this.getPresenterNow();
		switch (action) {
			case "pause":
				this.speaker.pause(now, source);
				this.slideshow.pause(source);
				break;
			case "resume":
				this.speaker.resume(now, source);
				this.slideshow.resume(source);
				break;
			case "toggle-auto-play":
				this.speaker.toggleAutoPlay(now, source);
				break;
			case "toggle-fullscreen":
				await this.togglePresenterFullscreen();
				break;
			case "toggle-blackout":
				this.speaker.toggleBlackout();
				break;
			case "toggle-spotlight": {
				const current = this.speaker.getState().spotlight;
				this.speaker.setSpotlight({
					...current,
					enabled: !current.enabled,
					center: current.center ?? { x: 0.5, y: 0.5 },
				});
				break;
			}
			case "toggle-laser-pointer": {
				const current = this.speaker.getState().laserPointer;
				this.speaker.setLaserPointer({
					...current,
					enabled: !current.enabled,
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
		this.syncPresenterTickLifecycle();
		this.renderCurrentFrame();
	}

	private createPresenterPages(
		plan: MindMapSlideshowPlan,
		document: MindMapDocument,
	): readonly MindMapSlideshowPresenterPage[] {
		this.presenterDurationByStepId.clear();
		const slidesById = new Map<
			string,
			{
				readonly title: string;
				readonly notes: string;
				readonly durationMs: number | null;
				readonly camera: MindMapAuthoredDeck["slides"][number]["camera"];
				readonly transition: MindMapAuthoredDeck["transition"];
			}
		>();
		for (const deck of this.authoredDeckFrame?.decks ?? []) {
			for (const slide of deck.slides) {
				slidesById.set(createAuthoredDeckSlideKey(deck.id, slide.id), {
					title: slide.title,
					notes: slide.notes,
					durationMs: slide.durationMs,
					camera: { ...slide.camera },
					transition: deck.transition,
				});
			}
		}
		const revealStageCounts = new Map<string, number>();
		for (const step of plan.steps) {
			const identity = parseAuthoredDeckStepIdentity(step.id);
			if (identity !== null) {
				const key = createAuthoredDeckSlideKey(
					identity.deckId,
					identity.slideId,
				);
				revealStageCounts.set(key, (revealStageCounts.get(key) ?? 0) + 1);
			}
		}
		return plan.steps.map((step, index) => {
			const identity = parseAuthoredDeckStepIdentity(step.id);
			const slideKey =
				identity === null
					? null
					: createAuthoredDeckSlideKey(identity.deckId, identity.slideId);
			const slide = slideKey === null ? undefined : slidesById.get(slideKey);
			const node = findMindMapNode(document.root, step.targetNodeId);
			const page: MindMapSlideshowPresenterPage = {
				id: step.id,
				index,
				title:
					slide?.title.trim() ||
						node?.text.trim() ||
						(step.mode === "overview" ? document.root.text : ""),
				notes: slide?.notes ?? "",
				...(slide === undefined
					? {}
					: {
							camera: { ...slide.camera },
							transition: slide.transition,
						}),
			};
			if (slide !== undefined && slideKey !== null) {
				const stageCount = Math.max(1, revealStageCounts.get(slideKey) ?? 1);
				this.presenterDurationByStepId.set(
					step.id,
					slide.durationMs === null
						? null
						: Math.max(1, Math.round(slide.durationMs / stageCount)),
				);
			}
			return page;
		});
	}

	private createPresenterFrame(): MindMapSlideshowPresenterFrame | null {
		const speaker = this.speaker.getState();
		if (speaker.status === "inactive" || speaker.plan === null) {
			return null;
		}
		const pageById = new Map(this.presenterPages.map((page) => [page.id, page]));
		const pages = speaker.plan.steps.map((step, index) => {
			const existing = pageById.get(step.id);
			return existing === undefined
				? {
						id: step.id,
						index,
						title: "",
						notes: "",
				  }
				: { ...existing, index };
		});
		const currentPage = pages[speaker.currentStepIndex] ?? null;
		const nextPage = pages[speaker.currentStepIndex + 1] ?? null;
		const deck = getAuthoredDeckForPlan(
			speaker.plan,
			this.authoredDeckFrame?.decks ?? [],
		);
		return {
			speaker,
			fullscreen: this.presenterFullscreen,
			panel: this.presenterPanel,
			breadcrumbs: [...this.slideshowBreadcrumbs],
			quickRouteStrategy: this.isAuthoredDeckPlayback
				? null
				: this.quickSlideshowStrategy,
			hasCurrentPageNotes: (currentPage?.notes.trim().length ?? 0) > 0,
			...(deck === null
				? {}
				: {
						stage: {
							aspectRatio: deck.aspectRatio,
							chromeTheme: deck.chromeTheme,
						},
					}),
			currentPage: currentPage === null ? null : { ...currentPage },
			nextPage: nextPage === null ? null : { ...nextPage },
			pages: pages.map((page) => ({ ...page })),
			visuals: {
				spotlightCenter: speaker.spotlight.enabled
					? normalizePresenterCanvasPoint(speaker.spotlight.center)
					: null,
				spotlightRadiusPx:
					Number.isFinite(speaker.spotlight.radius) &&
					speaker.spotlight.radius > 0
						? speaker.spotlight.radius
						: PRESENTER_DEFAULT_SPOTLIGHT_RADIUS_PX,
				laserPointerPosition: speaker.laserPointer.enabled
					? normalizePresenterCanvasPoint(speaker.laserPointer.position)
					: null,
			},
		};
	}

	private readonly handlePresenterTick = (): void => {
		if (this.resourcesReleased || !this.viewActive) {
			this.stopPresenterTickTimer();
			return;
		}
		const state = this.currentState;
		const speaker = this.speaker.getState();
		if (
			state?.status !== "ready" ||
			speaker.status !== "playing" ||
			speaker.plan === null
		) {
			this.syncPresenterTickLifecycle();
			return;
		}
		const source: MindMapSlideshowSource = {
			path: state.source.path,
			revision: state.document.sourceRevision,
		};
		const next = this.speaker.tick(this.getPresenterNow(), source);
		if (next.status === "stale") {
			this.slideshow.markSourceStale(
				next.staleReason ?? "source-revision-changed",
			);
			this.markPresenterSourceStale(
				next.staleReason ?? "source-revision-changed",
			);
			this.renderCurrentFrame();
			return;
		}
		if (
			next.currentStepIndex === speaker.currentStepIndex &&
			next.status === speaker.status
		) {
			this.frontend?.execute({
				type: "update-presenter-timers",
				speaker: next,
			});
			return;
		}
		this.synchronizeRouteToSpeaker(next, source);
		this.syncPresenterTickLifecycle();
		this.renderCurrentFrame();
	};

	private syncPresenterTickLifecycle(): void {
		const speaker = this.speaker.getState();
		const needsTimerDisplay =
			this.presenterPanel === "speaker" || speaker.autoPlay.enabled;
		const shouldRun =
			!this.resourcesReleased &&
			this.viewActive &&
			speaker.status === "playing" &&
			needsTimerDisplay;
		if (!shouldRun) {
			this.stopPresenterTickTimer();
			return;
		}
		const targetIntervalMs = speaker.autoPlay.enabled
			? PRESENTER_AUTO_PLAY_TICK_INTERVAL_MS
			: PRESENTER_TIMER_TICK_INTERVAL_MS;
		if (
			this.presenterTickTimer !== null &&
			this.presenterTickIntervalMs === targetIntervalMs
		) {
			return;
		}
		this.stopPresenterTickTimer();
		const ownerWindow = this.contentEl.ownerDocument.defaultView;
		if (ownerWindow === null || ownerWindow === undefined) {
			return;
		}
		this.presenterTickTimerWindow = ownerWindow;
		this.presenterTickIntervalMs = targetIntervalMs;
		this.presenterTickTimer = ownerWindow.setInterval(
			this.handlePresenterTick,
			targetIntervalMs,
		);
	}

	private stopPresenterTickTimer(): void {
		if (this.presenterTickTimer !== null && this.presenterTickTimerWindow !== null) {
			this.presenterTickTimerWindow.clearInterval(this.presenterTickTimer);
		}
		this.presenterTickTimer = null;
		this.presenterTickTimerWindow = null;
		this.presenterTickIntervalMs = 0;
	}

	private getPresenterNow(): number {
		const ownerWindow = this.contentEl.ownerDocument.defaultView;
		if (
			ownerWindow !== null &&
			typeof ownerWindow.performance?.now === "function"
		) {
			const value = ownerWindow.performance.now();
			if (Number.isFinite(value) && value >= 0) {
				return value;
			}
		}
		return Date.now();
	}

	private getCurrentSlideshowSource(): MindMapSlideshowSource | undefined {
		const state = this.currentState;
		return state?.status === "ready"
			? { path: state.source.path, revision: state.document.sourceRevision }
			: undefined;
	}

	private ensurePresenterSourceCurrent(): boolean {
		const speaker = this.speaker.getState();
		const source = this.getCurrentSlideshowSource();
		if (speaker.plan === null || source === undefined) {
			return source === undefined && speaker.plan === null;
		}
		if (isMindMapSlideshowSourceCurrent(speaker.plan, source)) {
			return true;
		}
		const reason: MindMapSlideshowStaleReason =
			source.path !== speaker.plan.path
				? "source-path-changed"
				: "source-revision-changed";
		this.slideshow.markSourceStale(reason);
		this.markPresenterSourceStale(reason);
		return false;
	}

	private markPresenterSourceStale(
		reason: MindMapSlideshowStaleReason,
	): void {
		const speaker = this.speaker.getState();
		this.stopPresenterTickTimer();
		if (speaker.status === "inactive") {
			return;
		}
		if (speaker.status !== "stale") {
			this.speaker.markSourceStale(reason);
		}
		this.presenterFullscreen = false;
		this.presenterFullscreenRequestGeneration += 1;
		this.speaker.setSpotlight({
			enabled: false,
			center: null,
			radius: speaker.spotlight.radius,
		});
		this.speaker.setLaserPointer({
			enabled: false,
			position: null,
		});
		void this.exitBrowserFullscreen();
	}

	private resetPresenterSession(): void {
		this.stopPresenterTickTimer();
		this.speaker.reset();
		this.presenterPages = [];
		this.presenterDurationByStepId.clear();
		this.presenterPanel = "none";
		this.presenterFullscreen = false;
		this.presenterFullscreenRequestGeneration += 1;
		void this.exitBrowserFullscreen();
	}

	private attachPresenterFullscreenListener(): void {
		const ownerDocument = this.contentEl.ownerDocument;
		if (this.presenterFullscreenDocument === ownerDocument) {
			return;
		}
		this.detachPresenterFullscreenListener();
		ownerDocument.addEventListener(
			"fullscreenchange",
			this.handlePresenterFullscreenChange,
		);
		this.presenterFullscreenDocument = ownerDocument;
	}

	private detachPresenterFullscreenListener(): void {
		this.presenterFullscreenDocument?.removeEventListener(
			"fullscreenchange",
			this.handlePresenterFullscreenChange,
		);
		this.presenterFullscreenDocument = null;
	}

	private readonly handlePresenterFullscreenChange = (): void => {
		const ownerDocument = this.presenterFullscreenDocument;
		if (ownerDocument === null) {
			return;
		}
		const fullscreenElement = ownerDocument.fullscreenElement;
		const active =
			fullscreenElement === this.contentEl ||
			(fullscreenElement !== null &&
				fullscreenElement !== undefined &&
				this.contentEl.contains(fullscreenElement));
		if (
			active &&
			(this.resourcesReleased ||
				!this.viewActive ||
				!isMindMapSlideshowSpeakerActive(this.speaker.getState()))
		) {
			this.presenterFullscreen = false;
			void this.exitBrowserFullscreen();
			return;
		}
		if (this.presenterFullscreen === active) {
			return;
		}
		this.presenterFullscreen = active;
		if (!this.resourcesReleased) {
			this.renderCurrentFrame();
		}
	};

	private async togglePresenterFullscreen(): Promise<void> {
		const ownerDocument = this.contentEl.ownerDocument;
		const generation = ++this.presenterFullscreenRequestGeneration;
		if (this.presenterFullscreen) {
			await this.exitBrowserFullscreen();
			if (!this.resourcesReleased && generation === this.presenterFullscreenRequestGeneration) {
				this.presenterFullscreen = false;
			}
			return;
		}
		const target = this.contentEl as HTMLElement & {
			requestFullscreen?: () => Promise<void>;
		};
		if (typeof target.requestFullscreen !== "function") {
			if (
				!this.resourcesReleased &&
				this.viewActive &&
				generation === this.presenterFullscreenRequestGeneration
			) {
				this.presenterFullscreen = true;
			}
			return;
		}
		try {
			await target.requestFullscreen();
			const requestIsCurrent =
				!this.resourcesReleased &&
				this.viewActive &&
				generation === this.presenterFullscreenRequestGeneration;
			if (requestIsCurrent) {
				this.presenterFullscreen = true;
			} else {
				// The tab was switched or closed while the browser prompt/request was
				// pending. Never exit another tab's fullscreen: the helper first checks
				// that the document fullscreen element belongs to this content element.
				await this.exitBrowserFullscreen();
				return;
			}
		} catch {
			// Fullscreen is a best-effort host capability. A denied request leaves
			// the temporary route and presenter state unchanged.
			if (generation === this.presenterFullscreenRequestGeneration) {
				this.presenterFullscreen = false;
			}
		}
		if (ownerDocument.fullscreenElement === null && this.presenterFullscreen) {
			// Test/webview hosts may expose the request method without updating the
			// document's fullscreen element; retain the logical per-tab state.
			return;
		}
	}

	private async exitPresenterFullscreen(): Promise<void> {
		this.presenterFullscreenRequestGeneration += 1;
		this.presenterFullscreen = false;
		await this.exitBrowserFullscreen();
	}

	private async exitBrowserFullscreen(): Promise<void> {
		const ownerDocument = this.presenterFullscreenDocument ?? this.contentEl.ownerDocument;
		const fullscreenElement = ownerDocument.fullscreenElement;
		const ownsFullscreen =
			fullscreenElement === this.contentEl ||
			(fullscreenElement !== null && this.contentEl.contains(fullscreenElement));
		if (
			ownsFullscreen &&
			typeof ownerDocument.exitFullscreen === "function"
		) {
			try {
				await ownerDocument.exitFullscreen();
			} catch {
				// The browser may reject an exit after the document has already
				// navigated or lost focus; the logical state is still cleared.
			}
		}
	}

	private getCurrentPresentation(): MindMapPresentation {
		const state = this.currentState;
		if (state === null) {
			throw new Error("Mind map state is not available.");
		}
		return this.getEffectivePresentation(state);
	}

	private getCurrentDocumentPresentation(): MindMapPresentation {
		const state = this.currentState;
		if (state === null) {
			throw new Error("Mind map state is not available.");
		}
		return (
			this.session.getDocumentPresentationOverride() ??
			this.host.createMindMapPresentation(state)
		);
	}

	private getPresentationForScope(
		scope: Exclude<MindMapPresentationScope, "default">,
	): MindMapPresentation {
		return scope === "document"
			? this.getCurrentDocumentPresentation()
			: this.getCurrentPresentation();
	}

	private async applyDefaultLayoutChange(
		layout: MindMapLayoutSpec,
	): Promise<void> {
		await this.host.setDefaultMindMapLayout(layout);
		if (this.resourcesReleased) {
			return;
		}

		this.clearViewportForGeometryChange();
		this.session.updateEffectivePresentationOverride((override) => ({
			...override,
			revision: override.revision + 1,
			layout,
		}));
		this.renderCurrentFrame();
	}

	private async applyDefaultStyleChange(styleId: string): Promise<void> {
		const applied = await this.host.setDefaultMindMapStyle(styleId);
		const capabilities = this.host.getMindMapFrontendCapabilities();
		if (
			!applied ||
			this.resourcesReleased ||
			!capabilities.styles.some((style) => style.id === styleId)
		) {
			return;
		}

		const current = this.getCurrentPresentation();
		const changed = applyMindMapPresentationPatch(
			current,
			{ styleId },
			{ capabilities },
		);
		this.clearViewportForGeometryChange();
		this.session.updateEffectivePresentationOverride((override) => ({
			...override,
			revision: override.revision + 1,
			theme: changed.theme,
		}));
		this.renderCurrentFrame();
	}

	private async applyDefaultPaletteChange(paletteId: string): Promise<void> {
		const applied = await this.host.setDefaultMindMapPalette(paletteId);
		const capabilities = this.host.getMindMapFrontendCapabilities();
		if (
			!applied ||
			this.resourcesReleased ||
			!capabilities.palettes.some((palette) => palette.id === paletteId)
		) {
			return;
		}

		const current = this.getCurrentPresentation();
		const changed = applyMindMapPresentationPatch(
			current,
			{ paletteId },
			{ capabilities },
		);
		this.session.updateEffectivePresentationOverride((override) => ({
			...override,
			revision: override.revision + 1,
			theme: changed.theme,
		}));
		this.renderCurrentFrame();
	}

	private async applyPresentationChange(
		presentation: MindMapPresentation,
		scope: Exclude<MindMapPresentationScope, "default">,
		fields: readonly DocumentAnnotationField[],
		viewportPolicy: "clear" | "preserve" = "clear",
		action = createMindMapPresentationHistoryAction(
			"history.change-presentation",
		),
	): Promise<void> {
		const validated = this.validatePresentationChange(
			presentation,
			this.getPresentationForScope(scope),
		);
		const previousDocumentOverride =
			this.session.getDocumentPresentationOverride();
		const previousDocumentPresentation =
			this.getCurrentDocumentPresentation();
		const previousViewOverride = this.session.getViewPresentationOverride();
		const previousViewport =
			this.session.getInteractionState().viewport;
		if (viewportPolicy === "clear") {
			this.clearViewportForGeometryChange();
		}
		if (scope === "view") {
			this.session.setViewPresentationOverride(validated);
		} else {
			this.session.setDocumentPresentationOverride(validated);
		}
		this.renderCurrentFrame();
		if (scope === "document") {
			try {
				await this.persistCurrentDocumentState(
					fields,
					{ previousPresentation: previousDocumentPresentation },
					action,
				);
			} catch (error: unknown) {
				this.session.setDocumentPresentationOverride(
					previousDocumentOverride,
				);
				this.session.setViewPresentationOverride(previousViewOverride);
				this.session.restoreViewport(previousViewport);
				this.renderCurrentFrame();
				throw error;
			}
		}
	}

	private async applySemanticPresentationPatch(
		patch: MindMapPresentationPatch,
		scope: Exclude<MindMapPresentationScope, "default">,
		action: MindMapPresentationHistoryAction,
	): Promise<void> {
		const changed = applyMindMapPresentationPatch(
			this.getPresentationForScope(scope),
			patch,
			this.createPresentationPatchContext(),
		);
		const persistence = describePresentationPatchPersistence(patch);
		await this.applyPresentationChange(
			changed,
			scope,
			persistence.fields,
			persistence.viewportPolicy,
			action,
		);
	}

	private previewPresentationPatch(
		gestureId: string,
		patch: MindMapPresentationPatch,
		action: MindMapPresentationHistoryAction,
	): void {
		if (
			this.activePresentationGesture !== null &&
			this.activePresentationGesture.state.id !== gestureId
		) {
			this.cancelPresentationPreview(
				this.activePresentationGesture.state.id,
			);
		}
		const adapter = this.createPresentationGestureAdapter();
		const active =
			this.activePresentationGesture ??
			{
				state: beginPresentationGesture(
					gestureId,
					this.getCurrentPresentation(),
					adapter,
				),
				previousViewOverride:
					this.session.getViewPresentationOverride(),
				previousViewport:
					this.session.getInteractionState().viewport,
				action,
			};
		const state = updatePresentationGesture(
			active.state,
			gestureId,
			patch,
			adapter,
		);
		this.activePresentationGesture = { ...active, state, action };
		if (
			describePresentationPatchPersistence(patch).viewportPolicy ===
			"clear"
		) {
			this.clearViewportForGeometryChange();
		}
		this.session.setViewPresentationOverride(state.preview);
		this.renderCurrentFrame();
	}

	private async commitPresentationPreview(gestureId: string): Promise<void> {
		const active = this.activePresentationGesture;
		if (active === null || active.state.id !== gestureId) {
			return;
		}
		const previewViewport = this.session.getInteractionState().viewport;
		this.session.restorePresentationPreviewBaseline(
			active.previousViewOverride,
			active.previousViewport,
		);
		const completed = (() => {
			try {
				return commitPresentationGesture(
					active.state,
					gestureId,
					this.getCurrentPresentation(),
					this.createPresentationGestureAdapter(),
				);
			} catch (error: unknown) {
				this.session.setViewPresentationOverride(active.state.preview);
				this.session.restoreViewport(previewViewport);
				this.renderCurrentFrame();
				throw error;
			}
		})();
		this.activePresentationGesture = null;
		const patch = createMindMapPresentationPatch(
			completed.before,
			completed.after,
		);
		const documentAfter = applyMindMapPresentationPatch(
			this.getCurrentDocumentPresentation(),
			patch,
			this.createPresentationPatchContext(),
		);
		const persistence = describePresentationPatchPersistence(patch);
		await this.applyPresentationChange(
			documentAfter,
			"document",
			persistence.fields,
			persistence.viewportPolicy,
			active.action,
		);
	}

	private cancelPresentationPreview(gestureId: string): void {
		if (this.restoreActivePresentationPreview(gestureId)) {
			this.renderCurrentFrame();
		}
	}

	private restoreActivePresentationPreview(
		expectedGestureId?: string,
	): boolean {
		const active = this.activePresentationGesture;
		if (
			active === null ||
			(expectedGestureId !== undefined &&
				active.state.id !== expectedGestureId)
		) {
			return false;
		}
		const cancelled = cancelPresentationGestureState(
			active.state,
			active.state.id,
			cloneMindMapPresentation,
		);
		void cancelled;
		this.activePresentationGesture = null;
		this.session.restorePresentationPreviewBaseline(
			active.previousViewOverride,
			active.previousViewport,
		);
		return true;
	}

	private createPresentationGestureAdapter(): PresentationGestureAdapter<
		MindMapPresentation,
		MindMapPresentationPatch
	> {
		const context = this.createPresentationPatchContext();
		return {
			clone: cloneMindMapPresentation,
			revision: (snapshot) => snapshot.revision,
			apply: (snapshot, patch) =>
				applyMindMapPresentationPatch(snapshot, patch, context),
		};
	}

	private validatePresentationChange(
		presentation: MindMapPresentation,
		baseline: MindMapPresentation,
	): MindMapPresentation {
		const state = this.currentState;
		if (state?.status !== "ready") {
			throw new Error("A Markdown document is required to change presentation.");
		}
		return applyMindMapPresentationPatch(
			baseline,
			createMindMapPresentationPatch(baseline, presentation),
			this.createPresentationPatchContext(),
		);
	}

	private createPresentationPatchContext(): {
		readonly capabilities: MindMapFrontendCapabilities;
		readonly nodeIds: ReadonlySet<string>;
		readonly edgeIds: ReadonlySet<string>;
	} {
		const state = this.currentState;
		if (state?.status !== "ready") {
			throw new Error("A Markdown document is required to change presentation.");
		}
		const nodeIds = new Set<string>();
		const edgeIds = new Set<string>();
		const pending: MindMapNode[] = [state.document.root];
		while (pending.length > 0) {
			const node = pending.pop();
			if (node === undefined) {
				continue;
			}
			nodeIds.add(node.id);
			for (const child of node.children) {
				edgeIds.add(createLayoutEdgeId(node.id, child.id));
				pending.push(child);
			}
		}
		return {
			capabilities: this.host.getMindMapFrontendCapabilities(),
			nodeIds,
			edgeIds,
		};
	}

	private async toggleNode(nodeId: string): Promise<void> {
		const root =
			this.currentState?.status === "ready"
				? this.currentState.document.root
				: null;
		const previousCollapsedNodeIds =
			this.session.getInteractionState().collapsedNodeIds;
		if (root === null || !this.session.toggleNode(root, nodeId)) {
			return;
		}
		this.renderCurrentFrame();
		await this.persistCurrentDocumentState(
			["collapsed"],
			{ previousCollapsedNodeIds },
		);
	}

	private async revealNode(nodeId: string): Promise<void> {
		const root =
			this.currentState?.status === "ready"
				? this.currentState.document.root
				: null;
		const previousCollapsedNodeIds =
			this.session.getInteractionState().collapsedNodeIds;
		if (root === null || !this.session.revealNode(root, nodeId)) {
			return;
		}
		this.renderCurrentFrame();
		this.frontend?.execute({
			type: "reveal-node",
			nodeId,
		});
		await this.persistCurrentDocumentState(
			["collapsed"],
			{ previousCollapsedNodeIds },
		);
	}

	private async updateNodeBodyNote(
		nodeId: string,
		sourceSnapshot: MindMapNodeEditSnapshot,
		noteText: string,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceSnapshot.id !== nodeId ||
			sourceSnapshot.sourceRevision !== state.document.sourceRevision ||
			sourceSnapshot.source.path !== state.source.path
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}
		this.structuralEditInFlight = true;
		try {
			const result = await this.host.updateMindMapNodeBodyNote(
				sourceSnapshot,
				noteText,
			);
			const latest = this.currentState;
			if (
				this.resourcesReleased ||
				latest?.status !== "ready" ||
				latest.document.sourceRevision !==
					result.document.sourceRevision ||
				latest.source.path !== result.document.root.source.path
			) {
				return;
			}
			this.session.setSelection(new Set([result.nodeId]), result.nodeId);
			this.renderCurrentFrame();
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private async convertNodes(
		nodeIds: readonly string[],
		targetKind: NodeConvertTargetKind,
		sourceRevision: string,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceRevision !== state.document.sourceRevision
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}
		this.structuralEditInFlight = true;
		try {
			const result = await this.host.convertMindMapNodes(
				state.document,
				nodeIds,
				targetKind,
				sourceRevision,
			);
			const latest = this.currentState;
			if (
				this.resourcesReleased ||
				latest?.status !== "ready" ||
				latest.document.sourceRevision !==
					result.document.sourceRevision ||
				latest.source.path !== result.document.root.source.path
			) {
				return;
			}
			if (result.changed) {
				this.session.setSelection(
					new Set(result.selectedNodeIds),
					result.primaryNodeId,
				);
			}
			this.renderCurrentFrame();
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	public async extractSelectedBranch(): Promise<void> {
		const state = this.currentState;
		if (state?.status !== "ready" || this.isSlideshowReadOnly()) {
			return;
		}
		const targetNodeId =
			this.session.getInteractionState().primarySelectedNodeId;
		if (targetNodeId === null || targetNodeId === state.document.root.id) {
			return;
		}
		await this.extractBranch(targetNodeId, state.document.sourceRevision);
	}

	private async dropExternalOntoNode(
		nodeId: string,
		sourceSnapshot: MindMapNodeEditSnapshot,
		droppedText: string,
		obsidianUri?: string,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceSnapshot.id !== nodeId ||
			sourceSnapshot.sourceRevision !== state.document.sourceRevision ||
			sourceSnapshot.source.path !== state.source.path
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}
		this.structuralEditInFlight = true;
		try {
			const result = await this.host.dropExternalTextOntoNode(
				state.document,
				sourceSnapshot,
				droppedText,
				obsidianUri,
			);
			const latest = this.currentState;
			if (
				this.resourcesReleased ||
				latest?.status !== "ready" ||
				latest.document.sourceRevision !==
					result.document.sourceRevision ||
				latest.source.path !== result.document.root.source.path
			) {
				return;
			}
			if (result.changed) {
				this.session.setSelection(
					new Set(result.selectedNodeIds),
					result.primaryNodeId,
				);
			}
			this.renderCurrentFrame();
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private async extractBranch(
		nodeId: string,
		sourceRevision: string,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceRevision !== state.document.sourceRevision
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}
		this.structuralEditInFlight = true;
		try {
			const result = await this.host.extractBranchToNewNote(
				state.document,
				nodeId,
				sourceRevision,
			);
			const latest = this.currentState;
			if (
				this.resourcesReleased ||
				latest?.status !== "ready" ||
				latest.document.sourceRevision !==
					result.document.sourceRevision ||
				latest.source.path !== result.document.root.source.path
			) {
				return;
			}
			if (result.changed) {
				this.session.setSelection(
					new Set(result.selectedNodeIds),
					result.primaryNodeId,
				);
			}
			this.renderCurrentFrame();
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private async toggleTask(
		nodeId: string,
		sourceSnapshot: MindMapNodeEditSnapshot,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}
		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceSnapshot.id !== nodeId ||
			sourceSnapshot.sourceRevision !== state.document.sourceRevision ||
			sourceSnapshot.source.path !== state.source.path
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		this.structuralEditInFlight = true;
		try {
			const result = await this.host.toggleMindMapTask(sourceSnapshot);
			const latest = this.currentState;
			if (
				this.resourcesReleased ||
				latest?.status !== "ready" ||
				latest.document.sourceRevision !== result.document.sourceRevision ||
				latest.source.path !== result.document.root.source.path
			) {
				return;
			}
			this.session.setSelection(new Set([result.nodeId]), result.nodeId);
			this.renderCurrentFrame();
			// A task toggle changes the source-backed checkbox state, but it is
			// not a navigation gesture. The refreshed frame already preserves the
			// per-tab viewport, so deliberately avoid `focus-node`, which centers
			// the topic and would make the canvas jump after every checkbox click.
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private async editNodeText(
		nodeId: string,
		expectedText: string,
		sourceSnapshot: MindMapNodeEditSnapshot,
		newText: string,
		continuation?: {
			readonly type: "create-node";
			readonly relation: "child" | "sibling";
		},
	): Promise<void> {
		if (
			sourceSnapshot.id !== nodeId ||
			sourceSnapshot.text !== expectedText
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		const state = this.currentState;
		if (
			state?.status === "ready" &&
			state.source.path === sourceSnapshot.source.path
		) {
			const currentNode = findMindMapNode(
				state.document.root,
				nodeId,
			);
			if (
				currentNode === null ||
				currentNode.text !== expectedText
			) {
				throw new ObMindLocalizedError("error.stale-source");
			}
		}

		// A blur commit may arrive after the user has activated another file.
		// The immutable snapshot still identifies the original source, and the
		// host performs the authoritative current-content stale check there.
		if (continuation?.type !== "create-node") {
			await this.host.editMindMapNode(sourceSnapshot, newText);
			return;
		}

		if (this.structuralEditInFlight) {
			return;
		}

		this.structuralEditInFlight = true;
		try {
			const result = await runMindMapNodeEditWorkflow(
				{
					sourceSnapshot,
					newText,
					continuation,
				},
				{
					editNode: (snapshot, text) =>
						this.host.editMindMapNode(snapshot, text),
					createNode: (document, snapshot, createKind) =>
						this.host.createMindMapNode(
							document,
							snapshot,
							createKind,
						),
				},
			);
			if (
				result.creation !== null &&
				!this.resourcesReleased
			) {
				this.activateCreatedNode(result.creation);
			}
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private async createNode(
		nodeId: string,
		createKind: NodeCreateKind,
		sourceSnapshot: MindMapNodeEditSnapshot,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			return;
		}

		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceSnapshot.id !== nodeId ||
			sourceSnapshot.sourceRevision !==
				state.document.sourceRevision ||
			sourceSnapshot.source.path !== state.source.path
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		const currentNode = findMindMapNode(state.document.root, nodeId);
		if (
			currentNode === null ||
			currentNode.kind !== sourceSnapshot.kind ||
			currentNode.text !== sourceSnapshot.text ||
			currentNode.source.line !== sourceSnapshot.source.line ||
			currentNode.source.ch !== sourceSnapshot.source.ch
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		await this.createNodeFromDocument(
			state.document,
			nodeId,
			createKind,
			sourceSnapshot,
		);
	}

	private async moveNode(
		sourceNodeId: string,
		targetNodeId: string,
		placement: NodeMovePlacement,
		sourceSnapshot: MindMapNodeEditSnapshot,
		targetSnapshot: MindMapNodeEditSnapshot,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}

		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			sourceSnapshot.id !== sourceNodeId ||
			targetSnapshot.id !== targetNodeId ||
			sourceSnapshot.sourceRevision !==
				state.document.sourceRevision ||
			targetSnapshot.sourceRevision !==
				state.document.sourceRevision ||
			sourceSnapshot.source.path !== state.source.path ||
			targetSnapshot.source.path !== state.source.path
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		const sourceNode = findMindMapNode(
			state.document.root,
			sourceNodeId,
		);
		const targetNode = findMindMapNode(
			state.document.root,
			targetNodeId,
		);
		if (
			sourceNode === null ||
			targetNode === null ||
			!nodeMatchesSourceSnapshot(sourceNode, sourceSnapshot) ||
			!nodeMatchesSourceSnapshot(targetNode, targetSnapshot)
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		this.structuralEditInFlight = true;
		try {
			const moved = await this.host.moveMindMapNode(
				state.document,
				sourceSnapshot,
				targetSnapshot,
				placement,
			);
			if (!this.resourcesReleased) {
				this.activateMovedNode(moved);
			}
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private async executeTopicCommand(
		request: MindMapTopicCommandRequest,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			throw new ObMindLocalizedError("error.operation-in-progress");
		}

		const state = this.currentState;
		if (
			state?.status !== "ready" ||
			state.document.sourceRevision !== request.sourceRevision
		) {
			throw new ObMindLocalizedError("error.stale-source");
		}

		this.structuralEditInFlight = true;
		try {
			const result = await this.host.executeMindMapTopicCommand(
				state.document,
				request,
			);
			if (this.resourcesReleased) {
				return;
			}
			this.applyTopicCommandResult(result);
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private applyTopicCommandResult(
		result: MindMapTopicCommandResult,
	): void {
		const latest = this.currentState;
		if (
			latest?.status !== "ready" ||
			!canActivateMindMapTopicCommandResult(
				latest.document,
				result,
			)
		) {
			// The host transaction already completed successfully. If another
			// file/source revision became active meanwhile, do not misreport
			// that committed write as a command failure; the controller owns
			// the newer frame and the result is simply no longer activatable.
			return;
		}

		const existingIds = new Set<string>();
		for (const nodeId of result.selectedNodeIds) {
			if (findMindMapNode(latest.document.root, nodeId) !== null) {
				existingIds.add(nodeId);
			}
		}
		const primaryNodeId =
			result.primaryNodeId !== null &&
			existingIds.has(result.primaryNodeId)
				? result.primaryNodeId
				: (existingIds.values().next().value ?? null);
		this.session.setSelection(
			existingIds,
			primaryNodeId,
			primaryNodeId,
		);
		this.renderCurrentFrame();

		if (
			result.beginEditNodeId !== null &&
			existingIds.has(result.beginEditNodeId)
		) {
			this.frontend?.execute({
				type: "begin-node-edit",
				nodeId: result.beginEditNodeId,
				centerViewport: true,
			});
		} else if (primaryNodeId !== null) {
			this.frontend?.execute({
				type: "focus-node",
				nodeId: primaryNodeId,
			});
		}
	}

	private async createNodeFromDocument(
		document: MindMapDocument,
		nodeId: string,
		createKind: NodeCreateKind,
		sourceSnapshot: MindMapNodeEditSnapshot,
	): Promise<void> {
		if (this.structuralEditInFlight) {
			return;
		}

		this.structuralEditInFlight = true;
		try {
			const created = await this.host.createMindMapNode(
				document,
				sourceSnapshot,
				createKind,
			);
			if (!this.resourcesReleased) {
				this.activateCreatedNode(created);
			}
		} finally {
			this.structuralEditInFlight = false;
		}
	}

	private activateCreatedNode(created: MindMapNodeCreationResult): void {
		const latest = this.currentState;
		if (
			latest?.status !== "ready" ||
			latest.source.path !== created.source.path
		) {
			return;
		}
		const createdNode = findMindMapNode(
			latest.document.root,
			created.nodeId,
		);
		if (
			createdNode === null ||
			createdNode.source.line !== created.source.line
		) {
			throw new ObMindLocalizedError("error.verification-failed");
		}

		this.session.setSelection(
			new Set([created.nodeId]),
			created.nodeId,
		);
		this.renderCurrentFrame();
		this.frontend?.execute({
			type: "begin-node-edit",
			nodeId: created.nodeId,
			centerViewport: true,
		});
	}

	private activateMovedNode(moved: MindMapNodeMoveResult): void {
		const latest = this.currentState;
		if (
			latest?.status !== "ready" ||
			latest.source.path !== moved.source.path
		) {
			return;
		}
		const movedNode = findMindMapNode(
			latest.document.root,
			moved.nodeId,
		);
		if (
			movedNode === null ||
			movedNode.source.line !== moved.source.line
		) {
			throw new ObMindLocalizedError("error.verification-failed");
		}

		this.session.setSelection(
			new Set([moved.nodeId]),
			moved.nodeId,
		);
		this.renderCurrentFrame();
		this.frontend?.execute({
			type: "focus-node",
			nodeId: moved.nodeId,
		});
	}

	private async expandAll(): Promise<void> {
		if (this.currentState?.status !== "ready") {
			return;
		}

		this.session.expandAll();
		this.renderCurrentFrame();
		this.frontend?.execute({ type: "fit-view" });
		await this.persistCurrentDocumentState(["collapsed"]);
	}

	private async collapseAll(): Promise<void> {
		if (this.currentState?.status !== "ready") {
			return;
		}

		this.session.collapseAll(this.currentState.document.root);
		this.renderCurrentFrame();
		this.frontend?.execute({ type: "fit-view" });
		await this.persistCurrentDocumentState(["collapsed"]);
	}

	public async foldToLevel(maxExpandedDepth: number): Promise<void> {
		if (this.isSlideshowReadOnly() || this.currentState?.status !== "ready") {
			return;
		}
		const previousCollapsedNodeIds =
			this.session.getInteractionState().collapsedNodeIds;
		if (
			!this.session.foldToLevel(
				this.currentState.document.root,
				maxExpandedDepth,
			)
		) {
			return;
		}
		this.renderCurrentFrame();
		this.frontend?.execute({ type: "fit-view" });
		await this.persistCurrentDocumentState(
			["collapsed"],
			{ previousCollapsedNodeIds },
		);
	}

	private async setSubtreeCollapsed(
		nodeId: string,
		collapsed: boolean,
	): Promise<void> {
		if (this.isSlideshowReadOnly() || this.currentState?.status !== "ready") {
			return;
		}
		const previousCollapsedNodeIds =
			this.session.getInteractionState().collapsedNodeIds;
		if (
			!this.session.setSubtreeCollapsed(
				this.currentState.document.root,
				nodeId,
				collapsed,
			)
		) {
			return;
		}
		this.renderCurrentFrame();
		await this.persistCurrentDocumentState(
			["collapsed"],
			{ previousCollapsedNodeIds },
		);
	}

	public copyImageToClipboard(): void {
		if (!this.isSlideshowReadOnly() && this.currentState?.status === "ready") {
			this.frontend?.execute({ type: "copy-image" });
		}
	}

	public openExportDialog(): void {
		if (!this.isSlideshowReadOnly() && this.currentState?.status === "ready") {
			this.frontend?.execute({ type: "open-export" });
		}
	}

	public toggleShortcutsHelp(): void {
		this.frontend?.execute({ type: "toggle-shortcuts-help" });
	}

	public toggleBoundaryGroup(): void {
		if (!this.isSlideshowReadOnly() && this.currentState?.status === "ready") {
			this.frontend?.execute({ type: "toggle-boundary-group" });
		}
	}

	public toggleBranchSummary(): void {
		if (!this.isSlideshowReadOnly() && this.currentState?.status === "ready") {
			this.frontend?.execute({ type: "toggle-branch-summary" });
		}
	}

	public toggleSplitSync(): void {
		this.splitSyncEnabled = !this.splitSyncEnabled;
		if (!this.splitSyncEnabled) {
			this.editorSyncedNodeId = null;
		}
		this.renderCurrentFrame();
	}

	public toggleQuickSlideshow(): void {
		if (this.slideshow.isActive()) {
			this.controlSlideshow("exit");
			return;
		}
		this.startSlideshow();
	}

	public syncEditorCursorLine(sourcePath: string, line: number): void {
		if (
			this.resourcesReleased ||
			!this.splitSyncEnabled ||
			this.isSlideshowReadOnly() ||
			this.currentState?.status !== "ready" ||
			this.currentState.source.path !== sourcePath
		) {
			return;
		}
		const target = findMindMapNodeForSourceLine(
			this.currentState.document.root,
			line,
		);
		const collapsedIds = this.session.getInteractionState().collapsedNodeIds;
		const visibleNodeId = resolveVisibleAncestorOrNodeId(
			this.currentState.document.root,
			target.id,
			collapsedIds,
		);
		if (this.editorSyncedNodeId !== visibleNodeId) {
			this.editorSyncedNodeId = visibleNodeId;
			this.renderCurrentFrame();
		}
		this.frontend?.execute({
			type: "ensure-node-in-viewport",
			nodeId: visibleNodeId,
		});
	}

	private async persistCurrentDocumentState(
		fields: readonly DocumentAnnotationField[],
		baseline: DocumentPersistenceBaseline = {},
		presentationHistoryAction?: MindMapPresentationHistoryAction,
	): Promise<void> {
		const state = this.currentState;
		if (state?.status !== "ready") {
			return;
		}
		await this.host.persistMindMapDocumentState(
			this.createDocumentPersistenceRequest(
				state,
				fields,
				baseline,
				presentationHistoryAction,
			),
		);
	}

	private async restorePresentationHistory(
		direction: "undo" | "redo",
	): Promise<void> {
		const state = this.currentState;
		if (state?.status !== "ready") {
			return;
		}
		await this.host.restoreMindMapDocumentPresentation(
			state.document,
			direction,
		);
	}

	private createDocumentPersistenceRequest(
		state: Extract<MindMapViewState, { readonly status: "ready" }>,
		fields: readonly DocumentAnnotationField[],
		baseline: DocumentPersistenceBaseline = {},
		presentationHistoryAction?: MindMapPresentationHistoryAction,
	): MindMapDocumentStatePersistenceRequest {
		const basePresentation = this.host.createMindMapPresentation(state);
		return {
			document: state.document,
			basePresentation,
			presentation:
				this.session.getDocumentPresentationOverride() ??
				basePresentation,
			interaction: this.session.getInteractionState(),
			fields: [...fields],
			...(presentationHistoryAction === undefined
				? {}
				: {
						presentationHistoryAction,
					}),
			...(baseline.previousPresentation === undefined
				? {}
				: {
						previousPresentation:
							cloneMindMapPresentation(
								baseline.previousPresentation,
							),
					}),
			...(baseline.previousCollapsedNodeIds === undefined
				? {}
				: {
						previousCollapsedNodeIds: new Set(
							baseline.previousCollapsedNodeIds,
						),
					}),
		};
	}

	private scheduleViewportPersistence(): void {
		const state = this.currentState;
		const timerWindow = this.contentEl.ownerDocument.defaultView;
		if (state?.status !== "ready" || timerWindow === null) {
			return;
		}
		if (this.pendingViewportPersistence !== null) {
			this.pendingViewportPersistence.timerWindow.clearTimeout(
				this.pendingViewportPersistence.timer,
			);
		}
		const request = this.createDocumentPersistenceRequest(
			state,
			["viewport"],
		);
		const timer = timerWindow.setTimeout(() => {
			if (this.pendingViewportPersistence?.timer !== timer) {
				return;
			}
			this.pendingViewportPersistence = null;
			void this.host.persistMindMapDocumentState(request).catch(() => {
				// The host owns persistence notices and recovery.
			});
		}, VIEWPORT_PERSISTENCE_DEBOUNCE_MS);
		this.pendingViewportPersistence = {
			timer,
			timerWindow,
			request,
		};
	}

	private flushViewportPersistence(): void {
		const pending = this.pendingViewportPersistence;
		if (pending === null) {
			return;
		}
		pending.timerWindow.clearTimeout(pending.timer);
		this.pendingViewportPersistence = null;
		void this.host
			.persistMindMapDocumentState(pending.request)
			.catch(() => {
				// The host owns persistence notices and recovery.
			});
	}

	private clearViewportForGeometryChange(): void {
		const pending = this.pendingViewportPersistence;
		if (pending !== null) {
			// Do not flush an old pan/zoom snapshot after a font, style, or
			// layout change has deliberately invalidated that geometry.
			pending.timerWindow.clearTimeout(pending.timer);
			this.pendingViewportPersistence = null;
		}
		this.session.clearViewport();
	}
}

function areMindMapSlideshowPlansEquivalent(
	left: MindMapSlideshowPlan,
	right: MindMapSlideshowPlan,
): boolean {
	if (
		left.path !== right.path ||
		left.revision !== right.revision ||
		left.steps.length !== right.steps.length
	) {
		return false;
	}
	for (let index = 0; index < left.steps.length; index += 1) {
		if (left.steps[index]?.id !== right.steps[index]?.id) {
			return false;
		}
	}
	return true;
}

function parseAuthoredDeckSlideId(stepId: string): string | null {
	return parseAuthoredDeckStepIdentity(stepId)?.slideId ?? null;
}

function parseAuthoredDeckStepIdentity(stepId: string): {
	readonly deckId: string;
	readonly slideId: string;
	readonly stageIndex: number;
} | null {
	const match = /^deck:([^:]+):slide:([^:]+):stage:(\d+)$/.exec(stepId);
	if (match === null) {
		return null;
	}
	const stageIndex = Number(match[3]);
	if (!Number.isSafeInteger(stageIndex) || stageIndex < 0) {
		return null;
	}
	return {
		deckId: match[1]!,
		slideId: match[2]!,
		stageIndex,
	};
}

function createAuthoredDeckSlideKey(deckId: string, slideId: string): string {
	return `${deckId}\u0000${slideId}`;
}

function getAuthoredDeckForPlan(
	plan: MindMapSlideshowPlan,
	decks: readonly MindMapAuthoredDeck[],
): MindMapAuthoredDeck | null {
	const identity = plan.steps
		.map((step) => parseAuthoredDeckStepIdentity(step.id))
		.find((candidate) => candidate !== null);
	return identity === undefined || identity === null
		? null
		: decks.find((deck) => deck.id === identity.deckId) ?? null;
}

function normalizePresenterScenePoint(
	point: MindMapSlideshowPresenterCanvasPoint | null,
): MindMapSlideshowScenePoint | null {
	if (
		point === null ||
		!Number.isFinite(point.x) ||
		!Number.isFinite(point.y)
	) {
		return null;
	}
	return {
		x: clampPresenterUnitInterval(point.x),
		y: clampPresenterUnitInterval(point.y),
	};
}

function normalizePresenterCanvasPoint(
	point: MindMapSlideshowScenePoint | null,
): MindMapSlideshowPresenterCanvasPoint | null {
	if (
		point === null ||
		!Number.isFinite(point.x) ||
		!Number.isFinite(point.y)
	) {
		return null;
	}
	return {
		x: clampPresenterUnitInterval(point.x),
		y: clampPresenterUnitInterval(point.y),
	};
}

function clampPresenterUnitInterval(value: number): number {
	return Math.max(0, Math.min(1, value));
}

function createIdleMindMapAuthoredDeckExportProgress(): MindMapAuthoredDeckExportProgress {
	return {
		status: "idle",
		deckId: null,
		format: null,
		fileName: null,
		completed: 0,
		total: 0,
		fraction: null,
		error: null,
	};
}

function isMindMapDeckExportProgressActive(
	status: MindMapAuthoredDeckExportProgress["status"],
): boolean {
	return status === "capturing" || status === "encoding" || status === "saving";
}

function isMindMapDeckExportAborted(error: unknown): boolean {
	return error instanceof MindMapExportError && error.code === "aborted";
}

/**
 * Authoring shortcuts that must not escape to the Obsidian workspace while a
 * slideshow owns the active map. Navigation chords with modifiers are left to
 * the host/platform, and Tab on an interactive control keeps native focus
 * traversal.
 */
function isExternalEditableControlTarget(
	target: EventTarget | null,
	allowSelect = false,
): boolean {
	if (
		typeof target !== "object" ||
		target === null ||
		typeof (target as Partial<HTMLElement>).closest !== "function"
	) {
		return false;
	}
	const element = target as HTMLElement;
	const editable = element.closest(
		allowSelect
			? "input, textarea, [contenteditable='true']"
			: "input, textarea, select, [contenteditable='true']",
	);
	return editable !== null && !editable.classList.contains("obmind-node-editor");
}

function isUndoRedoKeyboardEvent(event: KeyboardEvent): boolean {
	if (event.altKey || (!event.ctrlKey && !event.metaKey)) {
		return false;
	}
	const key = event.key.toLowerCase();
	return key === "z" || (key === "y" && !event.shiftKey);
}

function shouldConsumeSlideshowAuthoringShortcut(
	event: KeyboardEvent,
): boolean {
	if (event.altKey) {
		return false;
	}
	const key = event.key.toLowerCase();
	if (
		key === "c" ||
		key === "x" ||
		key === "v" ||
		key === "z" ||
		key === "y" ||
		key === "g" ||
		key === "]" ||
		key === "】"
	) {
		return event.ctrlKey || event.metaKey;
	}
	if (event.ctrlKey || event.metaKey) {
		return false;
	}
	return (
		event.key === "Tab" ||
		event.key === "Enter" ||
		event.key === "F2" ||
		event.key === "Delete" ||
		event.key === "Backspace"
	);
}

function describePresentationPatchPersistence(
	patch: MindMapPresentationPatch,
): {
	readonly fields: readonly DocumentAnnotationField[];
	readonly viewportPolicy: "clear" | "preserve";
} {
	const fields = new Set<DocumentAnnotationField>();
	let clearsViewport = false;
	if (patch.layout !== undefined || patch.nodeLayouts !== undefined) {
		fields.add("layout");
		clearsViewport = true;
	}
	if (patch.styleId !== undefined) {
		fields.add("style");
		clearsViewport = true;
	}
	if (patch.paletteId !== undefined) {
		fields.add("palette");
	}
	if (patch.fontFamilyId !== undefined) {
		fields.add("font-family");
		clearsViewport = true;
	}
	if (patch.connectorWidthId !== undefined) {
		fields.add("connector-width");
	}
	if (patch.connectorProfileId !== undefined) {
		fields.add("connector-profile");
	}
	if (patch.nodes !== undefined) {
		fields.add("nodes");
		clearsViewport ||= nodePresentationPatchAffectsGeometry(patch.nodes);
	}
	if (patch.edges !== undefined) {
		fields.add("edges");
	}
	if (patch.decorations !== undefined) {
		fields.add("decorations");
	}
	if (clearsViewport) {
		fields.add("viewport");
	}
	return {
		fields: [...fields],
		viewportPolicy: clearsViewport ? "clear" : "preserve",
	};
}

function nodePresentationPatchAffectsGeometry(
	nodes: NonNullable<MindMapPresentationPatch["nodes"]>,
): boolean {
	const colorOnlyKeys = new Set([
		"fill",
		"stroke",
		"textColor",
		"branchColorIndex",
	]);
	for (const presentation of nodes.values()) {
		if (presentation === null) {
			return true;
		}
		if (
			Object.keys(presentation).some((key) => !colorOnlyKeys.has(key))
		) {
			return true;
		}
	}
	return false;
}

function findMindMapNode(
	root: MindMapNode,
	nodeId: string,
): MindMapNode | null {
	const pending = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		if (node.id === nodeId) {
			return node;
		}
		for (const child of node.children) {
			pending.push(child);
		}
	}
	return null;
}

function nodeMatchesSourceSnapshot(
	node: MindMapNode,
	snapshot: MindMapNodeEditSnapshot,
): boolean {
	if (
		node.id !== snapshot.id ||
		node.kind !== snapshot.kind ||
		node.text !== snapshot.text ||
		node.source.path !== snapshot.source.path ||
		node.source.line !== snapshot.source.line ||
		node.source.ch !== snapshot.source.ch
	) {
		return false;
	}
	if (node.kind === "heading" && snapshot.kind === "heading") {
		return (
			node.level === snapshot.level &&
			node.sourceLine === snapshot.sourceLine
		);
	}
	if (node.kind === "list" && snapshot.kind === "list") {
		return (
			node.marker === snapshot.marker &&
			node.ordered === snapshot.ordered &&
			node.ordinal === snapshot.ordinal &&
			node.taskState === snapshot.taskState &&
			node.sourceLine === snapshot.sourceLine
		);
	}
	return node.kind === "root" && snapshot.kind === "root";
}

/**
 * Builds a throwaway document projection for one authored-deck reveal stage.
 * Every retained topic keeps its original source mapping; the projection is
 * consumed only while slideshow interaction is read-only and is never handed
 * to mutation or annotation persistence code.
 */
function createSlideshowVisibleDocument(
	document: MindMapDocument,
	visibleNodeIds: ReadonlySet<string>,
): MindMapDocument {
	return {
		...document,
		root: cloneVisibleRoot(document.root, visibleNodeIds),
	};
}

function cloneVisibleRoot(
	root: RootMindMapNode,
	visibleNodeIds: ReadonlySet<string>,
): RootMindMapNode {
	return {
		...root,
		children: root.children.flatMap((child) => {
			const projected = cloneVisibleNode(child, visibleNodeIds);
			return projected === null ? [] : [projected];
		}),
	};
}

function cloneVisibleNode(
	node: MindMapNode,
	visibleNodeIds: ReadonlySet<string>,
): MindMapNode | null {
	const children = node.children.flatMap((child) => {
		const projected = cloneVisibleNode(child, visibleNodeIds);
		return projected === null ? [] : [projected];
	});
	if (!visibleNodeIds.has(node.id) && children.length === 0) {
		return null;
	}
	return { ...node, children };
}

function toFrontendDocumentState(
	state: MindMapViewState,
): MindMapFrontendDocumentState {
	switch (state.status) {
		case "idle":
			return { status: "idle" };
		case "unsupported":
			return {
				status: "unsupported",
				source: state.source,
			};
		case "loading":
			return {
				status: "loading",
				source: state.source,
			};
		case "ready":
			return {
				status: "ready",
				source: state.source,
				document: state.document,
			};
		case "error":
			return {
				status: "error",
				source: state.source,
				message: state.message,
			};
	}
}

function findMindMapNodeInTree(
	root: MindMapNode,
	nodeId: string,
): MindMapNode | null {
	const pending: MindMapNode[] = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		if (node.id === nodeId) {
			return node;
		}
		for (const child of node.children) {
			pending.push(child);
		}
	}
	return null;
}

function resolveVisibleAncestorOrNodeId(
	root: MindMapNode,
	targetNodeId: string,
	collapsedNodeIds: ReadonlySet<string>,
): string {
	const path = findPathToNode(root, targetNodeId);
	if (path === null || path.length === 0) {
		return root.id;
	}
	for (const ancestor of path) {
		if (collapsedNodeIds.has(ancestor.id)) {
			return ancestor.id;
		}
	}
	return targetNodeId;
}

function findPathToNode(
	current: MindMapNode,
	targetNodeId: string,
): readonly MindMapNode[] | null {
	if (current.id === targetNodeId) {
		return [current];
	}
	for (const child of current.children) {
		const childPath = findPathToNode(child, targetNodeId);
		if (childPath !== null) {
			return [current, ...childPath];
		}
	}
	return null;
}
