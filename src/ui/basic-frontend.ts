import {
	updatePalettePresetGrid,
	updateStylePresetGrid,
} from "./basic-style-preview";
import {
	parseMindMapFocusFilterChange,
	renderMindMapFocusFilterPanel,
} from "./basic-focus-filter";
import { OBMIND_ICON_ID } from "./branding";
import {
	applyPresentationLibraryDraftConflict,
	createPaletteLibraryEditor,
	createPaletteLibraryDraftChange,
	createStyleLibraryEditor,
	createStyleLibraryDraftChange,
	getLibraryEditorAction,
	getLibraryEditorControl,
	getPresentationLibraryDraftConflictAction,
} from "./basic-presentation-library-editor";
import {
	isAppearanceMode,
	type ObMindAppearanceMode,
} from "../application/config";
import {
	createBrowserDownloadMindMapExportSink,
	type MindMapExportArtifactSink,
} from "../export/download";
import {
	createBrowserMindMapExporterDependencies,
	createMindMapExportArtifact,
	type MindMapExporterDependencies,
} from "../export/exporter";
import {
	planMindMapExport,
} from "../export/plan";
import {
	isMindMapExportSceneCurrent,
	MindMapExportSession,
	type MindMapExportSceneRevision,
	type MindMapExportSessionOptions,
} from "../export/session";
import {
	advanceMindMapExportProgress,
	MIND_MAP_EXPORT_FORMATS,
	MindMapExportError,
	type MindMapExportCaptureProgressCallback,
	throwIfMindMapExportAborted,
	type MindMapExportCaptureRequest,
	type MindMapExportDiagnostic,
	type MindMapExportEncoderCapability,
	type MindMapExportExecutionContext,
	type MindMapExportFormat,
	type MindMapExportOptions,
	type MindMapExportPdfLayout,
	type MindMapExportPlan,
	type MindMapExportProgress,
	type MindMapExportProgressListener,
	type MindMapExportScene,
	type MindMapExportScope,
} from "../export/types";
import type { MindMapRenderInput } from "./renderer";
import type {
	MindMapFrontend,
	MindMapFrontendCommand,
	MindMapFrontendEvent,
	MindMapFrontendEventSink,
	MindMapFrontendFrame,
	MindMapAuthoredDeck,
	MindMapAuthoredDeckAspectRatio,
	MindMapAuthoredDeckCameraAlignment,
	MindMapAuthoredDeckChromeTheme,
	MindMapAuthoredDeckExportCapabilities,
	MindMapAuthoredDeckExportFormat,
	MindMapAuthoredDeckExportFrame,
	MindMapAuthoredDeckExportProgress,
	MindMapAuthoredDeckSlide,
	MindMapAuthoredDeckSlideKind,
	MindMapAuthoredDeckSlidePatch,
	MindMapAuthoredDeckTransition,
	MindMapSlideshowPresenterCanvasPoint,
	MindMapSlideshowPresenterControlAction,
	MindMapSlideshowPresenterFrame,
	MindMapSlideshowPresenterPage,
	MindMapAssetCapability,
	MindMapLayoutOptionCapability,
	MindMapPresentationLibraryCommand,
} from "./frontend";
import {
	getMindMapSlideshowCurrentStep,
	getMindMapSlideshowProgress,
	isMindMapSlideshowActive,
	type MindMapSlideshowStep,
} from "../slideshow/slideshow";
import {
	DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
	MAX_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
	MIN_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
	MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS_STEP,
	clampMindMapSlideshowSpotlightRadius,
	isMindMapSlideshowSpeakerActive,
	type MindMapSlideshowSpeakerState,
} from "../slideshow/speaker-session";
import {
	resolveMindMapSlideshowMotionPolicy,
	type MindMapSlideshowMotionPolicy,
} from "../slideshow/motion-policy";
import type { MindMapNode } from "../core/model";
import { createVisibleMindMapNavigation } from "../topic/interaction/node-navigation";
import {
	createDefaultMindMapFocusFilter,
	createMindMapDocumentSearchIndex,
	filterMindMapDocument,
	searchMindMapDocument,
	type MindMapDocumentSearchIndex,
	type MindMapFocusFilter,
	type MindMapFocusFilterResult,
} from "../topic/interaction/node-search";
import { applyMindMapSelection } from "../topic/interaction/node-selection";
import { projectMindMapFocus } from "../topic/interaction/node-focus";
import {
	createMindMapNodeFormattingPatch,
	extractMindMapNodeStyleClipboard,
	type MindMapNodeFormattingCommand,
} from "../presentation/node-presentation-edit";
import {
	applyMindMapPresentationLibraryPaletteDraftChange,
	applyMindMapPresentationLibraryStyleDraftChange,
	createMindMapPresentationLibraryPaletteDraftState,
	createMindMapPresentationLibraryDraftConflict,
	createMindMapPresentationLibraryStyleDraftState,
	reconcileMindMapPresentationLibraryPaletteDraftState,
	reconcileMindMapPresentationLibraryStyleDraftState,
	toMindMapPresentationLibraryPaletteDefinition,
	toMindMapPresentationLibraryStyleDefinition,
	type MindMapPresentationLibraryDraftConflict,
	type MindMapPresentationLibraryPaletteDraftState,
	type MindMapPresentationLibraryStyleDraftState,
} from "../presentation/presentation-library-editor";
import type {
	MindMapPresentationLibraryEntryKind,
	MindMapPresentationLibraryRevisionConflict,
} from "../presentation/presentation-library";
import {
	isSafeLiteralColor,
	literalColor,
	type MindMapDecoration,
	type MindMapInteractionEvent,
	type MindMapLayoutOrientation,
	type MindMapNodeShape,
	type MindMapNodePresentation,
	type MindMapThemeColor,
} from "../presentation/presentation";
import { createMindMapRenderEffectResolver } from "../presentation/render-effects";
import type { MindMapPresentationPatch } from "../presentation/presentation-patch";
import {
	createMindMapPresentationHistoryAction,
	type MindMapPresentationHistoryAction,
} from "../presentation/presentation-history";
import { createMindMapNodeAssetPatch } from "../presentation/node-assets-edit";
import type { MindMapAssetColorRole } from "../presentation/assets";
import {
	applyMindMapDecorationCommand,
	createMindMapBoundaryDecorationDraft,
	createMindMapDecorationCommandState,
	createMindMapRelationshipDecorationDraft,
	createMindMapSummaryDecorationDraft,
	type MindMapDecorationCommand,
	type MindMapDecorationValidationContext,
} from "../presentation/decorations";
import {
	DOM_SVG_MIND_MAP_RENDERER_FACTORY,
	type MindMapExportCaptureProgress,
	type MindMapRenderer,
	type MindMapRendererFactory,
} from "./renderer";
import {
	createObMindTranslator,
	DEFAULT_OBMIND_LANGUAGE,
	isObMindLanguage,
	localizeObMindError,
	ObMindLocalizedError,
	type ObMindLanguage,
	type ObMindTranslationKey,
	type ObMindTranslationValues,
	type ObMindTranslator,
} from "../i18n/i18n";

let basicFrontendControlSequence = 0;

type SidebarTabId = "appearance" | "topic" | "layout" | "deck";

const SIDEBAR_TAB_ORDER: readonly SidebarTabId[] = [
	"appearance",
	"topic",
	"layout",
	"deck",
];

function getAppearanceOptions(
	translator: ObMindTranslator,
): readonly { readonly value: ObMindAppearanceMode; readonly label: string }[] {
	return [
		{ value: "system", label: translator.t("frontend.appearance.system") },
		{ value: "light", label: translator.t("frontend.appearance.light") },
		{ value: "dark", label: translator.t("frontend.appearance.dark") },
	];
}

interface BasicFrontendElements {
	readonly root: HTMLElement;
	readonly topbar: HTMLElement;
	readonly fileName: HTMLElement;
	readonly fitButton: HTMLButtonElement;
	readonly expandButton: HTMLButtonElement;
	readonly collapseButton: HTMLButtonElement;
	readonly copyImageButton: HTMLButtonElement;
	readonly splitSyncButton: HTMLButtonElement;
	readonly shortcutsHelpButton: HTMLButtonElement;
	readonly slideshowButton: HTMLButtonElement;
	readonly undoButton: HTMLButtonElement;
	readonly redoButton: HTMLButtonElement;
	readonly searchInput: HTMLInputElement;
	readonly searchResults: HTMLElement;
	readonly searchFilterButton: HTMLButtonElement;
	readonly searchFilterPanel: HTMLElement;
	readonly directionSelect: HTMLSelectElement;
	readonly spacingSection: HTMLElement;
	readonly spacingInputs: Readonly<
		Record<"level" | "sibling" | "subtree", HTMLInputElement>
	>;
	readonly spacingLabels: Readonly<
		Record<"level" | "sibling" | "subtree", HTMLElement>
	>;
	readonly layoutSelect: HTMLSelectElement;
	readonly layoutOptionsSection: HTMLElement;
	readonly layoutOptionsContainer: HTMLElement;
	readonly styleGrid: HTMLElement;
	readonly styleEditor: HTMLElement;
	readonly paletteGrid: HTMLElement;
	readonly paletteEditor: HTMLElement;
	readonly fontFamilySelect: HTMLSelectElement;
	readonly connectorWidthSelect: HTMLSelectElement;
	readonly connectorProfileSelect: HTMLSelectElement;
	readonly selectedFormattingSection: HTMLElement;
	readonly selectedFormattingControls: Readonly<{
		shape: HTMLSelectElement;
		fontSize: HTMLInputElement;
		fontWeight: HTMLInputElement;
		borderWidth: HTMLInputElement;
		radius: HTMLInputElement;
		fill: HTMLInputElement;
		stroke: HTMLInputElement;
		textColor: HTMLInputElement;
		copyStyle: HTMLButtonElement;
		pasteStyle: HTMLButtonElement;
		reset: HTMLButtonElement;
	}>;
	readonly nodeAssetsSection: HTMLElement;
	readonly nodeAssetGrid: HTMLElement;
	readonly nodeAssetLabelRow: HTMLElement;
	readonly nodeAssetLabelInput: HTMLInputElement;
	readonly clearNodeAssetsButton: HTMLButtonElement;
	readonly decorationsSection: HTMLElement;
	readonly decorationKindSelect: HTMLSelectElement;
	readonly decorationAssetRow: HTMLElement;
	readonly decorationAssetSelect: HTMLSelectElement;
	readonly decorationTextRow: HTMLElement;
	readonly decorationTextInput: HTMLInputElement;
	readonly decorationCreateButton: HTMLButtonElement;
	readonly decorationList: HTMLElement;
	readonly decorationEditor: HTMLElement;
	readonly navigationSection: HTMLElement;
	readonly focusSelectedButton: HTMLButtonElement;
	readonly clearFocusButton: HTMLButtonElement;
	readonly foldLevelButtons: ReadonlyArray<HTMLButtonElement>;
	readonly focusBreadcrumbs: HTMLElement;
	readonly visibleDepthSelect: HTMLSelectElement;
	readonly minimapToggle: HTMLInputElement;
	readonly appearanceSelect: HTMLSelectElement;
	readonly languageSelect: HTMLSelectElement;
	readonly sidebarToggle: HTMLButtonElement;
	readonly presentationUndoButton: HTMLButtonElement;
	readonly presentationRedoButton: HTMLButtonElement;
	readonly sidebarCloseButton: HTMLButtonElement;
	readonly sidebarScroll: HTMLElement;
	readonly sidebarTabList: HTMLElement;
	readonly sidebarTabs: Readonly<Record<SidebarTabId, HTMLButtonElement>>;
	readonly sidebarPanels: Readonly<Record<SidebarTabId, HTMLElement>>;
	readonly deckUnavailable: HTMLElement;
	readonly deckSelector: HTMLSelectElement;
	readonly deckTitleInput: HTMLInputElement;
	readonly deckCreateButton: HTMLButtonElement;
	readonly deckDeleteButton: HTMLButtonElement;
	readonly deckUndoButton: HTMLButtonElement;
	readonly deckRedoButton: HTMLButtonElement;
	readonly deckAutoTopicsButton: HTMLButtonElement;
	readonly deckAutoBranchesButton: HTMLButtonElement;
	readonly deckAddOverviewButton: HTMLButtonElement;
	readonly deckAddTopicButton: HTMLButtonElement;
	readonly deckAddBranchButton: HTMLButtonElement;
	readonly deckAddSelectionButton: HTMLButtonElement;
	readonly deckExportButton: HTMLButtonElement;
	readonly deckSlideList: HTMLElement;
	readonly deckEditor: HTMLElement;
	readonly deckSettings: HTMLElement;
	readonly exportButton: HTMLButtonElement;
	readonly sidebar: HTMLElement;
	readonly status: HTMLElement;
	readonly largeMapNotice: HTMLElement;
	readonly largeMapMessage: HTMLElement;
	readonly largeMapShowAllButton: HTMLButtonElement;
	readonly rendererContainer: HTMLElement;
	readonly presentationDock: HTMLElement;
	readonly slideshowBreadcrumb: HTMLElement;
	readonly slideshowControls: HTMLElement;
	readonly slideshowFirstButton: HTMLButtonElement;
	readonly slideshowPreviousButton: HTMLButtonElement;
	readonly slideshowNextButton: HTMLButtonElement;
	readonly slideshowLastButton: HTMLButtonElement;
	readonly slideshowRouteStrategyButton: HTMLButtonElement;
	readonly slideshowRecenterButton: HTMLButtonElement;
	readonly slideshowRestartButton: HTMLButtonElement;
	readonly slideshowExitButton: HTMLButtonElement;
	readonly slideshowProgress: HTMLElement;
	readonly slideshowStatus: HTMLElement;
	/** Rich presenter chrome; it remains hidden for legacy Quick Presentation. */
	readonly presenterControls: HTMLElement;
	readonly presenterPauseButton: HTMLButtonElement;
	readonly presenterAutoPlayButton: HTMLButtonElement;
	readonly presenterFullscreenButton: HTMLButtonElement;
	readonly presenterBlackoutButton: HTMLButtonElement;
	readonly presenterSpotlightButton: HTMLButtonElement;
	readonly presenterSpotlightSizeControl: HTMLDivElement;
	readonly presenterSpotlightSlider: HTMLInputElement;
	readonly presenterSpotlightValue: HTMLSpanElement;
	readonly presenterLaserPointerButton: HTMLButtonElement;
	readonly presenterSpeakerButton: HTMLButtonElement;
	readonly presenterOutlineButton: HTMLButtonElement;
	readonly presenterHelpButton: HTMLButtonElement;
	readonly presenterOverlay: HTMLElement;
	readonly presenterStageOverlay: HTMLElement;
	readonly presenterSpeakerPanel: HTMLElement;
	readonly presenterCurrentTitle: HTMLElement;
	readonly presenterCurrentNotes: HTMLElement;
	readonly presenterNextTitle: HTMLElement;
	readonly presenterNextNotes: HTMLElement;
	readonly presenterElapsed: HTMLElement;
	readonly presenterPageElapsed: HTMLElement;
	readonly presenterAutoPlayRemaining: HTMLElement;
	readonly presenterOutlinePanel: HTMLElement;
	readonly presenterOutlineList: HTMLElement;
	readonly presenterHelpPanel: HTMLElement;
	readonly presenterBlackout: HTMLElement;
	readonly presenterSpotlight: HTMLElement;
	readonly presenterLaserPointer: HTMLElement;
}

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
	createElementNS<K extends keyof SVGElementTagNameMap>(
		namespaceURI: "http://www.w3.org/2000/svg",
		tagName: K,
	): SVGElementTagNameMap[K];
}

export type MindMapIconRenderer = (
	element: HTMLElement,
	iconId: string,
) => void;

/**
 * Browser-specific services are injected so the DOM workflow remains easy to
 * test and a future desktop save adapter can replace downloads without
 * changing the renderer, export encoders, or sidebar UI.
 */
export interface BasicMindMapExportServices {
	createDependencies(ownerDocument: Document): MindMapExporterDependencies;
	createArtifact(
		scene: MindMapExportScene,
		options: MindMapExportOptions,
		dependencies: MindMapExporterDependencies,
		context?: MindMapExportExecutionContext,
	): ReturnType<typeof createMindMapExportArtifact>;
	createArtifactSink(ownerDocument: Document): MindMapExportArtifactSink;
	readonly createSession?: (
		options: MindMapExportSessionOptions,
	) => MindMapExportSession;
	readonly plan?: (
		scene: MindMapExportScene,
		options: MindMapExportOptions,
		context: {
			readonly limits: MindMapFrontendFrame["capabilities"]["export"]["limits"];
			readonly encoder: MindMapExportEncoderCapability | undefined;
		},
	) => MindMapExportPlan;
}

const DEFAULT_BASIC_MIND_MAP_EXPORT_SERVICES: BasicMindMapExportServices =
	Object.freeze({
		createDependencies: createBrowserMindMapExporterDependencies,
		createArtifact: createMindMapExportArtifact,
		createArtifactSink: createBrowserDownloadMindMapExportSink,
		createSession: (options: MindMapExportSessionOptions) =>
			new MindMapExportSession(options),
		plan: planMindMapExport,
	});

interface MindMapExportSceneCapturer {
	captureExportScene(
		request: MindMapExportCaptureRequest,
		signal?: AbortSignal,
		onProgress?: (progress: MindMapExportCaptureProgress) => void,
	): MindMapExportScene | Promise<MindMapExportScene>;
}

/**
 * Functional phase-one UI. It intentionally owns the whole toolbar/status/
 * canvas subtree so replacing `MindMapFrontendFactory` replaces the complete
 * visual frontend while the ItemView lifecycle and Obsidian integration stay
 * intact.
 */
export class BasicMindMapFrontend implements MindMapFrontend {
	private readonly eventSink: MindMapFrontendEventSink;
	private readonly rendererFactory: MindMapRendererFactory;
	private readonly renderIcon: MindMapIconRenderer;
	private readonly exportServices: BasicMindMapExportServices;

	private container: HTMLElement | null = null;
	private elements: BasicFrontendElements | null = null;
	private renderer: MindMapRenderer | null = null;
	private currentFrame: MindMapFrontendFrame | null = null;
	private viewActive = false;
	/**
	 * The frontend owns only product chrome localization. It is intentionally
	 * independent of the renderer so switching languages cannot reset viewport,
	 * selection, or an active in-node editor.
	 */
	private translator: ObMindTranslator = createObMindTranslator(
		DEFAULT_OBMIND_LANGUAGE,
	);
	private searchIndex: MindMapDocumentSearchIndex | null = null;
	private searchResultsOpen = false;
	private focusFilter: MindMapFocusFilter = createDefaultMindMapFocusFilter();
	private focusFilterResult: MindMapFocusFilterResult | null = null;
	private focusFilterOpen = false;
	private exportModal: BasicMindMapExportModal | null = null;
	private authoredDeckExportModal: BasicMindMapDeckExportModal | null = null;
	private exportSession: MindMapExportSession | null = null;
	private exportAbortController: AbortController | null = null;
	private exportPreviewAbortController: AbortController | null = null;
	private exportSceneCacheKey: string | null = null;
	private readonly exportSceneCache = new Map<
		MindMapExportScope,
		MindMapExportScene
	>();
	private destroyed = false;
	private eventTail: Promise<void> = Promise.resolve();
	private styleEditorDraft: MindMapPresentationLibraryStyleDraftState | null =
		null;
	private paletteEditorDraft: MindMapPresentationLibraryPaletteDraftState | null =
		null;
	/** One current-entry mutation at a time; prevents local stale commands. */
	private presentationLibraryMutationInFlight: {
		readonly entryKind: MindMapPresentationLibraryEntryKind;
		readonly entryId: string;
	} | null = null;
	/** Native drag state is ephemeral and never becomes deck or Markdown data. */
	private activeDeckSlideDrag: {
		readonly deckId: string;
		readonly slideId: string;
		readonly expectedStoreRevision: number;
		readonly expectedDeckRevision: number;
	} | null = null;
	/**
	 * Prevents unrelated hover/viewport frames from replacing focused Deck
	 * inputs. A semantic Deck, selection, locale, or read-only change advances
	 * this signature and intentionally rebuilds the controlled editor.
	 */
	private authoredDeckControlsSignature: string | null = null;
	private presentationChromeSignature: string | null = null;
	private nodeAssetsControlsSignature: string | null = null;
	private navigationControlsSignature: string | null = null;
	private documentActionsEnabled = false;
	private lastCapabilitiesRef: MindMapFrontendFrame["capabilities"] | null = null;
	private capabilitiesVersion = 0;
	/**
	 * Presenter pointers are visual-only but can move at high frequency. Coalesce
	 * semantic updates to one dispatch per animation frame so a laser does not
	 * turn into a full frontend re-render for every raw pointer event.
	 */
	private presenterPointerFrame: number | null = null;
	private presenterStageResizeObserver: ResizeObserver | null = null;
	private readonly pendingPresenterPointerUpdates = new Map<
		"spotlight" | "laser-pointer",
		MindMapSlideshowPresenterCanvasPoint | null
	>();
	private activeSidebarTab: SidebarTabId = "appearance";
	private copiedNodeStyle: MindMapNodePresentation | null = null;
	private copyImageInFlight = false;
	private shortcutsPanel: HTMLDivElement | null = null;
	private cachedFocusProjection: {
		readonly root: MindMapNode;
		readonly focusRootNodeId: string | null;
		readonly visibleDepthLimit: number | null;
		readonly result: ReturnType<typeof projectMindMapFocus>;
	} | null = null;

	public constructor(
		eventSink: MindMapFrontendEventSink,
		rendererFactory: MindMapRendererFactory =
			DOM_SVG_MIND_MAP_RENDERER_FACTORY,
		renderIcon: MindMapIconRenderer = renderTextIcon,
		exportServices: BasicMindMapExportServices =
			DEFAULT_BASIC_MIND_MAP_EXPORT_SERVICES,
	) {
		this.eventSink = eventSink;
		this.rendererFactory = rendererFactory;
		this.renderIcon = renderIcon;
		this.exportServices = exportServices;
	}

	private t(
		key: ObMindTranslationKey,
		values?: ObMindTranslationValues,
	): string {
		return this.translator.t(key, values);
	}

	private resolveFocusProjection(
		root: MindMapNode,
		focusRootNodeId: string | null,
		visibleDepthLimit: number | null,
	): ReturnType<typeof projectMindMapFocus> {
		const cached = this.cachedFocusProjection;
		if (
			cached !== null &&
			cached.root === root &&
			cached.focusRootNodeId === focusRootNodeId &&
			cached.visibleDepthLimit === visibleDepthLimit
		) {
			return cached.result;
		}
		const result = projectMindMapFocus(
			root,
			focusRootNodeId,
			visibleDepthLimit,
		);
		this.cachedFocusProjection = {
			root,
			focusRootNodeId,
			visibleDepthLimit,
			result,
		};
		return result;
	}

	private getErrorMessage(error: unknown): string {
		return localizeObMindError(
			error,
			this.translator,
			"frontend.error.unknown",
		);
	}

	private resolveSlideshowMotionPolicy(
		transition?: MindMapAuthoredDeckTransition,
	): MindMapSlideshowMotionPolicy {
		const ownerWindow = this.container?.ownerDocument.defaultView ?? null;
		const prefersReducedMotion =
			ownerWindow !== null && typeof ownerWindow.matchMedia === "function"
				? ownerWindow.matchMedia("(prefers-reduced-motion: reduce)").matches
				: false;
		return resolveMindMapSlideshowMotionPolicy({
			prefersReducedMotion:
				prefersReducedMotion || transition === "none",
		});
	}

	private setLanguage(language: ObMindLanguage): void {
		if (this.translator.language === language) {
			return;
		}
		this.translator = createObMindTranslator(language);
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		refreshLocalizedElements(elements.root, this.translator);
		this.updateLanguageSelect(language);
		this.exportModal?.setLanguage(language);
		this.authoredDeckExportModal?.setLanguage(language);
		if (this.shortcutsPanel !== null) {
			this.openShortcutsHelp();
		}
	}

	public mount(container: HTMLElement): void {
		if (this.destroyed) {
			return;
		}
		if (this.container === container) {
			return;
		}
		if (this.container !== null) {
			throw new Error("Mind map frontend is already mounted.");
		}

		this.container = container;
		const ownerDocument = container.ownerDocument;
		const root = createElement(ownerDocument, "div", "obmind-frontend");
		root.tabIndex = -1;

		// ── Top bar ────────────────────────────────────────────────────────
		const topbar = createElement(ownerDocument, "div", "obmind-topbar");
		topbar.setAttribute("role", "toolbar");
		setLocalizedAttribute(
			topbar,
			"aria-label",
			"frontend.toolbar.aria",
			this.translator,
		);

		// Brand pill (left)
		const brandPill = createElement(
			ownerDocument,
			"div",
			"obmind-pill obmind-pill-brand",
		);
		const brandIcon = createElement(
			ownerDocument,
			"span",
			"obmind-toolbar-brand",
		);
		this.renderIcon(brandIcon, OBMIND_ICON_ID);
		const fileName = createElement(
			ownerDocument,
			"div",
			"obmind-toolbar-file",
		);
		fileName.textContent = this.t("frontend.noActiveFile");
		brandPill.append(brandIcon, fileName);

		// Center action pills
		const topbarActions = createElement(
			ownerDocument,
			"div",
			"obmind-topbar-actions",
		);

		const searchPill = createElement(
			ownerDocument,
			"div",
			"obmind-pill obmind-pill-search",
		);
		const search = createToolbarSearch(
			searchPill,
			this.translator,
			this.renderIcon,
		);

		const historyPill = createElement(
			ownerDocument,
			"div",
			"obmind-pill obmind-pill-history",
		);
		const undoButton = createToolbarButton(
			historyPill,
			"undo-2",
			this.t("frontend.toolbar.undo"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			undoButton,
			"frontend.toolbar.undo",
			this.translator,
		);
		const redoButton = createToolbarButton(
			historyPill,
			"redo-2",
			this.t("frontend.toolbar.redo"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			redoButton,
			"frontend.toolbar.redo",
			this.translator,
		);

		const viewPill = createElement(
			ownerDocument,
			"div",
			"obmind-pill obmind-pill-view",
		);
		const fitButton = createToolbarButton(
			viewPill,
			"maximize",
			this.t("frontend.toolbar.fit"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			fitButton,
			"frontend.toolbar.fit",
			this.translator,
		);
		const expandButton = createToolbarButton(
			viewPill,
			"chevrons-up-down",
			this.t("frontend.toolbar.expand"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			expandButton,
			"frontend.toolbar.expand",
			this.translator,
		);
		const collapseButton = createToolbarButton(
			viewPill,
			"chevrons-down-up",
			this.t("frontend.toolbar.collapse"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			collapseButton,
			"frontend.toolbar.collapse",
			this.translator,
		);
		const copyImageButton = createToolbarButton(
			viewPill,
			"image",
			this.t("frontend.toolbar.copyImage"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			copyImageButton,
			"frontend.toolbar.copyImage",
			this.translator,
		);
		const splitSyncButton = createToolbarButton(
			viewPill,
			"arrow-left-right",
			this.t("frontend.toolbar.splitSync"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			splitSyncButton,
			"frontend.toolbar.splitSync",
			this.translator,
		);
		splitSyncButton.setAttribute("aria-pressed", "false");
		const shortcutsHelpButton = createToolbarButton(
			viewPill,
			"keyboard",
			this.t("frontend.toolbar.shortcuts"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			shortcutsHelpButton,
			"frontend.toolbar.shortcuts",
			this.translator,
		);
		const slideshowButton = createToolbarButton(
			viewPill,
			"play",
			this.t("frontend.slideshow.start"),
			this.renderIcon,
		);
		slideshowButton.classList.add("obmind-slideshow-start-button");
		setLocalizedButtonLabel(
			slideshowButton,
			"frontend.slideshow.start",
			this.translator,
		);

		topbarActions.append(searchPill, historyPill, viewPill);

		// Panel pill (right)
		const panelPill = createElement(
			ownerDocument,
			"div",
			"obmind-pill obmind-pill-panel",
		);
		const sidebarToggle = createToolbarButton(
			panelPill,
			"panel-right",
			this.t("frontend.toolbar.toggleSidebar"),
			this.renderIcon,
		);
		setLocalizedButtonLabel(
			sidebarToggle,
			"frontend.toolbar.toggleSidebar",
			this.translator,
		);
		sidebarToggle.setAttribute("aria-pressed", "false");

		topbar.append(brandPill, topbarActions, panelPill);

		// ── Body row: canvas + sidebar ──────────────────────────────────────
		const bodyRow = createElement(ownerDocument, "div", "obmind-body-row");

		const body = createElement(ownerDocument, "div", "obmind-body");
		const rendererContainer = createElement(
			ownerDocument,
			"div",
			"obmind-canvas",
		);
		const status = createElement(
			ownerDocument,
			"div",
			"obmind-status obmind-status-blocking",
		);
		status.setAttribute("role", "status");
		status.setAttribute("aria-live", "polite");
		const largeMapNotice = createElement(
			ownerDocument,
			"aside",
			"obmind-large-map-notice",
		);
		largeMapNotice.hidden = true;
		largeMapNotice.setAttribute("aria-live", "polite");
		const largeMapMessage = createElement(
			ownerDocument,
			"span",
			"obmind-large-map-notice-message",
		);
		const largeMapShowAllButton = createElement(
			ownerDocument,
			"button",
			"obmind-large-map-notice-action",
		);
		largeMapShowAllButton.type = "button";
		setLocalizedButtonLabel(
			largeMapShowAllButton,
			"frontend.largeMap.showAll.aria",
			this.translator,
		);
		setLocalizedText(
			largeMapShowAllButton,
			"frontend.largeMap.showAll",
			this.translator,
		);
		largeMapNotice.append(largeMapMessage, largeMapShowAllButton);

		const slideshowBreadcrumb = createElement(
			ownerDocument,
			"nav",
			"obmind-slideshow-breadcrumb",
		);
		slideshowBreadcrumb.hidden = true;
		setLocalizedAttribute(
			slideshowBreadcrumb,
			"aria-label",
			"frontend.slideshow.breadcrumb.aria",
			this.translator,
		);

		const presentationDock = createElement(
			ownerDocument,
			"div",
			"obmind-presentation-dock",
		);
		presentationDock.hidden = true;

		const slideshowControls = createElement(
			ownerDocument,
			"div",
			"obmind-slideshow-controls",
		);
		slideshowControls.hidden = true;
		slideshowControls.setAttribute("role", "toolbar");
		setLocalizedAttribute(
			slideshowControls,
			"aria-label",
			"frontend.slideshow.controls.aria",
			this.translator,
		);
		const slideshowFirstButton = createToolbarButton(
			slideshowControls,
			"skip-back",
			this.t("frontend.slideshow.first"),
			this.renderIcon,
		);
		slideshowFirstButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-first-button",
		);
		setLocalizedButtonLabel(
			slideshowFirstButton,
			"frontend.slideshow.first",
			this.translator,
		);
		const slideshowPreviousButton = createToolbarButton(
			slideshowControls,
			"chevron-left",
			this.t("frontend.slideshow.previous"),
			this.renderIcon,
		);
		slideshowPreviousButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-previous-button",
		);
		setLocalizedButtonLabel(
			slideshowPreviousButton,
			"frontend.slideshow.previous",
			this.translator,
		);
		const slideshowProgress = createElement(
			ownerDocument,
			"span",
			"obmind-slideshow-progress",
		);
		slideshowProgress.setAttribute("aria-live", "polite");
		const slideshowStatus = createElement(
			ownerDocument,
			"span",
			"obmind-slideshow-status",
		);
		slideshowStatus.setAttribute("role", "status");
		slideshowStatus.hidden = true;
		const slideshowNextButton = createToolbarButton(
			slideshowControls,
			"chevron-right",
			this.t("frontend.slideshow.next"),
			this.renderIcon,
		);
		slideshowNextButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-next-button",
		);
		setLocalizedButtonLabel(
			slideshowNextButton,
			"frontend.slideshow.next",
			this.translator,
		);
		const slideshowLastButton = createToolbarButton(
			slideshowControls,
			"skip-forward",
			this.t("frontend.slideshow.last"),
			this.renderIcon,
		);
		slideshowLastButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-last-button",
		);
		setLocalizedButtonLabel(
			slideshowLastButton,
			"frontend.slideshow.last",
			this.translator,
		);
		const slideshowRouteStrategyButton = createToolbarButton(
			slideshowControls,
			"git-branch",
			this.t("frontend.slideshow.routeStrategy.branchTour"),
			this.renderIcon,
		);
		slideshowRouteStrategyButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-strategy-button",
		);
		slideshowRouteStrategyButton.hidden = true;
		setLocalizedButtonLabel(
			slideshowRouteStrategyButton,
			"frontend.slideshow.routeStrategy.branchTour",
			this.translator,
		);
		const slideshowRecenterButton = createToolbarButton(
			slideshowControls,
			"locate-fixed",
			this.t("frontend.slideshow.recenter"),
			this.renderIcon,
		);
		slideshowRecenterButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-recenter-button",
		);
		setLocalizedButtonLabel(
			slideshowRecenterButton,
			"frontend.slideshow.recenter",
			this.translator,
		);
		const slideshowRestartButton = createToolbarButton(
			slideshowControls,
			"rotate-ccw",
			this.t("frontend.slideshow.restart"),
			this.renderIcon,
		);
		slideshowRestartButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-restart-button",
		);
		slideshowRestartButton.hidden = true;
		setLocalizedButtonLabel(
			slideshowRestartButton,
			"frontend.slideshow.restart",
			this.translator,
		);
		const slideshowExitButton = createToolbarButton(
			slideshowControls,
			"x",
			this.t("frontend.slideshow.exit"),
			this.renderIcon,
		);
		slideshowExitButton.classList.add(
			"obmind-slideshow-button",
			"obmind-slideshow-exit-button",
		);
		setLocalizedButtonLabel(
			slideshowExitButton,
			"frontend.slideshow.exit",
			this.translator,
		);
		slideshowControls.append(
			slideshowFirstButton,
			slideshowPreviousButton,
			slideshowProgress,
			slideshowNextButton,
			slideshowLastButton,
			slideshowRouteStrategyButton,
			slideshowRecenterButton,
			slideshowStatus,
			slideshowRestartButton,
			slideshowExitButton,
		);

		// ── Presenter controls and overlays ─────────────────────────────────
		// This richer surface is deliberately driven entirely by the immutable
		// `presenter` frame. It remains absent for a host that only supports the
		// compact Quick Presentation route.
		const presenterControls = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-controls",
		);
		presenterControls.hidden = true;
		presenterControls.setAttribute("role", "toolbar");
		setLocalizedAttribute(
			presenterControls,
			"aria-label",
			"frontend.presenter.controls.aria",
			this.translator,
		);
		const presenterPauseButton = createPresenterControlButton(
			presenterControls,
			"pause",
			"pause",
			"frontend.presenter.pause",
			this.renderIcon,
			this.translator,
		);
		const presenterAutoPlayButton = createPresenterControlButton(
			presenterControls,
			"toggle-auto-play",
			"timer",
			"frontend.presenter.autoPlay",
			this.renderIcon,
			this.translator,
		);
		const presenterFullscreenButton = createPresenterControlButton(
			presenterControls,
			"toggle-fullscreen",
			"maximize",
			"frontend.presenter.fullscreen.enter",
			this.renderIcon,
			this.translator,
		);
		const presenterBlackoutButton = createPresenterControlButton(
			presenterControls,
			"toggle-blackout",
			"eye-off",
			"frontend.presenter.blackout",
			this.renderIcon,
			this.translator,
		);
		const presenterSpotlightButton = createPresenterControlButton(
			presenterControls,
			"toggle-spotlight",
			"crosshair",
			"frontend.presenter.spotlight",
			this.renderIcon,
			this.translator,
		);
		const presenterSpotlightSizeControl = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-spotlight-size",
		);
		presenterSpotlightSizeControl.hidden = true;
		const presenterSpotlightSlider = createElement(
			ownerDocument,
			"input",
			"obmind-presenter-spotlight-slider",
		);
		presenterSpotlightSlider.type = "range";
		presenterSpotlightSlider.min = String(
			MIN_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
		);
		presenterSpotlightSlider.max = String(
			MAX_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
		);
		presenterSpotlightSlider.step = "2";
		presenterSpotlightSlider.value = String(
			DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
		);
		setLocalizedAttribute(
			presenterSpotlightSlider,
			"aria-label",
			"frontend.presenter.spotlightRadius",
			this.translator,
		);
		setLocalizedAttribute(
			presenterSpotlightSlider,
			"title",
			"frontend.presenter.spotlightRadius",
			this.translator,
		);
		const presenterSpotlightValue = createElement(
			ownerDocument,
			"span",
			"obmind-presenter-spotlight-value",
		);
		presenterSpotlightValue.textContent = `${String(DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS)}px`;
		presenterSpotlightSizeControl.append(
			presenterSpotlightSlider,
			presenterSpotlightValue,
		);
		presenterControls.append(presenterSpotlightSizeControl);
		const presenterLaserPointerButton = createPresenterControlButton(
			presenterControls,
			"toggle-laser-pointer",
			"pointer",
			"frontend.presenter.laserPointer",
			this.renderIcon,
			this.translator,
		);
		const presenterSpeakerButton = createPresenterControlButton(
			presenterControls,
			"toggle-speaker-panel",
			"panel-right",
			"frontend.presenter.speaker",
			this.renderIcon,
			this.translator,
		);
		const presenterOutlineButton = createPresenterControlButton(
			presenterControls,
			"toggle-outline",
			"list",
			"frontend.presenter.outline",
			this.renderIcon,
			this.translator,
		);
		const presenterHelpButton = createPresenterControlButton(
			presenterControls,
			"toggle-help",
			"help-circle",
			"frontend.presenter.help",
			this.renderIcon,
			this.translator,
		);

		const presenterOverlay = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-overlay",
		);
		presenterOverlay.hidden = true;
		const presenterStageOverlay = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-stage-overlay",
		);
		const presenterBlackout = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-blackout",
		);
		presenterBlackout.hidden = true;
		presenterBlackout.setAttribute("aria-hidden", "true");
		const presenterSpotlight = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-spotlight",
		);
		presenterSpotlight.hidden = true;
		presenterSpotlight.setAttribute("aria-hidden", "true");
		const presenterLaserPointer = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-laser-pointer",
		);
		presenterLaserPointer.hidden = true;
		presenterLaserPointer.setAttribute("aria-hidden", "true");

		const presenterSpeakerPanel = createElement(
			ownerDocument,
			"aside",
			"obmind-presenter-panel obmind-presenter-speaker-panel",
		);
		presenterSpeakerPanel.hidden = true;
		presenterSpeakerPanel.setAttribute("role", "complementary");
		setLocalizedAttribute(
			presenterSpeakerPanel,
			"aria-label",
			"frontend.presenter.speaker.aria",
			this.translator,
		);
		const presenterSpeakerHeading = createElement(
			ownerDocument,
			"h2",
			"obmind-presenter-panel-heading",
		);
		setLocalizedText(
			presenterSpeakerHeading,
			"frontend.presenter.speaker",
			this.translator,
		);
		const presenterTimerGrid = createElement(
			ownerDocument,
			"dl",
			"obmind-presenter-timer-grid",
		);
		const presenterElapsed = createPresenterMetric(
			presenterTimerGrid,
			"frontend.presenter.elapsed",
			this.translator,
		);
		const presenterPageElapsed = createPresenterMetric(
			presenterTimerGrid,
			"frontend.presenter.pageElapsed",
			this.translator,
		);
		const presenterAutoPlayRemaining = createPresenterMetric(
			presenterTimerGrid,
			"frontend.presenter.autoPlayRemaining",
			this.translator,
		);
		const presenterCurrentSection = createElement(
			ownerDocument,
			"section",
			"obmind-presenter-page-section",
		);
		const presenterCurrentCaption = createElement(
			ownerDocument,
			"h3",
			"obmind-presenter-page-caption",
		);
		setLocalizedText(
			presenterCurrentCaption,
			"frontend.presenter.current",
			this.translator,
		);
		const presenterCurrentTitle = createElement(
			ownerDocument,
			"p",
			"obmind-presenter-page-title",
		);
		const presenterCurrentNotes = createElement(
			ownerDocument,
			"p",
			"obmind-presenter-page-notes",
		);
		presenterCurrentSection.append(
			presenterCurrentCaption,
			presenterCurrentTitle,
			presenterCurrentNotes,
		);
		const presenterNextSection = createElement(
			ownerDocument,
			"section",
			"obmind-presenter-page-section",
		);
		const presenterNextCaption = createElement(
			ownerDocument,
			"h3",
			"obmind-presenter-page-caption",
		);
		setLocalizedText(
			presenterNextCaption,
			"frontend.presenter.next",
			this.translator,
		);
		const presenterNextTitle = createElement(
			ownerDocument,
			"p",
			"obmind-presenter-page-title",
		);
		const presenterNextNotes = createElement(
			ownerDocument,
			"p",
			"obmind-presenter-page-notes",
		);
		presenterNextSection.append(
			presenterNextCaption,
			presenterNextTitle,
			presenterNextNotes,
		);
		presenterSpeakerPanel.append(
			presenterSpeakerHeading,
			presenterTimerGrid,
			presenterCurrentSection,
			presenterNextSection,
		);

		const presenterOutlinePanel = createElement(
			ownerDocument,
			"aside",
			"obmind-presenter-panel obmind-presenter-outline-panel",
		);
		presenterOutlinePanel.hidden = true;
		presenterOutlinePanel.setAttribute("role", "navigation");
		setLocalizedAttribute(
			presenterOutlinePanel,
			"aria-label",
			"frontend.presenter.outline.aria",
			this.translator,
		);
		const presenterOutlineHeading = createElement(
			ownerDocument,
			"h2",
			"obmind-presenter-panel-heading",
		);
		setLocalizedText(
			presenterOutlineHeading,
			"frontend.presenter.outline",
			this.translator,
		);
		const presenterOutlineList = createElement(
			ownerDocument,
			"div",
			"obmind-presenter-outline-list",
		);
		presenterOutlineList.setAttribute("role", "list");
		presenterOutlinePanel.append(presenterOutlineHeading, presenterOutlineList);

		const presenterHelpPanel = createElement(
			ownerDocument,
			"aside",
			"obmind-presenter-panel obmind-presenter-help-panel",
		);
		presenterHelpPanel.hidden = true;
		// This panel is a non-modal, optional reference surface. Keeping it out
		// of the dialog role prevents hidden presentation help from being
		// mistaken for an active export/modal session by host integrations and
		// assistive technology.
		presenterHelpPanel.setAttribute("role", "region");
		setLocalizedAttribute(
			presenterHelpPanel,
			"aria-label",
			"frontend.presenter.help.aria",
			this.translator,
		);
		const presenterHelpHeading = createElement(
			ownerDocument,
			"h2",
			"obmind-presenter-panel-heading",
		);
		setLocalizedText(
			presenterHelpHeading,
			"frontend.presenter.help",
			this.translator,
		);
		const presenterHelpList = createElement(
			ownerDocument,
			"dl",
			"obmind-presenter-help-list",
		);
		for (const [shortcutKey, descriptionKey] of [
			["← ↑ PgUp / → ↓ PgDn Space", "frontend.presenter.help.navigate"],
			["C / 0", "frontend.presenter.help.recenter"],
			["P", "frontend.presenter.help.pause"],
			["A", "frontend.presenter.help.autoPlay"],
			["F", "frontend.presenter.help.fullscreen"],
			["B", "frontend.presenter.help.blackout"],
			["R", "frontend.presenter.help.spotlight"],
			["Alt + Wheel / [ ]", "frontend.presenter.help.spotlightSize"],
			["L", "frontend.presenter.help.laser"],
			["O", "frontend.presenter.help.outline"],
			["S", "frontend.presenter.help.speaker"],
			["H", "frontend.presenter.help.help"],
			["Esc", "frontend.presenter.help.exit"],
		] as const) {
			const shortcut = createElement(
				ownerDocument,
				"dt",
				"obmind-presenter-help-key",
			);
			shortcut.textContent = shortcutKey;
			const description = createElement(
				ownerDocument,
				"dd",
				"obmind-presenter-help-description",
			);
			setLocalizedText(description, descriptionKey, this.translator);
			presenterHelpList.append(shortcut, description);
		}
		presenterHelpPanel.append(presenterHelpHeading, presenterHelpList);
		presenterStageOverlay.append(
			presenterBlackout,
			presenterSpotlight,
			presenterLaserPointer,
		);
		presenterOverlay.append(
			presenterStageOverlay,
			presenterSpeakerPanel,
			presenterOutlinePanel,
			presenterHelpPanel,
		);
		presentationDock.append(slideshowControls, presenterControls);

		body.append(
			rendererContainer,
			status,
			largeMapNotice,
			slideshowBreadcrumb,
			presentationDock,
			presenterOverlay,
		);

		// ── Sidebar ─────────────────────────────────────────────────────────
		const sidebar = createElement(ownerDocument, "div", "obmind-sidebar");
		const sidebarInstanceId = String(++basicFrontendControlSequence);
		sidebar.id = `obmind-sidebar-${sidebarInstanceId}`;
		sidebar.setAttribute("role", "complementary");
		sidebar.inert = true;
		sidebar.setAttribute("aria-hidden", "true");
		sidebarToggle.setAttribute("aria-controls", sidebar.id);
		sidebarToggle.setAttribute("aria-expanded", "false");
		const sidebarInner = createElement(
			ownerDocument,
			"div",
			"obmind-sidebar-inner",
		);
		const sidebarHeader = createElement(
			ownerDocument,
			"header",
			"obmind-sidebar-header",
		);
		const sidebarHeading = createElement(
			ownerDocument,
			"div",
			"obmind-sidebar-heading",
		);
		const sidebarTitle = createElement(
			ownerDocument,
			"h2",
			"obmind-sidebar-title",
		);
		sidebarTitle.id = `obmind-sidebar-title-${sidebarInstanceId}`;
		setLocalizedText(
			sidebarTitle,
			"frontend.sidebar.title",
			this.translator,
		);
		const sidebarDescription = createElement(
			ownerDocument,
			"p",
			"obmind-sidebar-description",
		);
		setLocalizedText(
			sidebarDescription,
			"frontend.sidebar.description",
			this.translator,
		);
		sidebarHeading.append(sidebarTitle, sidebarDescription);
		sidebar.setAttribute("aria-labelledby", sidebarTitle.id);
		const sidebarHeaderActions = createElement(
			ownerDocument,
			"div",
			"obmind-sidebar-header-actions",
		);
		const presentationUndoButton = createToolbarButton(
			sidebarHeaderActions,
			"undo-2",
			this.t("frontend.presentationHistory.undo"),
			this.renderIcon,
		);
		presentationUndoButton.classList.add(
			"obmind-sidebar-history-button",
		);
		setLocalizedButtonLabel(
			presentationUndoButton,
			"frontend.presentationHistory.undo",
			this.translator,
		);
		const presentationRedoButton = createToolbarButton(
			sidebarHeaderActions,
			"redo-2",
			this.t("frontend.presentationHistory.redo"),
			this.renderIcon,
		);
		presentationRedoButton.classList.add(
			"obmind-sidebar-history-button",
		);
		setLocalizedButtonLabel(
			presentationRedoButton,
			"frontend.presentationHistory.redo",
			this.translator,
		);
		const sidebarCloseButton = createToolbarButton(
			sidebarHeaderActions,
			"x",
			this.t("frontend.sidebar.close"),
			this.renderIcon,
		);
		sidebarCloseButton.classList.add("obmind-sidebar-close-button");
		setLocalizedButtonLabel(
			sidebarCloseButton,
			"frontend.sidebar.close",
			this.translator,
		);
		sidebarHeader.append(sidebarHeading, sidebarHeaderActions);

		const sidebarTabList = createElement(
			ownerDocument,
			"div",
			"obmind-sidebar-tabs",
		);
		sidebarTabList.setAttribute("role", "tablist");
		setLocalizedAttribute(
			sidebarTabList,
			"aria-label",
			"frontend.sidebar.tabs.aria",
			this.translator,
		);
		const sidebarPanels: Record<SidebarTabId, HTMLElement> = {
			appearance: createSidebarTabPanel(
				ownerDocument,
				sidebarInstanceId,
				"appearance",
			),
			topic: createSidebarTabPanel(
				ownerDocument,
				sidebarInstanceId,
				"topic",
			),
			layout: createSidebarTabPanel(
				ownerDocument,
				sidebarInstanceId,
				"layout",
			),
			deck: createSidebarTabPanel(
				ownerDocument,
				sidebarInstanceId,
				"deck",
			),
		};
		const sidebarTabs: Record<SidebarTabId, HTMLButtonElement> = {
			appearance: createSidebarTab(
				sidebarTabList,
				sidebarPanels.appearance,
				"appearance",
				"palette",
				"frontend.sidebar.tab.appearance",
				this.renderIcon,
				this.translator,
			),
			topic: createSidebarTab(
				sidebarTabList,
				sidebarPanels.topic,
				"topic",
				"square-pen",
				"frontend.sidebar.tab.topic",
				this.renderIcon,
				this.translator,
			),
			layout: createSidebarTab(
				sidebarTabList,
				sidebarPanels.layout,
				"layout",
				"network",
				"frontend.sidebar.tab.layout",
				this.renderIcon,
				this.translator,
			),
			deck: createSidebarTab(
				sidebarTabList,
				sidebarPanels.deck,
				"deck",
				"presentation",
				"frontend.sidebar.tab.deck",
				this.renderIcon,
				this.translator,
			),
		};
		const sidebarScroll = createElement(
			ownerDocument,
			"div",
			"obmind-sidebar-scroll",
		);

		const appearanceSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.appearance",
			this.translator,
		);
		const languageSelect = createLocalizedSidebarSelect(
			appearanceSection,
			"frontend.language",
			"frontend.language.aria",
			this.translator,
		);
		languageSelect.dataset.obmindLanguageSelect = "true";
		const appearanceSelect = createLocalizedSidebarSelect(
			appearanceSection,
			"frontend.sidebar.appearanceMode",
			"frontend.sidebar.appearanceMode.aria",
			this.translator,
		);
		const styleSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.style",
			this.translator,
		);
		const styleGrid = createLocalizedPresetGrid(
			styleSection,
			"frontend.sidebar.style.aria",
			"obmind-style-card-grid",
			this.translator,
		);
		const styleEditor = createElement(
			ownerDocument,
			"div",
			"obmind-library-editor obmind-style-editor",
		);
		styleSection.append(styleEditor);
		const paletteSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.palette",
			this.translator,
		);
		const paletteGrid = createLocalizedPresetGrid(
			paletteSection,
			"frontend.sidebar.palette.aria",
			"obmind-palette-card-grid",
			this.translator,
		);
		const paletteEditor = createElement(
			ownerDocument,
			"div",
			"obmind-library-editor obmind-palette-editor",
		);
		paletteSection.append(paletteEditor);
		const formattingSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.formatting",
			this.translator,
		);
		const fontFamilySelect = createLocalizedSidebarSelect(
			formattingSection,
			"frontend.sidebar.font",
			"frontend.sidebar.font.aria",
			this.translator,
		);
		const connectorWidthSelect = createLocalizedSidebarSelect(
			formattingSection,
			"frontend.sidebar.connectorWidth",
			"frontend.sidebar.connectorWidth.aria",
			this.translator,
		);
		const connectorProfileSelect = createLocalizedSidebarSelect(
			formattingSection,
			"frontend.sidebar.connectorProfile",
			"frontend.sidebar.connectorProfile.aria",
			this.translator,
		);
		const selectedFormattingSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.selectedTopics",
			this.translator,
		);
		const selectedFormattingControls =
			createSelectedFormattingControls(
				selectedFormattingSection,
				this.translator,
			);
		const nodeAssetsSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.nodeInformation",
			this.translator,
		);
		const nodeAssetGrid = createElement(
			ownerDocument,
			"div",
			"obmind-node-asset-grid",
		);
		nodeAssetGrid.setAttribute("role", "group");
		setLocalizedAttribute(
			nodeAssetGrid,
			"aria-label",
			"frontend.nodeAssets.aria",
			this.translator,
		);
		const nodeAssetLabelRow = createElement(
			ownerDocument,
			"label",
			"obmind-sidebar-row obmind-node-asset-label-row",
		);
		const nodeAssetLabelCaption = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		setLocalizedText(
			nodeAssetLabelCaption,
			"frontend.nodeAssets.label",
			this.translator,
		);
		const nodeAssetLabelInput = createElement(
			ownerDocument,
			"input",
			"obmind-inspector-input obmind-node-asset-label-input",
		);
		nodeAssetLabelInput.type = "text";
		nodeAssetLabelInput.maxLength = 100_000;
		nodeAssetLabelInput.dataset.obmindNodeAssetLabel = "true";
		nodeAssetLabelInput.autocomplete = "off";
		setLocalizedAttribute(
			nodeAssetLabelInput,
			"aria-label",
			"frontend.nodeAssets.label.aria",
			this.translator,
		);
		setLocalizedAttribute(
			nodeAssetLabelInput,
			"placeholder",
			"frontend.nodeAssets.label.placeholder",
			this.translator,
		);
		nodeAssetLabelRow.append(nodeAssetLabelCaption, nodeAssetLabelInput);
		const clearNodeAssetsButton = createElement(
			ownerDocument,
			"button",
			"obmind-sidebar-action-button obmind-node-assets-clear",
		);
		clearNodeAssetsButton.type = "button";
		clearNodeAssetsButton.dataset.obmindNodeAssetsClear = "true";
		setLocalizedButtonLabel(
			clearNodeAssetsButton,
			"frontend.nodeAssets.clear",
			this.translator,
		);
		setLocalizedText(
			clearNodeAssetsButton,
			"frontend.nodeAssets.clear",
			this.translator,
		);
		nodeAssetsSection.append(
			nodeAssetGrid,
			nodeAssetLabelRow,
			clearNodeAssetsButton,
		);
		const decorationsSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.decorations",
			this.translator,
		);
		setLocalizedAttribute(
			decorationsSection,
			"aria-label",
			"frontend.decorations.aria",
			this.translator,
		);
		const decorationKindSelect = createLocalizedSidebarSelect(
			decorationsSection,
			"frontend.decorations.type",
			"frontend.decorations.type.aria",
			this.translator,
		);
		decorationKindSelect.dataset.obmindDecorationKind = "true";
		const decorationAssetRow = createElement(
			ownerDocument,
			"label",
			"obmind-sidebar-row obmind-decoration-asset-row",
		);
		const decorationAssetCaption = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		setLocalizedText(
			decorationAssetCaption,
			"frontend.decorations.asset",
			this.translator,
		);
		const decorationAssetSelect = createElement(
			ownerDocument,
			"select",
			"obmind-toolbar-select obmind-sidebar-select",
		);
		decorationAssetSelect.dataset.obmindDecorationAsset = "true";
		setLocalizedAttribute(
			decorationAssetSelect,
			"aria-label",
			"frontend.decorations.asset.aria",
			this.translator,
		);
		setLocalizedAttribute(
			decorationAssetSelect,
			"title",
			"frontend.decorations.asset.aria",
			this.translator,
		);
		decorationAssetRow.append(decorationAssetCaption, decorationAssetSelect);
		const decorationTextRow = createElement(
			ownerDocument,
			"label",
			"obmind-sidebar-row obmind-decoration-text-row",
		);
		const decorationTextCaption = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		setLocalizedText(
			decorationTextCaption,
			"frontend.decorations.text",
			this.translator,
		);
		const decorationTextInput = createElement(
			ownerDocument,
			"input",
			"obmind-inspector-input obmind-decoration-text-input",
		);
		decorationTextInput.type = "text";
		decorationTextInput.maxLength = 100_000;
		decorationTextInput.dataset.obmindDecorationText = "true";
		decorationTextInput.autocomplete = "off";
		setLocalizedAttribute(
			decorationTextInput,
			"aria-label",
			"frontend.decorations.text.aria",
			this.translator,
		);
		setLocalizedAttribute(
			decorationTextInput,
			"placeholder",
			"frontend.decorations.text.placeholder",
			this.translator,
		);
		decorationTextRow.append(decorationTextCaption, decorationTextInput);
		const decorationCreateButton = createElement(
			ownerDocument,
			"button",
			"obmind-sidebar-action-button obmind-decoration-create",
		);
		decorationCreateButton.type = "button";
		decorationCreateButton.dataset.obmindDecorationCreate = "true";
		setLocalizedButtonLabel(
			decorationCreateButton,
			"frontend.decorations.create",
			this.translator,
		);
		const decorationCreateButtonText = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-action-button-label",
		);
		setLocalizedText(
			decorationCreateButtonText,
			"frontend.decorations.create",
			this.translator,
		);
		decorationCreateButton.append(decorationCreateButtonText);
		const decorationList = createElement(
			ownerDocument,
			"div",
			"obmind-decoration-list",
		);
		decorationList.setAttribute("role", "listbox");
		setLocalizedAttribute(
			decorationList,
			"aria-label",
			"frontend.decorations.list.aria",
			this.translator,
		);
		const decorationEditor = createElement(
			ownerDocument,
			"div",
			"obmind-decoration-editor",
		);
		setLocalizedAttribute(
			decorationEditor,
			"aria-label",
			"frontend.decorations.editor.aria",
			this.translator,
		);
		decorationsSection.append(
			decorationAssetRow,
			decorationTextRow,
			decorationCreateButton,
			decorationList,
			decorationEditor,
		);
		const navigationSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.navigation",
			this.translator,
		);
		const navigationActions = createElement(
			ownerDocument,
			"div",
			"obmind-navigation-actions",
		);
		const focusSelectedButton = createElement(
			ownerDocument,
			"button",
			"obmind-sidebar-action-button",
		);
		focusSelectedButton.type = "button";
		focusSelectedButton.dataset.obmindNavigationAction = "focus-selected";
		setLocalizedButtonLabel(
			focusSelectedButton,
			"frontend.navigation.focusSelected",
			this.translator,
		);
		setLocalizedText(
			focusSelectedButton,
			"frontend.navigation.focusSelected",
			this.translator,
		);
		const clearFocusButton = createElement(
			ownerDocument,
			"button",
			"obmind-sidebar-action-button",
		);
		clearFocusButton.type = "button";
		clearFocusButton.dataset.obmindNavigationAction = "clear-focus";
		setLocalizedButtonLabel(
			clearFocusButton,
			"frontend.navigation.clearFocus",
			this.translator,
		);
		setLocalizedText(
			clearFocusButton,
			"frontend.navigation.clearFocus",
			this.translator,
		);
		navigationActions.append(focusSelectedButton, clearFocusButton);
		const foldLevelGroup = createElement(
			ownerDocument,
			"div",
			"obmind-fold-level-group",
		);
		foldLevelGroup.setAttribute("role", "group");
		setLocalizedAttribute(
			foldLevelGroup,
			"aria-label",
			"frontend.navigation.foldLevel.aria",
			this.translator,
		);
		const foldSpecs: ReadonlyArray<{
			readonly level: string;
			readonly key: ObMindTranslationKey;
		}> = [
			{ level: "1", key: "frontend.navigation.foldLevel.1" },
			{ level: "2", key: "frontend.navigation.foldLevel.2" },
			{ level: "3", key: "frontend.navigation.foldLevel.3" },
			{ level: "all", key: "frontend.navigation.foldLevel.all" },
		];
		const foldLevelButtons = foldSpecs.map((spec) => {
			const button = createElement(
				ownerDocument,
				"button",
				"obmind-sidebar-action-button obmind-fold-level-button",
			);
			button.type = "button";
			button.dataset.obmindFoldLevel = spec.level;
			setLocalizedButtonLabel(button, spec.key, this.translator);
			setLocalizedText(button, spec.key, this.translator);
			foldLevelGroup.append(button);
			return button;
		});
		const focusBreadcrumbs = createElement(
			ownerDocument,
			"div",
			"obmind-focus-breadcrumbs",
		);
		focusBreadcrumbs.setAttribute("role", "navigation");
		setLocalizedAttribute(
			focusBreadcrumbs,
			"aria-label",
			"frontend.navigation.breadcrumbs.aria",
			this.translator,
		);
		const visibleDepthSelect = createLocalizedSidebarSelect(
			navigationSection,
			"frontend.navigation.visibleDepth",
			"frontend.navigation.visibleDepth.aria",
			this.translator,
		);
		visibleDepthSelect.dataset.obmindNavigationDepth = "true";
		const minimapRow = createElement(
			ownerDocument,
			"label",
			"obmind-sidebar-row obmind-navigation-toggle",
		);
		const minimapLabel = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		setLocalizedText(
			minimapLabel,
			"frontend.navigation.minimap",
			this.translator,
		);
		const minimapToggle = createElement(
			ownerDocument,
			"input",
			"obmind-navigation-checkbox",
		);
		minimapToggle.type = "checkbox";
		setLocalizedAttribute(
			minimapToggle,
			"aria-label",
			"frontend.navigation.minimap.aria",
			this.translator,
		);
		minimapRow.append(minimapLabel, minimapToggle);
		navigationSection.append(
			navigationActions,
			foldLevelGroup,
			focusBreadcrumbs,
			minimapRow,
		);

		// ── Saved authored presentation deck ────────────────────────────────
		// The host supplies an immutable deck frame. This DOM owns only controls
		// and local drag affordances; it never writes annotations or Markdown.
		const deckUnavailable = createElement(
			ownerDocument,
			"p",
			"obmind-deck-unavailable",
		);
		setLocalizedText(
			deckUnavailable,
			"frontend.deck.unavailable",
			this.translator,
		);
		deckUnavailable.hidden = true;

		const deckSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.deck.title",
			this.translator,
		);
		const deckSelector = createLocalizedSidebarSelect(
			deckSection,
			"frontend.deck.selector",
			"frontend.deck.selector.aria",
			this.translator,
		);
		deckSelector.dataset.obmindDeckSelector = "true";
		const deckTitleRow = createElement(
			ownerDocument,
			"label",
			"obmind-sidebar-row obmind-deck-title-row",
		);
		const deckTitleCaption = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		setLocalizedText(
			deckTitleCaption,
			"frontend.deck.rename",
			this.translator,
		);
		const deckTitleInput = createElement(
			ownerDocument,
			"input",
			"obmind-inspector-input obmind-deck-title-input",
		);
		deckTitleInput.type = "text";
		deckTitleInput.maxLength = 512;
		deckTitleInput.autocomplete = "off";
		deckTitleInput.dataset.obmindDeckTitle = "true";
		setLocalizedAttribute(
			deckTitleInput,
			"aria-label",
			"frontend.deck.rename.aria",
			this.translator,
		);
		deckTitleRow.append(deckTitleCaption, deckTitleInput);
		const deckActions = createElement(
			ownerDocument,
			"div",
			"obmind-deck-actions",
		);
		const deckCreateButton = createDeckActionButton(
			deckActions,
			"create",
			"frontend.deck.create",
			this.translator,
		);
		const deckDeleteButton = createDeckActionButton(
			deckActions,
			"delete",
			"frontend.deck.delete",
			this.translator,
		);
		setLocalizedButtonLabel(
			deckDeleteButton,
			"frontend.deck.delete.aria",
			this.translator,
		);
		const deckExportButton = createDeckActionButton(
			deckActions,
			"export",
			"frontend.deck.export",
			this.translator,
		);
		setLocalizedButtonLabel(
			deckExportButton,
			"frontend.deck.export.aria",
			this.translator,
		);
		const deckUndoButton = createDeckIconActionButton(
			deckActions,
			"undo",
			"undo-2",
			"frontend.deck.history.undo",
			this.renderIcon,
			this.translator,
		);
		const deckRedoButton = createDeckIconActionButton(
			deckActions,
			"redo",
			"redo-2",
			"frontend.deck.history.redo",
			this.renderIcon,
			this.translator,
		);
		deckSection.append(deckTitleRow, deckActions);

		const deckGenerationSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.deck.generate",
			this.translator,
		);
		const deckGenerationActions = createElement(
			ownerDocument,
			"div",
			"obmind-deck-actions",
		);
		const deckAutoTopicsButton = createDeckActionButton(
			deckGenerationActions,
			"generate-topics",
			"frontend.deck.autoTopics",
			this.translator,
		);
		const deckAutoBranchesButton = createDeckActionButton(
			deckGenerationActions,
			"generate-branches",
			"frontend.deck.autoBranches",
			this.translator,
		);
		deckGenerationSection.append(deckGenerationActions);

		const deckAddSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.deck.add",
			this.translator,
		);
		const deckAddActions = createElement(
			ownerDocument,
			"div",
			"obmind-deck-add-actions",
		);
		const deckAddOverviewButton = createDeckActionButton(
			deckAddActions,
			"add-overview",
			"frontend.deck.addOverview",
			this.translator,
		);
		const deckAddTopicButton = createDeckActionButton(
			deckAddActions,
			"add-topic",
			"frontend.deck.addTopic",
			this.translator,
		);
		const deckAddBranchButton = createDeckActionButton(
			deckAddActions,
			"add-branch",
			"frontend.deck.addBranch",
			this.translator,
		);
		const deckAddSelectionButton = createDeckActionButton(
			deckAddActions,
			"add-selection",
			"frontend.deck.addSelection",
			this.translator,
		);
		deckAddSection.append(deckAddActions);

		const deckSlidesSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.deck.slides",
			this.translator,
		);
		const deckSlideList = createElement(
			ownerDocument,
			"div",
			"obmind-deck-slide-list",
		);
		deckSlideList.setAttribute("role", "list");
		setLocalizedAttribute(
			deckSlideList,
			"aria-label",
			"frontend.deck.slides.aria",
			this.translator,
		);
		deckSlidesSection.append(deckSlideList);

		const deckEditorSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.deck.editor",
			this.translator,
		);
		const deckEditor = createElement(
			ownerDocument,
			"div",
			"obmind-deck-editor",
		);
		deckEditor.setAttribute("aria-live", "polite");
		deckEditorSection.append(deckEditor);

		const deckSettingsSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.deck.settings",
			this.translator,
		);
		const deckSettings = createElement(
			ownerDocument,
			"div",
			"obmind-deck-settings",
		);
		const deckAspectRatioSelect = createLocalizedSidebarSelect(
			deckSettings,
			"frontend.deck.aspectRatio",
			"frontend.deck.aspectRatio.aria",
			this.translator,
		);
		deckAspectRatioSelect.dataset.obmindDeckSetting = "aspect-ratio";
		const deckChromeThemeSelect = createLocalizedSidebarSelect(
			deckSettings,
			"frontend.deck.chromeTheme",
			"frontend.deck.chromeTheme.aria",
			this.translator,
		);
		deckChromeThemeSelect.dataset.obmindDeckSetting = "chrome-theme";
		const deckTransitionSelect = createLocalizedSidebarSelect(
			deckSettings,
			"frontend.deck.transition",
			"frontend.deck.transition.aria",
			this.translator,
		);
		deckTransitionSelect.dataset.obmindDeckSetting = "transition";
		deckSettingsSection.append(deckSettings);

		const layoutSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.layout",
			this.translator,
		);
		const layoutSelect = createLocalizedSidebarSelect(
			layoutSection,
			"frontend.sidebar.structure",
			"frontend.sidebar.structure.aria",
			this.translator,
		);
		const directionSelect = createLocalizedSidebarSelect(
			layoutSection,
			"frontend.sidebar.direction",
			"frontend.sidebar.direction.aria",
			this.translator,
		);
		const layoutOptionsSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.layoutOptions",
			this.translator,
		);
		const layoutOptionsContainer = createElement(
			ownerDocument,
			"div",
			"obmind-layout-options",
		);
		layoutOptionsSection.append(layoutOptionsContainer);

		const spacingSection = createLocalizedSidebarSection(
			ownerDocument,
			"frontend.sidebar.spacing",
			this.translator,
		);
		const spacing = createSidebarSpacingControls(
			spacingSection,
			this.translator,
		);

		sidebarPanels.appearance.append(
			appearanceSection,
			styleSection,
			paletteSection,
			formattingSection,
		);
		sidebarPanels.topic.append(
			selectedFormattingSection,
			nodeAssetsSection,
			decorationsSection,
		);
		sidebarPanels.layout.append(
			navigationSection,
			layoutSection,
			layoutOptionsSection,
			spacingSection,
		);
		sidebarPanels.deck.append(
			deckUnavailable,
			deckSection,
			deckGenerationSection,
			deckAddSection,
			deckSlidesSection,
			deckEditorSection,
			deckSettingsSection,
		);
		applySidebarTabState(
			sidebarTabs,
			sidebarPanels,
			this.activeSidebarTab,
		);
		sidebarScroll.append(
			sidebarPanels.appearance,
			sidebarPanels.topic,
			sidebarPanels.layout,
			sidebarPanels.deck,
		);
		const sidebarFooter = createElement(
			ownerDocument,
			"div",
			"obmind-sidebar-footer",
		);
		const exportButton = createSidebarExportButton(
			sidebarFooter,
			this.renderIcon,
			this.translator,
		);
		sidebarInner.append(
			sidebarHeader,
			sidebarTabList,
			sidebarScroll,
			sidebarFooter,
		);
		sidebar.append(sidebarInner);
		bodyRow.append(body, sidebar);
		root.append(topbar, bodyRow);
		container.append(root);

		this.elements = {
			root,
			topbar,
			fileName,
			fitButton,
			expandButton,
			collapseButton,
			copyImageButton,
			splitSyncButton,
			shortcutsHelpButton,
			slideshowButton,
			undoButton,
			redoButton,
			searchInput: search.input,
			searchResults: search.results,
			searchFilterButton: search.filterButton,
			searchFilterPanel: search.filterPanel,
			directionSelect,
			spacingSection,
			spacingInputs: spacing.inputs,
			spacingLabels: spacing.labels,
			layoutSelect,
			layoutOptionsSection,
			layoutOptionsContainer,
			styleGrid,
			styleEditor,
			paletteGrid,
			paletteEditor,
			fontFamilySelect,
			connectorWidthSelect,
			connectorProfileSelect,
			selectedFormattingSection,
			selectedFormattingControls,
			nodeAssetsSection,
			nodeAssetGrid,
			nodeAssetLabelRow,
			nodeAssetLabelInput,
			clearNodeAssetsButton,
			decorationsSection,
			decorationKindSelect,
			decorationAssetRow,
			decorationAssetSelect,
			decorationTextRow,
			decorationTextInput,
			decorationCreateButton,
			decorationList,
			decorationEditor,
			navigationSection,
			focusSelectedButton,
			clearFocusButton,
			foldLevelButtons,
			focusBreadcrumbs,
			visibleDepthSelect,
			minimapToggle,
			appearanceSelect,
			languageSelect,
			sidebarToggle,
			presentationUndoButton,
			presentationRedoButton,
			sidebarCloseButton,
			sidebarScroll,
			sidebarTabList,
			sidebarTabs,
			sidebarPanels,
			deckUnavailable,
			deckSelector,
			deckTitleInput,
			deckCreateButton,
			deckDeleteButton,
			deckUndoButton,
			deckRedoButton,
			deckAutoTopicsButton,
			deckAutoBranchesButton,
			deckAddOverviewButton,
			deckAddTopicButton,
			deckAddBranchButton,
			deckAddSelectionButton,
			deckExportButton,
			deckSlideList,
			deckEditor,
			deckSettings,
			sidebar,
			exportButton,
			status,
			largeMapNotice,
			largeMapMessage,
			largeMapShowAllButton,
			rendererContainer,
			presentationDock,
			slideshowBreadcrumb,
			slideshowControls,
			slideshowFirstButton,
			slideshowPreviousButton,
			slideshowNextButton,
			slideshowLastButton,
			slideshowRouteStrategyButton,
			slideshowRecenterButton,
			slideshowRestartButton,
			slideshowExitButton,
			slideshowProgress,
			slideshowStatus,
			presenterControls,
			presenterPauseButton,
			presenterAutoPlayButton,
			presenterFullscreenButton,
			presenterBlackoutButton,
			presenterSpotlightButton,
			presenterSpotlightSizeControl,
			presenterSpotlightSlider,
			presenterSpotlightValue,
			presenterLaserPointerButton,
			presenterSpeakerButton,
			presenterOutlineButton,
			presenterHelpButton,
			presenterOverlay,
			presenterStageOverlay,
			presenterSpeakerPanel,
			presenterCurrentTitle,
			presenterCurrentNotes,
			presenterNextTitle,
			presenterNextNotes,
			presenterElapsed,
			presenterPageElapsed,
			presenterAutoPlayRemaining,
			presenterOutlinePanel,
			presenterOutlineList,
			presenterHelpPanel,
			presenterBlackout,
			presenterSpotlight,
			presenterLaserPointer,
		};

		this.renderer = this.rendererFactory.create({
			interaction: (event) => {
				this.handleRendererInteraction(event);
			},
			renderError: () => {
				this.showBlockingStatus(this.t("frontend.status.renderError"));
				this.setDocumentActionsEnabled(false);
			},
		});
		this.renderer.mount(rendererContainer);
		const ResizeObserverConstructor = ownerDocument.defaultView?.ResizeObserver;
		if (ResizeObserverConstructor !== undefined) {
			this.presenterStageResizeObserver = new ResizeObserverConstructor(
				this.handlePresenterStageResize,
			);
			this.presenterStageResizeObserver.observe(body);
		}

		fitButton.addEventListener("click", this.handleFit);
		expandButton.addEventListener("click", this.handleExpand);
		collapseButton.addEventListener("click", this.handleCollapse);
		copyImageButton.addEventListener("click", this.handleCopyImage);
		splitSyncButton.addEventListener("click", this.handleSplitSyncToggle);
		shortcutsHelpButton.addEventListener(
			"click",
			this.handleShortcutsHelpToggle,
		);
		slideshowButton.addEventListener("click", this.handleSlideshowStart);
		slideshowFirstButton.addEventListener("click", this.handleSlideshowFirst);
		slideshowPreviousButton.addEventListener("click", this.handleSlideshowPrevious);
		slideshowNextButton.addEventListener("click", this.handleSlideshowNext);
		slideshowLastButton.addEventListener("click", this.handleSlideshowLast);
		slideshowRouteStrategyButton.addEventListener(
			"click",
			this.handleSlideshowRouteStrategy,
		);
		slideshowRecenterButton.addEventListener(
			"click",
			this.handleSlideshowRecenter,
		);
		slideshowRestartButton.addEventListener(
			"click",
			this.handleSlideshowRestart,
		);
		slideshowExitButton.addEventListener("click", this.handleSlideshowExit);
		presenterControls.addEventListener(
			"click",
			this.handlePresenterControlClick,
		);
		presenterSpotlightSlider.addEventListener(
			"input",
			this.handlePresenterSpotlightSliderInput,
		);
		presenterOutlineList.addEventListener(
			"click",
			this.handlePresenterOutlineClick,
		);
		rendererContainer.addEventListener(
			"pointermove",
			this.handlePresenterPointerMove,
		);
		rendererContainer.addEventListener(
			"pointerleave",
			this.handlePresenterPointerLeave,
		);
		rendererContainer.addEventListener(
			"wheel",
			this.handlePresenterSpotlightWheel,
			{ passive: false, capture: true },
		);
		root.addEventListener("keydown", this.handleSlideshowKeyDown);
		root.addEventListener("keydown", this.handleFrontendKeyDown);
		undoButton.addEventListener("click", this.handleUndo);
		redoButton.addEventListener("click", this.handleRedo);
		largeMapShowAllButton.addEventListener(
			"click",
			this.handleLargeMapShowAll,
		);
		presentationUndoButton.addEventListener(
			"click",
			this.handlePresentationUndo,
		);
		presentationRedoButton.addEventListener(
			"click",
			this.handlePresentationRedo,
		);
		search.input.addEventListener("input", this.handleSearchInput);
		search.input.addEventListener("focus", this.handleSearchFocus);
		search.input.addEventListener("keydown", this.handleSearchKeyDown);
		search.results.addEventListener("click", this.handleSearchResultClick);
		search.results.addEventListener(
			"keydown",
			this.handleSearchResultKeyDown,
		);
		search.filterButton.addEventListener(
			"click",
			this.handleSearchFilterToggle,
		);
		search.filterPanel.addEventListener(
			"change",
			this.handleSearchFilterChange,
		);
		search.filterPanel.addEventListener(
			"click",
			this.handleSearchFilterClick,
		);
		directionSelect.addEventListener("change", this.handleDirection);
		for (const input of Object.values(spacing.inputs)) {
			input.addEventListener("change", this.handleSpacing);
		}
		layoutSelect.addEventListener("change", this.handleLayout);
		layoutOptionsContainer.addEventListener(
			"input",
			this.handleLayoutOptionInput,
		);
		layoutOptionsContainer.addEventListener(
			"change",
			this.handleLayoutOptionChange,
		);
		layoutOptionsContainer.addEventListener(
			"keydown",
			this.handleLayoutOptionKeyDown,
		);
		styleGrid.addEventListener("click", this.handleStylePresetClick);
		styleEditor.addEventListener("click", this.handleStyleEditorClick);
		styleEditor.addEventListener("input", this.handleStyleEditorChange);
		styleEditor.addEventListener("change", this.handleStyleEditorChange);
		paletteGrid.addEventListener(
			"click",
			this.handlePalettePresetClick,
		);
		paletteEditor.addEventListener(
			"click",
			this.handlePaletteEditorClick,
		);
		paletteEditor.addEventListener(
			"input",
			this.handlePaletteEditorChange,
		);
		paletteEditor.addEventListener(
			"change",
			this.handlePaletteEditorChange,
		);
		fontFamilySelect.addEventListener(
			"change",
			this.handleGlobalFont,
		);
		connectorWidthSelect.addEventListener(
			"change",
			this.handleConnectorWidth,
		);
		connectorProfileSelect.addEventListener(
			"change",
			this.handleConnectorProfile,
		);
		selectedFormattingSection.addEventListener(
			"input",
			this.handleSelectedFormattingInput,
		);
		selectedFormattingSection.addEventListener(
			"change",
			this.handleSelectedFormattingChange,
		);
		selectedFormattingSection.addEventListener(
			"click",
			this.handleSelectedFormattingClick,
		);
		selectedFormattingSection.addEventListener(
			"keydown",
			this.handleSelectedFormattingKeyDown,
		);
		nodeAssetsSection.addEventListener(
			"click",
			this.handleNodeAssetClick,
		);
		nodeAssetLabelInput.addEventListener(
			"input",
			this.handleNodeAssetLabelInput,
		);
		decorationsSection.addEventListener(
			"click",
			this.handleDecorationClick,
		);
		decorationsSection.addEventListener(
			"change",
			this.handleDecorationControlChange,
		);
		decorationsSection.addEventListener(
			"input",
			this.handleDecorationControlInput,
		);
		navigationSection.addEventListener(
			"click",
			this.handleNavigationClick,
		);
		visibleDepthSelect.addEventListener(
			"change",
			this.handleVisibleDepthChange,
		);
		minimapToggle.addEventListener(
			"change",
			this.handleMinimapChange,
		);
		deckSelector.addEventListener("change", this.handleDeckSelectorChange);
		deckTitleInput.addEventListener("change", this.handleDeckTitleChange);
		sidebarPanels.deck.addEventListener("click", this.handleDeckClick);
		sidebarPanels.deck.addEventListener("change", this.handleDeckChange);
		deckSlideList.addEventListener("dragstart", this.handleDeckSlideDragStart);
		deckSlideList.addEventListener("dragover", this.handleDeckSlideDragOver);
		deckSlideList.addEventListener("drop", this.handleDeckSlideDrop);
		deckSlideList.addEventListener("dragend", this.handleDeckSlideDragEnd);
		appearanceSelect.addEventListener(
			"change",
			this.handleAppearance,
		);
		languageSelect.addEventListener("change", this.handleLanguage);
		sidebarTabList.addEventListener(
			"click",
			this.handleSidebarTabClick,
		);
		sidebarTabList.addEventListener(
			"keydown",
			this.handleSidebarTabKeyDown,
		);
		sidebarToggle.addEventListener("click", this.handleSidebarToggle);
		sidebarCloseButton.addEventListener(
			"click",
			this.handleSidebarToggle,
		);
		exportButton.addEventListener("click", this.handleExportOpen);

		if (this.currentFrame !== null) {
			this.update(this.currentFrame);
		}
	}

	public update(frame: MindMapFrontendFrame): void {
		if (this.destroyed) {
			return;
		}

		const previousFrame = this.currentFrame;
		const wasInSlideshow =
			previousFrame !== null &&
			(previousFrame.interactionMode === "slideshow" ||
				(previousFrame.slideshow !== undefined &&
					isMindMapSlideshowActive(previousFrame.slideshow)));
		const isInSlideshow =
			frame.interactionMode === "slideshow" ||
			(frame.slideshow !== undefined &&
				isMindMapSlideshowActive(frame.slideshow));
		this.currentFrame = frame;
		if (frame.capabilities !== this.lastCapabilitiesRef) {
			this.lastCapabilitiesRef = frame.capabilities;
			this.capabilitiesVersion += 1;
		}
		this.setLanguage(
			isObMindLanguage(frame.language)
				? frame.language
				: DEFAULT_OBMIND_LANGUAGE,
		);
		const exportSceneChanged =
			this.getExportSceneCacheKey(previousFrame) !==
			this.getExportSceneCacheKey(frame);
		if (exportSceneChanged) {
			this.exportPreviewAbortController?.abort();
			this.clearExportSceneCache();
			this.exportModal?.invalidatePreflight();
		}
		const elements = this.elements;
		if (elements === null) {
			return;
		}

		const skipChromeUpdates = canSkipSidebarAndChromeUpdates(
			previousFrame,
			frame,
		);
		if (!skipChromeUpdates) {
			const languageChanged =
				previousFrame === null ||
				previousFrame.language !== frame.language;
			if (
				languageChanged ||
				previousFrame.appearanceMode !== frame.appearanceMode
			) {
				this.updateAppearanceSelect(frame);
			}
			if (languageChanged) {
				this.updateLanguageSelect(this.translator.language);
			}
			this.updatePresentationSelects(frame);
			this.updateNodeAssetControls(frame);
			this.updateDecorationControls(frame);
			this.updateNavigationControls(frame);
			elements.splitSyncButton.setAttribute(
				"aria-pressed",
				String(frame.splitSyncEnabled === true),
			);
			if (
				languageChanged ||
				previousFrame.largeMapGuard !== frame.largeMapGuard ||
				previousFrame.document !== frame.document ||
				previousFrame.capabilities !== frame.capabilities
			) {
				this.updateLargeMapGuard(frame);
			}
			if (
				languageChanged ||
				previousFrame.presentationHistoryAvailability !==
					frame.presentationHistoryAvailability ||
				previousFrame.interactionMode !== frame.interactionMode ||
				previousFrame.slideshow !== frame.slideshow
			) {
				this.updatePresentationHistoryControls(frame);
			}
			this.updateAuthoredDeckControls(frame);
			this.updateAuthoredDeckExport(frame);
			this.updateSlideshowControls(frame);
			this.updateSearchIndex(frame);
		}
		if (!wasInSlideshow && isInSlideshow && this.viewActive) {
			const doc = elements.root.ownerDocument;
			const activeEl = doc.activeElement;
			if (
				activeEl === null ||
				activeEl === doc.body ||
				activeEl === doc.documentElement ||
				elements.topbar.contains(activeEl) ||
				elements.sidebar.contains(activeEl)
			) {
				elements.root.focus({ preventScroll: true });
			}
		}
		const state = frame.document;

		if (state.status === "idle") {
			elements.fileName.textContent = this.t("frontend.noActiveFile");
			this.showBlockingStatus(
				this.t("frontend.status.openMarkdown"),
			);
			this.setDocumentActionsEnabled(false);
			this.updateSlideshowControls(frame);
			return;
		}

		elements.fileName.textContent =
			state.source?.name ?? this.t("frontend.status.sourceUnavailable");

		if (state.status === "unsupported") {
			this.showBlockingStatus(
				this.t("frontend.status.unsupported", {
					fileName: state.source.name,
				}),
			);
			this.setDocumentActionsEnabled(false);
			this.updateSlideshowControls(frame);
			return;
		}

		if (state.status === "loading") {
			this.showBlockingStatus(this.t("frontend.status.loading"));
			this.setDocumentActionsEnabled(false);
			this.updateSlideshowControls(frame);
			return;
		}

		if (state.status === "error") {
			this.showBlockingStatus(this.t("frontend.status.parseError"));
			this.setDocumentActionsEnabled(false);
			this.updateSlideshowControls(frame);
			return;
		}

		elements.rendererContainer.hidden = false;
		if (!skipChromeUpdates) {
			this.setDocumentActionsEnabled(true);
			elements.undoButton.disabled =
				!frame.topicCommandAvailability.hasUndoEntry;
			elements.redoButton.disabled =
				!frame.topicCommandAvailability.hasRedoEntry;
		}

		let slideshowStep: MindMapSlideshowStep | null = null;
		try {
			const focusProjection = this.resolveFocusProjection(
				state.document.root,
				frame.interaction.focusRootNodeId,
				frame.interaction.visibleDepthLimit,
			);
			this.renderer?.render({
				root: focusProjection.root,
				sourceRevision: state.document.sourceRevision,
				frontmatter: state.document.frontmatter,
				language: frame.language,
				colorScheme: frame.colorScheme,
				presentation: frame.presentation,
				interaction: frame.interaction,
				interactionMode:
					frame.interactionMode ??
					(frame.slideshow !== undefined &&
					isMindMapSlideshowActive(frame.slideshow)
						? "slideshow"
						: "edit"),
					topicCommandAvailability: {
						...frame.topicCommandAvailability,
						hasCopiedNodeStyle: this.copiedNodeStyle !== null,
					},
					...(frame.editorSyncedNodeId === undefined
						? {}
						: { editorSyncedNodeId: frame.editorSyncedNodeId }),
					...(frame.showTaskProgressRollup === undefined
						? {}
						: { showTaskProgressRollup: frame.showTaskProgressRollup }),
					...(this.focusFilterResult !== null &&
					this.focusFilterResult.active
						? {
								filterHighlight: {
									active: true,
									matchingNodeIds:
										this.focusFilterResult.matchingNodeIds,
									contextNodeIds:
										this.focusFilterResult.contextNodeIds,
								},
							}
						: {}),
					...(frame.interactionMode === "slideshow"
						? {
								slideshowMotion: this.resolveSlideshowMotionPolicy(
									frame.presenter?.currentPage?.transition,
								),
							}
						: {}),
					...(frame.slideshowFocus === undefined
						? {}
						: { slideshowFocus: frame.slideshowFocus }),
			});
			if (
				frame.interactionMode === "slideshow" &&
				frame.slideshow !== undefined &&
				isMindMapSlideshowActive(frame.slideshow)
			) {
				slideshowStep = getMindMapSlideshowCurrentStep(frame.slideshow);
			}
		} catch (error: unknown) {
			this.showBlockingStatus(
				this.t("frontend.status.renderError"),
				this.getErrorMessage(error),
			);
			this.setDocumentActionsEnabled(false);
			return;
		}
		if (slideshowStep === null) {
			if (!skipChromeUpdates) {
				if (state.document.rawIsEmpty) {
					this.showInformationalStatus(this.t("frontend.status.empty"));
				} else if (!state.document.hasStructuralNodes) {
					this.showInformationalStatus(
						this.t("frontend.status.noStructure"),
					);
				} else {
					this.hideStatus();
				}
			}
		} else {
			this.updateSlideshowControls(frame);
			if (state.document.rawIsEmpty) {
				this.showInformationalStatus(this.t("frontend.status.empty"));
			} else if (!state.document.hasStructuralNodes) {
				this.showInformationalStatus(
					this.t("frontend.status.noStructure"),
				);
			} else {
				this.hideStatus();
			}
		}

		const previousReady =
			previousFrame?.document.status === "ready"
				? previousFrame.document
				: null;
		const fileChanged =
			previousReady?.source.path !== state.source.path;
		const layoutChanged =
			previousFrame?.presentation.layout.revision !==
				frame.presentation.layout.revision ||
			previousFrame?.presentation.layout.engineId !==
				frame.presentation.layout.engineId ||
			previousFrame?.presentation.layout.orientation !==
				frame.presentation.layout.orientation;
		const styleChanged =
			previousFrame?.presentation.theme.styleId !==
				frame.presentation.theme.styleId ||
			previousFrame?.presentation.theme.styleRevision !==
				frame.presentation.theme.styleRevision;
		const globalFontChanged =
			previousFrame?.presentation.formatting.fontFamily.id !==
				frame.presentation.formatting.fontFamily.id ||
			previousFrame?.presentation.formatting.fontFamily.revision !==
				frame.presentation.formatting.fontFamily.revision;
		const focusChanged =
			previousFrame?.interaction.focusRootNodeId !==
				frame.interaction.focusRootNodeId ||
			previousFrame?.interaction.visibleDepthLimit !==
				frame.interaction.visibleDepthLimit;
		const previousSlideshowStep =
			previousFrame?.slideshow === undefined
				? null
				: getMindMapSlideshowCurrentStep(previousFrame.slideshow);
			const slideshowStepChanged =
				slideshowStep !== null &&
				previousSlideshowStep?.id !== slideshowStep.id;
			this.applyPresenterPageTransition(frame, slideshowStepChanged);

			if (slideshowStep !== null) {
				if (
					slideshowStepChanged ||
					fileChanged ||
					layoutChanged ||
					styleChanged ||
					globalFontChanged ||
					focusChanged
				) {
					this.applySlideshowCameraTarget(frame);
				}
				return;
			}

		if (frame.interaction.viewport !== null) {
			this.renderer?.setViewport(frame.interaction.viewport);
		} else if (
			fileChanged ||
			layoutChanged ||
			styleChanged ||
			globalFontChanged ||
			focusChanged
		) {
			this.renderer?.fitView();
		}
	}

	public captureDetachedExportScene(
		input: MindMapRenderInput,
		request: MindMapExportCaptureRequest,
		signal?: AbortSignal,
		onProgress?: MindMapExportCaptureProgressCallback,
	): Promise<MindMapExportScene> {
		const renderer = this.renderer;
		if (renderer?.captureDetachedExportScene === undefined) {
			return Promise.reject(
				new MindMapExportError(
					"The frontend renderer cannot capture an export scene.",
					"scene-unavailable",
				),
			);
		}
		return renderer.captureDetachedExportScene(
			input,
			request,
			signal,
			onProgress,
		);
	}

	public execute(command: MindMapFrontendCommand): boolean {
		if (this.destroyed) {
			return false;
		}
		if (command.type === "presentation-library-conflict") {
			this.recoverPresentationLibraryConflict(command.conflict);
			return true;
		}
		if (this.renderer === null) {
			return false;
		}

		switch (command.type) {
			case "fit-view":
				this.renderer.fitView();
				return true;
			case "copy-image":
				void this.copyMapImageToClipboard();
				return true;
			case "open-export":
				this.handleExportOpen();
				return this.exportModal !== null;
			case "toggle-shortcuts-help":
				this.toggleShortcutsHelp();
				return true;
			case "toggle-boundary-group":
				return this.toggleGroupDecoration("boundary");
			case "toggle-branch-summary":
				return this.toggleGroupDecoration("summary");
			case "ensure-node-in-viewport":
				return (
					this.renderer.ensureNodeInViewportTransient?.(
						command.nodeId,
					) ?? false
				);
			case "set-view-active":
				this.viewActive = command.active;
				this.renderer.setViewActive(command.active);
				return true;
			case "focus-node":
				return this.renderer.focusNode(command.nodeId);
			case "reveal-node":
				return this.renderer.focusNode(command.nodeId);
			case "begin-node-edit":
				return this.renderer.beginNodeEdit(
					command.nodeId,
					undefined,
					command.centerViewport === true
						? { centerViewport: true }
						: undefined,
				);
			case "keyboard-gesture":
				if (this.handleSlideshowKeyboardGesture(command.gesture)) {
					return true;
				}
				if (this.handleDecorationKeyboardShortcut(command.gesture)) {
					return true;
				}
				return this.renderer.handleKeyboardGesture(
					command.gesture,
				);
			case "restore-viewport":
				return this.renderer.setViewport(command.viewport);
			case "recenter-slideshow-camera":
				if (this.currentFrame === null) {
					return false;
				}
				this.applySlideshowCameraTarget(this.currentFrame);
				return true;
			case "update-presenter-timers":
				return this.updatePresenterTimersDisplay(command.speaker);
		}
	}

	private applySlideshowCameraTarget(frame: MindMapFrontendFrame): void {
		const camera = frame.presenter?.currentPage?.camera ?? null;
		const motion = this.resolveSlideshowMotionPolicy(
			frame.presenter?.currentPage?.transition,
		);
		const target = frame.slideshowCameraTarget ?? null;
		if (
			target !== null &&
			target.mode === "focus" &&
			target.nodeIds.length > 0 &&
			this.renderer?.focusNodesTransient !== undefined
		) {
			this.renderer.focusNodesTransient(target.nodeIds, {
				motion,
				maxScale: target.maxScale,
				padding: camera?.padding ?? target.padding,
				...(camera === null ? {} : { alignment: camera.alignment }),
			});
			return;
		}
		if (this.renderer?.fitViewTransient !== undefined) {
			this.renderer.fitViewTransient({
				motion,
				...(target === null ? {} : { maxScale: target.maxScale }),
				...(camera === null
					? {}
					: {
							padding: camera.padding,
							alignment: camera.alignment,
					  }),
			});
		} else {
			this.renderer?.fitView();
		}
	}

	private updatePresenterTimersDisplay(
		speaker: MindMapSlideshowSpeakerState,
	): boolean {
		const elements = this.elements;
		if (elements === null) {
			return false;
		}
		if (this.currentFrame?.presenter !== undefined) {
			this.currentFrame = {
				...this.currentFrame,
				presenter: {
					...this.currentFrame.presenter,
					speaker,
				},
			};
		}
		elements.presenterElapsed.textContent = formatPresenterDuration(
			speaker.timer.elapsedMs,
		);
		elements.presenterPageElapsed.textContent = formatPresenterDuration(
			speaker.timer.pageElapsedMs,
		);
		elements.presenterAutoPlayRemaining.textContent = speaker.autoPlay.enabled
			? formatPresenterDuration(speaker.autoPlay.remainingMs)
			: this.t("frontend.presenter.autoPlay.off");
		return true;
	}

	private handleSlideshowKeyboardGesture(gesture: {
		readonly key: string;
		readonly isComposing?: boolean;
		readonly altKey?: boolean;
		readonly ctrlKey?: boolean;
		readonly metaKey?: boolean;
		readonly shiftKey?: boolean;
	}): boolean {
		if (!this.viewActive) {
			return false;
		}
		const slideshow = this.currentFrame?.slideshow;
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		const presenterActive =
			presenter !== null &&
			(isMindMapSlideshowSpeakerActive(presenter.speaker) ||
				presenter.speaker.status === "stale");
		if (
			(!presenterActive &&
				(slideshow === undefined ||
					(!isMindMapSlideshowActive(slideshow) &&
						slideshow.status !== "stale"))) ||
			gesture.isComposing === true
		) {
			return false;
		}
		// Presentation navigation intentionally uses unmodified keys. Keeping
		// modifier chords out of this path preserves platform/browser shortcuts;
		// the view-level scope still consumes registered authoring shortcuts while
		// playback is read-only.
		if (
			gesture.altKey === true ||
			gesture.ctrlKey === true ||
			gesture.metaKey === true ||
			gesture.shiftKey === true
		) {
			return false;
		}
		if (
			gesture.key === "Escape" &&
			this.renderer?.dismissTransientOverlay?.() === true
		) {
			return true;
		}
		if (this.handlePresenterKeyboardShortcut(gesture.key)) {
			return true;
		}
		const action = this.resolveSlideshowNavigationAction(gesture.key);
		if (action === null) {
			return false;
		}
		this.handleSlideshowControl(action);
		return true;
	}

	private resolveSlideshowNavigationAction(
		key: string,
	): "previous" | "next" | "first" | "last" | "recenter" | "exit" | null {
		switch (key) {
			case "ArrowRight":
			case "ArrowDown":
			case "PageDown":
			case " ":
				return "next";
			case "ArrowLeft":
			case "ArrowUp":
			case "PageUp":
			case "Backspace":
				return "previous";
			case "Home":
				return "first";
			case "End":
				return "last";
			case "c":
			case "C":
			case "0":
				return "recenter";
			case "Escape":
				return "exit";
			default:
				return null;
		}
	}

	public canStartSlideshow(): boolean {
		const allowed = this.renderer?.canStartSlideshow?.() ?? true;
		if (!allowed) {
			this.showInformationalStatus(
				this.t("frontend.slideshow.finishGesture"),
			);
		}
		return allowed;
	}

	public destroy(): void {
		if (this.destroyed) {
			return;
		}
		this.destroyed = true;
		this.viewActive = false;
		this.exportAbortController?.abort();
		this.exportPreviewAbortController?.abort();
		this.presenterStageResizeObserver?.disconnect();
		this.presenterStageResizeObserver = null;
		if (this.presenterPointerFrame !== null) {
			this.container?.ownerDocument.defaultView?.cancelAnimationFrame(
				this.presenterPointerFrame,
			);
			this.presenterPointerFrame = null;
		}
		this.pendingPresenterPointerUpdates.clear();
		this.cachedFocusProjection = null;
		this.closeExportModal();
		this.closeAuthoredDeckExportModal();
		this.closeShortcutsHelp();

		const elements = this.elements;
		if (elements !== null) {
			elements.fitButton.removeEventListener("click", this.handleFit);
			elements.expandButton.removeEventListener(
				"click",
				this.handleExpand,
			);
			elements.collapseButton.removeEventListener(
				"click",
				this.handleCollapse,
			);
			elements.copyImageButton.removeEventListener(
				"click",
				this.handleCopyImage,
			);
			elements.splitSyncButton.removeEventListener(
				"click",
				this.handleSplitSyncToggle,
			);
			elements.shortcutsHelpButton.removeEventListener(
				"click",
				this.handleShortcutsHelpToggle,
			);
			elements.slideshowButton.removeEventListener(
				"click",
				this.handleSlideshowStart,
			);
			elements.slideshowFirstButton.removeEventListener(
				"click",
				this.handleSlideshowFirst,
			);
			elements.slideshowPreviousButton.removeEventListener(
				"click",
				this.handleSlideshowPrevious,
			);
			elements.slideshowNextButton.removeEventListener(
				"click",
				this.handleSlideshowNext,
			);
			elements.slideshowLastButton.removeEventListener(
				"click",
				this.handleSlideshowLast,
			);
			elements.slideshowRouteStrategyButton.removeEventListener(
				"click",
				this.handleSlideshowRouteStrategy,
			);
			elements.slideshowRecenterButton.removeEventListener(
				"click",
				this.handleSlideshowRecenter,
			);
			elements.slideshowRestartButton.removeEventListener(
				"click",
				this.handleSlideshowRestart,
			);
			elements.slideshowExitButton.removeEventListener(
				"click",
				this.handleSlideshowExit,
			);
			elements.presenterControls.removeEventListener(
				"click",
				this.handlePresenterControlClick,
			);
			elements.presenterSpotlightSlider.removeEventListener(
				"input",
				this.handlePresenterSpotlightSliderInput,
			);
			elements.presenterOutlineList.removeEventListener(
				"click",
				this.handlePresenterOutlineClick,
			);
			elements.rendererContainer.removeEventListener(
				"pointermove",
				this.handlePresenterPointerMove,
			);
			elements.rendererContainer.removeEventListener(
				"pointerleave",
				this.handlePresenterPointerLeave,
			);
			elements.rendererContainer.removeEventListener(
				"wheel",
				this.handlePresenterSpotlightWheel,
				{ capture: true },
			);
			elements.root.removeEventListener(
				"keydown",
				this.handleSlideshowKeyDown,
			);
			elements.root.removeEventListener(
				"keydown",
				this.handleFrontendKeyDown,
			);
			elements.undoButton.removeEventListener("click", this.handleUndo);
			elements.redoButton.removeEventListener("click", this.handleRedo);
			elements.largeMapShowAllButton.removeEventListener(
				"click",
				this.handleLargeMapShowAll,
			);
			elements.presentationUndoButton.removeEventListener(
				"click",
				this.handlePresentationUndo,
			);
			elements.presentationRedoButton.removeEventListener(
				"click",
				this.handlePresentationRedo,
			);
			elements.searchInput.removeEventListener(
				"input",
				this.handleSearchInput,
			);
			elements.searchInput.removeEventListener(
				"focus",
				this.handleSearchFocus,
			);
			elements.searchInput.removeEventListener(
				"keydown",
				this.handleSearchKeyDown,
			);
			elements.searchResults.removeEventListener(
				"click",
				this.handleSearchResultClick,
			);
			elements.searchResults.removeEventListener(
				"keydown",
				this.handleSearchResultKeyDown,
			);
			elements.searchFilterButton.removeEventListener(
				"click",
				this.handleSearchFilterToggle,
			);
			elements.searchFilterPanel.removeEventListener(
				"change",
				this.handleSearchFilterChange,
			);
			elements.searchFilterPanel.removeEventListener(
				"click",
				this.handleSearchFilterClick,
			);
			elements.directionSelect.removeEventListener(
				"change",
				this.handleDirection,
			);
			for (const input of Object.values(elements.spacingInputs)) {
				input.removeEventListener("change", this.handleSpacing);
			}
			elements.layoutSelect.removeEventListener(
				"change",
				this.handleLayout,
			);
			elements.layoutOptionsContainer.removeEventListener(
				"input",
				this.handleLayoutOptionInput,
			);
			elements.layoutOptionsContainer.removeEventListener(
				"change",
				this.handleLayoutOptionChange,
			);
			elements.layoutOptionsContainer.removeEventListener(
				"keydown",
				this.handleLayoutOptionKeyDown,
			);
			elements.styleGrid.removeEventListener(
				"click",
				this.handleStylePresetClick,
			);
			elements.styleEditor.removeEventListener(
				"click",
				this.handleStyleEditorClick,
			);
			elements.styleEditor.removeEventListener(
				"input",
				this.handleStyleEditorChange,
			);
			elements.styleEditor.removeEventListener(
				"change",
				this.handleStyleEditorChange,
			);
			elements.paletteGrid.removeEventListener(
				"click",
				this.handlePalettePresetClick,
			);
			elements.paletteEditor.removeEventListener(
				"click",
				this.handlePaletteEditorClick,
			);
			elements.paletteEditor.removeEventListener(
				"input",
				this.handlePaletteEditorChange,
			);
			elements.paletteEditor.removeEventListener(
				"change",
				this.handlePaletteEditorChange,
			);
			elements.fontFamilySelect.removeEventListener(
				"change",
				this.handleGlobalFont,
			);
			elements.connectorWidthSelect.removeEventListener(
				"change",
				this.handleConnectorWidth,
			);
			elements.connectorProfileSelect.removeEventListener(
				"change",
				this.handleConnectorProfile,
			);
				elements.selectedFormattingSection.removeEventListener(
				"input",
				this.handleSelectedFormattingInput,
			);
			elements.selectedFormattingSection.removeEventListener(
				"change",
				this.handleSelectedFormattingChange,
			);
			elements.selectedFormattingSection.removeEventListener(
				"click",
				this.handleSelectedFormattingClick,
			);
			elements.selectedFormattingSection.removeEventListener(
				"keydown",
					this.handleSelectedFormattingKeyDown,
				);
				elements.nodeAssetsSection.removeEventListener(
					"click",
					this.handleNodeAssetClick,
				);
				elements.nodeAssetLabelInput.removeEventListener(
					"input",
					this.handleNodeAssetLabelInput,
				);
				elements.decorationsSection.removeEventListener(
					"click",
					this.handleDecorationClick,
				);
				elements.decorationsSection.removeEventListener(
					"change",
					this.handleDecorationControlChange,
				);
				elements.decorationsSection.removeEventListener(
					"input",
					this.handleDecorationControlInput,
				);
				elements.navigationSection.removeEventListener(
					"click",
					this.handleNavigationClick,
				);
				elements.visibleDepthSelect.removeEventListener(
					"change",
					this.handleVisibleDepthChange,
				);
			elements.minimapToggle.removeEventListener(
				"change",
				this.handleMinimapChange,
			);
			elements.deckSelector.removeEventListener(
				"change",
				this.handleDeckSelectorChange,
			);
			elements.deckTitleInput.removeEventListener(
				"change",
				this.handleDeckTitleChange,
			);
			elements.sidebarPanels.deck.removeEventListener(
				"click",
				this.handleDeckClick,
			);
			elements.sidebarPanels.deck.removeEventListener(
				"change",
				this.handleDeckChange,
			);
			elements.deckSlideList.removeEventListener(
				"dragstart",
				this.handleDeckSlideDragStart,
			);
			elements.deckSlideList.removeEventListener(
				"dragover",
				this.handleDeckSlideDragOver,
			);
			elements.deckSlideList.removeEventListener(
				"drop",
				this.handleDeckSlideDrop,
			);
			elements.deckSlideList.removeEventListener(
				"dragend",
				this.handleDeckSlideDragEnd,
			);
			elements.appearanceSelect.removeEventListener(
				"change",
				this.handleAppearance,
			);
			elements.languageSelect.removeEventListener(
				"change",
				this.handleLanguage,
			);
			elements.sidebarTabList.removeEventListener(
				"click",
				this.handleSidebarTabClick,
			);
			elements.sidebarTabList.removeEventListener(
				"keydown",
				this.handleSidebarTabKeyDown,
			);
			elements.sidebarToggle.removeEventListener(
				"click",
				this.handleSidebarToggle,
			);
			elements.sidebarCloseButton.removeEventListener(
				"click",
				this.handleSidebarToggle,
			);
			elements.exportButton.removeEventListener(
				"click",
				this.handleExportOpen,
			);
		}

		this.renderer?.destroy();
		elements?.root.remove();
		this.renderer = null;
		this.elements = null;
		this.container = null;
		this.currentFrame = null;
		this.searchIndex = null;
		this.searchResultsOpen = false;
		this.exportAbortController = null;
		this.exportPreviewAbortController = null;
		this.clearExportSceneCache();
		this.styleEditorDraft = null;
		this.paletteEditorDraft = null;
		this.presentationLibraryMutationInFlight = null;
		this.authoredDeckControlsSignature = null;
		this.presentationChromeSignature = null;
		this.nodeAssetsControlsSignature = null;
		this.navigationControlsSignature = null;
		this.documentActionsEnabled = false;
		this.lastCapabilitiesRef = null;
	}

	private updatePresentationSelects(
		frame: MindMapFrontendFrame,
	): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}

		this.updateStyleLibraryEditor(frame);
		this.updatePaletteLibraryEditor(frame);
		this.updateSelectedFormattingControls(frame);

		const chromeSignature = [
			this.translator.language,
			frame.colorScheme,
			String(this.capabilitiesVersion),
			String(frame.presentation.revision),
			frame.presentation.theme.styleId,
			String(frame.presentation.theme.styleRevision),
			frame.presentation.theme.paletteId,
			String(frame.presentation.theme.paletteRevision),
			frame.presentation.layout.engineId,
			frame.presentation.layout.orientation,
			String(frame.presentation.layout.revision),
			frame.presentation.formatting.fontFamily.id,
			frame.presentation.formatting.connectorWidth.id,
			frame.presentation.formatting.connectorProfile.id,
		].join("\u001e");
		if (chromeSignature === this.presentationChromeSignature) {
			return;
		}
		this.presentationChromeSignature = chromeSignature;

		const layoutCapability = frame.capabilities.layouts.find(
			(layout) => layout.engineId === frame.presentation.layout.engineId,
		);
		updateToolbarSelect(
			elements.directionSelect,
			(layoutCapability?.orientations ?? []).map((orientation) => ({
				value: orientation,
				label: getOrientationLabel(orientation, this.translator),
			})),
			frame.presentation.layout.orientation,
			this.t("frontend.layout.unsupportedFlow"),
		);
		updateToolbarSelect(
			elements.layoutSelect,
			frame.capabilities.layouts.map((layout) => ({
				value: layout.engineId,
				label: layout.label,
			})),
			frame.presentation.layout.engineId,
			this.t("frontend.layout.custom"),
		);
		updateStylePresetGrid(
			elements.styleGrid,
			frame.capabilities.styles,
			createMindMapRenderEffectResolver(frame.capabilities.renderEffects),
			frame.presentation.theme.styleId,
			this.translator,
		);
		updatePalettePresetGrid(
			elements.paletteGrid,
			frame.capabilities.palettes,
			frame.presentation.theme.paletteId,
			frame.colorScheme,
			this.translator,
		);
		updateToolbarSelect(
			elements.fontFamilySelect,
			frame.capabilities.globalFonts.map((font) => ({
				value: font.id,
				label: font.label,
			})),
			frame.presentation.formatting.fontFamily.id,
			this.t("frontend.format.styleDefault"),
		);
		updateToolbarSelect(
			elements.connectorWidthSelect,
			frame.capabilities.connectorWidths.map((width) => ({
				value: width.id,
				label: width.label,
			})),
			frame.presentation.formatting.connectorWidth.id,
			this.t("frontend.format.styleDefault"),
		);
		updateToolbarSelect(
			elements.connectorProfileSelect,
			frame.capabilities.connectorProfiles.map((profile) => ({
				value: profile.id,
				label: profile.label,
			})),
			frame.presentation.formatting.connectorProfile.id,
			this.t("frontend.format.styleDefault"),
		);
		updateLayoutOptionControls(
			elements.layoutOptionsContainer,
			layoutCapability?.options ?? [],
			frame.presentation.layout.options,
			this.translator,
		);
		elements.layoutOptionsSection.hidden =
			(layoutCapability?.options.length ?? 0) === 0;

		elements.spacingSection.hidden =
			layoutCapability?.supportsSpacing !== true;
		for (const key of ["level", "sibling", "subtree"] as const) {
			const input = elements.spacingInputs[key];
			const capability = layoutCapability?.spacing?.[key];
			const label = capability?.label ?? getSpacingLabel(key, this.translator);
			elements.spacingLabels[key].textContent = label;
			input.setAttribute(
				"aria-label",
				this.t("frontend.layout.spacing.aria", { label }),
			);
			input.disabled = capability === undefined;
			input.value = String(frame.presentation.layout.spacing[key]);
			if (capability !== undefined) {
				input.min = String(capability.minimum);
				input.max = String(capability.maximum);
				input.step = String(capability.step);
			}
		}
	}

	private updateSelectedFormattingControls(
		frame: MindMapFrontendFrame,
	): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const selectedIds = [...frame.interaction.selectedNodeIds];
		const visible =
			frame.document.status === "ready" && selectedIds.length > 0;
		elements.selectedFormattingSection.hidden = !visible;
		if (!visible) {
			return;
		}
		const overrides = selectedIds.map(
			(nodeId) => frame.presentation.nodes.get(nodeId) ?? {},
		);
		const controls = elements.selectedFormattingControls;
		updateToolbarSelect(
			controls.shape,
			[
				{ value: "", label: this.t("frontend.inheritMixed") },
				...frame.capabilities.nodeShapes.map((shape) => ({
					value: shape,
					label: getNodeShapeLabel(shape, this.translator),
				})),
			],
			commonSelectedValue(overrides, (value) => value.shape) ?? "",
			this.t("frontend.inheritMixed"),
		);
		setMixedNumberInput(
			controls.fontSize,
			commonSelectedValue(
				overrides,
				(value) => value.typography?.fontSize,
			),
			this.translator,
		);
		setMixedNumberInput(
			controls.fontWeight,
			commonSelectedValue(
				overrides,
				(value) => value.typography?.fontWeight,
			),
			this.translator,
		);
		setMixedNumberInput(
			controls.borderWidth,
			commonSelectedValue(overrides, (value) => value.borderWidth),
			this.translator,
		);
		setMixedNumberInput(
			controls.radius,
			commonSelectedValue(overrides, (value) => value.radius),
			this.translator,
		);
		setMixedColorInput(
			controls.fill,
			commonSelectedValue(overrides, (value) => value.fill),
			this.translator,
		);
		setMixedColorInput(
			controls.stroke,
			commonSelectedValue(overrides, (value) => value.stroke),
			this.translator,
		);
		setMixedColorInput(
			controls.textColor,
			commonSelectedValue(overrides, (value) => value.textColor),
			this.translator,
		);
		controls.copyStyle.disabled = selectedIds.length === 0;
		controls.pasteStyle.disabled =
			selectedIds.length === 0 || this.copiedNodeStyle === null;
		controls.reset.textContent =
			selectedIds.length === 1
				? this.t("frontend.format.resetTopic")
					: this.t("frontend.format.resetTopics", {
						count: this.translator.formatNumber(selectedIds.length),
					});
	}

	private updateNodeAssetControls(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const selectedIds = [...frame.interaction.selectedNodeIds].sort();
		const labelInput = normalizeMindMapDecorationText(
			elements.nodeAssetLabelInput.value,
		);
		const controlsSignature = [
			this.translator.language,
			frame.document.status,
			String(this.capabilitiesVersion),
			String(frame.presentation.revision),
			selectedIds.join(","),
			labelInput,
		].join("\u001e");
		if (controlsSignature === this.nodeAssetsControlsSignature) {
			return;
		}
		this.nodeAssetsControlsSignature = controlsSignature;

		const tagAssets = this.getTagAssets(frame);
		const supportedAssets = frame.capabilities.assets.filter(
			(asset) =>
				asset.kind === "icon" ||
				asset.kind === "marker" ||
				(asset.kind === "tag" &&
					asset.visual.labelContent !== undefined &&
					frame.capabilities.renderedDecorations.includes("marker")),
		);
		const visible =
			frame.document.status === "ready" &&
			selectedIds.length > 0 &&
			supportedAssets.length > 0;
		elements.nodeAssetsSection.hidden = !visible;
		elements.nodeAssetLabelRow.hidden = tagAssets.length === 0;
		elements.nodeAssetLabelInput.disabled = !visible || tagAssets.length === 0;
		if (!visible) {
			elements.nodeAssetGrid.replaceChildren();
			elements.clearNodeAssetsButton.disabled = true;
			return;
		}
		const overrides = selectedIds.map(
			(nodeId) => frame.presentation.nodes.get(nodeId) ?? {},
		);
		const tagLabel = normalizeMindMapDecorationText(
			elements.nodeAssetLabelInput.value,
		);
		const buttons = supportedAssets.map((asset) => {
			const button = createMindMapAssetCapabilityButton(
				elements.nodeAssetGrid.ownerDocument,
				asset,
			);
			const active =
				asset.kind === "icon"
					? overrides.every((override) => override.iconId === asset.id)
					: asset.kind === "marker"
						? overrides.every((override) =>
							override.markerIds?.includes(asset.id),
							)
						: tagLabel.length > 0 &&
							selectedIds.every((nodeId) =>
								this.hasNodeTagDecoration(frame, nodeId, asset.id, tagLabel),
							);
			button.setAttribute("aria-pressed", String(active));
			button.classList.toggle("obmind-node-asset-active", active);
			button.disabled = asset.kind === "tag" && tagLabel.length === 0;
			return button;
		});
		elements.nodeAssetGrid.replaceChildren(...buttons);
		elements.clearNodeAssetsButton.disabled = overrides.every(
			(override) =>
				override.iconId === undefined &&
				(override.markerIds?.length ?? 0) === 0,
		) && !this.hasAnyNodeTagDecoration(frame, selectedIds);
	}

	private readonly handleNodeAssetLabelInput = (): void => {
		this.updateNodeAssetTagButtonState();
	};

	private updateNodeAssetTagButtonState(): void {
		const elements = this.elements;
		const frame = this.currentFrame;
		if (elements === null || frame?.document.status !== "ready") {
			return;
		}
		const selectedIds = [...frame.interaction.selectedNodeIds];
		const label = normalizeMindMapDecorationText(
			elements.nodeAssetLabelInput.value,
		);
		for (const button of Array.from(
			elements.nodeAssetGrid.querySelectorAll<HTMLButtonElement>(
				'button[data-obmind-asset-kind="tag"]',
			),
		)) {
			const assetId = button.dataset.obmindAssetId;
			if (
				assetId === undefined ||
				!this.getTagAssets(frame).some((asset) => asset.id === assetId)
			) {
				continue;
			}
			const active =
				label.length > 0 &&
				selectedIds.length > 0 &&
				selectedIds.every((nodeId) =>
					this.hasNodeTagDecoration(frame, nodeId, assetId, label),
				);
			button.disabled = label.length === 0;
			button.setAttribute("aria-pressed", String(active));
			button.classList.toggle("obmind-node-asset-active", active);
		}
	}

	private readonly handleNodeAssetClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const frame = this.currentFrame;
		if (frame?.document.status !== "ready") {
			return;
		}
		const selectedIds = [...frame.interaction.selectedNodeIds];
		if (selectedIds.length === 0) {
			return;
		}
		let nodePatch: ReadonlyMap<string, MindMapNodePresentation | null> | null =
			null;
		if (
			target.closest<HTMLButtonElement>(
				"button[data-obmind-node-assets-clear]",
			) !== null
		) {
			nodePatch = createMindMapNodeAssetPatch(
				frame.presentation.nodes,
				selectedIds,
				{ type: "clear-assets" },
			);
			const state = this.createDecorationCommandState(frame);
			if (state === null) {
				return;
			}
			let next = state;
			const tagAssetIds = new Set(
				this.getTagAssets(frame).map((asset) => asset.id),
			);
			for (const decoration of state.decorations) {
				if (
					decoration.kind === "marker" &&
					selectedIds.includes(decoration.nodeId) &&
					tagAssetIds.has(decoration.markerId)
				) {
					next = applyMindMapDecorationCommand(
						next,
						{ type: "delete", id: decoration.id },
						this.getDecorationValidationContext(frame),
					);
				}
			}
			const hasNodeAssets = selectedIds.some((nodeId) => {
				const override = frame.presentation.nodes.get(nodeId);
				return (
					override?.iconId !== undefined ||
					(override?.markerIds?.length ?? 0) > 0
				);
			});
			if (!hasNodeAssets && next === state) {
				return;
			}
			this.dispatch({
				type: "apply-presentation-patch",
				patch: {
					...(hasNodeAssets && nodePatch !== null ? { nodes: nodePatch } : {}),
					...(next === state ? {} : { decorations: next.decorations }),
				},
				scope: "document",
				action: createMindMapPresentationHistoryAction(
					"frontend.nodeAssets.history",
				),
			});
			if (
				next !== state &&
				next.selection.selectedDecorationId !==
					frame.interaction.selectedDecorationId
			) {
				this.dispatch({
					type: "select-decoration",
					decorationId: next.selection.selectedDecorationId,
				});
			}
			return;
		} else {
			const button = target.closest<HTMLButtonElement>(
				"button[data-obmind-asset-id]",
			);
			const assetId = button?.dataset.obmindAssetId;
			if (button === null || assetId === undefined) {
				return;
			}
			const asset = frame.capabilities.assets.find(
				(candidate) => candidate.id === assetId,
			);
			if (asset?.kind === "icon") {
				const active = selectedIds.every(
					(nodeId) =>
						frame.presentation.nodes.get(nodeId)?.iconId === assetId,
				);
				nodePatch = createMindMapNodeAssetPatch(
					frame.presentation.nodes,
					selectedIds,
					{ type: "set-icon", iconId: active ? null : assetId },
				);
			} else if (asset?.kind === "marker") {
				const active = selectedIds.every((nodeId) =>
					frame.presentation.nodes
						.get(nodeId)
						?.markerIds?.includes(assetId),
				);
				nodePatch = createMindMapNodeAssetPatch(
					frame.presentation.nodes,
					selectedIds,
					{ type: "set-marker", markerId: assetId, enabled: !active },
				);
			} else if (
				asset?.kind === "tag" &&
				asset.visual.labelContent !== undefined &&
				frame.capabilities.renderedDecorations.includes("marker")
			) {
				const label = normalizeMindMapDecorationText(
					this.elements?.nodeAssetLabelInput.value ?? "",
				);
				if (label.length === 0) {
					this.showInformationalStatus(
						this.t("frontend.decorations.requiresText"),
					);
					this.elements?.nodeAssetLabelInput.focus();
					return;
				}
				const state = this.createDecorationCommandState(frame);
				if (state === null) {
					return;
				}
				const isAppliedToEverySelection = selectedIds.every((nodeId) =>
					this.hasNodeTagDecoration(frame, nodeId, asset.id, label),
				);
				let next = state;
				const selectedTagDecorations = state.decorations.filter(
					(decoration) =>
						decoration.kind === "marker" &&
						selectedIds.includes(decoration.nodeId) &&
						this.isTagMarker(frame, decoration),
				);
				if (isAppliedToEverySelection) {
					for (const decoration of selectedTagDecorations) {
						next = applyMindMapDecorationCommand(
							next,
							{ type: "delete", id: decoration.id },
							this.getDecorationValidationContext(frame),
						);
					}
				} else {
					for (const decoration of selectedTagDecorations) {
						next = applyMindMapDecorationCommand(
							next,
							{ type: "delete", id: decoration.id },
							this.getDecorationValidationContext(frame),
						);
					}
					for (const nodeId of selectedIds) {
						next = applyMindMapDecorationCommand(
							next,
							{
								type: "create",
								select: false,
								decoration: {
									kind: "marker",
									nodeId,
									markerId: asset.id,
									label,
								},
							},
							this.getDecorationValidationContext(frame),
						);
					}
				}
				this.commitDecorationState(
					frame,
					next,
					createMindMapPresentationHistoryAction(
						"frontend.nodeAssets.labelHistory",
					),
				);
				return;
			}
		}
		if (nodePatch !== null) {
			this.dispatch({
				type: "apply-presentation-patch",
				patch: { nodes: nodePatch },
				scope: "document",
				action: createMindMapPresentationHistoryAction(
					"frontend.nodeAssets.history",
				),
			});
		}
	};

	private updateDecorationControls(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const ready = frame.document.status === "ready";
		const tagAssets = this.getTagAssets(frame);
		const kinds = [
			...(frame.capabilities.renderedDecorations.includes("relationship")
				? [
						{
							value: "relationship",
							label: this.t("frontend.decorations.relationship"),
						},
					]
				: []),
			...(frame.capabilities.renderedDecorations.includes("boundary")
				? [
						{
							value: "boundary",
							label: this.t("frontend.decorations.boundary"),
						},
					]
				: []),
			...(frame.capabilities.renderedDecorations.includes("summary")
				? [
						{
							value: "summary",
							label: this.t("frontend.decorations.summary"),
						},
					]
				: []),
			...(frame.capabilities.renderedDecorations.includes("marker") &&
				tagAssets.length > 0
				? [
						{
							value: "marker",
							label: this.t("frontend.decorations.marker"),
						},
					]
				: []),
		];
		const visible = ready && kinds.length > 0;
		elements.decorationsSection.hidden = !visible;
		elements.decorationTextInput.disabled = !visible;
		if (!visible) {
			elements.decorationList.replaceChildren();
			elements.decorationEditor.replaceChildren();
			return;
		}
		const currentKind = kinds.some(
			({ value }) => value === elements.decorationKindSelect.value,
		)
			? elements.decorationKindSelect.value
			: (kinds[0]?.value ?? "relationship");
		updateToolbarSelect(
			elements.decorationKindSelect,
			kinds,
			currentKind,
			this.t("frontend.decorations.type"),
		);
		const currentAsset = tagAssets.some(
			({ id }) => id === elements.decorationAssetSelect.value,
		)
			? elements.decorationAssetSelect.value
			: (tagAssets[0]?.id ?? "");
		updateToolbarSelect(
			elements.decorationAssetSelect,
			tagAssets.map((asset) => ({ value: asset.id, label: asset.label })),
			currentAsset,
			this.t("frontend.decorations.asset"),
		);
		this.syncDecorationControlState(frame);
		this.updateDecorationList(frame);
		this.updateDecorationEditor(frame);
	}

	private syncDecorationControlState(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null || frame.document.status !== "ready") {
			return;
		}
		const kind = getMindMapDecorationAuthoringKind(
			elements.decorationKindSelect.value,
		);
		if (kind === null) {
			elements.decorationTextInput.disabled = true;
			return;
		}
		elements.decorationTextInput.disabled = false;
		elements.decorationAssetRow.hidden = kind !== "marker";
		const placeholderKey =
			kind === "summary"
				? "frontend.decorations.summary.placeholder"
				: kind === "marker"
					? "frontend.decorations.tag.placeholder"
					: "frontend.decorations.text.placeholder";
		setLocalizedAttribute(
			elements.decorationTextInput,
			"placeholder",
			placeholderKey,
			this.translator,
		);
		elements.decorationTextInput.required =
			kind === "summary" || kind === "marker";
		elements.decorationCreateButton.disabled = !this.canCreateDecoration(
			frame,
			kind,
			normalizeMindMapDecorationText(elements.decorationTextInput.value),
		);
		const selected = frame.presentation.decorations.find(
			(decoration) => decoration.id === frame.interaction.selectedDecorationId,
		);
		const saveButton =
			elements.decorationEditor.querySelector<HTMLButtonElement>(
				"button[data-obmind-decoration-save]",
			);
		const editorText = elements.decorationEditor.querySelector<HTMLInputElement>(
			"input[data-obmind-decoration-editor-text]",
		);
		if (saveButton !== null && selected !== undefined && editorText !== null) {
			saveButton.disabled = !this.canUpdateDecoration(
				frame,
				selected,
				normalizeMindMapDecorationText(editorText.value),
			);
		}
	}

	private updateDecorationList(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		if (frame.presentation.decorations.length === 0) {
			const empty = createElement(
				elements.decorationList.ownerDocument,
				"p",
				"obmind-decoration-empty",
			);
			setLocalizedText(empty, "frontend.decorations.empty", this.translator);
			elements.decorationList.replaceChildren(empty);
			return;
		}
		const items = frame.presentation.decorations.map((decoration) => {
			const button = createElement(
				elements.decorationList.ownerDocument,
				"button",
				"obmind-decoration-list-item",
			);
			button.type = "button";
			button.dataset.obmindDecorationId = decoration.id;
			button.setAttribute("role", "option");
			button.setAttribute(
				"aria-selected",
				String(decoration.id === frame.interaction.selectedDecorationId),
			);
			button.classList.toggle(
				"obmind-decoration-list-item-active",
				decoration.id === frame.interaction.selectedDecorationId,
			);
			const kind = createElement(
				button.ownerDocument,
				"span",
				"obmind-decoration-list-kind",
			);
			kind.textContent = this.getDecorationKindLabel(decoration.kind);
			const label = createElement(
				button.ownerDocument,
				"span",
				"obmind-decoration-list-label",
			);
			label.textContent = this.getDecorationDescription(frame, decoration);
			button.append(kind, label);
			return button;
		});
		elements.decorationList.replaceChildren(...items);
	}

	private updateDecorationEditor(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const selected = frame.presentation.decorations.find(
			(decoration) => decoration.id === frame.interaction.selectedDecorationId,
		);
		if (selected === undefined) {
			const empty = createElement(
				elements.decorationEditor.ownerDocument,
				"p",
				"obmind-decoration-empty",
			);
			setLocalizedText(empty, "frontend.decorations.select", this.translator);
			elements.decorationEditor.replaceChildren(empty);
			return;
		}
		const header = createElement(
			elements.decorationEditor.ownerDocument,
			"p",
			"obmind-decoration-editor-title",
		);
		setLocalizedText(header, "frontend.decorations.editor", this.translator);
		const description = createElement(
			elements.decorationEditor.ownerDocument,
			"p",
			"obmind-decoration-editor-description",
		);
		description.textContent = this.getDecorationDescription(frame, selected);
		const textRow = createElement(
			elements.decorationEditor.ownerDocument,
			"label",
			"obmind-sidebar-row obmind-decoration-editor-text-row",
		);
		const textCaption = createElement(
			textRow.ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		setLocalizedText(textCaption, "frontend.decorations.text", this.translator);
		const textInput = createElement(
			textRow.ownerDocument,
			"input",
			"obmind-inspector-input obmind-decoration-editor-text-input",
		);
		textInput.type = "text";
		textInput.maxLength = 100_000;
		textInput.dataset.obmindDecorationEditorText = "true";
		textInput.autocomplete = "off";
		const tagMarker = this.isTagMarker(frame, selected);
		const requiredText = selected.kind === "summary" || tagMarker;
		textInput.required = requiredText;
		textInput.value =
			selected.kind === "summary" ? selected.text : (selected.label ?? "");
		setLocalizedAttribute(
			textInput,
			"aria-label",
			"frontend.decorations.text.aria",
			this.translator,
		);
		setLocalizedAttribute(
			textInput,
			"placeholder",
			requiredText && selected.kind === "summary"
				? "frontend.decorations.summary.placeholder"
				: requiredText
					? "frontend.decorations.tag.placeholder"
					: "frontend.decorations.text.placeholder",
			this.translator,
		);
		textRow.append(textCaption, textInput);
		const targets = createElement(
			elements.decorationEditor.ownerDocument,
			"p",
			"obmind-decoration-editor-targets",
		);
		if (selected.kind === "marker") {
			targets.textContent = this.getDecorationTargets(frame, selected);
		} else {
			setLocalizedText(
				targets,
				"frontend.decorations.targets",
				this.translator,
			);
		}
		const actions = createElement(
			elements.decorationEditor.ownerDocument,
			"div",
			"obmind-decoration-actions",
		);
		const save = createElement(
			actions.ownerDocument,
			"button",
			"obmind-sidebar-action-button",
		);
		save.type = "button";
		save.dataset.obmindDecorationSave = selected.id;
		setLocalizedButtonLabel(save, "frontend.decorations.save", this.translator);
		const saveText = createElement(
			save.ownerDocument,
			"span",
			"obmind-sidebar-action-button-label",
		);
		setLocalizedText(saveText, "frontend.decorations.save", this.translator);
		save.append(saveText);
		const remove = createElement(
			actions.ownerDocument,
			"button",
			"obmind-sidebar-action-button obmind-decoration-delete",
		);
		remove.type = "button";
		remove.dataset.obmindDecorationDelete = selected.id;
		setLocalizedButtonLabel(remove, "frontend.decorations.delete", this.translator);
		const removeText = createElement(
			remove.ownerDocument,
			"span",
			"obmind-sidebar-action-button-label",
		);
		setLocalizedText(removeText, "frontend.decorations.delete", this.translator);
		remove.append(removeText);
		actions.append(save, remove);
		elements.decorationEditor.replaceChildren(
			header,
			description,
			textRow,
			targets,
			actions,
		);
		this.syncDecorationControlState(frame);
	}

	private readonly handleDecorationControlChange = (): void => {
		const frame = this.currentFrame;
		if (frame !== null) {
			this.syncDecorationControlState(frame);
		}
	};

	private readonly handleDecorationControlInput = (): void => {
		const frame = this.currentFrame;
		if (frame !== null) {
			this.syncDecorationControlState(frame);
		}
	};

	private readonly handleDecorationClick = (event: MouseEvent): void => {
		const target = event.target;
		const frame = this.currentFrame;
		if (!(target instanceof Element) || frame?.document.status !== "ready") {
			return;
		}
		const decorationId = target.closest<HTMLButtonElement>(
			"button[data-obmind-decoration-id]",
		)?.dataset.obmindDecorationId;
		if (decorationId !== undefined) {
			this.dispatch({ type: "select-decoration", decorationId });
			return;
		}
		if (
			target.closest<HTMLButtonElement>(
				"button[data-obmind-decoration-create]",
			) !== null
		) {
			this.createDecorationFromControls(frame);
			return;
		}
		const deleteId = target.closest<HTMLButtonElement>(
			"button[data-obmind-decoration-delete]",
		)?.dataset.obmindDecorationDelete;
		if (deleteId !== undefined) {
			this.applyDecorationCommand(
				frame,
				{ type: "delete", id: deleteId },
				createMindMapPresentationHistoryAction(
					"frontend.decorations.deleteHistory",
				),
			);
			return;
		}
		const saveId = target.closest<HTMLButtonElement>(
			"button[data-obmind-decoration-save]",
		)?.dataset.obmindDecorationSave;
		if (saveId !== undefined) {
			this.updateSelectedDecoration(frame, saveId);
		}
	};

	private createDecorationFromControls(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const kind = getMindMapDecorationAuthoringKind(
			elements.decorationKindSelect.value,
		);
		if (kind === null) {
			return;
		}
		const selectedNodeIds = [...frame.interaction.selectedNodeIds];
		const text = normalizeMindMapDecorationText(
			elements.decorationTextInput.value,
		);
		if (!this.canCreateDecoration(frame, kind, text)) {
			this.showDecorationValidationMessage(kind, selectedNodeIds, text);
			return;
		}
		const context = this.getDecorationValidationContext(frame);
		try {
			switch (kind) {
				case "relationship":
					this.applyDecorationCommand(
						frame,
						{
							type: "create",
							decoration: createMindMapRelationshipDecorationDraft(
								selectedNodeIds,
								text.length === 0 ? {} : { label: text },
								context,
							),
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.createHistory",
						),
					);
					return;
				case "boundary": {
					const existing = findExistingGroupDecoration(
						frame.presentation.decorations,
						"boundary",
						selectedNodeIds,
					);
					if (existing !== undefined) {
						if (text.length > 0 && text !== existing.label) {
							this.applyDecorationCommand(
								frame,
								{
									type: "update",
									id: existing.id,
									decoration: {
										kind: "boundary",
										nodeIds: [...existing.nodeIds],
										...(existing.variant === undefined
											? {}
											: { variant: existing.variant }),
										label: text,
									},
								},
								createMindMapPresentationHistoryAction(
									"frontend.decorations.updateHistory",
								),
							);
						}
						this.dispatch({
							type: "select-decoration",
							decorationId: existing.id,
						});
						return;
					}
					this.applyDecorationCommand(
						frame,
						{
							type: "create",
							decoration: createMindMapBoundaryDecorationDraft(
								selectedNodeIds,
								text.length === 0 ? {} : { label: text },
								context,
							),
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.createHistory",
						),
					);
					return;
				}
				case "summary": {
					const existing = findExistingGroupDecoration(
						frame.presentation.decorations,
						"summary",
						selectedNodeIds,
					);
					if (existing !== undefined) {
						if (text.length > 0 && text !== existing.text) {
							this.applyDecorationCommand(
								frame,
								{
									type: "update",
									id: existing.id,
									decoration: {
										kind: "summary",
										nodeIds: [...existing.nodeIds],
										...(existing.variant === undefined
											? {}
											: { variant: existing.variant }),
										text,
									},
								},
								createMindMapPresentationHistoryAction(
									"frontend.decorations.updateHistory",
								),
							);
						}
						this.dispatch({
							type: "select-decoration",
							decorationId: existing.id,
						});
						return;
					}
					this.applyDecorationCommand(
						frame,
						{
							type: "create",
							decoration: createMindMapSummaryDecorationDraft(
								selectedNodeIds,
								text,
								{},
								context,
							),
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.createHistory",
						),
					);
					return;
				}
				case "marker": {
					const markerId = elements.decorationAssetSelect.value;
					if (!this.getTagAssets(frame).some((asset) => asset.id === markerId)) {
						this.showInformationalStatus(this.t("frontend.decorations.invalid"));
						return;
					}
					let next = this.createDecorationCommandState(frame);
					if (next === null) {
						return;
					}
					const tagAssetIds = new Set(
						this.getTagAssets(frame).map((asset) => asset.id),
					);
					for (const decoration of next.decorations) {
						if (
							decoration.kind === "marker" &&
							selectedNodeIds.includes(decoration.nodeId) &&
							tagAssetIds.has(decoration.markerId)
						) {
							next = applyMindMapDecorationCommand(
								next,
								{ type: "delete", id: decoration.id },
								context,
							);
						}
					}
					for (const nodeId of selectedNodeIds) {
						next = applyMindMapDecorationCommand(
							next,
							{
								type: "create",
								select: false,
								decoration: {
									kind: "marker",
									nodeId,
									markerId,
									label: text,
								},
							},
							context,
						);
					}
					this.commitDecorationState(
						frame,
						next,
						createMindMapPresentationHistoryAction(
							"frontend.decorations.createHistory",
						),
					);
					return;
				}
			}
		} catch {
			this.showInformationalStatus(this.t("frontend.decorations.invalid"));
		}
	}

	private updateSelectedDecoration(
		frame: MindMapFrontendFrame,
		id: string,
	): void {
		const elements = this.elements;
		const current = frame.presentation.decorations.find(
			(decoration) => decoration.id === id,
		);
		const textInput = elements?.decorationEditor.querySelector<HTMLInputElement>(
			"input[data-obmind-decoration-editor-text]",
		);
		if (current === undefined || textInput === null || textInput === undefined) {
			return;
		}
		const text = normalizeMindMapDecorationText(textInput.value);
		if (!this.canUpdateDecoration(frame, current, text)) {
			this.showDecorationValidationMessage(
				current.kind,
				this.getDecorationTargetNodeIds(current),
				text,
			);
			return;
		}
		const optionalLabel = text.length === 0 ? undefined : text;
		switch (current.kind) {
			case "relationship":
				this.applyDecorationCommand(
					frame,
					{
						type: "update",
						id,
						decoration: {
							kind: "relationship",
							fromNodeId: current.fromNodeId,
							toNodeId: current.toNodeId,
							...(current.variant === undefined
								? {}
								: { variant: current.variant }),
							...(optionalLabel === undefined ? {} : { label: optionalLabel }),
						},
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.updateHistory",
					),
				);
				return;
			case "boundary":
				this.applyDecorationCommand(
					frame,
					{
						type: "update",
						id,
						decoration: {
							kind: "boundary",
							nodeIds: [...current.nodeIds],
							...(current.variant === undefined
								? {}
								: { variant: current.variant }),
							...(optionalLabel === undefined ? {} : { label: optionalLabel }),
						},
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.updateHistory",
					),
				);
				return;
			case "summary":
				this.applyDecorationCommand(
					frame,
					{
						type: "update",
						id,
						decoration: {
							kind: "summary",
							nodeIds: [...current.nodeIds],
							...(current.variant === undefined
								? {}
								: { variant: current.variant }),
							text,
						},
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.updateHistory",
					),
				);
				return;
			case "marker":
				if (this.isTagMarker(frame, current)) {
					const state = this.createDecorationCommandState(frame);
					if (state === null) {
						return;
					}
					let next = state;
					for (const decoration of state.decorations) {
						if (
							decoration.id !== id &&
							decoration.kind === "marker" &&
							decoration.nodeId === current.nodeId &&
							this.isTagMarker(frame, decoration)
						) {
							next = applyMindMapDecorationCommand(
								next,
								{ type: "delete", id: decoration.id },
								this.getDecorationValidationContext(frame),
							);
						}
					}
					next = applyMindMapDecorationCommand(
						next,
						{
							type: "update",
							id,
							decoration: {
								kind: "marker",
								nodeId: current.nodeId,
								markerId: current.markerId,
								label: text,
							},
						},
						this.getDecorationValidationContext(frame),
					);
					this.commitDecorationState(
						frame,
						next,
						createMindMapPresentationHistoryAction(
							"frontend.decorations.updateHistory",
						),
					);
					return;
				}
				this.applyDecorationCommand(
					frame,
					{
						type: "update",
						id,
						decoration: {
							kind: "marker",
							nodeId: current.nodeId,
							markerId: current.markerId,
							...(optionalLabel === undefined ? {} : { label: optionalLabel }),
						},
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.updateHistory",
					),
				);
				return;
		}
	}

	private canCreateDecoration(
		frame: MindMapFrontendFrame,
		kind: MindMapDecoration["kind"],
		text: string,
	): boolean {
		const selectedNodeIds = [...frame.interaction.selectedNodeIds];
		if (kind === "relationship") {
			return selectedNodeIds.length === 2;
		}
		if (kind === "boundary") {
			return selectedNodeIds.length > 0;
		}
		return selectedNodeIds.length > 0 && text.length > 0;
	}

	private canUpdateDecoration(
		frame: MindMapFrontendFrame,
		decoration: MindMapDecoration,
		text: string,
	): boolean {
		if (decoration.kind === "marker") {
			return !this.isTagMarker(frame, decoration) || text.length > 0;
		}
		if (!this.hasDecorationTargetNodes(frame, decoration)) {
			return false;
		}
		return decoration.kind !== "summary" || text.length > 0;
	}

	private hasDecorationTargetNodes(
		frame: MindMapFrontendFrame,
		decoration: Exclude<MindMapDecoration, { readonly kind: "marker" }>,
	): boolean {
		const nodeIds = this.getDecorationTargetNodeIds(decoration);
		if (nodeIds.length === 0) {
			return false;
		}
		const knownNodeIds = this.getDecorationValidationContext(frame).nodeIds;
		return (
			knownNodeIds === undefined ||
			nodeIds.every((nodeId) => knownNodeIds.has(nodeId))
		);
	}

	private getDecorationTargetNodeIds(
		decoration: MindMapDecoration,
	): readonly string[] {
		switch (decoration.kind) {
			case "marker":
				return [decoration.nodeId];
			case "boundary":
			case "summary":
				return [...decoration.nodeIds];
			case "relationship":
				return [decoration.fromNodeId, decoration.toNodeId];
		}
	}

	private showDecorationValidationMessage(
		kind: MindMapDecoration["kind"],
		selectedNodeIds: readonly string[],
		text: string,
	): void {
		if (kind === "relationship" && selectedNodeIds.length !== 2) {
			this.showInformationalStatus(this.t("frontend.decorations.requiresTwo"));
			return;
		}
		if (selectedNodeIds.length === 0) {
			this.showInformationalStatus(this.t("frontend.decorations.requiresTopics"));
			return;
		}
		if ((kind === "summary" || kind === "marker") && text.length === 0) {
			this.showInformationalStatus(this.t("frontend.decorations.requiresText"));
			return;
		}
		this.showInformationalStatus(this.t("frontend.decorations.invalid"));
	}

	private applyDecorationCommand(
		frame: MindMapFrontendFrame,
		command: MindMapDecorationCommand,
		action: MindMapPresentationHistoryAction,
	): void {
		const state = this.createDecorationCommandState(frame);
		if (state === null) {
			return;
		}
		try {
			const next = applyMindMapDecorationCommand(
				state,
				command,
				this.getDecorationValidationContext(frame),
			);
			if (command.type === "select") {
				this.dispatch({
					type: "select-decoration",
					decorationId: next.selection.selectedDecorationId,
				});
				return;
			}
			this.commitDecorationState(frame, next, action);
		} catch {
			this.showInformationalStatus(this.t("frontend.decorations.invalid"));
		}
	}

	private commitDecorationState(
		frame: MindMapFrontendFrame,
		state: ReturnType<typeof createMindMapDecorationCommandState>,
		action: MindMapPresentationHistoryAction,
	): void {
		this.dispatch({
			type: "apply-presentation-patch",
			patch: { decorations: state.decorations },
			scope: "document",
			action,
		});
		if (
			state.selection.selectedDecorationId !==
			frame.interaction.selectedDecorationId
		) {
			this.dispatch({
				type: "select-decoration",
				decorationId: state.selection.selectedDecorationId,
			});
		}
	}

	private createDecorationCommandState(
		frame: MindMapFrontendFrame,
	): ReturnType<typeof createMindMapDecorationCommandState> | null {
		try {
			return createMindMapDecorationCommandState(
				frame.presentation.decorations,
				frame.interaction.selectedDecorationId,
				this.getDecorationValidationContext(frame),
			);
		} catch {
			this.showInformationalStatus(this.t("frontend.decorations.invalid"));
			return null;
		}
	}

	private getDecorationValidationContext(
		frame: MindMapFrontendFrame,
	): MindMapDecorationValidationContext {
		if (frame.document.status !== "ready") {
			return {};
		}
		return { nodeIds: collectMindMapNodeIds(frame.document.document.root) };
	}

	private getTagAssets(
		frame: MindMapFrontendFrame,
	): readonly MindMapAssetCapability[] {
		return frame.capabilities.assets.filter(
			(asset) => asset.kind === "tag" && asset.visual.labelContent !== undefined,
		);
	}

	private hasNodeTagDecoration(
		frame: MindMapFrontendFrame,
		nodeId: string,
		markerId: string,
		label: string,
	): boolean {
		return frame.presentation.decorations.some(
			(decoration) =>
				decoration.kind === "marker" &&
				decoration.nodeId === nodeId &&
				decoration.markerId === markerId &&
				decoration.label === label,
		);
	}

	private hasAnyNodeTagDecoration(
		frame: MindMapFrontendFrame,
		nodeIds: readonly string[],
	): boolean {
		const tagAssetIds = new Set(this.getTagAssets(frame).map((asset) => asset.id));
		return frame.presentation.decorations.some(
			(decoration) =>
				decoration.kind === "marker" &&
				nodeIds.includes(decoration.nodeId) &&
				tagAssetIds.has(decoration.markerId),
		);
	}

	private isTagMarker(
		frame: MindMapFrontendFrame,
		decoration: MindMapDecoration,
	): boolean {
		return (
			decoration.kind === "marker" &&
			this.getTagAssets(frame).some((asset) => asset.id === decoration.markerId)
		);
	}

	private getDecorationKindLabel(kind: MindMapDecoration["kind"]): string {
		switch (kind) {
			case "marker":
				return this.t("frontend.decorations.marker");
			case "relationship":
				return this.t("frontend.decorations.relationship");
			case "boundary":
				return this.t("frontend.decorations.boundary");
			case "summary":
				return this.t("frontend.decorations.summary");
		}
	}

	private getDecorationDescription(
		frame: MindMapFrontendFrame,
		decoration: MindMapDecoration,
	): string {
		switch (decoration.kind) {
			case "marker":
				return decoration.label ?? this.getDecorationTargets(frame, decoration);
			case "relationship":
				return (
					decoration.label ??
					`${this.getNodeLabel(frame, decoration.fromNodeId)} → ${this.getNodeLabel(
						frame,
						decoration.toNodeId,
					)}`
				);
			case "boundary":
				return (
					decoration.label ??
					decoration.nodeIds
						.map((nodeId) => this.getNodeLabel(frame, nodeId))
						.join(", ")
				);
			case "summary":
				return decoration.text;
		}
	}

	private getDecorationTargets(
		frame: MindMapFrontendFrame,
		decoration: MindMapDecoration,
	): string {
		if (decoration.kind === "marker") {
			return this.getNodeLabel(frame, decoration.nodeId);
		}
		if (decoration.kind === "relationship") {
			return `${this.getNodeLabel(frame, decoration.fromNodeId)} → ${this.getNodeLabel(
				frame,
				decoration.toNodeId,
			)}`;
		}
		return decoration.nodeIds
			.map((nodeId) => this.getNodeLabel(frame, nodeId))
			.join(", ");
	}

	private getNodeLabel(frame: MindMapFrontendFrame, nodeId: string): string {
		if (frame.document.status !== "ready") {
			return nodeId;
		}
		return findMindMapNode(frame.document.document.root, nodeId)?.text ?? nodeId;
	}

	private updateNavigationControls(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const ready = frame.document.status === "ready";
		const controlsSignature = [
			this.translator.language,
			frame.document.status,
			ready ? frame.document.document.sourceRevision : "none",
			frame.interaction.focusRootNodeId ?? "none",
			String(frame.interaction.visibleDepthLimit ?? "all"),
			frame.interaction.primarySelectedNodeId ?? "none",
			String(frame.interaction.minimapVisible),
			frame.largeMapGuard?.protection.level ?? "none",
			String(frame.largeMapGuard?.fullMapConfirmed ?? false),
		].join("\u001e");
		if (controlsSignature === this.navigationControlsSignature) {
			return;
		}
		this.navigationControlsSignature = controlsSignature;

		elements.navigationSection.hidden = !ready;
		for (const button of elements.foldLevelButtons) {
			button.disabled = !ready;
		}
		if (!ready) {
			elements.focusBreadcrumbs.replaceChildren();
			elements.focusSelectedButton.disabled = true;
			elements.clearFocusButton.disabled = true;
			elements.visibleDepthSelect.disabled = true;
			elements.minimapToggle.disabled = true;
			return;
		}

		const root = frame.document.document.root;
		const projection = this.resolveFocusProjection(
			root,
			frame.interaction.focusRootNodeId,
			frame.interaction.visibleDepthLimit,
		);
		const primaryId = frame.interaction.primarySelectedNodeId;
		const primary =
			primaryId === null ? null : findMindMapNode(root, primaryId);
		elements.focusSelectedButton.disabled =
			primary === null || primary.id === root.id;
		elements.clearFocusButton.disabled =
			projection.focusRootNodeId === null;

		const breadcrumbChildren: Node[] = [];
		projection.breadcrumbs.forEach((breadcrumb, index) => {
			if (index > 0) {
				const separator = createElement(
					elements.focusBreadcrumbs.ownerDocument,
					"span",
					"obmind-focus-breadcrumb-separator",
				);
				separator.textContent = "›";
				separator.setAttribute("aria-hidden", "true");
				breadcrumbChildren.push(separator);
			}
			const button = createElement(
				elements.focusBreadcrumbs.ownerDocument,
				"button",
				"obmind-focus-breadcrumb",
			);
			button.type = "button";
			button.dataset.obmindFocusNodeId = breadcrumb.nodeId;
			button.textContent = breadcrumb.text;
			button.disabled =
				breadcrumb.nodeId === projection.root.id;
			button.title = this.t("frontend.navigation.focusBreadcrumb", {
				node: breadcrumb.text,
			});
			breadcrumbChildren.push(button);
		});
		elements.focusBreadcrumbs.replaceChildren(...breadcrumbChildren);

		updateToolbarSelect(
			elements.visibleDepthSelect,
			[
				{
					value: "all",
					label: this.getVisibleDepthAllLabel(frame),
				},
				...Array.from({ length: 6 }, (_, index) => ({
					value: String(index),
					label:
						index === 0
							? this.t("frontend.navigation.depthCurrent")
							: this.t("frontend.navigation.depthLevels", {
								count: this.translator.formatNumber(index),
							}),
				})),
			],
			frame.interaction.visibleDepthLimit === null
				? "all"
				: String(frame.interaction.visibleDepthLimit),
			this.getVisibleDepthAllLabel(frame),
		);
		elements.visibleDepthSelect.disabled = false;
		elements.minimapToggle.disabled = false;
		elements.minimapToggle.checked = frame.interaction.minimapVisible;
	}

	private updateLargeMapGuard(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const guard = frame.largeMapGuard;
		const visible =
			frame.document.status === "ready" &&
			guard !== null &&
			guard !== undefined &&
			guard.protection.requiresExplicitFullRender &&
			!guard.fullMapConfirmed;
		elements.largeMapNotice.hidden = !visible;
		if (!visible || guard === null || guard === undefined) {
			elements.largeMapMessage.textContent = "";
			elements.largeMapNotice.removeAttribute("aria-label");
			elements.largeMapShowAllButton.disabled = true;
			return;
		}

		const key =
			guard.protection.level === "guarded"
				? "frontend.largeMap.guarded"
				: "frontend.largeMap.warning";
		const message = this.t(key, {
			nodeCount: this.translator.formatNumber(
				guard.protection.nodeCount,
			),
			visibleNodeCount: this.translator.formatNumber(
				guard.protection.initialVisibleNodeCount,
			),
			hiddenNodeCount: this.translator.formatNumber(
				guard.protection.hiddenNodeCount,
			),
			depth: this.translator.formatNumber(
				guard.protection.initialVisibleDepthLimit ?? 0,
			),
		});
		elements.largeMapMessage.textContent = message;
		elements.largeMapNotice.setAttribute("aria-label", message);
		elements.largeMapShowAllButton.disabled = false;
	}

	private readonly handleNavigationClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const breadcrumb = target.closest<HTMLButtonElement>(
			"button[data-obmind-focus-node-id]",
		);
		if (breadcrumb !== null && !breadcrumb.disabled) {
			const frame = this.currentFrame;
			const nodeId = breadcrumb.dataset.obmindFocusNodeId;
			if (frame?.document.status === "ready" && nodeId !== undefined) {
				this.dispatch({
					type: "change-focus-root",
					nodeId:
						nodeId === frame.document.document.root.id
							? null
							: nodeId,
				});
			}
			return;
		}
		const foldButton = target.closest<HTMLButtonElement>(
			"button[data-obmind-fold-level]",
		);
		if (foldButton !== null) {
			const rawLevel = foldButton.dataset.obmindFoldLevel;
			const level =
				rawLevel === "all"
					? 0
					: rawLevel === "1" || rawLevel === "2" || rawLevel === "3"
						? Number(rawLevel)
						: undefined;
			if (level !== undefined) {
				this.dispatch({ type: "fold-to-level", level });
			}
			return;
		}
		const action = target.closest<HTMLButtonElement>(
			"button[data-obmind-navigation-action]",
		)?.dataset.obmindNavigationAction;
		if (action === "focus-selected") {
			const nodeId = this.currentFrame?.interaction.primarySelectedNodeId;
			if (nodeId !== null && nodeId !== undefined) {
				this.dispatch({ type: "change-focus-root", nodeId });
			}
		} else if (action === "clear-focus") {
			this.dispatch({ type: "change-focus-root", nodeId: null });
		}
	};

	private readonly handleVisibleDepthChange = (): void => {
		const value = this.elements?.visibleDepthSelect.value;
		if (value === undefined) {
			return;
		}
		const depth = value === "all" ? null : Number(value);
		if (depth !== null && (!Number.isSafeInteger(depth) || depth < 0)) {
			return;
		}
		if (
			depth === null &&
			this.currentFrame?.largeMapGuard?.protection
				.requiresExplicitFullRender === true &&
			this.currentFrame.largeMapGuard.fullMapConfirmed === false
		) {
			this.dispatch({ type: "show-full-large-map" });
			return;
		}
		this.dispatch({ type: "change-visible-depth", depth });
	};

	private getVisibleDepthAllLabel(frame: MindMapFrontendFrame): string {
		return frame.largeMapGuard?.protection.requiresExplicitFullRender ===
			true && frame.largeMapGuard.fullMapConfirmed === false
			? this.t("frontend.largeMap.showAll")
			: this.t("frontend.navigation.depthAll");
	}

	private readonly handleMinimapChange = (): void => {
		const visible = this.elements?.minimapToggle.checked;
		if (visible !== undefined) {
			this.dispatch({ type: "change-minimap-visibility", visible });
		}
	};

	private updateStyleLibraryEditor(frame: MindMapFrontendFrame): void {
		const container = this.elements?.styleEditor;
		const selected = frame.capabilities.styles.find(
			({ id }) => id === frame.presentation.theme.styleId,
		);
		if (container === undefined || selected === undefined) {
			this.styleEditorDraft = null;
			container?.replaceChildren();
			return;
		}
		this.styleEditorDraft = reconcileMindMapPresentationLibraryStyleDraftState(
			this.styleEditorDraft,
			selected.style,
		);
		const draftState = this.styleEditorDraft;
		const mutationInFlight = this.isPresentationLibraryEntryMutationInFlight(
			"style",
			selected.id,
		);
		const draftConflict = draftState.conflict;
		const signature = `${selected.id}:${String(selected.style.revision)}:${String(
			selected.editable,
		)}:${frame.language}:${String(mutationInFlight)}:${getPresentationLibraryDraftConflictSignature(
			draftConflict,
		)}`;
		if (container.dataset.obmindEditorSignature === signature) {
			return;
		}
		container.dataset.obmindEditorSignature = signature;
		const editor = createStyleLibraryEditor({
			ownerDocument: container.ownerDocument,
			language: frame.language,
			capability: selected,
			draft: draftState.draft,
			nodeShapes: frame.capabilities.nodeShapes,
			edgeRoutings: frame.capabilities.edgeRoutings,
			canDuplicate:
				frame.capabilities.presentationLibrary.duplicateRegisteredStyles &&
				!mutationInFlight &&
				draftConflict === null,
			canEdit:
				selected.editable &&
				frame.capabilities.presentationLibrary.editUserStyles &&
				!mutationInFlight,
			canDelete:
				selected.editable &&
				frame.capabilities.presentationLibrary.deleteUserStyles &&
				!mutationInFlight &&
				draftConflict === null,
			...(mutationInFlight
				? { unavailableMessage: this.t("frontend.library.savingStyle") }
				: {}),
		});
		if (draftConflict !== null) {
			applyPresentationLibraryDraftConflict(editor, draftConflict);
		}
		container.replaceChildren(editor);
	}

	private updatePaletteLibraryEditor(frame: MindMapFrontendFrame): void {
		const container = this.elements?.paletteEditor;
		const selected = frame.capabilities.palettes.find(
			({ id }) => id === frame.presentation.theme.paletteId,
		);
		if (container === undefined || selected === undefined) {
			this.paletteEditorDraft = null;
			container?.replaceChildren();
			return;
		}
		this.paletteEditorDraft = reconcileMindMapPresentationLibraryPaletteDraftState(
			this.paletteEditorDraft,
			selected.palette,
		);
		const draftState = this.paletteEditorDraft;
		const mutationInFlight = this.isPresentationLibraryEntryMutationInFlight(
			"palette",
			selected.id,
		);
		const draftConflict = draftState.conflict;
		const signature = `${selected.id}:${String(
			selected.palette.revision,
		)}:${String(selected.editable)}:${frame.language}:${String(
			mutationInFlight,
		)}:${getPresentationLibraryDraftConflictSignature(draftConflict)}`;
		if (container.dataset.obmindEditorSignature === signature) {
			return;
		}
		container.dataset.obmindEditorSignature = signature;
		const editor = createPaletteLibraryEditor({
			ownerDocument: container.ownerDocument,
			language: frame.language,
			capability: selected,
			draft: draftState.draft,
			colorHost: this.elements?.root ?? container,
			canDuplicate:
				frame.capabilities.presentationLibrary.duplicateRegisteredPalettes &&
				!mutationInFlight &&
				draftConflict === null,
			canEdit:
				selected.editable &&
				frame.capabilities.presentationLibrary.editUserPalettes &&
				!mutationInFlight,
			canDelete:
				selected.editable &&
				frame.capabilities.presentationLibrary.deleteUserPalettes &&
				!mutationInFlight &&
				draftConflict === null,
			...(mutationInFlight
				? { unavailableMessage: this.t("frontend.library.savingPalette") }
				: {}),
		});
		if (draftConflict !== null) {
			applyPresentationLibraryDraftConflict(editor, draftConflict);
		}
		container.replaceChildren(editor);
	}

	private updateAppearanceSelect(frame: MindMapFrontendFrame): void {
		const appearanceSelect = this.elements?.appearanceSelect;
		if (appearanceSelect === undefined) {
			return;
		}
		updateToolbarSelect(
			appearanceSelect,
			getAppearanceOptions(this.translator),
			frame.appearanceMode,
			this.t("frontend.appearance.system"),
		);
	}

	private updateLanguageSelect(language: ObMindLanguage): void {
		const languageSelect = this.elements?.languageSelect;
		if (languageSelect === undefined) {
			return;
		}
		updateToolbarSelect(
			languageSelect,
			[
				{
					value: "zh-CN",
					label: this.t("frontend.language.zhCN"),
				},
				{
					value: "zh-TW",
					label: this.t("frontend.language.zhTW"),
				},
				{ value: "en", label: this.t("frontend.language.en") },
				{ value: "ja", label: this.t("frontend.language.ja") },
			],
			language,
			this.t("frontend.language.zhCN"),
		);
	}

	private updateSearchIndex(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		if (frame.document.status !== "ready") {
			this.searchIndex = null;
			this.focusFilterResult = null;
			this.focusFilterOpen = false;
			elements.searchInput.disabled = true;
			elements.searchInput.value = "";
			elements.searchFilterButton.disabled = true;
			this.searchResultsOpen = false;
			this.renderSearchResults();
			this.renderFocusFilterPanel();
			return;
		}

		elements.searchInput.disabled = false;
		elements.searchFilterButton.disabled = false;
		if (
			this.searchIndex === null ||
			this.searchIndex.path !== frame.document.source.path ||
			this.searchIndex.sourceRevision !==
				frame.document.document.sourceRevision
		) {
			if (
				this.searchIndex !== null &&
				this.searchIndex.path !== frame.document.source.path
			) {
				this.focusFilter = createDefaultMindMapFocusFilter();
			}
			this.searchIndex = createMindMapDocumentSearchIndex(
				frame.document.document,
			);
			this.focusFilterResult = filterMindMapDocument(
				this.searchIndex,
				this.focusFilter,
			);
		}
		this.renderSearchResults();
		this.renderFocusFilterPanel();
	}

	private renderSearchResults(): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const query = elements.searchInput.value;
		const matches =
			this.searchIndex === null
				? []
				: searchMindMapDocument(this.searchIndex, query).slice(0, 30);
		const buttons = matches.map((match) => {
			const button = createElement(
				elements.searchResults.ownerDocument,
				"button",
				"obmind-search-result",
			);
			button.type = "button";
			button.dataset.obmindSearchNodeId = match.nodeId;
			button.setAttribute("role", "option");
			const text = createElement(
				button.ownerDocument,
				"span",
				"obmind-search-result-text",
			);
			text.textContent = match.text;
			const meta = createElement(
				button.ownerDocument,
				"span",
				"obmind-search-result-meta",
			);
			if (match.matchSource === "body" || match.matchSource === "both") {
				const badge = createElement(
					button.ownerDocument,
					"span",
					"obmind-search-result-badge",
				);
				badge.textContent = this.t(
					match.matchSource === "both"
						? "frontend.search.match-both"
						: "frontend.search.match-body",
				);
				meta.append(badge);
			}
			const line = createElement(
				button.ownerDocument,
				"span",
				"obmind-search-result-line",
			);
			line.textContent = this.t("frontend.search.line", {
				line: this.translator.formatNumber(match.source.line + 1),
			});
			meta.append(line);
			button.append(text, meta);
			return button;
		});
		elements.searchResults.replaceChildren(...buttons);
		elements.searchResults.hidden =
			!this.searchResultsOpen ||
			query.trim().length === 0 ||
			buttons.length === 0;
		elements.searchInput.setAttribute(
			"aria-expanded",
			elements.searchResults.hidden ? "false" : "true",
		);
	}

	private renderFocusFilterPanel(): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		renderMindMapFocusFilterPanel({
			button: elements.searchFilterButton,
			panel: elements.searchFilterPanel,
			open: this.focusFilterOpen,
			filter: this.focusFilter,
			result: this.focusFilterResult,
			translator: this.translator,
		});
	}

	private applyFocusFilter(nextFilter: MindMapFocusFilter): void {
		this.focusFilter = nextFilter;
		this.focusFilterResult =
			this.searchIndex === null
				? null
				: filterMindMapDocument(this.searchIndex, nextFilter);
		this.renderFocusFilterPanel();
		if (this.currentFrame !== null) {
			this.update(this.currentFrame);
		}
	}

	private readonly handleSearchFilterToggle = (event: MouseEvent): void => {
		event.preventDefault();
		event.stopPropagation();
		if (this.elements?.searchFilterButton.disabled) {
			return;
		}
		this.focusFilterOpen = !this.focusFilterOpen;
		if (this.focusFilterOpen) {
			this.searchResultsOpen = false;
			this.renderSearchResults();
		}
		this.renderFocusFilterPanel();
	};

	private readonly handleSearchFilterChange = (event: Event): void => {
		const nextFilter = parseMindMapFocusFilterChange(
			event.target,
			this.focusFilter,
		);
		if (nextFilter !== null) {
			this.applyFocusFilter(nextFilter);
		}
	};

	private readonly handleSearchFilterClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const clearButton = target.closest<HTMLButtonElement>(
			'button[data-obmind-filter-action="clear"]',
		);
		if (clearButton !== null) {
			event.preventDefault();
			this.applyFocusFilter(createDefaultMindMapFocusFilter());
		}
	};

	private readonly handleSearchInput = (): void => {
		this.focusFilterOpen = false;
		this.renderFocusFilterPanel();
		this.searchResultsOpen = true;
		this.renderSearchResults();
	};

	private readonly handleSearchFocus = (): void => {
		this.focusFilterOpen = false;
		this.renderFocusFilterPanel();
		this.searchResultsOpen = true;
		this.renderSearchResults();
	};

	private readonly handleSearchKeyDown = (event: KeyboardEvent): void => {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const firstResult =
			elements.searchResults.querySelector<HTMLButtonElement>(
				".obmind-search-result",
			);
		if (event.key === "Escape") {
			this.searchResultsOpen = false;
			this.renderSearchResults();
			event.preventDefault();
			return;
		}
		if (event.key === "ArrowDown" && firstResult !== null) {
			firstResult.focus();
			event.preventDefault();
			return;
		}
		if (event.key === "Enter" && firstResult !== null) {
			const nodeId = firstResult.dataset.obmindSearchNodeId;
			if (nodeId !== undefined) {
				this.revealSearchNode(nodeId);
				event.preventDefault();
			}
		}
	};

	private readonly handleSearchResultClick = (event: MouseEvent): void => {
		const target = event.target;
		if (
			target === null ||
			typeof (target as Element).closest !== "function"
		) {
			return;
		}
		const button = (target as Element).closest<HTMLButtonElement>(
			".obmind-search-result",
		);
		const nodeId = button?.dataset.obmindSearchNodeId;
		if (button === null || nodeId === undefined) {
			return;
		}
		this.revealSearchNode(nodeId);
	};

	private readonly handleSearchResultKeyDown = (
		event: KeyboardEvent,
	): void => {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const target = event.target;
		if (
			target === null ||
			typeof (target as Element).closest !== "function"
		) {
			return;
		}
		const results = Array.from(
			elements.searchResults.querySelectorAll<HTMLButtonElement>(
				".obmind-search-result",
			),
		);
		const currentButton = (target as Element).closest<HTMLButtonElement>(
			".obmind-search-result",
		);
		if (currentButton === null) {
			return;
		}
		const currentIndex = results.indexOf(currentButton);
		if (currentIndex < 0) {
			return;
		}
		if (event.key === "Escape") {
			this.searchResultsOpen = false;
			this.renderSearchResults();
			elements.searchInput.focus();
			elements.searchInput.select();
			event.preventDefault();
			return;
		}
		if (event.key === "ArrowDown") {
			results[Math.min(currentIndex + 1, results.length - 1)]?.focus();
			event.preventDefault();
			return;
		}
		if (event.key === "ArrowUp") {
			if (currentIndex === 0) {
				elements.searchInput.focus();
			} else {
				results[currentIndex - 1]?.focus();
			}
			event.preventDefault();
		}
	};

	private revealSearchNode(nodeId: string): void {
		this.searchResultsOpen = false;
		this.renderSearchResults();
		this.dispatch({ type: "reveal-node", nodeId });
	}

	private setDocumentActionsEnabled(enabled: boolean): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const wasEnabled = this.documentActionsEnabled;
		this.documentActionsEnabled = enabled;
		if (!enabled) {
			this.nodeAssetsControlsSignature = null;
			this.navigationControlsSignature = null;
		}

		elements.fitButton.disabled = !enabled;
		elements.expandButton.disabled = !enabled;
		elements.collapseButton.disabled = !enabled;
		elements.slideshowButton.disabled =
			!enabled ||
			(this.currentFrame?.slideshow !== undefined &&
				isMindMapSlideshowActive(this.currentFrame.slideshow));
		elements.undoButton.disabled = !enabled;
		elements.redoButton.disabled = !enabled;
		elements.largeMapShowAllButton.disabled = !enabled;
		elements.layoutSelect.disabled = !enabled;
		for (const control of Array.from(
			elements.layoutOptionsContainer.querySelectorAll<
				HTMLInputElement | HTMLSelectElement
			>("input, select"),
		)) {
			control.disabled = !enabled;
		}
		elements.fontFamilySelect.disabled = !enabled;
		elements.connectorWidthSelect.disabled = !enabled;
		elements.connectorProfileSelect.disabled = !enabled;
		if (!enabled) {
			elements.nodeAssetLabelInput.disabled = true;
			for (const control of Array.from(
				elements.nodeAssetsSection.querySelectorAll<
					HTMLButtonElement | HTMLInputElement
				>("button, input"),
			)) {
				control.disabled = true;
			}
			for (const control of Array.from(
				elements.decorationsSection.querySelectorAll<
					HTMLButtonElement | HTMLInputElement | HTMLSelectElement
				>("button, input, select"),
			)) {
				control.disabled = true;
			}
		} else if (!wasEnabled && this.currentFrame !== null) {
			this.updateNodeAssetControls(this.currentFrame);
			this.updateDecorationControls(this.currentFrame);
			this.updateNavigationControls(this.currentFrame);
		}
		for (const control of Object.values(
			elements.selectedFormattingControls,
		)) {
			control.disabled = !enabled;
		}
		if (enabled) {
			elements.selectedFormattingControls.pasteStyle.disabled =
				this.copiedNodeStyle === null;
		}
		elements.copyImageButton.disabled =
			!enabled || !this.isExportAvailable();
		elements.splitSyncButton.disabled = !enabled;
		for (const button of Array.from(
			elements.styleGrid.querySelectorAll("button"),
		)) {
			button.disabled = !enabled;
		}
		for (const button of Array.from(
			elements.paletteGrid.querySelectorAll("button"),
		)) {
			button.disabled = !enabled;
		}
		elements.directionSelect.disabled = !enabled;
		elements.exportButton.disabled =
			!enabled || !this.isExportAvailable();
		elements.exportButton.title = elements.exportButton.disabled
			? this.t("frontend.export.buttonDisabled")
			: this.t("frontend.export.button");
		if (!enabled) {
			for (const input of Object.values(elements.spacingInputs)) {
				input.disabled = true;
			}
		} else if (this.currentFrame !== null) {
			this.updatePresentationSelects(this.currentFrame);
			this.updateLargeMapGuard(this.currentFrame);
		}
	}

	private showBlockingStatus(message: string, details?: string): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}

		elements.rendererContainer.hidden = true;
		elements.largeMapNotice.hidden = true;
		elements.largeMapShowAllButton.disabled = true;
		elements.status.hidden = false;
		elements.status.textContent = message;
		elements.status.title = details ?? "";
		elements.status.classList.remove("obmind-status-note");
		elements.status.classList.add("obmind-status-blocking");
	}

	private showInformationalStatus(message: string, details?: string): void {
		const status = this.elements?.status;
		if (status === undefined) {
			return;
		}

		status.hidden = false;
		status.textContent = message;
		status.title = details ?? "";
		status.classList.remove("obmind-status-blocking");
		status.classList.add("obmind-status-note");
	}

	private dispatchPresentationLibraryCommand(
		command: MindMapPresentationLibraryCommand,
	): void {
		const target = getPresentationLibraryMutationTarget(command);
		if (target !== null) {
			this.presentationLibraryMutationInFlight = target;
			this.refreshPresentationLibraryEditor(target.entryKind);
		}
		this.dispatch(
			{ type: "manage-presentation-library", command },
			() => {
				if (
					target !== null &&
					this.presentationLibraryMutationInFlight?.entryKind ===
						target.entryKind &&
					this.presentationLibraryMutationInFlight.entryId === target.entryId
				) {
					this.presentationLibraryMutationInFlight = null;
					this.refreshPresentationLibraryEditor(target.entryKind);
				}
			},
		);
	}

	private isPresentationLibraryEntryMutationInFlight(
		entryKind: MindMapPresentationLibraryEntryKind,
		entryId: string,
	): boolean {
		return (
			this.presentationLibraryMutationInFlight?.entryKind === entryKind &&
			this.presentationLibraryMutationInFlight.entryId === entryId
		);
	}

	private refreshPresentationLibraryEditor(
		entryKind: MindMapPresentationLibraryEntryKind,
	): void {
		if (this.destroyed || this.currentFrame === null) {
			return;
		}
		if (entryKind === "style") {
			const container = this.elements?.styleEditor;
			if (container !== undefined) {
				delete container.dataset.obmindEditorSignature;
			}
			this.updateStyleLibraryEditor(this.currentFrame);
			return;
		}
		const container = this.elements?.paletteEditor;
		if (container !== undefined) {
			delete container.dataset.obmindEditorSignature;
		}
		this.updatePaletteLibraryEditor(this.currentFrame);
	}

	/**
	 * A stale library draft is never retried automatically. A revision mismatch
	 * preserves a dirty local draft behind an explicit reload action; a missing
	 * entry has no safe target to retain, so it falls back to the authoritative
	 * library selection.
	 */
	private recoverPresentationLibraryConflict(
		conflict: MindMapPresentationLibraryRevisionConflict,
	): void {
		const isStyle = conflict.entryKind === "style";
		if (
			this.isPresentationLibraryEntryMutationInFlight(
				conflict.entryKind,
				conflict.entryId,
			)
		) {
			this.presentationLibraryMutationInFlight = null;
		}

		if (
			conflict.reason === "revision-mismatch" &&
			this.preservePresentationLibraryDraftConflict(conflict)
		) {
			this.refreshPresentationLibraryEditor(conflict.entryKind);
				this.showInformationalStatus(
					this.t(
						isStyle
							? "frontend.library.conflictStylePreserved"
							: "frontend.library.conflictPalettePreserved",
					),
			);
			return;
		}

		if (isStyle) {
			this.styleEditorDraft = null;
			const container = this.elements?.styleEditor;
			if (container !== undefined) {
				delete container.dataset.obmindEditorSignature;
			}
		} else {
			this.paletteEditorDraft = null;
			const container = this.elements?.paletteEditor;
			if (container !== undefined) {
				delete container.dataset.obmindEditorSignature;
			}
		}

		if (this.currentFrame !== null) {
			if (isStyle) {
				this.updateStyleLibraryEditor(this.currentFrame);
			} else {
				this.updatePaletteLibraryEditor(this.currentFrame);
			}
		}

		this.showInformationalStatus(
			conflict.reason === "entry-missing"
				? this.t(
					isStyle
						? "frontend.library.styleRemoved"
						: "frontend.library.paletteRemoved",
				)
				: this.t(
					isStyle
						? "frontend.library.styleReloaded"
						: "frontend.library.paletteReloaded",
				),
		);
	}

	private preservePresentationLibraryDraftConflict(
		conflict: MindMapPresentationLibraryRevisionConflict,
	): boolean {
		if (conflict.actualRevision === null) {
			return false;
		}
		if (conflict.entryKind === "style") {
			const draftState = this.styleEditorDraft;
			if (
				draftState === null ||
				draftState.styleId !== conflict.entryId ||
				draftState.revision !== conflict.expectedRevision ||
				!draftState.isDirty
			) {
				return false;
			}
			this.styleEditorDraft = {
				...draftState,
				conflict: createMindMapPresentationLibraryDraftConflict(
					conflict.entryKind,
					conflict.entryId,
					draftState.revision,
					conflict.actualRevision,
				),
			};
			return true;
		}

		const draftState = this.paletteEditorDraft;
		if (
			draftState === null ||
			draftState.paletteId !== conflict.entryId ||
			draftState.revision !== conflict.expectedRevision ||
			!draftState.isDirty
		) {
			return false;
		}
		this.paletteEditorDraft = {
			...draftState,
			conflict: createMindMapPresentationLibraryDraftConflict(
				conflict.entryKind,
				conflict.entryId,
				draftState.revision,
				conflict.actualRevision,
			),
		};
		return true;
	}

	private reloadStyleLibraryDraft(): void {
		const frame = this.currentFrame;
		const selected = frame?.capabilities.styles.find(
			({ id }) => id === frame.presentation.theme.styleId,
		);
		const draftState = this.styleEditorDraft;
		if (
			frame === null ||
			selected === undefined ||
			draftState === null ||
			draftState.styleId !== selected.id ||
			draftState.conflict === null
		) {
			return;
		}
		this.styleEditorDraft =
			createMindMapPresentationLibraryStyleDraftState(selected.style);
		this.refreshPresentationLibraryEditor("style");
		this.showInformationalStatus(
			this.t("frontend.library.styleDraftDiscarded"),
		);
	}

	private reloadPaletteLibraryDraft(): void {
		const frame = this.currentFrame;
		const selected = frame?.capabilities.palettes.find(
			({ id }) => id === frame.presentation.theme.paletteId,
		);
		const draftState = this.paletteEditorDraft;
		if (
			frame === null ||
			selected === undefined ||
			draftState === null ||
			draftState.paletteId !== selected.id ||
			draftState.conflict === null
		) {
			return;
		}
		this.paletteEditorDraft =
			createMindMapPresentationLibraryPaletteDraftState(selected.palette);
		this.refreshPresentationLibraryEditor("palette");
		this.showInformationalStatus(
			this.t("frontend.library.paletteDraftDiscarded"),
		);
	}

	private hideStatus(): void {
		const status = this.elements?.status;
		if (status !== undefined) {
			status.hidden = true;
			status.title = "";
		}
	}

	private updatePresentationHistoryControls(
		frame: MindMapFrontendFrame,
	): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const availability = frame.presentationHistoryAvailability;
		const ready = frame.document.status === "ready";
		const undoAction = availability?.undoAction ?? null;
		const redoAction = availability?.redoAction ?? null;
		elements.presentationUndoButton.disabled =
			!ready || availability?.hasUndoEntry !== true;
		elements.presentationRedoButton.disabled =
			!ready || availability?.hasRedoEntry !== true;

		setLocalizedButtonLabel(
			elements.presentationUndoButton,
			undoAction === null
				? "frontend.presentationHistory.undo"
				: "frontend.presentationHistory.undoAction",
			this.translator,
			undoAction === null
				? undefined
				: {
						action: this.t(
							undoAction.translationKey,
							undoAction.values,
						),
					},
		);
		setLocalizedButtonLabel(
			elements.presentationRedoButton,
			redoAction === null
				? "frontend.presentationHistory.redo"
				: "frontend.presentationHistory.redoAction",
			this.translator,
			redoAction === null
				? undefined
				: {
						action: this.t(
							redoAction.translationKey,
							redoAction.values,
						),
					},
		);
	}

	/**
	 * Renders the saved-deck surface from a host-owned immutable projection.
	 * No optimistic local deck mutation occurs here: every edit waits for a
	 * fresh frame so a stale revision can never silently overwrite another tab.
	 */
	private updateAuthoredDeckControls(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const deckFrame = frame.authoredDecks;
		const readonly = isAuthoredDeckReadOnly(frame);
		const ready = frame.document.status === "ready";
		const enabled = ready && deckFrame !== undefined && !readonly;
		const decks = deckFrame?.decks ?? [];
		const deck = findAuthoredDeck(
			decks,
			deckFrame?.selectedDeckId ?? null,
		);
		const selectedSlide = findAuthoredDeckSlide(
			deck,
			deckFrame?.selectedSlideId ?? null,
		);
		const selectedNodeIds = [...frame.interaction.selectedNodeIds].sort();
		const controlsSignature = [
			this.translator.language,
			frame.document.status,
			String(readonly),
			String(deckFrame?.storeRevision ?? "none"),
			deckFrame?.selectedDeckId ?? "none",
			deckFrame?.selectedSlideId ?? "none",
			String(deckFrame?.history.hasUndoEntry ?? false),
			String(deckFrame?.history.hasRedoEntry ?? false),
			selectedNodeIds.join("\u001f"),
			String(
				deck === null
					? false
					: hasMindMapAuthoredDeckExportCapability(frame, deck),
			),
		].join("\u001e");
		if (controlsSignature === this.authoredDeckControlsSignature) {
			return;
		}
		this.authoredDeckControlsSignature = controlsSignature;

		elements.sidebarPanels.deck.classList.toggle(
			"obmind-deck-unavailable-panel",
			deckFrame === undefined,
		);
		elements.deckUnavailable.hidden = deckFrame !== undefined;
		updateToolbarSelect(
			elements.deckSelector,
			decks.map((candidate) => ({
				value: candidate.id,
				label: candidate.title || this.t("frontend.deck.untitled"),
			})),
			deck?.id ?? "",
			this.t("frontend.deck.untitled"),
		);
		elements.deckSelector.disabled = !enabled || decks.length === 0;
		elements.deckTitleInput.value = deck?.title ?? "";
		elements.deckTitleInput.disabled = !enabled || deck === null;
		elements.deckCreateButton.disabled = !enabled;
		elements.deckDeleteButton.disabled = !enabled || deck === null;
		elements.deckUndoButton.disabled =
			!enabled || deck === null || deckFrame?.history.hasUndoEntry !== true;
		elements.deckRedoButton.disabled =
			!enabled || deck === null || deckFrame?.history.hasRedoEntry !== true;
		elements.deckAutoTopicsButton.disabled = !enabled || deck === null;
		elements.deckAutoBranchesButton.disabled = !enabled || deck === null;
		elements.deckAddOverviewButton.disabled = !enabled || deck === null;
		elements.deckAddTopicButton.disabled =
			!enabled || deck === null || selectedNodeIds.length === 0;
		elements.deckAddBranchButton.disabled =
			!enabled || deck === null || selectedNodeIds.length === 0;
		elements.deckAddSelectionButton.disabled =
			!enabled || deck === null || selectedNodeIds.length === 0;
			elements.deckExportButton.disabled =
				!enabled ||
				deck === null ||
				!hasMindMapAuthoredDeckExportCapability(frame, deck);

		renderAuthoredDeckSlideList(
			elements.deckSlideList,
			deck,
			selectedSlide?.id ?? null,
			enabled,
			this.translator,
			this.renderIcon,
		);
		renderAuthoredDeckEditor(
			elements.deckEditor,
			selectedSlide,
			enabled,
			this.translator,
		);
		updateAuthoredDeckSettings(
			elements.deckSettings,
			deck,
			enabled,
			this.translator,
		);
	}

	/**
	 * Keeps the optional saved-deck export dialog driven by host progress. The
	 * dialog never captures a scene or downloads bytes itself; this boundary is
	 * deliberately small so a future frontend can replace it without changing
	 * the deck/export host protocol.
	 */
	private updateAuthoredDeckExport(frame: MindMapFrontendFrame): void {
		const modal = this.authoredDeckExportModal;
		if (modal === null) {
			return;
		}
		const deckId = frame.authoredDecks?.selectedDeckId ?? null;
		const exportFrame = frame.authoredDeckExport;
		if (
			frame.document.status !== "ready" ||
			deckId !== modal.deckId ||
			exportFrame === undefined
		) {
			if (modal.isBusy() && deckId === modal.deckId) {
				this.dispatch({
					type: "cancel-authored-deck-export",
					deckId: modal.deckId,
				});
			}
			this.closeAuthoredDeckExportModal();
			return;
		}
		modal.update(exportFrame);
	}

	private openAuthoredDeckExportModal(
		deck: MindMapAuthoredDeck,
	): void {
		const frame = this.currentFrame;
		const elements = this.elements;
		const exportFrame = frame?.authoredDeckExport;
		if (
			frame?.document.status !== "ready" ||
			elements === null ||
			exportFrame === undefined ||
			!hasMindMapAuthoredDeckExportCapability(frame)
		) {
			return;
		}
		if (this.authoredDeckExportModal !== null) {
			this.authoredDeckExportModal.focus();
			return;
		}
		let modal: BasicMindMapDeckExportModal;
		modal = new BasicMindMapDeckExportModal({
			container: elements.root,
			language: this.translator.language,
			deckId: deck.id,
			defaultFileName: deck.title,
			capabilities: exportFrame.capabilities,
			progress: exportFrame.progress,
			onRequest: (request) => {
				this.dispatch({
					type: "request-authored-deck-export",
					deckId: request.deckId,
					format: request.format,
					fileName: request.fileName,
					framesPerSecond: request.framesPerSecond,
				});
			},
			onRequestClose: () => {
				if (modal.isBusy()) {
					this.dispatch({
						type: "cancel-authored-deck-export",
						deckId: modal.deckId,
					});
				}
				this.closeAuthoredDeckExportModal();
			},
		});
		this.authoredDeckExportModal = modal;
		modal.mount();
		modal.update(exportFrame);
	}

	private closeAuthoredDeckExportModal(): void {
		const modal = this.authoredDeckExportModal;
		this.authoredDeckExportModal = null;
		modal?.destroy();
	}

	private getAuthoredDeckAuthoringContext(): {
		readonly frame: MindMapFrontendFrame;
		readonly deck: MindMapAuthoredDeck;
		readonly expectedStoreRevision: number;
	} | null {
		const frame = this.currentFrame;
		if (
			frame?.document.status !== "ready" ||
			frame.authoredDecks === undefined ||
			isAuthoredDeckReadOnly(frame)
		) {
			return null;
		}
		const deck = findAuthoredDeck(
			frame.authoredDecks.decks,
			frame.authoredDecks.selectedDeckId,
		);
		return deck === null
			? null
			: {
					frame,
					deck,
					expectedStoreRevision: frame.authoredDecks.storeRevision,
				};
	}

	private readonly handleDeckSelectorChange = (): void => {
		const frame = this.currentFrame;
		const deckId = this.elements?.deckSelector.value;
		if (
			frame?.authoredDecks === undefined ||
			frame.document.status !== "ready" ||
			deckId === undefined ||
			isAuthoredDeckReadOnly(frame)
		) {
			return;
		}
		this.dispatch({
			type: "select-authored-deck",
			deckId: deckId || null,
		});
	};

	private readonly handleDeckTitleChange = (): void => {
		const context = this.getAuthoredDeckAuthoringContext();
		const title = this.elements?.deckTitleInput.value;
		if (context === null || title === undefined || title === context.deck.title) {
			return;
		}
		this.dispatch({
			type: "rename-authored-deck",
			expectedStoreRevision: context.expectedStoreRevision,
			deckId: context.deck.id,
			expectedDeckRevision: context.deck.revision,
			title,
		});
	};

	private readonly handleDeckClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const action = target.closest<HTMLElement>("[data-obmind-deck-action]")
			?.dataset.obmindDeckAction;
		if (action === undefined) {
			return;
		}
		const frame = this.currentFrame;
		if (
			frame?.document.status !== "ready" ||
			frame.authoredDecks === undefined ||
			isAuthoredDeckReadOnly(frame)
		) {
			return;
		}
		const deck = findAuthoredDeck(
			frame.authoredDecks.decks,
			frame.authoredDecks.selectedDeckId,
		);
		const expectedStoreRevision = frame.authoredDecks.storeRevision;
		if (action === "create") {
			this.dispatch({
				type: "create-authored-deck",
				expectedStoreRevision,
				title: this.t("frontend.deck.untitled"),
			});
			return;
		}
		if (deck === null) {
			return;
		}
		const slideId = target.closest<HTMLElement>("[data-obmind-deck-slide-id]")
			?.dataset.obmindDeckSlideId;
		const slide =
			slideId === undefined ? null : findAuthoredDeckSlide(deck, slideId);
		switch (action) {
			case "delete":
				this.dispatch({
					type: "delete-authored-deck",
					expectedStoreRevision,
					deckId: deck.id,
					expectedDeckRevision: deck.revision,
				});
				return;
			case "export":
				this.openAuthoredDeckExportModal(deck);
				return;
			case "undo":
				this.dispatch({
					type: "authored-deck-history",
					expectedStoreRevision,
					deckId: deck.id,
					direction: "undo",
				});
				return;
			case "redo":
				this.dispatch({
					type: "authored-deck-history",
					expectedStoreRevision,
					deckId: deck.id,
					direction: "redo",
				});
				return;
			case "generate-topics":
			case "generate-branches":
				this.dispatch({
					type: "generate-authored-deck-slides",
					expectedStoreRevision,
					deckId: deck.id,
					expectedDeckRevision: deck.revision,
					kind: action === "generate-topics" ? "topic" : "branch",
				});
				return;
			case "add-overview":
				this.dispatch({
					type: "add-authored-deck-slide",
					expectedStoreRevision,
					deckId: deck.id,
					expectedDeckRevision: deck.revision,
					kind: "overview",
					targetNodeIds: [],
				});
				return;
			case "add-topic":
			case "add-branch":
			case "add-selection": {
				const targetNodeIds = [...frame.interaction.selectedNodeIds].sort();
				if (targetNodeIds.length === 0) {
					this.showInformationalStatus(
						this.t("frontend.deck.selectionRequired"),
					);
					return;
				}
				this.dispatch({
					type: "add-authored-deck-slide",
					expectedStoreRevision,
					deckId: deck.id,
					expectedDeckRevision: deck.revision,
					kind:
						action === "add-topic"
							? "topic"
							: action === "add-branch"
								? "branch"
								: "selection",
					targetNodeIds,
				});
				return;
			}
			case "select-slide":
				if (slide !== null) {
					this.dispatch({
						type: "select-authored-deck-slide",
						deckId: deck.id,
						slideId: slide.id,
					});
				}
				return;
			case "play":
				if (slide !== null) {
					this.dispatch({
						type: "play-authored-deck-slide",
						deckId: deck.id,
						slideId: slide.id,
					});
				}
				return;
			case "duplicate":
				if (slide !== null) {
					this.dispatch({
						type: "duplicate-authored-deck-slide",
						expectedStoreRevision,
						deckId: deck.id,
						slideId: slide.id,
						expectedDeckRevision: deck.revision,
						expectedSlideRevision: slide.revision,
					});
				}
				return;
			case "move-up":
			case "move-down":
				if (slide !== null) {
					const slideIndex = deck.slides.findIndex(
						(candidate) => candidate.id === slide.id,
					);
					const destinationIndex =
						action === "move-up" ? slideIndex - 1 : slideIndex + 1;
					if (
						slideIndex >= 0 &&
						destinationIndex >= 0 &&
						destinationIndex < deck.slides.length
					) {
						this.dispatch({
							type: "reorder-authored-deck-slide",
							expectedStoreRevision,
							deckId: deck.id,
							slideId: slide.id,
							expectedDeckRevision: deck.revision,
							destinationIndex,
						});
					}
				}
				return;
			case "delete-slide":
				if (slide !== null) {
					this.dispatch({
						type: "delete-authored-deck-slide",
						expectedStoreRevision,
						deckId: deck.id,
						slideId: slide.id,
						expectedDeckRevision: deck.revision,
						expectedSlideRevision: slide.revision,
					});
				}
				return;
			default:
				return;
		}
	};

	private readonly handleDeckChange = (event: Event): void => {
		const target = event.target;
		if (!(target instanceof HTMLInputElement) &&
			!(target instanceof HTMLSelectElement) &&
			!(target instanceof HTMLTextAreaElement)) {
			return;
		}
		if (
			target.dataset.obmindDeckSelector === "true" ||
			target.dataset.obmindDeckTitle === "true"
		) {
			return;
		}
		const context = this.getAuthoredDeckAuthoringContext();
		if (context === null) {
			return;
		}
		const setting = target.dataset.obmindDeckSetting;
		if (setting !== undefined) {
			const patch = getAuthoredDeckSettingsPatch(setting, target.value);
			if (patch !== null) {
				this.dispatch({
					type: "update-authored-deck-settings",
					expectedStoreRevision: context.expectedStoreRevision,
					deckId: context.deck.id,
					expectedDeckRevision: context.deck.revision,
					patch,
				});
			}
			return;
		}
		const field = target.dataset.obmindDeckSlideField;
		if (field === undefined) {
			return;
		}
		const slideId = target.closest<HTMLElement>("[data-obmind-deck-slide-id]")
			?.dataset.obmindDeckSlideId;
		const slide =
			slideId === undefined
				? null
				: findAuthoredDeckSlide(context.deck, slideId);
		if (slide === null) {
			return;
		}
		const patch = this.createAuthoredDeckSlidePatch(field, target, slide);
		if (patch === null) {
			return;
		}
		this.dispatch({
			type: "update-authored-deck-slide",
			expectedStoreRevision: context.expectedStoreRevision,
			deckId: context.deck.id,
			slideId: slide.id,
			expectedDeckRevision: context.deck.revision,
			expectedSlideRevision: slide.revision,
			patch,
		});
	};

	private createAuthoredDeckSlidePatch(
		field: string,
		target: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
		slide: MindMapAuthoredDeckSlide,
	): MindMapAuthoredDeckSlidePatch | null {
		switch (field) {
			case "title":
				return target.value === slide.title ? null : { title: target.value };
			case "notes":
				return target.value === slide.notes ? null : { notes: target.value };
			case "kind": {
				if (!isAuthoredDeckSlideKind(target.value) || target.value === slide.kind) {
					return null;
				}
				const targetNodeIds = getAuthoredDeckSlideTargetNodeIds(
					target.value,
					slide,
					this.currentFrame,
				);
				if (target.value !== "overview" && targetNodeIds.length === 0) {
					this.showInformationalStatus(
						this.t("frontend.deck.selectionRequired"),
					);
					return null;
				}
				return { kind: target.value, targetNodeIds };
			}
			case "visible-depth": {
				const visibleDepth = parseAuthoredDeckNullableInteger(target.value);
				return visibleDepth === null && target.value.trim() !== ""
					? null
					: visibleDepth === slide.visibleDepth
						? null
						: { visibleDepth };
			}
			case "ancestor-context": {
				const ancestorContextDepth = parseAuthoredDeckNonNegativeInteger(
					target.value,
				);
				return ancestorContextDepth === null ||
					ancestorContextDepth === slide.ancestorContextDepth
					? null
					: { ancestorContextDepth };
			}
			case "reveal-mode":
			case "reveal-initial-depth":
			case "reveal-step": {
				const reveal = readAuthoredDeckRevealDraft(
					this.elements?.deckEditor ?? null,
					slide,
				);
				return reveal === null || authoredDeckRevealEquals(reveal, slide.progressiveReveal)
					? null
					: { progressiveReveal: reveal };
			}
			case "camera-padding": {
				const padding = parseAuthoredDeckNonNegativeNumber(target.value);
				return padding === null || padding === slide.camera.padding
					? null
					: { camera: { ...slide.camera, padding } };
			}
			case "camera-alignment": {
				if (!isAuthoredDeckCameraAlignment(target.value)) {
					return null;
				}
				return target.value === slide.camera.alignment
					? null
					: { camera: { ...slide.camera, alignment: target.value } };
			}
			case "duration": {
				const durationMs = parseAuthoredDeckDurationMs(target.value);
				return durationMs === undefined || durationMs === slide.durationMs
					? null
					: { durationMs };
			}
			default:
				return null;
		}
	}

	private readonly handleDeckSlideDragStart = (event: DragEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const context = this.getAuthoredDeckAuthoringContext();
		const slideId = target.closest<HTMLElement>("[data-obmind-deck-slide-id]")
			?.dataset.obmindDeckSlideId;
		const slide =
			context === null || slideId === undefined
				? null
				: findAuthoredDeckSlide(context.deck, slideId);
		if (context === null || slide === null) {
			event.preventDefault();
			return;
		}
	this.activeDeckSlideDrag = {
		deckId: context.deck.id,
		slideId: slide.id,
		expectedStoreRevision: context.expectedStoreRevision,
		expectedDeckRevision: context.deck.revision,
	};
	const dataTransfer = event.dataTransfer;
	if (dataTransfer !== null && dataTransfer !== undefined) {
		dataTransfer.setData("text/plain", slide.id);
		dataTransfer.effectAllowed = "move";
	}
		target.closest<HTMLElement>("[data-obmind-deck-slide-id]")?.classList.add(
			"obmind-deck-slide-dragging",
		);
	};

	private readonly handleDeckSlideDragOver = (event: DragEvent): void => {
		const active = this.activeDeckSlideDrag;
		const target = event.target;
		if (active === null || !(target instanceof Element)) {
			return;
		}
		const card = target.closest<HTMLElement>("[data-obmind-deck-slide-id]");
		if (
			card === null ||
			card.dataset.obmindDeckId !== active.deckId ||
			card.dataset.obmindDeckSlideId === active.slideId
		) {
			return;
		}
		event.preventDefault();
		event.dataTransfer?.setData("text/plain", active.slideId);
		this.elements?.deckSlideList
			.querySelectorAll(".obmind-deck-slide-drop-target")
			.forEach((element) => element.classList.remove("obmind-deck-slide-drop-target"));
		card.classList.add("obmind-deck-slide-drop-target");
	};

	private readonly handleDeckSlideDrop = (event: DragEvent): void => {
		const active = this.activeDeckSlideDrag;
		const target = event.target;
		if (active === null || !(target instanceof Element)) {
			return;
		}
		const context = this.getAuthoredDeckAuthoringContext();
		const destinationSlideId = target.closest<HTMLElement>(
			"[data-obmind-deck-slide-id]",
		)?.dataset.obmindDeckSlideId;
		if (
			context === null ||
			context.deck.id !== active.deckId ||
			destinationSlideId === undefined
		) {
			return;
		}
		const destinationIndex = getAuthoredDeckDropDestinationIndex(
			context.deck.slides,
			active.slideId,
			destinationSlideId,
		);
		if (destinationIndex === null) {
			return;
		}
		event.preventDefault();
		this.dispatch({
			type: "reorder-authored-deck-slide",
			expectedStoreRevision: active.expectedStoreRevision,
			deckId: context.deck.id,
			slideId: active.slideId,
			expectedDeckRevision: active.expectedDeckRevision,
			destinationIndex,
		});
		this.clearDeckSlideDragState();
	};

	private readonly handleDeckSlideDragEnd = (): void => {
		this.clearDeckSlideDragState();
	};

	private clearDeckSlideDragState(): void {
		this.activeDeckSlideDrag = null;
		this.elements?.deckSlideList
			.querySelectorAll(
				".obmind-deck-slide-dragging, .obmind-deck-slide-drop-target",
			)
			.forEach((element) => {
				element.classList.remove(
					"obmind-deck-slide-dragging",
					"obmind-deck-slide-drop-target",
				);
			});
	}

	/**
	 * Keeps the temporary presentation chrome independent from the normal
	 * toolbar. The host owns the route/session; this layer only reflects its
	 * immutable state and emits semantic controls.
	 */
	private updateSlideshowControls(frame: MindMapFrontendFrame): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const slideshow = frame.slideshow;
		const presenter = getVisibleMindMapSlideshowPresenter(frame.presenter);
		const speaker = presenter?.speaker;
		const status = speaker?.status ?? slideshow?.status ?? "inactive";
		const visible = status !== "inactive";
		const active =
			speaker !== undefined
				? isMindMapSlideshowSpeakerActive(speaker)
				: slideshow !== undefined && isMindMapSlideshowActive(slideshow);
		const stale = status === "stale";
		const ready = frame.document.status === "ready";
		const progress =
			speaker?.plan !== null && speaker?.plan !== undefined
				? {
						current: Math.min(
							speaker.currentStepIndex + 1,
							speaker.plan.steps.length,
						),
						total: speaker.plan.steps.length,
					}
				: slideshow === undefined
					? { current: 0, total: 0 }
					: getMindMapSlideshowProgress(slideshow);

		elements.root.classList.toggle("obmind-slideshow-active", active);
		elements.root.classList.toggle("obmind-slideshow-stale", stale);
		elements.root.classList.toggle(
			"obmind-presenter-active",
			presenter !== undefined && active,
		);
		elements.root.classList.toggle(
			"obmind-presenter-fullscreen",
			presenter?.fullscreen === true,
		);
		elements.presentationDock.hidden = !visible;
		elements.slideshowControls.hidden = !visible;
		elements.slideshowButton.disabled =
			!ready || (active && status !== "finished") || stale;
		// During a temporary presentation the dedicated navigation controls are
		// the only available chrome. Keeping the regular top bar inert avoids
		// an invisible fullscreen toolbar (or its Fit action) in the tab order.
		// An export dialog owns the same two attributes while it is open, so a
		// progress frame must not accidentally re-expose that modal's background.
		if (this.exportModal === null && this.authoredDeckExportModal === null) {
			elements.topbar.inert = active || stale;
			elements.topbar.setAttribute("aria-hidden", String(active || stale));
		}
		// The sidebar's open state is part of the tab chrome captured before a
		// temporary presentation. Keep it stable throughout playback so exiting
		// returns to precisely the same chrome state without persisting anything.
		elements.sidebarToggle.disabled = active || stale;
		elements.slideshowProgress.textContent =
			progress.total > 0
				? this.t("frontend.slideshow.progress", {
						current: progress.current,
						total: progress.total,
				  })
				: "";
		elements.slideshowProgress.setAttribute(
			"aria-label",
			this.t("frontend.slideshow.progressAria", {
				current: progress.current,
				total: progress.total,
			}),
		);
		elements.slideshowStatus.hidden = !stale;
		if (stale) {
			elements.slideshowStatus.textContent = this.t(
				"frontend.slideshow.stale",
			);
		} else {
			elements.slideshowStatus.textContent = "";
		}

		const canNavigate = active && !stale && progress.total > 0;
		const sidebarOpen = elements.root.classList.contains(
			"obmind-sidebar-open",
		);
		// `pointer-events: none` alone does not remove controls from the tab
		// sequence. Keep an already-open sidebar inert throughout the read-only
		// route, then restore its prior open-state accessibility on exit.
		elements.sidebar.inert = !sidebarOpen || active || stale;
		elements.sidebar.setAttribute(
			"aria-hidden",
			String(!sidebarOpen || active || stale),
		);
		elements.slideshowFirstButton.disabled =
			!canNavigate || progress.current <= 1;
		elements.slideshowPreviousButton.disabled =
			!canNavigate || progress.current <= 1;
		elements.slideshowNextButton.disabled =
			!canNavigate || progress.current >= progress.total;
		elements.slideshowLastButton.disabled =
			!canNavigate || progress.current >= progress.total;
		const quickStrategy = presenter?.quickRouteStrategy ?? null;
		elements.slideshowRouteStrategyButton.hidden =
			!canNavigate || quickStrategy === null;
		if (quickStrategy !== null) {
			const isProgressive = quickStrategy === "progressive-build";
			const strategyIcon = isProgressive ? "layers" : "git-branch";
			const strategyLabelKey = isProgressive
				? "frontend.slideshow.routeStrategy.progressiveBuild"
				: "frontend.slideshow.routeStrategy.branchTour";
			if (
				elements.slideshowRouteStrategyButton.dataset.obmindIconId !==
				strategyIcon
			) {
				elements.slideshowRouteStrategyButton.replaceChildren();
				this.renderIcon(
					elements.slideshowRouteStrategyButton,
					strategyIcon,
				);
				elements.slideshowRouteStrategyButton.dataset.obmindIconId =
					strategyIcon;
			}
			elements.slideshowRouteStrategyButton.setAttribute(
				"aria-pressed",
				String(isProgressive),
			);
			elements.slideshowRouteStrategyButton.classList.toggle(
				"obmind-slideshow-strategy-active",
				isProgressive,
			);
			setLocalizedButtonLabel(
				elements.slideshowRouteStrategyButton,
				strategyLabelKey,
				this.translator,
			);
		}
		elements.slideshowRecenterButton.hidden = !active || stale;
		elements.slideshowRecenterButton.disabled = !canNavigate;
		elements.slideshowRestartButton.hidden =
			!stale && status !== "finished";
		elements.slideshowRestartButton.disabled = !ready;
		elements.slideshowExitButton.disabled =
			!visible;
		this.updateSlideshowBreadcrumb(
			active && !stale
				? (presenter?.breadcrumbs ??
					resolveSlideshowStepBreadcrumbTitles(
						frame,
						slideshow === undefined
							? null
							: getMindMapSlideshowCurrentStep(slideshow),
					))
				: [],
		);
		elements.searchInput.disabled = !ready || active || stale;
		elements.searchFilterButton.disabled = !ready || active || stale;
		if (active || stale) {
			this.searchResultsOpen = false;
			this.focusFilterOpen = false;
			this.renderSearchResults();
			this.renderFocusFilterPanel();
			this.closeShortcutsHelp();
		}

		// Presentation is deliberately read-only. Canvas navigation remains the
		// renderer's responsibility, while authoring controls are unavailable.
		elements.expandButton.disabled =
			!ready || active || stale;
		elements.collapseButton.disabled =
			!ready || active || stale;
		elements.copyImageButton.disabled =
			!ready || active || stale || !this.isExportAvailable();
		elements.splitSyncButton.disabled =
			!ready || active || stale;
		elements.fitButton.disabled = !ready || active || stale;
		elements.undoButton.disabled =
			!ready || active || stale || !frame.topicCommandAvailability.hasUndoEntry;
		elements.redoButton.disabled =
			!ready || active || stale || !frame.topicCommandAvailability.hasRedoEntry;
		elements.presentationUndoButton.disabled =
			!ready || active || stale || frame.presentationHistoryAvailability?.hasUndoEntry !== true;
		elements.presentationRedoButton.disabled =
			!ready || active || stale || frame.presentationHistoryAvailability?.hasRedoEntry !== true;
		elements.exportButton.disabled =
			!ready || active || stale || !this.isExportAvailable();
		this.updatePresenterControls(frame, presenter, progress);
	}

	/**
	 * Renders the optional full presenter surface. All controls are semantic:
	 * fullscreen, speaker timers, pointers, and panel selection are supplied by
	 * the next host frame rather than treated as mutable DOM state here.
	 */
	private updatePresenterControls(
		frame: MindMapFrontendFrame,
		presenter: MindMapSlideshowPresenterFrame | null,
		progress: { readonly current: number; readonly total: number },
	): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const speaker = presenter?.speaker;
		const visible = presenter !== null && speaker !== undefined;
		const active = speaker !== undefined && isMindMapSlideshowSpeakerActive(speaker);
		const stale = speaker?.status === "stale";
		this.updatePresenterStage(presenter);
		elements.root.classList.toggle(
			"obmind-presenter-laser-active",
			visible && speaker?.laserPointer.enabled === true,
		);
		elements.presenterControls.hidden = !visible;
		elements.presenterOverlay.hidden = !visible;
		if (!visible || speaker === undefined || presenter === null) {
			elements.presenterSpeakerPanel.hidden = true;
			elements.presenterOutlinePanel.hidden = true;
			elements.presenterHelpPanel.hidden = true;
			elements.presenterBlackout.hidden = true;
			elements.presenterSpotlight.hidden = true;
			elements.presenterSpotlightSizeControl.hidden = true;
			elements.presenterLaserPointer.hidden = true;
			elements.presenterOutlineList.replaceChildren();
			return;
		}

		const canControl = active && !stale;
		const canNavigate = canControl && progress.total > 0;
		const paused = speaker.status === "paused";
		const finished = speaker.status === "finished";
		const autoPlaying = speaker.autoPlay.enabled;
		const spotlightEnabled = speaker.spotlight.enabled;
		const laserEnabled = speaker.laserPointer.enabled;
		const panel = presenter.panel;
		elements.presenterPauseButton.dataset.obmindPresenterControl = paused
			? "resume"
			: "pause";

		elements.presenterControls.setAttribute(
			"aria-hidden",
			String(!visible),
		);
		setPresenterButtonState(
			elements.presenterPauseButton,
			paused ? "play" : "pause",
			paused ? "frontend.presenter.resume" : "frontend.presenter.pause",
			this.renderIcon,
			this.translator,
			!canControl || finished,
			paused,
		);
		setPresenterButtonState(
			elements.presenterAutoPlayButton,
			"timer",
			autoPlaying
				? "frontend.presenter.autoPlay.disable"
				: "frontend.presenter.autoPlay.enable",
			this.renderIcon,
			this.translator,
			!canControl,
			autoPlaying,
		);
		setPresenterButtonState(
			elements.presenterFullscreenButton,
			presenter.fullscreen ? "minimize" : "maximize",
			presenter.fullscreen
				? "frontend.presenter.fullscreen.exit"
				: "frontend.presenter.fullscreen.enter",
			this.renderIcon,
			this.translator,
			!canControl,
			presenter.fullscreen,
		);
		setPresenterButtonState(
			elements.presenterBlackoutButton,
			"eye-off",
			"frontend.presenter.blackout",
			this.renderIcon,
			this.translator,
			!canControl,
			speaker.blackout,
		);
		setPresenterButtonState(
			elements.presenterSpotlightButton,
			"crosshair",
			"frontend.presenter.spotlight",
			this.renderIcon,
			this.translator,
			!canControl,
			spotlightEnabled,
		);
		const showSpotlightSize = canControl && spotlightEnabled;
		const spotlightRadius = clampMindMapSlideshowSpotlightRadius(
			presenter.visuals.spotlightRadiusPx,
		);
		elements.presenterSpotlightSizeControl.hidden = !showSpotlightSize;
		elements.presenterSpotlightSlider.disabled = !showSpotlightSize;
		elements.presenterSpotlightSlider.value = String(spotlightRadius);
		elements.presenterSpotlightValue.textContent = `${String(spotlightRadius)}px`;
		setPresenterButtonState(
			elements.presenterLaserPointerButton,
			"pointer",
			"frontend.presenter.laserPointer",
			this.renderIcon,
			this.translator,
			!canControl,
			laserEnabled,
		);
		const hasCurrentNotes =
			presenter.hasCurrentPageNotes ??
			(presenter.currentPage?.notes.trim().length ?? 0) > 0;
		elements.presenterSpeakerButton.classList.toggle(
			"obmind-presenter-has-notes",
			hasCurrentNotes && panel !== "speaker",
		);
		setPresenterButtonState(
			elements.presenterSpeakerButton,
			"panel-right",
			"frontend.presenter.speaker",
			this.renderIcon,
			this.translator,
			!canControl,
			panel === "speaker",
		);
		setPresenterButtonState(
			elements.presenterOutlineButton,
			"list",
			"frontend.presenter.outline",
			this.renderIcon,
			this.translator,
			!canControl,
			panel === "outline",
		);
		setPresenterButtonState(
			elements.presenterHelpButton,
			"help-circle",
			"frontend.presenter.help",
			this.renderIcon,
			this.translator,
			!canControl,
			panel === "help",
		);

		elements.presenterSpeakerPanel.hidden = panel !== "speaker";
		elements.presenterOutlinePanel.hidden = panel !== "outline";
		elements.presenterHelpPanel.hidden = panel !== "help";
		setPresenterPageContent(
			elements.presenterCurrentTitle,
			elements.presenterCurrentNotes,
			presenter.currentPage,
			this.translator,
		);
		setPresenterPageContent(
			elements.presenterNextTitle,
			elements.presenterNextNotes,
			presenter.nextPage,
			this.translator,
		);
		elements.presenterElapsed.textContent = formatPresenterDuration(
			speaker.timer.elapsedMs,
		);
		elements.presenterPageElapsed.textContent = formatPresenterDuration(
			speaker.timer.pageElapsedMs,
		);
		elements.presenterAutoPlayRemaining.textContent = autoPlaying
			? formatPresenterDuration(speaker.autoPlay.remainingMs)
			: this.t("frontend.presenter.autoPlay.off");
		this.updatePresenterOutline(presenter, canNavigate);

		elements.presenterBlackout.hidden = !speaker.blackout;
		elements.presenterSpotlight.hidden =
			!spotlightEnabled || presenter.visuals.spotlightCenter === null;
		elements.presenterLaserPointer.hidden =
			!laserEnabled || presenter.visuals.laserPointerPosition === null;
		applyPresenterVisualPosition(
			elements.presenterSpotlight,
			presenter.visuals.spotlightCenter,
			presenter.visuals.spotlightRadiusPx,
		);
		applyPresenterVisualPosition(
			elements.presenterLaserPointer,
			presenter.visuals.laserPointerPosition,
			0,
		);
	}

	private updatePresenterStage(
		presenter: MindMapSlideshowPresenterFrame | null,
	): boolean {
		const elements = this.elements;
		if (elements === null) {
			return false;
		}
		const aspectRatio = presenter?.stage?.aspectRatio ?? "auto";
		const chromeTheme = presenter?.stage?.chromeTheme ?? "auto";
		const fixed = presenter !== null && aspectRatio !== "auto";
		elements.root.classList.toggle("obmind-presenter-fixed-stage", fixed);
		if (presenter === null) {
			delete elements.root.dataset.obmindPresenterAspectRatio;
			delete elements.root.dataset.obmindPresenterChrome;
		} else {
			elements.root.dataset.obmindPresenterAspectRatio = aspectRatio;
			elements.root.dataset.obmindPresenterChrome = chromeTheme;
		}

		const canvas = elements.rendererContainer;
		const stageOverlay = elements.presenterStageOverlay;
		const previousGeometry = [
			canvas.style.inset,
			canvas.style.width,
			canvas.style.height,
		].join("|");
		const ratio = resolvePresenterStageAspectRatio(aspectRatio);
		const body = canvas.parentElement;
		if (
			presenter === null ||
			ratio === null ||
			body === null ||
			body.clientWidth <= 0 ||
			body.clientHeight <= 0
		) {
			canvas.style.removeProperty("inset");
			canvas.style.removeProperty("width");
			canvas.style.removeProperty("height");
			stageOverlay.style.removeProperty("inset");
			stageOverlay.style.removeProperty("width");
			stageOverlay.style.removeProperty("height");
			return previousGeometry !== "||";
		}

		const gutter = presenter.fullscreen ? 12 : 24;
		const availableWidth = Math.max(1, body.clientWidth - gutter * 2);
		const availableHeight = Math.max(1, body.clientHeight - gutter * 2);
		const width = Math.min(availableWidth, availableHeight * ratio);
		const height = width / ratio;
		const left = (body.clientWidth - width) / 2;
		const top = (body.clientHeight - height) / 2;
		const inset = `${String(top)}px auto auto ${String(left)}px`;
		const cssWidth = `${String(width)}px`;
		const cssHeight = `${String(height)}px`;
		canvas.style.inset = inset;
		canvas.style.width = cssWidth;
		canvas.style.height = cssHeight;
		stageOverlay.style.inset = inset;
		stageOverlay.style.width = cssWidth;
		stageOverlay.style.height = cssHeight;
		return (
			previousGeometry !==
			[
				canvas.style.inset,
				canvas.style.width,
				canvas.style.height,
			].join("|")
		);
	}

	private readonly handlePresenterStageResize = (): void => {
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			!this.updatePresenterStage(presenter) ||
			presenter === null ||
			this.currentFrame === null
		) {
			return;
		}
		this.applySlideshowCameraTarget(this.currentFrame);
	};

	private applyPresenterPageTransition(
		frame: MindMapFrontendFrame,
		stepChanged: boolean,
	): void {
		const canvas = this.elements?.rendererContainer;
		if (canvas === undefined) {
			return;
		}
		canvas.classList.remove(
			"obmind-presenter-page-transition-fade",
			"obmind-presenter-page-transition-slide",
		);
		const transition = frame.presenter?.currentPage?.transition ?? "none";
		const motion = this.resolveSlideshowMotionPolicy(transition);
		if (!stepChanged || motion.prefersReducedMotion || transition === "none") {
			return;
		}
		// Reading layout after removing the prior class is intentional: it lets the
		// same transition restart when two adjacent pages use the same effect.
		void canvas.offsetWidth;
		canvas.classList.add(
			transition === "slide"
				? "obmind-presenter-page-transition-slide"
				: "obmind-presenter-page-transition-fade",
		);
	}

	private updatePresenterOutline(
		presenter: MindMapSlideshowPresenterFrame,
		enabled: boolean,
	): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const currentPageId = presenter.currentPage?.id ?? null;
		const outlineSignature = presenter.pages
			.map((page) => `${page.id}\0${getPresenterPageTitle(page, this.translator)}`)
			.join("\n");
		if (
			elements.presenterOutlineList.dataset.obmindOutlineSignature ===
			outlineSignature
		) {
			for (
				let index = 0;
				index < elements.presenterOutlineList.children.length;
				index += 1
			) {
				const child = elements.presenterOutlineList.children[index];
				const page = presenter.pages[index];
				if (!(child instanceof HTMLButtonElement) || page === undefined) {
					continue;
				}
				const isCurrent = page.id === currentPageId;
				child.disabled = !enabled || isCurrent;
				child.setAttribute("aria-current", String(isCurrent));
			}
			return;
		}
		const buttons = presenter.pages.map((page) => {
			const button = createElement(
				elements.presenterOutlineList.ownerDocument,
				"button",
				"obmind-presenter-outline-item",
			);
			button.type = "button";
			button.dataset.obmindPresenterPageIndex = String(page.index);
			button.disabled = !enabled || page.id === currentPageId;
			button.setAttribute("aria-current", String(page.id === currentPageId));
			const number = createElement(
				button.ownerDocument,
				"span",
				"obmind-presenter-outline-number",
			);
			number.textContent = this.translator.formatNumber(page.index + 1);
			const title = createElement(
				button.ownerDocument,
				"span",
				"obmind-presenter-outline-title",
			);
			title.textContent = getPresenterPageTitle(page, this.translator);
			button.append(number, title);
			return button;
		});
		elements.presenterOutlineList.dataset.obmindOutlineSignature =
			outlineSignature;
		elements.presenterOutlineList.replaceChildren(...buttons);
	}

	private updateSlideshowBreadcrumb(breadcrumbs: readonly string[]): void {
		const container = this.elements?.slideshowBreadcrumb;
		if (container === undefined) {
			return;
		}
		if (breadcrumbs.length === 0) {
			container.hidden = true;
			container.dataset.obmindBreadcrumbSignature = "";
			container.replaceChildren();
			return;
		}
		const signature = breadcrumbs.join("\0");
		container.hidden = false;
		if (container.dataset.obmindBreadcrumbSignature === signature) {
			return;
		}
		container.dataset.obmindBreadcrumbSignature = signature;
		const visibleCrumbs =
			breadcrumbs.length > 4
				? [breadcrumbs[0]!, "…", ...breadcrumbs.slice(-2)]
				: breadcrumbs;
		const nodes: HTMLElement[] = [];
		visibleCrumbs.forEach((crumbText, index) => {
			if (index > 0) {
				const separator = createElement(
					container.ownerDocument,
					"span",
					"obmind-slideshow-breadcrumb-separator",
				);
				separator.textContent = "›";
				separator.setAttribute("aria-hidden", "true");
				nodes.push(separator);
			}
			const item = createElement(
				container.ownerDocument,
				"span",
				index === visibleCrumbs.length - 1
					? "obmind-slideshow-breadcrumb-item is-current"
					: "obmind-slideshow-breadcrumb-item",
			);
			item.textContent = crumbText;
			nodes.push(item);
		});
		container.replaceChildren(...nodes);
	}

	private readonly handleFit = (): void => {
		const frame = this.currentFrame;
		const slideshow = frame?.slideshow;
		const presenter = getVisibleMindMapSlideshowPresenter(frame?.presenter);
		const presentationIsReadOnly =
			(slideshow !== undefined &&
				(isMindMapSlideshowActive(slideshow) || slideshow.status === "stale")) ||
			(presenter !== null &&
				(isMindMapSlideshowSpeakerActive(presenter.speaker) ||
					presenter.speaker.status === "stale"));
		if (frame?.document.status !== "ready" || presentationIsReadOnly) {
			return;
		}
		this.dispatch({ type: "fit-view" });
	};

	private readonly handleSlideshowStart = (): void => {
		if (!this.viewActive) {
			return;
		}
		if (this.currentFrame?.document.status !== "ready") {
			return;
		}
		if (
			this.currentFrame.slideshow !== undefined &&
			(this.currentFrame.slideshow.status !== "inactive" &&
				this.currentFrame.slideshow.status !== "finished")
		) {
			return;
		}
		this.dispatch({ type: "start-slideshow" });
	};

	private readonly handleSlideshowControl = (
		action:
			| "previous"
			| "next"
			| "first"
			| "last"
			| "exit"
			| "recenter"
			| "restart"
			| "toggle-route-strategy",
	): void => {
		if (!this.viewActive) {
			return;
		}
		if (getVisibleMindMapSlideshowPresenter(this.currentFrame?.presenter) !== null) {
			this.dispatch({ type: "slideshow-presenter-control", action });
			return;
		}
		const slideshow = this.currentFrame?.slideshow;
		if (slideshow === undefined || slideshow.status === "inactive") {
			return;
		}
		this.dispatch({ type: "slideshow-control", action });
	};

	private readonly handleSlideshowFirst = (): void => {
		this.handleSlideshowControl("first");
	};

	private readonly handleSlideshowPrevious = (): void => {
		this.handleSlideshowControl("previous");
	};

	private readonly handleSlideshowNext = (): void => {
		this.handleSlideshowControl("next");
	};

	private readonly handleSlideshowLast = (): void => {
		this.handleSlideshowControl("last");
	};

	private readonly handleSlideshowRouteStrategy = (): void => {
		this.handleSlideshowControl("toggle-route-strategy");
	};

	private readonly handleSlideshowRecenter = (): void => {
		this.handleSlideshowControl("recenter");
	};

	private readonly handleSlideshowRestart = (): void => {
		this.handleSlideshowControl("restart");
	};

	private readonly handleSlideshowExit = (): void => {
		this.handleSlideshowControl("exit");
	};

	private readonly handlePresenterControlClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element) || !this.viewActive) {
			return;
		}
		const action = target.closest<HTMLButtonElement>(
			"[data-obmind-presenter-control]",
		)?.dataset.obmindPresenterControl;
		if (!isMindMapSlideshowPresenterControlAction(action)) {
			return;
		}
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale"
		) {
			return;
		}
		this.dispatch({ type: "slideshow-presenter-control", action });
	};

	private readonly handlePresenterOutlineClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element) || !this.viewActive) {
			return;
		}
		const button = target.closest<HTMLButtonElement>(
			"[data-obmind-presenter-page-index]",
		);
		const rawIndex = button?.dataset.obmindPresenterPageIndex;
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			button === null ||
			rawIndex === undefined ||
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale"
		) {
			return;
		}
		const pageIndex = Number(rawIndex);
		if (
			!Number.isSafeInteger(pageIndex) ||
			pageIndex < 0 ||
			pageIndex >= presenter.pages.length
		) {
			return;
		}
		this.dispatch({ type: "slideshow-presenter-go-to-page", pageIndex });
	};

	private readonly handlePresenterSpotlightSliderInput = (): void => {
		const slider = this.elements?.presenterSpotlightSlider;
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			slider === undefined ||
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale" ||
			!presenter.speaker.spotlight.enabled
		) {
			return;
		}
		const radius = clampMindMapSlideshowSpotlightRadius(
			Number(slider.value),
		);
		this.dispatch({
			type: "slideshow-presenter-spotlight-radius",
			radius,
		});
	};

	private readonly handlePresenterSpotlightWheel = (
		event: WheelEvent,
	): void => {
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale" ||
			!presenter.speaker.spotlight.enabled ||
			!event.altKey ||
			event.ctrlKey ||
			event.metaKey
		) {
			return;
		}
		const deltaScale =
			event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? 120 : 1;
		const rawDelta =
			(event.deltaY !== 0 ? event.deltaY : event.deltaX) * deltaScale;
		if (!Number.isFinite(rawDelta) || rawDelta === 0) {
			return;
		}
		const magnitude = Math.max(
			2,
			Math.min(28, Math.round(Math.abs(rawDelta) * 0.25)),
		);
		const deltaRadius = rawDelta < 0 ? magnitude : -magnitude;
		const currentRadius = clampMindMapSlideshowSpotlightRadius(
			presenter.visuals.spotlightRadiusPx,
		);
		const nextRadius = clampMindMapSlideshowSpotlightRadius(
			currentRadius + deltaRadius,
		);
		event.preventDefault();
		event.stopImmediatePropagation();
		if (nextRadius !== currentRadius) {
			this.dispatch({
				type: "slideshow-presenter-spotlight-radius",
				radius: nextRadius,
			});
		}
	};

	private readonly handlePresenterPointerMove = (event: PointerEvent): void => {
		const elements = this.elements;
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			elements === null ||
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale" ||
			(!presenter.speaker.spotlight.enabled &&
				!presenter.speaker.laserPointer.enabled)
		) {
			return;
		}
		const position = getNormalizedPresenterPointerPosition(
			elements.rendererContainer,
			event.clientX,
			event.clientY,
		);
		if (position === null) {
			return;
		}
		if (presenter.speaker.spotlight.enabled) {
			this.queuePresenterPointerUpdate("spotlight", position);
		}
		if (presenter.speaker.laserPointer.enabled) {
			this.queuePresenterPointerUpdate("laser-pointer", position);
		}
	};

	private readonly handlePresenterPointerLeave = (): void => {
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale" ||
			!presenter.speaker.laserPointer.enabled
		) {
			return;
		}
		this.queuePresenterPointerUpdate("laser-pointer", null);
	};

	private queuePresenterPointerUpdate(
		tool: "spotlight" | "laser-pointer",
		position: MindMapSlideshowPresenterCanvasPoint | null,
	): void {
		this.pendingPresenterPointerUpdates.set(
			tool,
			position === null ? null : { ...position },
		);
		if (this.presenterPointerFrame !== null) {
			return;
		}
		const ownerWindow = this.container?.ownerDocument.defaultView ?? null;
		if (ownerWindow === null || typeof ownerWindow.requestAnimationFrame !== "function") {
			this.flushPresenterPointerUpdates();
			return;
		}
		this.presenterPointerFrame = ownerWindow.requestAnimationFrame(() => {
			this.presenterPointerFrame = null;
			this.flushPresenterPointerUpdates();
		});
	}

	private flushPresenterPointerUpdates(): void {
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		const pending = [...this.pendingPresenterPointerUpdates.entries()];
		this.pendingPresenterPointerUpdates.clear();
		if (
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale"
		) {
			return;
		}
		for (const [tool, position] of pending) {
			if (
				(tool === "spotlight" && !presenter.speaker.spotlight.enabled) ||
				(tool === "laser-pointer" &&
					!presenter.speaker.laserPointer.enabled)
			) {
				continue;
			}
			this.dispatch({
				type: "slideshow-presenter-pointer",
				tool,
				position,
			});
		}
	}

	private readonly handleSlideshowKeyDown = (event: KeyboardEvent): void => {
		if (!this.viewActive) {
			return;
		}
		const slideshow = this.currentFrame?.slideshow;
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		const presenterActive =
			presenter !== null &&
			(isMindMapSlideshowSpeakerActive(presenter.speaker) ||
				presenter.speaker.status === "stale");
		if (
			!presenterActive &&
			(slideshow === undefined ||
				(!isMindMapSlideshowActive(slideshow) &&
					slideshow.status !== "stale"))
		) {
			return;
		}
		if (
			event.defaultPrevented ||
			event.isComposing ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey
		) {
			return;
		}
		if (
			event.key === "Escape" &&
			this.renderer?.dismissTransientOverlay?.() === true
		) {
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		const target = event.target;
		if (
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement ||
			(target instanceof HTMLElement &&
				(target.isContentEditable ||
					target.closest("input, textarea, select, [contenteditable='true']") !==
						null))
		) {
			return;
		}
		if (
			target instanceof HTMLElement &&
			target.closest("button") !== null &&
			(event.key === " " || event.key === "Enter") &&
			target.closest(".obmind-node-content") === null
		) {
			return;
		}
		if (this.handlePresenterKeyboardShortcut(event.key)) {
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		const action = this.resolveSlideshowNavigationAction(event.key);
		if (action === null) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		this.handleSlideshowControl(action);
	};

	private handlePresenterKeyboardShortcut(key: string): boolean {
		const presenter = getVisibleMindMapSlideshowPresenter(
			this.currentFrame?.presenter,
		);
		if (
			presenter === null ||
			!isMindMapSlideshowSpeakerActive(presenter.speaker) ||
			presenter.speaker.status === "stale"
		) {
			return false;
		}
		if (
			presenter.speaker.spotlight.enabled &&
			(key === "[" || key === "【" || key === "]" || key === "】")
		) {
			const delta =
				key === "[" || key === "【"
					? -MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS_STEP
					: MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS_STEP;
			const nextRadius = clampMindMapSlideshowSpotlightRadius(
				presenter.visuals.spotlightRadiusPx + delta,
			);
			this.dispatch({
				type: "slideshow-presenter-spotlight-radius",
				radius: nextRadius,
			});
			return true;
		}
		const normalized = key.length === 1 ? key.toLowerCase() : key;
		const actionByKey: Readonly<Record<string, MindMapSlideshowPresenterControlAction>> = {
			c: "recenter",
			"0": "recenter",
			p:
				presenter.speaker.status === "paused" ? "resume" : "pause",
			a: "toggle-auto-play",
			f: "toggle-fullscreen",
			b: "toggle-blackout",
			r: "toggle-spotlight",
			l: "toggle-laser-pointer",
			o: "toggle-outline",
			s: "toggle-speaker-panel",
			h: "toggle-help",
		};
		const action = actionByKey[normalized];
		if (action === undefined) {
			return false;
		}
		this.dispatch({ type: "slideshow-presenter-control", action });
		return true;
	}

	private readonly handleLargeMapShowAll = (): void => {
		const guard = this.currentFrame?.largeMapGuard;
		if (
			this.currentFrame?.document.status !== "ready" ||
			guard?.protection.requiresExplicitFullRender !== true ||
			guard.fullMapConfirmed
		) {
			return;
		}
		this.dispatch({ type: "show-full-large-map" });
	};

	private readonly handleUndo = (): void => {
		const frame = this.currentFrame;
		if (frame?.document.status !== "ready") {
			return;
		}
		this.dispatch({
			type: "execute-topic-command",
			command: "undo",
			nodeIds: [...frame.interaction.selectedNodeIds],
			primaryNodeId: frame.interaction.primarySelectedNodeId,
			sourceRevision: frame.document.document.sourceRevision,
		});
	};

	private readonly handleRedo = (): void => {
		const frame = this.currentFrame;
		if (frame?.document.status !== "ready") {
			return;
		}
		this.dispatch({
			type: "execute-topic-command",
			command: "redo",
			nodeIds: [...frame.interaction.selectedNodeIds],
			primaryNodeId: frame.interaction.primarySelectedNodeId,
			sourceRevision: frame.document.document.sourceRevision,
		});
	};

	private readonly handlePresentationUndo = (): void => {
		const frame = this.currentFrame;
		if (
			frame?.document.status !== "ready" ||
			frame.presentationHistoryAvailability?.hasUndoEntry !== true
		) {
			return;
		}
		this.dispatch({
			type: "presentation-history",
			direction: "undo",
		});
	};

	private readonly handlePresentationRedo = (): void => {
		const frame = this.currentFrame;
		if (
			frame?.document.status !== "ready" ||
			frame.presentationHistoryAvailability?.hasRedoEntry !== true
		) {
			return;
		}
		this.dispatch({
			type: "presentation-history",
			direction: "redo",
		});
	};

	private handleRendererInteraction(
		event: MindMapInteractionEvent,
	): void {
		switch (event.type) {
			case "node-activate": {
				const node = this.findFrameNode(event.nodeId);
				if (node !== null) {
					this.dispatch({
						type: "navigate-to-source",
						source: node.source,
					});
				}
				return;
			}
			case "node-link-activate": {
				const frame = this.currentFrame;
				const node = this.findFrameNode(event.nodeId);
				const link = node?.links[event.linkIndex];
				if (frame?.document.status === "ready" && link !== undefined) {
					this.dispatch({
						type: "open-node-link",
						sourcePath: frame.document.source.path,
						link: { ...link },
					});
				}
				return;
			}
			case "node-toggle":
				this.dispatch({
					type: "toggle-node",
					nodeId: event.nodeId,
				});
				return;
			case "node-task-toggle":
				this.dispatch({
					type: "toggle-task",
					nodeId: event.nodeId,
					sourceSnapshot: event.sourceSnapshot,
				});
				return;
			case "node-create-request":
				if (!this.canCreateNode(event.nodeId, event.relation)) {
					return;
				}
				this.dispatch({
					type: "create-node",
					nodeId: event.nodeId,
					relation: event.relation,
					sourceSnapshot: event.sourceSnapshot,
				});
				return;
			case "node-move-request":
				if (
					!this.canMoveNode(
						event.nodeId,
						event.targetNodeId,
						event.placement,
					)
				) {
					return;
				}
				this.dispatch({
					type: "move-node",
					sourceNodeId: event.nodeId,
					targetNodeId: event.targetNodeId,
					placement: event.placement,
					sourceSnapshot: event.sourceSnapshot,
					targetSnapshot: event.targetSnapshot,
				});
				return;
			case "topic-command-request":
				this.dispatch({
					type: "execute-topic-command",
					command: event.command,
					nodeIds: event.nodeIds,
					primaryNodeId: event.primaryNodeId,
					sourceRevision: event.sourceRevision,
				});
				return;
			case "node-edit-commit":
				this.dispatch({
					type: "edit-node-text",
					nodeId: event.nodeId,
					expectedText: event.expectedText,
					sourceSnapshot: event.sourceSnapshot,
					text: event.text,
					continuation: event.continuation,
				});
				return;
			case "node-body-note-commit":
				this.dispatch({
					type: "edit-node-body-note",
					nodeId: event.nodeId,
					sourceSnapshot: event.sourceSnapshot,
					noteText: event.noteText,
				});
				return;
			case "node-convert-request":
				this.dispatch({
					type: "convert-nodes",
					nodeIds: event.nodeIds,
					targetKind: event.targetKind,
					sourceRevision: event.sourceRevision,
				});
				return;
			case "node-link-hover": {
				const frame = this.currentFrame;
				const node = this.findFrameNode(event.nodeId);
				const link = node?.links[event.linkIndex];
				if (frame?.document.status === "ready" && link !== undefined) {
					this.dispatch({
						type: "hover-node-link",
						sourcePath: frame.document.source.path,
						link: { ...link },
						targetElement: event.targetElement,
					});
				}
				return;
			}
			case "node-external-drop":
				this.dispatch({
					type: "drop-external-onto-node",
					nodeId: event.nodeId,
					sourceSnapshot: event.sourceSnapshot,
					droppedText: event.droppedText,
					...(event.obsidianUri !== undefined
						? { obsidianUri: event.obsidianUri }
						: {}),
				});
				return;
			case "node-extract-branch":
				this.dispatch({
					type: "extract-branch",
					nodeId: event.nodeId,
					sourceRevision: event.sourceRevision,
				});
				return;
			case "node-layout-override":
				this.dispatch({
					type: "apply-presentation-patch",
					patch: {
						nodeLayouts: new Map([[event.nodeId, event.engineId]]),
					},
					scope: "document",
					action: createMindMapPresentationHistoryAction(
						"history.change-presentation",
					),
				});
				return;
			case "node-focus":
				this.dispatch({
					type: "focus-change",
					nodeId: event.nodeId,
				});
				return;
			case "node-hover":
				this.dispatch({
					type: "hover-change",
					nodeId: event.nodeId,
				});
				return;
			case "node-select": {
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				const selection = applyMindMapSelection({
					state: {
						selectedNodeIds:
							frame.interaction.selectedNodeIds,
						primaryNodeId:
							frame.interaction.primarySelectedNodeId,
						anchorNodeId:
							frame.interaction.selectionAnchorNodeId,
					},
					nodeId: event.nodeId,
					mode: event.mode,
					orderedNodeIds: createVisibleMindMapNavigation(
						frame.document.document.root,
						frame.interaction.collapsedNodeIds,
					).order,
				});
				this.dispatch({
					type: "selection-change",
					selectedNodeIds: selection.selectedNodeIds,
					primaryNodeId: selection.primaryNodeId,
					anchorNodeId: selection.anchorNodeId,
				});
				return;
			}
			case "nodes-select": {
				const current =
					this.currentFrame?.interaction.selectedNodeIds ??
					new Set<string>();
				const selected =
					event.mode === "add"
						? new Set(current)
						: new Set<string>();
				for (const nodeId of event.nodeIds) {
					selected.add(nodeId);
				}
				const primary =
					event.primaryNodeId !== null &&
					selected.has(event.primaryNodeId)
						? event.primaryNodeId
						: (selected.values().next().value ?? null);
				this.dispatch({
					type: "selection-change",
					selectedNodeIds: selected,
					primaryNodeId: primary,
					anchorNodeId: primary,
				});
				return;
			}
			case "decoration-select":
				this.dispatch({
					type: "select-decoration",
					decorationId: event.decorationId,
				});
				return;
			case "decoration-delete": {
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				const existing = frame.presentation.decorations.find(
					(item) => item.id === event.decorationId,
				);
				if (existing === undefined) {
					return;
				}
				this.applyDecorationCommand(
					frame,
					{ type: "delete", id: event.decorationId },
					createMindMapPresentationHistoryAction(
						"frontend.decorations.deleteHistory",
					),
				);
				return;
			}
			case "decoration-update-text": {
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				const current = frame.presentation.decorations.find(
					(item) => item.id === event.decorationId,
				);
				if (current === undefined) {
					return;
				}
				const text = normalizeMindMapDecorationText(event.text);
				if (!this.canUpdateDecoration(frame, current, text)) {
					this.showDecorationValidationMessage(
						current.kind,
						this.getDecorationTargetNodeIds(current),
						text,
					);
					return;
				}
				const optionalLabel = text.length === 0 ? undefined : text;
				switch (current.kind) {
					case "relationship":
						this.applyDecorationCommand(
							frame,
							{
								type: "update",
								id: current.id,
								decoration: {
									kind: "relationship",
									fromNodeId: current.fromNodeId,
									toNodeId: current.toNodeId,
									...(current.variant === undefined
										? {}
										: { variant: current.variant }),
									...(current.controlOffset === undefined
										? {}
										: { controlOffset: current.controlOffset }),
									...(optionalLabel === undefined
										? {}
										: { label: optionalLabel }),
								},
							},
							createMindMapPresentationHistoryAction(
								"frontend.decorations.updateHistory",
							),
						);
						return;
					case "boundary":
						this.applyDecorationCommand(
							frame,
							{
								type: "update",
								id: current.id,
								decoration: {
									kind: "boundary",
									nodeIds: [...current.nodeIds],
									...(current.variant === undefined
										? {}
										: { variant: current.variant }),
									...(optionalLabel === undefined
										? {}
										: { label: optionalLabel }),
								},
							},
							createMindMapPresentationHistoryAction(
								"frontend.decorations.updateHistory",
							),
						);
						return;
					case "summary":
						this.applyDecorationCommand(
							frame,
							{
								type: "update",
								id: current.id,
								decoration: {
									kind: "summary",
									nodeIds: [...current.nodeIds],
									...(current.variant === undefined
										? {}
										: { variant: current.variant }),
									text,
								},
							},
							createMindMapPresentationHistoryAction(
								"frontend.decorations.updateHistory",
							),
						);
						return;
					case "marker":
						this.applyDecorationCommand(
							frame,
							{
								type: "update",
								id: current.id,
								decoration: {
									kind: "marker",
									nodeId: current.nodeId,
									markerId: current.markerId,
									...(current.variant === undefined
										? {}
										: { variant: current.variant }),
									...(this.isTagMarker(frame, current)
										? { label: text }
										: optionalLabel === undefined
											? {}
											: { label: optionalLabel }),
								},
							},
							createMindMapPresentationHistoryAction(
								"frontend.decorations.updateHistory",
							),
						);
						return;
				}
				return;
			}
			case "decoration-rebind-targets": {
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				const current = frame.presentation.decorations.find(
					(item) => item.id === event.decorationId,
				);
				if (current === undefined) {
					return;
				}
				const context = this.getDecorationValidationContext(frame);
				const nodeIds = event.nodeIds.filter(
					(id) => context.nodeIds?.has(id) ?? true,
				);
				if (current.kind === "relationship") {
					if (nodeIds.length !== 2) {
						this.showInformationalStatus(
							this.t("frontend.decorations.requiresTwo"),
						);
						return;
					}
					const fromNodeId = nodeIds[0];
					const toNodeId = nodeIds[1];
					if (fromNodeId === undefined || toNodeId === undefined) {
						return;
					}
					this.applyDecorationCommand(
						frame,
						{
							type: "update",
							id: current.id,
							decoration: {
								kind: "relationship",
								fromNodeId,
								toNodeId,
								...(current.variant === undefined
									? {}
									: { variant: current.variant }),
								...(current.controlOffset === undefined
									? {}
									: { controlOffset: current.controlOffset }),
								...(current.label === undefined
									? {}
									: { label: current.label }),
							},
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.updateHistory",
						),
					);
					return;
				}
				if (nodeIds.length === 0) {
					this.showInformationalStatus(
						this.t("frontend.decorations.requiresTopics"),
					);
					return;
				}
				if (current.kind === "boundary") {
					this.applyDecorationCommand(
						frame,
						{
							type: "update",
							id: current.id,
							decoration: {
								kind: "boundary",
								nodeIds,
								...(current.variant === undefined
									? {}
									: { variant: current.variant }),
								...(current.label === undefined
									? {}
									: { label: current.label }),
							},
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.updateHistory",
						),
					);
					return;
				}
				if (current.kind === "summary") {
					this.applyDecorationCommand(
						frame,
						{
							type: "update",
							id: current.id,
							decoration: {
								kind: "summary",
								nodeIds,
								...(current.variant === undefined
									? {}
									: { variant: current.variant }),
								text: current.text,
							},
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.updateHistory",
						),
					);
					return;
				}
				const targetNodeId = nodeIds[0];
				if (targetNodeId === undefined) {
					return;
				}
				this.applyDecorationCommand(
					frame,
					{
						type: "update",
						id: current.id,
						decoration: {
							kind: "marker",
							nodeId: targetNodeId,
							markerId: current.markerId,
							...(current.variant === undefined
								? {}
								: { variant: current.variant }),
							...(current.label === undefined
								? {}
								: { label: current.label }),
						},
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.updateHistory",
					),
				);
				return;
			}
			case "decoration-relationship-control-drag": {
				if (event.phase !== "commit") {
					return;
				}
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				const existing = frame.presentation.decorations.find(
					(item) =>
						item.id === event.decorationId &&
						item.kind === "relationship",
				);
				if (existing === undefined || existing.kind !== "relationship") {
					return;
				}
				this.applyDecorationCommand(
					frame,
					{
						type: "update",
						id: existing.id,
						decoration: {
							kind: "relationship",
							fromNodeId: existing.fromNodeId,
							toNodeId: existing.toNodeId,
							...(existing.variant === undefined
								? {}
								: { variant: existing.variant }),
							...(existing.label === undefined
								? {}
								: { label: existing.label }),
							controlOffset: event.controlOffset,
						},
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.updateHistory",
					),
				);
				return;
			}
			case "decoration-quick-create": {
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				const context = this.getDecorationValidationContext(frame);
				const nodeIds = event.nodeIds.filter((id) =>
					context.nodeIds?.has(id) ?? true,
				);
				if (event.kind === "relationship") {
					if (nodeIds.length !== 2) {
						this.showInformationalStatus(
							this.t("frontend.decorations.requiresTwo"),
						);
						return;
					}
					this.applyDecorationCommand(
						frame,
						{
							type: "create",
							decoration: createMindMapRelationshipDecorationDraft(
								nodeIds,
								{},
								context,
							),
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.createHistory",
						),
					);
					return;
				}
				if (nodeIds.length === 0) {
					return;
				}
				if (event.kind === "boundary") {
					const existing = findExistingGroupDecoration(
						frame.presentation.decorations,
						"boundary",
						nodeIds,
					);
					if (existing !== undefined) {
						this.dispatch({
							type: "select-decoration",
							decorationId: existing.id,
						});
						return;
					}
					this.applyDecorationCommand(
						frame,
						{
							type: "create",
							decoration: createMindMapBoundaryDecorationDraft(
								nodeIds,
								{},
								context,
							),
						},
						createMindMapPresentationHistoryAction(
							"frontend.decorations.createHistory",
						),
					);
					return;
				}
				const existingSummary = findExistingGroupDecoration(
					frame.presentation.decorations,
					"summary",
					nodeIds,
				);
				if (existingSummary !== undefined) {
					this.dispatch({
						type: "select-decoration",
						decorationId: existingSummary.id,
					});
					return;
				}
				this.applyDecorationCommand(
					frame,
					{
						type: "create",
						decoration: createMindMapSummaryDecorationDraft(
							nodeIds,
							this.t("frontend.decorations.defaultSummaryText"),
							{},
							context,
						),
					},
					createMindMapPresentationHistoryAction(
						"frontend.decorations.createHistory",
					),
				);
				return;
			}
			case "canvas-clear-selection":
				this.dispatch({
					type: "selection-change",
					selectedNodeIds: new Set(),
					primaryNodeId: null,
					anchorNodeId: null,
				});
				this.dispatch({
					type: "select-decoration",
					decorationId: null,
				});
				return;
			case "node-focus-branch":
				this.dispatch({
					type: "change-focus-root",
					nodeId: event.nodeId,
				});
				return;
			case "node-subtree-collapse":
				this.dispatch({
					type: "set-subtree-collapsed",
					nodeId: event.nodeId,
					collapsed: event.collapsed,
				});
				return;
			case "node-style-action": {
				const frame = this.currentFrame;
				if (frame?.document.status !== "ready") {
					return;
				}
				if (event.action === "copy") {
					this.copyStyleFromNode(frame, event.nodeId);
					return;
				}
				const targetNodeIds =
					frame.interaction.selectedNodeIds.has(event.nodeId) &&
					frame.interaction.selectedNodeIds.size > 0
						? [...frame.interaction.selectedNodeIds]
						: [event.nodeId];
				if (event.action === "paste") {
					this.pasteStyleToNodes(frame, targetNodeIds);
					return;
				}
				this.dispatch({
					type: "apply-presentation-patch",
					patch: {
						nodes: createMindMapNodeFormattingPatch(
							frame.presentation.nodes,
							targetNodeIds,
							{ type: "reset" },
						),
					},
					scope: "document",
					action: createMindMapPresentationHistoryAction(
						"frontend.format.resetSelected",
					),
				});
				return;
			}
			case "viewport-change":
				this.dispatch({
					type: "viewport-change",
					viewport: event.viewport,
				});
				return;
		}
	}

	private canCreateNode(
		nodeId: string,
		relation: "child" | "sibling",
	): boolean {
		const node = this.findFrameNode(nodeId);
		const editing = this.currentFrame?.capabilities.editing;
		if (node === null || editing === undefined) {
			return false;
		}

		return (
			relation === "child"
				? editing.createChildFor
				: editing.createSiblingFor
		).includes(node.kind);
	}

	private canMoveNode(
		sourceNodeId: string,
		targetNodeId: string,
		placement: "before" | "after" | "child",
	): boolean {
		const source = this.findFrameNode(sourceNodeId);
		const target = this.findFrameNode(targetNodeId);
		const moving = this.currentFrame?.capabilities.moving;
		if (
			source === null ||
			target === null ||
			moving === undefined ||
			source.kind === "root" ||
			!moving.movableNodeKinds.includes(source.kind) ||
			!moving.placements.includes(placement)
		) {
			return false;
		}

		return (
			target.kind !== "root" ||
			(placement === "child" && moving.rootAcceptsChildren)
		);
	}

	private findFrameNode(nodeId: string): MindMapNode | null {
		const document = this.currentFrame?.document;
		if (document?.status !== "ready") {
			return null;
		}

		const pending: MindMapNode[] = [document.document.root];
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

	private readonly handleExpand = (): void => {
		this.dispatch({ type: "expand-all" });
	};

	private readonly handleCollapse = (): void => {
		this.dispatch({ type: "collapse-all" });
	};

	private readonly handleCopyImage = (): void => {
		void this.copyMapImageToClipboard();
	};

	private readonly handleSplitSyncToggle = (): void => {
		this.dispatch({
			type: "toggle-split-sync",
			enabled: !(this.currentFrame?.splitSyncEnabled === true),
		});
	};

	private readonly handleShortcutsHelpToggle = (): void => {
		this.toggleShortcutsHelp();
	};

	private readonly handleFrontendKeyDown = (event: KeyboardEvent): void => {
		if (!this.viewActive || event.defaultPrevented || event.isComposing) {
			return;
		}
		if (this.shortcutsPanel !== null && event.key === "Escape") {
			event.preventDefault();
			event.stopPropagation();
			this.closeShortcutsHelp();
			return;
		}
		const target = event.target;
		if (
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement ||
			(target instanceof HTMLElement && target.isContentEditable)
		) {
			return;
		}
		const slideshow = this.currentFrame?.slideshow;
		if (
			slideshow !== undefined &&
			(isMindMapSlideshowActive(slideshow) || slideshow.status === "stale")
		) {
			return;
		}
		if (this.handleDecorationKeyboardShortcut(event)) {
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
			let foldLevel: number | undefined;
			if (event.code === "Digit1" || event.key === "1") {
				foldLevel = 1;
			} else if (event.code === "Digit2" || event.key === "2") {
				foldLevel = 2;
			} else if (event.code === "Digit3" || event.key === "3") {
				foldLevel = 3;
			} else if (event.code === "Digit0" || event.key === "0") {
				foldLevel = 0;
			}
			if (foldLevel !== undefined) {
				event.preventDefault();
				event.stopPropagation();
				this.dispatch({ type: "fold-to-level", level: foldLevel });
			}
			return;
		}
		if (
			(event.key === "?" || (event.key === "/" && event.shiftKey)) &&
			!event.ctrlKey &&
			!event.metaKey &&
			!event.altKey
		) {
			event.preventDefault();
			event.stopPropagation();
			this.toggleShortcutsHelp();
		}
	};

	private handleDecorationKeyboardShortcut(gesture: {
		readonly key: string;
		readonly altKey?: boolean;
		readonly ctrlKey?: boolean;
		readonly isComposing?: boolean;
		readonly metaKey?: boolean;
		readonly repeat?: boolean;
		readonly shiftKey?: boolean;
	}): boolean {
		if (
			!this.viewActive ||
			gesture.isComposing === true ||
			gesture.repeat === true
		) {
			return false;
		}
		const activeElement =
			this.elements?.root.ownerDocument.activeElement ?? null;
		if (
			activeElement instanceof HTMLInputElement ||
			activeElement instanceof HTMLTextAreaElement ||
			activeElement instanceof HTMLSelectElement ||
			(activeElement instanceof HTMLElement && activeElement.isContentEditable)
		) {
			return false;
		}
		const hasPrimaryModifier =
			gesture.ctrlKey === true || gesture.metaKey === true;
		if (!hasPrimaryModifier || gesture.altKey === true || gesture.shiftKey === true) {
			return false;
		}
		const normalizedKey = gesture.key.toLowerCase();
		if (normalizedKey === "g") {
			return this.toggleGroupDecoration("boundary");
		}
		if (normalizedKey === "]" || normalizedKey === "】") {
			return this.toggleGroupDecoration("summary");
		}
		return false;
	}

	private toggleGroupDecoration(kind: "boundary" | "summary"): boolean {
		const frame = this.currentFrame;
		const slideshow = frame?.slideshow;
		if (
			frame?.document.status !== "ready" ||
			frame.interactionMode === "slideshow" ||
			(slideshow !== undefined &&
				(isMindMapSlideshowActive(slideshow) || slideshow.status === "stale"))
		) {
			return false;
		}
		const selectedDecorationId = frame.interaction.selectedDecorationId;
		if (selectedDecorationId !== null) {
			const selectedDecoration = frame.presentation.decorations.find(
				(decoration) => decoration.id === selectedDecorationId,
			);
			if (selectedDecoration !== undefined && selectedDecoration.kind === kind) {
				this.applyDecorationCommand(
					frame,
					{ type: "delete", id: selectedDecoration.id },
					createMindMapPresentationHistoryAction(
						"frontend.decorations.deleteHistory",
					),
				);
				return true;
			}
		}

		const context = this.getDecorationValidationContext(frame);
		const nodeIds = Array.from(frame.interaction.selectedNodeIds).filter(
			(id) => context.nodeIds?.has(id) ?? true,
		);
		if (nodeIds.length === 0) {
			return false;
		}

		const existing = findExistingGroupDecoration(
			frame.presentation.decorations,
			kind,
			nodeIds,
		);
		if (existing !== undefined) {
			this.applyDecorationCommand(
				frame,
				{ type: "delete", id: existing.id },
				createMindMapPresentationHistoryAction(
					"frontend.decorations.deleteHistory",
				),
			);
			return true;
		}

		this.applyDecorationCommand(
			frame,
			{
				type: "create",
				decoration:
					kind === "boundary"
						? createMindMapBoundaryDecorationDraft(nodeIds, {}, context)
						: createMindMapSummaryDecorationDraft(
								nodeIds,
								this.t("frontend.decorations.defaultSummaryText"),
								{},
								context,
							),
			},
			createMindMapPresentationHistoryAction(
				"frontend.decorations.createHistory",
			),
		);
		return true;
	}

	private async copyMapImageToClipboard(): Promise<void> {
		const frame = this.currentFrame;
		const elements = this.elements;
		const renderer = this.renderer;
		if (
			this.destroyed ||
			this.copyImageInFlight ||
			frame?.document.status !== "ready" ||
			elements === null ||
			renderer === null ||
			!this.isExportAvailable()
		) {
			return;
		}
		const capture = getMindMapExportSceneCapturer(renderer);
		if (capture === null) {
			return;
		}
		const ownerDocument = elements.root.ownerDocument;
		const targetWindow = ownerDocument.defaultView;
		const clipboard = targetWindow?.navigator?.clipboard;
		const clipboardItemConstructor =
			(
				targetWindow as
					| (Window & { ClipboardItem?: typeof ClipboardItem })
					| null
			)?.ClipboardItem ??
			(typeof ClipboardItem !== "undefined" ? ClipboardItem : undefined);
		if (
			clipboard === undefined ||
			typeof clipboard.write !== "function" ||
			clipboardItemConstructor === undefined
		) {
			this.showInformationalStatus(
				this.t("frontend.status.imageCopyFailed"),
			);
			return;
		}

		this.copyImageInFlight = true;
		const sourceRevision = frame.document.document.sourceRevision;
		const controller = new AbortController();
		try {
			const scene = await capture({ scope: "visible-map" }, controller.signal);
			if (
				this.destroyed ||
				this.currentFrame?.document.status !== "ready" ||
				this.currentFrame.document.document.sourceRevision !==
					sourceRevision
			) {
				return;
			}
			const dependencies =
				this.exportServices.createDependencies(ownerDocument);
			const artifact = await this.exportServices.createArtifact(
				scene,
				{
					scope: "visible-map",
					format: "png",
					fileName: "mind-map.png",
					background: "theme",
					padding: 24,
					dpi: 144,
				},
				dependencies,
				{ signal: controller.signal },
			);
			if (this.destroyed) {
				return;
			}
			const blob = new Blob([new Uint8Array(artifact.bytes)], {
				type: "image/png",
			});
			await clipboard.write([
				new clipboardItemConstructor({ "image/png": blob }),
			]);
			if (!this.destroyed) {
				this.showInformationalStatus(
					this.t("frontend.status.imageCopied"),
				);
			}
		} catch {
			if (!this.destroyed) {
				this.showInformationalStatus(
					this.t("frontend.status.imageCopyFailed"),
				);
			}
		} finally {
			this.copyImageInFlight = false;
		}
	}

	private copyStyleFromNode(
		frame: MindMapFrontendFrame,
		nodeId: string,
	): void {
		const copied = extractMindMapNodeStyleClipboard(
			frame.presentation.nodes.get(nodeId),
		);
		this.copiedNodeStyle = copied;
		const controls = this.elements?.selectedFormattingControls;
		if (controls !== undefined) {
			controls.pasteStyle.disabled =
				copied === null || frame.interaction.selectedNodeIds.size === 0;
		}
		this.showInformationalStatus(
			this.t(
				copied === null
					? "frontend.status.styleCopyEmpty"
					: "frontend.status.styleCopied",
			),
		);
		this.update(frame);
	}

	private pasteStyleToNodes(
		frame: MindMapFrontendFrame,
		nodeIds: readonly string[],
	): void {
		if (this.copiedNodeStyle === null || nodeIds.length === 0) {
			return;
		}
		this.dispatch({
			type: "apply-presentation-patch",
			patch: {
				nodes: createMindMapNodeFormattingPatch(
					frame.presentation.nodes,
					nodeIds,
					{ type: "apply-style", style: this.copiedNodeStyle },
				),
			},
			scope: "document",
			action: createMindMapPresentationHistoryAction(
				"history.change-presentation",
			),
		});
		this.showInformationalStatus(this.t("frontend.status.stylePasted"));
	}

	private toggleShortcutsHelp(): void {
		if (this.shortcutsPanel !== null) {
			this.closeShortcutsHelp();
		} else {
			this.openShortcutsHelp();
		}
	}

	private openShortcutsHelp(): void {
		const elements = this.elements;
		if (elements === null || this.destroyed) {
			return;
		}
		this.closeShortcutsHelp();
		const doc = elements.root.ownerDocument;
		const panel = createElement(
			doc,
			"div",
			"obmind-shortcuts-panel obmind-floating-panel",
		);
		panel.setAttribute("role", "dialog");
		panel.setAttribute("aria-label", this.t("frontend.shortcuts.title"));

		const header = createElement(doc, "div", "obmind-shortcuts-header");
		const title = createElement(doc, "h3", "obmind-shortcuts-title");
		title.textContent = this.t("frontend.shortcuts.title");
		const closeButton = createElement(
			doc,
			"button",
			"obmind-shortcuts-close",
		);
		closeButton.type = "button";
		closeButton.textContent = "×";
		const closeLabel = this.t("frontend.shortcuts.close");
		closeButton.title = closeLabel;
		closeButton.setAttribute("aria-label", closeLabel);
		closeButton.addEventListener("click", () => {
			this.closeShortcutsHelp();
		});
		header.append(title, closeButton);

		const body = createElement(doc, "div", "obmind-shortcuts-groups");
		const groups: ReadonlyArray<{
			readonly groupKey: ObMindTranslationKey;
			readonly items: ReadonlyArray<
				readonly [string, ObMindTranslationKey]
			>;
		}> = [
			{
				groupKey: "frontend.shortcuts.group.edit",
				items: [
					["Tab", "frontend.shortcuts.item.child"],
					["Enter", "frontend.shortcuts.item.sibling"],
					["F2 / Space", "frontend.shortcuts.item.edit"],
					["Ctrl/Cmd + Shift + P", "frontend.shortcuts.item.parent"],
					["Ctrl/Cmd + G", "frontend.shortcuts.item.toggleGroup"],
					["Ctrl/Cmd + ]", "frontend.shortcuts.item.toggleSummary"],
				],
			},
			{
				groupKey: "frontend.shortcuts.group.clipboard",
				items: [
					["Ctrl/Cmd + C / X / V", "frontend.shortcuts.item.copyPaste"],
					["Ctrl/Cmd + Z / Y", "frontend.shortcuts.item.undoRedo"],
				],
			},
			{
				groupKey: "frontend.shortcuts.group.navigation",
				items: [
					["Alt + 1 / 2 / 3 / 0", "frontend.shortcuts.item.fold"],
					["Space + Drag", "frontend.shortcuts.item.panMarquee"],
					["Shift + Enter", "frontend.shortcuts.item.source"],
				],
			},
			{
				groupKey: "frontend.shortcuts.group.tools",
				items: [
					["?", "frontend.shortcuts.item.help"],
				],
			},
		];
		for (const group of groups) {
			const section = createElement(doc, "section", "obmind-shortcuts-group");
			const heading = createElement(
				doc,
				"h4",
				"obmind-shortcuts-group-title",
			);
			heading.textContent = this.t(group.groupKey);
			section.append(heading);
			const list = createElement(doc, "dl", "obmind-shortcuts-list");
			for (const [keys, descKey] of group.items) {
				const row = createElement(doc, "div", "obmind-shortcuts-row");
				const dt = createElement(doc, "dt", "obmind-shortcuts-keys");
				const kbd = createElement(doc, "kbd", "obmind-shortcuts-kbd");
				kbd.textContent = keys;
				dt.append(kbd);
				const dd = createElement(doc, "dd", "obmind-shortcuts-desc");
				dd.textContent = this.t(descKey);
				row.append(dt, dd);
				list.append(row);
			}
			section.append(list);
			body.append(section);
		}
		panel.append(header, body);
		(elements.rendererContainer.parentElement ?? elements.root).append(
			panel,
		);
		elements.shortcutsHelpButton.setAttribute("aria-pressed", "true");
		this.shortcutsPanel = panel;
	}

	private closeShortcutsHelp(): void {
		if (this.shortcutsPanel === null) {
			return;
		}
		this.shortcutsPanel.remove();
		this.shortcutsPanel = null;
		this.elements?.shortcutsHelpButton.setAttribute("aria-pressed", "false");
	}

	private readonly handleDirection = (): void => {
		const frame = this.currentFrame;
		const orientation = this.elements?.directionSelect.value;
		const layoutCapability = frame?.capabilities.layouts.find(
			(layout) => layout.engineId === frame.presentation.layout.engineId,
		);
		if (
			frame === null ||
			orientation === undefined ||
			!layoutCapability?.orientations.includes(
				orientation as MindMapLayoutOrientation,
			)
		) {
			return;
		}
		this.dispatch({
			type: "change-layout",
			layout: {
				...frame.presentation.layout,
				revision: nextRevision(
					frame.presentation.layout.revision,
				),
				orientation: orientation as MindMapLayoutOrientation,
			},
			scope: "document",
		});
	};

	private readonly handleSpacing = (): void => {
		const frame = this.currentFrame;
		const elements = this.elements;
		const layoutCapability = frame?.capabilities.layouts.find(
			(layout) => layout.engineId === frame.presentation.layout.engineId,
		);
		if (
			frame === null ||
			elements === null ||
			layoutCapability?.supportsSpacing !== true ||
			layoutCapability.spacing === undefined
		) {
			return;
		}

		const spacing = { ...frame.presentation.layout.spacing };
		for (const key of ["level", "sibling", "subtree"] as const) {
			const value = Number(elements.spacingInputs[key].value);
			const capability = layoutCapability.spacing[key];
			if (!Number.isFinite(value)) {
				return;
			}
			spacing[key] = Math.min(
				capability.maximum,
				Math.max(capability.minimum, value),
			);
		}

		this.dispatch({
			type: "change-layout",
			layout: {
				...frame.presentation.layout,
				revision: nextRevision(
					frame.presentation.layout.revision,
				),
				spacing,
			},
			scope: "document",
		});
	};

	private readonly handleLayout = (): void => {
		const frame = this.currentFrame;
		const selectedId = this.elements?.layoutSelect.value;
		const selected = frame?.capabilities.layouts.find(
			(layout) => layout.engineId === selectedId,
		);
		if (
			frame === null ||
			selectedId === undefined ||
			selected === undefined
		) {
			return;
		}
		const orientation = selected.orientations.includes(
			frame.presentation.layout.orientation,
		)
			? frame.presentation.layout.orientation
			: selected.orientations[0];
		if (orientation === undefined) {
			return;
		}

		this.dispatch({
			type: "change-layout",
			layout: {
				...frame.presentation.layout,
				revision: nextRevision(
					frame.presentation.layout.revision,
				),
				engineId: selectedId,
				orientation,
				options: {},
			},
			scope: "document",
		});
	};

	private readonly handleLayoutOptionInput = (event: Event): void => {
		const control = getLayoutOptionControl(event.target);
		if (!(control instanceof HTMLInputElement) || control.type !== "number") {
			return;
		}
		const request = this.createLayoutOptionRequest(control);
		if (request === null) {
			return;
		}
		this.dispatch({
			type: "preview-presentation-patch",
			gestureId: request.gestureId,
			patch: request.patch,
			action: request.action,
		});
	};

	private readonly handleLayoutOptionChange = (event: Event): void => {
		const control = getLayoutOptionControl(event.target);
		if (control === null) {
			return;
		}
		const request = this.createLayoutOptionRequest(control);
		if (request === null) {
			return;
		}
		if (control instanceof HTMLInputElement && control.type === "number") {
			this.dispatch({
				type: "preview-presentation-patch",
				gestureId: request.gestureId,
				patch: request.patch,
				action: request.action,
			});
			this.dispatch({
				type: "commit-presentation-preview",
				gestureId: request.gestureId,
			});
			return;
		}
		this.dispatch({
			type: "apply-presentation-patch",
			patch: request.patch,
			scope: "document",
			action: request.action,
		});
	};

	private readonly handleLayoutOptionKeyDown = (
		event: KeyboardEvent,
	): void => {
		if (event.key !== "Escape") {
			return;
		}
		const control = getLayoutOptionControl(event.target);
		const request =
			control === null ? null : this.createLayoutOptionRequest(control);
		if (request === null) {
			return;
		}
		event.preventDefault();
		this.dispatch({
			type: "cancel-presentation-preview",
			gestureId: request.gestureId,
		});
	};

	private createLayoutOptionRequest(
		control: HTMLInputElement | HTMLSelectElement,
	): {
		readonly gestureId: string;
		readonly patch: MindMapPresentationPatch;
		readonly action: MindMapPresentationHistoryAction;
	} | null {
		const frame = this.currentFrame;
		const key = control.dataset.obmindLayoutOptionKey;
		const capability = frame?.capabilities.layouts.find(
			(layout) => layout.engineId === frame.presentation.layout.engineId,
		);
		const definition = capability?.options.find(
			(option) => option.key === key,
		);
		if (
			frame?.document.status !== "ready" ||
			key === undefined ||
			definition === undefined
		) {
			return null;
		}
		const value = readLayoutOptionControlValue(control, definition);
		if (value === null) {
			return null;
		}
		return {
			gestureId: [
				"layout-option",
				frame.document.source.path,
				frame.presentation.layout.engineId,
				key,
			].join(":"),
			patch: {
				layout: {
					...frame.presentation.layout,
					revision: nextRevision(
						frame.presentation.layout.revision,
					),
					options: {
						...frame.presentation.layout.options,
						[key]: value,
					},
				},
			},
			action: createMindMapPresentationHistoryAction(
				"history.change-presentation",
			),
		};
	}

	private readonly handleStylePresetClick = (event: MouseEvent): void => {
		const frame = this.currentFrame;
		const target = event.target;
		const button =
			target instanceof Element
				? target.closest<HTMLButtonElement>(
						"button[data-obmind-style-id]",
					)
				: null;
		const selectedId = button?.dataset.obmindStyleId;
		const selectedStyle = frame?.capabilities.styles.find(
			(style) => style.id === selectedId,
		);
		if (
			button === null ||
			this.elements?.styleGrid.contains(button) !== true ||
			selectedStyle === undefined
		) {
			return;
		}

		this.dispatch({
			type: "change-style",
			styleId: selectedStyle.id,
			scope: "document",
		});
	};

	private readonly handlePalettePresetClick = (event: MouseEvent): void => {
		const frame = this.currentFrame;
		const target = event.target;
		const button =
			target instanceof Element
				? target.closest<HTMLButtonElement>(
						"button[data-obmind-palette-id]",
					)
				: null;
		const selectedId = button?.dataset.obmindPaletteId;
		const selectedPalette = frame?.capabilities.palettes.find(
			(palette) => palette.id === selectedId,
		);
		if (
			button === null ||
			this.elements?.paletteGrid.contains(button) !== true ||
			selectedPalette === undefined
		) {
			return;
		}

		this.dispatch({
			type: "change-palette",
			paletteId: selectedPalette.id,
			scope: "document",
		});
	};

	private readonly handleStyleEditorClick = (event: MouseEvent): void => {
		const conflictAction = getPresentationLibraryDraftConflictAction(
			event.target,
			"style",
		);
		if (conflictAction === "reload") {
			this.reloadStyleLibraryDraft();
			return;
		}
		const action = getLibraryEditorAction(event.target, "style");
		const frame = this.currentFrame;
		const selected = frame?.capabilities.styles.find(
			({ id }) => id === frame.presentation.theme.styleId,
		);
		if (
			action === null ||
			frame === null ||
			selected === undefined ||
			this.styleEditorDraft?.conflict !== null
		) {
			return;
		}
		if (
			action === "duplicate" &&
			frame.capabilities.presentationLibrary.duplicateRegisteredStyles
		) {
			this.dispatch({
				type: "manage-presentation-library",
				command: {
					type: "duplicate-style",
					sourceStyleId: selected.id,
					label: this.t("frontend.library.copyOf", {
						name: selected.label,
					}),
				},
			});
			return;
		}
		if (
			action === "delete" &&
			selected.editable &&
			frame.capabilities.presentationLibrary.deleteUserStyles &&
			!this.isPresentationLibraryEntryMutationInFlight("style", selected.id)
		) {
			this.dispatchPresentationLibraryCommand({
				type: "delete-style",
				styleId: selected.id,
				expectedRevision: selected.style.revision,
			});
		}
	};

	private readonly handleStyleEditorChange = (event: Event): void => {
		const control = getLibraryEditorControl(event.target, "style");
		const frame = this.currentFrame;
		const selected = frame?.capabilities.styles.find(
			({ id }) => id === frame.presentation.theme.styleId,
		);
		const storedDraft = this.styleEditorDraft;
		if (
			control === null ||
			frame === null ||
			selected === undefined ||
			storedDraft === null ||
			storedDraft.styleId !== selected.id ||
			storedDraft.conflict !== null ||
			!selected.editable ||
			!frame.capabilities.presentationLibrary.editUserStyles ||
			this.isPresentationLibraryEntryMutationInFlight("style", selected.id)
		) {
			return;
		}
		const change = createStyleLibraryDraftChange(control, storedDraft.draft);
		if (change === null) {
			return;
		}

		try {
			const draft = applyMindMapPresentationLibraryStyleDraftChange(
				storedDraft.draft,
				change,
			);
			this.styleEditorDraft = {
				...storedDraft,
				draft,
				isDirty: true,
			};
			if (event.type !== "change") {
				return;
			}
			this.dispatchPresentationLibraryCommand({
				type: "update-style",
				styleId: selected.id,
				expectedRevision: storedDraft.revision,
				definition:
					toMindMapPresentationLibraryStyleDefinition(draft),
			});
		} catch (error: unknown) {
			this.showInformationalStatus(
				this.t("frontend.library.updateStyleFailed", {
					error: this.getErrorMessage(error),
				}),
			);
		}
	};

	private readonly handlePaletteEditorClick = (event: MouseEvent): void => {
		const conflictAction = getPresentationLibraryDraftConflictAction(
			event.target,
			"palette",
		);
		if (conflictAction === "reload") {
			this.reloadPaletteLibraryDraft();
			return;
		}
		const action = getLibraryEditorAction(event.target, "palette");
		const frame = this.currentFrame;
		const selected = frame?.capabilities.palettes.find(
			({ id }) => id === frame.presentation.theme.paletteId,
		);
		if (
			action === null ||
			frame === null ||
			selected === undefined ||
			this.paletteEditorDraft?.conflict !== null
		) {
			return;
		}
		if (
			action === "duplicate" &&
			frame.capabilities.presentationLibrary.duplicateRegisteredPalettes
		) {
			this.dispatch({
				type: "manage-presentation-library",
				command: {
					type: "duplicate-palette",
					sourcePaletteId: selected.id,
					label: this.t("frontend.library.copyOf", {
						name: selected.label,
					}),
				},
			});
			return;
		}
		if (
			action === "delete" &&
			selected.editable &&
			frame.capabilities.presentationLibrary.deleteUserPalettes &&
			!this.isPresentationLibraryEntryMutationInFlight("palette", selected.id)
		) {
			this.dispatchPresentationLibraryCommand({
				type: "delete-palette",
				paletteId: selected.id,
				expectedRevision: selected.palette.revision,
			});
		}
	};

	private readonly handlePaletteEditorChange = (event: Event): void => {
		const control = getLibraryEditorControl(event.target, "palette");
		const frame = this.currentFrame;
		const selected = frame?.capabilities.palettes.find(
			({ id }) => id === frame.presentation.theme.paletteId,
		);
		const storedDraft = this.paletteEditorDraft;
		if (
			control === null ||
			frame === null ||
			selected === undefined ||
			storedDraft === null ||
			storedDraft.paletteId !== selected.id ||
			storedDraft.conflict !== null ||
			!selected.editable ||
			!frame.capabilities.presentationLibrary.editUserPalettes ||
			this.isPresentationLibraryEntryMutationInFlight("palette", selected.id)
		) {
			return;
		}
		const change = createPaletteLibraryDraftChange(control);
		if (change === null) {
			return;
		}

		try {
			const draft = applyMindMapPresentationLibraryPaletteDraftChange(
				storedDraft.draft,
				change,
			);
			this.paletteEditorDraft = {
				...storedDraft,
				draft,
				isDirty: true,
			};
			if (event.type !== "change") {
				return;
			}
			this.dispatchPresentationLibraryCommand({
				type: "update-palette",
				paletteId: selected.id,
				expectedRevision: storedDraft.revision,
				definition:
					toMindMapPresentationLibraryPaletteDefinition(draft),
			});
			if (change.type === "set-light-overrides-enabled") {
				const container = this.elements?.paletteEditor;
				if (container !== undefined) {
					delete container.dataset.obmindEditorSignature;
				}
				this.updatePaletteLibraryEditor(frame);
			}
		} catch (error: unknown) {
			this.showInformationalStatus(
				this.t("frontend.library.updatePaletteFailed", {
					error: this.getErrorMessage(error),
				}),
			);
		}
	};

	private readonly handleGlobalFont = (): void => {
		const frame = this.currentFrame;
		const fontFamilyId = this.elements?.fontFamilySelect.value;
		if (
			frame === null ||
			fontFamilyId === undefined ||
			!frame.capabilities.globalFonts.some(
				(font) => font.id === fontFamilyId,
			)
		) {
			return;
		}
		this.dispatch({
			type: "change-global-font",
			fontFamilyId,
			scope: "document",
		});
	};

	private readonly handleConnectorWidth = (): void => {
		const frame = this.currentFrame;
		const connectorWidthId = this.elements?.connectorWidthSelect.value;
		if (
			frame === null ||
			connectorWidthId === undefined ||
			!frame.capabilities.connectorWidths.some(
				(width) => width.id === connectorWidthId,
			)
		) {
			return;
		}
		this.dispatch({
			type: "change-connector-width",
			connectorWidthId,
			scope: "document",
		});
	};

	private readonly handleConnectorProfile = (): void => {
		const frame = this.currentFrame;
		const connectorProfileId =
			this.elements?.connectorProfileSelect.value;
		if (
			frame === null ||
			connectorProfileId === undefined ||
			!frame.capabilities.connectorProfiles.some(
				(profile) => profile.id === connectorProfileId,
			)
		) {
			return;
		}
		this.dispatch({
			type: "change-connector-profile",
			connectorProfileId,
			scope: "document",
		});
	};

	private readonly handleSelectedFormattingInput = (event: Event): void => {
		const control = getSelectedFormattingControl(event.target);
		if (!(control instanceof HTMLInputElement)) {
			return;
		}
		const request = this.createSelectedFormattingRequest(control);
		if (request === null) {
			return;
		}
		this.dispatch({
			type: "preview-presentation-patch",
			gestureId: request.gestureId,
			patch: request.patch,
			action: request.action,
		});
	};

	private readonly handleSelectedFormattingChange = (event: Event): void => {
		const control = getSelectedFormattingControl(event.target);
		if (control === null) {
			return;
		}
		const request = this.createSelectedFormattingRequest(control);
		if (request === null) {
			return;
		}
		if (control instanceof HTMLSelectElement) {
			this.dispatch({
				type: "apply-presentation-patch",
				patch: request.patch,
				scope: "document",
				action: request.action,
			});
			return;
		}
		this.dispatch({
			type: "preview-presentation-patch",
			gestureId: request.gestureId,
			patch: request.patch,
			action: request.action,
		});
		this.dispatch({
			type: "commit-presentation-preview",
			gestureId: request.gestureId,
		});
	};

	private readonly handleSelectedFormattingClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const frame = this.currentFrame;
		if (frame?.document.status !== "ready") {
			return;
		}
		if (
			target.closest<HTMLButtonElement>(
				"button[data-obmind-formatting-copy]",
			) !== null
		) {
			const primaryId =
				frame.interaction.primarySelectedNodeId ??
				frame.interaction.selectedNodeIds.values().next().value;
			if (primaryId !== undefined) {
				this.copyStyleFromNode(frame, primaryId);
			}
			return;
		}
		if (
			target.closest<HTMLButtonElement>(
				"button[data-obmind-formatting-paste]",
			) !== null
		) {
			this.pasteStyleToNodes(frame, [...frame.interaction.selectedNodeIds]);
			return;
		}
		if (
			target.closest<HTMLButtonElement>(
				"button[data-obmind-formatting-reset]",
			) === null
		) {
			return;
		}
		const nodeIds = [...frame.interaction.selectedNodeIds];
		if (nodeIds.length === 0) {
			return;
		}
		this.dispatch({
			type: "apply-presentation-patch",
			patch: {
				nodes: createMindMapNodeFormattingPatch(
					frame.presentation.nodes,
					nodeIds,
					{ type: "reset" },
				),
			},
			scope: "document",
			action: createMindMapPresentationHistoryAction(
				"frontend.format.resetSelected",
			),
		});
	};

	private readonly handleSelectedFormattingKeyDown = (
		event: KeyboardEvent,
	): void => {
		if (event.key !== "Escape") {
			return;
		}
		const control = getSelectedFormattingControl(event.target);
		const request =
			control === null
				? null
				: this.createSelectedFormattingRequest(control);
		if (request === null) {
			return;
		}
		event.preventDefault();
		this.dispatch({
			type: "cancel-presentation-preview",
			gestureId: request.gestureId,
		});
	};

	private createSelectedFormattingRequest(
		control: HTMLInputElement | HTMLSelectElement,
	): {
		readonly gestureId: string;
		readonly patch: MindMapPresentationPatch;
		readonly action: MindMapPresentationHistoryAction;
	} | null {
		const frame = this.currentFrame;
		const field = control.dataset.obmindFormattingField;
		if (
			frame?.document.status !== "ready" ||
			field === undefined
		) {
			return null;
		}
		const nodeIds = [...frame.interaction.selectedNodeIds].sort();
		if (nodeIds.length === 0) {
			return null;
		}
		const command = createSelectedFormattingCommand(
			field,
			control.value,
			frame.capabilities.nodeShapes,
		);
		if (command === null) {
			return null;
		}
		return {
			gestureId: [
				"selected-topics",
				field,
				frame.document.document.sourceRevision,
				...nodeIds,
			].join(":"),
			patch: {
				nodes: createMindMapNodeFormattingPatch(
					frame.presentation.nodes,
					nodeIds,
					command,
				),
			},
			action: createMindMapPresentationHistoryAction(
				"history.change-presentation",
			),
		};
	}

	private readonly handleAppearance = (): void => {
		const appearanceMode = this.elements?.appearanceSelect.value;
		if (!isAppearanceMode(appearanceMode)) {
			return;
		}

		this.dispatch({
			type: "change-appearance",
			appearanceMode,
		});
	};

	private readonly handleLanguage = (): void => {
		const language = this.elements?.languageSelect.value;
		if (!isObMindLanguage(language)) {
			return;
		}
		this.dispatch({ type: "change-language", language });
	};

	private readonly handleSidebarTabClick = (event: MouseEvent): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const tabId = target.closest<HTMLButtonElement>(
			"button[data-obmind-sidebar-tab]",
		)?.dataset.obmindSidebarTab;
		if (!isSidebarTabId(tabId)) {
			return;
		}
		this.activateSidebarTab(tabId, false);
	};

	private readonly handleSidebarTabKeyDown = (
		event: KeyboardEvent,
	): void => {
		const target = event.target;
		if (!(target instanceof Element)) {
			return;
		}
		const current = target.closest<HTMLButtonElement>(
			"button[data-obmind-sidebar-tab]",
		)?.dataset.obmindSidebarTab;
		if (!isSidebarTabId(current)) {
			return;
		}
		const currentIndex = SIDEBAR_TAB_ORDER.indexOf(current);
		let nextIndex: number | null = null;
		switch (event.key) {
			case "ArrowLeft":
			case "ArrowUp":
				nextIndex =
					(currentIndex - 1 + SIDEBAR_TAB_ORDER.length) %
					SIDEBAR_TAB_ORDER.length;
				break;
			case "ArrowRight":
			case "ArrowDown":
				nextIndex = (currentIndex + 1) % SIDEBAR_TAB_ORDER.length;
				break;
			case "Home":
				nextIndex = 0;
				break;
			case "End":
				nextIndex = SIDEBAR_TAB_ORDER.length - 1;
				break;
			default:
				return;
		}
		const next = SIDEBAR_TAB_ORDER[nextIndex];
		if (next === undefined) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		this.activateSidebarTab(next, true);
	};

	private activateSidebarTab(tabId: SidebarTabId, focusTab: boolean): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const changed = this.activeSidebarTab !== tabId;
		this.activeSidebarTab = tabId;
		applySidebarTabState(
			elements.sidebarTabs,
			elements.sidebarPanels,
			tabId,
		);
		if (changed) {
			elements.sidebarScroll.scrollTop = 0;
		}
		if (focusTab) {
			elements.sidebarTabs[tabId].focus();
		}
	}

	private readonly handleSidebarToggle = (): void => {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const slideshow = this.currentFrame?.slideshow;
		if (
			slideshow !== undefined &&
			(isMindMapSlideshowActive(slideshow) || slideshow.status === "stale")
		) {
			return;
		}
		const isOpen = elements.root.classList.toggle("obmind-sidebar-open");
		if (!isOpen && elements.sidebar.contains(elements.sidebar.ownerDocument.activeElement)) {
			elements.sidebarToggle.focus();
		}
		elements.sidebar.inert = !isOpen;
		elements.sidebar.setAttribute(
			"aria-hidden",
			String(!isOpen),
		);
		elements.sidebarToggle.setAttribute(
			"aria-pressed",
			String(isOpen),
		);
		elements.sidebarToggle.setAttribute("aria-expanded", String(isOpen));
	};

	private readonly handleExportOpen = (): void => {
		const frame = this.currentFrame;
		const elements = this.elements;
		if (
			frame?.document.status !== "ready" ||
			elements === null ||
			!this.isExportAvailable()
		) {
			return;
		}

		if (this.exportModal !== null) {
			this.exportModal.focus();
			return;
		}

		const source = frame.document.source;
		const renderer = this.renderer;
		if (renderer === null) {
			return;
		}
		const capture = getMindMapExportSceneCapturer(renderer);
		const createSession = this.exportServices.createSession;
		if (capture === null) {
			return;
		}
		this.exportSession?.destroy();
		this.exportSession =
			createSession === undefined
				? null
				: createSession({
						capturer: {
							capture: (request, context) =>
								capture(
									request,
									context?.signal,
									(progress) =>
										reportMindMapExportCaptureProgressToUi(
											progress,
											context?.onProgress,
										),
								),
						},
						dependencies: this.exportServices.createDependencies(
							elements.root.ownerDocument,
						),
						getCurrentRevision: () => this.getCurrentExportSceneRevision(),
					});
		const modal = new BasicMindMapExportModal({
			container: elements.root,
			language: this.translator.language,
			defaultFileName: source.basename,
			capabilities: frame.capabilities.export,
			onPreflight: (options) => this.preflightMindMapExport(options),
			onConfirm: (options, onProgress) =>
				this.exportMindMap(options, onProgress),
			onRequestClose: () => {
				this.closeExportModal(modal.isBusy());
			},
		});
		this.exportModal = modal;
		modal.mount();
	};

	private isExportAvailable(): boolean {
		const frame = this.currentFrame;
		return (
			frame?.document.status === "ready" &&
			this.renderer !== null &&
			getMindMapExportSceneCapturer(this.renderer) !== null &&
			frame.capabilities.export.encoders.length > 0 &&
			frame.capabilities.export.scopes.length > 0
		);
	}

	private async preflightMindMapExport(
		options: MindMapExportOptions,
	): Promise<MindMapExportPlan> {
		const renderer = this.renderer;
		const capture =
			renderer === null
				? null
				: getMindMapExportSceneCapturer(renderer);
		const frame = this.currentFrame;
		if (
			capture === null ||
			frame?.document.status !== "ready" ||
			this.destroyed
		) {
			throw new ObMindLocalizedError(
				"frontend.export.preflightUnavailable",
			);
		}

		const controller = new AbortController();
		this.exportPreviewAbortController?.abort();
		this.exportPreviewAbortController = controller;
		try {
			if (this.exportSession !== null) {
				return await this.exportSession.getPlan(options, {
					signal: controller.signal,
				});
			}
			const scene = await this.getOrCaptureExportScene(
				capture,
				options.scope,
				controller.signal,
			);
			if (controller.signal.aborted) {
				throw new ObMindLocalizedError(
					"frontend.export.preflightCancelled",
				);
			}
			const encoder = getMindMapExportEncoderCapability(
				frame.capabilities.export,
				options.format,
			);
			const plan = this.exportServices.plan ?? planMindMapExport;
			return plan(scene, options, {
				limits: frame.capabilities.export.limits,
				encoder,
			});
		} finally {
			if (this.exportPreviewAbortController === controller) {
				this.exportPreviewAbortController = null;
			}
		}
	}

	private async exportMindMap(
		options: MindMapExportOptions,
		onProgress?: MindMapExportProgressListener,
	): Promise<void> {
		const renderer = this.renderer;
		const capture =
			renderer === null
				? null
				: getMindMapExportSceneCapturer(renderer);
		if (capture === null) {
			throw new ObMindLocalizedError(
				"frontend.export.rendererUnavailable",
			);
		}
		const ownerDocument = this.elements?.root.ownerDocument;
		if (ownerDocument === undefined) {
			throw new ObMindLocalizedError(
				"frontend.export.surfaceUnavailable",
			);
		}
		const operationKey = this.getExportSceneCacheKey(this.currentFrame);
		if (operationKey === null) {
			throw new ObMindLocalizedError(
				"frontend.export.mapUnavailable",
			);
		}

		const controller = new AbortController();
		this.exportAbortController?.abort();
		this.exportPreviewAbortController?.abort();
		this.exportAbortController = controller;
		const context: MindMapExportExecutionContext = {
			signal: controller.signal,
			onProgress,
		};
		try {
			const sink = this.exportServices.createArtifactSink(ownerDocument);
			if (this.exportSession !== null) {
				const artifact = await this.exportSession.exportToSink(
					options,
					{
						save: async (candidate) => {
							this.assertExportOperationCurrent(
								operationKey,
								controller.signal,
							);
							await sink.save(candidate);
						},
					},
					context,
				);
				this.assertExportOperationCurrent(operationKey, controller.signal);
				if (!this.destroyed) {
					this.showInformationalStatus(
						this.t("frontend.status.exported", {
							fileName: artifact.fileName,
						}),
					);
				}
				return;
			}

			onProgress?.({ phase: "capture", state: "started" });
			const scene = await this.getOrCaptureExportScene(
				capture,
				options.scope,
				controller.signal,
				(progress) =>
					reportMindMapExportCaptureProgressToUi(progress, onProgress),
			);
			onProgress?.({ phase: "capture", state: "completed", fraction: 1 });
			this.assertExportOperationCurrent(operationKey, controller.signal);
			this.assertExportSceneCurrent(scene);
			const dependencies = this.exportServices.createDependencies(
				ownerDocument,
			);
			const artifact = await this.exportServices.createArtifact(
				scene,
				options,
				dependencies,
				context,
			);
			this.assertExportOperationCurrent(operationKey, controller.signal);
			this.assertExportSceneCurrent(scene);
			onProgress?.({ phase: "save", state: "started" });
			await sink.save(artifact);
			this.assertExportOperationCurrent(operationKey, controller.signal);
			onProgress?.({ phase: "save", state: "completed", fraction: 1 });
			if (!this.destroyed) {
				this.showInformationalStatus(
					this.t("frontend.status.exported", {
						fileName: artifact.fileName,
					}),
				);
			}
		} finally {
			if (this.exportAbortController === controller) {
				this.exportAbortController = null;
			}
		}
	}

	private closeExportModal(cancelExport = false): void {
		if (cancelExport) {
			this.exportAbortController?.abort();
		}
		this.exportPreviewAbortController?.abort();
		this.clearExportSceneCache();
		const session = this.exportSession;
		this.exportSession = null;
		session?.destroy();
		const modal = this.exportModal;
		this.exportModal = null;
		modal?.destroy();
	}

	private async getOrCaptureExportScene(
		capture: (
			request: MindMapExportCaptureRequest,
			signal?: AbortSignal,
			onProgress?: (progress: MindMapExportCaptureProgress) => void,
		) => Promise<MindMapExportScene>,
		scope: MindMapExportScope,
		signal: AbortSignal,
		onProgress?: (progress: MindMapExportCaptureProgress) => void,
	): Promise<MindMapExportScene> {
		const cacheKey = this.getExportSceneCacheKey(this.currentFrame);
		if (cacheKey !== null && this.exportSceneCacheKey === cacheKey) {
			const cached = this.exportSceneCache.get(scope);
			if (cached !== undefined) {
				this.assertExportSceneCurrent(cached);
				return cached;
			}
		}

		const scene = await capture({ scope }, signal, onProgress);
		throwIfMindMapExportAborted(signal);
		this.assertExportSceneCurrent(scene);
		if (cacheKey !== null && cacheKey === this.getExportSceneCacheKey(this.currentFrame)) {
			if (this.exportSceneCacheKey !== cacheKey) {
				this.exportSceneCache.clear();
				this.exportSceneCacheKey = cacheKey;
			}
			this.exportSceneCache.set(scope, scene);
		}
		return scene;
	}

	private getExportSceneCacheKey(
		frame: MindMapFrontendFrame | null,
	): string | null {
		if (frame?.document.status !== "ready") {
			return null;
		}
		return [
			frame.document.source.path,
			frame.document.document.sourceRevision,
			String(frame.presentation.revision),
			frame.colorScheme,
			[...frame.interaction.collapsedNodeIds].sort().join("\u0000"),
		].join("\u0001");
	}

	private clearExportSceneCache(): void {
		this.exportSceneCache.clear();
		this.exportSceneCacheKey = null;
		this.exportSession?.invalidate();
	}

	private assertExportOperationCurrent(
		expectedKey: string,
		signal: AbortSignal,
	): void {
		throwIfMindMapExportAborted(signal);
		if (this.getExportSceneCacheKey(this.currentFrame) !== expectedKey) {
			this.clearExportSceneCache();
			throw new ObMindLocalizedError("frontend.export.changed");
		}
	}

	private assertExportSceneCurrent(scene: MindMapExportScene): void {
		const revision = this.getCurrentExportSceneRevision();
		if (revision === null || !isMindMapExportSceneCurrent(scene, revision)) {
			this.clearExportSceneCache();
			throw new ObMindLocalizedError("frontend.export.changed");
		}
	}

	private getCurrentExportSceneRevision(): MindMapExportSceneRevision | null {
		const frame = this.currentFrame;
		if (frame?.document.status !== "ready") {
			return null;
		}
		return {
			sourcePath: frame.document.source.path,
			sourceRevision: frame.document.document.sourceRevision,
			presentationRevision: frame.presentation.revision,
		};
	}

	private dispatch(
		event: Parameters<MindMapFrontendEventSink>[0],
		onSettled?: () => void,
	): void {
		this.eventTail = this.eventTail
			.then(async () => {
				if (this.destroyed) {
					return;
				}
					await this.eventSink(event);
					onSettled?.();
				})
				.catch((error: unknown) => {
					onSettled?.();
					if (this.destroyed) {
						return;
					}
					if (
						(event.type === "change-appearance" ||
							event.type === "change-language") &&
						this.currentFrame !== null
					) {
						this.updateAppearanceSelect(this.currentFrame);
						this.updateLanguageSelect(this.translator.language);
					}
					const message = this.getErrorMessage(error);
					const editRecovery = getFailedMindMapEditRecovery(event);
					if (editRecovery !== null) {
						this.renderer?.beginNodeEdit(
							editRecovery.nodeId,
							editRecovery.text,
						);
					}
					const isNodeMutation =
						event.type === "edit-node-text" ||
							event.type === "create-node" ||
							event.type === "move-node" ||
							event.type === "execute-topic-command";
					this.showInformationalStatus(
						isNodeMutation
							? this.t("frontend.status.nodeUpdateFailedSummary")
							: this.t("frontend.status.actionFailed"),
						message,
					);
					if (this.elements !== null) {
						this.elements.status.title = message;
					}
				});
	}
}

function getPresentationLibraryDraftConflictSignature(
	conflict: MindMapPresentationLibraryDraftConflict | null,
): string {
	return conflict === null
		? "clean"
		: [
				conflict.entryKind,
				conflict.entryId,
				String(conflict.baseRevision),
				String(conflict.authoritativeRevision),
			].join(":");
}

function getPresentationLibraryMutationTarget(
	command: MindMapPresentationLibraryCommand,
): {
	readonly entryKind: MindMapPresentationLibraryEntryKind;
	readonly entryId: string;
} | null {
	switch (command.type) {
		case "update-style":
		case "delete-style":
			return { entryKind: "style", entryId: command.styleId };
		case "update-palette":
		case "delete-palette":
			return { entryKind: "palette", entryId: command.paletteId };
		case "duplicate-style":
		case "duplicate-palette":
			return null;
	}
}

interface BasicMindMapDeckExportRequest {
	readonly deckId: string;
	readonly format: MindMapAuthoredDeckExportFormat;
	readonly fileName: string;
	readonly framesPerSecond: number;
}

interface BasicMindMapModalBackgroundState {
	readonly element: HTMLElement;
	readonly inert: boolean;
	readonly ariaHidden: string | null;
}

function isBasicMindMapHtmlElement(
	value: unknown,
	ownerDocument: Document,
): value is HTMLElement {
	const HTMLElementConstructor = ownerDocument.defaultView?.HTMLElement;
	return (
		HTMLElementConstructor !== undefined &&
		value instanceof HTMLElementConstructor
	);
}

/**
 * Keeps one DOM-owned dialog modal without coupling it to either export
 * workflow. The host continues to own all export state; this boundary only
 * manages focus and the temporary accessibility isolation of sibling chrome.
 */
class BasicMindMapModalAccessibilityBoundary {
	private readonly opener: HTMLElement | null;
	private readonly background: readonly BasicMindMapModalBackgroundState[];
	private destroyed = false;

	public constructor(
		private readonly container: HTMLElement,
		private readonly overlay: HTMLElement,
		private readonly dialog: HTMLElement,
		private readonly initialFocus: HTMLElement,
	) {
		const activeElement = container.ownerDocument.activeElement;
		this.opener = isBasicMindMapHtmlElement(
			activeElement,
			container.ownerDocument,
		)
			? activeElement
			: null;
		this.background = Array.from(container.children)
			.filter(
				(child): child is HTMLElement =>
					isBasicMindMapHtmlElement(child, container.ownerDocument) &&
					child !== overlay,
			)
			.map((element) => ({
				element,
				inert: element.inert,
				ariaHidden: element.getAttribute("aria-hidden"),
			}));
	}

	public mount(): void {
		if (this.destroyed) {
			return;
		}
		for (const state of this.background) {
			state.element.inert = true;
			state.element.setAttribute("aria-hidden", "true");
		}
		this.dialog.addEventListener("keydown", this.handleKeyDown);
		this.focusInitial();
	}

	public focusInitial(): void {
		if (this.destroyed) {
			return;
		}
		const focusTarget = this.getFocusableElements().includes(this.initialFocus)
			? this.initialFocus
			: (this.getFocusableElements()[0] ?? this.dialog);
		focusTarget.focus({ preventScroll: true });
	}

	public destroy(): void {
		if (this.destroyed) {
			return;
		}
		this.destroyed = true;
		this.dialog.removeEventListener("keydown", this.handleKeyDown);
		for (const state of this.background) {
			state.element.inert = state.inert;
			if (state.ariaHidden === null) {
				state.element.removeAttribute("aria-hidden");
			} else {
				state.element.setAttribute("aria-hidden", state.ariaHidden);
			}
		}
		if (this.opener?.isConnected) {
			this.opener.focus({ preventScroll: true });
		}
	}

	private readonly handleKeyDown = (event: KeyboardEvent): void => {
		if (event.key !== "Tab") {
			return;
		}
		const focusable = this.getFocusableElements();
		if (focusable.length === 0) {
			event.preventDefault();
			this.dialog.focus({ preventScroll: true });
			return;
		}
		const activeElement = this.dialog.ownerDocument.activeElement;
		const activeIndex =
			isBasicMindMapHtmlElement(activeElement, this.dialog.ownerDocument)
				? focusable.indexOf(activeElement)
				: -1;
		if (event.shiftKey) {
			if (activeIndex <= 0) {
				event.preventDefault();
				focusable[focusable.length - 1]?.focus({ preventScroll: true });
			}
			return;
		}
		if (activeIndex === -1 || activeIndex === focusable.length - 1) {
			event.preventDefault();
			focusable[0]?.focus({ preventScroll: true });
		}
	};

	private getFocusableElements(): HTMLElement[] {
		return Array.from(
			this.dialog.querySelectorAll<HTMLElement>(
				'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
			),
		).filter(
			(element) =>
				element.tabIndex >= 0 &&
				!element.hidden &&
				element.closest('[hidden], [aria-hidden="true"], [inert]') === null,
		);
	}
}

interface BasicMindMapDeckExportModalOptions {
	readonly container: HTMLElement;
	readonly language: ObMindLanguage;
	readonly deckId: string;
	readonly defaultFileName: string;
	readonly capabilities: MindMapAuthoredDeckExportCapabilities;
	readonly progress: MindMapAuthoredDeckExportProgress;
	readonly onRequest: (request: BasicMindMapDeckExportRequest) => void;
	readonly onRequestClose: () => void;
}

interface BasicMindMapDeckExportModalElements {
	readonly overlay: HTMLElement;
	readonly dialog: HTMLElement;
	readonly form: HTMLFormElement;
	readonly fileNameInput: HTMLInputElement;
	readonly formatSelect: HTMLSelectElement;
	readonly framesPerSecondInput: HTMLInputElement;
	readonly status: HTMLElement;
	readonly progress: HTMLElement;
	readonly progressMessage: HTMLElement;
	readonly progressTrack: HTMLProgressElement;
	readonly cancelButton: HTMLButtonElement;
	readonly confirmButton: HTMLButtonElement;
}

/**
 * Small, host-driven saved-deck export dialog. It intentionally has no scene,
 * renderer, Vault, Blob, or download access: those remain host/export ports.
 */
class BasicMindMapDeckExportModal {
	private readonly options: BasicMindMapDeckExportModalOptions;
	private translator: ObMindTranslator;
	private elements: BasicMindMapDeckExportModalElements | null = null;
	private accessibilityBoundary: BasicMindMapModalAccessibilityBoundary | null =
		null;
	private progress: MindMapAuthoredDeckExportProgress;
	private capabilities: MindMapAuthoredDeckExportCapabilities;
	private busy = false;
	private destroyed = false;

	public constructor(options: BasicMindMapDeckExportModalOptions) {
		this.options = options;
		this.translator = createObMindTranslator(options.language);
		this.progress = options.progress;
		this.capabilities = options.capabilities;
	}

	public get deckId(): string {
		return this.options.deckId;
	}

	private t(
		key: ObMindTranslationKey,
		values?: ObMindTranslationValues,
	): string {
		return this.translator.t(key, values);
	}

	public isBusy(): boolean {
		return this.busy;
	}

	public setLanguage(language: ObMindLanguage): void {
		if (this.translator.language === language) {
			return;
		}
		this.translator = createObMindTranslator(language);
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		refreshLocalizedElements(elements.overlay, this.translator);
		this.updateFormatOptions();
		this.renderProgress();
		this.setBusy(this.busy);
	}

	public mount(): void {
		if (this.destroyed || this.elements !== null) {
			return;
		}
		const ownerDocument = this.options.container.ownerDocument;
		const overlay = createElement(ownerDocument, "div", "obmind-deck-export-overlay");
		const dialog = createElement(ownerDocument, "section", "obmind-deck-export-dialog");
		dialog.tabIndex = -1;
		dialog.setAttribute("role", "dialog");
		dialog.setAttribute("aria-modal", "true");
		const titleId = `obmind-deck-export-title-${String(++basicFrontendControlSequence)}`;
		dialog.setAttribute("aria-labelledby", titleId);

		const heading = createElement(ownerDocument, "h2", "obmind-deck-export-title");
		heading.id = titleId;
		setLocalizedText(heading, "frontend.deck.export.title", this.translator);
		const description = createElement(ownerDocument, "p", "obmind-deck-export-description");
		setLocalizedText(description, "frontend.deck.export.description", this.translator);

		const form = createElement(ownerDocument, "form", "obmind-deck-export-form");
		const fileNameInput = createElement(ownerDocument, "input", "obmind-inspector-input obmind-deck-export-file-name");
		fileNameInput.type = "text";
		fileNameInput.value = this.options.defaultFileName;
		fileNameInput.maxLength = 180;
		fileNameInput.autocomplete = "off";
		setLocalizedAttribute(fileNameInput, "aria-label", "frontend.deck.export.fileName.aria", this.translator);
		const fileNameField = createDeckExportField(ownerDocument, "frontend.deck.export.fileName", fileNameInput, this.translator);

		const formatSelect = createElement(ownerDocument, "select", "dropdown obmind-deck-export-format");
		setLocalizedAttribute(formatSelect, "aria-label", "frontend.deck.export.format.aria", this.translator);
		const formatField = createDeckExportField(ownerDocument, "frontend.deck.export.format", formatSelect, this.translator);

		const framesPerSecondInput = createElement(ownerDocument, "input", "obmind-inspector-input obmind-deck-export-fps");
		framesPerSecondInput.type = "number";
		framesPerSecondInput.min = "1";
		framesPerSecondInput.max = "60";
		framesPerSecondInput.step = "1";
		framesPerSecondInput.value = String(this.options.capabilities.defaultFramesPerSecond);
		setLocalizedAttribute(framesPerSecondInput, "aria-label", "frontend.deck.export.fps.aria", this.translator);
		const fpsField = createDeckExportField(ownerDocument, "frontend.deck.export.fps", framesPerSecondInput, this.translator);

		form.append(fileNameField, formatField, fpsField);
		const status = createElement(ownerDocument, "p", "obmind-deck-export-status");
		status.setAttribute("role", "status");
		status.setAttribute("aria-live", "polite");
		status.hidden = true;
		const progress = createElement(ownerDocument, "div", "obmind-deck-export-progress");
		progress.hidden = true;
		progress.setAttribute("role", "status");
		progress.setAttribute("aria-live", "polite");
		progress.setAttribute("aria-atomic", "true");
		const progressMessage = createElement(ownerDocument, "span", "obmind-deck-export-progress-message");
		progressMessage.id = `obmind-deck-export-progress-${String(
			++basicFrontendControlSequence,
		)}`;
		const progressTrack = createElement(ownerDocument, "progress", "obmind-deck-export-progress-track");
		progressTrack.max = 1;
		progressTrack.value = 0;
		progressTrack.setAttribute("aria-labelledby", progressMessage.id);
		progressTrack.setAttribute("aria-valuemin", "0");
		progressTrack.setAttribute("aria-valuemax", "1");
		progressTrack.setAttribute("aria-valuetext", "");
		progress.append(progressMessage, progressTrack);

		const actions = createElement(ownerDocument, "div", "obmind-deck-export-actions");
		const cancelButton = createElement(ownerDocument, "button", "obmind-export-button obmind-export-button-secondary");
		cancelButton.type = "button";
		setLocalizedText(cancelButton, "frontend.deck.export.cancel", this.translator);
		const confirmButton = createElement(ownerDocument, "button", "obmind-export-button obmind-export-button-primary");
		confirmButton.type = "submit";
		setLocalizedText(confirmButton, "frontend.deck.export.confirm", this.translator);
		actions.append(cancelButton, confirmButton);

		form.append(status, progress, actions);
		dialog.append(heading, description, form);
		overlay.append(dialog);
		this.options.container.append(overlay);
		this.elements = {
			overlay,
			dialog,
			form,
			fileNameInput,
			formatSelect,
			framesPerSecondInput,
			status,
			progress,
			progressMessage,
			progressTrack,
			cancelButton,
			confirmButton,
		};
		formatSelect.addEventListener("change", this.handleFormatChange);
		framesPerSecondInput.addEventListener("change", this.handleFormatChange);
		form.addEventListener("submit", this.handleSubmit);
		cancelButton.addEventListener("click", this.handleCancel);
		overlay.addEventListener("click", this.handleOverlayClick);
		dialog.addEventListener("keydown", this.handleKeyDown);
		this.accessibilityBoundary = new BasicMindMapModalAccessibilityBoundary(
			this.options.container,
			overlay,
			dialog,
			fileNameInput,
		);
		this.accessibilityBoundary.mount();
		this.updateFormatOptions();
		this.update({
			capabilities: this.capabilities,
			progress: this.progress,
		});
	}

	public update(frame: MindMapAuthoredDeckExportFrame): void {
		if (this.destroyed) {
			return;
		}
		this.progress = frame.progress;
		this.capabilities = frame.capabilities;
		this.updateFormatOptions(frame.capabilities);
		const active = isMindMapAuthoredDeckExportActive(frame.progress.status);
		this.busy = active;
		this.renderProgress();
		this.setBusy(active);
	}

	public focus(): void {
		this.accessibilityBoundary?.focusInitial();
	}

	public destroy(): void {
		if (this.destroyed) {
			return;
		}
		this.destroyed = true;
		const elements = this.elements;
		if (elements !== null) {
			elements.formatSelect.removeEventListener("change", this.handleFormatChange);
			elements.framesPerSecondInput.removeEventListener("change", this.handleFormatChange);
			elements.form.removeEventListener("submit", this.handleSubmit);
			elements.cancelButton.removeEventListener("click", this.handleCancel);
			elements.overlay.removeEventListener("click", this.handleOverlayClick);
			elements.dialog.removeEventListener("keydown", this.handleKeyDown);
			elements.overlay.remove();
			this.accessibilityBoundary?.destroy();
			this.accessibilityBoundary = null;
		}
		this.elements = null;
	}

	private readonly handleFormatChange = (): void => {
		this.updateFramesPerSecondVisibility();
		this.renderProgress();
	};

	private readonly handleSubmit = (event: SubmitEvent): void => {
		event.preventDefault();
		if (this.busy || this.destroyed) {
			return;
		}
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const fileName = elements.fileNameInput.value.trim();
		const format = elements.formatSelect.value;
		const framesPerSecond = Number(elements.framesPerSecondInput.value);
		if (fileName.length === 0) {
			this.setError(this.t("frontend.deck.export.fileName.required"));
			return;
		}
		if (!isMindMapAuthoredDeckExportFormat(format) || !this.capabilities.formats.includes(format)) {
			this.setError(this.t("frontend.deck.export.format.invalid"));
			return;
		}
		if (!Number.isFinite(framesPerSecond) || framesPerSecond < 1 || framesPerSecond > 60) {
			this.setError(this.t("frontend.deck.export.fps.invalid"));
			return;
		}
		this.busy = true;
		this.clearStatus();
		this.setBusy(true);
		try {
			this.options.onRequest({
				deckId: this.options.deckId,
				format,
				fileName,
				framesPerSecond: Math.round(framesPerSecond),
			});
		} catch {
			this.busy = false;
			this.setBusy(false);
			this.setError(this.t("frontend.deck.export.failed"));
		}
	};

	private readonly handleCancel = (): void => {
		this.options.onRequestClose();
	};

	private readonly handleOverlayClick = (event: MouseEvent): void => {
		if (event.target === this.elements?.overlay) {
			this.options.onRequestClose();
		}
	};

	private readonly handleKeyDown = (event: KeyboardEvent): void => {
		if (event.key === "Escape") {
			event.preventDefault();
			this.options.onRequestClose();
		}
	};

	private updateFormatOptions(
		capabilities: MindMapAuthoredDeckExportCapabilities = this.capabilities,
	): void {
		const elements = this.elements;
		const select = elements?.formatSelect;
		if (select === undefined || elements === null) {
			return;
		}
		const current = select.value;
		select.replaceChildren(
			...capabilities.formats.map((format) => {
				const option = createElement(select.ownerDocument, "option", "");
				option.value = format;
				option.textContent = getMindMapAuthoredDeckExportFormatLabel(format, this.translator);
				return option;
			}),
		);
		if (capabilities.formats.includes(current as MindMapAuthoredDeckExportFormat)) {
			select.value = current;
		} else if (capabilities.formats[0] !== undefined) {
			select.value = capabilities.formats[0];
		}
		const currentFps = Number(elements.framesPerSecondInput.value);
		if (!Number.isFinite(currentFps) || currentFps < 1 || currentFps > 60) {
			elements.framesPerSecondInput.value = String(
				Math.min(60, Math.max(1, Math.round(capabilities.defaultFramesPerSecond))),
			);
		}
		this.updateFramesPerSecondVisibility();
	}

	private updateFramesPerSecondVisibility(): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const visible = elements.formatSelect.value === "webm";
		elements.framesPerSecondInput.hidden = !visible;
		const fpsField = elements.framesPerSecondInput.closest<HTMLElement>(".obmind-deck-export-field");
		if (fpsField !== null) {
			fpsField.hidden = !visible;
		}
	}

	private renderProgress(): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		const progress = this.progress;
		const fraction = progress.fraction === null
			? progress.total > 0
				? Math.min(1, Math.max(0, progress.completed / progress.total))
				: 0
			: Math.min(1, Math.max(0, progress.fraction));
		const message = getMindMapAuthoredDeckExportProgressLabel(
			progress,
			this.translator,
		);
		elements.progressTrack.value = fraction;
		elements.progress.hidden = !isMindMapAuthoredDeckExportActive(progress.status);
		elements.progressMessage.textContent = message;
		elements.progressTrack.setAttribute("aria-valuetext", message);
		if (progress.status === "error" && progress.error !== null) {
			this.setError(this.t(progress.error.key, progress.error.values));
		} else if (progress.status === "completed") {
			this.setStatus(this.t("frontend.deck.export.completed", {
				fileName: progress.fileName ?? this.options.defaultFileName,
			}));
		} else if (progress.status === "cancelled") {
			this.setStatus(this.t("frontend.deck.export.cancelled"));
		} else if (progress.status === "idle") {
			this.clearStatus();
		}
	}

	private setBusy(busy: boolean): void {
		this.busy = busy;
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		elements.fileNameInput.disabled = busy;
		elements.formatSelect.disabled = busy;
		elements.framesPerSecondInput.disabled = busy;
		elements.confirmButton.disabled = busy || this.capabilities.formats.length === 0;
		elements.cancelButton.textContent = this.t(
			busy ? "frontend.deck.export.cancelBusy" : "frontend.deck.export.cancel",
		);
	}

	private setStatus(message: string): void {
		const status = this.elements?.status;
		if (status === undefined) {
			return;
		}
		status.hidden = false;
		status.classList.remove("obmind-deck-export-status-error");
		status.textContent = message;
	}

	private clearStatus(): void {
		const status = this.elements?.status;
		if (status === undefined) {
			return;
		}
		status.hidden = true;
		status.classList.remove("obmind-deck-export-status-error");
		status.textContent = "";
	}

	private setError(message: string): void {
		const status = this.elements?.status;
		if (status === undefined) {
			return;
		}
		status.hidden = false;
		status.classList.add("obmind-deck-export-status-error");
		status.textContent = message;
	}
}

function createDeckExportField(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	control: HTMLElement,
	translator: ObMindTranslator,
): HTMLElement {
	const field = createElement(ownerDocument, "label", "obmind-deck-export-field");
	const caption = createElement(ownerDocument, "span", "obmind-deck-export-field-label");
	setLocalizedText(caption, labelKey, translator);
	field.append(caption, control);
	return field;
}

function isMindMapAuthoredDeckExportActive(
	status: MindMapAuthoredDeckExportProgress["status"],
): boolean {
	return status === "capturing" || status === "encoding" || status === "saving";
}

function isMindMapAuthoredDeckExportFormat(
	value: string,
): value is MindMapAuthoredDeckExportFormat {
	return (
		value === "pdf" ||
		value === "png-sequence" ||
		value === "jpeg-sequence" ||
		value === "webm"
	);
}

function getMindMapAuthoredDeckExportFormatLabel(
	format: MindMapAuthoredDeckExportFormat,
	translator: ObMindTranslator,
): string {
	const key: Readonly<Record<MindMapAuthoredDeckExportFormat, ObMindTranslationKey>> = {
		pdf: "frontend.deck.export.format.pdf",
		"png-sequence": "frontend.deck.export.format.png",
		"jpeg-sequence": "frontend.deck.export.format.jpeg",
		webm: "frontend.deck.export.format.webm",
	};
	return translator.t(key[format]);
}

function getMindMapAuthoredDeckExportProgressLabel(
	progress: MindMapAuthoredDeckExportProgress,
	translator: ObMindTranslator,
): string {
	if (progress.status === "capturing") {
		return translator.t("frontend.deck.export.progress.capturing");
	}
	if (progress.status === "encoding") {
		return translator.t("frontend.deck.export.progress.encoding");
	}
	if (progress.status === "saving") {
		return translator.t("frontend.deck.export.progress.saving");
	}
	return progress.status === "completed"
		? translator.t("frontend.deck.export.progress.completed")
		: translator.t("frontend.deck.export.progress.idle");
}

function hasMindMapAuthoredDeckExportCapability(
	frame: MindMapFrontendFrame,
	deck?: MindMapAuthoredDeck,
): boolean {
	return (
		frame.authoredDeckExport !== undefined &&
		frame.authoredDeckExport.capabilities.formats.length > 0 &&
		(deck === undefined ||
			(deck.slides.length > 0 &&
				deck.slides.length <= frame.authoredDeckExport.capabilities.maxSlides))
	);
}

interface BasicMindMapExportModalOptions {
	readonly container: HTMLElement;
	readonly language: ObMindLanguage;
	readonly defaultFileName: string;
	readonly capabilities: MindMapFrontendFrame["capabilities"]["export"];
	readonly onPreflight: (options: MindMapExportOptions) => Promise<MindMapExportPlan>;
	readonly onConfirm: (
		options: MindMapExportOptions,
		onProgress: MindMapExportProgressListener,
	) => Promise<void>;
	readonly onRequestClose: () => void;
}

interface BasicMindMapExportFormatPanelElements {
	readonly encoder: MindMapExportEncoderCapability;
	readonly panel: HTMLElement;
	readonly backgroundSelect: HTMLSelectElement | null;
	readonly pdfLayoutSelect: HTMLSelectElement | null;
	readonly dpiInput: HTMLInputElement | HTMLSelectElement | null;
	readonly safeDpiButton: HTMLButtonElement | null;
	readonly qualityInput: HTMLInputElement | null;
	readonly qualityValue: HTMLElement | null;
	readonly preflight: HTMLElement;
	readonly logicalValue: HTMLElement;
	readonly outputValue: HTMLElement;
	readonly memoryValue: HTMLElement;
	readonly safetyValue: HTMLElement;
	readonly diagnostics: HTMLElement;
}

interface BasicMindMapExportModalElements {
	readonly overlay: HTMLElement;
	readonly dialog: HTMLElement;
	readonly form: HTMLFormElement;
	readonly fileNameInput: HTMLInputElement;
	readonly scopeSelect: HTMLSelectElement;
	readonly tabs: ReadonlyMap<MindMapExportFormat, HTMLButtonElement>;
	readonly panels: ReadonlyMap<
		MindMapExportFormat,
		BasicMindMapExportFormatPanelElements
	>;
	readonly mutableControls: readonly (
		| HTMLInputElement
		| HTMLSelectElement
		| HTMLButtonElement
	)[];
	readonly progress: HTMLElement;
	readonly progressTrack: HTMLProgressElement;
	readonly progressMessage: HTMLElement;
	readonly status: HTMLElement;
	readonly cancelButton: HTMLButtonElement;
	readonly confirmButton: HTMLButtonElement;
}

/**
 * A renderer-independent confirmation surface. It owns only form state and
 * DOM listeners; capture, encoding, and artifact persistence remain injected
 * ports owned by the frontend host.
 */
class BasicMindMapExportModal {
	private readonly options: BasicMindMapExportModalOptions;
	private translator: ObMindTranslator;
	private elements: BasicMindMapExportModalElements | null = null;
	private accessibilityBoundary: BasicMindMapModalAccessibilityBoundary | null =
		null;
	private activeFormat: MindMapExportFormat | null = null;
	private preflightPlan: MindMapExportPlan | null = null;
	private preflightOptionsKey: string | null = null;
	private preflightTimer: number | null = null;
	private preflightTimerWindow: Window | null = null;
	private preflightGeneration = 0;
	private preflightPending = false;
	private busy = false;
	private destroyed = false;

	public constructor(options: BasicMindMapExportModalOptions) {
		this.options = options;
		this.translator = createObMindTranslator(options.language);
	}

	private t(
		key: ObMindTranslationKey,
		values?: ObMindTranslationValues,
	): string {
		return this.translator.t(key, values);
	}

	private getErrorMessage(error: unknown): string {
		if (error instanceof MindMapExportError) {
			return this.t(getMindMapExportErrorTranslationKey(error.code));
		}
		return localizeObMindError(
			error,
			this.translator,
			"frontend.export.error.unknown",
		);
	}

	/** Refresh copy in-place so the export form retains its selected options. */
	public setLanguage(language: ObMindLanguage): void {
		if (this.translator.language === language) {
			return;
		}
		this.translator = createObMindTranslator(language);
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		refreshLocalizedElements(elements.overlay, this.translator);
		for (const option of Array.from(elements.scopeSelect.options)) {
			const scope = option.value as MindMapExportScope;
			if (this.options.capabilities.scopes.includes(scope)) {
				option.textContent = getMindMapExportScopeLabel(scope, this.translator);
			}
		}
		for (const panel of elements.panels.values()) {
			for (const option of Array.from(panel.backgroundSelect?.options ?? [])) {
				option.textContent = this.t(
					option.value === "transparent"
						? "frontend.export.background.transparent"
						: "frontend.export.background.theme",
				);
			}
			if (panel.dpiInput instanceof HTMLSelectElement) {
				for (const option of Array.from(panel.dpiInput.options)) {
					const dpi = Number(option.value);
					if (Number.isFinite(dpi)) {
						option.textContent = this.t("frontend.export.dpi.option", {
							dpi: this.translator.formatNumber(dpi),
						});
					}
				}
			}
			if (panel.qualityInput !== null && panel.qualityValue !== null) {
				panel.qualityValue.textContent = formatMindMapExportPercent(
					Number(panel.qualityInput.value),
					this.translator,
				);
			}
		}
		this.updateActiveFormat(true);
		this.setBusy(this.busy);
	}

	public mount(): void {
		if (this.destroyed || this.elements !== null) {
			return;
		}
		const ownerDocument = this.options.container.ownerDocument;
		const overlay = createElement(
			ownerDocument,
			"div",
			"obmind-export-overlay",
		);
		const dialog = createElement(
			ownerDocument,
			"section",
			"obmind-export-dialog",
		);
		dialog.tabIndex = -1;
		dialog.setAttribute("role", "dialog");
		dialog.setAttribute("aria-modal", "true");
		const titleId = `obmind-export-title-${String(
			++basicFrontendControlSequence,
		)}`;
		dialog.setAttribute("aria-labelledby", titleId);

		const heading = createElement(
			ownerDocument,
			"h2",
			"obmind-export-title",
		);
		heading.id = titleId;
		setLocalizedText(heading, "frontend.export.title", this.translator);
		const description = createElement(
			ownerDocument,
			"p",
			"obmind-export-description",
		);
		setLocalizedText(
			description,
			"frontend.export.description",
			this.translator,
		);
		const form = createElement(
			ownerDocument,
			"form",
			"obmind-export-form",
		);

		const fileNameInput = createExportTextInput(
			ownerDocument,
			"frontend.export.fileName",
			"frontend.export.fileName.aria",
			this.options.defaultFileName,
			this.translator,
		);
		const scopeSelect = createExportSelectInput(
			ownerDocument,
			"frontend.export.content",
			"frontend.export.content.aria",
			this.options.capabilities.scopes.map((scope) => ({
				value: scope,
				label: getMindMapExportScopeLabel(scope, this.translator),
			})),
			this.translator,
		);
		const sharedFields = createElement(
			ownerDocument,
			"div",
			"obmind-export-shared-fields",
		);
		sharedFields.append(fileNameInput.field, scopeSelect.field);

		const encoders = getMindMapExportEncoderCapabilities(
			this.options.capabilities,
		);
		const tablist = createElement(
			ownerDocument,
			"div",
			"obmind-export-tablist",
		);
		tablist.setAttribute("role", "tablist");
		setLocalizedAttribute(
			tablist,
			"aria-label",
			"frontend.export.format.aria",
			this.translator,
		);
		tablist.style.setProperty(
			"--obmind-export-tab-count",
			String(Math.max(1, encoders.length)),
		);

		const tabIdPrefix = `obmind-export-format-${String(
			++basicFrontendControlSequence,
		)}`;
		const tabs = new Map<MindMapExportFormat, HTMLButtonElement>();
		const panels = new Map<
			MindMapExportFormat,
			BasicMindMapExportFormatPanelElements
		>();
		const mutableControls: (
			| HTMLInputElement
			| HTMLSelectElement
			| HTMLButtonElement
		)[] = [fileNameInput.input, scopeSelect.select];
		const panelContainer = createElement(
			ownerDocument,
			"div",
			"obmind-export-panels",
		);
		for (const encoder of encoders) {
			const tab = createElement(
				ownerDocument,
				"button",
				"obmind-export-tab",
			);
			const tabId = `${tabIdPrefix}-tab-${encoder.format}`;
			const panelId = `${tabIdPrefix}-panel-${encoder.format}`;
			tab.type = "button";
			tab.id = tabId;
			tab.dataset.obmindExportFormat = encoder.format;
			tab.setAttribute("role", "tab");
			tab.setAttribute("aria-controls", panelId);
			tab.setAttribute("aria-selected", "false");
			tab.tabIndex = -1;
			tab.textContent = encoder.label;
			tabs.set(encoder.format, tab);
			tablist.append(tab);

			const panel = createMindMapExportFormatPanel(
				ownerDocument,
				encoder,
				tabId,
				panelId,
				this.translator,
			);
			panels.set(encoder.format, panel);
			panelContainer.append(panel.panel);
			mutableControls.push(
				...getMindMapExportPanelControls(panel),
			);
		}
		const status = createElement(
			ownerDocument,
			"p",
			"obmind-export-status",
		);
		status.setAttribute("role", "status");
		status.setAttribute("aria-live", "polite");
		status.hidden = true;
		const progress = createElement(
			ownerDocument,
			"div",
			"obmind-export-progress",
		);
		progress.setAttribute("role", "status");
		progress.setAttribute("aria-live", "polite");
		progress.hidden = true;
		const progressMessage = createElement(
			ownerDocument,
			"span",
			"obmind-export-progress-message",
		);
		setLocalizedText(
			progressMessage,
			"frontend.export.preparing",
			this.translator,
		);
		const progressTrack = createElement(
			ownerDocument,
			"progress",
			"obmind-export-progress-track",
		);
		progressTrack.max = 1;
		progressTrack.value = 0;
		progress.append(progressMessage, progressTrack);

		const actions = createElement(
			ownerDocument,
			"div",
			"obmind-export-actions",
		);
		const cancelButton = createElement(
			ownerDocument,
			"button",
			"obmind-export-button obmind-export-button-secondary",
		);
		cancelButton.type = "button";
		setLocalizedText(
			cancelButton,
			"frontend.export.cancel",
			this.translator,
		);
		const confirmButton = createElement(
			ownerDocument,
			"button",
			"obmind-export-button obmind-export-button-primary",
		);
		confirmButton.type = "submit";
		actions.append(cancelButton, confirmButton);

		form.append(sharedFields, tablist, panelContainer, progress, status, actions);
		dialog.append(heading, description, form);
		overlay.append(dialog);
		this.options.container.append(overlay);

		this.elements = {
			overlay,
			dialog,
			form,
			fileNameInput: fileNameInput.input,
			scopeSelect: scopeSelect.select,
			tabs,
			panels,
			mutableControls,
			progress,
			progressTrack,
			progressMessage,
			status,
			cancelButton,
			confirmButton,
		};
		this.activeFormat = getPreferredExportFormat(encoders);
		scopeSelect.select.value = getPreferredExportScope(
			this.options.capabilities.scopes,
		);
		this.updateActiveFormat();

		form.addEventListener("submit", this.handleSubmit);
		for (const tab of tabs.values()) {
			tab.addEventListener("click", this.handleTabClick);
			tab.addEventListener("keydown", this.handleTabKeyDown);
		}
		scopeSelect.select.addEventListener("change", this.handlePreflightInput);
		for (const panel of panels.values()) {
			panel.backgroundSelect?.addEventListener(
				"change",
				this.handlePreflightInput,
			);
			panel.pdfLayoutSelect?.addEventListener(
				"change",
				this.handlePreflightInput,
			);
			panel.dpiInput?.addEventListener("input", this.handlePreflightInput);
			panel.dpiInput?.addEventListener("change", this.handlePreflightInput);
			panel.qualityInput?.addEventListener("input", this.handleQualityInput);
			panel.qualityInput?.addEventListener("change", this.handlePreflightInput);
			panel.safeDpiButton?.addEventListener("click", this.handleSafeDpi);
		}
		cancelButton.addEventListener("click", this.handleCancel);
		overlay.addEventListener("click", this.handleOverlayClick);
		overlay.addEventListener("keydown", this.handleKeyDown);
		this.accessibilityBoundary = new BasicMindMapModalAccessibilityBoundary(
			this.options.container,
			overlay,
			dialog,
			fileNameInput.input,
		);
		this.accessibilityBoundary.mount();
		this.schedulePreflight(0);
	}

	public focus(): void {
		this.accessibilityBoundary?.focusInitial();
	}

	public isBusy(): boolean {
		return this.busy;
	}

	public invalidatePreflight(): void {
		if (this.destroyed) {
			return;
		}
		this.clearPreflightTimer();
		this.preflightGeneration += 1;
		this.preflightPlan = null;
		this.preflightOptionsKey = null;
		this.preflightPending = false;
		if (!this.busy) {
			this.schedulePreflight(0);
		}
	}

	public destroy(): void {
		if (this.destroyed) {
			return;
		}
		this.destroyed = true;
		const elements = this.elements;
		if (elements !== null) {
			elements.form.removeEventListener("submit", this.handleSubmit);
			elements.scopeSelect.removeEventListener("change", this.handlePreflightInput);
			for (const tab of elements.tabs.values()) {
				tab.removeEventListener("click", this.handleTabClick);
				tab.removeEventListener("keydown", this.handleTabKeyDown);
			}
			for (const panel of elements.panels.values()) {
				panel.backgroundSelect?.removeEventListener(
					"change",
					this.handlePreflightInput,
				);
				panel.pdfLayoutSelect?.removeEventListener(
					"change",
					this.handlePreflightInput,
				);
				panel.dpiInput?.removeEventListener(
					"input",
					this.handlePreflightInput,
				);
				panel.dpiInput?.removeEventListener(
					"change",
					this.handlePreflightInput,
				);
				panel.qualityInput?.removeEventListener(
					"input",
					this.handleQualityInput,
				);
				panel.qualityInput?.removeEventListener(
					"change",
					this.handlePreflightInput,
				);
				panel.safeDpiButton?.removeEventListener("click", this.handleSafeDpi);
			}
			elements.cancelButton.removeEventListener(
				"click",
				this.handleCancel,
			);
			elements.overlay.removeEventListener(
				"click",
				this.handleOverlayClick,
			);
			elements.overlay.removeEventListener(
				"keydown",
				this.handleKeyDown,
			);
			elements.overlay.remove();
			this.accessibilityBoundary?.destroy();
			this.accessibilityBoundary = null;
		}
		this.clearPreflightTimer();
		this.elements = null;
	}

	private readonly handleSubmit = (event: Event): void => {
		event.preventDefault();
		if (this.busy || this.destroyed) {
			return;
		}
		let options: MindMapExportOptions;
		try {
			options = this.readOptions();
		} catch (error: unknown) {
			this.setError(this.getErrorMessage(error));
			return;
		}
		if (!this.isCurrentPlanExportable(options)) {
			this.setError(this.t("frontend.export.waitForEstimate"));
			return;
		}
		this.setBusy(true);
		void this.confirm(options);
	};

	private readonly handleTabClick = (event: Event): void => {
		const tab = event.currentTarget as HTMLButtonElement;
		const format = tab.dataset.obmindExportFormat as MindMapExportFormat;
		if (!this.elements?.tabs.has(format) || this.busy) {
			return;
		}
		this.activeFormat = format;
		this.updateActiveFormat();
		this.schedulePreflight(0);
	};

	private readonly handleTabKeyDown = (event: KeyboardEvent): void => {
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") {
			return;
		}
		const elements = this.elements;
		if (elements === null || this.busy) {
			return;
		}
		event.preventDefault();
		const formats = [...elements.tabs.keys()];
		const currentIndex = Math.max(0, formats.indexOf(this.activeFormat ?? formats[0]!));
		const nextIndex =
			event.key === "Home"
				? 0
				: event.key === "End"
					? formats.length - 1
					: (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + formats.length) % formats.length;
		const nextFormat = formats[nextIndex];
		if (nextFormat === undefined) {
			return;
		}
		this.activeFormat = nextFormat;
		this.updateActiveFormat();
		elements.tabs.get(nextFormat)?.focus();
		this.schedulePreflight(0);
	};

	private readonly handlePreflightInput = (): void => {
		this.schedulePreflight();
	};

	private readonly handleQualityInput = (): void => {
		const panel = this.getActivePanel();
		if (
			panel === null ||
			panel.qualityInput === null ||
			panel.qualityValue === null
		) {
			return;
		}
		panel.qualityValue.textContent = formatMindMapExportPercent(
			Number(panel.qualityInput.value),
			this.translator,
		);
		this.schedulePreflight();
	};

	private readonly handleSafeDpi = (): void => {
		const panel = this.getActivePanel();
		const safeDpi = getSafeMindMapExportDpi(panel, this.preflightPlan);
		if (
			panel === null ||
			panel.dpiInput === null ||
			typeof safeDpi !== "number" ||
			!Number.isFinite(safeDpi) ||
			this.busy
		) {
			return;
		}
		panel.dpiInput.value = String(Math.floor(safeDpi));
		this.schedulePreflight(0);
	};

	private readonly handleCancel = (): void => {
		this.options.onRequestClose();
	};

	private readonly handleOverlayClick = (event: MouseEvent): void => {
		if (event.target === this.elements?.overlay) {
			this.options.onRequestClose();
		}
	};

	private readonly handleKeyDown = (event: KeyboardEvent): void => {
		if (event.key === "Escape") {
			event.preventDefault();
			this.options.onRequestClose();
		}
	};

	private async confirm(options: MindMapExportOptions): Promise<void> {
		try {
			await this.options.onConfirm(options, this.handleProgress);
			if (!this.destroyed) {
				this.options.onRequestClose();
			}
		} catch (error: unknown) {
			if (!this.destroyed) {
				this.setError(
					this.t("frontend.export.failed", {
						error: this.getErrorMessage(error),
					}),
				);
				this.setBusy(false);
				if (this.preflightPlan === null) {
					this.schedulePreflight(0);
				}
			}
		}
	}

	private readOptions(strict = true): MindMapExportOptions {
		const elements = this.elements;
		const panel = this.getActivePanel();
		if (elements === null || panel === null || this.activeFormat === null) {
			throw new ObMindLocalizedError(
				"frontend.export.dialogUnavailable",
			);
		}
		const format = this.activeFormat;
		const scope = elements.scopeSelect.value as MindMapExportScope;
		if (
			!getMindMapExportEncoderCapabilities(this.options.capabilities).some(
				(encoder) => encoder.format === format,
			) ||
			!this.options.capabilities.scopes.includes(scope)
		) {
			throw new ObMindLocalizedError(
				"frontend.export.optionUnavailable",
			);
		}
		const dpi = panel.dpiInput === null ? null : Number(panel.dpiInput.value);
		if (
			strict &&
			panel.encoder.dpi !== null &&
			(!Number.isFinite(dpi) ||
				dpi === null ||
				dpi < panel.encoder.dpi.minimum ||
				dpi > panel.encoder.dpi.maximum)
		) {
			throw new ObMindLocalizedError("frontend.export.dpiRange", {
				minimum: this.translator.formatNumber(panel.encoder.dpi.minimum),
				maximum: this.translator.formatNumber(panel.encoder.dpi.maximum),
			});
		}
		const jpegQuality =
			panel.qualityInput === null ? null : Number(panel.qualityInput.value);
		if (
			strict &&
			panel.encoder.jpegQuality !== null &&
			(!Number.isFinite(jpegQuality) ||
				jpegQuality === null ||
				jpegQuality < panel.encoder.jpegQuality.minimum ||
				jpegQuality > panel.encoder.jpegQuality.maximum)
		) {
			throw new ObMindLocalizedError("frontend.export.jpegQuality");
		}
		const pdfLayout: MindMapExportPdfLayout | null =
			panel.pdfLayoutSelect === null
				? null
				: panel.pdfLayoutSelect.value === "tiled-a4"
					? "tiled-a4"
					: "single-page";
		return {
			format,
			fileName: elements.fileNameInput.value,
			scope,
			background:
				panel.backgroundSelect?.value === "transparent" &&
				panel.encoder.backgrounds.includes("transparent")
					? "transparent"
					: "theme",
			padding: 32,
			...(dpi === null ? {} : { dpi }),
			...(jpegQuality === null ? {} : { jpegQuality }),
			...(pdfLayout === null ? {} : { pdfLayout }),
		};
	}

	private updateActiveFormat(preservePreflight = false): void {
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		for (const [format, tab] of elements.tabs) {
			const active = format === this.activeFormat;
			tab.setAttribute("aria-selected", String(active));
			tab.tabIndex = active ? 0 : -1;
			elements.panels.get(format)!.panel.hidden = !active;
		}
		const panel = this.getActivePanel();
			elements.confirmButton.textContent = panel === null
				? this.t("frontend.export.confirm")
				: this.t("frontend.export.confirmFormat", {
					format: panel.encoder.label,
				});
		if (!preservePreflight) {
			this.preflightPlan = null;
			this.preflightOptionsKey = null;
		}
		this.renderPreflight();
	}

	private setBusy(busy: boolean): void {
		this.busy = busy;
		const elements = this.elements;
		if (elements === null) {
			return;
		}
		for (const input of elements.mutableControls) {
			input.disabled = busy;
		}
		elements.confirmButton.disabled = busy || !this.isCurrentPlanExportable();
			elements.cancelButton.textContent = busy
				? this.t("frontend.export.cancelBusy")
				: this.t("frontend.export.cancel");
		if (busy) {
			elements.status.hidden = true;
			elements.progress.hidden = false;
			elements.progressMessage.textContent = this.t(
				"frontend.export.preparing",
			);
			elements.progressTrack.value = 0;
		} else {
			elements.progress.hidden = true;
			this.renderPreflight();
		}
	}

	private setError(message: string): void {
		const status = this.elements?.status;
		if (status === undefined) {
			return;
		}
		status.hidden = false;
		status.textContent = message;
		status.classList.add("obmind-export-status-error");
	}

	private clearError(): void {
		const status = this.elements?.status;
		if (status === undefined) {
			return;
		}
		status.hidden = true;
		status.textContent = "";
		status.classList.remove("obmind-export-status-error");
	}

	private schedulePreflight(delay = 140): void {
		if (this.destroyed || this.busy) {
			return;
		}
		this.clearPreflightTimer();
		this.preflightPending = true;
		this.preflightPlan = null;
		this.preflightOptionsKey = null;
		this.clearError();
		this.renderPreflight();
		const generation = ++this.preflightGeneration;
		const ownerWindow = this.elements?.dialog.ownerDocument.defaultView ?? window;
		this.preflightTimerWindow = ownerWindow;
		this.preflightTimer = ownerWindow.setTimeout(() => {
			this.preflightTimer = null;
			this.preflightTimerWindow = null;
			void this.runPreflight(generation);
		}, delay);
	}

	private async runPreflight(generation: number): Promise<void> {
		let options: MindMapExportOptions;
		try {
			options = this.readOptions(false);
		} catch (error: unknown) {
			if (!this.destroyed && generation === this.preflightGeneration) {
				this.preflightPending = false;
					this.setError(this.getErrorMessage(error));
				this.renderPreflight();
			}
			return;
		}

		try {
			const plan = await this.options.onPreflight(options);
			if (this.destroyed || generation !== this.preflightGeneration || this.busy) {
				return;
			}
			this.preflightPlan = plan;
			this.preflightOptionsKey = getMindMapExportOptionsKey(options);
			this.preflightPending = false;
			this.clearError();
			this.renderPreflight();
		} catch (error: unknown) {
			if (this.destroyed || generation !== this.preflightGeneration || this.busy) {
				return;
			}
			this.preflightPending = false;
			this.setError(
				this.t("frontend.export.calculateFailed", {
					error: this.getErrorMessage(error),
				}),
			);
			this.renderPreflight();
		}
	}

	private renderPreflight(): void {
		const elements = this.elements;
		const panel = this.getActivePanel();
		if (elements === null || panel === null) {
			return;
		}
		const plan = this.preflightPlan;
		if (plan === null) {
			panel.preflight.dataset.obmindExportable = "pending";
			const calculating = this.t("frontend.export.calculating");
			panel.logicalValue.textContent = calculating;
			panel.outputValue.textContent = calculating;
			panel.memoryValue.textContent = calculating;
			panel.safetyValue.textContent = calculating;
			panel.diagnostics.textContent = this.preflightPending
				? this.t("frontend.export.calculatingDimensions")
				: this.t("frontend.export.setOptions");
			if (panel.safeDpiButton !== null) {
				panel.safeDpiButton.hidden = true;
			}
			elements.confirmButton.disabled = true;
			return;
		}

		panel.preflight.dataset.obmindExportable = String(plan.canExport);
		panel.logicalValue.textContent = formatMindMapExportDimensions(
			plan.logicalDimensions.width,
			plan.logicalDimensions.height,
			this.t("frontend.export.cssPx"),
			this.translator,
		);
		panel.outputValue.textContent =
			plan.rasterDimensions === null
				? panel.encoder.format === "pdf"
					? this.t("frontend.export.singlePagePdf")
					: this.t("frontend.export.vectorOutput")
				: formatMindMapExportDimensions(
						plan.rasterDimensions.pixelWidth,
						plan.rasterDimensions.pixelHeight,
						"px",
						this.translator,
					);
		panel.memoryValue.textContent =
			plan.rasterDimensions === null
				? this.t("frontend.export.noRgbaCanvas")
				: formatMindMapExportBytes(
					plan.estimatedRgbaBytes,
					this.translator,
				);
		panel.safetyValue.textContent =
			plan.maximumSafeDpi === null
				? this.t("frontend.export.notApplicable")
				: this.t("frontend.export.upToDpi", {
					dpi: this.translator.formatNumber(plan.maximumSafeDpi),
				});
		panel.diagnostics.textContent =
			plan.diagnostics.length === 0
				? plan.canExport
					? this.t("frontend.export.ready")
					: this.t("frontend.export.needsSettings")
				: plan.diagnostics
						.map((diagnostic) =>
							this.getExportDiagnosticMessage(diagnostic, plan),
						)
						.join(" ");

		if (panel.safeDpiButton !== null) {
			const requested = plan.requestedDpi;
			const safeDpi = getSafeMindMapExportDpi(panel, plan);
			const shouldOfferSafeDpi =
				safeDpi !== null &&
				requested !== null &&
				safeDpi !== requested;
			panel.safeDpiButton.hidden = !shouldOfferSafeDpi;
			panel.safeDpiButton.disabled = this.busy || !shouldOfferSafeDpi;
			if (shouldOfferSafeDpi) {
					panel.safeDpiButton.textContent = this.t(
						"frontend.export.useSafeDpi",
						{ dpi: this.translator.formatNumber(safeDpi) },
					);
			}
		}
		elements.confirmButton.disabled = this.busy || !this.isCurrentPlanExportable();
	}

	private readonly handleProgress = (progress: MindMapExportProgress): void => {
		const elements = this.elements;
		if (elements === null || this.destroyed) {
			return;
		}
		elements.progress.hidden = false;
		elements.progressTrack.value = advanceMindMapExportProgress(
			elements.progressTrack.value,
			progress,
		);
		elements.progressMessage.textContent = getMindMapExportProgressLabel(
			progress,
			this.translator,
		);
	};

	private getExportDiagnosticMessage(
		diagnostic: MindMapExportDiagnostic,
		plan: MindMapExportPlan,
	): string {
		const keys: Readonly<
			Record<MindMapExportDiagnostic["code"], ObMindTranslationKey>
		> = {
			"invalid-padding": "frontend.export.diagnostic.invalidPadding",
			"invalid-scene": "frontend.export.diagnostic.invalidScene",
			"invalid-dpi": "frontend.export.diagnostic.invalidDpi",
			"dpi-out-of-range": "frontend.export.diagnostic.dpiOutOfRange",
			"unsupported-dpi": "frontend.export.diagnostic.unsupportedDpi",
			"invalid-quality": "frontend.export.diagnostic.invalidQuality",
			"quality-out-of-range": "frontend.export.diagnostic.qualityOutOfRange",
			"unsupported-quality": "frontend.export.diagnostic.unsupportedQuality",
			"raster-too-large": "frontend.export.diagnostic.rasterTooLarge",
			"raster-dpi-reduced": "frontend.export.diagnostic.rasterDpiReduced",
			"unsupported-background": "frontend.export.diagnostic.unsupportedBackground",
			"unsupported-format": "frontend.export.diagnostic.unsupportedFormat",
		};
		const key = keys[diagnostic.code] ?? "frontend.export.diagnostic.unknown";
		return this.t(
			key,
			diagnostic.code === "raster-dpi-reduced" && plan.maximumSafeDpi !== null
				? { dpi: this.translator.formatNumber(plan.maximumSafeDpi) }
				: undefined,
		);
	}

	private isCurrentPlanExportable(options?: MindMapExportOptions): boolean {
		if (this.preflightPending || this.preflightPlan?.canExport !== true) {
			return false;
		}
		try {
			const current = options ?? this.readOptions();
			return this.preflightOptionsKey === getMindMapExportOptionsKey(current);
		} catch {
			return false;
		}
	}

	private getActivePanel(): BasicMindMapExportFormatPanelElements | null {
		if (this.activeFormat === null) {
			return null;
		}
		return this.elements?.panels.get(this.activeFormat) ?? null;
	}

	private clearPreflightTimer(): void {
		if (this.preflightTimer !== null) {
			(this.preflightTimerWindow ?? window).clearTimeout(this.preflightTimer);
			this.preflightTimer = null;
			this.preflightTimerWindow = null;
		}
	}
}

function getMindMapExportSceneCapturer(
	renderer: MindMapRenderer,
): ((
	request: MindMapExportCaptureRequest,
	signal?: AbortSignal,
	onProgress?: (progress: MindMapExportCaptureProgress) => void,
) => Promise<MindMapExportScene>) | null {
	const candidate = renderer as unknown as Partial<MindMapExportSceneCapturer>;
	const captureExportScene = candidate.captureExportScene;
	if (typeof captureExportScene !== "function") {
		return null;
	}
	return (request, signal, onProgress) =>
		Promise.resolve(captureExportScene.call(renderer, request, signal, onProgress));
}

function getMindMapExportEncoderCapabilities(
	capabilities: MindMapFrontendFrame["capabilities"]["export"],
): readonly MindMapExportEncoderCapability[] {
	const rank = new Map<MindMapExportFormat, number>(
		MIND_MAP_EXPORT_FORMATS.map((format, index) => [format, index]),
	);
	return Object.freeze(
		[...capabilities.encoders].sort(
			(left, right) =>
				(rank.get(left.format) ?? Number.MAX_SAFE_INTEGER) -
				(rank.get(right.format) ?? Number.MAX_SAFE_INTEGER),
		),
	);
}

function getMindMapExportEncoderCapability(
	capabilities: MindMapFrontendFrame["capabilities"]["export"],
	format: MindMapExportFormat,
): MindMapExportEncoderCapability | undefined {
	return getMindMapExportEncoderCapabilities(capabilities).find(
		(encoder) => encoder.format === format,
	);
}

function getPreferredExportFormat(
	encoders: readonly MindMapExportEncoderCapability[],
): MindMapExportFormat {
	return encoders.some((encoder) => encoder.format === "svg")
		? "svg"
		: (encoders[0]?.format ?? "svg");
}

function getPreferredExportScope(
	scopes: readonly MindMapExportScope[],
): MindMapExportScope {
	return scopes.includes("visible-map")
		? "visible-map"
		: (scopes[0] ?? "visible-map");
}

function getMindMapExportScopeLabel(
	scope: MindMapExportScope,
	translator: ObMindTranslator,
): string {
	switch (scope) {
		case "visible-map":
			return translator.t("frontend.export.visibleMap");
		case "full-map":
			return translator.t("frontend.export.fullMap");
	}
}

function createMindMapExportFormatPanel(
	ownerDocument: Document,
	encoder: MindMapExportEncoderCapability,
	tabId: string,
	panelId: string,
	translator: ObMindTranslator,
): BasicMindMapExportFormatPanelElements {
	const panel = createElement(
		ownerDocument,
		"section",
		"obmind-export-tabpanel",
	);
	panel.id = panelId;
	panel.hidden = true;
	panel.setAttribute("role", "tabpanel");
	panel.setAttribute("aria-labelledby", tabId);

	const header = createElement(
		ownerDocument,
		"div",
		"obmind-export-panel-header",
	);
	const title = createElement(
		ownerDocument,
		"h3",
		"obmind-export-panel-title",
	);
		setLocalizedText(title, "frontend.export.settings", translator, {
			format: encoder.label,
		});
	const description = createElement(
		ownerDocument,
		"p",
		"obmind-export-panel-description",
	);
		setLocalizedText(
			description,
			getMindMapExportFormatDescriptionKey(encoder),
			translator,
		);
	header.append(title, description);

	const fields = createElement(
		ownerDocument,
		"div",
		"obmind-export-panel-fields",
	);
	let backgroundSelect: HTMLSelectElement | null = null;
	if (encoder.backgrounds.length > 1) {
		const background = createExportSelectInput(
			ownerDocument,
			"frontend.export.background",
			"frontend.export.background.aria",
			encoder.backgrounds.map((background) => ({
				value: background,
				label: translator.t(
					background === "transparent"
						? "frontend.export.background.transparent"
						: "frontend.export.background.theme",
				),
			})),
			translator,
			{ format: encoder.label },
		);
		background.select.value = encoder.backgrounds.includes("theme")
			? "theme"
			: (encoder.backgrounds[0] ?? "theme");
		backgroundSelect = background.select;
		fields.append(background.field);
	} else {
		const note = createElement(
			ownerDocument,
			"p",
			"obmind-export-format-note",
		);
			setLocalizedText(
				note,
				encoder.backgrounds[0] === "theme"
					? "frontend.export.background.usesTheme"
					: "frontend.export.background.usesTransparent",
				translator,
			);
		fields.append(note);
	}

	let pdfLayoutSelect: HTMLSelectElement | null = null;
	if (encoder.format === "pdf") {
		const pdfLayout = createExportSelectInput(
			ownerDocument,
			"frontend.export.pdfLayout",
			"frontend.export.pdfLayout.aria",
			[
				{
					value: "single-page",
					label: translator.t("frontend.export.pdfLayout.singlePage"),
				},
				{
					value: "tiled-a4",
					label: translator.t("frontend.export.pdfLayout.tiledA4"),
				},
			],
			translator,
		);
		pdfLayout.select.value = "single-page";
		pdfLayoutSelect = pdfLayout.select;
		fields.append(pdfLayout.field);
	}

	let dpiInput: HTMLInputElement | HTMLSelectElement | null = null;
	let safeDpiButton: HTMLButtonElement | null = null;
	if (encoder.dpi !== null) {
		const dpi = createExportDpiInput(ownerDocument, encoder, translator);
		dpiInput = dpi.input;
		safeDpiButton = dpi.safeButton;
		fields.append(dpi.field);
	}

	let qualityInput: HTMLInputElement | null = null;
	let qualityValue: HTMLElement | null = null;
	if (encoder.jpegQuality !== null) {
		const quality = createExportQualityInput(ownerDocument, encoder, translator);
		qualityInput = quality.input;
		qualityValue = quality.value;
		fields.append(quality.field);
	}

	const preflight = createElement(
		ownerDocument,
		"div",
		"obmind-export-preflight",
	);
	preflight.dataset.obmindExportable = "pending";
		const logical = createMindMapExportPreflightItem(
			ownerDocument,
			"frontend.export.mapSize",
			translator,
		);
		const output = createMindMapExportPreflightItem(
			ownerDocument,
			"frontend.export.output",
			translator,
		);
		const memory = createMindMapExportPreflightItem(
			ownerDocument,
			"frontend.export.memory",
			translator,
		);
		const safety = createMindMapExportPreflightItem(
			ownerDocument,
			"frontend.export.safeLimit",
			translator,
		);
	const diagnostics = createElement(
		ownerDocument,
		"p",
		"obmind-export-preflight-diagnostics",
	);
		setLocalizedText(
			diagnostics,
			"frontend.export.calculatingDimensions",
			translator,
		);
	preflight.append(
		logical.item,
		output.item,
		memory.item,
		safety.item,
		diagnostics,
	);
	panel.append(header, fields, preflight);
	return {
		encoder,
		panel,
		backgroundSelect,
		pdfLayoutSelect,
		dpiInput,
		safeDpiButton,
		qualityInput,
		qualityValue,
		preflight,
		logicalValue: logical.value,
		outputValue: output.value,
		memoryValue: memory.value,
		safetyValue: safety.value,
		diagnostics,
	};
}

function getMindMapExportPanelControls(
	panel: BasicMindMapExportFormatPanelElements,
): readonly (HTMLInputElement | HTMLSelectElement | HTMLButtonElement)[] {
	return [
		...(panel.backgroundSelect === null ? [] : [panel.backgroundSelect]),
		...(panel.pdfLayoutSelect === null ? [] : [panel.pdfLayoutSelect]),
		...(panel.dpiInput === null ? [] : [panel.dpiInput]),
		...(panel.safeDpiButton === null ? [] : [panel.safeDpiButton]),
		...(panel.qualityInput === null ? [] : [panel.qualityInput]),
	];
}

function createMindMapExportPreflightItem(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	translator: ObMindTranslator,
): { readonly item: HTMLElement; readonly value: HTMLElement } {
	const item = createElement(
		ownerDocument,
		"div",
		"obmind-export-preflight-item",
	);
	const caption = createElement(
		ownerDocument,
		"span",
		"obmind-export-preflight-label",
	);
	setLocalizedText(caption, labelKey, translator);
	const value = createElement(
		ownerDocument,
		"output",
		"obmind-export-preflight-value",
	);
	setLocalizedText(value, "frontend.export.calculating", translator);
	item.append(caption, value);
	return { item, value };
}

function createExportDpiInput(
	ownerDocument: Document,
	encoder: MindMapExportEncoderCapability,
	translator: ObMindTranslator,
): {
	readonly field: HTMLElement;
	readonly input: HTMLInputElement | HTMLSelectElement;
	readonly safeButton: HTMLButtonElement;
} {
	const dpi = encoder.dpi;
	if (dpi === null) {
		throw new Error("A DPI input requires a raster export capability.");
	}
	const control = createElement(
		ownerDocument,
		"div",
		"obmind-export-dpi-control",
	);
	let input: HTMLInputElement | HTMLSelectElement;
	if (dpi.supportsCustomValue) {
		const numberInput = createElement(
			ownerDocument,
			"input",
			"obmind-export-input",
		);
		const listId = `obmind-export-dpi-presets-${String(
			++basicFrontendControlSequence,
		)}`;
		numberInput.type = "number";
		numberInput.min = String(dpi.minimum);
		numberInput.max = String(dpi.maximum);
		numberInput.step = "1";
		numberInput.value = String(dpi.defaultValue);
		numberInput.placeholder = `${String(dpi.minimum)}–${String(dpi.maximum)}`;
			setLocalizedAttribute(
				numberInput,
				"aria-label",
				"frontend.export.dpi.aria",
				translator,
				{ format: encoder.label },
			);
		numberInput.setAttribute("list", listId);
		const datalist = createElement(
			ownerDocument,
			"datalist",
			"obmind-export-dpi-presets",
		);
		datalist.id = listId;
		for (const preset of dpi.presets) {
			const option = createElement(
				ownerDocument,
				"option",
				"obmind-export-option",
			);
			option.value = String(preset);
			datalist.append(option);
		}
		control.append(numberInput, datalist);
		input = numberInput;
	} else {
		const select = createElement(
			ownerDocument,
			"select",
			"obmind-export-select",
		);
			setLocalizedAttribute(
				select,
				"aria-label",
				"frontend.export.dpi.aria",
				translator,
				{ format: encoder.label },
			);
		for (const preset of dpi.presets) {
			const option = createElement(
				ownerDocument,
				"option",
				"obmind-export-option",
			);
			option.value = String(preset);
				option.textContent = translator.t("frontend.export.dpi.option", {
					dpi: translator.formatNumber(preset),
				});
			select.append(option);
		}
		select.value = String(dpi.defaultValue);
		control.append(select);
		input = select;
	}
	const safeButton = createElement(
		ownerDocument,
		"button",
		"obmind-export-safe-dpi",
	);
	safeButton.type = "button";
	safeButton.hidden = true;
		setLocalizedText(
			safeButton,
			"frontend.export.useSafeResolution",
			translator,
		);
	control.append(safeButton);
	return {
		field: createLocalizedExportField(
			ownerDocument,
			"frontend.export.resolution",
			control,
			translator,
		),
		input,
		safeButton,
	};
}

function getMindMapExportFormatDescriptionKey(
	encoder: MindMapExportEncoderCapability,
): ObMindTranslationKey {
	if (encoder.format === "pdf") {
		return encoder.pdfMode === "vector-single-page"
			? "frontend.export.pdfVector"
			: "frontend.export.pdfRaster";
	}
	if (encoder.dpi !== null) {
		return "frontend.export.rasterDescription";
	}
	return "frontend.export.vectorDescription";
}

function getSafeMindMapExportDpi(
	panel: BasicMindMapExportFormatPanelElements | null,
	plan: MindMapExportPlan | null,
): number | null {
	if (
		panel === null ||
		panel.encoder.dpi === null ||
		plan === null ||
		plan.maximumSafeDpi === null ||
		!Number.isFinite(plan.maximumSafeDpi)
	) {
		return null;
	}
	const capability = panel.encoder.dpi;
	const requested = plan.requestedDpi ?? capability.defaultValue;
	const boundedRequest = Math.min(
		capability.maximum,
		Math.max(capability.minimum, requested),
	);
	const safeDpi = Math.floor(Math.min(boundedRequest, plan.maximumSafeDpi));
	return safeDpi >= capability.minimum ? safeDpi : null;
}

function getMindMapExportOptionsKey(options: MindMapExportOptions): string {
	return JSON.stringify([
		options.format,
		options.scope,
		options.background,
		options.padding,
		options.dpi ?? null,
		options.jpegQuality ?? null,
		options.pdfLayout ?? null,
	]);
}

function formatMindMapExportDimensions(
	width: number,
	height: number,
	unit: string,
	translator: ObMindTranslator,
): string {
	return `${formatMindMapExportNumber(width, translator)} × ${formatMindMapExportNumber(height, translator)} ${unit}`;
}

function formatMindMapExportNumber(
	value: number,
	translator: ObMindTranslator,
): string {
	return translator.formatNumber(value, {
		maximumFractionDigits: 0,
	});
}

function formatMindMapExportBytes(
	bytes: number,
	translator: ObMindTranslator,
): string {
	if (!Number.isFinite(bytes) || bytes <= 0) {
		return "0 B";
	}
	const units = ["B", "KB", "MB", "GB"];
	const exponent = Math.min(
		units.length - 1,
		Math.floor(Math.log(bytes) / Math.log(1024)),
	);
	const scaled = bytes / 1024 ** exponent;
	return `${translator.formatNumber(scaled, {
		maximumFractionDigits: exponent === 0 || scaled >= 10 ? 0 : 1,
	})} ${units[exponent]!}`;
}

function formatMindMapExportPercent(
	value: number,
	translator: ObMindTranslator,
): string {
	return new Intl.NumberFormat(translator.language, {
		style: "percent",
		maximumFractionDigits: 0,
	}).format(value);
}

function getMindMapExportProgressLabel(
	progress: MindMapExportProgress,
	translator: ObMindTranslator,
): string {
	const keys: Readonly<
		Record<MindMapExportProgress["phase"], ObMindTranslationKey>
	> = {
		capture: "frontend.export.progress.capture",
		measure: "frontend.export.progress.measure",
		layout: "frontend.export.progress.layout",
		serialize: "frontend.export.progress.serialize",
		rasterize: "frontend.export.progress.rasterize",
		encode: "frontend.export.progress.encode",
		save: "frontend.export.progress.save",
	};
	const phase = translator.t(keys[progress.phase]);
	return translator.t(
		progress.state === "completed"
			? "frontend.export.progress.complete"
			: "frontend.export.progress.active",
		{ phase },
	);
}

function reportMindMapExportCaptureProgressToUi(
	progress: MindMapExportCaptureProgress,
	listener: MindMapExportProgressListener | undefined,
): void {
	if (listener === undefined) {
		return;
	}
	const phase =
		progress.stage === "measuring"
			? "measure"
			: progress.stage === "layout"
				? "layout"
				: "capture";
	const fraction =
		Number.isFinite(progress.completed) &&
		Number.isFinite(progress.total) &&
		progress.total > 0
			? Math.min(1, Math.max(0, progress.completed / progress.total))
			: undefined;
	listener({
		phase,
		state: progress.stage === "complete" ? "completed" : "started",
		...(fraction === undefined ? {} : { fraction }),
	});
}

export interface FailedMindMapEditRecovery {
	readonly nodeId: string;
	readonly text: string;
}

/**
 * Retain the user's submitted draft when an asynchronous host edit is
 * rejected. The renderer can reopen the in-node editor without knowing
 * anything about Obsidian transactions.
 */
export function getFailedMindMapEditRecovery(
	event: MindMapFrontendEvent,
): FailedMindMapEditRecovery | null {
	return event.type === "edit-node-text"
		? {
				nodeId: event.nodeId,
				text: event.text,
			}
		: null;
}

function createElement<K extends keyof HTMLElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
	className: string,
): HTMLElementTagNameMap[K] {
	const factory: HtmlElementFactory = ownerDocument;
	const element = factory.createElement(tagName);
	element.className = className;
	return element;
}

function isSidebarTabId(value: string | undefined): value is SidebarTabId {
	return SIDEBAR_TAB_ORDER.some((tabId) => tabId === value);
}

function createSidebarTabPanel(
	ownerDocument: Document,
	sidebarInstanceId: string,
	tabId: SidebarTabId,
): HTMLElement {
	const panel = createElement(
		ownerDocument,
		"div",
		"obmind-sidebar-tabpanel",
	);
	panel.id = `obmind-sidebar-panel-${sidebarInstanceId}-${tabId}`;
	panel.dataset.obmindSidebarPanel = tabId;
	panel.setAttribute("role", "tabpanel");
	return panel;
}

function createSidebarTab(
	container: HTMLElement,
	panel: HTMLElement,
	tabId: SidebarTabId,
	iconId: string,
	labelKey: ObMindTranslationKey,
	renderIcon: MindMapIconRenderer,
	translator: ObMindTranslator,
): HTMLButtonElement {
	const button = createElement(
		container.ownerDocument,
		"button",
		"obmind-sidebar-tab",
	);
	button.type = "button";
	button.id = `${panel.id}-tab`;
	button.dataset.obmindSidebarTab = tabId;
	button.setAttribute("role", "tab");
	button.setAttribute("aria-controls", panel.id);
	panel.setAttribute("aria-labelledby", button.id);
	const icon = createElement(
		container.ownerDocument,
		"span",
		"obmind-sidebar-tab-icon",
	);
	icon.setAttribute("aria-hidden", "true");
	renderIcon(icon, iconId);
	const label = createElement(
		container.ownerDocument,
		"span",
		"obmind-sidebar-tab-label",
	);
	setLocalizedText(label, labelKey, translator);
	button.append(icon, label);
	container.append(button);
	return button;
}

function applySidebarTabState(
	tabs: Readonly<Record<SidebarTabId, HTMLButtonElement>>,
	panels: Readonly<Record<SidebarTabId, HTMLElement>>,
	activeTab: SidebarTabId,
): void {
	for (const tabId of SIDEBAR_TAB_ORDER) {
		const selected = tabId === activeTab;
		const tab = tabs[tabId];
		const panel = panels[tabId];
		tab.setAttribute("aria-selected", String(selected));
		tab.tabIndex = selected ? 0 : -1;
		panel.hidden = !selected;
		panel.inert = !selected;
	}
}



function createDeckActionButton(
	container: HTMLElement,
	action: string,
	labelKey: ObMindTranslationKey,
	translator: ObMindTranslator,
): HTMLButtonElement {
	const button = createElement(
		container.ownerDocument,
		"button",
		"obmind-sidebar-action-button obmind-deck-action-button",
	);
	button.type = "button";
	button.dataset.obmindDeckAction = action;
	setLocalizedButtonLabel(button, labelKey, translator);
	setLocalizedText(button, labelKey, translator);
	container.append(button);
	return button;
}

function createDeckIconActionButton(
	container: HTMLElement,
	action: string,
	icon: string,
	labelKey: ObMindTranslationKey,
	renderIcon: MindMapIconRenderer,
	translator: ObMindTranslator,
): HTMLButtonElement {
	const button = createToolbarButton(
		container,
		icon,
		translator.t(labelKey),
		renderIcon,
	);
	button.classList.add("obmind-deck-icon-action");
	button.dataset.obmindDeckAction = action;
	setLocalizedButtonLabel(button, labelKey, translator);
	return button;
}

function isAuthoredDeckReadOnly(frame: MindMapFrontendFrame): boolean {
	const slideshow = frame.slideshow;
	return (
		frame.interactionMode === "slideshow" ||
		(slideshow !== undefined &&
			(isMindMapSlideshowActive(slideshow) || slideshow.status === "stale"))
	);
}

function findAuthoredDeck(
	decks: readonly MindMapAuthoredDeck[],
	deckId: string | null,
): MindMapAuthoredDeck | null {
	if (deckId === null) {
		return null;
	}
	return decks.find((deck) => deck.id === deckId) ?? null;
}

function findAuthoredDeckSlide(
	deck: MindMapAuthoredDeck | null,
	slideId: string | null,
): MindMapAuthoredDeckSlide | null {
	if (deck === null || slideId === null) {
		return null;
	}
	return deck.slides.find((slide) => slide.id === slideId) ?? null;
}

function createDeckSlideIconButton(
	container: HTMLElement,
	action: string,
	icon: string,
	labelKey: ObMindTranslationKey,
	translator: ObMindTranslator,
	renderIcon: MindMapIconRenderer,
): HTMLButtonElement {
	const button = createElement(
		container.ownerDocument,
		"button",
		"obmind-deck-slide-icon-action",
	);
	button.type = "button";
	button.dataset.obmindDeckAction = action;
	setLocalizedButtonLabel(button, labelKey, translator);
	renderIcon(button, icon);
	container.append(button);
	return button;
}

function renderAuthoredDeckSlideList(
	container: HTMLElement,
	deck: MindMapAuthoredDeck | null,
	selectedSlideId: string | null,
	enabled: boolean,
	translator: ObMindTranslator,
	renderIcon: MindMapIconRenderer,
): void {
	if (deck === null || deck.slides.length === 0) {
		const empty = createElement(
			container.ownerDocument,
			"p",
			"obmind-deck-empty",
		);
		setLocalizedText(empty, "frontend.deck.slides.empty", translator);
		container.replaceChildren(empty);
		return;
	}
	const cards = deck.slides.map((slide, index) => {
		const card = createElement(
			container.ownerDocument,
			"article",
			"obmind-deck-slide-card",
		);
		card.dataset.obmindDeckId = deck.id;
		card.dataset.obmindDeckSlideId = slide.id;
		card.setAttribute("role", "listitem");
		card.draggable = enabled;
		card.classList.toggle("is-selected", slide.id === selectedSlideId);
		card.classList.toggle("is-orphaned", slide.status === "orphaned");
		const main = createElement(
			container.ownerDocument,
			"button",
			"obmind-deck-slide-main",
		);
		main.type = "button";
		main.dataset.obmindDeckAction = "select-slide";
		main.setAttribute("aria-pressed", String(slide.id === selectedSlideId));
		setLocalizedButtonLabel(
			main,
			"frontend.deck.slide",
			translator,
			{ number: index + 1 },
		);
		const thumbnail = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-thumbnail",
		);
		thumbnail.dataset.obmindDeckSlideKind = slide.kind;
		thumbnail.setAttribute("aria-hidden", "true");
		const thumbnailRoot = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-thumbnail-root",
		);
		const thumbnailBranch = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-thumbnail-branch",
		);
		const thumbnailLeaf = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-thumbnail-leaf",
		);
		thumbnail.append(thumbnailRoot, thumbnailBranch, thumbnailLeaf);
		const copy = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-copy",
		);
		const ordinal = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-ordinal",
		);
		setLocalizedText(ordinal, "frontend.deck.slide", translator, {
			number: index + 1,
		});
		const title = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-title",
		);
		title.textContent =
			slide.title || slide.targetLabel || translator.t("frontend.deck.slide.untitled");
		const meta = createElement(
			container.ownerDocument,
			"span",
			"obmind-deck-slide-meta",
		);
		meta.textContent = getAuthoredDeckSlideKindLabel(slide.kind, translator);
		copy.append(ordinal, title, meta);
		main.append(thumbnail, copy);
		const actions = createElement(
			container.ownerDocument,
			"div",
			"obmind-deck-slide-actions",
		);
		const moveUp = createDeckSlideIconButton(
			actions,
			"move-up",
			"arrow-up",
			"frontend.deck.moveUp",
			translator,
			renderIcon,
		);
		const moveDown = createDeckSlideIconButton(
			actions,
			"move-down",
			"arrow-down",
			"frontend.deck.moveDown",
			translator,
			renderIcon,
		);
		const play = createDeckSlideIconButton(
			actions,
			"play",
			"play",
			"frontend.deck.play",
			translator,
			renderIcon,
		);
		const duplicate = createDeckSlideIconButton(
			actions,
			"duplicate",
			"copy",
			"frontend.deck.duplicate",
			translator,
			renderIcon,
		);
		const remove = createDeckSlideIconButton(
			actions,
			"delete-slide",
			"trash-2",
			"frontend.deck.deleteSlide",
			translator,
			renderIcon,
		);
		const disabled = !enabled;
		main.disabled = disabled;
		moveUp.disabled = disabled || index === 0;
		moveDown.disabled = disabled || index === deck.slides.length - 1;
		play.disabled = disabled || slide.status === "orphaned";
		duplicate.disabled = disabled;
		remove.disabled = disabled;
		if (slide.status === "orphaned") {
			const orphaned = createElement(
				container.ownerDocument,
				"span",
				"obmind-deck-slide-orphaned",
			);
			setLocalizedText(
				orphaned,
				"frontend.deck.slide.orphaned",
				translator,
			);
			actions.append(orphaned);
		}
		card.append(main, actions);
		return card;
	});
	container.replaceChildren(...cards);
}

function renderAuthoredDeckEditor(
	container: HTMLElement,
	slide: MindMapAuthoredDeckSlide | null,
	enabled: boolean,
	translator: ObMindTranslator,
): void {
	if (slide === null) {
		delete container.dataset.obmindDeckSlideId;
		const empty = createElement(
			container.ownerDocument,
			"p",
			"obmind-deck-editor-empty",
		);
		setLocalizedText(empty, "frontend.deck.editor.select", translator);
		container.replaceChildren(empty);
		return;
	}
	container.dataset.obmindDeckSlideId = slide.id;
	const children: HTMLElement[] = [];
	const target = createElement(
		container.ownerDocument,
		"p",
		"obmind-deck-editor-target",
	);
	const targetLabel = createElement(
		container.ownerDocument,
		"span",
		"obmind-deck-editor-target-label",
	);
	setLocalizedText(targetLabel, "frontend.deck.target", translator);
	const targetValue = createElement(
		container.ownerDocument,
		"span",
		"obmind-deck-editor-target-value",
	);
	targetValue.textContent =
		slide.targetLabel ?? getAuthoredDeckSlideKindLabel(slide.kind, translator);
	target.append(targetLabel, targetValue);
	children.push(
		target,
		createAuthoredDeckEditorTextRow(
			container.ownerDocument,
			"frontend.deck.slideTitle",
			"frontend.deck.slideTitle.aria",
			"title",
			slide.title,
			enabled,
			translator,
		),
		createAuthoredDeckEditorTextareaRow(
			container.ownerDocument,
			"frontend.deck.notes",
			"frontend.deck.notes.aria",
			"notes",
			slide.notes,
			enabled,
			translator,
		),
		createAuthoredDeckEditorSelectRow(
			container.ownerDocument,
			"frontend.deck.type",
			"frontend.deck.type.aria",
			"kind",
			getAuthoredDeckSlideKindOptions(translator),
			slide.kind,
			enabled,
			translator,
		),
		createAuthoredDeckEditorNumberRow(
			container.ownerDocument,
			"frontend.deck.depth",
			"frontend.deck.depth.aria",
			"visible-depth",
			slide.visibleDepth === null ? "" : String(slide.visibleDepth),
			enabled,
			translator,
			0,
			1,
			"frontend.deck.depth.all",
		),
		createAuthoredDeckEditorNumberRow(
			container.ownerDocument,
			"frontend.deck.ancestorContext",
			"frontend.deck.ancestorContext.aria",
			"ancestor-context",
			String(slide.ancestorContextDepth),
			enabled,
			translator,
			0,
			1,
		),
		createAuthoredDeckEditorSelectRow(
			container.ownerDocument,
			"frontend.deck.reveal",
			"frontend.deck.reveal.aria",
			"reveal-mode",
			[
				{ value: "all", label: translator.t("frontend.deck.reveal.all") },
				{
					value: "by-layer",
					label: translator.t("frontend.deck.reveal.layers"),
				},
				{
					value: "by-child",
					label: translator.t("frontend.deck.reveal.children"),
				},
			],
			slide.progressiveReveal.mode,
			enabled,
			translator,
		),
	);
	const initialDepthRow = createAuthoredDeckEditorNumberRow(
		container.ownerDocument,
		"frontend.deck.initialDepth",
		"frontend.deck.initialDepth.aria",
		"reveal-initial-depth",
		String(slide.progressiveReveal.initialVisibleDepth),
		enabled && slide.progressiveReveal.mode !== "all",
		translator,
		0,
		1,
	);
	initialDepthRow.hidden = slide.progressiveReveal.mode !== "by-layer";
	const revealStepRow = createAuthoredDeckEditorNumberRow(
		container.ownerDocument,
		"frontend.deck.revealStep",
		"frontend.deck.revealStep.aria",
		"reveal-step",
		String(slide.progressiveReveal.depthIncrement),
		enabled && slide.progressiveReveal.mode === "by-layer",
		translator,
		1,
		1,
	);
	revealStepRow.hidden = slide.progressiveReveal.mode !== "by-layer";
	children.push(
		initialDepthRow,
		revealStepRow,
		createAuthoredDeckEditorNumberRow(
			container.ownerDocument,
			"frontend.deck.cameraPadding",
			"frontend.deck.cameraPadding.aria",
			"camera-padding",
			String(slide.camera.padding),
			enabled,
			translator,
			0,
			1,
		),
		createAuthoredDeckEditorSelectRow(
			container.ownerDocument,
			"frontend.deck.cameraAlignment",
			"frontend.deck.cameraAlignment.aria",
			"camera-alignment",
			getAuthoredDeckAlignmentOptions(translator),
			slide.camera.alignment,
			enabled,
			translator,
		),
		createAuthoredDeckEditorNumberRow(
			container.ownerDocument,
			"frontend.deck.duration",
			"frontend.deck.duration.aria",
			"duration",
			slide.durationMs === null ? "" : String(slide.durationMs / 1_000),
			enabled,
			translator,
			0.1,
			0.1,
			"frontend.deck.duration.placeholder",
		),
	);
	const actions = createElement(
		container.ownerDocument,
		"div",
		"obmind-deck-editor-actions",
	);
	const play = createDeckActionButton(
		actions,
		"play",
		"frontend.deck.play",
		translator,
	);
	const duplicate = createDeckActionButton(
		actions,
		"duplicate",
		"frontend.deck.duplicate",
		translator,
	);
	const remove = createDeckActionButton(
		actions,
		"delete-slide",
		"frontend.deck.deleteSlide",
		translator,
	);
	play.disabled = !enabled || slide.status === "orphaned";
	duplicate.disabled = !enabled;
	remove.disabled = !enabled;
	children.push(actions);
	container.replaceChildren(...children);
}

function createAuthoredDeckEditorTextRow(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	ariaKey: ObMindTranslationKey,
	field: string,
	value: string,
	enabled: boolean,
	translator: ObMindTranslator,
): HTMLElement {
	const row = createAuthoredDeckEditorRow(ownerDocument, labelKey, translator);
	const input = createElement(ownerDocument, "input", "obmind-inspector-input");
	input.type = "text";
	input.maxLength = 512;
	input.value = value;
	input.disabled = !enabled;
	input.dataset.obmindDeckSlideField = field;
	setLocalizedAttribute(input, "aria-label", ariaKey, translator);
	row.append(input);
	return row;
}

function createAuthoredDeckEditorTextareaRow(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	ariaKey: ObMindTranslationKey,
	field: string,
	value: string,
	enabled: boolean,
	translator: ObMindTranslator,
): HTMLElement {
	const row = createAuthoredDeckEditorRow(ownerDocument, labelKey, translator);
	row.classList.add("obmind-deck-editor-notes-row");
	const input = createElement(
		ownerDocument,
		"textarea",
		"obmind-inspector-input obmind-deck-notes-input",
	);
	input.maxLength = 65_536;
	input.value = value;
	input.disabled = !enabled;
	input.dataset.obmindDeckSlideField = field;
	setLocalizedAttribute(input, "aria-label", ariaKey, translator);
	row.append(input);
	return row;
}

function createAuthoredDeckEditorNumberRow(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	ariaKey: ObMindTranslationKey,
	field: string,
	value: string,
	enabled: boolean,
	translator: ObMindTranslator,
	minimum: number,
	step: number,
	placeholderKey?: ObMindTranslationKey,
): HTMLElement {
	const row = createAuthoredDeckEditorRow(ownerDocument, labelKey, translator);
	const input = createElement(
		ownerDocument,
		"input",
		"obmind-inspector-input obmind-deck-number-input",
	);
	input.type = "number";
	input.min = String(minimum);
	input.step = String(step);
	input.value = value;
	input.disabled = !enabled;
	input.dataset.obmindDeckSlideField = field;
	setLocalizedAttribute(input, "aria-label", ariaKey, translator);
	if (placeholderKey !== undefined) {
		setLocalizedAttribute(input, "placeholder", placeholderKey, translator);
	}
	row.append(input);
	return row;
}

function createAuthoredDeckEditorSelectRow(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	ariaKey: ObMindTranslationKey,
	field: string,
	options: readonly { readonly value: string; readonly label: string }[],
	value: string,
	enabled: boolean,
	translator: ObMindTranslator,
): HTMLElement {
	const row = createAuthoredDeckEditorRow(ownerDocument, labelKey, translator);
	const select = createElement(
		ownerDocument,
		"select",
		"obmind-toolbar-select obmind-sidebar-select",
	);
	select.dataset.obmindDeckSlideField = field;
	setLocalizedAttribute(select, "aria-label", ariaKey, translator);
	setAuthoredDeckSelectOptions(select, options, value);
	select.disabled = !enabled;
	row.append(select);
	return row;
}

function createAuthoredDeckEditorRow(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	translator: ObMindTranslator,
): HTMLElement {
	const row = createElement(
		ownerDocument,
		"label",
		"obmind-sidebar-row obmind-deck-editor-row",
	);
	const label = createElement(
		ownerDocument,
		"span",
		"obmind-sidebar-row-label",
	);
	setLocalizedText(label, labelKey, translator);
	row.append(label);
	return row;
}

function updateAuthoredDeckSettings(
	container: HTMLElement,
	deck: MindMapAuthoredDeck | null,
	enabled: boolean,
	translator: ObMindTranslator,
): void {
	const aspect = container.querySelector<HTMLSelectElement>(
		'[data-obmind-deck-setting="aspect-ratio"]',
	);
	const chrome = container.querySelector<HTMLSelectElement>(
		'[data-obmind-deck-setting="chrome-theme"]',
	);
	const transition = container.querySelector<HTMLSelectElement>(
		'[data-obmind-deck-setting="transition"]',
	);
	if (aspect !== null) {
		setAuthoredDeckSelectOptions(
			aspect,
			getAuthoredDeckAspectRatioOptions(translator),
			deck?.aspectRatio ?? "auto",
		);
		aspect.disabled = !enabled || deck === null;
	}
	if (chrome !== null) {
		setAuthoredDeckSelectOptions(
			chrome,
			getAuthoredDeckChromeThemeOptions(translator),
			deck?.chromeTheme ?? "auto",
		);
		chrome.disabled = !enabled || deck === null;
	}
	if (transition !== null) {
		setAuthoredDeckSelectOptions(
			transition,
			getAuthoredDeckTransitionOptions(translator),
			deck?.transition ?? "none",
		);
		transition.disabled = !enabled || deck === null;
	}
}

function setAuthoredDeckSelectOptions(
	select: HTMLSelectElement,
	options: readonly { readonly value: string; readonly label: string }[],
	value: string,
): void {
	const signature = JSON.stringify(options);
	if (select.dataset.obmindDeckOptions !== signature) {
		select.replaceChildren(
			...options.map((option) => {
				const element = createElement(
					select.ownerDocument,
					"option",
					"obmind-toolbar-option",
				);
				element.value = option.value;
				element.textContent = option.label;
				return element;
			}),
		);
		select.dataset.obmindDeckOptions = signature;
	}
	select.value = value;
}

function getAuthoredDeckSlideKindOptions(
	translator: ObMindTranslator,
): readonly {
	readonly value: MindMapAuthoredDeckSlideKind;
	readonly label: string;
}[] {
	return [
		{ value: "overview", label: translator.t("frontend.deck.type.overview") },
		{ value: "topic", label: translator.t("frontend.deck.type.topic") },
		{ value: "branch", label: translator.t("frontend.deck.type.branch") },
		{ value: "selection", label: translator.t("frontend.deck.type.selection") },
	];
}

function getAuthoredDeckSlideKindLabel(
	kind: MindMapAuthoredDeckSlideKind,
	translator: ObMindTranslator,
): string {
	const keys: Readonly<Record<MindMapAuthoredDeckSlideKind, ObMindTranslationKey>> = {
		overview: "frontend.deck.type.overview",
		topic: "frontend.deck.type.topic",
		branch: "frontend.deck.type.branch",
		selection: "frontend.deck.type.selection",
	};
	return translator.t(keys[kind]);
}

function getAuthoredDeckAlignmentOptions(
	translator: ObMindTranslator,
): readonly {
	readonly value: MindMapAuthoredDeckCameraAlignment;
	readonly label: string;
}[] {
	return [
		{ value: "center", label: translator.t("frontend.deck.alignment.center") },
		{ value: "top", label: translator.t("frontend.deck.alignment.top") },
		{
			value: "top-right",
			label: translator.t("frontend.deck.alignment.topRight"),
		},
		{ value: "right", label: translator.t("frontend.deck.alignment.right") },
		{
			value: "bottom-right",
			label: translator.t("frontend.deck.alignment.bottomRight"),
		},
		{ value: "bottom", label: translator.t("frontend.deck.alignment.bottom") },
		{
			value: "bottom-left",
			label: translator.t("frontend.deck.alignment.bottomLeft"),
		},
		{ value: "left", label: translator.t("frontend.deck.alignment.left") },
		{
			value: "top-left",
			label: translator.t("frontend.deck.alignment.topLeft"),
		},
	];
}

function getAuthoredDeckAspectRatioOptions(
	translator: ObMindTranslator,
): readonly { readonly value: string; readonly label: string }[] {
	return [
		{ value: "auto", label: translator.t("frontend.deck.aspect.auto") },
		{ value: "16:9", label: translator.t("frontend.deck.aspect.16x9") },
		{ value: "16:10", label: translator.t("frontend.deck.aspect.16x10") },
		{ value: "4:3", label: translator.t("frontend.deck.aspect.4x3") },
		{ value: "1:1", label: translator.t("frontend.deck.aspect.1x1") },
	];
}

function getAuthoredDeckChromeThemeOptions(
	translator: ObMindTranslator,
): readonly { readonly value: string; readonly label: string }[] {
	return [
		{ value: "auto", label: translator.t("frontend.deck.chrome.auto") },
		{ value: "light", label: translator.t("frontend.deck.chrome.light") },
		{ value: "dark", label: translator.t("frontend.deck.chrome.dark") },
		{ value: "minimal", label: translator.t("frontend.deck.chrome.minimal") },
	];
}

function getAuthoredDeckTransitionOptions(
	translator: ObMindTranslator,
): readonly {
	readonly value: MindMapAuthoredDeckTransition;
	readonly label: string;
}[] {
	return [
		{ value: "none", label: translator.t("frontend.deck.transition.none") },
		{ value: "fade", label: translator.t("frontend.deck.transition.fade") },
		{ value: "slide", label: translator.t("frontend.deck.transition.slide") },
	];
}

function getAuthoredDeckSettingsPatch(
	setting: string,
	value: string,
): {
	readonly aspectRatio?: "auto" | "16:9" | "16:10" | "4:3" | "1:1";
	readonly chromeTheme?: MindMapAuthoredDeckChromeTheme;
	readonly transition?: MindMapAuthoredDeckTransition;
} | null {
	if (setting === "aspect-ratio" && isAuthoredDeckAspectRatio(value)) {
		return { aspectRatio: value };
	}
	if (setting === "chrome-theme" && isAuthoredDeckChromeTheme(value)) {
		return { chromeTheme: value };
	}
	if (setting === "transition" && isAuthoredDeckTransition(value)) {
		return { transition: value };
	}
	return null;
}

function isAuthoredDeckSlideKind(
	value: string,
): value is MindMapAuthoredDeckSlideKind {
	return (
		value === "overview" ||
		value === "topic" ||
		value === "branch" ||
		value === "selection"
	);
}

function isAuthoredDeckCameraAlignment(
	value: string,
): value is MindMapAuthoredDeckCameraAlignment {
	return getAuthoredDeckAlignmentValues().includes(
		value as MindMapAuthoredDeckCameraAlignment,
	);
}

function getAuthoredDeckAlignmentValues(): readonly MindMapAuthoredDeckCameraAlignment[] {
	return [
		"center",
		"top",
		"top-right",
		"right",
		"bottom-right",
		"bottom",
		"bottom-left",
		"left",
		"top-left",
	];
}

function isAuthoredDeckAspectRatio(
	value: string,
): value is "auto" | "16:9" | "16:10" | "4:3" | "1:1" {
	return (
		value === "auto" ||
		value === "16:9" ||
		value === "16:10" ||
		value === "4:3" ||
		value === "1:1"
	);
}

function isAuthoredDeckChromeTheme(
	value: string,
): value is MindMapAuthoredDeckChromeTheme {
	return (
		value === "auto" ||
		value === "light" ||
		value === "dark" ||
		value === "minimal"
	);
}

function isAuthoredDeckTransition(
	value: string,
): value is MindMapAuthoredDeckTransition {
	return value === "none" || value === "fade" || value === "slide";
}

function getAuthoredDeckSlideTargetNodeIds(
	kind: MindMapAuthoredDeckSlideKind,
	slide: MindMapAuthoredDeckSlide,
	frame: MindMapFrontendFrame | null,
): readonly string[] {
	if (kind === "overview") {
		return [];
	}
	const selected =
		frame?.document.status === "ready"
			? [...frame.interaction.selectedNodeIds].sort()
			: [];
	const existing = [...slide.targetNodeIds];
	if (kind === "selection") {
		return selected.length > 0 ? selected : existing;
	}
	const preferred = selected[0] ?? existing[0];
	return preferred === undefined ? [] : [preferred];
}

function parseAuthoredDeckNullableInteger(value: string): number | null {
	if (value.trim() === "") {
		return null;
	}
	const parsed = Number(value);
	return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function parseAuthoredDeckNonNegativeInteger(value: string): number | null {
	const parsed = Number(value);
	return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function parseAuthoredDeckNonNegativeNumber(value: string): number | null {
	const parsed = Number(value);
	return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function parseAuthoredDeckDurationMs(
	value: string,
): number | null | undefined {
	if (value.trim() === "") {
		return null;
	}
	const seconds = Number(value);
	if (!Number.isFinite(seconds) || seconds <= 0) {
		return undefined;
	}
	const milliseconds = Math.round(seconds * 1_000);
	return Number.isSafeInteger(milliseconds) && milliseconds > 0
		? milliseconds
		: undefined;
}

function readAuthoredDeckRevealDraft(
	container: HTMLElement | null,
	slide: MindMapAuthoredDeckSlide,
): MindMapAuthoredDeckSlide["progressiveReveal"] | null {
	if (container === null) {
		return null;
	}
	const mode = container.querySelector<HTMLSelectElement>(
		'[data-obmind-deck-slide-field="reveal-mode"]',
	)?.value;
	const initialValue = container.querySelector<HTMLInputElement>(
		'[data-obmind-deck-slide-field="reveal-initial-depth"]',
	)?.value;
	const stepValue = container.querySelector<HTMLInputElement>(
		'[data-obmind-deck-slide-field="reveal-step"]',
	)?.value;
	if (
		(mode !== "all" && mode !== "by-layer" && mode !== "by-child") ||
		initialValue === undefined ||
		stepValue === undefined
	) {
		return null;
	}
	const initialVisibleDepth = parseAuthoredDeckNonNegativeInteger(initialValue);
	const depthIncrement = parseAuthoredDeckNonNegativeInteger(stepValue);
	if (
		initialVisibleDepth === null ||
		depthIncrement === null ||
		depthIncrement < 1
	) {
		return null;
	}
	return {
		mode,
		initialVisibleDepth,
		depthIncrement,
	};
}

function authoredDeckRevealEquals(
	left: MindMapAuthoredDeckSlide["progressiveReveal"],
	right: MindMapAuthoredDeckSlide["progressiveReveal"],
): boolean {
	return (
		left.mode === right.mode &&
		left.initialVisibleDepth === right.initialVisibleDepth &&
		left.depthIncrement === right.depthIncrement
	);
}

function getAuthoredDeckDropDestinationIndex(
	slides: readonly MindMapAuthoredDeckSlide[],
	sourceSlideId: string,
	destinationSlideId: string,
): number | null {
	const sourceIndex = slides.findIndex((slide) => slide.id === sourceSlideId);
	const targetIndex = slides.findIndex(
		(slide) => slide.id === destinationSlideId,
	);
	if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
		return null;
	}
	const destinationIndex =
		sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
	return destinationIndex === sourceIndex ? null : destinationIndex;
}

function createToolbarButton(
	container: HTMLElement,
	icon: string,
	label: string,
	renderIcon: MindMapIconRenderer,
): HTMLButtonElement {
	const button = createElement(
		container.ownerDocument,
		"button",
		"obmind-toolbar-button",
	);
	button.type = "button";
	setButtonLabel(button, label);
	renderIcon(button, icon);
	container.append(button);
	return button;
}

function createPresenterControlButton(
	container: HTMLElement,
	action: MindMapSlideshowPresenterControlAction,
	icon: string,
	labelKey: ObMindTranslationKey,
	renderIcon: MindMapIconRenderer,
	translator: ObMindTranslator,
): HTMLButtonElement {
	const button = createToolbarButton(
		container,
		icon,
		translator.t(labelKey),
		renderIcon,
	);
	button.classList.add("obmind-presenter-control-button");
	button.dataset.obmindPresenterControl = action;
	button.setAttribute("aria-pressed", "false");
	setLocalizedButtonLabel(button, labelKey, translator);
	return button;
}

function createPresenterMetric(
	container: HTMLElement,
	labelKey: ObMindTranslationKey,
	translator: ObMindTranslator,
): HTMLElement {
	const label = createElement(
		container.ownerDocument,
		"dt",
		"obmind-presenter-metric-label",
	);
	setLocalizedText(label, labelKey, translator);
	const value = createElement(
		container.ownerDocument,
		"dd",
		"obmind-presenter-metric-value",
	);
	value.textContent = "00:00";
	container.append(label, value);
	return value;
}

function setPresenterButtonState(
	button: HTMLButtonElement,
	icon: string,
	labelKey: ObMindTranslationKey,
	renderIcon: MindMapIconRenderer,
	translator: ObMindTranslator,
	disabled: boolean,
	pressed: boolean,
): void {
	if (button.dataset.obmindIconId !== icon) {
		button.replaceChildren();
		renderIcon(button, icon);
		button.dataset.obmindIconId = icon;
	}
	button.disabled = disabled;
	button.setAttribute("aria-pressed", String(pressed));
	button.classList.toggle("obmind-presenter-control-active", pressed);
	setLocalizedButtonLabel(button, labelKey, translator);
}

function resolvePresenterStageAspectRatio(
	aspectRatio: MindMapAuthoredDeckAspectRatio,
): number | null {
	switch (aspectRatio) {
		case "auto":
			return null;
		case "16:9":
			return 16 / 9;
		case "16:10":
			return 16 / 10;
		case "4:3":
			return 4 / 3;
		case "1:1":
			return 1;
	}
}

function getVisibleMindMapSlideshowPresenter(
	presenter: MindMapFrontendFrame["presenter"] | undefined,
): MindMapSlideshowPresenterFrame | null {
	if (presenter === undefined || presenter.speaker.status === "inactive") {
		return null;
	}
	return presenter;
}

function isMindMapSlideshowPresenterControlAction(
	value: string | undefined,
): value is MindMapSlideshowPresenterControlAction {
	return (
		value === "first" ||
		value === "previous" ||
		value === "next" ||
		value === "last" ||
		value === "recenter" ||
		value === "restart" ||
		value === "toggle-route-strategy" ||
		value === "exit" ||
		value === "pause" ||
		value === "resume" ||
		value === "toggle-auto-play" ||
		value === "toggle-fullscreen" ||
		value === "toggle-blackout" ||
		value === "toggle-spotlight" ||
		value === "toggle-laser-pointer" ||
		value === "toggle-speaker-panel" ||
		value === "toggle-outline" ||
		value === "toggle-help"
	);
}

function resolveSlideshowStepBreadcrumbTitles(
	frame: MindMapFrontendFrame,
	step: MindMapSlideshowStep | null,
): readonly string[] {
	if (step === null || frame.document.status !== "ready") {
		return [];
	}
	const titlesById = new Map<string, string>();
	const pending: MindMapNode[] = [frame.document.document.root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		titlesById.set(node.id, node.text);
		for (const child of node.children) {
			pending.push(child);
		}
	}
	const result: string[] = [];
	for (const nodeId of step.breadcrumbNodeIds) {
		const text = titlesById.get(nodeId);
		if (text !== undefined && text.length > 0) {
			result.push(text);
		}
	}
	return result;
}

function setPresenterPageContent(
	titleElement: HTMLElement,
	notesElement: HTMLElement,
	page: MindMapSlideshowPresenterPage | null,
	translator: ObMindTranslator,
): void {
	const title = page === null ? "" : getPresenterPageTitle(page, translator);
	const notes = page?.notes.trim() ?? "";
	titleElement.textContent = title || translator.t("frontend.presenter.page.untitled");
	notesElement.textContent =
		notes.length > 0 ? notes : translator.t("frontend.presenter.notes.empty");
	notesElement.classList.toggle("obmind-presenter-page-notes-empty", notes.length === 0);
}

function getPresenterPageTitle(
	page: MindMapSlideshowPresenterPage,
	translator: ObMindTranslator,
): string {
	const title = page.title.trim();
	return title.length > 0
		? title
		: translator.t("frontend.presenter.page.number", {
				index: translator.formatNumber(page.index + 1),
			});
}

function formatPresenterDuration(milliseconds: number): string {
	if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
		return "00:00";
	}
	const wholeSeconds = Math.floor(milliseconds / 1_000);
	const seconds = wholeSeconds % 60;
	const minutes = Math.floor(wholeSeconds / 60) % 60;
	const hours = Math.floor(wholeSeconds / 3_600);
	const paddedSeconds = String(seconds).padStart(2, "0");
	const paddedMinutes = String(minutes).padStart(2, "0");
	return hours > 0
		? `${String(hours).padStart(2, "0")}:${paddedMinutes}:${paddedSeconds}`
		: `${paddedMinutes}:${paddedSeconds}`;
}

function applyPresenterVisualPosition(
	element: HTMLElement,
	point: MindMapSlideshowPresenterCanvasPoint | null,
	radiusPx: number,
): void {
	if (point === null) {
		return;
	}
	const normalized = normalizePresenterCanvasPoint(point);
	if (normalized === null) {
		return;
	}
	element.style.setProperty(
		"--obmind-presenter-pointer-x",
		`${String(normalized.x * 100)}%`,
	);
	element.style.setProperty(
		"--obmind-presenter-pointer-y",
		`${String(normalized.y * 100)}%`,
	);
	if (Number.isFinite(radiusPx) && radiusPx > 0) {
		element.style.setProperty(
			"--obmind-presenter-spotlight-radius",
			`${String(Math.min(radiusPx, 4_096))}px`,
		);
	}
}

function getNormalizedPresenterPointerPosition(
	container: HTMLElement,
	clientX: number,
	clientY: number,
): MindMapSlideshowPresenterCanvasPoint | null {
	const rect = container.getBoundingClientRect();
	if (
		!Number.isFinite(clientX) ||
		!Number.isFinite(clientY) ||
		rect.width <= 0 ||
		rect.height <= 0
	) {
		return null;
	}
	return {
		x: clampPresenterUnitInterval((clientX - rect.left) / rect.width),
		y: clampPresenterUnitInterval((clientY - rect.top) / rect.height),
	};
}

function normalizePresenterCanvasPoint(
	point: MindMapSlideshowPresenterCanvasPoint,
): MindMapSlideshowPresenterCanvasPoint | null {
	if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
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

function createSidebarExportButton(
	container: HTMLElement,
	renderIcon: MindMapIconRenderer,
	translator: ObMindTranslator,
): HTMLButtonElement {
	const button = createElement(
		container.ownerDocument,
		"button",
		"obmind-sidebar-export-button",
	);
	button.type = "button";
	setLocalizedButtonLabel(button, "frontend.export.button", translator);
	const icon = createElement(
		container.ownerDocument,
		"span",
		"obmind-sidebar-export-button-icon",
	);
	icon.setAttribute("aria-hidden", "true");
	renderIcon(icon, "download");
	const label = createElement(
		container.ownerDocument,
		"span",
		"obmind-sidebar-export-button-label",
	);
	setLocalizedText(label, "frontend.export.button", translator);
	button.append(icon, label);
	container.append(button);
	return button;
}

function createExportTextInput(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	accessibleKey: ObMindTranslationKey,
	defaultValue: string,
	translator: ObMindTranslator,
): {
	readonly field: HTMLElement;
	readonly input: HTMLInputElement;
} {
	const input = createElement(
		ownerDocument,
		"input",
		"obmind-export-input",
	);
	input.type = "text";
	input.value = defaultValue;
	input.autocomplete = "off";
	input.spellcheck = false;
	setLocalizedAttribute(input, "aria-label", accessibleKey, translator);
	return {
		field: createLocalizedExportField(ownerDocument, labelKey, input, translator),
		input,
	};
}

function createExportSelectInput(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	accessibleKey: ObMindTranslationKey,
	options: readonly {
		readonly value: string;
		readonly label: string;
	}[],
	translator: ObMindTranslator,
	values?: ObMindTranslationValues,
): {
	readonly field: HTMLElement;
	readonly select: HTMLSelectElement;
} {
	const select = createElement(
		ownerDocument,
		"select",
		"obmind-export-select",
	);
	setLocalizedAttribute(
		select,
		"aria-label",
		accessibleKey,
		translator,
		values,
	);
	for (const definition of options) {
		const option = createElement(
			ownerDocument,
			"option",
			"obmind-export-option",
		);
		option.value = definition.value;
		option.textContent = definition.label;
		select.append(option);
	}
	return {
		field: createLocalizedExportField(ownerDocument, labelKey, select, translator),
		select,
	};
}

function createExportQualityInput(
	ownerDocument: Document,
	encoder: MindMapExportEncoderCapability,
	translator: ObMindTranslator,
): {
	readonly field: HTMLElement;
	readonly input: HTMLInputElement;
	readonly value: HTMLElement;
} {
	const quality = encoder.jpegQuality;
	if (quality === null) {
		throw new Error("A quality input requires a JPG export capability.");
	}
	const control = createElement(
		ownerDocument,
		"div",
		"obmind-export-quality-control",
	);
	const input = createElement(
		ownerDocument,
		"input",
		"obmind-export-quality-input",
	);
	input.type = "range";
	input.min = String(quality.minimum);
	input.max = String(quality.maximum);
	input.step = String(quality.step);
	input.value = String(quality.defaultValue);
	setLocalizedAttribute(
		input,
		"aria-label",
		"frontend.export.quality.aria",
		translator,
		{ format: encoder.label },
	);
	const value = createElement(
		ownerDocument,
		"output",
		"obmind-export-quality-value",
	);
	value.textContent = formatMindMapExportPercent(
		quality.defaultValue,
		translator,
	);
	control.append(input, value);
	return {
		field: createLocalizedExportField(
			ownerDocument,
			"frontend.export.quality",
			control,
			translator,
			{ format: encoder.label },
		),
		input,
		value,
	};
}

function createExportField(
	ownerDocument: Document,
	label: string,
	control: HTMLElement,
): HTMLElement {
	const field = createElement(
		ownerDocument,
		"div",
		"obmind-export-field",
	);
	const caption = createElement(
		ownerDocument,
		"span",
		"obmind-export-field-label",
	);
	caption.textContent = label;
	field.append(caption, control);
	return field;
}

function createLocalizedExportField(
	ownerDocument: Document,
	labelKey: ObMindTranslationKey,
	control: HTMLElement,
	translator: ObMindTranslator,
	values?: ObMindTranslationValues,
): HTMLElement {
	const field = createExportField(
		ownerDocument,
		translator.t(labelKey, values),
		control,
	);
	const caption = field.querySelector<HTMLElement>(
		".obmind-export-field-label",
	);
	if (caption !== null) {
		setLocalizedText(caption, labelKey, translator, values);
	}
	return field;
}

function createToolbarSearch(
	container: HTMLElement,
	translator: ObMindTranslator,
	renderIcon: MindMapIconRenderer,
): {
	readonly input: HTMLInputElement;
	readonly results: HTMLElement;
	readonly filterButton: HTMLButtonElement;
	readonly filterPanel: HTMLElement;
} {
	const ownerDocument = container.ownerDocument;
	const wrapper = createElement(
		ownerDocument,
		"div",
		"obmind-toolbar-search",
	);
	const searchIcon = createElement(
		ownerDocument,
		"span",
		"obmind-toolbar-search-icon",
	);
	searchIcon.setAttribute("aria-hidden", "true");
	renderIcon(searchIcon, "search");
	const input = createElement(
		ownerDocument,
		"input",
		"obmind-toolbar-search-input",
	);
	input.type = "search";
	setLocalizedAttribute(
		input,
		"placeholder",
		"frontend.search.placeholder",
		translator,
	);
	input.autocomplete = "off";
	input.spellcheck = false;
	setLocalizedAttribute(input, "aria-label", "frontend.search.aria", translator);
	input.setAttribute("aria-expanded", "false");
	const filterButton = createElement(
		ownerDocument,
		"button",
		"obmind-toolbar-filter-button",
	);
	filterButton.type = "button";
	filterButton.setAttribute("aria-expanded", "false");
	filterButton.dataset.obmindFilterActive = "false";
	const filterTitle = translator.t("frontend.filter.toggle");
	filterButton.title = filterTitle;
	filterButton.setAttribute("aria-label", filterTitle);
	const filterIcon = createPreviewSvgElement(ownerDocument, "svg");
	filterIcon.setAttribute("viewBox", "0 0 16 16");
	filterIcon.setAttribute("width", "13");
	filterIcon.setAttribute("height", "13");
	filterIcon.setAttribute("aria-hidden", "true");
	const filterPath = createPreviewSvgElement(ownerDocument, "path");
	filterPath.setAttribute(
		"d",
		"M2 3.5h12l-4.5 5v4l-3 1.5v-5.5L2 3.5Z",
	);
	filterPath.setAttribute("fill", "none");
	filterPath.setAttribute("stroke", "currentColor");
	filterPath.setAttribute("stroke-width", "1.4");
	filterPath.setAttribute("stroke-linejoin", "round");
	filterIcon.append(filterPath);
	filterButton.append(filterIcon);
	const results = createElement(
		ownerDocument,
		"div",
		"obmind-search-results",
	);
	results.id = `obmind-search-results-${String(
		++basicFrontendControlSequence,
	)}`;
	input.setAttribute("aria-controls", results.id);
	results.setAttribute("role", "listbox");
	results.hidden = true;
	const filterPanel = createElement(
		ownerDocument,
		"div",
		"obmind-focus-filter-panel",
	);
	filterPanel.hidden = true;
	wrapper.append(searchIcon, input, filterButton, results, filterPanel);
	container.append(wrapper);
	return { input, results, filterButton, filterPanel };
}


function createSidebarSection(
	ownerDocument: Document,
	title: string,
): HTMLElement {
	const section = createElement(ownerDocument, "section", "obmind-sidebar-section");
	const heading = createElement(ownerDocument, "p", "obmind-sidebar-section-title");
	heading.textContent = title;
	section.append(heading);
	return section;
}

function createPreviewSvgElement<K extends keyof SVGElementTagNameMap>(
	ownerDocument: Document,
	tag: K,
): SVGElementTagNameMap[K] {
	const factory: HtmlElementFactory = ownerDocument;
	return factory.createElementNS("http://www.w3.org/2000/svg", tag);
}

function createMindMapAssetCapabilityButton(
	ownerDocument: Document,
	asset: MindMapAssetCapability,
): HTMLButtonElement {
	const button = createElement(
		ownerDocument,
		"button",
		"obmind-node-asset-option",
	);
	button.type = "button";
	button.dataset.obmindAssetId = asset.id;
	button.dataset.obmindAssetKind = asset.kind;
	button.title = asset.label;
	button.setAttribute("aria-label", asset.label);
	const svg = createPreviewSvgElement(ownerDocument, "svg");
	svg.classList.add("obmind-node-asset-preview");
	svg.setAttribute(
		"viewBox",
		`0 0 ${String(asset.visual.viewBox.width)} ${String(asset.visual.viewBox.height)}`,
	);
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("focusable", "false");
	for (const primitive of asset.visual.primitives) {
		svg.append(createMindMapAssetPreviewPrimitive(ownerDocument, primitive));
	}
	const label = createElement(
		ownerDocument,
		"span",
		"obmind-node-asset-option-label",
	);
	label.textContent = asset.label;
	button.append(svg, label);
	return button;
}

function createMindMapAssetPreviewPrimitive(
	ownerDocument: Document,
	primitive: MindMapAssetCapability["visual"]["primitives"][number],
): SVGElement {
	const applyPaint = (
		element: SVGElement,
		paint: Extract<
			MindMapAssetCapability["visual"]["primitives"][number],
			{ readonly fill: unknown }
		>["fill"],
	): void => {
		element.setAttribute(
			"fill",
			paint.kind === "none" ? "none" : assetPreviewRoleColor(paint.role),
		);
		if (paint.kind === "role" && paint.opacity !== undefined) {
			element.setAttribute("fill-opacity", String(paint.opacity));
		}
	};
	const applyStroke = (
		element: SVGElement,
		stroke:
			| MindMapAssetCapability["visual"]["primitives"][number]["stroke"]
			| undefined,
	): void => {
		if (stroke === undefined) {
			element.setAttribute("stroke", "none");
			return;
		}
		element.setAttribute("stroke", assetPreviewRoleColor(stroke.role));
		element.setAttribute("stroke-width", String(stroke.width));
		if (stroke.lineCap !== undefined) {
			element.setAttribute("stroke-linecap", stroke.lineCap);
		}
		if (stroke.lineJoin !== undefined) {
			element.setAttribute("stroke-linejoin", stroke.lineJoin);
		}
	};

	switch (primitive.kind) {
		case "circle": {
			const element = createPreviewSvgElement(ownerDocument, "circle");
			element.setAttribute("cx", String(primitive.centerX));
			element.setAttribute("cy", String(primitive.centerY));
			element.setAttribute("r", String(primitive.radius));
			applyPaint(element, primitive.fill);
			applyStroke(element, primitive.stroke);
			return element;
		}
		case "rect": {
			const element = createPreviewSvgElement(ownerDocument, "rect");
			element.setAttribute("x", String(primitive.x));
			element.setAttribute("y", String(primitive.y));
			element.setAttribute("width", String(primitive.width));
			element.setAttribute("height", String(primitive.height));
			if (primitive.radius !== undefined) {
				element.setAttribute("rx", String(primitive.radius));
			}
			applyPaint(element, primitive.fill);
			applyStroke(element, primitive.stroke);
			return element;
		}
		case "line": {
			const element = createPreviewSvgElement(ownerDocument, "line");
			element.setAttribute("x1", String(primitive.start.x));
			element.setAttribute("y1", String(primitive.start.y));
			element.setAttribute("x2", String(primitive.end.x));
			element.setAttribute("y2", String(primitive.end.y));
			applyStroke(element, primitive.stroke);
			return element;
		}
		case "polyline":
		case "polygon": {
			const element = createPreviewSvgElement(ownerDocument, primitive.kind);
			element.setAttribute(
				"points",
				primitive.points
					.map(({ x, y }) => `${String(x)},${String(y)}`)
					.join(" "),
			);
			if (primitive.kind === "polygon") {
				applyPaint(element, primitive.fill);
				applyStroke(element, primitive.stroke);
			} else {
				element.setAttribute("fill", "none");
				applyStroke(element, primitive.stroke);
			}
			return element;
		}
		case "arc": {
			const element = createPreviewSvgElement(ownerDocument, "path");
			const start = (primitive.startAngle * Math.PI) / 180;
			const end = (primitive.endAngle * Math.PI) / 180;
			const startX = primitive.centerX + Math.cos(start) * primitive.radius;
			const startY = primitive.centerY + Math.sin(start) * primitive.radius;
			const endX = primitive.centerX + Math.cos(end) * primitive.radius;
			const endY = primitive.centerY + Math.sin(end) * primitive.radius;
			element.setAttribute(
				"d",
				`M ${String(startX)} ${String(startY)} A ${String(primitive.radius)} ${String(primitive.radius)} 0 ${Math.abs(primitive.endAngle - primitive.startAngle) > 180 ? "1" : "0"} 1 ${String(endX)} ${String(endY)}`,
			);
			element.setAttribute("fill", "none");
			applyStroke(element, primitive.stroke);
			return element;
		}
	}
}

function assetPreviewRoleColor(
	role: MindMapAssetColorRole,
): string {
	switch (role) {
		case "foreground":
			return "var(--text-normal)";
		case "muted":
			return "var(--text-muted)";
		case "surface":
			return "var(--background-primary)";
		case "accent":
			return "var(--interactive-accent)";
		case "positive":
			return "var(--color-green)";
		case "warning":
			return "var(--color-orange)";
		case "danger":
			return "var(--color-red)";
	}
}

function createLocalizedSidebarSection(
	ownerDocument: Document,
	key: ObMindTranslationKey,
	translator: ObMindTranslator,
): HTMLElement {
	const section = createSidebarSection(ownerDocument, translator.t(key));
	const heading = section.querySelector<HTMLElement>(
		".obmind-sidebar-section-title",
	);
	if (heading !== null) {
		setLocalizedText(heading, key, translator);
	}
	return section;
}

function createPresetGrid(
	container: HTMLElement,
	accessibleLabel: string,
	className: string,
): HTMLElement {
	const grid = createElement(
		container.ownerDocument,
		"div",
		`obmind-preset-card-grid ${className}`,
	);
	grid.setAttribute("role", "group");
	grid.setAttribute("aria-label", accessibleLabel);
	container.append(grid);
	return grid;
}

function createLocalizedPresetGrid(
	container: HTMLElement,
	key: ObMindTranslationKey,
	className: string,
	translator: ObMindTranslator,
): HTMLElement {
	const grid = createPresetGrid(container, translator.t(key), className);
	setLocalizedAttribute(grid, "aria-label", key, translator);
	return grid;
}

function createSidebarSelect(
	container: HTMLElement,
	labelText: string,
	accessibleLabel: string,
): HTMLSelectElement {
	const ownerDocument = container.ownerDocument;
	const row = createElement(ownerDocument, "label", "obmind-sidebar-row");
	const caption = createElement(
		ownerDocument,
		"span",
		"obmind-sidebar-row-label",
	);
	caption.textContent = labelText;
	const select = createElement(
		ownerDocument,
		"select",
		"obmind-toolbar-select obmind-sidebar-select",
	);
	select.setAttribute("aria-label", accessibleLabel);
	select.title = accessibleLabel;
	row.append(caption, select);
	container.append(row);
	return select;
}

function createLocalizedSidebarSelect(
	container: HTMLElement,
	labelKey: ObMindTranslationKey,
	accessibleKey: ObMindTranslationKey,
	translator: ObMindTranslator,
): HTMLSelectElement {
	const select = createSidebarSelect(
		container,
		translator.t(labelKey),
		translator.t(accessibleKey),
	);
	const row = select.closest<HTMLElement>(".obmind-sidebar-row");
	const caption = row?.querySelector<HTMLElement>(
		".obmind-sidebar-row-label",
	);
	if (caption !== null && caption !== undefined) {
		setLocalizedText(caption, labelKey, translator);
	}
	setLocalizedAttribute(select, "aria-label", accessibleKey, translator);
	setLocalizedAttribute(select, "title", accessibleKey, translator);
	return select;
}

function createSidebarSpacingControls(
	container: HTMLElement,
	translator: ObMindTranslator,
): {
	readonly inputs: Readonly<
		Record<"level" | "sibling" | "subtree", HTMLInputElement>
	>;
	readonly labels: Readonly<
		Record<"level" | "sibling" | "subtree", HTMLElement>
	>;
} {
	const ownerDocument = container.ownerDocument;
	const inputs = {} as Record<
		"level" | "sibling" | "subtree",
		HTMLInputElement
	>;
	const labels = {} as Record<
		"level" | "sibling" | "subtree",
		HTMLElement
	>;
	for (const key of ["level", "sibling", "subtree"] as const) {
		const row = createElement(ownerDocument, "label", "obmind-sidebar-row");
		const caption = createElement(
			ownerDocument,
			"span",
			"obmind-sidebar-row-label",
		);
		const labelKey = getSpacingLabelKey(key);
		setLocalizedText(caption, labelKey, translator);
		const input = createElement(
			ownerDocument,
			"input",
			"obmind-toolbar-spacing-input",
		);
		input.type = "number";
		setLocalizedAttribute(
			input,
			"aria-label",
			"frontend.layout.spacing.aria",
			translator,
			{ label: translator.t(labelKey) },
		);
		row.append(caption, input);
		container.append(row);
		inputs[key] = input;
		labels[key] = caption;
	}
	return { inputs, labels };
}

function createSelectedFormattingControls(
	container: HTMLElement,
	translator: ObMindTranslator,
): {
	readonly shape: HTMLSelectElement;
	readonly fontSize: HTMLInputElement;
	readonly fontWeight: HTMLInputElement;
	readonly borderWidth: HTMLInputElement;
	readonly radius: HTMLInputElement;
	readonly fill: HTMLInputElement;
	readonly stroke: HTMLInputElement;
	readonly textColor: HTMLInputElement;
	readonly copyStyle: HTMLButtonElement;
	readonly pasteStyle: HTMLButtonElement;
	readonly reset: HTMLButtonElement;
} {
	container.hidden = true;
	const shape = createLocalizedSidebarSelect(
		container,
		"frontend.format.shape",
		"frontend.format.shape.aria",
		translator,
	);
	shape.dataset.obmindFormattingField = "shape";
	const fontSize = createSidebarFormattingInput(
		container,
		"frontend.format.fontSize",
		"fontSize",
		"number",
		translator,
		{ minimum: 6, maximum: 160, step: 1 },
	);
	const fontWeight = createSidebarFormattingInput(
		container,
		"frontend.format.fontWeight",
		"fontWeight",
		"number",
		translator,
		{ minimum: 100, maximum: 1000, step: 50 },
	);
	const borderWidth = createSidebarFormattingInput(
		container,
		"frontend.format.borderWidth",
		"borderWidth",
		"number",
		translator,
		{ minimum: 0, maximum: 32, step: 0.5 },
	);
	const radius = createSidebarFormattingInput(
		container,
		"frontend.format.cornerRadius",
		"radius",
		"number",
		translator,
		{ minimum: 0, maximum: 240, step: 1 },
	);
	const fill = createSidebarFormattingInput(
		container,
		"frontend.format.fill",
		"fill",
		"color",
		translator,
	);
	const stroke = createSidebarFormattingInput(
		container,
		"frontend.format.border",
		"stroke",
		"color",
		translator,
	);
	const textColor = createSidebarFormattingInput(
		container,
		"frontend.format.text",
		"textColor",
		"color",
		translator,
	);
	const clipboardRow = createElement(
		container.ownerDocument,
		"div",
		"obmind-style-clipboard-actions",
	);
	const copyStyle = createElement(
		container.ownerDocument,
		"button",
		"obmind-sidebar-action-button",
	);
	copyStyle.type = "button";
	copyStyle.dataset.obmindFormattingCopy = "true";
	setLocalizedButtonLabel(copyStyle, "frontend.format.copyStyle", translator);
	setLocalizedText(copyStyle, "frontend.format.copyStyle", translator);
	const pasteStyle = createElement(
		container.ownerDocument,
		"button",
		"obmind-sidebar-action-button",
	);
	pasteStyle.type = "button";
	pasteStyle.dataset.obmindFormattingPaste = "true";
	pasteStyle.disabled = true;
	setLocalizedButtonLabel(
		pasteStyle,
		"frontend.format.pasteStyle",
		translator,
	);
	setLocalizedText(pasteStyle, "frontend.format.pasteStyle", translator);
	clipboardRow.append(copyStyle, pasteStyle);
	const reset = createElement(
		container.ownerDocument,
		"button",
		"obmind-inspector-reset",
	);
	reset.type = "button";
	reset.dataset.obmindFormattingReset = "true";
	setLocalizedText(reset, "frontend.format.resetTopic", translator);
	container.append(clipboardRow, reset);
	return {
		shape,
		fontSize,
		fontWeight,
		borderWidth,
		radius,
		fill,
		stroke,
		textColor,
		copyStyle,
		pasteStyle,
		reset,
	};
}

function createSidebarFormattingInput(
	container: HTMLElement,
	labelKey: ObMindTranslationKey,
	field: string,
	type: "number" | "color",
	translator: ObMindTranslator,
	range?: {
		readonly minimum: number;
		readonly maximum: number;
		readonly step: number;
	},
): HTMLInputElement {
	const row = createElement(
		container.ownerDocument,
		"label",
		"obmind-sidebar-row",
	);
	const caption = createElement(
		container.ownerDocument,
		"span",
		"obmind-sidebar-row-label",
	);
	setLocalizedText(caption, labelKey, translator);
	const input = createElement(
		container.ownerDocument,
		"input",
		`obmind-inspector-input obmind-inspector-input-${type}`,
	);
	input.type = type;
	input.dataset.obmindFormattingField = field;
	setLocalizedAttribute(
		input,
		"aria-label",
		"frontend.format.field.aria",
		translator,
		{ label: translator.t(labelKey) },
	);
	if (range !== undefined) {
		input.min = String(range.minimum);
		input.max = String(range.maximum);
		input.step = String(range.step);
	}
	row.append(caption, input);
	container.append(row);
	return input;
}

function getSelectedFormattingControl(
	target: EventTarget | null,
): HTMLInputElement | HTMLSelectElement | null {
	return target instanceof HTMLInputElement ||
		target instanceof HTMLSelectElement
		? target.dataset.obmindFormattingField === undefined
			? null
			: target
		: null;
}

function createSelectedFormattingCommand(
	field: string,
	rawValue: string,
	shapes: readonly MindMapNodeShape[],
): MindMapNodeFormattingCommand | null {
	if (field === "shape") {
		if (rawValue === "") {
			return { type: "shape", value: undefined };
		}
		const shape = shapes.find((candidate) => candidate === rawValue);
		return shape === undefined ? null : { type: "shape", value: shape };
	}
	if (field === "fill" || field === "stroke" || field === "textColor") {
		return isSafeLiteralColor(rawValue)
			? { type: "color", field, value: literalColor(rawValue) }
			: null;
	}
	const value = rawValue.trim().length === 0 ? undefined : Number(rawValue);
	if (value !== undefined && !Number.isFinite(value)) {
		return null;
	}
	if (field === "fontSize" || field === "fontWeight") {
		return { type: "typography", field, value };
	}
	if (field === "borderWidth" || field === "radius") {
		return { type: "metric", field, value };
	}
	return null;
}

function commonSelectedValue<T>(
	values: readonly MindMapNodePresentation[],
	read: (value: MindMapNodePresentation) => T | undefined,
): T | undefined {
	const first = values[0] === undefined ? undefined : read(values[0]);
	return values.every((value) => presentationValueEquals(read(value), first))
		? first
		: undefined;
}

function presentationValueEquals(left: unknown, right: unknown): boolean {
	return JSON.stringify(left) === JSON.stringify(right);
}

function setMixedNumberInput(
	input: HTMLInputElement,
	value: number | undefined,
	translator: ObMindTranslator,
): void {
	input.value = value === undefined ? "" : String(value);
	if (value === undefined) {
		setLocalizedAttribute(
			input,
			"placeholder",
			"frontend.inheritMixed",
			translator,
		);
	} else {
		input.placeholder = "";
	}
}

function setMixedColorInput(
	input: HTMLInputElement,
	value: MindMapThemeColor | undefined,
	translator: ObMindTranslator,
): void {
	const literal = value?.kind === "literal" ? value.value : null;
	input.value = literal !== null && isSafeLiteralColor(literal)
		? normalizeColorInputValue(literal)
		: "#ffffff";
	input.dataset.obmindMixed = String(literal === null);
	if (literal === null) {
		setLocalizedAttribute(
			input,
			"title",
			"frontend.format.colorMixed.title",
			translator,
		);
	} else {
		input.title = "";
	}
}

function normalizeColorInputValue(value: string): string {
	if (/^#[0-9a-fA-F]{6}$/.test(value)) {
		return value;
	}
	if (/^#[0-9a-fA-F]{3}$/.test(value)) {
		return `#${value
			.slice(1)
			.split("")
			.map((character) => character + character)
			.join("")}`;
	}
	return "#ffffff";
}

function getNodeShapeLabel(
	shape: MindMapNodeShape,
	translator: ObMindTranslator,
): string {
	const keys: Readonly<Record<MindMapNodeShape, ObMindTranslationKey>> = {
		"rounded-rectangle": "frontend.nodeShape.roundedRectangle",
		rectangle: "frontend.nodeShape.rectangle",
		pill: "frontend.nodeShape.pill",
		ellipse: "frontend.nodeShape.ellipse",
		diamond: "frontend.nodeShape.diamond",
		underline: "frontend.nodeShape.underline",
		none: "frontend.nodeShape.none",
	};
	return translator.t(keys[shape]);
}

function updateLayoutOptionControls(
	container: HTMLElement,
	definitions: readonly MindMapLayoutOptionCapability[],
	values: Readonly<Record<string, unknown>>,
	translator: ObMindTranslator,
): void {
	const signature = JSON.stringify([translator.language, definitions]);
	if (container.dataset.obmindLayoutOptionSignature !== signature) {
		container.dataset.obmindLayoutOptionSignature = signature;
		container.replaceChildren(
			...definitions.map((definition) =>
				createLayoutOptionControl(container.ownerDocument, definition),
			),
		);
	}
	for (const definition of definitions) {
		const control = container.querySelector<
			HTMLInputElement | HTMLSelectElement
		>(`[data-obmind-layout-option-key="${definition.key}"]`);
		if (control === null) {
			continue;
		}
		const value = values[definition.key] ?? definition.defaultValue;
		if (definition.type === "boolean" && control instanceof HTMLInputElement) {
			control.checked = value === true;
		} else if (definition.type === "number") {
			const numericValue =
				typeof value === "number" && Number.isFinite(value)
					? value
					: definition.defaultValue;
			control.value = String(numericValue);
		} else if (definition.type === "select") {
			const selectedValue =
				typeof value === "string" &&
				definition.choices.some((choice) => choice.value === value)
					? value
					: definition.defaultValue;
			control.value = selectedValue;
		}
	}
}

function createLayoutOptionControl(
	ownerDocument: Document,
	definition: MindMapLayoutOptionCapability,
): HTMLElement {
	const row = createElement(ownerDocument, "label", "obmind-sidebar-row");
	const caption = createElement(
		ownerDocument,
		"span",
		"obmind-sidebar-row-label",
	);
	caption.textContent = definition.label;
	let control: HTMLInputElement | HTMLSelectElement;
	if (definition.type === "select") {
		control = createElement(
			ownerDocument,
			"select",
			"obmind-toolbar-select obmind-sidebar-select",
		);
		for (const choice of definition.choices) {
			const option = createElement(ownerDocument, "option", "");
			option.value = choice.value;
			option.textContent = choice.label;
			control.append(option);
		}
	} else {
		control = createElement(
			ownerDocument,
			"input",
			definition.type === "boolean"
				? "obmind-layout-option-checkbox"
				: "obmind-inspector-input obmind-inspector-input-number",
		);
		control.type = definition.type === "boolean" ? "checkbox" : "number";
		if (definition.type === "number") {
			if (definition.minimum !== undefined) {
				control.min = String(definition.minimum);
			}
			if (definition.maximum !== undefined) {
				control.max = String(definition.maximum);
			}
			if (definition.step !== undefined) {
				control.step = String(definition.step);
			}
		}
	}
	control.dataset.obmindLayoutOptionKey = definition.key;
	control.setAttribute("aria-label", definition.label);
	control.title = definition.description ?? definition.label;
	row.append(caption, control);
	return row;
}

function getLayoutOptionControl(
	target: EventTarget | null,
): HTMLInputElement | HTMLSelectElement | null {
	return target instanceof HTMLInputElement ||
		target instanceof HTMLSelectElement
		? target.dataset.obmindLayoutOptionKey === undefined
			? null
			: target
		: null;
}

function readLayoutOptionControlValue(
	control: HTMLInputElement | HTMLSelectElement,
	definition: MindMapLayoutOptionCapability,
): string | number | boolean | null {
	if (definition.type === "boolean") {
		return control instanceof HTMLInputElement ? control.checked : null;
	}
	if (definition.type === "select") {
		return definition.choices.some((choice) => choice.value === control.value)
			? control.value
			: null;
	}
	const value = Number(control.value);
	if (!Number.isFinite(value)) {
		return null;
	}
	return Math.min(
		definition.maximum ?? value,
		Math.max(definition.minimum ?? value, value),
	);
}

function getOrientationLabel(
	orientation: MindMapLayoutOrientation,
	translator: ObMindTranslator,
): string {
	const keys: Readonly<Record<MindMapLayoutOrientation, ObMindTranslationKey>> = {
		"left-to-right": "frontend.layout.orientation.leftToRight",
		"right-to-left": "frontend.layout.orientation.rightToLeft",
		"top-to-bottom": "frontend.layout.orientation.topToBottom",
		"bottom-to-top": "frontend.layout.orientation.bottomToTop",
	};
	return translator.t(keys[orientation]);
}

function getSpacingLabel(
	key: "level" | "sibling" | "subtree",
	translator: ObMindTranslator,
): string {
	return translator.t(getSpacingLabelKey(key));
}

function getSpacingLabelKey(
	key: "level" | "sibling" | "subtree",
): ObMindTranslationKey {
	const keys: Readonly<
		Record<"level" | "sibling" | "subtree", ObMindTranslationKey>
	> = {
		level: "frontend.layout.spacing.level",
		sibling: "frontend.layout.spacing.sibling",
		subtree: "frontend.layout.spacing.subtree",
	};
	return keys[key];
}

function updateToolbarSelect(
	select: HTMLSelectElement,
	options: readonly {
		readonly value: string;
		readonly label: string;
	}[],
	currentValue: string,
	customLabel: string,
): void {
	const hasCurrent = options.some(({ value }) => value === currentValue);
	const displayedOptions = hasCurrent
		? options
		: [
				...options,
				{
					value: currentValue,
					label: customLabel,
				},
			];
	const signature = JSON.stringify(displayedOptions);
	if (select.dataset.obmindOptions !== signature) {
		const optionElements: HTMLOptionElement[] = [];
		for (const optionDefinition of displayedOptions) {
			const option = createElement(
				select.ownerDocument,
				"option",
				"obmind-toolbar-option",
			);
			option.value = optionDefinition.value;
			option.textContent = optionDefinition.label;
			optionElements.push(option);
		}
		select.replaceChildren(...optionElements);
		select.dataset.obmindOptions = signature;
	}
	select.value = currentValue;
	select.disabled = options.length <= 1;
}

function renderTextIcon(element: HTMLElement, iconId: string): void {
	element.textContent = iconId;
}

function setButtonLabel(button: HTMLButtonElement, label: string): void {
	button.title = label;
	button.setAttribute("aria-label", label);
}

function setLocalizedButtonLabel(
	button: HTMLButtonElement,
	key: ObMindTranslationKey,
	translator: ObMindTranslator,
	values?: ObMindTranslationValues,
): void {
	setLocalizedAttribute(button, "title", key, translator, values);
	setLocalizedAttribute(button, "aria-label", key, translator, values);
}

/**
 * Small DOM binding primitive for chrome that survives a locale change. It is
 * deliberately data-only: translated strings never encode behavior and the
 * renderer remains untouched while this tree is refreshed.
 */
function setLocalizedText(
	element: HTMLElement,
	key: ObMindTranslationKey,
	translator: ObMindTranslator,
	values?: ObMindTranslationValues,
): void {
	element.dataset.obmindI18nText = key;
	setLocalizedValues(element, values);
	element.textContent = translator.t(key, values);
}

function setLocalizedAttribute(
	element: HTMLElement,
	attribute: "aria-label" | "placeholder" | "title",
	key: ObMindTranslationKey,
	translator: ObMindTranslator,
	values?: ObMindTranslationValues,
): void {
	const datasetKey =
		attribute === "aria-label"
			? "obmindI18nAria"
			: attribute === "placeholder"
				? "obmindI18nPlaceholder"
				: "obmindI18nTitle";
	element.dataset[datasetKey] = key;
	setLocalizedValues(element, values);
	element.setAttribute(attribute, translator.t(key, values));
}

function setLocalizedValues(
	element: HTMLElement,
	values: ObMindTranslationValues | undefined,
): void {
	if (values === undefined || Object.keys(values).length === 0) {
		delete element.dataset.obmindI18nValues;
		return;
	}
	element.dataset.obmindI18nValues = JSON.stringify(values);
}

function refreshLocalizedElements(
	root: HTMLElement,
	translator: ObMindTranslator,
): void {
	const elements = [
		root,
		...Array.from(root.querySelectorAll<HTMLElement>(
			"[data-obmind-i18n-text], [data-obmind-i18n-aria], [data-obmind-i18n-placeholder], [data-obmind-i18n-title]",
		)),
	];
	for (const element of elements) {
		const values = getLocalizedValues(element);
		const textKey = element.dataset.obmindI18nText;
		if (textKey !== undefined) {
			element.textContent = translator.t(
				textKey as ObMindTranslationKey,
				values,
			);
		}
		const ariaKey = element.dataset.obmindI18nAria;
		if (ariaKey !== undefined) {
			element.setAttribute(
				"aria-label",
				translator.t(ariaKey as ObMindTranslationKey, values),
			);
		}
		const placeholderKey = element.dataset.obmindI18nPlaceholder;
		if (placeholderKey !== undefined) {
			element.setAttribute(
				"placeholder",
				translator.t(placeholderKey as ObMindTranslationKey, values),
			);
		}
		const titleKey = element.dataset.obmindI18nTitle;
		if (titleKey !== undefined) {
			element.setAttribute(
				"title",
				translator.t(titleKey as ObMindTranslationKey, values),
			);
		}
	}
}

function getLocalizedValues(element: HTMLElement): ObMindTranslationValues {
	const serialized = element.dataset.obmindI18nValues;
	if (serialized === undefined) {
		return {};
	}
	try {
		const parsed: unknown = JSON.parse(serialized);
		return parsed !== null && typeof parsed === "object"
			? parsed as ObMindTranslationValues
			: {};
	} catch {
		return {};
	}
}

function getMindMapExportErrorTranslationKey(
	code: MindMapExportError["code"],
): ObMindTranslationKey {
	return `frontend.export.error.${code}` as ObMindTranslationKey;
}

function findMindMapNode(root: MindMapNode, nodeId: string): MindMapNode | null {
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

function collectMindMapNodeIds(root: MindMapNode): ReadonlySet<string> {
	const nodeIds = new Set<string>();
	const pending = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined || nodeIds.has(node.id)) {
			continue;
		}
		nodeIds.add(node.id);
		for (const child of node.children) {
			pending.push(child);
		}
	}
	return nodeIds;
}

function getMindMapDecorationAuthoringKind(
	value: string,
): MindMapDecoration["kind"] | null {
	return value === "marker" ||
		value === "relationship" ||
		value === "boundary" ||
		value === "summary"
		? value
		: null;
}

function normalizeMindMapDecorationText(value: string): string {
	return value.trim();
}

function nextRevision(revision: string | number): string | number {
	return typeof revision === "number"
		? revision + 1
		: `${revision}:next`;
}

function canSkipSidebarAndChromeUpdates(
	previous: MindMapFrontendFrame | null,
	next: MindMapFrontendFrame,
): boolean {
	if (previous === null || next.document.status !== "ready") {
		return false;
	}
	return (
		previous.document === next.document &&
		previous.language === next.language &&
		previous.colorScheme === next.colorScheme &&
		previous.appearanceMode === next.appearanceMode &&
		Boolean(previous.splitSyncEnabled) === Boolean(next.splitSyncEnabled) &&
		previous.capabilities === next.capabilities &&
		previous.presentation === next.presentation &&
		previous.topicCommandAvailability === next.topicCommandAvailability &&
		previous.largeMapGuard === next.largeMapGuard &&
		previous.presentationHistoryAvailability ===
			next.presentationHistoryAvailability &&
		previous.authoredDecks === next.authoredDecks &&
		previous.authoredDeckExport === next.authoredDeckExport &&
		previous.slideshow === next.slideshow &&
		previous.presenter === next.presenter &&
		previous.interactionMode === next.interactionMode &&
		previous.interaction.focusRootNodeId ===
			next.interaction.focusRootNodeId &&
		previous.interaction.visibleDepthLimit ===
			next.interaction.visibleDepthLimit &&
		previous.interaction.minimapVisible ===
			next.interaction.minimapVisible &&
		previous.interaction.selectedDecorationId ===
			next.interaction.selectedDecorationId &&
		previous.interaction.primarySelectedNodeId ===
			next.interaction.primarySelectedNodeId &&
		stringSetsEqual(
			previous.interaction.selectedNodeIds,
			next.interaction.selectedNodeIds,
		) &&
		stringSetsEqual(
			previous.interaction.collapsedNodeIds,
			next.interaction.collapsedNodeIds,
		)
	);
}

function canonicalDecorationTargetKey(nodeIds: readonly string[]): string {
	return [...new Set(nodeIds)].sort().join("\0");
}

function findExistingGroupDecoration<K extends "boundary" | "summary">(
	decorations: MindMapFrontendFrame["presentation"]["decorations"],
	kind: K,
	nodeIds: readonly string[],
): Extract<
	MindMapFrontendFrame["presentation"]["decorations"][number],
	{ readonly kind: K }
> | undefined {
	const targetKey = canonicalDecorationTargetKey(nodeIds);
	for (const decoration of decorations) {
		if (
			decoration.kind === kind &&
			canonicalDecorationTargetKey(decoration.nodeIds) === targetKey
		) {
			return decoration as Extract<
				MindMapFrontendFrame["presentation"]["decorations"][number],
				{ readonly kind: K }
			>;
		}
	}
	return undefined;
}

function stringSetsEqual(
	left: ReadonlySet<string>,
	right: ReadonlySet<string>,
): boolean {
	if (left === right) {
		return true;
	}
	if (left.size !== right.size) {
		return false;
	}
	for (const value of left) {
		if (!right.has(value)) {
			return false;
		}
	}
	return true;
}
