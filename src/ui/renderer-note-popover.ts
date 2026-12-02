import {
	tokenizeMindMapInlineDisplay,
	type MindMapInlineDisplayToken,
} from "../core/inline-markdown";
import type {
	MindMapFrontmatterSummary,
	MindMapNodeBodyBlock,
} from "../core/model";
import type { MindMapRendererRichContentAdapter } from "./render-contract";

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
}

interface SvgElementFactory {
	createElementNS<K extends keyof SVGElementTagNameMap>(
		namespaceURI: "http://www.w3.org/2000/svg",
		qualifiedName: K,
	): SVGElementTagNameMap[K];
}

interface FragmentFactory {
	createDocumentFragment(): DocumentFragment;
}

const SVG_XMLNS = "http://www.w3.org/2000/svg";
const OBSIDIAN_CALLOUT_BLOCK_RE =
	/^\[!([a-zA-Z0-9_-]+)\][+-]?(?:[ \t]+([^\n]*))?(?:\n([\s\S]*))?$/;

export type MindMapInlineDisplayTokenAppender = (
	fragment: DocumentFragment,
	ownerDocument: Document,
	displayTokens: readonly MindMapInlineDisplayToken[],
	richContentAdapter: MindMapRendererRichContentAdapter | null,
) => void;

function createHtmlElement<K extends keyof HTMLElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
): HTMLElementTagNameMap[K] {
	const factory: HtmlElementFactory = ownerDocument;
	return factory.createElement(tagName);
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
): SVGElementTagNameMap[K] {
	const factory: SvgElementFactory = ownerDocument;
	return factory.createElementNS(SVG_XMLNS, tagName);
}

function createDomFragment(ownerDocument: Document): DocumentFragment {
	const factory: FragmentFactory = ownerDocument;
	return factory.createDocumentFragment();
}

export function createFrontmatterSummaryElement(
	ownerDocument: Document,
	frontmatter: MindMapFrontmatterSummary,
): HTMLElement {
	const container = createHtmlElement(ownerDocument, "div");
	container.className = "obmind-node-note-frontmatter";
	for (const tag of frontmatter.tags) {
		const chip = createHtmlElement(ownerDocument, "span");
		chip.className = "obmind-node-note-fm-tag";
		chip.textContent = `#${tag}`;
		container.append(chip);
	}
	for (const prop of frontmatter.properties) {
		const item = createHtmlElement(ownerDocument, "span");
		item.className = "obmind-node-note-fm-prop";
		const keyEl = createHtmlElement(ownerDocument, "strong");
		keyEl.textContent = `${prop.key}: `;
		const valEl = createHtmlElement(ownerDocument, "span");
		valEl.textContent = prop.value;
		item.append(keyEl, valEl);
		container.append(item);
	}
	return container;
}

export function formatEditableBodyNotesMarkdown(
	notes: readonly MindMapNodeBodyBlock[],
): string {
	return notes
		.map((block) => {
			switch (block.kind) {
				case "code":
					return `\`\`\`${block.language ?? ""}\n${block.text}\n\`\`\``;
				case "blockquote":
					return block.text
						.split("\n")
						.map((line) => (line.length > 0 ? `> ${line}` : ">"))
						.join("\n");
				case "math":
					return `$$\n${block.text}\n$$`;
				case "table":
				case "paragraph":
					return block.text;
			}
		})
		.join("\n\n");
}

function parseMarkdownTableRowCells(line: string): readonly string[] {
	return line
		.trim()
		.replace(/^\|/, "")
		.replace(/\|$/, "")
		.split("|")
		.map((cell) => cell.trim());
}

function appendRichNoteInlineLines(
	target: HTMLElement,
	ownerDocument: Document,
	source: string,
	richContentAdapter: MindMapRendererRichContentAdapter | null,
	appendInlineTokens: MindMapInlineDisplayTokenAppender,
): void {
	const lines = source.split("\n");
	const fragment = createDomFragment(ownerDocument);
	for (let index = 0; index < lines.length; index += 1) {
		if (index > 0) {
			fragment.append(ownerDocument.createTextNode("\n"));
		}
		const line = lines[index] ?? "";
		if (line.length === 0) {
			continue;
		}
		appendInlineTokens(
			fragment,
			ownerDocument,
			tokenizeMindMapInlineDisplay(line),
			richContentAdapter,
		);
	}
	target.append(fragment);
}

export function createNodeNoteBlockElement(
	ownerDocument: Document,
	block: MindMapNodeBodyBlock,
	richContentAdapter: MindMapRendererRichContentAdapter | null,
	appendInlineTokens: MindMapInlineDisplayTokenAppender,
	sourcePath = "",
	registerCleanup?: (cleanup: () => void) => void,
): HTMLElement {
	if (block.kind === "table") {
		const wrapper = createHtmlElement(ownerDocument, "div");
		wrapper.className = "obmind-node-note-block obmind-node-note-block-table";
		const table = createHtmlElement(ownerDocument, "table");
		table.className = "obmind-node-note-table";
		const rows = block.text.split("\n");
		const headerCells = parseMarkdownTableRowCells(rows[0] ?? "");
		if (headerCells.length > 0) {
			const thead = createHtmlElement(ownerDocument, "thead");
			const tr = createHtmlElement(ownerDocument, "tr");
			for (const cell of headerCells) {
				const th = createHtmlElement(ownerDocument, "th");
				appendRichNoteInlineLines(
					th,
					ownerDocument,
					cell,
					richContentAdapter,
					appendInlineTokens,
				);
				tr.append(th);
			}
			thead.append(tr);
			table.append(thead);
		}
		if (rows.length > 2) {
			const tbody = createHtmlElement(ownerDocument, "tbody");
			for (let rowIndex = 2; rowIndex < rows.length; rowIndex += 1) {
				const tr = createHtmlElement(ownerDocument, "tr");
				const cells = parseMarkdownTableRowCells(rows[rowIndex] ?? "");
				for (const cell of cells) {
					const td = createHtmlElement(ownerDocument, "td");
					appendRichNoteInlineLines(
						td,
						ownerDocument,
						cell,
						richContentAdapter,
						appendInlineTokens,
					);
					tr.append(td);
				}
				tbody.append(tr);
			}
			table.append(tbody);
		}
		wrapper.append(table);
		return wrapper;
	}
	if (block.kind === "math") {
		const mathEl = createHtmlElement(ownerDocument, "div");
		mathEl.className = "obmind-node-note-block obmind-node-note-block-math";
		const rendered =
			richContentAdapter?.renderBlockMath?.(block.text, mathEl) === true ||
			richContentAdapter?.renderInlineMath?.(block.text, mathEl) === true;
		if (!rendered) {
			const code = createHtmlElement(ownerDocument, "code");
			code.textContent = `$$${block.text}$$`;
			mathEl.append(code);
		}
		return mathEl;
	}
	if (block.kind === "code") {
		if (richContentAdapter?.renderCodeBlock !== undefined) {
			const container = createHtmlElement(ownerDocument, "div");
			container.className =
				"obmind-node-note-block obmind-node-note-block-code obmind-node-note-code-rich markdown-rendered";
			if (block.language !== undefined && block.language.length > 0) {
				container.dataset.obmindCodeLang = block.language;
			}
			const result = richContentAdapter.renderCodeBlock(
				block.text,
				block.language,
				container,
				sourcePath,
			);
			if (typeof result === "function") {
				registerCleanup?.(result);
				return container;
			}
			if (result === true) {
				return container;
			}
		}
		const pre = createHtmlElement(ownerDocument, "pre");
		pre.className = "obmind-node-note-block obmind-node-note-block-code";
		if (block.language !== undefined && block.language.length > 0) {
			pre.dataset.obmindCodeLang = block.language;
		}
		const code = createHtmlElement(ownerDocument, "code");
		code.textContent = block.text;
		pre.append(code);
		return pre;
	}
	if (block.kind === "blockquote") {
		const quote = createHtmlElement(ownerDocument, "blockquote");
		quote.className = "obmind-node-note-block obmind-node-note-block-quote";
		const calloutMatch = OBSIDIAN_CALLOUT_BLOCK_RE.exec(block.text.trim());
		if (calloutMatch !== null) {
			const kind = (calloutMatch[1] ?? "note").toLowerCase();
			const inlineTitleOrText = (calloutMatch[2] ?? "").trim();
			const trailingBody = (calloutMatch[3] ?? "").trim();
			quote.classList.add("obmind-node-note-block-callout");
			quote.dataset.obmindCalloutKind = kind;

			const header = createHtmlElement(ownerDocument, "div");
			header.className = "obmind-node-note-callout-header";
			const badge = createHtmlElement(ownerDocument, "span");
			badge.className = "obmind-node-note-callout-badge";
			badge.textContent = kind.toUpperCase();
			header.append(badge);

			if (trailingBody.length > 0) {
				if (inlineTitleOrText.length > 0) {
					const titleSpan = createHtmlElement(ownerDocument, "span");
					titleSpan.className = "obmind-node-note-callout-title";
					appendRichNoteInlineLines(
						titleSpan,
						ownerDocument,
						inlineTitleOrText,
						richContentAdapter,
						appendInlineTokens,
					);
					header.append(titleSpan);
				}
				quote.append(header);
				const bodyEl = createHtmlElement(ownerDocument, "div");
				bodyEl.className = "obmind-node-note-callout-body";
				appendRichNoteInlineLines(
					bodyEl,
					ownerDocument,
					trailingBody,
					richContentAdapter,
					appendInlineTokens,
				);
				quote.append(bodyEl);
			} else {
				quote.append(header);
				if (inlineTitleOrText.length > 0) {
					const bodyEl = createHtmlElement(ownerDocument, "div");
					bodyEl.className = "obmind-node-note-callout-body";
					appendRichNoteInlineLines(
						bodyEl,
						ownerDocument,
						inlineTitleOrText,
						richContentAdapter,
						appendInlineTokens,
					);
					quote.append(bodyEl);
				}
			}
			return quote;
		}
		appendRichNoteInlineLines(
			quote,
			ownerDocument,
			block.text,
			richContentAdapter,
			appendInlineTokens,
		);
		return quote;
	}
	const paragraph = createHtmlElement(ownerDocument, "p");
	paragraph.className =
		"obmind-node-note-block obmind-node-note-block-paragraph";
	appendRichNoteInlineLines(
		paragraph,
		ownerDocument,
		block.text,
		richContentAdapter,
		appendInlineTokens,
	);
	return paragraph;
}

export function createMindMapNodeNoteIcon(
	ownerDocument: Document,
): SVGSVGElement {
	const icon = createSvgElement(ownerDocument, "svg");
	icon.classList.add("obmind-node-note-icon");
	icon.setAttribute("viewBox", "0 0 16 16");
	icon.setAttribute("width", "12");
	icon.setAttribute("height", "12");
	icon.setAttribute("aria-hidden", "true");
	icon.setAttribute("focusable", "false");
	const docPath = createSvgElement(ownerDocument, "path");
	docPath.setAttribute(
		"d",
		"M4 2.5h5.5L12.5 5.5v8a1 1 0 0 1-1 1h-7.5a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z",
	);
	const foldPath = createSvgElement(ownerDocument, "path");
	foldPath.setAttribute("d", "M9.5 2.5v3h3");
	const linePath = createSvgElement(ownerDocument, "path");
	linePath.setAttribute("d", "M5.5 8.5h5M5.5 11h3.5");
	icon.append(docPath, foldPath, linePath);
	return icon;
}
