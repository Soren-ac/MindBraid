import type { MindMapDocument, MindMapNode } from "../../core/model";
import { createMarkdownSourceRevision, parseMarkdown } from "../../core/parser";
import {
	findMindMapNodeAtLine,
	findUnsupportedListContinuationLine,
	getLeadingWhitespace,
	getLineStartOffset,
	getStructuralSourceRange,
	indexMindMapNodes,
	splitMutationContent,
} from "./node-mutation";

export type NodeExtractErrorCode =
	| "stale-source"
	| "stale-node"
	| "root-not-supported"
	| "unsupported-continuation"
	| "unsafe-result";

export class NodeExtractError extends Error {
	public constructor(
		public readonly code: NodeExtractErrorCode,
		message: string,
	) {
		super(message);
		this.name = "NodeExtractError";
	}
}

export interface BranchExtractionRequest {
	readonly document: MindMapDocument;
	readonly content: string;
	readonly sourceRevision: string;
	readonly nodeId: string;
	/** Optional explicit wikilink target (without `[[ ]]`) chosen by host. */
	readonly linkTarget?: string;
}

export interface BranchExtractionPlan {
	readonly nodeId: string;
	readonly nodeLine: number;
	readonly suggestedNoteTitle: string;
	readonly linkTarget: string;
	readonly extractedNoteContent: string;
	readonly sourceRevision: string;
	readonly updatedSourceRevision: string;
	readonly updatedContent: string;
	readonly replacementStartOffset: number;
	readonly replacementEndOffset: number;
	readonly replacementText: string;
}

const HEADING_PREFIX_RE = /^( {0,3})(#{1,6})([ \t]+.*|[ \t]*)$/;
const UNSAFE_FILENAME_CHAR_RE = /[\\/:*?"<>|#^[\]]/g;
const IMAGE_EXTENSION_RE = /\.(?:png|jpe?g|gif|webp|svg|bmp|avif)$/i;

export function sanitizeExtractedNoteTitle(rawTitle: string): string {
	const cleaned = rawTitle
		.replace(UNSAFE_FILENAME_CHAR_RE, " ")
		.replace(/\s+/g, " ")
		.trim();
	return cleaned.length > 0 ? cleaned.slice(0, 80) : "Extracted branch";
}

function measureIndentWidth(prefix: string): number {
	let width = 0;
	for (const ch of prefix) {
		width += ch === "\t" ? 4 : 1;
	}
	return width;
}

function dedentLineByWidth(line: string, removeWidth: number): string {
	if (removeWidth <= 0 || line.trim().length === 0) {
		return line.trim().length === 0 ? "" : line;
	}
	let remaining = removeWidth;
	let cursor = 0;
	while (cursor < line.length && remaining > 0) {
		const ch = line[cursor];
		if (ch === " ") {
			remaining -= 1;
			cursor += 1;
		} else if (ch === "\t") {
			remaining -= Math.min(remaining, 4);
			cursor += 1;
		} else {
			break;
		}
	}
	return line.slice(cursor);
}

function formatExtractedSubtreeNote(
	node: Exclude<MindMapNode, { readonly kind: "root" }>,
	sliceLines: readonly string[],
	headingLines: ReadonlySet<number>,
	noteTitle: string,
	eol: string,
): string {
	if (node.kind === "heading") {
		const levelShift = Math.max(0, node.level - 1);
		const normalizedLines = sliceLines.map((line, index) => {
			if (index === 0) {
				return `# ${noteTitle}`;
			}
			const headingMatch = headingLines.has(node.source.line + index)
				? HEADING_PREFIX_RE.exec(line)
				: null;
			if (headingMatch !== null && levelShift > 0) {
				const oldHashes = headingMatch[2] ?? "#";
				const newLevel = Math.max(1, oldHashes.length - levelShift);
				return `${"#".repeat(newLevel)}${headingMatch[3] ?? ""}`;
			}
			return line;
		});
		return normalizedLines.join(eol).trimEnd() + eol;
	}

	const baseIndentWidth = measureIndentWidth(getLeadingWhitespace(node.sourceLine));
	const childIndentWidth =
		sliceLines.slice(1).reduce((minIndent, line) => {
			if (!/^[ \t]*(?:[-*+]|\d+\.)[ \t]/.test(line)) {
				return minIndent;
			}
			const width = measureIndentWidth(getLeadingWhitespace(line));
			return width > baseIndentWidth ? Math.min(minIndent, width) : minIndent;
		}, Number.POSITIVE_INFINITY);
	const effectiveRemoveWidth = Number.isFinite(childIndentWidth)
		? childIndentWidth
		: baseIndentWidth + 2;
	const normalizedLines: string[] = [`# ${noteTitle}`];
	for (let index = 1; index < sliceLines.length; index += 1) {
		const line = sliceLines[index] ?? "";
		normalizedLines.push(dedentLineByWidth(line, effectiveRemoveWidth));
	}
	return normalizedLines.join(eol).trimEnd() + eol;
}

/**
 * Plans extracting one non-root heading or list branch into clean standalone
 * Markdown note content while replacing the original subtree with a wikilink
 * topic pointing to the newly created note.
 */
export function planBranchExtractionInContent(
	request: BranchExtractionRequest,
): BranchExtractionPlan {
	const actualRevision = createMarkdownSourceRevision(request.content);
	if (
		request.document.sourceRevision !== request.sourceRevision ||
		actualRevision !== request.sourceRevision
	) {
		throw new NodeExtractError(
			"stale-source",
			"Source note changed before the branch could be extracted.",
		);
	}

	const index = indexMindMapNodes(request.document.root);
	const entry = index.get(request.nodeId);
	if (entry === undefined) {
		throw new NodeExtractError(
			"stale-node",
			"Selected branch no longer exists in the document.",
		);
	}
	if (entry.node.kind === "root") {
		throw new NodeExtractError(
			"root-not-supported",
			"The root topic cannot be extracted into a separate note.",
		);
	}

	const split = splitMutationContent(request.content);
	if (
		entry.node.kind === "list" &&
		findUnsupportedListContinuationLine(
			entry.node,
			index,
			split.lines,
			split.contentLineCount,
		) !== null
	) {
		throw new NodeExtractError(
			"unsupported-continuation",
			"Selected list item contains unsupported continuation syntax.",
		);
	}

	const range = getStructuralSourceRange(
		entry.node,
		index,
		split.contentLineCount,
	);
	const sliceLines = split.lines
		.slice(range.startLine, range.endLineExclusive)
		.map((line) => line.text);

	const suggestedNoteTitle = sanitizeExtractedNoteTitle(entry.node.text);
	const cleanTarget = (request.linkTarget ?? suggestedNoteTitle).trim() || suggestedNoteTitle;
	const eol = split.preferredTerminator;
	const headingLines = new Set<number>();
	for (const { node } of index.values()) {
		if (
			node.kind === "heading" &&
			node.source.line >= range.startLine &&
			node.source.line < range.endLineExclusive
		) {
			headingLines.add(node.source.line);
		}
	}
	const extractedNoteContent = formatExtractedSubtreeNote(
		entry.node,
		sliceLines,
		headingLines,
		suggestedNoteTitle,
		eol,
	);

	const replacementLine =
		entry.node.kind === "heading"
			? `${"#".repeat(entry.node.level)} [[${cleanTarget}]]`
			: `${getLeadingWhitespace(entry.node.sourceLine)}${entry.node.marker} [[${cleanTarget}]]`;
	const lastSliceTerminator =
		split.lines[range.endLineExclusive - 1]?.terminator ?? "";
	const replacementText = replacementLine + lastSliceTerminator;

	const replacementStartOffset = getLineStartOffset(split, range.startLine);
	const replacementEndOffset = getLineStartOffset(split, range.endLineExclusive);
	const updatedContent =
		request.content.slice(0, replacementStartOffset) +
		replacementText +
		request.content.slice(replacementEndOffset);

	const reparsed = parseMarkdown(
		updatedContent,
		request.document.root.source.path,
		"",
	);
	const verifiedNode = findMindMapNodeAtLine(reparsed.root, range.startLine);
	if (verifiedNode === null) {
		throw new NodeExtractError(
			"unsafe-result",
			"Extracting branch did not leave a valid link topic in the source note.",
		);
	}

	return {
		nodeId: entry.node.id,
		nodeLine: range.startLine,
		suggestedNoteTitle,
		linkTarget: cleanTarget,
		extractedNoteContent,
		sourceRevision: actualRevision,
		updatedSourceRevision: createMarkdownSourceRevision(updatedContent),
		updatedContent,
		replacementStartOffset,
		replacementEndOffset,
		replacementText,
	};
}

/**
 * Converts text or an Obsidian URI dropped onto a canvas node from File
 * Explorer or OS drag-and-drop into safe single-line topic text.
 */
export function resolveExternalDropTopicText(payload: {
	readonly droppedText: string;
	readonly obsidianUri?: string;
}): string | null {
	const rawUri = payload.obsidianUri?.trim() ?? "";
	if (rawUri.startsWith("obsidian://")) {
		const match = /[?&]file=([^&]+)/i.exec(rawUri);
		if (match !== null) {
			try {
				const decoded = decodeURIComponent(match[1] ?? "").trim();
				if (decoded.length > 0) {
					if (IMAGE_EXTENSION_RE.test(decoded)) {
						return `![[${decoded}]]`;
					}
					return `[[${decoded.replace(/\.md$/i, "")}]]`;
				}
			} catch {
				// Fall through to plain text parsing.
			}
		}
	}

	const firstLine = payload.droppedText
		.replace(/\r\n|\r/g, "\n")
		.split("\n")
		.map((line) => line.trim())
		.find((line) => line.length > 0);
	if (firstLine === undefined) {
		return null;
	}
	if (firstLine.startsWith("obsidian://")) {
		return resolveExternalDropTopicText({
			droppedText: "",
			obsidianUri: firstLine,
		});
	}
	if (IMAGE_EXTENSION_RE.test(firstLine) && !firstLine.includes("[[")) {
		return `![[${firstLine}]]`;
	}
	if (/\.md$/i.test(firstLine) && !firstLine.includes("[[")) {
		return `[[${firstLine.replace(/\.md$/i, "")}]]`;
	}
	return firstLine.slice(0, 240);
}
