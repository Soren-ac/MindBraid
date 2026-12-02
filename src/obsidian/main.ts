import {
  addIcon,
  Component,
  FileView,
  finishRenderMath,
  loadMathJax,
  MarkdownRenderer,
  MarkdownView,
  Notice,
  normalizePath,
  Plugin,
  removeIcon,
  renderMath,
  setIcon,
  TFile,
  type Command,
  type Editor,
  type MarkdownFileInfo,
  type WorkspaceLeaf,
} from "obsidian";

import { BasicMindMapFrontend } from "../ui/basic-frontend";
import { OBMIND_ICON_ID, OBMIND_ICON_SVG } from "../ui/branding";
import { ObMindCodeBlockChild } from "./codeblock";
import {
  allocateUniqueMarkdownNotePath,
  ensureVaultFolderExists,
} from "./note-commands";
import {
  createTemplateInitialDocumentAnnotation,
  sanitizeTemplateNoteTitle,
  type ResolvedMindMapScenarioTemplate,
} from "../application/templates";
import { createExampleMarkdown, MindBraidDemoModal } from "./demo-modal";
import { ObMindTemplateModal } from "./template-modal";
import {
  applyCollapsedNodeIdDelta,
  areAnnotationStoresEqual,
  captureDocumentAnnotations,
  cloneDocumentPresentationHistorySnapshot,
  createDocumentPresentationHistoryEntrySnapshots,
  createDocumentPresentationOverrideDelta,
  getDocumentAnnotationRecord,
  hydrateDocumentAnnotations,
  mergeDocumentAnnotationRecordFields,
  mergeDocumentAnnotationRecordPresentationOverrideDelta,
  migrateAnnotationStorePath,
  removeDocumentAnnotationRecord,
  replaceDocumentAnnotationAppearanceReferences,
  restoreDocumentPresentationHistorySnapshot,
  selectDocumentPresentationAnnotationFields,
  upsertDocumentAnnotationRecord,
  type DocumentAnnotationRecord,
  type DocumentPresentationHistorySnapshot,
} from "../application/persistence/annotations";
import {
  DEFAULT_SETTINGS,
  isAppearanceMode,
  layoutDirectionForOrientation,
  normalizeLayoutSpacing,
  requireDefaultLayoutOrientation,
  type ObMindSettings,
  type ObMindAppearanceMode,
} from "../application/config";
import {
  createObMindTranslator,
  isObMindLanguage,
  ObMindLocalizedError,
  type ObMindLanguage,
  type ObMindTranslationKey,
  type ObMindTranslationValues,
} from "../i18n/i18n";
import { localizeMindMapFrontendCapabilities } from "../i18n/capability-i18n";
import {
  BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION,
  createBuiltInMindMapFrontendComposition,
  type BuiltInMindMapFrontendComposition,
} from "../application/composition/built-in-composition";
import {
  MindMapController,
  type MindMapSource,
  type MindMapTimerPort,
  type MindMapViewState,
  type MindMapViewStateListener,
} from "../application/controller";
import {
  type MindMapAuthoredDeck,
  type MindMapAuthoredDeckFrame,
  type MindMapAuthoredDeckSlide,
  type MindMapFrontendCapabilities,
  type MindMapFrontend,
  type MindMapFrontendEventSink,
  type MindMapPresentationLibraryCommand,
  type MindMapPresentationLibraryCommandResult,
  type MindMapTopicCommandAvailability,
  type MindMapTopicCommandAvailabilitySource,
  synchronizeMindMapViewActivity,
} from "../ui/frontend";
import {
  ExclusiveTaskQueue,
  ExclusiveTaskQueueClosedError,
} from "../application/queues/exclusive-task-queue";
import { BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY } from "../layout/layouts";
import type {
  LayoutOrientation,
  MindMapDocument,
  MindMapInlineLink,
  MindMapNode,
  MindMapNodeEditSnapshot,
  SourceLocation,
} from "../core/model";
import { isLocalMindMapLinkTarget } from "../core/link-target";
import {
  planNodeInsertionInContent,
  type NodeCreateKind,
  type NodeInsertionPlan,
} from "../topic/mutation/node-insert";
import {
  planNodeMoveInContent,
  type MindMapNodeMoveResult,
  type NodeMovePlacement,
  type NodeMovePlan,
} from "../topic/mutation/node-move";
import {
  createNodeClipboardPayload,
  planNodePasteInContent,
  type MindMapClipboardPayload,
} from "../topic/mutation/node-clipboard";
import {
  MAX_EXTERNAL_PASTE_CHARS,
  parseExternalTextToClipboardPayload,
} from "../topic/mutation/node-external-paste";
import { stripMindMapLinkSubpath } from "../core/link-target";
import { planNodeDeletionInContent } from "../topic/mutation/node-delete";
import {
  normalizeRootNodeName,
  planNodeTextEditInContent,
} from "../topic/mutation/node-edit";
import {
  createMindMapNodeLocator,
  resolveMindMapNodeLocator,
  type MindMapNodeLocator,
} from "../topic/node-identity";
import {
  indexMindMapNodes,
  findMindMapNodeAtLine,
  type IndexedMindMapNode,
} from "../topic/mutation/node-mutation";
import { planNodeParentInsertionInContent } from "../topic/mutation/node-parent";
import { planNodeBodyNoteUpdateInContent } from "../topic/mutation/node-body-note";
import {
  planNodeKindConvertInContent,
  type NodeConvertTargetKind,
} from "../topic/mutation/node-convert";
import {
  planBranchExtractionInContent,
  type BranchExtractionPlan,
  resolveExternalDropTopicText,
  sanitizeExtractedNoteTitle,
} from "../topic/mutation/node-extract";
import { planNodeTaskToggleInContent } from "../topic/mutation/node-task";
import { parseMarkdown } from "../core/parser";
import { MindMapUnifiedHistoryTimeline } from "../application/history/history-timeline";
import {
  createDefaultMindMapPresentation,
  type MindMapLayoutSpec,
  type MindMapLayoutSpacing,
  type MindMapPresentation,
} from "../presentation/presentation";
import {
  createMindMapPresentationHistoryAvailability,
  isMindMapPresentationHistorySourceCurrent,
  MindMapPresentationHistoryStore,
  type MindMapPresentationHistoryAvailability,
} from "../presentation/presentation-history";
import {
  applyAvailableMindMapPresentationThemeSelection,
  MindMapPresentationCompositionGeneration,
  reconcileDocumentPresentationPersistence,
  reconcileMindMapPresentationTheme,
} from "../application/persistence/presentation-persistence";
import {
  BUILT_IN_MIND_MAP_PRESENTATION_LIBRARY_VALIDATORS,
  createObMindPluginData,
  normalizeObMindPluginData,
  refreshObMindPluginDocumentAnnotations,
  SerializedObMindPluginDataStore,
  type ObMindPluginData,
} from "../application/persistence/plugin-data";
import {
  createMindMapDeckTargetsFromNodeIds,
  createMindMapSlideshowDeckPersistenceRequest,
  hydrateMindMapDeckDocument,
  migrateMindMapDeckStorePath,
  planMindMapSlideshowDeckReconciliationPersistence,
  removeMindMapDecksForDocument,
  tryPlanMindMapSlideshowDeckPersistence,
} from "../application/persistence/slideshow-persistence";
import {
  createMindMapDeckSlideDefinition,
  getMindMapDeck,
  getMindMapDeckSlide,
  type MindMapDeck,
  type MindMapDeckSlide,
  type MindMapDeckSlideDefinition,
  type MindMapDeckStore,
} from "../slideshow/deck";
import { MindMapDeckHistory } from "../slideshow/deck-history";
import {
  type MindMapDeckPatch,
  type MindMapDeckPatchResult,
} from "../slideshow/deck-patch";
import {
  reconcileMindMapDeck,
  type MindMapDeckReconciliation,
  type MindMapDeckReconciledSlide,
  type MindMapDeckStoreReconciliation,
} from "../slideshow/deck-reconcile";
import type {
  MindMapSlideshowPlan,
  MindMapSlideshowStep,
} from "../slideshow/slideshow";
import { createMindMapDeckTemplatePlan } from "../slideshow/deck-templates";
import {
  deleteMindMapPresentationLibraryPalette,
  deleteMindMapPresentationLibraryStyle,
  duplicateMindMapPresentationLibraryPalette,
  duplicateMindMapPresentationLibraryStyle,
  MindMapPresentationLibraryRevisionConflictError,
  replaceMindMapPresentationLibraryPalette,
  replaceMindMapPresentationLibraryStyle,
} from "../presentation/presentation-library";
import { createDomSvgMindMapRendererFactory } from "../ui/renderer";
import {
  SerialMutationQueue,
  SerialMutationQueueClosedError,
  type SerialStateMutation,
} from "../application/queues/serial-mutation-queue";
import {
  createMindMapMutationHistoryState,
  MindMapMutationHistoryStore,
  type MindMapMutationHistoryDirection,
} from "../application/history/mutation-history";
import { ObMindSettingTab } from "./settings";
import { readAuthoritativeMarkdownContent } from "../core/source-content";
import {
  createMindMapImportFilePicker,
  MindMapImportModal,
  type MindMapImportFilePicker,
} from "./import-modal";
import { BUILT_IN_MIND_MAP_IMPORT_REGISTRY } from "../import/built-in";
import { createImportedMarkdownNote } from "../import/commit";
import {
  createUniqueImportedNotePath,
  type MindMapMarkdownImportPlan,
} from "../import/markdown";
import {
  DEFAULT_MIND_MAP_IMPORT_LIMITS,
  MindMapImportError,
} from "../import/types";
import {
  MindMapView,
  VIEW_TYPE_MIND_MAP,
  type MindMapDocumentStatePersistenceRequest,
  type MindMapAuthoredDeckCommand,
  type MindMapAuthoredDeckCommandResult,
  type MindMapAuthoredDeckPlayback,
  type MindMapPersistedDocumentState,
  type MindMapViewHost,
} from "./view";
import type {
  MindMapNodeCreationResult,
  MindMapNodeEditResult,
} from "../topic/mutation/node-edit-workflow";
import type {
  MindMapTopicCommandRequest,
  MindMapTopicCommandResult,
} from "../topic/interaction/topic-command";

const MARKDOWN_VIEW_TYPE = "markdown";
const EDITOR_TRANSITION_DELAY_MS = 50;
const MAX_AUTHORED_DECK_PLAYBACK_STEPS = 256;
const MAX_AUTHORED_DECK_REVEAL_VISIBLE_NODE_IDS = 10_000;
const MIND_MAP_CONTROLLER_TIMER_PORT: MindMapTimerPort = {
  schedule(callback, delayMs) {
    let pending = true;
    const timer = window.setTimeout(() => {
      if (!pending) {
        return;
      }

      pending = false;
      callback();
    }, delayMs);

    return () => {
      if (!pending) {
        return;
      }

      pending = false;
      window.clearTimeout(timer);
    };
  },
};

interface PendingEditorRead {
  readonly timer: number;
  readonly timerWindow: Window;
  readonly resolve: () => void;
}

interface ContiguousSourceMutationPlan {
  readonly updatedContent: string;
  readonly replacementStartOffset: number;
  readonly replacementEndOffset: number;
  readonly replacementText: string;
}

interface AppliedSourceMutation<TPlan extends ContiguousSourceMutationPlan> {
  readonly beforeContent: string;
  readonly document: MindMapDocument;
  readonly plan: TPlan;
  readonly updatedContent: string;
}

interface RecordContentMutationRequest {
  readonly path: string;
  readonly beforeContent: string;
  readonly afterContent: string;
  readonly beforeDocument: MindMapDocument;
  readonly beforeNodeId: string | null;
  readonly afterDocument: MindMapDocument;
  readonly afterNodeId: string | null;
  readonly label: string;
}

export default class ObMindPlugin
  extends Plugin
  implements MindMapViewHost
{
  public settings: ObMindSettings = DEFAULT_SETTINGS;

  private mindMapController: MindMapController | null = null;
  private readonly liveViews = new Set<MindMapView>();
  private readonly pendingEditorReads = new Set<PendingEditorRead>();
  private defaultPresentation: MindMapPresentation | null = null;
  private defaultPresentationMutations:
    | SerialMutationQueue<MindMapPresentation>
    | null = null;
  private visualRevision = 1;
  private unloading = false;
  private pluginDataStore: SerializedObMindPluginDataStore | null = null;
  private persistenceFailureNotified = false;
  private readonly sourceMutationQueue = new ExclusiveTaskQueue();
  private readonly presentationPersistenceQueue = new ExclusiveTaskQueue();
  private readonly presentationCompositionGeneration =
    new MindMapPresentationCompositionGeneration();
  private readonly mutationHistories = new MindMapMutationHistoryStore();
  private readonly presentationHistories =
    new MindMapPresentationHistoryStore<DocumentPresentationHistorySnapshot>(
      cloneDocumentPresentationHistorySnapshot,
    );
  private readonly historyTimeline = new MindMapUnifiedHistoryTimeline();
  /** Saved-deck history is per Markdown document and never touches source. */
  private readonly authoredDeckHistories = new Map<string, MindMapDeckHistory>();
  private nodeClipboard: MindMapClipboardPayload | null = null;
  private importFilePicker: MindMapImportFilePicker | null = null;
  private importModal: MindMapImportModal | null = null;
  private importCommitInFlight = false;
  private savedExampleFile: TFile | null = null;
  private demoModal: MindBraidDemoModal | null = null;
  private demoCommand: Command | null = null;
  private templateModal: ObMindTemplateModal | null = null;
  private templateCommitInFlight = false;
  private creatingNewMindMap = false;
  private ribbonButton: HTMLElement | null = null;
  private openMindMapCommand: Command | null = null;
  private importMindMapCommand: Command | null = null;
  private createNewMindMapCommand: Command | null = null;
  private createFromTemplateCommand: Command | null = null;
  private foldLevel1Command: Command | null = null;
  private foldLevel2Command: Command | null = null;
  private foldLevel3Command: Command | null = null;
  private expandAllTopicsCommand: Command | null = null;
  private copyImageCommand: Command | null = null;
  private exportCommand: Command | null = null;
  private toggleSplitSyncCommand: Command | null = null;
  private toggleQuickSlideshowCommand: Command | null = null;
  private shortcutsHelpCommand: Command | null = null;
  private extractBranchCommand: Command | null = null;
  private toggleBoundaryGroupCommand: Command | null = null;
  private toggleBranchSummaryCommand: Command | null = null;
  private mathJaxReady = false;
  private mathJaxLoading = false;
  private editorSyncDebounceTimer: number | null = null;
  private suppressEditorCursorSyncUntil = 0;
  private settingTab: ObMindSettingTab | null = null;
  private frontendComposition: BuiltInMindMapFrontendComposition =
    BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION;
  private readonly localizedFrontendCapabilities = new Map<
    ObMindLanguage,
    MindMapFrontendCapabilities
  >();

  private get controller(): MindMapController {
    if (this.mindMapController === null) {
      throw new Error("MindBraid controller is not loaded");
    }

    return this.mindMapController;
  }

  public async onload(): Promise<void> {
    this.unloading = false;
    const firstRun = await this.loadPluginData();
    if (this.unloading) {
      return;
    }
    this.mindMapController = new MindMapController(
      this.settings.layoutDirection,
      { timerPort: MIND_MAP_CONTROLLER_TIMER_PORT },
    );
    this.resetDefaultPresentationQueue();

    addIcon(OBMIND_ICON_ID, OBMIND_ICON_SVG);
    this.register(() => removeIcon(OBMIND_ICON_ID));

    this.registerView(
      VIEW_TYPE_MIND_MAP,
      (leaf) => new MindMapView(leaf, this),
    );

    this.ribbonButton = this.addRibbonIcon(
      OBMIND_ICON_ID,
      this.t("ribbon.open-current-note"),
      async () => {
        await this.openMindMap();
      },
    );
    this.ribbonButton.classList.add("obmind-ribbon-button");

    this.openMindMapCommand = this.addCommand({
      id: "open-mind-map-for-current-note",
      name: this.t("command.open-current-note"),
      callback: async () => {
        await this.openMindMap();
      },
    });

    this.importMindMapCommand = this.addCommand({
      id: "import-mind-map-file",
      name: this.t("command.import-file"),
      callback: async () => {
        await this.importMindMapFile();
      },
    });

    this.foldLevel1Command = this.addCommand({
      id: "fold-level-1",
      name: this.t("command.fold-level-1"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => void view.foldToLevel(1)),
    });
    this.foldLevel2Command = this.addCommand({
      id: "fold-level-2",
      name: this.t("command.fold-level-2"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => void view.foldToLevel(2)),
    });
    this.foldLevel3Command = this.addCommand({
      id: "fold-level-3",
      name: this.t("command.fold-level-3"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => void view.foldToLevel(3)),
    });
    this.expandAllTopicsCommand = this.addCommand({
      id: "expand-all-topics",
      name: this.t("command.expand-all"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => void view.foldToLevel(0)),
    });
    this.copyImageCommand = this.addCommand({
      id: "copy-mind-map-image",
      name: this.t("command.copy-image"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => view.copyImageToClipboard()),
    });
    this.exportCommand = this.addCommand({
      id: "export-mind-map",
      name: this.t("command.export-map"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => view.openExportDialog()),
    });
    this.toggleSplitSyncCommand = this.addCommand({
      id: "toggle-split-sync",
      name: this.t("command.toggle-split-sync"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => view.toggleSplitSync()),
    });
    this.toggleQuickSlideshowCommand = this.addCommand({
      id: "toggle-quick-presentation",
      name: this.t("command.toggle-slideshow"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => view.toggleQuickSlideshow()),
    });
    this.shortcutsHelpCommand = this.addCommand({
      id: "show-shortcuts-help",
      name: this.t("command.show-shortcuts"),
      checkCallback: (checking) => this.runViewCommand(checking, (view) => view.toggleShortcutsHelp()),
    });
    this.extractBranchCommand = this.addCommand({
      id: "extract-branch-to-note",
      name: this.t("command.extract-branch"),
      checkCallback: (checking) =>
        this.runViewCommand(checking, (view) => void view.extractSelectedBranch()),
    });
    this.toggleBoundaryGroupCommand = this.addCommand({
      id: "toggle-boundary-group",
      name: this.t("command.toggle-boundary-group"),
      checkCallback: (checking) =>
        this.runViewCommand(checking, (view) => view.toggleBoundaryGroup()),
    });
    this.toggleBranchSummaryCommand = this.addCommand({
      id: "toggle-branch-summary",
      name: this.t("command.toggle-branch-summary"),
      checkCallback: (checking) =>
        this.runViewCommand(checking, (view) => view.toggleBranchSummary()),
    });

    this.createNewMindMapCommand = this.addCommand({
      id: "create-new-mind-map",
      name: this.t("command.create-new-mind-map"),
      callback: async () => {
        await this.createNewMindMapNoteInLeaf(this.getActiveEmptyLeaf());
      },
    });

    this.createFromTemplateCommand = this.addCommand({
      id: "create-mind-map-from-template",
      name: this.t("command.create-from-template"),
      callback: () => {
        this.openCreateFromTemplateModal();
      },
    });

    this.demoCommand = this.addCommand({
      id: "open-example-markdown",
      name: this.t("command.open-example-markdown"),
      callback: () => this.openExampleMarkdown(),
    });

    this.refreshLocalizedPluginChrome();

    this.settingTab = new ObMindSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);
    this.registerMarkdownCodeBlockProcessor("mindbraid", (source, el, ctx) => {
      const child = new ObMindCodeBlockChild(el, source, ctx.sourcePath, {
        app: this.app,
        getMindMapLanguage: () => this.getMindMapLanguage(),
        getMindMapAppearanceMode: () => this.getMindMapAppearanceMode(),
        getDefaultMindMapPresentation: () =>
          this.defaultPresentation ??
          this.createConfiguredPresentation(this.settings.layoutOrientation),
        getCodeBlockRendererAdapters: () => ({
          layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
          effects: this.frontendComposition.effects,
          richContentAdapter: {
            resolveLocalImageUrl: (sourcePath, target) =>
              this.resolveLocalImageResourceUrl(sourcePath, target),
            renderInlineMath: (latex, container) =>
              this.renderMathIntoElement(latex, container, false),
            renderBlockMath: (latex, container) =>
              this.renderMathIntoElement(latex, container, true),
            renderCodeBlock: (code, language, container, sourcePath) =>
              this.renderCodeBlockIntoElement(
                code,
                language,
                container,
                sourcePath,
              ),
          },
        }),
        resolveCodeBlockTheme: (base, styleId, paletteId) => ({
          ...base,
          theme: this.frontendComposition.themeComposition.composeOrDefault(
            styleId ?? base.theme.styleId,
            paletteId ?? base.theme.paletteId,
          ),
        }),
        openMindMapLink: (sourcePath, link) =>
          this.openMindMapLink(sourcePath, link),
        openFileInMindMapView: (file) => this.openFileInMindMapView(file),
      });
      ctx.addChild(child);
    });
    this.registerWorkspaceEvents();

    this.app.workspace.onLayoutReady(() => {
      if (this.mindMapController === null) {
        return;
      }

      const activeFile = this.app.workspace.getActiveFile();
      if (activeFile === null) {
        this.mindMapController.setIdle();
      } else {
        this.activateFile(activeFile);
      }
      if (firstRun) {
        this.openExampleMarkdown();
        void this.persistPluginDataMutation((data) => ({ ...data }));
      }
      this.syncEmptyTabCreateActions();
    });
  }

  public onunload(): void {
    this.unloading = true;
    this.cleanupEmptyTabCreateActions();
    this.sourceMutationQueue.close();
    this.presentationPersistenceQueue.close();
    this.mutationHistories.clear();
    this.presentationHistories.clear();
    this.historyTimeline.clear();
    this.authoredDeckHistories.clear();
    this.nodeClipboard = null;
    if (this.editorSyncDebounceTimer !== null) {
      window.clearTimeout(this.editorSyncDebounceTimer);
      this.editorSyncDebounceTimer = null;
    }
    this.importFilePicker?.cancel();
    this.importFilePicker = null;
    this.importModal?.forceClose();
    this.importModal = null;
    this.demoModal?.close();
    this.demoModal = null;
    this.templateModal?.forceClose();
    this.templateModal = null;
    this.defaultPresentationMutations?.close();
    this.defaultPresentationMutations = null;
    this.pluginDataStore?.close();
    for (const pendingRead of this.pendingEditorReads) {
      pendingRead.timerWindow.clearTimeout(pendingRead.timer);
      pendingRead.resolve();
    }
    this.pendingEditorReads.clear();

    for (const view of [...this.liveViews]) {
      view.releaseResources();
    }
    this.mindMapController?.dispose();
    this.liveViews.clear();
    this.defaultPresentation = null;
    this.pluginDataStore = null;
    this.mindMapController = null;
    this.settingTab = null;
  }

  public registerMindMapView(view: MindMapView): void {
    this.liveViews.add(view);
    this.syncMindMapViewActivity(
      this.app.workspace.getActiveViewOfType(MindMapView),
    );
  }

  public unregisterMindMapView(view: MindMapView): void {
    this.liveViews.delete(view);
    if (!this.unloading) {
      this.syncMindMapViewActivity(
        this.app.workspace.getActiveViewOfType(MindMapView),
      );
    }
  }

  private syncMindMapViewActivity(
    activeView: MindMapView | null,
  ): void {
    synchronizeMindMapViewActivity(this.liveViews, activeView);
  }

  private getCommandTargetMindMapView(): MindMapView | null {
    const active = this.app.workspace.getActiveViewOfType(MindMapView);
    if (active !== null) {
      return active;
    }
    const activePath = this.controller.getCurrentSourcePath();
    if (activePath !== null) {
      for (const view of this.liveViews) {
        if (view.filePathMatches(activePath)) {
          return view;
        }
      }
    }
    return [...this.liveViews].at(-1) ?? null;
  }

  private runViewCommand(
    checking: boolean,
    callback: (view: MindMapView) => void,
  ): boolean {
    const target = this.getCommandTargetMindMapView();
    if (target === null) {
      return false;
    }
    if (!checking) {
      callback(target);
    }
    return true;
  }

  private async readExternalPasteClipboardPayload(
    sourcePath: string,
  ): Promise<MindMapClipboardPayload> {
    const clipboard = window.activeWindow.navigator.clipboard;
    if (clipboard === undefined || typeof clipboard.readText !== "function") {
      throw new ObMindLocalizedError("notice.clipboard-required");
    }
    let rawText: string;
    try {
      rawText = await clipboard.readText();
    } catch {
      throw new ObMindLocalizedError("notice.clipboard-required");
    }
    if (rawText.length > MAX_EXTERNAL_PASTE_CHARS) {
      throw new ObMindLocalizedError("notice.external-paste-too-large");
    }
    const parsed = parseExternalTextToClipboardPayload(rawText, sourcePath);
    if (parsed === null) {
      throw new ObMindLocalizedError("notice.external-paste-empty");
    }
    return parsed;
  }

  private scheduleEditorCursorSync(): void {
    if (this.unloading || Date.now() < this.suppressEditorCursorSyncUntil) {
      return;
    }
    if (this.editorSyncDebounceTimer !== null) {
      window.clearTimeout(this.editorSyncDebounceTimer);
    }
    this.editorSyncDebounceTimer = window.setTimeout(() => {
      this.editorSyncDebounceTimer = null;
      if (this.unloading || Date.now() < this.suppressEditorCursorSyncUntil) {
        return;
      }
      const mdView = this.app.workspace.getActiveViewOfType(MarkdownView);
      const file = mdView?.file;
      if (
        mdView === null ||
        file === null ||
        file === undefined ||
        file.extension.toLowerCase() !== "md"
      ) {
        return;
      }
      const line = mdView.editor.getCursor("head").line;
      for (const view of this.liveViews) {
        view.syncEditorCursorLine(file.path, line);
      }
    }, 120);
  }

  public scrollVisibleMarkdownEditorToLine(
    sourcePath: string,
    line: number,
  ): void {
    if (this.unloading) {
      return;
    }
    const leaves = this.app.workspace.getLeavesOfType("markdown");
    for (const leaf of leaves) {
      if (
        leaf.view instanceof MarkdownView &&
        leaf.view.file?.path === sourcePath
      ) {
        this.suppressEditorCursorSyncUntil = Date.now() + 250;
        const safeLine = Math.max(0, Math.floor(line));
        leaf.view.editor.scrollIntoView(
          {
            from: { line: safeLine, ch: 0 },
            to: { line: safeLine, ch: 0 },
          },
          true,
        );
        break;
      }
    }
  }

  public subscribeMindMapState(
    listener: MindMapViewStateListener,
  ): () => void {
    return this.controller.subscribe(listener);
  }

  public createMindMapFrontend(
    eventSink: MindMapFrontendEventSink,
  ): MindMapFrontend {
    return new BasicMindMapFrontend(
      eventSink,
      createDomSvgMindMapRendererFactory({
        layoutEngines: BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
        effects: this.frontendComposition.effects,
        contentLayoutStrategy:
          this.frontendComposition.contentLayoutStrategy,
        richContentAdapter: {
          resolveLocalImageUrl: (sourcePath, target) =>
            this.resolveLocalImageResourceUrl(sourcePath, target),
          renderInlineMath: (latex, container) =>
            this.renderMathIntoElement(latex, container, false),
          renderBlockMath: (latex, container) =>
            this.renderMathIntoElement(latex, container, true),
          renderCodeBlock: (code, language, container, sourcePath) =>
            this.renderCodeBlockIntoElement(
              code,
              language,
              container,
              sourcePath,
            ),
        },
      }),
      setIcon,
    );
  }

  private resolveLocalImageResourceUrl(
    sourcePath: string,
    target: string,
  ): string | null {
    const cleanTarget = stripMindMapLinkSubpath(target);
    if (cleanTarget.length === 0) {
      return null;
    }
    const destination = this.app.metadataCache.getFirstLinkpathDest(
      cleanTarget,
      sourcePath,
    );
    if (!(destination instanceof TFile)) {
      return null;
    }
    return this.app.vault.getResourcePath(destination);
  }

  private renderMathIntoElement(
    latex: string,
    container: HTMLElement,
    display: boolean,
  ): boolean {
    if (!this.mathJaxReady) {
      if (!this.mathJaxLoading) {
        this.mathJaxLoading = true;
        void loadMathJax()
          .then(() => {
            this.mathJaxReady = true;
            this.mathJaxLoading = false;
            if (!this.unloading) {
              for (const view of this.liveViews) {
                view.refreshVisuals();
              }
            }
          })
          .catch(() => {
            this.mathJaxLoading = false;
          });
      }
      return false;
    }
    try {
      const rendered = renderMath(latex, display);
      container.replaceChildren(rendered);
      void finishRenderMath();
      return true;
    } catch {
      return false;
    }
  }

  private renderCodeBlockIntoElement(
    code: string,
    language: string | undefined,
    container: HTMLElement,
    sourcePath: string,
  ): () => void {
    let maxBacktickRun = 0;
    const matches = code.matchAll(/`+/g);
    for (const match of matches) {
      if (match[0].length > maxBacktickRun) {
        maxBacktickRun = match[0].length;
      }
    }
    const fence = "`".repeat(Math.max(3, maxBacktickRun + 1));
    const safeLang = (language ?? "").replace(/[`\r\n]/g, "").trim();
    const fencedMarkdown = `${fence}${safeLang}\n${code}\n${fence}`;

    const component = new Component();
    component.load();
    let disposed = false;

    void MarkdownRenderer.render(
      this.app,
      fencedMarkdown,
      container,
      sourcePath,
      component,
    )
      .then(() => {
        if (disposed) {
          component.unload();
        }
      })
      .catch(() => {
        if (disposed) {
          component.unload();
          return;
        }
        if (container.childElementCount === 0) {
          const pre = container.createEl("pre");
          pre.createEl("code", { text: code });
        }
      });

    return () => {
      if (!disposed) {
        disposed = true;
        component.unload();
      }
    };
  }

  public getMindMapFrontendCapabilities(): MindMapFrontendCapabilities {
    const cached = this.localizedFrontendCapabilities.get(
      this.settings.language,
    );
    if (cached !== undefined) {
      return cached;
    }
    const localized = localizeMindMapFrontendCapabilities(
      this.frontendComposition.capabilities,
      this.settings.language,
    );
    this.localizedFrontendCapabilities.set(this.settings.language, localized);
    return localized;
  }

  public getMindMapAppearanceMode(): ObMindAppearanceMode {
    return this.settings.appearanceMode;
  }

  public getMindMapLanguage(): ObMindLanguage {
    return this.settings.language;
  }

  public getMindMapShowTaskProgressRollup(): boolean {
    return this.settings.showTaskProgressRollup ?? true;
  }

  public async setShowTaskProgressRollup(
    showTaskProgressRollup: boolean,
  ): Promise<void> {
    await this.persistPluginDataMutation((data) =>
      createObMindPluginData(
        {
          ...data.settings,
          showTaskProgressRollup,
        },
        data.annotations,
        data.presentationLibrary,
        { deckStore: data.deckStore },
      ),
    );
    if (this.unloading || this.mindMapController === null) {
      return;
    }
    this.settings = this.requirePluginDataStore().getSnapshot().settings;
    this.visualRevision += 1;
    this.refreshMindMapViews();
  }

  public getMindMapTopicCommandAvailability(
    source: MindMapTopicCommandAvailabilitySource | null,
  ): MindMapTopicCommandAvailability {
    const history =
      source === null
        ? undefined
        : this.mutationHistories.get(source.path);
    const presentationAvailability =
      source === null
        ? null
        : (this.presentationHistories.get(source.path)?.getAvailability() ??
            null);
    const hasInternalClipboard = this.nodeClipboard !== null;
    const hasSourceUndo =
      source !== null &&
      (history?.hasApplicableEntry(
        "undo",
        source.path,
        source.sourceRevision,
      ) ??
        false);
    const hasSourceRedo =
      source !== null &&
      (history?.hasApplicableEntry(
        "redo",
        source.path,
        source.sourceRevision,
      ) ??
        false);
    const hasUndoEntry =
      source !== null &&
      (hasSourceUndo || presentationAvailability?.hasUndoEntry === true);
    const hasRedoEntry =
      source !== null &&
      (hasSourceRedo || presentationAvailability?.hasRedoEntry === true);
    return {
      hasInternalClipboard,
      supportsExternalClipboard: true,
      hasUndoEntry,
      hasRedoEntry,
      disabledReasons: {
        ...(!hasUndoEntry
          ? { undo: this.t("notice.undo-unavailable") }
          : {}),
        ...(!hasRedoEntry
          ? { redo: this.t("notice.redo-unavailable") }
          : {}),
      },
    };
  }

  public getMindMapPresentationHistoryAvailability(
    path: string | null,
  ): MindMapPresentationHistoryAvailability {
    if (path === null) {
      return createMindMapPresentationHistoryAvailability();
    }
    return (
      this.presentationHistories.get(path)?.getAvailability() ??
      createMindMapPresentationHistoryAvailability()
    );
  }

  public getMindMapAuthoredDeckFrame(
    document: MindMapDocument,
    selectedDeckId: string | null,
    selectedSlideId: string | null,
  ): MindMapAuthoredDeckFrame {
    const store = this.requirePluginDataStore().getSnapshot().deckStore;
    const hydrated = hydrateMindMapDeckDocument(store, document, {
      materializeRevealStages: false,
    });
    return createMindMapAuthoredDeckFrame(
      document,
      store,
      hydrated.reconciliation,
      selectedDeckId,
      selectedSlideId,
      this.authoredDeckHistories.get(document.root.source.path),
    );
  }

  public async executeMindMapAuthoredDeckCommand(
    document: MindMapDocument,
    command: MindMapAuthoredDeckCommand,
  ): Promise<MindMapAuthoredDeckCommandResult> {
    if (this.unloading) {
      return createStaleMindMapAuthoredDeckCommandResult();
    }
    try {
      return await this.presentationPersistenceQueue.run(() =>
        this.executeMindMapAuthoredDeckCommandLocked(document, command),
      );
    } catch (error: unknown) {
      if (error instanceof ExclusiveTaskQueueClosedError || this.unloading) {
        return createStaleMindMapAuthoredDeckCommandResult();
      }
      throw error;
    }
  }

  public async restoreMindMapAuthoredDeckHistory(
    document: MindMapDocument,
    direction: "undo" | "redo",
    expectedStoreRevision: number,
  ): Promise<boolean> {
    if (
      this.unloading ||
      !Number.isSafeInteger(expectedStoreRevision) ||
      expectedStoreRevision < 1
    ) {
      return false;
    }
    try {
      return await this.presentationPersistenceQueue.run(async () => {
        const file = this.app.vault.getFileByPath(document.root.source.path);
        if (
          this.unloading ||
          file === null ||
          file.extension.toLowerCase() !== "md"
        ) {
          return false;
        }
        const content = await this.readCurrentContent(file);
        const authoritativeDocument = parseMarkdown(
          content,
          file.path,
          file.basename,
        );
        if (!isCurrentMindMapAuthoredDeckSource(document, authoritativeDocument)) {
          this.controller.commitContent(createSourceDescriptor(file), content);
          return false;
        }

        const history = this.authoredDeckHistories.get(file.path);
        const entry = history?.peek(direction) ?? null;
        if (history === undefined || entry === null) {
          return false;
        }
        const current = this.requirePluginDataStore().getSnapshot().deckStore;
        if (current.revision !== expectedStoreRevision) {
          return false;
        }
        const expected = direction === "undo" ? entry.after : entry.before;
        if (!mindMapDeckStoresEqual(current, expected)) {
          history.clear();
          return false;
        }
        const replacement = direction === "undo" ? entry.before : entry.after;
        let replaced = false;
        await this.persistPluginDataMutation((data) => {
          if (!mindMapDeckStoresEqual(data.deckStore, current)) {
            return data;
          }
          replaced = true;
          return createObMindPluginData(
            data.settings,
            data.annotations,
            data.presentationLibrary,
            { deckStore: replacement },
          );
        });
        if (!replaced) {
          // Another queued command won the race after the preflight check. Do
          // not consume a history entry or claim that an undo was applied.
          history.clear();
          return false;
        }
        const restored = history.restore(direction, current);
        if (restored.kind !== "restored") {
          history.clear();
          return false;
        }
        if (!this.unloading) {
          for (const view of this.liveViews) {
            view.refreshAuthoredDeckState(file.path);
          }
        }
        return true;
      });
    } catch (error: unknown) {
      if (error instanceof ExclusiveTaskQueueClosedError || this.unloading) {
        return false;
      }
      throw error;
    }
  }

  public createMindMapAuthoredDeckPlayback(
    document: MindMapDocument,
    deckId: string,
    slideId: string,
  ): MindMapAuthoredDeckPlayback | null {
    if (this.unloading) {
      return null;
    }
    const store = this.requirePluginDataStore().getSnapshot().deckStore;
    const deck = getMindMapDeck(store, deckId);
    if (deck === null || deck.documentPath !== document.root.source.path) {
      return null;
    }
    const reconciliation = reconcileMindMapDeck(deck, document, {
      maximumRevealStages: MAX_AUTHORED_DECK_PLAYBACK_STEPS,
      maximumVisibleNodeIds: MAX_AUTHORED_DECK_REVEAL_VISIBLE_NODE_IDS,
    });
    if (!reconciliation.sourceMatches) {
      return null;
    }
    return createMindMapAuthoredDeckPlaybackRoute(
      document,
      reconciliation,
      slideId,
    );
  }

  /** Runs while the shared presentation queue is held. */
  private async executeMindMapAuthoredDeckCommandLocked(
    document: MindMapDocument,
    command: MindMapAuthoredDeckCommand,
  ): Promise<MindMapAuthoredDeckCommandResult> {
    const file = this.app.vault.getFileByPath(document.root.source.path);
    if (
      this.unloading ||
      file === null ||
      file.extension.toLowerCase() !== "md"
    ) {
      return createStaleMindMapAuthoredDeckCommandResult();
    }

    const content = await this.readCurrentContent(file);
    const authoritativeDocument = parseMarkdown(
      content,
      file.path,
      file.basename,
    );
    if (!isCurrentMindMapAuthoredDeckSource(document, authoritativeDocument)) {
      this.controller.commitContent(createSourceDescriptor(file), content);
      return createStaleMindMapAuthoredDeckCommandResult();
    }

    let result = createStaleMindMapAuthoredDeckCommandResult();
    // The persistence callback runs synchronously today, but keep the result
    // in an explicit holder so TypeScript does not treat assignments inside
    // that callback as unreachable after the queued write resolves.
    const committed: {
      value:
        | {
            readonly before: MindMapDeckStore;
            readonly after: MindMapDeckStore;
            readonly action: MindMapDeckPatch["type"];
          }
        | null;
    } = { value: null };
    await this.persistPluginDataMutation((data) => {
      if (
        command.expectedStoreRevision === null ||
        data.deckStore.revision !== command.expectedStoreRevision
      ) {
        return data;
      }
      const patches = createMindMapAuthoredDeckPatches(
        authoritativeDocument,
        data.deckStore,
        command,
      );
      if (patches === null) {
        return data;
      }

      let nextStore = data.deckStore;
      let lastPatchResult: MindMapDeckPatchResult | null = null;
      let changed = false;
      for (const patch of patches) {
        const attempt = tryPlanMindMapSlideshowDeckPersistence(
          nextStore,
          createMindMapSlideshowDeckPersistenceRequest(nextStore, patch),
        );
        if (!attempt.applied) {
          return data;
        }
        nextStore = attempt.plan.next;
        lastPatchResult = attempt.plan.patchResult;
        changed ||= attempt.plan.patchResult.changed;
      }

      const reconciliation = planMindMapSlideshowDeckReconciliationPersistence(
        nextStore,
        authoritativeDocument,
      );
      nextStore = reconciliation.next;
      const preferred = resolveMindMapAuthoredDeckCommandSelection(
        command,
        lastPatchResult,
      );
      const selection = resolveMindMapAuthoredDeckSelection(
        nextStore,
        authoritativeDocument.root.source.path,
        preferred.deckId,
        preferred.slideId,
      );
      result = {
        outcome: "applied",
        selectedDeckId: selection.deckId,
        selectedSlideId: selection.slideId,
      };

      if (!changed && !reconciliation.reconciliation.changed) {
        return data;
      }
      if (changed) {
        committed.value = {
          before: data.deckStore,
          after: nextStore,
          action: authoredDeckHistoryActionForCommand(command),
        };
      }
      return createObMindPluginData(
        data.settings,
        data.annotations,
        data.presentationLibrary,
        { deckStore: nextStore },
      );
    });

    if (committed.value !== null) {
      this.getOrCreateMindMapAuthoredDeckHistory(file.path).record(
        committed.value.before,
        committed.value.after,
        { type: committed.value.action },
      );
    }
    if (result.outcome === "applied" && !this.unloading) {
      for (const view of this.liveViews) {
        view.refreshAuthoredDeckState(file.path);
      }
    }
    return result;
  }

  private getOrCreateMindMapAuthoredDeckHistory(
    path: string,
  ): MindMapDeckHistory {
    const existing = this.authoredDeckHistories.get(path);
    if (existing !== undefined) {
      return existing;
    }
    const history = new MindMapDeckHistory();
    this.authoredDeckHistories.set(path, history);
    return history;
  }

  public createMindMapPresentation(
    state: MindMapViewState,
  ): MindMapPresentation {
    const presentation =
      this.defaultPresentation ??
      this.createConfiguredPresentation(state.direction);
    return {
      ...presentation,
      revision: presentation.revision + this.visualRevision,
    };
  }

  public hydrateMindMapDocumentState(
    document: MindMapDocument,
    basePresentation: MindMapPresentation,
  ): MindMapPersistedDocumentState {
    const pluginData = this.requirePluginDataStore().getSnapshot();
    const hydrated = hydrateDocumentAnnotations(
      pluginData.annotations,
      document,
      basePresentation,
      this.frontendComposition.capabilities,
    );
    if (
      !areAnnotationStoresEqual(hydrated.store, pluginData.annotations)
    ) {
      void this.presentationPersistenceQueue
        .run(async () => {
          await this.persistPluginDataMutation((data) =>
            refreshObMindPluginDocumentAnnotations(
              data,
              document,
              basePresentation,
              this.frontendComposition.capabilities,
            ),
          );
        })
        .catch(() => {
          // The shared persistence helper reports one user-facing notice.
        });
    }
    return {
      presentationOverride: hydrated.hasPresentationOverride
        ? hydrated.presentation
        : null,
      collapsedNodeIds: hydrated.collapsedNodeIds,
      viewport: hydrated.viewport,
    };
  }

  public async persistMindMapDocumentState(
    request: MindMapDocumentStatePersistenceRequest,
  ): Promise<void> {
    if (this.unloading) {
      return;
    }
    if (
      selectDocumentPresentationAnnotationFields(request.fields).length > 0 &&
      request.presentationHistoryAction === undefined
    ) {
      throw new TypeError(
        "Presentation history writes require a locale-independent action.",
      );
    }
    await this.presentationPersistenceQueue.run(async () => {
      const path = request.document.root.source.path;
      const file = this.app.vault.getAbstractFileByPath(path);
      if (
        this.unloading ||
        !(file instanceof TFile) ||
        file.extension.toLowerCase() !== "md"
      ) {
        return;
      }

      const outcome: {
        committed:
          | {
              readonly before: DocumentAnnotationRecord | null;
              readonly after: DocumentAnnotationRecord;
            }
          | null;
      } = { committed: null };
      let committedFields = request.fields;
      await this.persistPluginDataMutation((data) => {
        const composition = createBuiltInMindMapFrontendComposition(
          data.presentationLibrary.styles,
          data.presentationLibrary.palettes,
        );
        const reconciled = reconcileDocumentPresentationPersistence(
          {
            basePresentation: request.basePresentation,
            presentation: request.presentation,
            ...(request.previousPresentation === undefined
              ? {}
              : { previousPresentation: request.previousPresentation }),
            fields: request.fields,
          },
          composition.themeComposition,
        );
        committedFields = reconciled.fields;
        const existing = getDocumentAnnotationRecord(
          data.annotations,
          path,
        );
        let collapsedNodeIds = request.interaction.collapsedNodeIds;
        if (
          reconciled.fields.includes("collapsed") &&
          request.previousCollapsedNodeIds !== undefined
        ) {
          const hydrated = hydrateDocumentAnnotations(
            data.annotations,
            request.document,
            reconciled.basePresentation,
            composition.capabilities,
          );
          collapsedNodeIds = applyCollapsedNodeIdDelta(
            hydrated.collapsedNodeIds,
            request.previousCollapsedNodeIds,
            request.interaction.collapsedNodeIds,
          );
        }
        const captured = captureDocumentAnnotations(
          request.document,
          reconciled.basePresentation,
          reconciled.presentation,
          collapsedNodeIds,
          request.interaction.viewport,
          existing,
        );
        const previousPresentation = reconciled.previousPresentation;
        const fineGrainedOverrideMerge =
          previousPresentation !== undefined &&
          (reconciled.fields.includes("nodes") ||
            reconciled.fields.includes("edges"));
        let next = mergeDocumentAnnotationRecordFields(
          existing,
          captured,
          fineGrainedOverrideMerge
            ? reconciled.fields.filter(
                (field) => field !== "nodes" && field !== "edges",
              )
            : reconciled.fields,
        );
        if (fineGrainedOverrideMerge && previousPresentation !== undefined) {
          const delta = createDocumentPresentationOverrideDelta(
            previousPresentation,
            reconciled.presentation,
          );
          next = mergeDocumentAnnotationRecordPresentationOverrideDelta(
            next,
            request.document,
            {
              nodes: reconciled.fields.includes("nodes")
                ? delta.nodes
                : new Map(),
              edges: reconciled.fields.includes("edges")
                ? delta.edges
                : new Map(),
            },
          );
        }
        if (JSON.stringify(existing) === JSON.stringify(next)) {
          return data;
        }
        outcome.committed = { before: existing, after: next };
        return createObMindPluginData(
          data.settings,
          upsertDocumentAnnotationRecord(data.annotations, next),
          data.presentationLibrary,
          { deckStore: data.deckStore },
        );
      });
      if (
        outcome.committed === null ||
        this.unloading ||
        !(this.app.vault.getAbstractFileByPath(path) instanceof TFile)
      ) {
        return;
      }
      const historyFields = selectDocumentPresentationAnnotationFields(
        committedFields,
      );
      if (historyFields.length > 0) {
        const action = request.presentationHistoryAction;
        if (action === undefined) {
          throw new TypeError(
            "Presentation history writes require a locale-independent action.",
          );
        }
        const snapshots = createDocumentPresentationHistoryEntrySnapshots(
          request.document,
          outcome.committed.before,
          outcome.committed.after,
          historyFields,
        );
        this.presentationHistories.getOrCreate(path).record({
          before: snapshots.before,
          after: snapshots.after,
          action,
        });
        this.historyTimeline.record(path, "presentation");
      }
      for (const view of this.liveViews) {
        view.refreshPersistedState(path);
      }
    });
  }

  public async restoreMindMapDocumentPresentation(
    document: MindMapDocument,
    direction: "undo" | "redo",
  ): Promise<boolean> {
    if (this.unloading) {
      return false;
    }
    const path = document.root.source.path;
    return this.presentationPersistenceQueue.run(async () => {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (
        this.unloading ||
        !(file instanceof TFile) ||
        file.extension.toLowerCase() !== "md"
      ) {
        return false;
      }
      const history = this.presentationHistories.get(path);
      const entry = history?.peek(direction) ?? null;
      if (history === undefined || entry === null) {
        return false;
      }
      const snapshot =
        direction === "undo" ? entry.before : entry.after;
      if (snapshot.path !== path) {
        history.clear();
        return false;
      }

      // Presentation history stores metadata-free structural locators. Resolve
      // them only against the Markdown buffer that is authoritative at the
      // actual restore boundary, not against a stale ItemView document.
      const authoritativeContent = await this.readCurrentContent(file);
      const authoritativeDocument = parseMarkdown(
        authoritativeContent,
        file.path,
        file.basename,
      );
      if (
        !isMindMapPresentationHistorySourceCurrent(
          document,
          authoritativeDocument,
        )
      ) {
        // Do not consume history or write annotations after a source race. A
        // fresh controller frame keeps every open view aligned with the live
        // editor/Vault content that made this restore inapplicable.
        this.controller.commitContent(
          createSourceDescriptor(file),
          authoritativeContent,
        );
        return false;
      }
      await this.persistPluginDataMutation((data) => {
        const existing = getDocumentAnnotationRecord(data.annotations, path);
        const restored = restoreDocumentPresentationHistorySnapshot(
          authoritativeDocument,
          existing,
          snapshot,
        );
        const annotations =
          restored === null
            ? removeDocumentAnnotationRecord(data.annotations, path)
            : upsertDocumentAnnotationRecord(data.annotations, restored);
        return createObMindPluginData(
          data.settings,
          annotations,
          data.presentationLibrary,
          { deckStore: data.deckStore },
        );
      });
      history.consume(direction);
      this.historyTimeline.consume(path, "presentation", direction);
      if (!this.unloading) {
        for (const view of this.liveViews) {
          view.refreshPersistedState(path);
        }
      }
      return true;
    });
  }

  public async setDefaultMindMapLayout(
    layout: MindMapLayoutSpec,
  ): Promise<void> {
    await this.enqueueDefaultPresentationMutation((presentation) => ({
      ...presentation,
      revision: presentation.revision + 1,
      layout,
    }));
  }

  public async setDefaultMindMapStyle(styleId: string): Promise<boolean> {
    if (!this.frontendComposition.themeComposition.styles.has(styleId)) {
      throw new Error(`Unknown mind-map style "${styleId}".`);
    }
    let applied = false;
    await this.enqueueDefaultPresentationMutation((presentation) => {
      const result = applyAvailableMindMapPresentationThemeSelection(
        presentation,
        { axis: "style", id: styleId },
        this.frontendComposition.themeComposition,
      );
      applied = result.applied;
      return result.presentation;
    });
    return applied && !this.unloading;
  }

  public async setDefaultMindMapPalette(paletteId: string): Promise<boolean> {
    if (!this.frontendComposition.themeComposition.palettes.has(paletteId)) {
      throw new Error(`Unknown mind-map palette "${paletteId}".`);
    }
    let applied = false;
    await this.enqueueDefaultPresentationMutation((presentation) => {
      const result = applyAvailableMindMapPresentationThemeSelection(
        presentation,
        { axis: "palette", id: paletteId },
        this.frontendComposition.themeComposition,
      );
      applied = result.applied;
      return result.presentation;
    });
    return applied && !this.unloading;
  }

  public async executeMindMapPresentationLibraryCommand(
    command: MindMapPresentationLibraryCommand,
  ): Promise<MindMapPresentationLibraryCommandResult> {
    return this.presentationPersistenceQueue.run(() =>
      this.executeMindMapPresentationLibraryCommandLocked(command),
    );
  }

  /**
   * Runs while the shared presentation queue is held. Keeping the library
   * transaction in a dedicated method avoids making its domain mutation code
   * depend on queue mechanics or an extra indentation level.
   */
  private async executeMindMapPresentationLibraryCommandLocked(
    command: MindMapPresentationLibraryCommand,
  ): Promise<MindMapPresentationLibraryCommandResult> {
    let result: MindMapPresentationLibraryCommandResult = {
      outcome: "applied",
    };
    let clearedPresentationLibraryEntry = false;
    try {
      await this.persistPluginDataMutation((data) => {
        const composition = createBuiltInMindMapFrontendComposition(
          data.presentationLibrary.styles,
          data.presentationLibrary.palettes,
        );
        switch (command.type) {
          case "duplicate-style": {
            const mutation = duplicateMindMapPresentationLibraryStyle(
              data.presentationLibrary,
              composition.themeComposition.styles.resolve(
                command.sourceStyleId,
              ),
              BUILT_IN_MIND_MAP_PRESENTATION_LIBRARY_VALIDATORS,
              command.label,
            );
            result = {
              outcome: "applied",
              selectedStyleId: mutation.entry.id,
            };
            return createObMindPluginData(
              data.settings,
              data.annotations,
              mutation.library,
              { deckStore: data.deckStore },
            );
          }
          case "update-style": {
            const mutation = replaceMindMapPresentationLibraryStyle(
              data.presentationLibrary,
              command.styleId,
              {
                expectedRevision: command.expectedRevision,
                definition: command.definition,
              },
              BUILT_IN_MIND_MAP_PRESENTATION_LIBRARY_VALIDATORS,
            );
            return createObMindPluginData(
              data.settings,
              data.annotations,
              mutation.library,
              { deckStore: data.deckStore },
            );
          }
          case "delete-style": {
            const deletion = deleteMindMapPresentationLibraryStyle(
              data.presentationLibrary,
              command.styleId,
              command.expectedRevision,
              DEFAULT_SETTINGS.styleId,
            );
            if (deletion.removed === null || deletion.fallback === null) {
              return data;
            }
            clearedPresentationLibraryEntry = true;
            return createObMindPluginData(
              data.settings,
              replaceDocumentAnnotationAppearanceReferences(
                data.annotations,
                {
                  kind: "style",
                  removedId: deletion.removed.id,
                  fallbackId: deletion.fallback.resolvedId,
                },
              ),
              deletion.library,
              { deckStore: data.deckStore },
            );
          }
          case "duplicate-palette": {
            const mutation = duplicateMindMapPresentationLibraryPalette(
              data.presentationLibrary,
              composition.themeComposition.palettes.resolve(
                command.sourcePaletteId,
              ),
              BUILT_IN_MIND_MAP_PRESENTATION_LIBRARY_VALIDATORS,
              command.label,
            );
            result = {
              outcome: "applied",
              selectedPaletteId: mutation.entry.id,
            };
            return createObMindPluginData(
              data.settings,
              data.annotations,
              mutation.library,
              { deckStore: data.deckStore },
            );
          }
          case "update-palette": {
            const mutation = replaceMindMapPresentationLibraryPalette(
              data.presentationLibrary,
              command.paletteId,
              {
                expectedRevision: command.expectedRevision,
                definition: command.definition,
              },
              BUILT_IN_MIND_MAP_PRESENTATION_LIBRARY_VALIDATORS,
            );
            return createObMindPluginData(
              data.settings,
              data.annotations,
              mutation.library,
              { deckStore: data.deckStore },
            );
          }
          case "delete-palette": {
            const deletion = deleteMindMapPresentationLibraryPalette(
              data.presentationLibrary,
              command.paletteId,
              command.expectedRevision,
              DEFAULT_SETTINGS.paletteId,
            );
            if (deletion.removed === null || deletion.fallback === null) {
              return data;
            }
            clearedPresentationLibraryEntry = true;
            return createObMindPluginData(
              data.settings,
              replaceDocumentAnnotationAppearanceReferences(
                data.annotations,
                {
                  kind: "palette",
                  removedId: deletion.removed.id,
                  fallbackId: deletion.fallback.resolvedId,
                },
              ),
              deletion.library,
              { deckStore: data.deckStore },
            );
          }
        }
      });
    } catch (error: unknown) {
      if (!(error instanceof MindMapPresentationLibraryRevisionConflictError)) {
        throw error;
      }
      result = { outcome: "stale", conflict: error.conflict };
    }

    if (this.unloading) {
      return result;
    }
    if (clearedPresentationLibraryEntry) {
      // History snapshots retain appearance IDs. Once a definition is removed,
      // no undo entry may resurrect that deleted reference into annotations.
      this.presentationHistories.clear();
      this.historyTimeline.clearDomain("presentation");
    }
    const snapshot = this.requirePluginDataStore().getSnapshot();
    this.installFrontendComposition(
      snapshot.presentationLibrary.styles,
      snapshot.presentationLibrary.palettes,
    );
    this.settings = snapshot.settings;
    if (result.outcome === "applied") {
      // The shared queue provides the ordering guarantee: a default mutation
      // that was composed before this library revision sees a stale generation
      // and cannot publish its obsolete snapshot afterward.
      this.presentationCompositionGeneration.advance();
      this.resetDefaultPresentationQueue();
      this.visualRevision += 1;
    }
    this.refreshMindMapViews();
    return result;
  }

  public async setLayoutDirection(
    layoutDirection: LayoutOrientation,
  ): Promise<void> {
    await this.enqueueDefaultPresentationMutation((presentation) => ({
      ...presentation,
      revision: presentation.revision + 1,
      layout: {
        ...presentation.layout,
        revision: nextRevision(presentation.layout.revision),
        orientation: this.resolveDefaultOrientationForEngine(
          presentation.layout.engineId,
          layoutDirection,
        ),
      },
    }));
  }

  public async setLayoutEngineId(layoutEngineId: string): Promise<void> {
    if (!BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.has(layoutEngineId)) {
      throw new Error(`Unknown layout engine "${layoutEngineId}".`);
    }
    await this.enqueueDefaultPresentationMutation((presentation) => ({
      ...presentation,
      revision: presentation.revision + 1,
      layout: {
        ...presentation.layout,
        revision: nextRevision(presentation.layout.revision),
        engineId: layoutEngineId,
        orientation: this.resolveDefaultOrientationForEngine(
          layoutEngineId,
          presentation.layout.orientation,
        ),
        options:
          presentation.layout.engineId === layoutEngineId
            ? presentation.layout.options
            : {},
      },
    }));
  }

  public async setLayoutSpacing(
    spacing: MindMapLayoutSpacing,
  ): Promise<void> {
    const normalized = normalizeLayoutSpacing(spacing);
    await this.enqueueDefaultPresentationMutation((presentation) => ({
      ...presentation,
      revision: presentation.revision + 1,
      layout: {
        ...presentation.layout,
        revision: nextRevision(presentation.layout.revision),
        spacing: normalized,
      },
    }));
  }

  public async setStyleId(styleId: string): Promise<void> {
    await this.setDefaultMindMapStyle(styleId);
  }

  public async setPaletteId(paletteId: string): Promise<void> {
    await this.setDefaultMindMapPalette(paletteId);
  }

  public async setAppearanceMode(
    appearanceMode: unknown,
  ): Promise<void> {
    if (!isAppearanceMode(appearanceMode)) {
      throw new Error(
        `Unknown MindBraid appearance mode "${String(appearanceMode)}".`,
      );
    }
    await this.persistPluginDataMutation((data) =>
      createObMindPluginData(
        {
          ...data.settings,
          appearanceMode,
        },
        data.annotations,
        data.presentationLibrary,
        { deckStore: data.deckStore },
      ),
    );
    if (this.unloading || this.mindMapController === null) {
      return;
    }

    this.settings = this.requirePluginDataStore().getSnapshot().settings;
    this.visualRevision += 1;
    this.refreshMindMapViews();
  }

  /**
   * Persists only global product chrome language. It intentionally leaves the
   * current document, presentation annotations, viewport, and interaction
   * state untouched.
   */
  public async setMindMapLanguage(language: ObMindLanguage): Promise<void> {
    if (!isObMindLanguage(language)) {
      throw new Error(`Unknown MindBraid language "${String(language)}".`);
    }
    if (language === this.settings.language) {
      return;
    }

    await this.persistPluginDataMutation((data) =>
      createObMindPluginData(
        {
          ...data.settings,
          language,
        },
        data.annotations,
        data.presentationLibrary,
        { deckStore: data.deckStore },
      ),
    );
    if (this.unloading || this.mindMapController === null) {
      return;
    }

    this.settings = this.requirePluginDataStore().getSnapshot().settings;
    this.refreshLocalizedPluginChrome();
    this.refreshMindMapLanguages();
    this.importModal?.setLanguage(language);
    this.templateModal?.setLanguage(language);
    this.settingTab?.refreshLanguage();
  }

  private createConfiguredPresentation(
    orientation: LayoutOrientation,
  ): MindMapPresentation {
    const presentation = createDefaultMindMapPresentation(
      layoutDirectionForOrientation(orientation),
    );
    return {
      ...presentation,
      layout: {
        ...presentation.layout,
        engineId: this.settings.layoutEngineId,
        orientation,
        spacing: this.settings.layoutSpacing,
      },
      theme: this.frontendComposition.themeComposition.composeOrDefault(
        this.settings.styleId,
        this.settings.paletteId,
      ),
    };
  }

  private installFrontendComposition(
    styles: ObMindPluginData["presentationLibrary"]["styles"],
    palettes: ObMindPluginData["presentationLibrary"]["palettes"],
  ): void {
    this.frontendComposition = createBuiltInMindMapFrontendComposition(
      styles,
      palettes,
    );
    this.localizedFrontendCapabilities.clear();
  }

  private resetDefaultPresentationQueue(): void {
    this.defaultPresentationMutations?.close();
    this.defaultPresentation = this.createConfiguredPresentation(
      this.settings.layoutOrientation,
    );
    const compositionGeneration =
      this.presentationCompositionGeneration.capture();
    this.defaultPresentationMutations = new SerialMutationQueue(
      this.defaultPresentation,
      async (presentation) => {
        await this.persistDefaultPresentation(
          presentation,
          compositionGeneration,
        );
      },
    );
  }

  private async enqueueDefaultPresentationMutation(
    mutation: SerialStateMutation<MindMapPresentation>,
  ): Promise<void> {
    while (!this.unloading) {
      const queue = this.defaultPresentationMutations;
      if (queue === null) {
        return;
      }

      try {
        await queue.enqueue(
          mutation,
          (candidate) => this.normalizeDefaultPresentation(candidate),
        );
        return;
      } catch (error: unknown) {
        if (
          this.unloading &&
          (error instanceof SerialMutationQueueClosedError ||
            error instanceof ExclusiveTaskQueueClosedError)
        ) {
          return;
        }
        // A library update replaces the default queue only after advancing the
        // composition generation. Re-run the user's semantic mutation against
        // that fresh queue instead of surfacing a spurious closed-queue error.
        if (
          error instanceof SerialMutationQueueClosedError &&
          queue !== this.defaultPresentationMutations
        ) {
          continue;
        }
        throw error;
      }
    }
  }

  private resolveDefaultOrientationForEngine(
    engineId: string,
    orientation: LayoutOrientation,
  ): LayoutOrientation {
    const capability = this.frontendComposition.capabilities.layouts.find(
      (layout) => layout.engineId === engineId,
    );
    const supportedOrientations =
      capability?.defaultOrientations ?? capability?.orientations;
    if (
      supportedOrientations === undefined ||
      supportedOrientations.length === 0 ||
      supportedOrientations.includes(orientation)
    ) {
      return orientation;
    }
    return supportedOrientations[0] ?? orientation;
  }

  private normalizeDefaultPresentation(
    presentation: MindMapPresentation,
  ): MindMapPresentation {
    if (
      !BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.has(
        presentation.layout.engineId,
      )
    ) {
      throw new Error(
        `Unknown layout engine "${presentation.layout.engineId}".`,
      );
    }
    const theme = this.frontendComposition.themeComposition.compose(
      presentation.theme.styleId,
      presentation.theme.paletteId,
    );
    const formatting = this.frontendComposition.formatting.composeOrDefault(
      presentation.formatting.fontFamily.id,
      presentation.formatting.connectorWidth.id,
      presentation.formatting.connectorProfile.id,
    );
    const orientation = this.resolveDefaultOrientationForEngine(
      presentation.layout.engineId,
      requireDefaultLayoutOrientation(presentation.layout.orientation),
    );

    return {
      ...presentation,
      layout: {
        ...presentation.layout,
        orientation,
        spacing: normalizeLayoutSpacing(presentation.layout.spacing),
      },
      theme,
      formatting,
    };
  }

  private async persistDefaultPresentation(
    presentation: MindMapPresentation,
    compositionGeneration: number,
  ): Promise<void> {
    await this.presentationPersistenceQueue.run(() =>
      this.persistDefaultPresentationLocked(
        presentation,
        compositionGeneration,
      ),
    );
  }

  /** Runs while the shared presentation queue is held. */
  private async persistDefaultPresentationLocked(
    presentation: MindMapPresentation,
    compositionGeneration: number,
  ): Promise<void> {
    if (
      this.unloading ||
      !this.presentationCompositionGeneration.isCurrent(
        compositionGeneration,
      )
    ) {
      return;
    }
    let persistedPresentation: MindMapPresentation | null = null;
    await this.persistPluginDataMutation((data) => {
      if (
        !this.presentationCompositionGeneration.isCurrent(
          compositionGeneration,
        )
      ) {
        return data;
      }
      const composition = createBuiltInMindMapFrontendComposition(
        data.presentationLibrary.styles,
        data.presentationLibrary.palettes,
      );
      const effectivePresentation = reconcileMindMapPresentationTheme(
        presentation,
        composition.themeComposition,
      );
      const orientation = this.resolveDefaultOrientationForEngine(
        effectivePresentation.layout.engineId,
        requireDefaultLayoutOrientation(
          effectivePresentation.layout.orientation,
        ),
      );
      const direction = layoutDirectionForOrientation(orientation);
      const layoutSpacing = normalizeLayoutSpacing(
        effectivePresentation.layout.spacing,
      );
      persistedPresentation = effectivePresentation;
      return createObMindPluginData(
        {
          ...data.settings,
          layoutOrientation: orientation,
          layoutDirection: direction,
          layoutSpacing,
          layoutEngineId: effectivePresentation.layout.engineId,
          styleId: effectivePresentation.theme.styleId,
          paletteId: effectivePresentation.theme.paletteId,
        },
        data.annotations,
        data.presentationLibrary,
        { deckStore: data.deckStore },
      );
    });
    if (
      persistedPresentation === null ||
      this.unloading ||
      this.mindMapController === null ||
      !this.presentationCompositionGeneration.isCurrent(compositionGeneration)
    ) {
      return;
    }

    const nextSettings =
      this.requirePluginDataStore().getSnapshot().settings;
    const controllerDirectionChanged =
      this.settings.layoutDirection !== nextSettings.layoutDirection;
    this.settings = nextSettings;
    // Recreate from the settings that actually committed, rather than
    // retaining a pre-library-change renderer snapshot held by the caller.
    this.defaultPresentation = this.createConfiguredPresentation(
      nextSettings.layoutOrientation,
    );
    this.visualRevision += 1;

    if (controllerDirectionChanged) {
      this.mindMapController.setDirection(nextSettings.layoutDirection);
    } else {
      this.refreshMindMapViews();
    }
  }

  private persistPluginDataMutation(
    mutation: (current: ObMindPluginData) => ObMindPluginData,
  ): Promise<void> {
    const store = this.pluginDataStore;
    if (this.unloading || store === null) {
      return Promise.resolve();
    }
    return store
      .update(mutation)
      .then(() => {
        this.persistenceFailureNotified = false;
      })
      .catch((error: unknown) => {
        if (error instanceof MindMapPresentationLibraryRevisionConflictError) {
          throw error;
        }
        if (!this.unloading && !this.persistenceFailureNotified) {
          this.persistenceFailureNotified = true;
          new Notice(this.t("notice.persistence-failed"));
        }
        throw error;
      });
  }

  private requirePluginDataStore(): SerializedObMindPluginDataStore {
    if (this.pluginDataStore === null) {
      throw new Error("MindBraid plugin data is not loaded.");
    }
    return this.pluginDataStore;
  }

  private async migratePersistedAnnotationPath(
    previousPath: string,
    nextPath: string,
  ): Promise<void> {
    try {
      await this.presentationPersistenceQueue.run(async () => {
        await this.persistPluginDataMutation((data) => {
          const annotationMigration = migrateAnnotationStorePath(
            data.annotations,
            previousPath,
            nextPath,
          );
          const deckMigration = migrateMindMapDeckStorePath(
            data.deckStore,
            previousPath,
            nextPath,
          );
          return annotationMigration.migrated.length === 0 &&
              deckMigration.changedDeckIds.length === 0
            ? data
            : createObMindPluginData(
                data.settings,
                annotationMigration.store,
                data.presentationLibrary,
                { deckStore: deckMigration.store },
              );
        });
        this.authoredDeckHistories.delete(previousPath);
        this.authoredDeckHistories.delete(nextPath);
        if (!this.unloading) {
          for (const view of this.liveViews) {
            view.refreshPersistedState(nextPath);
            view.refreshAuthoredDeckState(nextPath);
          }
        }
      });
    } catch {
      // The serialized persistence helper already surfaced a concise notice.
    }
  }

  private async removePersistedDocumentState(path: string): Promise<void> {
    try {
      await this.presentationPersistenceQueue.run(async () => {
        await this.persistPluginDataMutation((data) => {
          const annotations = removeDocumentAnnotationRecord(
            data.annotations,
            path,
          );
          const deckStore = removeMindMapDecksForDocument(data.deckStore, path);
          return areAnnotationStoresEqual(annotations, data.annotations) &&
              mindMapDeckStoresEqual(deckStore, data.deckStore)
            ? data
            : createObMindPluginData(
                data.settings,
                annotations,
                data.presentationLibrary,
                { deckStore },
              );
        });
        this.authoredDeckHistories.delete(path);
      });
    } catch {
      // The serialized persistence helper already surfaced a concise notice.
    }
  }

  private refreshMindMapViews(): void {
    for (const view of this.liveViews) {
      view.refreshVisuals();
    }
  }

  private refreshMindMapLanguages(): void {
    for (const view of this.liveViews) {
      view.refreshLanguage();
    }
  }

  /** Updates only public command and ribbon objects after a language switch. */
  private refreshLocalizedPluginChrome(): void {
    if (this.demoCommand !== null) {
      this.demoCommand.name = this.t("command.open-example-markdown");
    }
    const ribbonLabel = this.t("ribbon.open-current-note");
    if (this.ribbonButton !== null) {
      this.ribbonButton.setAttribute("aria-label", ribbonLabel);
      this.ribbonButton.title = ribbonLabel;
    }
    if (this.openMindMapCommand !== null) {
      this.openMindMapCommand.name = this.t("command.open-current-note");
    }
    if (this.importMindMapCommand !== null) {
      this.importMindMapCommand.name = this.t("command.import-file");
    }
    if (this.foldLevel1Command !== null) {
      this.foldLevel1Command.name = this.t("command.fold-level-1");
    }
    if (this.foldLevel2Command !== null) {
      this.foldLevel2Command.name = this.t("command.fold-level-2");
    }
    if (this.foldLevel3Command !== null) {
      this.foldLevel3Command.name = this.t("command.fold-level-3");
    }
    if (this.expandAllTopicsCommand !== null) {
      this.expandAllTopicsCommand.name = this.t("command.expand-all");
    }
    if (this.copyImageCommand !== null) {
      this.copyImageCommand.name = this.t("command.copy-image");
    }
    if (this.exportCommand !== null) {
      this.exportCommand.name = this.t("command.export-map");
    }
    if (this.toggleSplitSyncCommand !== null) {
      this.toggleSplitSyncCommand.name = this.t("command.toggle-split-sync");
    }
    if (this.toggleQuickSlideshowCommand !== null) {
      this.toggleQuickSlideshowCommand.name = this.t(
        "command.toggle-slideshow",
      );
    }
    if (this.shortcutsHelpCommand !== null) {
      this.shortcutsHelpCommand.name = this.t("command.show-shortcuts");
    }
    if (this.extractBranchCommand !== null) {
      this.extractBranchCommand.name = this.t("command.extract-branch");
    }
    if (this.toggleBoundaryGroupCommand !== null) {
      this.toggleBoundaryGroupCommand.name = this.t(
        "command.toggle-boundary-group",
      );
    }
    if (this.toggleBranchSummaryCommand !== null) {
      this.toggleBranchSummaryCommand.name = this.t(
        "command.toggle-branch-summary",
      );
    }
    if (this.createNewMindMapCommand !== null) {
      this.createNewMindMapCommand.name = this.t("command.create-new-mind-map");
    }
    if (this.createFromTemplateCommand !== null) {
      this.createFromTemplateCommand.name = this.t(
        "command.create-from-template",
      );
    }
    this.syncEmptyTabCreateActions();
  }

  private t(
    key: ObMindTranslationKey,
    values?: ObMindTranslationValues,
  ): string {
    return createObMindTranslator(this.settings.language).t(key, values);
  }

  private localizeImportReadFailure(error: unknown): string {
    if (error instanceof MindMapImportError) {
      return this.t(
        `import-error.${error.code}` as ObMindTranslationKey,
      );
    }
    return this.t("notice.import-file-read-failed");
  }

  public async navigateToSource(source: SourceLocation): Promise<void> {
    if (this.unloading) {
      return;
    }

    const file = this.app.vault.getFileByPath(source.path);
    if (file === null || file.extension.toLowerCase() !== "md") {
      new Notice(this.t("notice.source-unavailable"));
      return;
    }

    const existingLeaf = this.findOpenMarkdownLeaf(file.path);
    const leaf = existingLeaf ?? this.app.workspace.getLeaf("tab");
    const position = {
      line: source.line,
      ch: source.ch,
    };

    await leaf.openFile(file, {
      active: true,
      eState: {
        line: source.line,
      },
    });
    if (this.unloading) {
      return;
    }
    await this.app.workspace.revealLeaf(leaf);
    if (this.unloading) {
      return;
    }

    if (!(leaf.view instanceof MarkdownView)) {
      new Notice(this.t("notice.source-open-failed"));
      return;
    }

    leaf.view.editor.setCursor(position);
    leaf.view.editor.scrollIntoView(
      {
        from: position,
        to: position,
      },
      true,
    );
    leaf.view.editor.focus();
  }

  public async openMindMapLink(
    sourcePath: string,
    link: MindMapInlineLink,
  ): Promise<void> {
    if (this.unloading) {
      return;
    }
    if (!isLocalMindMapLinkTarget(link.target)) {
      new Notice(this.t("notice.link-unavailable"));
      return;
    }
    await this.app.workspace.openLinkText(link.target, sourcePath, "tab");
  }

  public async editMindMapNode(
    node: MindMapNodeEditSnapshot,
    newText: string,
  ): Promise<MindMapNodeEditResult> {
    return this.runSourceMutation(() =>
      this.editMindMapNodeNow(node, newText),
    );
  }

  public async toggleMindMapTask(
    node: MindMapNodeEditSnapshot,
  ): Promise<MindMapNodeEditResult> {
    return this.runSourceMutation(async () => {
      if (this.unloading) {
        throw new Error("MindBraid is unloading.");
      }
      const file = this.app.vault.getFileByPath(node.source.path);
      if (file === null || file.extension.toLowerCase() !== "md") {
        throw new ObMindLocalizedError("notice.source-unavailable");
      }
      const applied = await this.applyPlannedSourceMutationNow(
        file,
        "obmind-task-toggle",
        (content) =>
          planNodeTaskToggleInContent({
            node,
            content,
          }),
        false,
      );
      const toggled = findMindMapNodeAtLine(
        applied.document.root,
        applied.plan.sourceLine,
      );
      if (toggled === null || toggled.kind !== "list") {
        throw new ObMindLocalizedError("error.verification-failed");
      }
      this.recordContentMutation({
        path: file.path,
        beforeContent: applied.beforeContent,
        afterContent: applied.updatedContent,
        beforeDocument: parseMarkdown(
          applied.beforeContent,
          file.path,
          file.basename,
        ),
        beforeNodeId: node.id,
        afterDocument: applied.document,
        afterNodeId: toggled.id,
        label:
          applied.plan.nextTaskState === "checked"
            ? this.t("history.complete-task")
            : this.t("history.reopen-task"),
      });
      return {
        document: applied.document,
        nodeId: toggled.id,
      };
    });
  }

  public async updateMindMapNodeBodyNote(
    node: MindMapNodeEditSnapshot,
    noteText: string,
  ): Promise<MindMapNodeEditResult> {
    return this.runSourceMutation(async () => {
      if (this.unloading) {
        throw new Error("MindBraid is unloading.");
      }
      const file = this.app.vault.getFileByPath(node.source.path);
      if (file === null || file.extension.toLowerCase() !== "md") {
        throw new ObMindLocalizedError("notice.source-unavailable");
      }
      const applied = await this.applyPlannedSourceMutationNow(
        file,
        "obmind-body-note-edit",
        (content) =>
          planNodeBodyNoteUpdateInContent({
            node,
            content,
            noteText,
          }),
        false,
      );
      const updatedNode =
        node.kind === "root"
          ? applied.document.root
          : findMindMapNodeAtLine(
              applied.document.root,
              applied.plan.sourceLine,
            );
      const nextNodeId = updatedNode?.id ?? applied.document.root.id;
      if (applied.plan.changed) {
        this.recordContentMutation({
          path: file.path,
          beforeContent: applied.beforeContent,
          afterContent: applied.updatedContent,
          beforeDocument: parseMarkdown(
            applied.beforeContent,
            file.path,
            file.basename,
          ),
          beforeNodeId: node.id,
          afterDocument: applied.document,
          afterNodeId: nextNodeId,
          label: this.t("history.edit-body-note"),
        });
      }
      return {
        document: applied.document,
        nodeId: nextNodeId,
      };
    });
  }

  public async convertMindMapNodes(
    document: MindMapDocument,
    nodeIds: readonly string[],
    targetKind: NodeConvertTargetKind,
    sourceRevision: string,
  ): Promise<MindMapTopicCommandResult> {
    return this.runSourceMutation(async () => {
      if (this.unloading) {
        throw new Error("MindBraid is unloading.");
      }
      if (document.sourceRevision !== sourceRevision) {
        throw new ObMindLocalizedError("error.stale-source");
      }
      const file = this.app.vault.getFileByPath(document.root.source.path);
      if (file === null || file.extension.toLowerCase() !== "md") {
        throw new ObMindLocalizedError("notice.source-unavailable");
      }
      const applied = await this.applyPlannedSourceMutationNow(
        file,
        "obmind-node-convert",
        (content) =>
          planNodeKindConvertInContent({
            document,
            content,
            sourceRevision,
            nodeIds,
            targetKind,
          }),
        false,
      );
      const selectedNodes = applied.plan.sourceLines
        .map((line) => findMindMapNodeAtLine(applied.document.root, line))
        .filter((item): item is MindMapNode => item !== null);
      const selectedIds =
        selectedNodes.length > 0
          ? selectedNodes.map((item) => item.id)
          : [applied.document.root.id];
      const primaryId = selectedIds[0] ?? null;
      if (applied.plan.changed) {
        this.recordContentMutation({
          path: file.path,
          beforeContent: applied.beforeContent,
          afterContent: applied.updatedContent,
          beforeDocument: document,
          beforeNodeId: nodeIds[0] ?? null,
          afterDocument: applied.document,
          afterNodeId: primaryId,
          label: this.t("history.convert-topic"),
        });
      }
      return createTopicCommandResult(
        applied.document,
        selectedIds,
        primaryId,
        applied.plan.changed,
      );
    });
  }

  public async dropExternalTextOntoNode(
    document: MindMapDocument,
    node: MindMapNodeEditSnapshot,
    droppedText: string,
    obsidianUri?: string,
  ): Promise<MindMapTopicCommandResult> {
    const resolvedText = resolveExternalDropTopicText({
      droppedText,
      ...(obsidianUri !== undefined ? { obsidianUri } : {}),
    });
    if (resolvedText === null) {
      return createTopicCommandResult(document, [node.id], node.id, false);
    }
    return this.runSourceMutation(async () => {
      if (this.unloading) {
        throw new Error("MindBraid is unloading.");
      }
      if (
        document.root.source.path !== node.source.path ||
        document.sourceRevision !== node.sourceRevision
      ) {
        throw new ObMindLocalizedError("error.stale-source");
      }
      const file = this.app.vault.getFileByPath(node.source.path);
      if (file === null || file.extension.toLowerCase() !== "md") {
        throw new ObMindLocalizedError("notice.source-unavailable");
      }
      const applied = await this.applyPlannedSourceMutationNow(
        file,
        "obmind-external-drop",
        (content) => {
          const insertionPlan = planNodeInsertionInContent({
            document,
            content,
            targetNodeId: node.id,
            sourceRevision: node.sourceRevision,
            createKind: "child",
            text: resolvedText,
          });
          return {
            updatedContent: insertionPlan.updatedContent,
            replacementStartOffset: insertionPlan.insertionOffset,
            replacementEndOffset: insertionPlan.insertionOffset,
            replacementText: insertionPlan.insertionText,
            insertionPlan,
          };
        },
        false,
      );
      const insertedNode = findCreatedMindMapNode(
        applied.updatedContent,
        file,
        applied.plan.insertionPlan,
      );
      this.recordContentMutation({
        path: file.path,
        beforeContent: applied.beforeContent,
        afterContent: applied.updatedContent,
        beforeDocument: document,
        beforeNodeId: node.id,
        afterDocument: applied.document,
        afterNodeId: insertedNode.id,
        label: this.t("history.drop-external-topic"),
      });
      return createTopicCommandResult(
        applied.document,
        [insertedNode.id],
        insertedNode.id,
        true,
      );
    });
  }

  public async extractBranchToNewNote(
    document: MindMapDocument,
    nodeId: string,
    sourceRevision: string,
  ): Promise<MindMapTopicCommandResult> {
    return this.runSourceMutation(async () => {
      if (this.unloading) {
        throw new Error("MindBraid is unloading.");
      }
      if (document.sourceRevision !== sourceRevision) {
        throw new ObMindLocalizedError("error.stale-source");
      }
      const file = this.app.vault.getFileByPath(document.root.source.path);
      if (file === null || file.extension.toLowerCase() !== "md") {
        throw new ObMindLocalizedError("notice.source-unavailable");
      }

      const folderPath =
        file.parent !== null &&
        file.parent.path.length > 0 &&
        file.parent.path !== "/"
          ? file.parent.path
          : "";
      const openLeaf = this.findOpenMarkdownLeaf(file.path);
      const initialContent =
        openLeaf?.view instanceof MarkdownView
          ? openLeaf.view.editor.getValue()
          : await this.app.vault.read(file);
      const previewPlan = planBranchExtractionInContent({
        document,
        content: initialContent,
        sourceRevision,
        nodeId,
      });
      const baseTitle = sanitizeExtractedNoteTitle(previewPlan.suggestedNoteTitle);
      const { candidateName, path: targetPath } = allocateUniqueMarkdownNotePath(
        this.app.vault,
        folderPath,
        baseTitle,
      );

      const finalPlan = planBranchExtractionInContent({
        document,
        content: initialContent,
        sourceRevision,
        nodeId,
        linkTarget: candidateName,
      });
      const extracted = await this.app.vault.create(
        targetPath,
        finalPlan.extractedNoteContent,
      );

      let sourceWritten = false;
      let applied: AppliedSourceMutation<BranchExtractionPlan>;
      try {
        applied = await this.applyPlannedSourceMutationNow(
          file,
          "obmind-branch-extract",
          (content) =>
            planBranchExtractionInContent({
              document,
              content,
              sourceRevision,
              nodeId,
              linkTarget: candidateName,
            }),
          false,
          () => {
            sourceWritten = true;
          },
        );
      } catch (error: unknown) {
        if (!sourceWritten) {
          try {
            const currentSource = await this.readCurrentContent(file);
            const targetContent = await this.app.vault.read(extracted);
            if (
              !currentSource.includes(`[[${candidateName}`) &&
              this.app.vault.getFileByPath(targetPath) === extracted &&
              this.findOpenMarkdownLeaf(targetPath) === null &&
              targetContent === finalPlan.extractedNoteContent
            ) {
              await this.app.fileManager.trashFile(extracted);
            } else {
              new Notice(this.t("notice.branch-extraction-kept-note", {
                path: extracted.path,
              }));
            }
          } catch {
            new Notice(this.t("notice.branch-extraction-kept-note", {
              path: extracted.path,
            }));
          }
        }
        throw error;
      }
      const replacementNode =
        findMindMapNodeAtLine(applied.document.root, applied.plan.nodeLine) ??
        applied.document.root;
      this.recordContentMutation({
        path: file.path,
        beforeContent: applied.beforeContent,
        afterContent: applied.updatedContent,
        beforeDocument: document,
        beforeNodeId: nodeId,
        afterDocument: applied.document,
        afterNodeId: replacementNode.id,
        label: this.t("history.extract-branch"),
      });
      new Notice(this.t("notice.branch-extracted", { path: targetPath }));
      return createTopicCommandResult(
        applied.document,
        [replacementNode.id],
        replacementNode.id,
        true,
      );
    });
  }

  private async editMindMapNodeNow(
    node: MindMapNodeEditSnapshot,
    newText: string,
  ): Promise<MindMapNodeEditResult> {
    if (this.unloading) {
      throw new Error("MindBraid is unloading.");
    }

    const file = this.app.vault.getFileByPath(node.source.path);
    if (file === null || file.extension.toLowerCase() !== "md") {
      throw new ObMindLocalizedError("notice.source-unavailable");
    }

    if (node.kind === "root") {
      return this.renameRootNode(file, node, newText);
    }

    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    if (openLeaf?.view instanceof MarkdownView) {
      const editor = openLeaf.view.editor;
      const currentContent = editor.getValue();
      const currentLine = editor.getLine(node.source.line);
      const plan = planNodeTextEditInContent(
        node,
        currentContent,
        newText,
      );
      if (plan.replacementLine === currentLine) {
        return createNodeEditResult(currentContent, file, node);
      }

      editor.replaceRange(
        plan.replacementLine,
        {
          line: node.source.line,
          ch: 0,
        },
        {
          line: node.source.line,
          ch: currentLine.length,
        },
        "obmind-node-edit",
      );
      const updatedContent = editor.getValue();
      if (updatedContent !== plan.updatedContent) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      this.controller.commitContent(
        createSourceDescriptor(file),
        updatedContent,
      );
      const result = createNodeEditResult(updatedContent, file, node);
      this.recordContentMutation({
        path: file.path,
        beforeContent: currentContent,
        afterContent: updatedContent,
        beforeDocument: parseMarkdown(
          currentContent,
          file.path,
          file.basename,
        ),
        beforeNodeId: node.id,
        afterDocument: result.document,
        afterNodeId: result.nodeId,
        label: this.t("history.edit-topic"),
      });
      return result;
    }

    let beforeContent: string | null = null;
    const updatedContent = await this.app.vault.process(
      file,
      (currentContent) => {
        const plan = planNodeTextEditInContent(
          node,
          currentContent,
          newText,
        );
        beforeContent = currentContent;
        return plan.updatedContent;
      },
    );
    await this.commitProcessedContentIfCurrent(file, updatedContent);
    if (beforeContent === null) {
      throw new ObMindLocalizedError("error.source-update-failed");
    }
    const result = createNodeEditResult(updatedContent, file, node);
    this.recordContentMutation({
      path: file.path,
      beforeContent,
      afterContent: updatedContent,
      beforeDocument: parseMarkdown(
        beforeContent,
        file.path,
        file.basename,
      ),
      beforeNodeId: node.id,
      afterDocument: result.document,
      afterNodeId: result.nodeId,
      label: this.t("history.edit-topic"),
    });
    return result;
  }

  public async createMindMapNode(
    document: MindMapDocument,
    node: MindMapNodeEditSnapshot,
    createKind: NodeCreateKind,
  ): Promise<MindMapNodeCreationResult> {
    return this.runSourceMutation(() =>
      this.createMindMapNodeNow(document, node, createKind),
    );
  }

  private async createMindMapNodeNow(
    document: MindMapDocument,
    node: MindMapNodeEditSnapshot,
    createKind: NodeCreateKind,
  ): Promise<MindMapNodeCreationResult> {
    if (this.unloading) {
      throw new Error("MindBraid is unloading.");
    }
    if (
      document.root.source.path !== node.source.path ||
      document.sourceRevision !== node.sourceRevision
    ) {
      throw new ObMindLocalizedError("error.stale-source");
    }

    const file = this.app.vault.getFileByPath(node.source.path);
    if (file === null || file.extension.toLowerCase() !== "md") {
      throw new ObMindLocalizedError("notice.source-unavailable");
    }

    let plan: NodeInsertionPlan;
    let updatedContent: string;
    let beforeContent: string | null = null;
    let usedOpenEditor = false;
    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    if (openLeaf?.view instanceof MarkdownView) {
      usedOpenEditor = true;
      const editor = openLeaf.view.editor;
      const currentContent = editor.getValue();
      beforeContent = currentContent;
      plan = planNodeInsertionInContent({
        document,
        content: currentContent,
        targetNodeId: node.id,
        sourceRevision: node.sourceRevision,
        createKind,
      });
      const position = editor.offsetToPos(plan.insertionOffset);
      editor.replaceRange(
        plan.insertionText,
        position,
        position,
        "obmind-node-create",
      );
      updatedContent = editor.getValue();
      if (updatedContent !== plan.updatedContent) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      this.prepareMindMapViewsForStructuralSourceChange(file.path);
    } else {
      let processedPlan: NodeInsertionPlan | null = null;
      updatedContent = await this.app.vault.process(
        file,
        (currentContent) => {
          const nextPlan = planNodeInsertionInContent({
            document,
            content: currentContent,
            targetNodeId: node.id,
            sourceRevision: node.sourceRevision,
            createKind,
          });
          processedPlan = nextPlan;
          beforeContent = currentContent;
          return nextPlan.updatedContent;
        },
      );
      if (processedPlan === null) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      plan = processedPlan;
      this.prepareMindMapViewsForStructuralSourceChange(file.path);
    }

    const created = findCreatedMindMapNode(
      updatedContent,
      file,
      plan,
    );
    if (!this.unloading && this.mindMapController !== null) {
      if (usedOpenEditor) {
        this.controller.commitContent(
          createSourceDescriptor(file),
          updatedContent,
        );
      } else {
        await this.commitProcessedContentIfCurrent(
          file,
          updatedContent,
        );
      }
    }
    if (beforeContent === null) {
      throw new ObMindLocalizedError("error.source-update-failed");
    }
    const createdDocument = parseMarkdown(
      updatedContent,
      file.path,
      file.basename,
    );
    this.recordContentMutation({
      path: file.path,
      beforeContent,
      afterContent: updatedContent,
      beforeDocument: document,
      beforeNodeId: node.id,
      afterDocument: createdDocument,
      afterNodeId: created.id,
      label:
        createKind === "child"
          ? this.t("history.add-child-topic")
          : this.t("history.add-sibling-topic"),
    });

    return {
      nodeId: created.id,
      source: created.source,
    };
  }

  public async moveMindMapNode(
    document: MindMapDocument,
    sourceNode: MindMapNodeEditSnapshot,
    targetNode: MindMapNodeEditSnapshot,
    placement: NodeMovePlacement,
  ): Promise<MindMapNodeMoveResult> {
    return this.runSourceMutation(() =>
      this.moveMindMapNodeNow(
        document,
        sourceNode,
        targetNode,
        placement,
      ),
    );
  }

  private async moveMindMapNodeNow(
    document: MindMapDocument,
    sourceNode: MindMapNodeEditSnapshot,
    targetNode: MindMapNodeEditSnapshot,
    placement: NodeMovePlacement,
  ): Promise<MindMapNodeMoveResult> {
    if (this.unloading) {
      throw new Error("MindBraid is unloading.");
    }
    if (
      sourceNode.kind === "root" ||
      document.root.source.path !== sourceNode.source.path ||
      sourceNode.source.path !== targetNode.source.path ||
      document.sourceRevision !== sourceNode.sourceRevision ||
      document.sourceRevision !== targetNode.sourceRevision
    ) {
      throw new ObMindLocalizedError("error.stale-source");
    }

    const file = this.app.vault.getFileByPath(sourceNode.source.path);
    if (file === null || file.extension.toLowerCase() !== "md") {
      throw new ObMindLocalizedError("notice.source-unavailable");
    }

    let plan: NodeMovePlan;
    let updatedContent: string;
    let beforeContent: string | null = null;
    let usedOpenEditor = false;
    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    if (openLeaf?.view instanceof MarkdownView) {
      usedOpenEditor = true;
      const editor = openLeaf.view.editor;
      const currentContent = editor.getValue();
      beforeContent = currentContent;
      plan = planNodeMoveInContent({
        document,
        content: currentContent,
        sourceRevision: sourceNode.sourceRevision,
        sourceNodeId: sourceNode.id,
        targetNodeId: targetNode.id,
        placement,
      });
      if (plan.changed) {
        editor.replaceRange(
          plan.replacementText,
          editor.offsetToPos(plan.replacementStartOffset),
          editor.offsetToPos(plan.replacementEndOffset),
          "obmind-node-move",
        );
      }
      updatedContent = editor.getValue();
      if (updatedContent !== plan.updatedContent) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      if (plan.changed) {
        this.prepareMindMapViewsForStructuralSourceChange(file.path);
      }
    } else {
      let processedPlan: NodeMovePlan | null = null;
      updatedContent = await this.app.vault.process(
        file,
        (currentContent) => {
          const nextPlan = planNodeMoveInContent({
            document,
            content: currentContent,
            sourceRevision: sourceNode.sourceRevision,
            sourceNodeId: sourceNode.id,
            targetNodeId: targetNode.id,
            placement,
          });
          processedPlan = nextPlan;
          beforeContent = currentContent;
          return nextPlan.updatedContent;
        },
      );
      if (processedPlan === null) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      plan = processedPlan;
      if (plan.changed) {
        this.prepareMindMapViewsForStructuralSourceChange(file.path);
      }
    }

    const moved = findMovedMindMapNode(
      updatedContent,
      file,
      sourceNode,
      plan,
    );
    if (!this.unloading && this.mindMapController !== null && plan.changed) {
      if (usedOpenEditor) {
        this.controller.commitContent(
          createSourceDescriptor(file),
          updatedContent,
        );
      } else {
        await this.commitProcessedContentIfCurrent(file, updatedContent);
      }
    }
    if (plan.changed) {
      if (beforeContent === null) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      const movedDocument = parseMarkdown(
        updatedContent,
        file.path,
        file.basename,
      );
      this.recordContentMutation({
        path: file.path,
        beforeContent,
        afterContent: updatedContent,
        beforeDocument: document,
        beforeNodeId: sourceNode.id,
        afterDocument: movedDocument,
        afterNodeId: moved.id,
        label: this.t("history.move-topic"),
      });
    }

    return {
      nodeId: moved.id,
      source: moved.source,
      changed: plan.changed,
    };
  }

  public async executeMindMapTopicCommand(
    document: MindMapDocument,
    request: MindMapTopicCommandRequest,
  ): Promise<MindMapTopicCommandResult> {
    return this.runSourceMutation(() =>
      this.executeMindMapTopicCommandNow(document, request),
    );
  }

  private async executeMindMapTopicCommandNow(
    document: MindMapDocument,
    request: MindMapTopicCommandRequest,
  ): Promise<MindMapTopicCommandResult> {
    if (this.unloading) {
      throw new Error("MindBraid is unloading.");
    }
    if (
      document.sourceRevision !== request.sourceRevision ||
      document.root.source.path.length === 0
    ) {
      throw new ObMindLocalizedError("error.stale-source");
    }

    const file = this.app.vault.getFileByPath(document.root.source.path);
    if (file === null || file.extension.toLowerCase() !== "md") {
      throw new ObMindLocalizedError("notice.source-unavailable");
    }

    const selectedNodeIds = uniqueExistingNodeIds(
      document,
      request.nodeIds,
    );
    const primaryNodeId =
      request.primaryNodeId !== null &&
      selectedNodeIds.includes(request.primaryNodeId)
        ? request.primaryNodeId
        : (selectedNodeIds[0] ?? null);

    switch (request.command) {
      case "copy": {
        const currentContent = await this.readCurrentContent(file);
        const payload = createNodeClipboardPayload({
          document,
          content: currentContent,
          sourceRevision: request.sourceRevision,
          nodeIds: selectedNodeIds,
        });
        this.nodeClipboard = payload;
        this.writePlainMarkdownClipboard(payload.markdown);
        this.refreshMindMapViews();
        return createTopicCommandResult(
          document,
          selectedNodeIds,
          primaryNodeId,
          false,
        );
      }
      case "cut": {
        const currentContent = await this.readCurrentContent(file);
        const payload = createNodeClipboardPayload({
          document,
          content: currentContent,
          sourceRevision: request.sourceRevision,
          nodeIds: selectedNodeIds,
        });
        const fallbackLocator = createDeleteFallbackLocator(
          document,
          selectedNodeIds,
          primaryNodeId,
        );
        const applied = await this.applyPlannedSourceMutationNow(
          file,
          "obmind-node-cut",
          (content) =>
            planNodeDeletionInContent({
              document,
              content,
              sourceRevision: request.sourceRevision,
              nodeIds: selectedNodeIds,
              mode: "subtree",
            }),
        );
        this.nodeClipboard = payload;
        this.writePlainMarkdownClipboard(payload.markdown);
        this.refreshMindMapViews();
        return this.finishRecordedTopicMutation({
          file,
          applied,
          beforeDocument: document,
          beforeNodeId: primaryNodeId,
          afterNodeId: resolveLocatorId(
            applied.document,
            fallbackLocator,
          ),
          label: this.t("history.cut-topic"),
        });
      }
      case "delete-branch":
      case "delete-single": {
        const fallbackLocator = createDeleteFallbackLocator(
          document,
          selectedNodeIds,
          primaryNodeId,
        );
        const applied = await this.applyPlannedSourceMutationNow(
          file,
          request.command === "delete-branch"
            ? "obmind-node-delete"
            : "obmind-node-delete-promote",
          (content) =>
            planNodeDeletionInContent({
              document,
              content,
              sourceRevision: request.sourceRevision,
              nodeIds: selectedNodeIds,
              mode:
                request.command === "delete-branch"
                  ? "subtree"
                  : "promote-children",
            }),
        );
        return this.finishRecordedTopicMutation({
          file,
          applied,
          beforeDocument: document,
          beforeNodeId: primaryNodeId,
          afterNodeId: resolveLocatorId(
            applied.document,
            fallbackLocator,
          ),
          label:
            request.command === "delete-branch"
              ? this.t("history.delete-branch")
              : this.t("history.delete-topic"),
        });
      }
      case "paste-child":
      case "paste-sibling": {
        if (primaryNodeId === null) {
          throw new ObMindLocalizedError("error.paste-target-required");
        }
        const payload =
          this.nodeClipboard ??
          (await this.readExternalPasteClipboardPayload(file.path));
        const applied = await this.applyPlannedSourceMutationNow(
          file,
          "obmind-node-paste",
          (content) =>
            planNodePasteInContent({
              document,
              content,
              sourceRevision: request.sourceRevision,
              targetNodeId: primaryNodeId,
              placement:
                request.command === "paste-child"
                  ? "child"
                  : "sibling",
              payload,
            }),
        );
        const pastedNodeIds = applied.plan.insertedRootLines
          .map((line) =>
            findMindMapNodeAtLine(applied.document.root, line),
          )
          .filter(
            (node): node is Exclude<MindMapNode, { readonly kind: "root" }> =>
              node !== null && node.kind !== "root",
          )
          .map((node) => node.id);
        const pastedPrimaryNodeId = pastedNodeIds[0] ?? null;
        this.recordContentMutation({
          path: file.path,
          beforeContent: applied.beforeContent,
          afterContent: applied.updatedContent,
          beforeDocument: document,
          beforeNodeId: primaryNodeId,
          afterDocument: applied.document,
          afterNodeId: pastedPrimaryNodeId,
          label: this.t("history.paste-topic"),
        });
        return {
          changed: true,
          document: applied.document,
          selectedNodeIds:
            pastedNodeIds.length > 0
              ? pastedNodeIds
              : [applied.document.root.id],
          primaryNodeId:
            pastedPrimaryNodeId ?? applied.document.root.id,
          beginEditNodeId: null,
        };
      }
      case "create-parent": {
        if (primaryNodeId === null) {
          throw new ObMindLocalizedError("error.topic-selection-required");
        }
        const applied = await this.applyPlannedSourceMutationNow(
          file,
          "obmind-node-create-parent",
          (content) =>
            planNodeParentInsertionInContent({
              document,
              content,
              sourceRevision: request.sourceRevision,
              targetNodeId: primaryNodeId,
            }),
        );
        const parent = findMindMapNodeAtLine(
          applied.document.root,
          applied.plan.parentSourceLine,
        );
        if (parent === null || parent.kind === "root") {
          throw new ObMindLocalizedError("error.verification-failed");
        }
        this.recordContentMutation({
          path: file.path,
          beforeContent: applied.beforeContent,
          afterContent: applied.updatedContent,
          beforeDocument: document,
          beforeNodeId: primaryNodeId,
          afterDocument: applied.document,
          afterNodeId: parent.id,
          label: this.t("history.insert-parent-topic"),
        });
        return {
          changed: true,
          document: applied.document,
          selectedNodeIds: [parent.id],
          primaryNodeId: parent.id,
          beginEditNodeId: parent.id,
        };
      }
      case "outdent": {
        if (primaryNodeId === null) {
          throw new ObMindLocalizedError("error.topic-selection-required");
        }
        const index = indexMindMapNodes(document.root);
        const source = index.get(primaryNodeId);
        const parent =
          source?.parent === null || source?.parent === undefined
            ? null
            : index.get(source.parent.id);
        if (
          source === undefined ||
          source.node.kind === "root" ||
          parent === undefined ||
          parent === null ||
          parent.node.kind === "root"
        ) {
          throw new ObMindLocalizedError("error.outdent-outermost");
        }
        const applied = await this.applyPlannedSourceMutationNow(
          file,
          "obmind-node-outdent",
          (content) =>
            planNodeMoveInContent({
              document,
              content,
              sourceRevision: request.sourceRevision,
              sourceNodeId: primaryNodeId,
              targetNodeId: parent.node.id,
              placement: "after",
            }),
        );
        const moved = findMindMapNodeAtLine(
          applied.document.root,
          applied.plan.movedSourceLine,
        );
        if (moved === null || moved.kind === "root") {
          throw new ObMindLocalizedError("error.verification-failed");
        }
        this.recordContentMutation({
          path: file.path,
          beforeContent: applied.beforeContent,
          afterContent: applied.updatedContent,
          beforeDocument: document,
          beforeNodeId: primaryNodeId,
          afterDocument: applied.document,
          afterNodeId: moved.id,
          label: this.t("history.outdent-topic"),
        });
        return createTopicCommandResult(
          applied.document,
          [moved.id],
          moved.id,
          true,
        );
      }
      case "undo":
        return this.applyUnifiedHistoryOperation(
          file,
          document,
          "undo",
          selectedNodeIds,
          primaryNodeId,
        );
      case "redo":
        return this.applyUnifiedHistoryOperation(
          file,
          document,
          "redo",
          selectedNodeIds,
          primaryNodeId,
        );
    }
  }

  private async applyPlannedSourceMutationNow<
    TPlan extends ContiguousSourceMutationPlan,
  >(
    file: TFile,
    origin: string,
    createPlan: (content: string) => TPlan,
    structural = true,
    onSourceWritten?: () => void,
  ): Promise<AppliedSourceMutation<TPlan>> {
    let beforeContent: string;
    let plan: TPlan;
    let updatedContent: string;
    let usedOpenEditor = false;
    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    if (openLeaf?.view instanceof MarkdownView) {
      usedOpenEditor = true;
      const editor = openLeaf.view.editor;
      beforeContent = editor.getValue();
      plan = createPlan(beforeContent);
      if (plan.updatedContent !== beforeContent) {
        editor.replaceRange(
          plan.replacementText,
          editor.offsetToPos(plan.replacementStartOffset),
          editor.offsetToPos(plan.replacementEndOffset),
          origin,
        );
        onSourceWritten?.();
      }
      updatedContent = editor.getValue();
      if (updatedContent !== plan.updatedContent) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
    } else {
      let processedPlan: TPlan | null = null;
      let processedBeforeContent: string | null = null;
      updatedContent = await this.app.vault.process(
        file,
        (currentContent) => {
          const nextPlan = createPlan(currentContent);
          processedBeforeContent = currentContent;
          processedPlan = nextPlan;
          return nextPlan.updatedContent;
        },
      );
      onSourceWritten?.();
      if (processedPlan === null || processedBeforeContent === null) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      plan = processedPlan;
      beforeContent = processedBeforeContent;
    }

    const changed = updatedContent !== beforeContent;
    if (changed) {
      if (structural) {
        this.prepareMindMapViewsForStructuralSourceChange(file.path);
      }
      if (!this.unloading && this.mindMapController !== null) {
        if (usedOpenEditor) {
          this.controller.commitContent(
            createSourceDescriptor(file),
            updatedContent,
          );
        } else {
          await this.commitProcessedContentIfCurrent(
            file,
            updatedContent,
          );
        }
      }
    }

    return {
      beforeContent,
      document: parseMarkdown(
        updatedContent,
        file.path,
        file.basename,
      ),
      plan,
      updatedContent,
    };
  }

  private async applyUnifiedHistoryOperation(
    file: TFile,
    document: MindMapDocument,
    direction: MindMapMutationHistoryDirection,
    selectedNodeIds: readonly string[],
    primaryNodeId: string | null,
  ): Promise<MindMapTopicCommandResult> {
    const currentContent = await this.readCurrentContent(file);
    const currentDocument = parseMarkdown(
      currentContent,
      file.path,
      file.basename,
    );
    const hasSource =
      this.mutationHistories
        .get(file.path)
        ?.peek(direction, {
          path: file.path,
          content: currentContent,
          revision: currentDocument.sourceRevision,
        }) != null;
    const presentationAvailability =
      this.presentationHistories.get(file.path)?.getAvailability() ?? null;
    const hasPresentation =
      direction === "undo"
        ? presentationAvailability?.hasUndoEntry === true
        : presentationAvailability?.hasRedoEntry === true;
    const domain = this.historyTimeline.resolve(file.path, direction, {
      hasSource,
      hasPresentation,
    });
    if (domain === "presentation") {
      const restored = await this.restoreMindMapDocumentPresentation(
        document,
        direction,
      );
      if (restored) {
        return createTopicCommandResult(
          document,
          selectedNodeIds,
          primaryNodeId,
          false,
        );
      }
      if (hasSource) {
        return this.applyHistoryOperation(file, direction);
      }
      throw new ObMindLocalizedError(
        direction === "undo"
          ? "notice.undo-unavailable"
          : "notice.redo-unavailable",
      );
    }
    return this.applyHistoryOperation(file, direction);
  }

  private async applyHistoryOperation(
    file: TFile,
    direction: MindMapMutationHistoryDirection,
  ): Promise<MindMapTopicCommandResult> {
    const currentContent = await this.readCurrentContent(file);
    const history = this.mutationHistories.get(file.path);
    const operation = history?.peek(direction, {
      path: file.path,
      content: currentContent,
      revision: parseMarkdown(
        currentContent,
        file.path,
        file.basename,
      ).sourceRevision,
    });
    if (history === undefined || operation === null || operation === undefined) {
      throw new ObMindLocalizedError(
        direction === "undo"
          ? "notice.undo-unavailable"
          : "notice.redo-unavailable",
      );
    }

    const appliedContent = await this.applyExactSourceReplacementNow(
      file,
      operation.expected.content,
      operation.replacement.content,
      `obmind-${direction}`,
    );
    const document = parseMarkdown(
      appliedContent,
      file.path,
      file.basename,
    );
    history.commit(operation, {
      path: file.path,
      content: appliedContent,
      revision: document.sourceRevision,
    });
    this.historyTimeline.consume(file.path, "source", direction);
    this.refreshMindMapViews();
    const selected =
      operation.selection === null
        ? document.root
        : (resolveMindMapNodeLocator(
            document,
            operation.selection,
          ) ?? document.root);
    return createTopicCommandResult(
      document,
      [selected.id],
      selected.id,
      true,
    );
  }

  private async applyExactSourceReplacementNow(
    file: TFile,
    expectedContent: string,
    replacementContent: string,
    origin: string,
  ): Promise<string> {
    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    let updatedContent: string;
    if (openLeaf?.view instanceof MarkdownView) {
      const editor = openLeaf.view.editor;
      const currentContent = editor.getValue();
      if (currentContent !== expectedContent) {
        throw new ObMindLocalizedError("error.history-stale");
      }
      editor.replaceRange(
        replacementContent,
        { line: 0, ch: 0 },
        editor.offsetToPos(currentContent.length),
        origin,
      );
      updatedContent = editor.getValue();
      if (updatedContent !== replacementContent) {
        throw new ObMindLocalizedError("error.source-update-failed");
      }
      this.prepareMindMapViewsForStructuralSourceChange(file.path);
      if (!this.unloading && this.mindMapController !== null) {
        this.controller.commitContent(
          createSourceDescriptor(file),
          updatedContent,
        );
      }
    } else {
      updatedContent = await this.app.vault.process(
        file,
        (currentContent) => {
          if (currentContent !== expectedContent) {
            throw new ObMindLocalizedError("error.history-stale");
          }
          return replacementContent;
        },
      );
      this.prepareMindMapViewsForStructuralSourceChange(file.path);
      await this.commitProcessedContentIfCurrent(file, updatedContent);
    }
    return updatedContent;
  }

  private finishRecordedTopicMutation<
    TPlan extends ContiguousSourceMutationPlan,
  >(request: {
    readonly file: TFile;
    readonly applied: AppliedSourceMutation<TPlan>;
    readonly beforeDocument: MindMapDocument;
    readonly beforeNodeId: string | null;
    readonly afterNodeId: string | null;
    readonly label: string;
  }): MindMapTopicCommandResult {
    const selectedNodeId =
      request.afterNodeId ?? request.applied.document.root.id;
    this.recordContentMutation({
      path: request.file.path,
      beforeContent: request.applied.beforeContent,
      afterContent: request.applied.updatedContent,
      beforeDocument: request.beforeDocument,
      beforeNodeId: request.beforeNodeId,
      afterDocument: request.applied.document,
      afterNodeId: selectedNodeId,
      label: request.label,
    });
    return createTopicCommandResult(
      request.applied.document,
      [selectedNodeId],
      selectedNodeId,
      true,
    );
  }

  private recordContentMutation(
    request: RecordContentMutationRequest,
  ): void {
    if (request.beforeContent === request.afterContent) {
      return;
    }
    const beforeSelection =
      request.beforeNodeId === null
        ? null
        : createMindMapNodeLocator(
            request.beforeDocument,
            request.beforeNodeId,
          );
    const afterSelection =
      request.afterNodeId === null
        ? null
        : createMindMapNodeLocator(
            request.afterDocument,
            request.afterNodeId,
          );
    const history = this.mutationHistories.getOrCreate(request.path);
    history.push({
      path: request.path,
      before: createMindMapMutationHistoryState(
        request.beforeContent,
        beforeSelection,
      ),
      after: createMindMapMutationHistoryState(
        request.afterContent,
        afterSelection,
      ),
      label: request.label,
    });
    this.historyTimeline.record(request.path, "source");
    this.refreshMindMapViews();
  }

  private runSourceMutation<T>(task: () => Promise<T>): Promise<T> {
    return this.sourceMutationQueue.run(task).catch((error: unknown) => {
      if (
        this.unloading &&
        error instanceof ExclusiveTaskQueueClosedError
      ) {
        throw new Error("MindBraid is unloading.");
      }
      throw error;
    });
  }

  private writePlainMarkdownClipboard(markdown: string): void {
    const clipboard =
      window.activeWindow.navigator.clipboard;
    if (clipboard === undefined) {
      return;
    }
    void clipboard.writeText(markdown).catch(() => {
      // The versioned in-memory clipboard remains authoritative when the
      // operating system denies browser clipboard access.
    });
  }

  private prepareMindMapViewsForStructuralSourceChange(
    path: string,
  ): void {
    for (const view of this.liveViews) {
      view.prepareForStructuralSourceChange(path);
    }
  }

  private async commitProcessedContentIfCurrent(
    file: TFile,
    updatedContent: string,
  ): Promise<void> {
    if (this.unloading || this.mindMapController === null) {
      return;
    }

    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    const latestContent =
      openLeaf?.view instanceof MarkdownView
        ? openLeaf.view.editor.getValue()
        : await this.app.vault.cachedRead(file);
    if (this.unloading || this.mindMapController === null) {
      return;
    }

    const source = createSourceDescriptor(file);
    if (latestContent !== updatedContent) {
      this.controller.commitContent(source, latestContent);
      // `Vault.process` already committed `updatedContent` atomically. An
      // editor can become authoritative immediately afterwards; publish that
      // newer buffer without converting the completed write into a false
      // failure. Any recorded history entry remains exact and therefore
      // safely rejects if the newer buffer made it stale.
      return;
    }

    this.controller.commitContent(source, updatedContent);
  }

  private async renameRootNode(
    file: TFile,
    node: Extract<MindMapNodeEditSnapshot, { readonly kind: "root" }>,
    newText: string,
  ): Promise<MindMapNodeEditResult> {
    if (file.basename !== node.text) {
      throw new ObMindLocalizedError("error.rename-stale");
    }

    const basename = normalizeRootNodeName(newText);
    if (basename === file.basename) {
      const content = await this.readCurrentContent(file);
      return createNodeEditResult(content, file, node);
    }

    const parentPath = file.parent?.path;
    const newPath = normalizePath(
      parentPath === undefined ||
        parentPath.length === 0 ||
        parentPath === "/"
        ? `${basename}.md`
        : `${parentPath}/${basename}.md`,
    );
    const existing = this.app.vault.getAbstractFileByPath(newPath);
    if (existing !== null && existing !== file) {
      throw new ObMindLocalizedError("error.rename-conflict", { name: basename });
    }

    const oldPath = file.path;
    await this.app.fileManager.renameFile(file, newPath);
    this.mutationHistories.delete(oldPath);
    this.mutationHistories.delete(file.path);
    if (this.unloading || this.mindMapController === null) {
      throw new Error("MindBraid unloaded while the note was being renamed.");
    }
    if (this.controller.getCurrentSourcePath() === oldPath) {
      this.activateFile(file, true);
    }
    const content = await this.readCurrentContent(file);
    return createNodeEditResult(content, file, node);
  }

  private openExampleMarkdown(): void {
    if (!this.unloading) {
      this.demoModal ??= new MindBraidDemoModal(this.app, {
        title: this.manifest.name,
        saveLabel: () => this.t("demo.save"),
        saveFailedMessage: () => this.t("demo.save-failed"),
        saveAndOpen: async () => {
          const file = await this.runSourceMutation(async () => {
            const saved = this.savedExampleFile;
            if (saved !== null && this.app.vault.getFileByPath(saved.path) === saved) {
              return saved;
            }
            const created = await createExampleMarkdown(this.app);
            this.savedExampleFile = created;
            return created;
          });
          if (!this.unloading) {
            await this.app.workspace.getLeaf("tab").openFile(file);
          }
        },
      });
      this.demoModal.open();
    }
  }

  private async loadPluginData(): Promise<boolean> {
    const storedData: unknown = await this.loadData();
    const loaded = normalizeObMindPluginData(storedData, {
      presentationLibraryValidators:
        BUILT_IN_MIND_MAP_PRESENTATION_LIBRARY_VALIDATORS,
    });
    this.installFrontendComposition(
      loaded.data.presentationLibrary.styles,
      loaded.data.presentationLibrary.palettes,
    );
    this.pluginDataStore = new SerializedObMindPluginDataStore(
      loaded.data,
      (data) => this.saveData(data),
    );
    this.settings = loaded.data.settings;
    return storedData == null;
  }

  private async openFileInMindMapView(file: TFile): Promise<void> {
    if (this.unloading) {
      return;
    }
    this.activateFile(file);
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({
      type: VIEW_TYPE_MIND_MAP,
      active: true,
    });
    if (this.unloading) {
      return;
    }
    await this.app.workspace.revealLeaf(leaf);
  }

  private async openMindMap(): Promise<void> {
    if (this.unloading) {
      return;
    }

    const activeFile = this.app.workspace.getActiveFile();
    if (activeFile === null) {
      this.controller.setIdle();
    } else {
      this.activateFile(activeFile);
    }

    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({
      type: VIEW_TYPE_MIND_MAP,
      active: true,
    });
    if (this.unloading) {
      return;
    }
    await this.app.workspace.revealLeaf(leaf);
  }

  private async importMindMapFile(): Promise<void> {
    if (this.unloading) {
      return;
    }
    if (
      this.importFilePicker !== null ||
      this.importModal !== null ||
      this.importCommitInFlight
    ) {
      new Notice(this.t("notice.import-already-open"));
      return;
    }

    const picker = createMindMapImportFilePicker(
      this.app.workspace.containerEl.ownerDocument,
      this.getMindMapLanguage(),
    );
    this.importFilePicker = picker;
    const file = await picker.result;
    if (this.importFilePicker === picker) {
      this.importFilePicker = null;
    }
    if (file === null || this.unloading) {
      return;
    }
    if (file.size > DEFAULT_MIND_MAP_IMPORT_LIMITS.maximumInputBytes) {
      new Notice(
        this.t("notice.import-file-too-large", {
          limit: createObMindTranslator(this.settings.language).formatNumber(
            DEFAULT_MIND_MAP_IMPORT_LIMITS.maximumInputBytes,
          ),
        }),
      );
      return;
    }

    let workbook;
    try {
      workbook = BUILT_IN_MIND_MAP_IMPORT_REGISTRY.parse({
        name: file.name,
        bytes: new Uint8Array(await file.arrayBuffer()),
      });
    } catch (error: unknown) {
      // Parsers intentionally retain framework-free diagnostic text. The
      // host maps typed error codes to localized copy instead of exposing
      // arbitrary adapter error text.
      new Notice(this.localizeImportReadFailure(error));
      return;
    }
    if (this.unloading) {
      return;
    }

    const activePath = this.app.workspace.getActiveFile()?.path ?? "";
    const parent = this.app.fileManager.getNewFileParent(
      activePath,
      this.t("import.default-destination-name"),
    );
    const parentPath = parent.isRoot() ? "" : parent.path;
    const resolveDestinationPath = (basename: string): string =>
      normalizePath(
        createUniqueImportedNotePath(parentPath, basename, (path) =>
          this.app.vault.getAbstractFileByPath(normalizePath(path)) !== null,
        ),
      );

    let modal: MindMapImportModal;
    modal = new MindMapImportModal(this.app, {
      workbook,
      language: this.getMindMapLanguage(),
      resolveDestinationPath,
      confirmImport: async (plan, destinationPath) => {
        if (this.importCommitInFlight) {
          throw new ObMindLocalizedError("notice.import-commit-in-progress");
        }
        this.importCommitInFlight = true;
        try {
          await this.createImportedMindMapNote(plan, destinationPath);
        } finally {
          this.importCommitInFlight = false;
        }
      },
      closed: () => {
        if (this.importModal === modal) {
          this.importModal = null;
        }
      },
    });
    this.importModal = modal;
    modal.open();
  }

  private async createImportedMindMapNote(
    plan: MindMapMarkdownImportPlan,
    destinationPath: string,
  ): Promise<void> {
    if (this.unloading) {
      throw new Error("MindBraid is unloading.");
    }
    const normalizedPath = normalizePath(destinationPath);
    const importedFile = await this.runSourceMutation(async () =>
      createImportedMarkdownNote(plan, normalizedPath, {
        exists: (path) =>
          this.app.vault.getAbstractFileByPath(path) !== null,
        create: (path, content) => this.app.vault.create(path, content),
      }),
    );
    if (this.unloading) {
      return;
    }
    this.activateFile(importedFile, true);
    try {
      const markdownLeaf = this.app.workspace.getLeaf("tab");
      await markdownLeaf.openFile(importedFile, { active: true });
      await this.app.workspace.revealLeaf(markdownLeaf);
      await this.openMindMap();
    } catch {
      new Notice(
        this.t("notice.import-open-view-failed", {
          count: createObMindTranslator(this.settings.language).formatNumber(
            plan.topicCount,
          ),
          path: normalizedPath,
        }),
      );
      return;
    }
    new Notice(
      this.t("notice.import-complete", {
        count: createObMindTranslator(this.settings.language).formatNumber(
          plan.topicCount,
        ),
        path: normalizedPath,
      }),
    );
  }

  private resolveUniqueTemplatePath(folderPath: string, title: string): string {
    const baseTitle = sanitizeTemplateNoteTitle(title, "MindBraid");
    return allocateUniqueMarkdownNotePath(this.app.vault, folderPath, baseTitle)
      .path;
  }

  private async ensureVaultFolderPath(folderPath: string): Promise<void> {
    await ensureVaultFolderExists(this.app.vault, folderPath);
  }

  private openCreateFromTemplateModal(): void {
    if (this.unloading) {
      return;
    }
    if (this.templateModal !== null || this.templateCommitInFlight) {
      return;
    }
    const activePath = this.app.workspace.getActiveFile()?.path ?? "";
    const parent = this.app.fileManager.getNewFileParent(activePath, "");
    const initialFolderPath = parent.isRoot() ? "" : parent.path;

    const modal = new ObMindTemplateModal(this.app, {
      language: this.getMindMapLanguage(),
      initialFolderPath,
      resolveDestinationPath: (folderPath, title) =>
        this.resolveUniqueTemplatePath(folderPath, title),
      confirmCreate: async ({ template, folderPath, title }) => {
        if (this.templateCommitInFlight) {
          throw new ObMindLocalizedError("notice.template-create-failed");
        }
        this.templateCommitInFlight = true;
        try {
          await this.createNoteFromTemplate(template, folderPath, title);
        } finally {
          this.templateCommitInFlight = false;
        }
      },
      closed: () => {
        if (this.templateModal === modal) {
          this.templateModal = null;
        }
      },
    });
    this.templateModal = modal;
    modal.open();
  }

  private async createNoteFromTemplate(
    template: ResolvedMindMapScenarioTemplate,
    folderPath: string,
    title: string,
  ): Promise<void> {
    if (this.unloading) {
      throw new Error("MindBraid is unloading.");
    }
    const createdFile = await this.runSourceMutation(async () => {
      await this.ensureVaultFolderPath(folderPath);
      const destinationPath = this.resolveUniqueTemplatePath(folderPath, title);
      return this.app.vault.create(destinationPath, template.markdown);
    });
    if (this.unloading) {
      return;
    }
    await this.presentationPersistenceQueue.run(async () => {
      await this.persistPluginDataMutation((data) =>
        createObMindPluginData(
          data.settings,
          upsertDocumentAnnotationRecord(
            data.annotations,
            createTemplateInitialDocumentAnnotation(createdFile.path, template),
          ),
          data.presentationLibrary,
          { deckStore: data.deckStore },
        ),
      );
    });
    if (this.unloading) {
      return;
    }
    await this.openFileInMindMapView(createdFile);
    new Notice(
      this.t("notice.template-created", {
        path: createdFile.path,
      }),
    );
  }

  private getActiveEmptyLeaf(): WorkspaceLeaf | null {
    const recent = this.app.workspace.getMostRecentLeaf();
    if (recent !== null && recent.view.getViewType() === "empty") {
      return recent;
    }
    return null;
  }

  private syncEmptyTabCreateActions(): void {
    if (this.unloading) {
      return;
    }
    const label = this.t("empty-tab.create-mind-map");
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view.getViewType() !== "empty") {
        return;
      }
      const actionList = leaf.view.containerEl.querySelector<HTMLElement>(
        ".empty-state-action-list",
      );
      if (actionList === null) {
        return;
      }
      const existing = actionList.querySelector<HTMLElement>(
        ".obmind-empty-tab-create-action",
      );
      if (existing !== null) {
        existing.setAttribute("aria-label", label);
        const labelEl = existing.querySelector<HTMLElement>(
          ".obmind-empty-tab-create-label",
        );
        if (labelEl !== null) {
          labelEl.textContent = label;
        }
        return;
      }
      const actionEl = actionList.createDiv({
        cls: "empty-state-action obmind-empty-tab-create-action",
        attr: {
          role: "button",
          tabindex: "0",
          "aria-label": label,
        },
      });
      const iconEl = actionEl.createSpan({
        cls: "obmind-empty-tab-create-icon",
      });
      setIcon(iconEl, OBMIND_ICON_ID);
      actionEl.createSpan({
        cls: "obmind-empty-tab-create-label",
        text: label,
      });
      actionEl.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        void this.createNewMindMapNoteInLeaf(leaf);
      });
      actionEl.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          void this.createNewMindMapNoteInLeaf(leaf);
        }
      });
    });
  }

  private cleanupEmptyTabCreateActions(): void {
    this.app.workspace.iterateAllLeaves((leaf) => {
      const actions = leaf.view.containerEl.querySelectorAll(
        ".obmind-empty-tab-create-action",
      );
      for (const action of Array.from(actions)) {
        action.remove();
      }
    });
  }

  private async createNewMindMapNoteInLeaf(
    targetLeaf: WorkspaceLeaf | null,
  ): Promise<void> {
    if (this.unloading || this.creatingNewMindMap) {
      return;
    }
    this.creatingNewMindMap = true;
    try {
      const activePath = this.app.workspace.getActiveFile()?.path ?? "";
      const parent = this.app.fileManager.getNewFileParent(activePath, "");
      const folderPath = parent.isRoot() ? "" : parent.path;
      const baseTitle = this.t("new-map.untitled");
      const createdFile = await this.runSourceMutation(async () => {
        await this.ensureVaultFolderPath(folderPath);
        const allocated = allocateUniqueMarkdownNotePath(
          this.app.vault,
          folderPath,
          baseTitle,
        );
        const content = `# ${allocated.candidateName}\n\n- ${this.t("new-map.branch-1")}\n- ${this.t("new-map.branch-2")}\n`;
        return this.app.vault.create(allocated.path, content);
      });
      if (this.unloading) {
        return;
      }
      if (
        targetLeaf !== null &&
        targetLeaf.view.getViewType() === "empty" &&
        targetLeaf.view.containerEl.isConnected
      ) {
        this.activateFile(createdFile, true);
        await targetLeaf.setViewState({
          type: VIEW_TYPE_MIND_MAP,
          active: true,
        });
        if (this.unloading) {
          return;
        }
        await this.app.workspace.revealLeaf(targetLeaf);
      } else {
        await this.openFileInMindMapView(createdFile);
      }
    } finally {
      this.creatingNewMindMap = false;
    }
  }

  private registerWorkspaceEvents(): void {
    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        if (file !== null) {
          this.activateFile(file);
        }
      }),
    );

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", (leaf) => {
        this.syncMindMapViewActivity(
          leaf?.view instanceof MindMapView ? leaf.view : null,
        );
        if (leaf?.view instanceof FileView && leaf.view.file !== null) {
          this.activateFile(leaf.view.file);
        }
        this.scheduleEditorCursorSync();
        this.syncEmptyTabCreateActions();
      }),
    );

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.syncEmptyTabCreateActions();
      }),
    );

    this.registerEvent(
      this.app.workspace.on(
        "editor-change",
        (editor: Editor, info: MarkdownView | MarkdownFileInfo) => {
          const file = info.file;
          if (
            file === null ||
            file.extension.toLowerCase() !== "md" ||
            this.controller.getCurrentSourcePath() !== file.path
          ) {
            return;
          }

          this.controller.scheduleContent(
            createSourceDescriptor(file),
            editor.getValue(),
          );
          this.scheduleEditorCursorSync();
        },
      ),
    );

    this.registerDomEvent(document, "selectionchange", () => {
      this.scheduleEditorCursorSync();
    });

    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (
          !(file instanceof TFile) ||
          file.extension.toLowerCase() !== "md" ||
          this.controller.getCurrentSourcePath() !== file.path
        ) {
          return;
        }

        const source = createSourceDescriptor(file);
        this.controller.scheduleReload(source, () =>
          this.readCurrentContent(file),
        );
      }),
    );

    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.mutationHistories.delete(oldPath);
        this.mutationHistories.delete(file.path);
        this.authoredDeckHistories.delete(oldPath);
        this.authoredDeckHistories.delete(file.path);
        this.historyTimeline.delete(oldPath);
        this.historyTimeline.delete(file.path);
        if (file instanceof TFile) {
          // History snapshots contain path-bound locators. Clear them
          // conservatively rather than allowing undo to recreate old-path
          // records after a host-confirmed rename.
          this.presentationHistories.delete(oldPath);
          this.presentationHistories.delete(file.path);
          void this.migratePersistedAnnotationPath(
            oldPath,
            file.path,
          );
        }
        if (this.controller.getCurrentSourcePath() !== oldPath) {
          return;
        }

        if (file instanceof TFile) {
          this.activateFile(file, true);
        } else {
          this.controller.setError(this.t("notice.source-unavailable"));
        }
      }),
    );

    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        this.mutationHistories.delete(file.path);
        this.presentationHistories.delete(file.path);
        this.historyTimeline.delete(file.path);
        this.authoredDeckHistories.delete(file.path);
        void this.removePersistedDocumentState(file.path);
        if (this.controller.getCurrentSourcePath() !== file.path) {
          return;
        }

        const source =
          file instanceof TFile ? createSourceDescriptor(file) : null;
        this.controller.setError(
          this.t("notice.source-unavailable"),
          source,
        );
      }),
    );

    this.registerEvent(
      this.app.workspace.on("css-change", () => {
        this.visualRevision += 1;
        for (const view of this.liveViews) {
          view.refreshVisuals();
        }
      }),
    );
  }

  private activateFile(file: TFile, force = false): void {
    const source = createSourceDescriptor(file);

    if (file.extension.toLowerCase() !== "md") {
      if (
        force ||
        this.controller.getCurrentSourcePath() !== source.path ||
        this.controller.getState().status !== "unsupported"
      ) {
        this.controller.setUnsupported(source);
      }
      return;
    }

    if (!force && this.controller.getCurrentSourcePath() === source.path) {
      return;
    }

    this.controller.activateMarkdown(source, () =>
      this.readCurrentContent(file),
    );
  }

  private async readCurrentContent(file: TFile): Promise<string> {
    // `file-open` can fire after a MarkdownView changes its file reference but
    // before CodeMirror installs the new document. Allow the view transition
    // to settle so the live editor buffer and its TFile belong to one note.
    const editorWindow =
      this.findOpenMarkdownLeaf(file.path)?.view.containerEl.ownerDocument
        .defaultView ?? window.activeWindow;
    await this.waitForEditorTransition(editorWindow);
    if (this.unloading) {
      throw new Error("MindBraid is unloading");
    }

    const openLeaf = this.findOpenMarkdownLeaf(file.path);
    return readAuthoritativeMarkdownContent(
      () =>
        openLeaf?.view instanceof MarkdownView
          ? openLeaf.view.editor.getValue()
          : null,
      () => this.app.vault.cachedRead(file),
    );
  }

  private waitForEditorTransition(timerWindow: Window): Promise<void> {
    return new Promise((resolve) => {
      let pendingRead: PendingEditorRead | null = null;
      const timer = timerWindow.setTimeout(() => {
        if (pendingRead !== null) {
          this.pendingEditorReads.delete(pendingRead);
        }
        resolve();
      }, EDITOR_TRANSITION_DELAY_MS);
      pendingRead = {
        timer,
        timerWindow,
        resolve,
      };
      this.pendingEditorReads.add(pendingRead);
    });
  }

  private findOpenMarkdownLeaf(path: string): WorkspaceLeaf | null {
    for (const leaf of this.app.workspace.getLeavesOfType(MARKDOWN_VIEW_TYPE)) {
      if (
        leaf.view instanceof MarkdownView &&
        leaf.view.file?.path === path
      ) {
        return leaf;
      }
    }

    return null;
  }
}

function uniqueExistingNodeIds(
  document: MindMapDocument,
  nodeIds: readonly string[],
): string[] {
  const index = indexMindMapNodes(document.root);
  return [...new Set(nodeIds)].filter((nodeId) => index.has(nodeId));
}

function createDeleteFallbackLocator(
  document: MindMapDocument,
  selectedNodeIds: readonly string[],
  primaryNodeId: string | null,
): MindMapNodeLocator | null {
  const index = indexMindMapNodes(document.root);
  const selected = new Set(selectedNodeIds);
  let entry =
    primaryNodeId === null ? undefined : index.get(primaryNodeId);
  while (entry?.parent !== null && entry?.parent !== undefined) {
    const parent = entry.parent;
    if (!selected.has(parent.id)) {
      return createMindMapNodeLocator(document, parent.id);
    }
    entry = index.get(parent.id);
  }
  return createMindMapNodeLocator(document, document.root.id);
}

function resolveLocatorId(
  document: MindMapDocument,
  locator: MindMapNodeLocator | null,
): string | null {
  return locator === null
    ? null
    : resolveMindMapNodeLocator(document, locator)?.id ?? null;
}

function createTopicCommandResult(
  document: MindMapDocument,
  selectedNodeIds: readonly string[],
  primaryNodeId: string | null,
  changed: boolean,
  beginEditNodeId: string | null = null,
): MindMapTopicCommandResult {
  return {
    changed,
    document,
    selectedNodeIds: [...selectedNodeIds],
    primaryNodeId,
    beginEditNodeId,
  };
}

function createSourceDescriptor(file: TFile): MindMapSource {
  return {
    path: file.path,
    basename: file.basename,
    name: file.name,
    extension: file.extension.toLowerCase(),
  };
}

function createNodeEditResult(
  content: string,
  file: TFile,
  original: MindMapNodeEditSnapshot,
): MindMapNodeEditResult {
  const document = parseMarkdown(content, file.path, file.basename);
  if (original.kind === "root") {
    return {
      document,
      nodeId: document.root.id,
    };
  }

  const pending = [...document.root.children];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === undefined) {
      continue;
    }
    if (
      node.kind === original.kind &&
      node.source.line === original.source.line &&
      node.source.ch === original.source.ch
    ) {
      return {
        document,
        nodeId: node.id,
      };
    }
    for (const child of node.children) {
      pending.push(child);
    }
  }

  throw new ObMindLocalizedError("error.verification-failed");
}

function findCreatedMindMapNode(
  content: string,
  file: TFile,
  plan: NodeInsertionPlan,
): Exclude<MindMapNode, { readonly kind: "root" }> {
  const document = parseMarkdown(content, file.path, file.basename);
  const pending = [...document.root.children];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === undefined) {
      continue;
    }
    if (
      node.source.line === plan.sourceLine &&
      node.kind === plan.createdNodeKind
    ) {
      return node;
    }
    for (const child of node.children) {
      pending.push(child);
    }
  }

  throw new ObMindLocalizedError("error.verification-failed");
}

function findMovedMindMapNode(
  content: string,
  file: TFile,
  sourceNode: MindMapNodeEditSnapshot,
  plan: NodeMovePlan,
): Exclude<MindMapNode, { readonly kind: "root" }> {
  if (sourceNode.kind === "root") {
    throw new ObMindLocalizedError("error.root-protected");
  }
  const document = parseMarkdown(content, file.path, file.basename);
  const pending = [...document.root.children];
  while (pending.length > 0) {
    const node = pending.pop();
    if (node === undefined) {
      continue;
    }
    if (
      node.source.line === plan.movedSourceLine &&
      node.kind === sourceNode.kind
    ) {
      return node;
    }
    pending.push(...node.children);
  }

  throw new ObMindLocalizedError("error.verification-failed");
}

function nextRevision(revision: string | number): string | number {
  return typeof revision === "number"
    ? revision + 1
    : `${revision}:next`;
}

/**
 * Adapts a locator-backed, persisted deck store to the replaceable frontend
 * contract. Runtime node IDs and labels are deliberately derived only from
 * the current parsed document; they are never copied back into plugin data.
 */
function createMindMapAuthoredDeckFrame(
  document: MindMapDocument,
  store: MindMapDeckStore,
  reconciliation: MindMapDeckStoreReconciliation,
  selectedDeckId: string | null,
  selectedSlideId: string | null,
  history: MindMapDeckHistory | undefined,
): MindMapAuthoredDeckFrame {
  const nodeIndex = indexMindMapNodes(document.root);
  const reconciledDecks = new Map(
    reconciliation.decks
      .filter((entry) => entry.sourceMatches)
      .map((entry) => [entry.deck.id, entry] as const),
  );
  const decks = store.decks
    .filter((deck) => deck.documentPath === document.root.source.path)
    .map((deck) =>
      createMindMapAuthoredDeckProjection(
        deck,
        reconciledDecks.get(deck.id),
        document.root.id,
        nodeIndex,
      ),
    );
  const selection = resolveMindMapAuthoredDeckSelection(
    store,
    document.root.source.path,
    selectedDeckId,
    selectedSlideId,
  );
  const availability = history?.getAvailability();
  return {
    // Reconciliation is a read-only in-memory projection here. Commands must
    // carry the actually persisted revision; an explicit command may then
    // reconcile and save its locator refresh in the same atomic write.
    storeRevision: store.revision,
    decks,
    selectedDeckId: selection.deckId,
    selectedSlideId: selection.slideId,
    history: {
      hasUndoEntry: availability?.hasUndoEntry ?? false,
      hasRedoEntry: availability?.hasRedoEntry ?? false,
    },
  };
}

function createMindMapAuthoredDeckProjection(
  deck: MindMapDeck,
  reconciliation: MindMapDeckReconciliation | undefined,
  rootNodeId: string,
  nodeIndex: ReadonlyMap<string, IndexedMindMapNode>,
): MindMapAuthoredDeck {
  const reconciledSlides = new Map(
    (reconciliation?.slides ?? []).map((entry) => [entry.slide.id, entry] as const),
  );
  return {
    id: deck.id,
    revision: deck.revision,
    title: deck.title,
    aspectRatio: deck.aspectRatio,
    chromeTheme: deck.chromeTheme,
    transition: deck.transition,
    slides: deck.slides.map((slide) => {
      const reconciled = reconciledSlides.get(slide.id);
      const targetNodeIds =
        reconciled?.targetNodeIds ??
        (slide.kind === "overview" ? [rootNodeId] : []);
      const targetLabels = targetNodeIds
        .map((nodeId) => nodeIndex.get(nodeId)?.node.text)
        .filter((label): label is string => label !== undefined);
      return {
        id: slide.id,
        // A displayed command must carry the persisted revision. Locator
        // reconciliation may project a newer slide revision, but that
        // projection stays read-only until an explicit command saves it.
        revision: slide.revision,
        kind: slide.kind,
        title: slide.title,
        notes: slide.notes,
        targetNodeIds: [...targetNodeIds],
        targetLabel:
          targetLabels.length === 0 ? null : targetLabels.join(", "),
        status: reconciled?.slide.status ?? slide.status,
        visibleDepth: slide.visibleDepth,
        ancestorContextDepth: slide.ancestorContextDepth,
        progressiveReveal: { ...slide.progressiveReveal },
        camera: { ...slide.camera },
        durationMs: slide.durationMs,
      } satisfies MindMapAuthoredDeckSlide;
    }),
  };
}

function createStaleMindMapAuthoredDeckCommandResult(): MindMapAuthoredDeckCommandResult {
  return {
    outcome: "stale",
    selectedDeckId: null,
    selectedSlideId: null,
  };
}

function isCurrentMindMapAuthoredDeckSource(
  expected: MindMapDocument,
  actual: MindMapDocument,
): boolean {
  return (
    expected.root.source.path === actual.root.source.path &&
    expected.sourceRevision === actual.sourceRevision
  );
}

/** Deck stores are JSON-safe immutable values, so structural JSON equality is stable. */
function mindMapDeckStoresEqual(
  left: MindMapDeckStore,
  right: MindMapDeckStore,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Converts an explicit frontend intent into one or more revision-checked core
 * patches. This is the only point where current runtime IDs become persistent
 * structural locators. Invalid or cross-document requests are rejected before
 * the plugin-data store is changed.
 */
function createMindMapAuthoredDeckPatches(
  document: MindMapDocument,
  store: MindMapDeckStore,
  command: MindMapAuthoredDeckCommand,
): readonly MindMapDeckPatch[] | null {
  if (command.type === "create-deck") {
    return [
      {
        type: "add-deck",
        definition: {
          documentPath: document.root.source.path,
          title: command.title,
        },
      },
    ];
  }

  const deck = getMindMapDeck(store, command.deckId);
  if (deck === null || deck.documentPath !== document.root.source.path) {
    return null;
  }

  switch (command.type) {
    case "rename-deck":
      return [
        {
          type: "rename-deck",
          deckId: deck.id,
          expectedDeckRevision: command.expectedDeckRevision,
          title: command.title,
        },
      ];
    case "delete-deck":
      return [
        {
          type: "delete-deck",
          deckId: deck.id,
          expectedDeckRevision: command.expectedDeckRevision,
        },
      ];
    case "add-slide": {
      const definition = createMindMapAuthoredDeckSlideDefinition(
        document,
        command.kind,
        command.targetNodeIds,
        command.kind === "branch"
          ? {
              progressiveReveal: {
                mode: "by-child",
                initialVisibleDepth: 0,
                depthIncrement: 1,
              },
            }
          : undefined,
      );
      return definition === null
        ? null
        : [
            {
              type: "add-slide",
              deckId: deck.id,
              expectedDeckRevision: command.expectedDeckRevision,
              definition,
            },
          ];
    }
    case "generate-slides": {
      const template = createMindMapDeckTemplatePlan(
        document,
        command.kind === "topic" ? "topic-walkthrough" : "overview-branches",
      );
      const patches: MindMapDeckPatch[] = [];
      let expectedDeckRevision = command.expectedDeckRevision;
      for (const entry of template.slides) {
        const definition = createMindMapAuthoredDeckSlideDefinition(
          document,
          entry.kind,
          entry.targetNodeIds,
          {
            title: entry.title,
            visibleDepth: entry.visibleDepth,
            ancestorContextDepth: entry.ancestorContextDepth,
            progressiveReveal: entry.progressiveReveal,
            camera: entry.camera,
          },
        );
        if (definition === null) {
          return null;
        }
        patches.push({
          type: "add-slide",
          deckId: deck.id,
          expectedDeckRevision,
          definition,
        });
        expectedDeckRevision += 1;
      }
      return patches;
    }
    case "copy-slide": {
      const slide = getMindMapDeckSlide(deck, command.slideId);
      return slide === null
        ? null
        : [
            {
              type: "copy-slide",
              deckId: deck.id,
              expectedDeckRevision: command.expectedDeckRevision,
              sourceSlideId: slide.id,
              expectedSlideRevision: command.expectedSlideRevision,
            },
          ];
    }
    case "delete-slide": {
      const slide = getMindMapDeckSlide(deck, command.slideId);
      return slide === null
        ? null
        : [
            {
              type: "delete-slide",
              deckId: deck.id,
              expectedDeckRevision: command.expectedDeckRevision,
              slideId: slide.id,
              expectedSlideRevision: command.expectedSlideRevision,
            },
          ];
    }
    case "reorder-slides": {
      const slide = getMindMapDeckSlide(deck, command.slideId);
      return slide === null
        ? null
        : [
            {
              type: "reorder-slides",
              deckId: deck.id,
              expectedDeckRevision: command.expectedDeckRevision,
              slideId: slide.id,
              toIndex: command.destinationIndex,
            },
          ];
    }
    case "update-slide": {
      const slide = getMindMapDeckSlide(deck, command.slideId);
      if (slide === null) {
        return null;
      }
      const definition = createMindMapAuthoredDeckSlideUpdateDefinition(
        document,
        slide,
        command.patch,
      );
      return definition === null
        ? null
        : [
            {
              type: "update-slide",
              deckId: deck.id,
              expectedDeckRevision: command.expectedDeckRevision,
              slideId: slide.id,
              expectedSlideRevision: command.expectedSlideRevision,
              definition,
            },
          ];
    }
    case "update-deck":
      return [
        {
          type: "update-deck",
          deckId: deck.id,
          expectedDeckRevision: command.expectedDeckRevision,
          definition: { ...command.patch },
        },
      ];
  }
}

interface MindMapAuthoredDeckSlideDefinitionFields {
  readonly title?: string;
  readonly notes?: string;
  readonly visibleDepth?: number | null;
  readonly ancestorContextDepth?: number;
  readonly durationMs?: number | null;
  readonly progressiveReveal?: MindMapAuthoredDeckSlide["progressiveReveal"];
  readonly camera?: MindMapAuthoredDeckSlide["camera"];
}

function createMindMapAuthoredDeckSlideDefinition(
  document: MindMapDocument,
  kind: MindMapAuthoredDeckSlide["kind"],
  targetNodeIds: readonly string[],
  fields: MindMapAuthoredDeckSlideDefinitionFields = {},
): MindMapDeckSlideDefinition | null {
  const common = {
    ...(fields.title === undefined ? {} : { title: fields.title }),
    ...(fields.notes === undefined ? {} : { notes: fields.notes }),
    ...(fields.visibleDepth === undefined
      ? {}
      : { visibleDepth: fields.visibleDepth }),
    ...(fields.ancestorContextDepth === undefined
      ? {}
      : { ancestorContextDepth: fields.ancestorContextDepth }),
    ...(fields.durationMs === undefined ? {} : { durationMs: fields.durationMs }),
    ...(fields.progressiveReveal === undefined
      ? {}
      : { progressiveReveal: { ...fields.progressiveReveal } }),
    ...(fields.camera === undefined ? {} : { camera: { ...fields.camera } }),
  };
  if (kind === "overview") {
    return { ...common, kind: "overview" };
  }

  let targets;
  try {
    targets = createMindMapDeckTargetsFromNodeIds(document, targetNodeIds);
  } catch {
    return null;
  }
  if (kind === "selection") {
    return targets.length === 0 ? null : { ...common, kind, targets };
  }
  const target = targets[0];
  // The current frontend sends the sorted active selection for every add
  // control. A topic/branch slide has one semantic focus, so retain the first
  // deterministic target instead of making a valid multi-selection gesture
  // fail without feedback. Selection slides retain every target above.
  return target === undefined ? null : { ...common, kind, target };
}

function createMindMapAuthoredDeckSlideUpdateDefinition(
  document: MindMapDocument,
  current: MindMapDeckSlide,
  patch: Extract<
    MindMapAuthoredDeckCommand,
    { readonly type: "update-slide" }
  >["patch"],
): MindMapDeckSlideDefinition | null {
  const nextKind = patch.kind ?? current.kind;
  const fields: MindMapAuthoredDeckSlideDefinitionFields = {
    title: patch.title ?? current.title,
    notes: patch.notes ?? current.notes,
    visibleDepth:
      patch.visibleDepth === undefined
        ? current.visibleDepth
        : patch.visibleDepth,
    ancestorContextDepth:
      patch.ancestorContextDepth ?? current.ancestorContextDepth,
    durationMs:
      patch.durationMs === undefined ? current.durationMs : patch.durationMs,
    progressiveReveal: patch.progressiveReveal ?? current.progressiveReveal,
    camera: patch.camera ?? current.camera,
  };

  if (nextKind === "overview") {
    return createMindMapAuthoredDeckSlideDefinition(document, nextKind, [], fields);
  }
  if (patch.targetNodeIds !== undefined || nextKind !== current.kind) {
    return createMindMapAuthoredDeckSlideDefinition(
      document,
      nextKind,
      patch.targetNodeIds ?? [],
      fields,
    );
  }

  const currentDefinition = createMindMapDeckSlideDefinition(current);
  switch (currentDefinition.kind) {
    case "overview":
      return { ...fields, kind: "overview" };
    case "topic":
      return { ...fields, kind: "topic", target: currentDefinition.target };
    case "branch":
      return { ...fields, kind: "branch", target: currentDefinition.target };
    case "selection":
      return { ...fields, kind: "selection", targets: currentDefinition.targets };
  }
}

function resolveMindMapAuthoredDeckCommandSelection(
  command: MindMapAuthoredDeckCommand,
  lastPatchResult: MindMapDeckPatchResult | null,
): { readonly deckId: string | null; readonly slideId: string | null } {
  if (lastPatchResult === null || command.type === "delete-deck") {
    return { deckId: null, slideId: null };
  }
  const deckId =
    lastPatchResult.deck?.id ??
    ("deckId" in command ? command.deckId : null);
  switch (command.type) {
    case "add-slide":
    case "generate-slides":
    case "copy-slide":
      return { deckId, slideId: lastPatchResult.slide?.id ?? null };
    case "delete-slide":
      return { deckId, slideId: null };
    case "reorder-slides":
    case "update-slide":
      return {
        deckId,
        slideId: lastPatchResult.slide?.id ?? command.slideId,
      };
    case "create-deck":
    case "rename-deck":
    case "update-deck":
      return { deckId, slideId: null };
  }
}

/** One user command records one stable deck-history action. */
function authoredDeckHistoryActionForCommand(
  command: MindMapAuthoredDeckCommand,
): MindMapDeckPatch["type"] {
  switch (command.type) {
    case "create-deck":
      return "add-deck";
    case "rename-deck":
      return "rename-deck";
    case "delete-deck":
      return "delete-deck";
    case "add-slide":
    case "generate-slides":
      return "add-slide";
    case "copy-slide":
      return "copy-slide";
    case "delete-slide":
      return "delete-slide";
    case "reorder-slides":
      return "reorder-slides";
    case "update-slide":
      return "update-slide";
    case "update-deck":
      return "update-deck";
  }
}

function resolveMindMapAuthoredDeckSelection(
  store: MindMapDeckStore,
  documentPath: string,
  preferredDeckId: string | null,
  preferredSlideId: string | null,
): { readonly deckId: string | null; readonly slideId: string | null } {
  const decks = store.decks.filter((deck) => deck.documentPath === documentPath);
  const deck =
    (preferredDeckId === null
      ? undefined
      : decks.find((candidate) => candidate.id === preferredDeckId)) ??
    (store.defaultDeckId === null
      ? undefined
      : decks.find((candidate) => candidate.id === store.defaultDeckId)) ??
    decks[0];
  if (deck === undefined) {
    return { deckId: null, slideId: null };
  }
  const slide =
    (preferredSlideId === null
      ? undefined
      : deck.slides.find((candidate) => candidate.id === preferredSlideId)) ??
    deck.slides[0];
  return {
    deckId: deck.id,
    slideId: slide?.id ?? null,
  };
}

/**
 * Creates a read-only slideshow route from the selected saved slide through
 * the rest of its deck. A progressive reveal phase becomes its own temporary
 * route step, so the renderer receives a growing visible tree and can animate
 * exactly the newly inserted children without persisting a collapse change.
 */
function createMindMapAuthoredDeckPlaybackRoute(
  document: MindMapDocument,
  reconciliation: MindMapDeckReconciliation,
  selectedSlideId: string,
): MindMapAuthoredDeckPlayback | null {
  const selectedIndex = reconciliation.slides.findIndex(
    (entry) => entry.slide.id === selectedSlideId,
  );
  const selected = reconciliation.slides[selectedIndex];
  if (selected === undefined) {
    return null;
  }

  const nodeIndex = indexMindMapNodes(document.root);
  if (!isMindMapAuthoredDeckSlidePlayable(selected, nodeIndex)) {
    return null;
  }
  const allDocumentNodeIds = [...nodeIndex.keys()];
  const steps: MindMapSlideshowStep[] = [];
  const visibleNodeIdsByStep = new Map<string, ReadonlySet<string>>();
  let initialStepIndex = 0;
  let initialStepRecorded = false;
  let truncated = false;
  route: for (const entry of reconciliation.slides) {
    if (!isMindMapAuthoredDeckSlidePlayable(entry, nodeIndex)) {
      continue;
    }
    if (!initialStepRecorded && entry.slide.id === selectedSlideId) {
      initialStepIndex = steps.length;
      initialStepRecorded = true;
    }
    const targetNodeId = entry.targetNodeIds[0] ?? document.root.id;
    const breadcrumbNodeIds = createMindMapAuthoredDeckBreadcrumbs(
      targetNodeId,
      nodeIndex,
    );
    const usesFullMapSpotlight =
      entry.slide.progressiveReveal.mode === "all" &&
      entry.slide.visibleDepth === null;
    for (const stage of entry.revealStages) {
      if (steps.length >= MAX_AUTHORED_DECK_PLAYBACK_STEPS) {
        truncated = true;
        break route;
      }
      const stepId = `deck:${reconciliation.deck.id}:slide:${entry.slide.id}:stage:${String(
        stage.index,
      )}`;
      const visibleNodeIds = createMindMapAuthoredDeckStageVisibleNodeIds(
        document.root.id,
        targetNodeId,
        stage,
        entry,
        nodeIndex,
      );
      const mode =
        entry.slide.kind === "overview"
          ? "overview"
          : entry.slide.kind === "topic"
            ? "topic"
            : "branch";
      const stageFocusIds =
        entry.slide.kind === "overview" && usesFullMapSpotlight
          ? allDocumentNodeIds
          : stage.index > 0 && stage.revealedNodeIds.length > 0
            ? [
                ...new Set([
                  ...entry.targetNodeIds,
                  ...stage.revealedNodeIds,
                ]),
              ]
            : stage.visibleNodeIds;
      const stageFocusSet = new Set(stageFocusIds);
      const stageContextIds = [
        ...new Set([
          ...entry.ancestorContextNodeIds,
          ...stage.visibleNodeIds.filter((id) => !stageFocusSet.has(id)),
        ]),
      ];
      const liveVisibleIds = usesFullMapSpotlight
        ? null
        : [...new Set([...stage.visibleNodeIds, ...entry.ancestorContextNodeIds])];
      steps.push({
        id: stepId,
        targetNodeId,
        mode,
        focusRootNodeId: null,
        visibleDepthLimit: null,
        parentNodeId: nodeIndex.get(targetNodeId)?.parent?.id ?? null,
        breadcrumbNodeIds,
        focusNodeIds: [...stageFocusIds],
        contextNodeIds: stageContextIds,
        visibleNodeIds: liveVisibleIds,
      });
      visibleNodeIdsByStep.set(stepId, visibleNodeIds);
    }
  }
  if (steps.length === 0) {
    return null;
  }
  const includedNodeIds = new Set<string>();
  for (const visibleNodeIds of visibleNodeIdsByStep.values()) {
    for (const nodeId of visibleNodeIds) {
      includedNodeIds.add(nodeId);
    }
  }
  const plan: MindMapSlideshowPlan = {
    path: document.root.source.path,
    revision: document.sourceRevision,
    sourcePath: document.root.source.path,
    sourceRevision: document.sourceRevision,
    startNodeId: steps[initialStepIndex]?.targetNodeId ?? document.root.id,
    steps,
    nodeCount: nodeIndex.size,
    truncated,
    omittedNodeCount: truncated
      ? Math.max(0, nodeIndex.size - includedNodeIds.size)
      : 0,
  };
  return { plan, visibleNodeIdsByStep, initialStepIndex };
}

function isMindMapAuthoredDeckSlidePlayable(
  entry: MindMapDeckReconciledSlide,
  nodeIndex: ReadonlyMap<string, IndexedMindMapNode>,
): boolean {
  const targetNodeId = entry.targetNodeIds[0];
  return (
    entry.slide.status === "attached" &&
    targetNodeId !== undefined &&
    nodeIndex.has(targetNodeId) &&
    entry.revealStages.length > 0
  );
}

function createMindMapAuthoredDeckStageVisibleNodeIds(
  _rootNodeId: string,
  targetNodeId: string,
  stage: MindMapDeckReconciledSlide["revealStages"][number],
  entry: MindMapDeckReconciledSlide,
  nodeIndex: ReadonlyMap<string, IndexedMindMapNode>,
): ReadonlySet<string> {
  const visible = new Set<string>(stage.visibleNodeIds);
  visible.add(targetNodeId);
  for (const nodeId of entry.targetNodeIds) {
    if (nodeIndex.has(nodeId)) {
      visible.add(nodeId);
    }
  }
  for (const nodeId of entry.ancestorContextNodeIds) {
    if (nodeIndex.has(nodeId)) {
      visible.add(nodeId);
    }
  }
  // Connect disjoint selection targets only up to their lowest common ancestor
  // (or requested context boundary), never forcing extra root/ancestor nodes
  // when ancestorContextDepth is smaller.
  if (visible.size > 1) {
    const paths = [...visible]
      .filter((id) => nodeIndex.has(id))
      .map((id) => {
        const chain: string[] = [];
        let cur = nodeIndex.get(id);
        while (cur !== undefined) {
          chain.push(cur.node.id);
          cur = cur.parent === null ? undefined : nodeIndex.get(cur.parent.id);
        }
        return chain.reverse();
      });
    if (paths.length > 1) {
      let commonDepth = 0;
      const minLen = Math.min(...paths.map((p) => p.length));
      while (
        commonDepth + 1 < minLen &&
        paths.every((p) => p[commonDepth + 1] === paths[0]?.[commonDepth + 1])
      ) {
        commonDepth += 1;
      }
      for (const p of paths) {
        for (let i = commonDepth; i < p.length; i += 1) {
          const id = p[i];
          if (id !== undefined) {
            visible.add(id);
          }
        }
      }
    }
  }
  return visible;
}

function createMindMapAuthoredDeckBreadcrumbs(
  nodeId: string,
  nodeIndex: ReadonlyMap<string, IndexedMindMapNode>,
): readonly string[] {
  const result: string[] = [];
  let entry = nodeIndex.get(nodeId);
  while (entry !== undefined) {
    result.push(entry.node.id);
    entry =
      entry.parent === null ? undefined : nodeIndex.get(entry.parent.id);
  }
  return result.reverse();
}
