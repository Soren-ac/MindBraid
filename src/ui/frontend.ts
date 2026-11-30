import type {
	ErrorMindMapViewState,
	IdleMindMapViewState,
	LoadingMindMapViewState,
	ReadyMindMapViewState,
	UnsupportedMindMapViewState,
} from "../application/controller";
import type { ObMindAppearanceMode } from "../application/config";
import type {
	ObMindLanguage,
	ObMindTranslationKey,
	ObMindTranslationValues,
} from "../i18n/i18n";
import type {
	MindMapExportCapabilities,
	MindMapExportCaptureProgressCallback,
	MindMapExportCaptureRequest,
	MindMapExportScene,
} from "../export/types";
import type {
	MindMapRenderInput,
	MindMapTopicCommandAvailability,
} from "./render-contract";
export type { MindMapTopicCommandAvailability } from "./render-contract";
import type {
	MindMapInlineLink,
	MindMapNodeEditSnapshot,
	MindMapNodeKind,
	SourceLocation,
} from "../core/model";
import type { NodeMovePlacement } from "../topic/mutation/node-move";
import type { NodeConvertTargetKind } from "../topic/mutation/node-convert";
import {
	type MindMapEdgeRouting,
	type MindMapColorScheme,
	type MindMapConnectorProfileSpec,
	type MindMapConnectorWidthSpec,
	type MindMapDecoration,
	type MindMapFontFamilySpec,
	type MindMapInteractionState,
	type MindMapLayoutOrientation,
	type MindMapLayoutSpec,
	type MindMapNodeShape,
	type MindMapPaletteSpec,
	type MindMapPresentation,
	type MindMapStyleSpec,
	type MindMapViewportState,
} from "../presentation/presentation";
import type { MindMapRenderEffectCapability } from "../presentation/render-effects";
import type { MindMapAssetSpec } from "../presentation/assets";
import type { MindMapPresentationPatch } from "../presentation/presentation-patch";
import type { MindMapLargeMapGuardState } from "../layout/large-map-policy";
import type {
	MindMapPresentationHistoryAction,
	MindMapPresentationHistoryAvailability,
} from "../presentation/presentation-history";
import type {
	MindMapSlideshowRouteStrategy,
	MindMapSlideshowState,
	MindMapSlideshowVisualFocus,
} from "../slideshow/slideshow";
import type { MindMapSlideshowSpeakerState } from "../slideshow/speaker-session";
import type { MindMapSlideshowViewportTarget } from "../slideshow/slideshow-projection";
import type {
	MindMapPresentationLibraryEntryRevision,
	MindMapPresentationLibraryPaletteDefinition,
	MindMapPresentationLibraryRevisionConflict,
	MindMapPresentationLibraryStyleDefinition,
} from "../presentation/presentation-library";
import type { MindMapKeyGesture } from "../topic/interaction/node-interaction";
import type {
	MindMapTopicCommand,
	MindMapTopicCommandRequest,
} from "../topic/interaction/topic-command";

export type MindMapPresentationScope = "view" | "document" | "default";

/**
 * Display-only, host-projected metadata for a saved authored deck. The core
 * deck model intentionally persists structural locators rather than node IDs;
 * this frontend contract carries only the current, reconciled node IDs and
 * labels needed to render and edit a deck surface.
 */
export type MindMapAuthoredDeckSlideKind =
	| "overview"
	| "topic"
	| "branch"
	| "selection";

export type MindMapAuthoredDeckCameraAlignment =
	| "center"
	| "top"
	| "top-right"
	| "right"
	| "bottom-right"
	| "bottom"
	| "bottom-left"
	| "left"
	| "top-left";

export type MindMapAuthoredDeckAspectRatio =
	| "auto"
	| "16:9"
	| "16:10"
	| "4:3"
	| "1:1";

export type MindMapAuthoredDeckChromeTheme =
	| "auto"
	| "light"
	| "dark"
	| "minimal";

export type MindMapAuthoredDeckTransition = "none" | "fade" | "slide";

export interface MindMapAuthoredDeckProgressiveReveal {
	readonly mode: "all" | "by-layer" | "by-child";
	readonly initialVisibleDepth: number;
	readonly depthIncrement: number;
}

export interface MindMapAuthoredDeckCamera {
	readonly padding: number;
	readonly alignment: MindMapAuthoredDeckCameraAlignment;
}

/**
 * Immutable current-document projection of one saved slide. `targetNodeIds`
 * is runtime-only and must never be persisted by a frontend; the host maps it
 * to the deck core's metadata-free structural locators at its write boundary.
 */
export interface MindMapAuthoredDeckSlide {
	readonly id: string;
	readonly revision: number;
	readonly kind: MindMapAuthoredDeckSlideKind;
	readonly title: string;
	readonly notes: string;
	readonly targetNodeIds: readonly string[];
	readonly targetLabel: string | null;
	readonly status: "attached" | "orphaned";
	readonly visibleDepth: number | null;
	readonly ancestorContextDepth: number;
	readonly progressiveReveal: MindMapAuthoredDeckProgressiveReveal;
	readonly camera: MindMapAuthoredDeckCamera;
	/** `null` leaves automatic advance disabled. */
	readonly durationMs: number | null;
}

/**
 * Immutable deck projection. Deck-wide display settings remain separate from
 * the Markdown/presentation appearance axes and are owned by the deck host.
 */
export interface MindMapAuthoredDeck {
	readonly id: string;
	readonly revision: number;
	readonly title: string;
	readonly aspectRatio: MindMapAuthoredDeckAspectRatio;
	readonly chromeTheme: MindMapAuthoredDeckChromeTheme;
	readonly transition: MindMapAuthoredDeckTransition;
	readonly slides: readonly MindMapAuthoredDeckSlide[];
}

export interface MindMapAuthoredDeckHistoryAvailability {
	readonly hasUndoEntry: boolean;
	readonly hasRedoEntry: boolean;
}

/**
 * Optional while host adapters are rolling out saved-deck persistence. A
 * missing frame means the UI must remain present but unavailable; it must not
 * invent an in-memory deck that could imply a successful save.
 */
export interface MindMapAuthoredDeckFrame {
	/**
	 * Opaque store revision captured with this immutable projection. The basic
	 * frontend does not display it; the Obsidian View returns it with every
	 * explicit deck command so the persistence boundary can reject a stale tab
	 * without replacing a newer deck store snapshot.
	 */
	readonly storeRevision: number;
	readonly decks: readonly MindMapAuthoredDeck[];
	readonly selectedDeckId: string | null;
	readonly selectedSlideId: string | null;
	readonly history: MindMapAuthoredDeckHistoryAvailability;
}

/** Formats produced by an explicit saved-deck export request. */
export type MindMapAuthoredDeckExportFormat =
	| "pdf"
	| "png-sequence"
	| "jpeg-sequence"
	| "webm";

export type MindMapAuthoredDeckExportStatus =
	| "idle"
	| "capturing"
	| "encoding"
	| "saving"
	| "completed"
	| "cancelled"
	| "error";

export interface MindMapAuthoredDeckExportCapabilities {
	readonly formats: readonly MindMapAuthoredDeckExportFormat[];
	readonly supportsWebm: boolean;
	readonly maxSlides: number;
	readonly defaultFramesPerSecond: number;
}

export interface MindMapAuthoredDeckExportError {
	readonly key: ObMindTranslationKey;
	readonly values?: ObMindTranslationValues;
}

/** Host-owned progress for one immutable saved-deck export operation. */
export interface MindMapAuthoredDeckExportProgress {
	readonly status: MindMapAuthoredDeckExportStatus;
	readonly deckId: string | null;
	readonly format: MindMapAuthoredDeckExportFormat | null;
	readonly fileName: string | null;
	readonly completed: number;
	readonly total: number;
	readonly fraction: number | null;
	readonly error: MindMapAuthoredDeckExportError | null;
}

/** Optional capability/progress frame for the replaceable frontend. */
export interface MindMapAuthoredDeckExportFrame {
	readonly capabilities: MindMapAuthoredDeckExportCapabilities;
	readonly progress: MindMapAuthoredDeckExportProgress;
}

export interface MindMapAuthoredDeckSlidePatch {
	readonly title?: string;
	readonly notes?: string;
	readonly kind?: MindMapAuthoredDeckSlideKind;
	/** Reconciled node IDs only; the host produces locator-backed targets. */
	readonly targetNodeIds?: readonly string[];
	readonly visibleDepth?: number | null;
	readonly ancestorContextDepth?: number;
	readonly progressiveReveal?: MindMapAuthoredDeckProgressiveReveal;
	readonly camera?: MindMapAuthoredDeckCamera;
	readonly durationMs?: number | null;
}

/**
 * A viewport-relative pointer position owned by the presentation host.
 *
 * The speaker-session core deliberately stores its pointer coordinates in
 * scene space. The DOM frontend must not infer a scene transform, so the host
 * projects those values into this normalized canvas coordinate system before
 * handing them to a presenter surface. Values are inclusive in the `0..1`
 * range and are safe to use directly for CSS positioning.
 */
export interface MindMapSlideshowPresenterCanvasPoint {
	readonly x: number;
	readonly y: number;
}

/**
 * The currently visible slide information for a presenter surface. It is a
 * display projection rather than persisted deck data: Quick Presentation can
 * provide titles with empty notes, while an authored deck can include its
 * speaker notes without exposing persistence details to the frontend.
 */
export interface MindMapSlideshowPresenterPage {
	readonly id: string;
	readonly index: number;
	readonly title: string;
	readonly notes: string;
	/** Authored-deck camera framing; Quick Presentation leaves this unset. */
	readonly camera?: MindMapAuthoredDeckCamera | null;
	/** Page transition is presentation-only and never changes map appearance. */
	readonly transition?: MindMapAuthoredDeckTransition;
}

/** Deck-wide stage treatment projected independently from Style and Palette. */
export interface MindMapSlideshowPresenterStage {
	readonly aspectRatio: MindMapAuthoredDeckAspectRatio;
	readonly chromeTheme: MindMapAuthoredDeckChromeTheme;
}

export type MindMapSlideshowPresenterPanel =
	| "none"
	| "speaker"
	| "outline"
	| "help";

/**
 * Adapter-projected visual controls. Keeping these values separate from the
 * core speaker state means a future Canvas/WebGL frontend can map its own
 * scene coordinates without changing the playback state machine.
 */
export interface MindMapSlideshowPresenterVisuals {
	readonly spotlightCenter: MindMapSlideshowPresenterCanvasPoint | null;
	readonly spotlightRadiusPx: number;
	readonly laserPointerPosition: MindMapSlideshowPresenterCanvasPoint | null;
}

/**
 * Immutable, host-owned presenter input for one tab. The frontend never
 * advances timers, requests browser fullscreen, or stores panel state on its
 * own; it renders this projection and returns semantic user intent through
 * `MindMapFrontendEvent`.
 */
export interface MindMapSlideshowPresenterFrame {
	readonly speaker: MindMapSlideshowSpeakerState;
	readonly fullscreen: boolean;
	readonly panel: MindMapSlideshowPresenterPanel;
	/** Optional for older/Quick hosts; the basic frontend falls back to auto. */
	readonly stage?: MindMapSlideshowPresenterStage;
	readonly currentPage: MindMapSlideshowPresenterPage | null;
	readonly nextPage: MindMapSlideshowPresenterPage | null;
	readonly pages: readonly MindMapSlideshowPresenterPage[];
	readonly visuals: MindMapSlideshowPresenterVisuals;
	/** Ancestor-to-target display titles for the lightweight top breadcrumb pill. */
	readonly breadcrumbs?: readonly string[];
	/** Active Quick Presentation strategy (`null` when playing an authored deck). */
	readonly quickRouteStrategy?: MindMapSlideshowRouteStrategy | null;
	/** True when the current slide carries non-empty presenter notes. */
	readonly hasCurrentPageNotes?: boolean;
}

export type MindMapSlideshowPresenterControlAction =
	| "first"
	| "previous"
	| "next"
	| "last"
	| "exit"
	| "pause"
	| "resume"
	| "recenter"
	| "restart"
	| "toggle-route-strategy"
	| "toggle-auto-play"
	| "toggle-fullscreen"
	| "toggle-blackout"
	| "toggle-spotlight"
	| "toggle-laser-pointer"
	| "toggle-speaker-panel"
	| "toggle-outline"
	| "toggle-help";

/** Resolves a persisted appearance preference against the host scheme. */
export function resolveMindMapColorScheme(
	appearanceMode: ObMindAppearanceMode,
	hostColorScheme: MindMapColorScheme,
): MindMapColorScheme {
	return appearanceMode === "system" ? hostColorScheme : appearanceMode;
}

export type MindMapFrontendDocumentState =
	| Omit<IdleMindMapViewState, "direction">
	| Omit<UnsupportedMindMapViewState, "direction">
	| Omit<LoadingMindMapViewState, "direction">
	| Omit<ReadyMindMapViewState, "direction">
	| Omit<ErrorMindMapViewState, "direction">;

export interface MindMapLayoutCapability {
	readonly engineId: string;
	readonly label: string;
	readonly orientations: readonly MindMapLayoutOrientation[];
	/**
	 * Orientations the host can persist when a frontend requests `default`
	 * scope.
	 */
	readonly defaultOrientations: readonly MindMapLayoutOrientation[];
	readonly supportsSpacing: boolean;
	readonly spacing?: Readonly<
		Record<
			keyof MindMapLayoutSpec["spacing"],
			{
				readonly label: string;
				readonly minimum: number;
				readonly maximum: number;
				readonly step: number;
			}
		>
	>;
	readonly options: readonly MindMapLayoutOptionCapability[];
}

interface BaseMindMapLayoutOptionCapability {
	readonly key: string;
	readonly label: string;
	readonly description?: string;
}

export type MindMapLayoutOptionCapability =
	| (BaseMindMapLayoutOptionCapability & {
			readonly type: "number";
			readonly defaultValue: number;
			readonly minimum?: number;
			readonly maximum?: number;
			readonly step?: number;
	  })
	| (BaseMindMapLayoutOptionCapability & {
			readonly type: "boolean";
			readonly defaultValue: boolean;
	  })
	| (BaseMindMapLayoutOptionCapability & {
			readonly type: "select";
			readonly defaultValue: string;
			readonly choices: readonly {
				readonly value: string;
				readonly label: string;
			}[];
	  });

export interface MindMapStyleCapability {
	readonly id: string;
	readonly label: string;
	readonly style: MindMapStyleSpec;
	readonly requiredEffectIds: readonly string[];
	/** Built-ins are immutable templates; user entries can be edited/deleted. */
	readonly origin: "built-in" | "user";
	readonly editable: boolean;
}

export interface MindMapPaletteCapability {
	readonly id: string;
	readonly label: string;
	readonly palette: MindMapPaletteSpec;
	/** Built-ins are immutable templates; user entries can be edited/deleted. */
	readonly origin: "built-in" | "user";
	readonly editable: boolean;
}

export type MindMapGlobalFontCapability = MindMapFontFamilySpec;

export type MindMapConnectorWidthCapability = MindMapConnectorWidthSpec;

export type MindMapConnectorProfileCapability = MindMapConnectorProfileSpec;

export type MindMapAssetCapability = MindMapAssetSpec;

export interface MindMapEditingCapabilities {
	readonly nodeKinds: readonly MindMapNodeKind[];
	readonly rootBehavior: "read-only" | "rename-file";
	readonly createChildFor: readonly MindMapNodeKind[];
	readonly createSiblingFor: readonly MindMapNodeKind[];
	readonly multiline: boolean;
	readonly textFormat: "plain-text" | "markdown";
}

export interface MindMapMovingCapabilities {
	/** Node kinds that can initiate an explicit branch move. */
	readonly movableNodeKinds: readonly Exclude<MindMapNodeKind, "root">[];
	/** Semantic destinations understood by the active host and frontend. */
	readonly placements: readonly NodeMovePlacement[];
	/** Whether before/after anchors can also change the source parent. */
	readonly siblingOrdering:
		| "same-parent-same-kind"
		| "cross-parent-same-kind";
	/** Whether a child drop appends or can target an exact child index. */
	readonly childPlacement: "append" | "indexed";
	/** Structural dragging always carries the complete parsed/source subtree. */
	readonly movesSubtree: boolean;
	/** The root is fixed but may accept a supported `child` drop. */
	readonly rootAcceptsChildren: boolean;
	/** Free-positioned topics are separate from structural Markdown moves. */
	readonly freePositioning: boolean;
	readonly dropPreview: {
		readonly states: readonly ["none", "invalid", "valid"];
		readonly destinationTopic: true;
		readonly connector: true;
		readonly siblingInsertionMarker: true;
		readonly geometryResolver: "injectable";
	};
}

export interface MindMapContentLayoutCapabilities {
	readonly strategyId: string;
	readonly strategyRevision: string | number;
	readonly roleAware: true;
	readonly adaptiveInlineSize: true;
	readonly wrapsUnbrokenText: true;
	readonly displayBlockOverflow: "grow";
	readonly editorBlockOverflow: "grow-then-scroll";
}

export interface MindMapDisclosureCapabilities {
	readonly trigger: "hover-focus";
	readonly placement: "outgoing-connection";
	readonly expandedIndicator: "dot";
	readonly collapsedBadge: "total-hidden-descendants";
	readonly orientations: readonly MindMapLayoutOrientation[];
}

export interface MindMapTopicEditingCapabilities {
	readonly commands: readonly MindMapTopicCommand[];
	readonly supportsMultiSelection: boolean;
	readonly supportsRangeSelection: boolean;
	readonly supportsMarqueeSelection: boolean;
	readonly keyboardNavigation: "orientation-aware";
	readonly clipboard: {
		readonly payloadVersion: number;
		readonly internalBranches: true;
		readonly writesPlainMarkdownToSystem: true;
		readonly readsExternalContent: boolean;
	};
	readonly history: {
		readonly scope: "plugin-session-per-document";
		readonly limit: number;
		readonly documentLimit: number;
		readonly staleSourcePolicy: "reject";
	};
	readonly stableIdentity: "metadata-free-conservative-locator";
}

export interface MindMapTopicCommandAvailabilitySource {
	readonly path: string;
	readonly sourceRevision: string;
}

/**
 * A discovery catalog for layout/style/palette panels. It prevents rich
 * frontends from hard-coding capabilities that the active host has not
 * registered.
 */
export interface MindMapFrontendCapabilities {
	readonly layouts: readonly MindMapLayoutCapability[];
	readonly defaultStyleId: string;
	readonly defaultPaletteId: string;
	readonly styles: readonly MindMapStyleCapability[];
	readonly palettes: readonly MindMapPaletteCapability[];
	readonly defaultGlobalFontId: string;
	readonly globalFonts: readonly MindMapGlobalFontCapability[];
	readonly defaultConnectorWidthId: string;
	readonly connectorWidths: readonly MindMapConnectorWidthCapability[];
	readonly defaultConnectorProfileId: string;
	readonly connectorProfiles: readonly MindMapConnectorProfileCapability[];
	readonly renderEffects: readonly MindMapRenderEffectCapability[];
	readonly nodeShapes: readonly MindMapNodeShape[];
	readonly edgeRoutings: readonly MindMapEdgeRouting[];
	readonly assets: readonly MindMapAssetCapability[];
	readonly renderedDecorations: readonly MindMapDecoration["kind"][];
	readonly supportsRichTextRuns: boolean;
	readonly supportsPerElementPresentation: boolean;
	readonly supportsViewportState: boolean;
	/** Read-only artifact formats and capture scopes exposed by this frontend. */
	readonly export: MindMapExportCapabilities;
	readonly contentLayout: MindMapContentLayoutCapabilities;
	readonly disclosure: MindMapDisclosureCapabilities;
	readonly editing: MindMapEditingCapabilities;
	readonly moving: MindMapMovingCapabilities;
	readonly topicEditing: MindMapTopicEditingCapabilities;
	readonly presentationLibrary: {
		readonly duplicateRegisteredStyles: true;
		readonly editUserStyles: true;
		readonly deleteUserStyles: true;
		readonly duplicateRegisteredPalettes: true;
		readonly editUserPalettes: true;
		readonly deleteUserPalettes: true;
	};
}

/**
 * Semantic authoring commands emitted by any replaceable frontend. Definitions
 * remain renderer-neutral, and the host/library boundary owns IDs, revisions,
 * validation, persistence, registry rebuilding, and fallback behavior.
 */
export type MindMapPresentationLibraryCommand =
	| {
			/** Creates a new entry from the source resolved by the serialized host. */
			readonly type: "duplicate-style";
			readonly sourceStyleId: string;
			readonly label: string;
	  }
	| {
			readonly type: "update-style";
			readonly styleId: string;
			/** Revision captured when the editable Style draft was created. */
			readonly expectedRevision: MindMapPresentationLibraryEntryRevision;
			readonly definition: MindMapPresentationLibraryStyleDefinition;
	  }
	| {
			readonly type: "delete-style";
			readonly styleId: string;
			/** Revision displayed when the destructive action was requested. */
			readonly expectedRevision: MindMapPresentationLibraryEntryRevision;
	  }
	| {
			/** Creates a new entry from the source resolved by the serialized host. */
			readonly type: "duplicate-palette";
			readonly sourcePaletteId: string;
			readonly label: string;
	  }
	| {
			readonly type: "update-palette";
			readonly paletteId: string;
			/** Revision captured when the editable Palette draft was created. */
			readonly expectedRevision: MindMapPresentationLibraryEntryRevision;
			readonly definition: MindMapPresentationLibraryPaletteDefinition;
	  }
	| {
			readonly type: "delete-palette";
			readonly paletteId: string;
			/** Revision displayed when the destructive action was requested. */
			readonly expectedRevision: MindMapPresentationLibraryEntryRevision;
	  };

/**
 * The host either applies one command or rejects an old draft without a
 * write. A conflict is normal optimistic-concurrency control, not a failed
 * persistence operation.
 */
export type MindMapPresentationLibraryCommandResult =
	| {
			readonly outcome: "applied";
			readonly selectedStyleId?: string;
			readonly selectedPaletteId?: string;
	  }
	| {
			readonly outcome: "stale";
			readonly conflict: MindMapPresentationLibraryRevisionConflict;
	  };

/**
 * One immutable frame supplied by the Obsidian ItemView to a frontend.
 *
 * Source-derived data (`document`), visual choices (`presentation`), and
 * per-tab interaction state (`interaction`) stay separate so appearance and UI
 * implementations never need to mutate the parsed Markdown tree.
 */
export interface MindMapFrontendFrame {
	readonly document: MindMapFrontendDocumentState;
	/** Global ObMind product language, independent of note contents. */
	readonly language: ObMindLanguage;
	/** Global ObMind chrome/canvas mode, independent of document style/palette. */
	readonly appearanceMode: ObMindAppearanceMode;
	/** Host-resolved scheme consumed by any replaceable renderer. */
	readonly colorScheme: MindMapColorScheme;
	readonly presentation: MindMapPresentation;
	readonly interaction: MindMapInteractionState;
	/** Renderer interaction policy for the current transient mode. */
	readonly interactionMode?: "edit" | "slideshow";
	/**
	 * Optional during adapter upgrades. A current host supplies this only for a
	 * large source tree; a frontend must treat an omitted value as unguarded.
	 * The acknowledgement is per-tab session state, never persisted visual data.
	 */
	readonly largeMapGuard?: MindMapLargeMapGuardState | null;
	readonly capabilities: MindMapFrontendCapabilities;
	readonly topicCommandAvailability: MindMapTopicCommandAvailability;
	/**
	 * Document-local visual history. This is intentionally separate from topic
	 * command history, which changes Markdown source.
	 */
	readonly presentationHistoryAvailability: MindMapPresentationHistoryAvailability;
	/** Temporary, read-only route playback for the current MindBraid tab. */
	readonly slideshow?: MindMapSlideshowState;
	/** Transient spatial spotlight/progressive emphasis for active playback. */
	readonly slideshowFocus?: MindMapSlideshowVisualFocus;
	/** Transient camera framing target for the active playback step. */
	readonly slideshowCameraTarget?: MindMapSlideshowViewportTarget | null;
	/**
	 * Optional richer presenter projection for the active route. Older hosts
	 * can continue to provide Quick Presentation through `slideshow` alone;
	 * the built-in frontend keeps that compact control surface intact.
	 */
	readonly presenter?: MindMapSlideshowPresenterFrame;
	/** Optional for older/Quick hosts; split-pane Markdown sync status. */
	readonly splitSyncEnabled?: boolean;
	/** Optional topic synced with active Markdown editor cursor line. */
	readonly editorSyncedNodeId?: string | null;
	/** Host-configured setting for parent descendant task progress rollup chips. */
	readonly showTaskProgressRollup?: boolean;
	/**
	 * Saved, authored presentation decks for this document. This remains
	 * optional until the host persistence adapter has supplied a deck frame.
	 */
	readonly authoredDecks?: MindMapAuthoredDeckFrame;
	/** Explicit export state for the selected saved deck, when host-supported. */
	readonly authoredDeckExport?: MindMapAuthoredDeckExportFrame;
}

/**
 * User intents emitted by a frontend. The frontend has no Vault or settings
 * access; the host decides how navigation, persistence, and state changes are
 * performed.
 */
export type MindMapFrontendEvent =
	| {
			/** Selects the deck reflected by a subsequent immutable host frame. */
			readonly type: "select-authored-deck";
			readonly deckId: string | null;
	  }
	| {
			/** Creates a document-bound saved deck; the host allocates its ID. */
			readonly type: "create-authored-deck";
			readonly expectedStoreRevision: number;
			readonly title: string;
	  }
	| {
			readonly type: "rename-authored-deck";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly title: string;
	  }
	| {
			readonly type: "delete-authored-deck";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
	  }
	| {
			/** Selects a slide without changing its saved definition. */
			readonly type: "select-authored-deck-slide";
			readonly deckId: string;
			readonly slideId: string | null;
	  }
	| {
			/**
			 * Adds a locator-backed slide at the host boundary. The frontend carries
			 * only node IDs from the immutable current document.
			 */
			readonly type: "add-authored-deck-slide";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly kind: MindMapAuthoredDeckSlideKind;
			readonly targetNodeIds: readonly string[];
	  }
	| {
			/** Appends a generated topic- or branch-oriented route to one deck. */
			readonly type: "generate-authored-deck-slides";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly kind: "topic" | "branch";
	  }
	| {
			readonly type: "duplicate-authored-deck-slide";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly slideId: string;
			readonly expectedDeckRevision: number;
			readonly expectedSlideRevision: number;
	  }
	| {
			readonly type: "delete-authored-deck-slide";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly slideId: string;
			readonly expectedDeckRevision: number;
			readonly expectedSlideRevision: number;
	  }
	| {
			/** Moves one slide to the zero-based destination index within its deck. */
			readonly type: "reorder-authored-deck-slide";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly slideId: string;
			readonly expectedDeckRevision: number;
			readonly destinationIndex: number;
	  }
	| {
			readonly type: "update-authored-deck-slide";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly slideId: string;
			readonly expectedDeckRevision: number;
			readonly expectedSlideRevision: number;
			readonly patch: MindMapAuthoredDeckSlidePatch;
	  }
	| {
			readonly type: "update-authored-deck-settings";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly expectedDeckRevision: number;
			readonly patch: {
				readonly aspectRatio?: MindMapAuthoredDeckAspectRatio;
				readonly chromeTheme?: MindMapAuthoredDeckChromeTheme;
				readonly transition?: MindMapAuthoredDeckTransition;
			};
	  }
	| {
			readonly type: "authored-deck-history";
			readonly expectedStoreRevision: number;
			readonly deckId: string;
			readonly direction: "undo" | "redo";
	  }
	| {
			/** Starts playback from one authored slide rather than Quick Presentation. */
			readonly type: "play-authored-deck-slide";
			readonly deckId: string;
			readonly slideId: string;
	  }
	| {
			/** Requests an immutable saved-deck export at the host boundary. */
			readonly type: "request-authored-deck-export";
			readonly deckId: string;
			readonly format: MindMapAuthoredDeckExportFormat;
			readonly fileName: string;
			readonly framesPerSecond: number;
	  }
	| {
			/** Cancels the active saved-deck export without changing source state. */
			readonly type: "cancel-authored-deck-export";
			readonly deckId: string;
	  }
	| {
			/** Starts a temporary read-only route for the current document. */
			readonly type: "start-slideshow";
		}
	| {
		/** Moves, recenters, restarts, or exits the current temporary route. */
		readonly type: "slideshow-control";
			readonly action:
				| "previous"
				| "next"
				| "first"
				| "last"
				| "exit"
				| "recenter"
				| "restart"
				| "toggle-route-strategy";
	  }
	| {
		/**
		 * A presenter-only action. The frontend neither changes timers nor calls
		 * browser fullscreen APIs directly; the host returns the resulting state
		 * in the next immutable presenter frame.
		 */
		readonly type: "slideshow-presenter-control";
		readonly action: MindMapSlideshowPresenterControlAction;
	  }
	| {
		/** Selects one route page from the presenter outline. */
		readonly type: "slideshow-presenter-go-to-page";
		readonly pageIndex: number;
	  }
	| {
		/**
		 * Reports an explicit pointer position for a visible presenter tool. The
		 * point is normalized to the rendered canvas; the host converts it to its
		 * scene coordinate system before updating the speaker session.
		 */
		readonly type: "slideshow-presenter-pointer";
		readonly tool: "spotlight" | "laser-pointer";
		readonly position: MindMapSlideshowPresenterCanvasPoint | null;
	  }
	| {
		/** Adjusts the transient presenter spotlight radius in CSS pixels. */
		readonly type: "slideshow-presenter-spotlight-radius";
		readonly radius: number;
	  }
	| {
			readonly type: "navigate-to-source";
			readonly source: SourceLocation;
	  }
	| {
			/** Changes the global ObMind appearance without mutating Markdown. */
			readonly type: "change-appearance";
			readonly appearanceMode: ObMindAppearanceMode;
	  }
	| {
			/** Changes product chrome language without mutating Markdown. */
			readonly type: "change-language";
			readonly language: ObMindLanguage;
	  }
	| {
			readonly type: "toggle-node";
			readonly nodeId: string;
	  }
	| {
			readonly type: "toggle-task";
			readonly nodeId: string;
			readonly sourceSnapshot: MindMapNodeEditSnapshot;
	  }
	| {
			readonly type: "reveal-node";
			readonly nodeId: string;
	  }
	| {
			/** Opens one source-derived local Markdown or wikilink through the host. */
			readonly type: "open-node-link";
			readonly sourcePath: string;
			readonly link: MindMapInlineLink;
	  }
	| {
			readonly type: "expand-all";
	  }
	| {
			readonly type: "collapse-all";
	  }
	| {
			readonly type: "fold-to-level";
			readonly level: number;
	  }
	| {
			readonly type: "set-subtree-collapsed";
			readonly nodeId: string;
			readonly collapsed: boolean;
	  }
	| {
			readonly type: "toggle-split-sync";
			readonly enabled: boolean;
	  }
	| {
			/**
			 * Requests one explicit source edit. `expectedText` is the text
			 * from the immutable frame that opened the inline editor; the
			 * source snapshot contains the exact structural anchor that the
			 * host must validate before writing.
			 */
			readonly type: "edit-node-text";
			readonly nodeId: string;
			readonly expectedText: string;
			readonly sourceSnapshot: MindMapNodeEditSnapshot;
			readonly text: string;
			readonly continuation?: {
				readonly type: "create-node";
				readonly relation: "child" | "sibling";
			};
	  }
	| {
			readonly type: "create-node";
			readonly nodeId: string;
			readonly relation: "child" | "sibling";
			readonly sourceSnapshot: MindMapNodeEditSnapshot;
	  }
	| {
			/**
			 * Requests one structural Markdown move after a completed drop.
			 * Both immutable anchors come from the same rendered source
			 * revision; the host remains responsible for authoritative
			 * validation before writing.
			 */
			readonly type: "move-node";
			readonly sourceNodeId: string;
			readonly targetNodeId: string;
			readonly placement: NodeMovePlacement;
			readonly sourceSnapshot: MindMapNodeEditSnapshot;
			readonly targetSnapshot: MindMapNodeEditSnapshot;
	  }
	| ({
			readonly type: "execute-topic-command";
	  } & MindMapTopicCommandRequest)
	| {
			readonly type: "edit-node-body-note";
			readonly nodeId: string;
			readonly sourceSnapshot: MindMapNodeEditSnapshot;
			readonly noteText: string;
	  }
	| {
			readonly type: "convert-nodes";
			readonly nodeIds: readonly string[];
			readonly targetKind: NodeConvertTargetKind;
			readonly sourceRevision: string;
	  }
	| {
			readonly type: "hover-node-link";
			readonly sourcePath: string;
			readonly link: MindMapInlineLink;
			readonly targetElement: unknown;
	  }
	| {
			readonly type: "drop-external-onto-node";
			readonly nodeId: string;
			readonly sourceSnapshot: MindMapNodeEditSnapshot;
			readonly droppedText: string;
			readonly obsidianUri?: string;
	  }
	| {
			readonly type: "extract-branch";
			readonly nodeId: string;
			readonly sourceRevision: string;
	  }
	| {
			readonly type: "change-layout";
			readonly layout: MindMapLayoutSpec;
			readonly scope: MindMapPresentationScope;
	  }
	| {
			readonly type: "change-style";
			readonly styleId: string;
			readonly scope: MindMapPresentationScope;
	  }
	| {
			readonly type: "change-palette";
			readonly paletteId: string;
			readonly scope: MindMapPresentationScope;
	  }
	| {
			readonly type: "change-global-font";
			readonly fontFamilyId: string;
			/** Map-wide formatting is persisted for the current document. */
			readonly scope: "document";
	  }
	| {
			readonly type: "change-connector-width";
			readonly connectorWidthId: string;
			/** Map-wide formatting is persisted for the current document. */
			readonly scope: "document";
	  }
	| {
			readonly type: "change-connector-profile";
			readonly connectorProfileId: string;
			/** Map-wide connector geometry is persisted for the document. */
			readonly scope: "document";
	  }
	| {
			/**
			 * Replaces a view- or document-scoped snapshot, including sparse
			 * node/edge overrides and decorations. Plugin defaults use the
			 * dedicated layout/style/palette events because document formatting
			 * is intentionally not a default-setting axis.
			 */
			readonly type: "replace-presentation";
			readonly presentation: MindMapPresentation;
			readonly scope: Exclude<MindMapPresentationScope, "default">;
	  }
	| {
			/** Applies one capability-validated sparse visual change. */
			readonly type: "apply-presentation-patch";
			readonly patch: MindMapPresentationPatch;
			readonly scope: Exclude<MindMapPresentationScope, "default">;
			/** Locale-independent history metadata, translated by the active UI. */
			readonly action: MindMapPresentationHistoryAction;
	  }
	| {
			/** Begins or updates an ephemeral continuous-control preview. */
			readonly type: "preview-presentation-patch";
			readonly gestureId: string;
			readonly patch: MindMapPresentationPatch;
			/** Locale-independent history metadata committed with this gesture. */
			readonly action: MindMapPresentationHistoryAction;
	  }
	| {
			readonly type: "commit-presentation-preview";
			readonly gestureId: string;
	  }
	| {
			readonly type: "cancel-presentation-preview";
			readonly gestureId: string;
	  }
	| {
			readonly type: "manage-presentation-library";
			readonly command: MindMapPresentationLibraryCommand;
	  }
	| {
			/**
			 * Presentation history is independent from Markdown source history.
			 * A frontend must request it explicitly rather than reuse topic undo.
			 */
			readonly type: "presentation-history";
			readonly direction: "undo" | "redo";
	  }
	| {
			readonly type: "fit-view";
	  }
	| {
			readonly type: "copy-image";
	  }
	| {
			readonly type: "open-export";
	  }
	| {
			readonly type: "toggle-shortcuts-help";
	  }
	| {
			readonly type: "toggle-boundary-group";
	  }
	| {
			readonly type: "toggle-branch-summary";
	  }
	| {
			readonly type: "change-focus-root";
			readonly nodeId: string | null;
	  }
	| {
		readonly type: "change-visible-depth";
		readonly depth: number | null;
	  }
	| {
		/** Explicitly opts the current tab into rendering every large-map node. */
		readonly type: "show-full-large-map";
	  }
	| {
			readonly type: "change-minimap-visibility";
			readonly visible: boolean;
	  }
	| {
			readonly type: "select-decoration";
			readonly decorationId: string | null;
	  }
	| {
			readonly type: "selection-change";
			readonly selectedNodeIds: ReadonlySet<string>;
			readonly primaryNodeId: string | null;
			readonly anchorNodeId: string | null;
	  }
	| {
			readonly type: "viewport-change";
			readonly viewport: MindMapViewportState;
	  }
	| {
			readonly type: "focus-change";
			readonly nodeId: string | null;
	  }
	| {
			readonly type: "hover-change";
			readonly nodeId: string | null;
	  };

/**
 * Imperative commands are deliberately small and renderer-agnostic. They are
 * useful for toolbar actions, search results, outline navigation, and future
 * accessibility controls without exposing DOM elements.
 */
export type MindMapFrontendCommand =
	| {
			readonly type: "fit-view";
	  }
	| {
			readonly type: "copy-image";
	  }
	| {
			readonly type: "open-export";
	  }
	| {
			readonly type: "toggle-shortcuts-help";
	  }
	| {
			readonly type: "toggle-boundary-group";
	  }
	| {
			readonly type: "toggle-branch-summary";
	  }
	| {
			readonly type: "ensure-node-in-viewport";
			readonly nodeId: string;
	  }
	| {
			/** Grants one host view ownership of transient renderer interactions. */
			readonly type: "set-view-active";
			readonly active: boolean;
	  }
	| {
			readonly type: "focus-node";
			readonly nodeId: string;
	  }
	| {
			readonly type: "reveal-node";
			readonly nodeId: string;
	  }
	| {
			readonly type: "begin-node-edit";
			readonly nodeId: string;
			readonly centerViewport?: boolean;
	  }
	| {
			/**
			 * Routes an Obsidian-scoped key gesture into the active frontend.
			 * The frontend decides whether its canvas/editor currently owns
			 * the gesture, preserving the UI replacement boundary.
			 */
			readonly type: "keyboard-gesture";
			readonly gesture: MindMapKeyGesture;
	  }
	| {
			readonly type: "restore-viewport";
			readonly viewport: MindMapViewportState;
	  }
	| {
			readonly type: "recenter-slideshow-camera";
	  }
	| {
			readonly type: "update-presenter-timers";
			readonly speaker: MindMapSlideshowSpeakerState;
	  }
	| {
			/**
			 * A host rejected an old custom-style/palette draft and has refreshed the
			 * current capability frame. A frontend must not reapply it automatically;
			 * it may preserve a dirty local draft behind an explicit conflict action or
			 * reload the authoritative entry when no safe local target remains.
			 */
			readonly type: "presentation-library-conflict";
			readonly conflict: MindMapPresentationLibraryRevisionConflict;
	  };

export type MindMapFrontendEventSink = (
	event: MindMapFrontendEvent,
) => void | Promise<void>;

/**
 * Replace this interface to rebuild the complete functional UI, including the
 * toolbar, status messages, and canvas. The ItemView remains only a lifecycle
 * and state adapter.
 */
export interface MindMapFrontend {
	mount(container: HTMLElement): void;
	update(frame: MindMapFrontendFrame): void;
	/**
	 * Captures a caller-supplied, immutable projection without replacing the
	 * live interaction or viewport. This optional port keeps authored-deck
	 * export independent from the concrete DOM/SVG renderer.
	 */
	captureDetachedExportScene?(
		input: MindMapRenderInput,
		request: MindMapExportCaptureRequest,
		signal?: AbortSignal,
		onProgress?: MindMapExportCaptureProgressCallback,
	): Promise<MindMapExportScene>;
	execute(command: MindMapFrontendCommand): boolean;
	/** Returns false when entering slideshow would discard a live edit/drag. */
	canStartSlideshow?(): boolean;
	destroy(): void;
}

export interface MindMapViewActivityTarget {
	setViewActive(active: boolean): void;
}

/** Assigns transient interaction ownership to at most one host view. */
export function synchronizeMindMapViewActivity<
	T extends MindMapViewActivityTarget,
>(views: Iterable<T>, activeView: T | null): void {
	for (const view of views) {
		view.setViewActive(view === activeView);
	}
}

export interface MindMapFrontendFactory {
	create(eventSink: MindMapFrontendEventSink): MindMapFrontend;
}
