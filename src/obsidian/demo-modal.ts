import { Component, MarkdownRenderer, Modal, type App } from "obsidian";
import markdown from "../../assets/demo/MindBraid.md";
import syncSvg from "../../assets/demo/mindbraid-markdown-sync.svg";
import richSvg from "../../assets/demo/mindbraid-rich-preview.svg";
import paletteSvg from "../../assets/demo/mindbraid-palette-studio.svg";

const illustrations = new Map<string, { svg: string; alt: string }>([
	["mindbraid-markdown-sync.svg", { svg: syncSvg, alt: "Markdown outline and its mind map" }],
	["mindbraid-rich-preview.svg", { svg: richSvg, alt: "Examples of rich node content" }],
	["mindbraid-palette-studio.svg", { svg: paletteSvg, alt: "MindBraid style and palette examples" }],
]);

export class MindBraidDemoModal extends Modal {
	private preview: Component | null = null;

	public constructor(app: App, title: string) {
		super(app);
		this.setTitle(title);
	}

	public override onOpen(): void {
		const preview = new Component();
		preview.load();
		this.preview = preview;
		const content = markdown.replace(/^---\r?\n[\s\S]+?\r?\n---\r?\n/, "");
		void this.renderPreview(content, preview).catch(() => {
			if (this.preview === preview) {
				this.contentEl.empty();
				this.contentEl.createEl("pre", { text: content });
			}
		});
	}

	public override onClose(): void {
		this.preview?.unload();
		this.preview = null;
		this.contentEl.empty();
	}

	private async renderPreview(content: string, preview: Component): Promise<void> {
		const parts = content.split(/^- !\[\[(mindbraid-[\w-]+\.svg)\]\]\r?$/m);
		for (const [index, part] of parts.entries()) {
			if (this.preview !== preview) {
				return;
			}
			if (index % 2 === 0) {
				const section = this.contentEl.createDiv();
				await MarkdownRenderer.render(this.app, part, section, "", preview);
			} else {
				const illustration = illustrations.get(part);
				if (illustration !== undefined) {
					const image = this.contentEl.createEl("img", { attr: { alt: illustration.alt } });
					image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(illustration.svg)}`;
				}
			}
		}
	}
}
