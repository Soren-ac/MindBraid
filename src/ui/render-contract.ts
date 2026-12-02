import type {
	MindMapFrontmatterSummary,
	MindMapNode,
} from "../core/model";
import type { ObMindLanguage } from "../i18n/i18n";
import type {
	MindMapColorScheme,
	MindMapInteractionState,
	MindMapPresentation,
} from "../presentation/presentation";
import type { MindMapSlideshowMotionPolicy } from "../slideshow/motion-policy";
import type { MindMapSlideshowVisualFocus } from "../slideshow/slideshow";
import type { MindMapTopicCommand } from "../topic/interaction/topic-command";

/**
 * Host-derived availability for source-mutating topic commands. This is shared
 * by the complete frontend frame and the renderer-neutral scene projection so
 * a renderer can truthfully disable unavailable interactions without knowing
 * how a host stores its clipboard or history.
 */
export interface MindMapTopicCommandAvailability {
	readonly hasInternalClipboard: boolean;
	readonly supportsExternalClipboard?: boolean;
	readonly hasCopiedNodeStyle?: boolean;
	readonly hasUndoEntry: boolean;
	readonly hasRedoEntry: boolean;
	/**
	 * Host-derived explanations for unavailable commands. A frontend may add
	 * stricter document/selection reasons, but it must not claim a disabled
	 * command is available when the host has rejected it.
	 */
	readonly disabledReasons?: Readonly<
		Partial<Record<MindMapTopicCommand, string>>
	>;
}

/**
 * Optional host adapter enabling a renderer to resolve Vault-local embedded
 * images and Obsidian MathJax equations without importing Obsidian inside UI.
 */
export interface MindMapRendererRichContentAdapter {
	resolveLocalImageUrl?(
		sourcePath: string,
		target: string,
	): string | null;
	renderInlineMath?(latex: string, container: HTMLElement): boolean;
	renderBlockMath?(latex: string, container: HTMLElement): boolean;
	renderCodeBlock?(
		code: string,
		language: string | undefined,
		container: HTMLElement,
		sourcePath: string,
	): (() => void) | boolean;
}

/**
 * Transient focus filter emphasis computed from the search/filter bar.
 * Never persisted into Markdown or annotations.
 */
export interface MindMapFilterHighlight {
	readonly active: boolean;
	readonly matchingNodeIds: ReadonlySet<string>;
	readonly contextNodeIds: ReadonlySet<string>;
}

/**
 * Immutable renderer-neutral scene projection. Hosts use the same complete
 * snapshot for normal rendering and detached export capture, so an adapter
 * never needs to inspect frontend implementation state or global environment.
 */
export interface MindMapRenderInput {
	readonly root: MindMapNode;
	readonly sourceRevision: string;
	readonly language: ObMindLanguage;
	/**
	 * Renderer interaction policy. Older hosts may omit this field; adapters
	 * treat an omitted value as the normal editing mode.
	 */
	readonly interactionMode?: "edit" | "slideshow";
	readonly colorScheme: MindMapColorScheme;
	readonly presentation: MindMapPresentation;
	readonly interaction: MindMapInteractionState;
	readonly topicCommandAvailability: MindMapTopicCommandAvailability;
	/**
	 * Host-resolved presentation motion policy. It is intentionally explicit so
	 * renderers, export adapters, and tests never need to inspect global media
	 * queries. Normal editing ignores this field.
	 */
	readonly slideshowMotion?: MindMapSlideshowMotionPolicy;
	/**
	 * Transient visual spotlight/progressive-reveal focus for slideshow mode.
	 * Normal editing ignores this field and never persists it.
	 */
	readonly slideshowFocus?: MindMapSlideshowVisualFocus;
	/** Transient topic highlighted via split-pane Markdown cursor sync. */
	readonly editorSyncedNodeId?: string | null;
	/** Optional YAML frontmatter summary parsed from the current note. */
	readonly frontmatter?: MindMapFrontmatterSummary;
	/** Transient focus filter emphasis; omitted means no active filter. */
	readonly filterHighlight?: MindMapFilterHighlight;
	/** Whether parent topics show a descendant task completion rollup chip. */
	readonly showTaskProgressRollup?: boolean;
}
