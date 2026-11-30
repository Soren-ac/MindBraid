import { Component, MarkdownRenderer, Modal, Notice, Setting, type App, type TFile } from "obsidian";
import markdown from "../../assets/demo/MindBraid.md";
import syncSvg from "../../assets/demo/mindbraid-markdown-sync.svg";
import richSvg from "../../assets/demo/mindbraid-rich-preview.svg";
import paletteSvg from "../../assets/demo/mindbraid-palette-studio.svg";

const illustrations = new Map<string, { svg: string; alt: string }>([
	["mindbraid-markdown-sync.svg", { svg: syncSvg, alt: "Markdown outline and its mind map" }],
	["mindbraid-rich-preview.svg", { svg: richSvg, alt: "Examples of rich node content" }],
	["mindbraid-palette-studio.svg", { svg: paletteSvg, alt: "MindBraid style and palette examples" }],
]);

export async function createExampleMarkdown(app: App): Promise<TFile> {
	const baseFolder = "MindBraid Example";
	let folder = baseFolder;
	for (let suffix = 2; await app.vault.adapter.exists(folder); suffix++) {
		folder = `${baseFolder} ${suffix}`;
	}

	await app.vault.createFolder(folder);
	let content = markdown;
	for (const [filename, illustration] of illustrations) {
		const path = `${folder}/${filename}`;
		await app.vault.create(path, illustration.svg);
		content = content.replace(`![[${filename}]]`, `![[${path}]]`);
	}
	return app.vault.create(`${folder}/MindBraid.md`, content);
}

interface DemoModalOptions {
	readonly title: string;
	readonly saveLabel: () => string;
	readonly saveFailedMessage: () => string;
	readonly saveAndOpen: () => Promise<void>;
}

export class MindBraidDemoModal extends Modal {
	private preview: Component | null = null;
	private saving = false;

	public constructor(app: App, private readonly options: DemoModalOptions) {
		super(app);
		this.setTitle(options.title);
	}

	public override onOpen(): void {
		const preview = new Component();
		preview.load();
		this.preview = preview;
		new Setting(this.contentEl).addButton((button) => {
			button
				.setButtonText(this.options.saveLabel())
				.setCta()
				.setDisabled(this.saving)
				.onClick(async () => {
					if (this.saving) {
						return;
					}
					this.saving = true;
					button.setDisabled(true);
					try {
						await this.options.saveAndOpen();
						this.close();
					} catch {
						new Notice(this.options.saveFailedMessage());
					} finally {
						this.saving = false;
						button.setDisabled(false);
					}
				});
		});
		const body = this.contentEl.createDiv();
		const content = markdown.replace(/^---\r?\n[\s\S]+?\r?\n---\r?\n/, "");
		void this.renderPreview(content, preview, body).catch(() => {
			if (this.preview === preview) {
				body.empty();
				body.createEl("pre", { text: content });
			}
		});
	}

	public override onClose(): void {
		this.preview?.unload();
		this.preview = null;
		this.contentEl.empty();
	}

	private async renderPreview(content: string, preview: Component, body: HTMLElement): Promise<void> {
		const parts = content.split(/^- !\[\[(mindbraid-[\w-]+\.svg)\]\]\r?$/m);
		for (const [index, part] of parts.entries()) {
			if (this.preview !== preview) {
				return;
			}
			if (index % 2 === 0) {
				const section = body.createDiv();
				await MarkdownRenderer.render(this.app, part, section, "", preview);
			} else {
				const illustration = illustrations.get(part);
				if (illustration !== undefined) {
					const image = body.createEl("img", { attr: { alt: illustration.alt } });
					image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(illustration.svg)}`;
				}
			}
		}
	}
}
