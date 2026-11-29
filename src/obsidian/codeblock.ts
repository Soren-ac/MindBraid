import { MarkdownRenderChild, TFile, type App } from "obsidian";
import { parseMarkdown } from "../core/parser";
import type { MindMapInlineLink, MindMapNode } from "../core/model";
import type { ObMindLanguage } from "../i18n/i18n";
import { createObMindTranslator } from "../i18n/i18n";
import type { LayoutEngineResolver } from "../layout/layout";
import { BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY } from "../layout/layouts";
import {
	createDefaultMindMapInteractionState,
	type MindMapColorScheme,
	type MindMapInteractionState,
	type MindMapPresentation,
} from "../presentation/presentation";
import type { DomSvgMindMapEffectRegistry } from "../ui/dom-svg-effects";
import { resolveMindMapColorScheme } from "../ui/frontend";
import type { MindMapRendererRichContentAdapter } from "../ui/render-contract";
import { DomSvgMindMapRenderer } from "../ui/renderer";
import {
	collectCollapsedNodeIdsAtDepth,
	extractHeadingSectionMarkdown,
	parseMindMapCodeBlockSource,
	type MindMapCodeBlockConfig,
} from "./codeblock-options";

export interface ObMindCodeBlockHost {
	readonly app: App;
	getMindMapLanguage(): ObMindLanguage;
	getMindMapAppearanceMode(): "system" | "light" | "dark";
	getDefaultMindMapPresentation(): MindMapPresentation;
	getCodeBlockRendererAdapters(): {
		readonly layoutEngines?: LayoutEngineResolver;
		readonly effects: DomSvgMindMapEffectRegistry;
		readonly richContentAdapter: MindMapRendererRichContentAdapter;
	};
	resolveCodeBlockTheme(
		basePresentation: MindMapPresentation,
		styleId: string | null,
		paletteId: string | null,
	): MindMapPresentation;
	openMindMapLink(sourcePath: string, link: MindMapInlineLink): Promise<void>;
	openFileInMindMapView(file: TFile): Promise<void>;
}

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
}

function createHtmlEl<K extends keyof HTMLElementTagNameMap>(
	doc: Document,
	tag: K,
	className: string,
): HTMLElementTagNameMap[K] {
	const factory: HtmlElementFactory = doc;
	const el = factory.createElement(tag);
	if (className.length > 0) {
		el.className = className;
	}
	return el;
}

function findNodeById(
	root: MindMapNode | null,
	nodeId: string,
): MindMapNode | null {
	if (root === null) {
		return null;
	}
	if (root.id === nodeId) {
		return root;
	}
	for (const child of root.children) {
		const match = findNodeById(child, nodeId);
		if (match !== null) {
			return match;
		}
	}
	return null;
}

/**
 * Interactive embedded MindBraid renderer mounted inside a ```mindbraid Markdown
 * code block. Read-only with respect to Vault files; supports pan/zoom,
 * expand/collapse, fitting, link navigation, and reactive transclusion when
 * `source` references another note.
 */
export class ObMindCodeBlockChild extends MarkdownRenderChild {
	private readonly config: MindMapCodeBlockConfig;
	private renderer: DomSvgMindMapRenderer | null = null;
	private statusEl: HTMLElement | null = null;
	private titleEl: HTMLElement | null = null;
	private openNoteBtn: HTMLButtonElement | null = null;
	private targetFile: TFile | null = null;
	private currentRoot: MindMapNode | null = null;
	private currentSourceRevision = "codeblock-init";
	private interaction: MindMapInteractionState =
		createDefaultMindMapInteractionState();
	private initializedCollapse = false;

	public constructor(
		containerEl: HTMLElement,
		private readonly rawSource: string,
		private readonly contextSourcePath: string,
		private readonly host: ObMindCodeBlockHost,
	) {
		super(containerEl);
		this.config = parseMindMapCodeBlockSource(rawSource);
	}

	public onload(): void {
		const doc = this.containerEl.ownerDocument;
		const translator = createObMindTranslator(this.host.getMindMapLanguage());
		const wrapper = createHtmlEl(
			doc,
			"div",
			"obmind-codeblock-container obmind-view",
		);
		wrapper.dataset.obmindCodeblock = "true";

		const header = createHtmlEl(doc, "div", "obmind-codeblock-header");
		const title = createHtmlEl(doc, "span", "obmind-codeblock-title");
		title.textContent = translator.t("codeblock.badge");
		this.titleEl = title;

		const actions = createHtmlEl(doc, "div", "obmind-codeblock-actions");
		const fitBtn = createHtmlEl(doc, "button", "obmind-codeblock-btn");
		fitBtn.type = "button";
		fitBtn.textContent = translator.t("codeblock.fit");
		fitBtn.addEventListener("click", () => {
			this.renderer?.fitView();
		});

		const openBtn = createHtmlEl(doc, "button", "obmind-codeblock-btn");
		openBtn.type = "button";
		openBtn.textContent = translator.t("codeblock.open-full");
		openBtn.addEventListener("click", () => {
			const file =
				this.targetFile ??
				this.host.app.metadataCache.getFirstLinkpathDest(
					this.contextSourcePath,
					this.contextSourcePath,
				);
			if (file instanceof TFile) {
				void this.host.openFileInMindMapView(file);
			}
		});
		this.openNoteBtn = openBtn;
		actions.append(fitBtn, openBtn);
		header.append(title, actions);

		const status = createHtmlEl(doc, "div", "obmind-codeblock-status");
		status.hidden = true;
		this.statusEl = status;

		const canvas = createHtmlEl(doc, "div", "obmind-codeblock-canvas");
		canvas.style.height = `${String(this.config.height)}px`;

		wrapper.append(header, status, canvas);
		this.containerEl.replaceChildren(wrapper);

		const adapters = this.host.getCodeBlockRendererAdapters();
		this.renderer = new DomSvgMindMapRenderer(
			{
				interaction: (event) => {
					this.handleRendererEvent(event);
				},
			},
			{
				layoutEngines:
					adapters.layoutEngines ?? BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
				effects: adapters.effects,
				richContentAdapter: adapters.richContentAdapter,
			},
		);
		this.renderer.mount(canvas);
		this.renderer.setViewActive(true);

		if (this.config.source !== null) {
			this.registerEvent(
				this.host.app.vault.on("modify", (file) => {
					if (file instanceof TFile && this.targetFile?.path === file.path) {
						void this.refreshContent();
					}
				}),
			);
		}
		void this.refreshContent();
	}

	public onunload(): void {
		this.renderer?.destroy();
		this.renderer = null;
		this.statusEl = null;
		this.titleEl = null;
		this.openNoteBtn = null;
		this.currentRoot = null;
	}

	private handleRendererEvent(
		event: Parameters<ConstructorParameters<typeof DomSvgMindMapRenderer>[0]["interaction"]>[0],
	): void {
		if (event.type === "node-toggle") {
			const nextCollapsed = new Set(this.interaction.collapsedNodeIds);
			if (nextCollapsed.has(event.nodeId)) {
				nextCollapsed.delete(event.nodeId);
			} else {
				nextCollapsed.add(event.nodeId);
			}
			this.interaction = {
				...this.interaction,
				collapsedNodeIds: nextCollapsed,
			};
			this.renderCurrentTree();
			return;
		}
		if (event.type === "node-select") {
			this.interaction = {
				...this.interaction,
				selectedNodeIds: new Set([event.nodeId]),
				primarySelectedNodeId: event.nodeId,
				focusedNodeId: event.nodeId,
			};
			this.renderCurrentTree();
			return;
		}
		if (event.type === "node-hover") {
			if (this.interaction.hoveredNodeId !== event.nodeId) {
				this.interaction = {
					...this.interaction,
					hoveredNodeId: event.nodeId,
				};
				this.renderCurrentTree();
			}
			return;
		}
		if (event.type === "node-link-activate") {
			const node = findNodeById(this.currentRoot, event.nodeId);
			const link = node?.links[event.linkIndex];
			if (link !== undefined) {
				const sourcePath = this.targetFile?.path ?? this.contextSourcePath;
				void this.host.openMindMapLink(sourcePath, link);
			}
		}
	}

	public async refreshContent(): Promise<void> {
		if (this.renderer === null) {
			return;
		}
		const translator = createObMindTranslator(this.host.getMindMapLanguage());
		let markdown = this.config.inlineMarkdown;
		let sourcePath = this.contextSourcePath;
		let titleLabel = this.config.heading ?? "";

		if (this.config.source !== null) {
			const resolved = this.host.app.metadataCache.getFirstLinkpathDest(
				this.config.source,
				this.contextSourcePath,
			);
			if (!(resolved instanceof TFile)) {
				this.targetFile = null;
				if (this.statusEl !== null) {
					this.statusEl.textContent = translator.t("codeblock.source-missing", {
						source: this.config.source,
					});
					this.statusEl.hidden = false;
				}
				return;
			}
			this.targetFile = resolved;
			sourcePath = resolved.path;
			const rawFileContent = await this.host.app.vault.cachedRead(resolved);
			if (this.renderer === null) {
				return;
			}
			if (this.config.heading !== null) {
				const sliced = extractHeadingSectionMarkdown(
					rawFileContent,
					this.config.heading,
				);
				if (sliced === null) {
					if (this.statusEl !== null) {
						this.statusEl.textContent = translator.t(
							"codeblock.heading-missing",
							{
								heading: this.config.heading,
							},
						);
						this.statusEl.hidden = false;
					}
					return;
				}
				markdown = sliced;
				titleLabel = `${resolved.basename} › ${this.config.heading}`;
			} else {
				markdown = rawFileContent;
				titleLabel = resolved.basename;
			}
		} else {
			this.targetFile = null;
			const fallbackName =
				this.contextSourcePath
					.replace(/^.*[/\\]/, "")
					.replace(/\.md$/i, "") || translator.t("codeblock.badge");
			titleLabel = fallbackName;
		}

		if (this.statusEl !== null) {
			this.statusEl.hidden = true;
		}
		const baseTitle =
			titleLabel.trim().length > 0 ? titleLabel : translator.t("codeblock.badge");
		if (this.titleEl !== null) {
			this.titleEl.textContent = baseTitle;
		}
		if (this.openNoteBtn !== null) {
			this.openNoteBtn.hidden =
				this.config.source === null && this.contextSourcePath.length === 0;
		}

		const parsed = parseMarkdown(markdown, sourcePath, baseTitle);
		this.currentRoot = parsed.root;
		this.currentSourceRevision = parsed.sourceRevision;
		if (!this.initializedCollapse && this.config.collapseDepth !== null) {
			this.initializedCollapse = true;
			this.interaction = {
				...this.interaction,
				collapsedNodeIds: collectCollapsedNodeIdsAtDepth(
					parsed.root,
					this.config.collapseDepth,
				),
			};
		}
		this.renderCurrentTree();
		this.renderer.fitView();
	}

	private renderCurrentTree(): void {
		if (this.renderer === null || this.currentRoot === null) {
			return;
		}
		const basePresentation = this.host.getDefaultMindMapPresentation();
		const themed = this.host.resolveCodeBlockTheme(
			basePresentation,
			this.config.styleId,
			this.config.paletteId,
		);
		const requestedLayoutId =
			this.config.layoutEngineId ?? themed.layout.engineId;
		const engineId = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.has(
			requestedLayoutId,
		)
			? requestedLayoutId
			: themed.layout.engineId;
		const presentation: MindMapPresentation = {
			...themed,
			layout: {
				...themed.layout,
				engineId,
				orientation: this.config.direction ?? themed.layout.orientation,
			},
		};

		this.renderer.render({
			root: this.currentRoot,
			sourceRevision: this.currentSourceRevision,
			language: this.host.getMindMapLanguage(),
			colorScheme: this.resolveScheme(),
			presentation,
			interaction: this.interaction,
			interactionMode: "edit",
			topicCommandAvailability: {
				hasInternalClipboard: false,
				supportsExternalClipboard: false,
				hasCopiedNodeStyle: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});
	}

	private resolveScheme(): MindMapColorScheme {
		const themeHost = this.containerEl.closest<HTMLElement>(
			".theme-light, .theme-dark",
		);
		const hostScheme: MindMapColorScheme =
			themeHost?.classList.contains("theme-light") === true
				? "light"
				: "dark";
		return resolveMindMapColorScheme(
			this.host.getMindMapAppearanceMode(),
			hostScheme,
		);
	}
}
