import { Modal, Notice, Setting, type App } from "obsidian";

import {
	getMindMapScenarioTemplate,
	listMindMapScenarioTemplates,
	sanitizeTemplateNoteTitle,
	type MindMapTemplateId,
	type ResolvedMindMapScenarioTemplate,
} from "../application/templates";
import {
	DEFAULT_OBMIND_LANGUAGE,
	createObMindTranslator,
	localizeObMindError,
	type ObMindLanguage,
	type ObMindTranslationKey,
	type ObMindTranslator,
} from "../i18n/i18n";

export interface ObMindTemplateModalSelection {
	readonly template: ResolvedMindMapScenarioTemplate;
	readonly folderPath: string;
	readonly title: string;
	readonly destinationPath: string;
}

export interface ObMindTemplateModalOptions {
	readonly language?: ObMindLanguage;
	readonly initialFolderPath: string;
	readonly resolveDestinationPath: (folderPath: string, title: string) => string;
	readonly confirmCreate: (
		selection: ObMindTemplateModalSelection,
	) => Promise<void>;
	readonly closed?: () => void;
}

export class ObMindTemplateModal extends Modal {
	private selectedTemplateId: MindMapTemplateId = "fishbone-retrospective";
	private noteTitle: string;
	private noteTitleManuallyEdited = false;
	private folderPath: string;
	private translator: ObMindTranslator;
	private contentMounted = false;
	private creating = false;
	private forceClosing = false;

	private cardsContainer: HTMLElement | null = null;
	private readonly cardElements = new Map<MindMapTemplateId, HTMLButtonElement>();
	private destinationEl: HTMLElement | null = null;
	private previewEl: HTMLElement | null = null;
	private titleInput: HTMLInputElement | null = null;
	private folderInput: HTMLInputElement | null = null;
	private createButton: HTMLButtonElement | null = null;
	private cancelButton: HTMLButtonElement | null = null;

	public constructor(
		app: App,
		private readonly options: ObMindTemplateModalOptions,
	) {
		super(app);
		const language = options.language ?? DEFAULT_OBMIND_LANGUAGE;
		this.translator = createObMindTranslator(language);
		this.noteTitle = getMindMapScenarioTemplate(
			this.selectedTemplateId,
			language,
		).defaultNoteTitle;
		this.folderPath = options.initialFolderPath;
	}

	public override onOpen(): void {
		this.contentMounted = true;
		this.renderOpenContent();
	}

	public setLanguage(language: ObMindLanguage): void {
		if (this.translator.language === language) {
			return;
		}
		this.translator = createObMindTranslator(language);
		if (!this.noteTitleManuallyEdited) {
			this.noteTitle = getMindMapScenarioTemplate(
				this.selectedTemplateId,
				language,
			).defaultNoteTitle;
		}
		if (this.contentMounted) {
			this.renderOpenContent();
		}
	}

	public forceClose(): void {
		this.forceClosing = true;
		this.close();
	}

	public override onClose(): void {
		this.contentMounted = false;
		this.modalEl.removeClass("obmind-template-modal-shell");
		this.contentEl.empty();
		this.cardsContainer = null;
		this.cardElements.clear();
		this.destinationEl = null;
		this.previewEl = null;
		this.titleInput = null;
		this.folderInput = null;
		this.createButton = null;
		this.cancelButton = null;
		this.options.closed?.();
	}

	private renderOpenContent(): void {
		this.modalEl.addClass("obmind-template-modal-shell");
		this.titleEl.textContent = this.t("template-modal.title");
		this.contentEl.empty();
		this.contentEl.addClass("obmind-template-modal");
		this.cardElements.clear();

		this.contentEl.createDiv({
			cls: "obmind-template-subtitle",
			text: this.t("template-modal.subtitle"),
		});

		const grid = this.contentEl.createDiv("obmind-template-grid");
		this.cardsContainer = grid;
		for (const template of listMindMapScenarioTemplates(
			this.translator.language,
		)) {
			const card = grid.createEl("button", {
				cls: "obmind-template-card",
				attr: {
					type: "button",
					"data-template-id": template.id,
				},
			});
			card.createDiv({
				cls: "obmind-template-card-title",
				text: template.name,
			});
			card.createDiv({
				cls: "obmind-template-card-desc",
				text: template.description,
			});
			card.createDiv({
				cls: "obmind-template-meta",
				text: this.t("template-modal.meta", {
					layout: this.translator.t(
						`capability.layout.${template.layoutEngineId}` as ObMindTranslationKey,
					),
					style: this.translator.t(
						`capability.style.${template.styleId}` as ObMindTranslationKey,
					),
					palette: this.translator.t(
						`capability.palette.${template.paletteId}` as ObMindTranslationKey,
					),
				}),
			});
			card.addEventListener("click", () => {
				if (this.creating) {
					return;
				}
				this.selectedTemplateId = template.id;
				if (!this.noteTitleManuallyEdited) {
					this.noteTitle = template.defaultNoteTitle;
					if (this.titleInput !== null) {
						this.titleInput.value = this.noteTitle;
					}
				}
				this.renderDynamicContent();
			});
			this.cardElements.set(template.id, card);
		}

		new Setting(this.contentEl)
			.setName(this.t("template-modal.note-title"))
			.addText((text) => {
				this.titleInput = text.inputEl;
				text.setPlaceholder(this.t("template-modal.note-title-placeholder"));
				text.setValue(this.noteTitle).onChange((value) => {
					this.noteTitle = value;
					this.noteTitleManuallyEdited = value.trim().length > 0;
					this.renderDynamicContent();
				});
			});

		new Setting(this.contentEl)
			.setName(this.t("template-modal.folder"))
			.addText((text) => {
				this.folderInput = text.inputEl;
				text.setPlaceholder(this.t("template-modal.folder-placeholder"));
				text.setValue(this.folderPath).onChange((value) => {
					this.folderPath = value;
					this.renderDynamicContent();
				});
			});

		this.destinationEl = this.contentEl.createDiv(
			"obmind-template-destination",
		);
		this.contentEl.createDiv({
			cls: "obmind-template-preview-label",
			text: this.t("template-modal.preview"),
		});
		this.previewEl = this.contentEl.createEl("pre", {
			cls: "obmind-template-preview",
		});

		const footer = this.contentEl.createDiv("obmind-template-footer");
		this.cancelButton = footer.createEl("button", {
			text: this.t("template-modal.cancel"),
			attr: { type: "button" },
		});
		this.cancelButton.addEventListener("click", () => {
			if (!this.creating) {
				this.close();
			}
		});

		this.createButton = footer.createEl("button", {
			cls: "mod-cta",
			text: this.t("template-modal.create"),
			attr: { type: "button" },
		});
		this.createButton.addEventListener("click", () => {
			void this.handleCreate();
		});

		this.renderDynamicContent();
	}

	private renderDynamicContent(): void {
		const template = getMindMapScenarioTemplate(
			this.selectedTemplateId,
			this.translator.language,
		);
		for (const [templateId, card] of this.cardElements) {
			const selected = templateId === this.selectedTemplateId;
			card.dataset.selected = selected ? "true" : "false";
			card.setAttribute("aria-pressed", selected ? "true" : "false");
			card.disabled = this.creating;
		}
		if (this.destinationEl !== null) {
			const safeTitle = sanitizeTemplateNoteTitle(
				this.noteTitle,
				template.defaultNoteTitle,
			);
			const destinationPath = this.options.resolveDestinationPath(
				this.folderPath,
				safeTitle,
			);
			this.destinationEl.textContent = this.t("template-modal.destination", {
				path: destinationPath,
			});
		}
		if (this.previewEl !== null) {
			this.previewEl.textContent = template.markdown;
		}
		if (this.createButton !== null) {
			this.createButton.disabled = this.creating;
			this.createButton.textContent = this.creating
				? this.t("template-modal.creating")
				: this.t("template-modal.create");
		}
		if (this.cancelButton !== null) {
			this.cancelButton.disabled = this.creating;
		}
		if (this.titleInput !== null) {
			this.titleInput.disabled = this.creating;
		}
		if (this.folderInput !== null) {
			this.folderInput.disabled = this.creating;
		}
		if (this.cardsContainer !== null) {
			this.cardsContainer.setAttribute(
				"aria-busy",
				this.creating ? "true" : "false",
			);
		}
	}

	private async handleCreate(): Promise<void> {
		if (this.creating) {
			return;
		}
		const template = getMindMapScenarioTemplate(
			this.selectedTemplateId,
			this.translator.language,
		);
		const safeTitle = sanitizeTemplateNoteTitle(
			this.noteTitle,
			template.defaultNoteTitle,
		);
		const destinationPath = this.options.resolveDestinationPath(
			this.folderPath,
			safeTitle,
		);
		this.creating = true;
		this.renderDynamicContent();
		try {
			await this.options.confirmCreate({
				template,
				folderPath: this.folderPath,
				title: safeTitle,
				destinationPath,
			});
			this.creating = false;
			this.close();
		} catch (error: unknown) {
			this.creating = false;
			if (this.forceClosing) {
				return;
			}
			this.renderDynamicContent();
			new Notice(
				localizeObMindError(
					error,
					this.translator,
					"notice.template-create-failed",
				),
			);
		}
	}

	private t(
		key: ObMindTranslationKey,
		values?: Readonly<Record<string, string | number>>,
	): string {
		return this.translator.t(key, values);
	}
}
