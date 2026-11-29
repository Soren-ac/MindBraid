import type {
	MindMapDocument,
	MindMapFrontmatterProperty,
	MindMapFrontmatterSummary,
	MindMapHeadingLevel,
	MindMapInlineLink,
	MindMapListMarker,
	MindMapNode,
	MindMapNodeBodyBlock,
	MindMapNodeBodyBlockKind,
	MindMapTaskState,
	SourceLocation,
} from "./model";
import { projectInlineMarkdown } from "./inline-markdown";

const MAX_BODY_NOTES_PER_NODE = 32;
const MAX_BODY_NOTE_CHARS = 4_096;
const MAX_FRONTMATTER_PROPERTIES = 32;

interface HeadingFrame {
	level: number;
	node: MutableHeadingMindMapNode;
}

interface ListFrame {
	indent: number;
	node: MutableMindMapNode;
}

interface Fence {
	character: "`" | "~";
	length: number;
	language: string;
	startLine: number;
	owner: MutableMindMapNode;
	lines: string[];
}

interface MathFence {
	startLine: number;
	owner: MutableMindMapNode;
	lines: string[];
}

interface BodyBuffer {
	kind: Exclude<MindMapNodeBodyBlockKind, "code" | "math" | "table">;
	owner: MutableMindMapNode;
	startLine: number;
	endLine: number;
	lines: string[];
}

interface MutableBaseMindMapNode {
	id: string;
	text: string;
	rawText?: string;
	links: MindMapInlineLink[];
	bodyNotes?: MindMapNodeBodyBlock[];
	source: SourceLocation;
	children: MutableMindMapNode[];
}

interface MutableRootMindMapNode extends MutableBaseMindMapNode {
	kind: "root";
}

interface MutableHeadingMindMapNode extends MutableBaseMindMapNode {
	kind: "heading";
	level: MindMapHeadingLevel;
	sourceLine: string;
}

interface MutableListMindMapNode extends MutableBaseMindMapNode {
	kind: "list";
	marker: MindMapListMarker;
	ordered: boolean;
	ordinal: number | null;
	taskState: MindMapTaskState | null;
	sourceLine: string;
}

type MutableMindMapNode =
	| MutableRootMindMapNode
	| MutableHeadingMindMapNode
	| MutableListMindMapNode;

interface ExtractedTask {
	text: string;
	taskState: MindMapTaskState | null;
}

const HEADING_PATTERN = /^( {0,3})(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/;
const LIST_PATTERN = /^([ \t]*)([-*+]|\d+\.)(?:[ \t]+(.*))?$/;
const TASK_PATTERN = /^\[([ xX])\](?:[ \t]+|$)(.*)$/;
const FRONTMATTER_OPEN_PATTERN = /^---[ \t]*$/;
const FRONTMATTER_CLOSE_PATTERN = /^(?:---|\.\.\.)[ \t]*$/;
const FENCE_OPEN_PATTERN = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const FENCE_CLOSE_PATTERN = /^ {0,3}([`~]{3,})[ \t]*$/;
const BLOCKQUOTE_PATTERN = /^[ \t]*>/;
const TABLE_SEPARATOR_PATTERN =
	/^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(?:\|[ \t]*:?-{3,}:?[ \t]*)+\|?[ \t]*$/;
const SINGLE_LINE_DISPLAY_MATH_PATTERN = /^[ \t]*\$\$(.+?)\$\$[ \t]*$/;
const DISPLAY_MATH_FENCE_PATTERN = /^[ \t]*\$\$[ \t]*$/;
const THEMATIC_BREAK_PATTERN =
	/^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;

/**
 * Convert the supported structural subset of Markdown into a mind-map tree.
 *
 * This parser deliberately has no Obsidian or DOM dependencies. It is a
 * line-oriented parser for the MVP rules rather than a complete CommonMark
 * implementation.
 */
export function parseMarkdown(
	content: string,
	filePath: string,
	basename: string,
): MindMapDocument {
	const normalizedContent = normalizeContent(content);
	const lines = normalizedContent.split("\n");
	const root = createRootNode(basename, filePath);
	const headingStack: HeadingFrame[] = [];
	let latestHeading: MutableHeadingMindMapNode | undefined;
	let listStack: ListFrame[] = [];
	let listAnchor: MutableMindMapNode = root;
	let fence: Fence | undefined;
	let mathFence: MathFence | undefined;
	let bodyBuffer: BodyBuffer | null = null;
	const frontmatterLines: string[] = [];
	let inFrontmatter =
		lines.length > 0 && FRONTMATTER_OPEN_PATTERN.test(lines[0] ?? "");

	const flushBodyBuffer = (): void => {
		if (bodyBuffer === null) {
			return;
		}
		appendBodyNote(bodyBuffer.owner, {
			kind: bodyBuffer.kind,
			text: clampBodyNoteText(bodyBuffer.lines.join("\n")),
			startLine: bodyBuffer.startLine,
			endLine: bodyBuffer.endLine,
		});
		bodyBuffer = null;
	};

	const resolveNonStructuralOwner = (line: string): MutableMindMapNode => {
		const topList = listStack[listStack.length - 1];
		if (topList !== undefined) {
			const leadingWidth = getIndentWidth(
				/^[ \t]*/.exec(line)?.[0] ?? "",
			);
			if (leadingWidth > topList.indent) {
				return topList.node;
			}
		}
		return latestHeading ?? root;
	};

	const resetListBlock = (): void => {
		listStack = [];
		listAnchor = latestHeading ?? root;
	};

	for (let lineNumber = 0; lineNumber < lines.length; lineNumber += 1) {
		const line = lines[lineNumber] ?? "";

		if (inFrontmatter) {
			if (
				lineNumber > 0 &&
				FRONTMATTER_CLOSE_PATTERN.test(line)
			) {
				inFrontmatter = false;
			} else if (lineNumber > 0 && frontmatterLines.length < 128) {
				frontmatterLines.push(line);
			}
			continue;
		}

		if (mathFence !== undefined) {
			if (DISPLAY_MATH_FENCE_PATTERN.test(line)) {
				const mathText = clampBodyNoteText(mathFence.lines.join("\n"));
				if (mathText.length > 0) {
					appendBodyNote(mathFence.owner, {
						kind: "math",
						text: mathText,
						startLine: mathFence.startLine,
						endLine: lineNumber,
					});
				}
				mathFence = undefined;
			} else if (mathFence.lines.join("\n").length < MAX_BODY_NOTE_CHARS) {
				mathFence.lines.push(line);
			}
			continue;
		}

		if (fence) {
			if (isFenceClose(line, fence)) {
				const codeText = clampBodyNoteText(fence.lines.join("\n"));
				if (codeText.length > 0) {
					appendBodyNote(fence.owner, {
						kind: "code",
						text: codeText,
						...(fence.language.length > 0
							? { language: fence.language }
							: {}),
						startLine: fence.startLine,
						endLine: lineNumber,
					});
				}
				fence = undefined;
			} else if (fence.lines.join("\n").length < MAX_BODY_NOTE_CHARS) {
				fence.lines.push(line);
			}
			continue;
		}

		if (BLOCKQUOTE_PATTERN.test(line)) {
			const owner = resolveNonStructuralOwner(line);
			if (owner === (latestHeading ?? root)) {
				resetListBlock();
			}
			const quoteText = line.replace(/^[ \t]*>[ \t]?/, "");
			if (
				bodyBuffer !== null &&
				(bodyBuffer.kind !== "blockquote" || bodyBuffer.owner !== owner)
			) {
				flushBodyBuffer();
			}
			if (bodyBuffer === null) {
				bodyBuffer = {
					kind: "blockquote",
					owner,
					startLine: lineNumber,
					endLine: lineNumber,
					lines: [quoteText],
				};
			} else {
				bodyBuffer.endLine = lineNumber;
				bodyBuffer.lines.push(quoteText);
			}
			continue;
		}

		const fenceOpen = getFenceOpen(line, lineNumber, resolveNonStructuralOwner(line));
		if (fenceOpen) {
			flushBodyBuffer();
			fence = fenceOpen;
			resetListBlock();
			continue;
		}

		const singleLineMath = SINGLE_LINE_DISPLAY_MATH_PATTERN.exec(line);
		if (singleLineMath !== null) {
			flushBodyBuffer();
			const owner = resolveNonStructuralOwner(line);
			if (owner === (latestHeading ?? root)) {
				resetListBlock();
			}
			const mathText = clampBodyNoteText(singleLineMath[1] ?? "");
			if (mathText.length > 0) {
				appendBodyNote(owner, {
					kind: "math",
					text: mathText,
					startLine: lineNumber,
					endLine: lineNumber,
				});
			}
			continue;
		}

		if (DISPLAY_MATH_FENCE_PATTERN.test(line)) {
			flushBodyBuffer();
			const owner = resolveNonStructuralOwner(line);
			if (owner === (latestHeading ?? root)) {
				resetListBlock();
			}
			mathFence = {
				startLine: lineNumber,
				owner,
				lines: [],
			};
			continue;
		}

		const headingMatch = HEADING_PATTERN.exec(line);
		if (headingMatch) {
			flushBodyBuffer();
			resetListBlock();

			const level = toHeadingLevel(headingMatch[2]?.length ?? 1);
			const rawText = removeClosingHeadingMarker(headingMatch[3] ?? "");
			const projection = projectInlineMarkdown(rawText);
			const node = createHeadingNode(
				projection.visibleText,
				rawText.trim(),
				projection.links,
				filePath,
				lineNumber,
				headingMatch[1]?.length ?? 0,
				level,
				line,
			);

			while (
				headingStack.length > 0 &&
				(headingStack[headingStack.length - 1]?.level ?? 0) >= level
			) {
				headingStack.pop();
			}

			const parent =
				headingStack[headingStack.length - 1]?.node ?? root;
			parent.children.push(node);
			headingStack.push({ level, node });
			latestHeading = node;
			listAnchor = node;
			continue;
		}

		const listMatch = THEMATIC_BREAK_PATTERN.test(line)
			? null
			: LIST_PATTERN.exec(line);
		if (listMatch) {
			flushBodyBuffer();
			const leadingWhitespace = listMatch[1] ?? "";
			const indent = getIndentWidth(leadingWhitespace);

			// Four-space indentation outside an active list is an indented code
			// block, not a new list block.
			if (listStack.length === 0 && indent >= 4) {
				appendBodyNote(resolveNonStructuralOwner(line), {
					kind: "code",
					text: clampBodyNoteText(line.replace(/^(?:\t| {4})/, "")),
					startLine: lineNumber,
					endLine: lineNumber,
				});
				resetListBlock();
				continue;
			}

			if (listStack.length === 0) {
				listAnchor = latestHeading ?? root;
			}

			while (
				listStack.length > 0 &&
				(listStack[listStack.length - 1]?.indent ?? -1) >= indent
			) {
				listStack.pop();
			}

			const marker = toListMarker(listMatch[2] ?? "-");
			const extractedTask = extractTask(listMatch[3] ?? "");
			const projection = projectInlineMarkdown(extractedTask.text);
			const node = createListNode(
				projection.visibleText,
				extractedTask.text.trim(),
				projection.links,
				filePath,
				lineNumber,
				leadingWhitespace.length,
				marker,
				extractedTask.taskState,
				line,
			);
			const parent =
				listStack[listStack.length - 1]?.node ?? listAnchor;
			parent.children.push(node);
			listStack.push({ indent, node });
			continue;
		}

		// Empty lines do not end a list block. This lets a visually separated
		// nested item retain its indentation relationship.
		if (line.trim().length === 0) {
			flushBodyBuffer();
			continue;
		}

		if (THEMATIC_BREAK_PATTERN.test(line)) {
			flushBodyBuffer();
			resetListBlock();
			continue;
		}

		const nextLine = lines[lineNumber + 1] ?? "";
		if (
			line.includes("|") &&
			TABLE_SEPARATOR_PATTERN.test(nextLine) &&
			!HEADING_PATTERN.test(line)
		) {
			flushBodyBuffer();
			const owner = resolveNonStructuralOwner(line);
			if (owner === (latestHeading ?? root)) {
				resetListBlock();
			}
			const tableLines = [line.trim(), nextLine.trim()];
			let endLine = lineNumber + 1;
			while (endLine + 1 < lines.length) {
				const candidate = lines[endLine + 1] ?? "";
				if (
					candidate.trim().length === 0 ||
					!candidate.includes("|") ||
					HEADING_PATTERN.test(candidate)
				) {
					break;
				}
				endLine += 1;
				tableLines.push(candidate.trim());
			}
			appendBodyNote(owner, {
				kind: "table",
				text: clampBodyNoteText(tableLines.join("\n")),
				startLine: lineNumber,
				endLine,
			});
			lineNumber = endLine;
			continue;
		}

		const owner = resolveNonStructuralOwner(line);
		const trimmedLine = line.trim();
		if (
			bodyBuffer !== null &&
			(bodyBuffer.kind !== "paragraph" || bodyBuffer.owner !== owner)
		) {
			flushBodyBuffer();
		}
		if (bodyBuffer === null) {
			bodyBuffer = {
				kind: "paragraph",
				owner,
				startLine: lineNumber,
				endLine: lineNumber,
				lines: [trimmedLine],
			};
		} else {
			bodyBuffer.endLine = lineNumber;
			bodyBuffer.lines.push(trimmedLine);
		}

		// Normal prose and indented code are not nodes. They do, however, end
		// the active list indentation context.
		resetListBlock();
	}

	flushBodyBuffer();
	const frontmatter = parseFrontmatterSummary(frontmatterLines);

	const document: MindMapDocument = {
		root,
		sourceRevision: createMarkdownSourceRevision(content),
		rawIsEmpty: normalizedContent.trim().length === 0,
		hasStructuralNodes: root.children.length > 0,
		...(frontmatter !== undefined ? { frontmatter } : {}),
	};
	return document;
}

/**
 * Create a compact deterministic revision for stale-edit validation.
 *
 * Two independently mixed 32-bit lanes plus the UTF-16 length make accidental
 * collisions negligible for this local concurrency guard without relying on a
 * Node, browser-crypto, or Obsidian API.
 */
export function createMarkdownSourceRevision(content: string): string {
	let first = 0x811c9dc5;
	let second = 0x9e3779b9;

	for (let index = 0; index < content.length; index += 1) {
		const codeUnit = content.charCodeAt(index);
		first = Math.imul(first ^ codeUnit, 0x01000193);
		second = Math.imul(
			second ^ codeUnit ^ index,
			0x85ebca6b,
		);
	}

	return [
		"obmind-source-v1",
		content.length.toString(36),
		(first >>> 0).toString(36),
		(second >>> 0).toString(36),
	].join(":");
}

function createRootNode(
	text: string,
	filePath: string,
): MutableRootMindMapNode {
	return {
		...createNodeBase("root", text, [], filePath, 0, 0),
		kind: "root",
	};
}

function createHeadingNode(
	text: string,
	rawText: string,
	links: readonly MindMapInlineLink[],
	filePath: string,
	line: number,
	ch: number,
	level: MindMapHeadingLevel,
	sourceLine: string,
): MutableHeadingMindMapNode {
	return {
		...createNodeBase("heading", text, links, filePath, line, ch, rawText),
		kind: "heading",
		level,
		sourceLine,
	};
}

function createListNode(
	text: string,
	rawText: string,
	links: readonly MindMapInlineLink[],
	filePath: string,
	line: number,
	ch: number,
	marker: MindMapListMarker,
	taskState: MindMapTaskState | null,
	sourceLine: string,
): MutableListMindMapNode {
	const ordered = !isUnorderedListMarker(marker);
	return {
		...createNodeBase("list", text, links, filePath, line, ch, rawText),
		kind: "list",
		marker,
		ordered,
		ordinal: ordered ? Number.parseInt(marker.slice(0, -1), 10) : null,
		taskState,
		sourceLine,
	};
}

function createNodeBase(
	kind: "root" | "heading" | "list",
	text: string,
	links: readonly MindMapInlineLink[],
	filePath: string,
	line: number,
	ch: number,
	rawText?: string,
): MutableBaseMindMapNode {
	return {
		id:
			kind === "root"
				? `obmind:${encodeURIComponent(filePath)}:root`
				: `obmind:${encodeURIComponent(filePath)}:${kind}:${line}`,
		text,
		...(rawText === undefined ? {} : { rawText }),
		links: links.map((link) => ({ ...link })),
		source: {
			path: filePath,
			line,
			ch,
		},
		children: [],
	};
}

/**
 * Resolves the mind-map topic owning or immediately preceding a zero-based
 * Markdown line for split-pane editor cursor synchronization.
 */
export function findMindMapNodeForSourceLine(
	root: MindMapNode,
	line: number,
): MindMapNode {
	if (line <= 0 && root.children.length === 0) {
		return root;
	}
	let best: MindMapNode = root;
	let bestLine = -1;
	const visit = (node: MindMapNode): boolean => {
		if (node.kind !== "root") {
			if (node.source.line === line) {
				best = node;
				bestLine = node.source.line;
				return true;
			}
			if (node.source.line < line && node.source.line >= bestLine) {
				best = node;
				bestLine = node.source.line;
			}
		}
		for (const child of node.children) {
			if (visit(child)) {
				return true;
			}
		}
		return false;
	};
	visit(root);
	return best;
}

function extractTask(value: string): ExtractedTask {
	const match = TASK_PATTERN.exec(value);
	if (!match) {
		return {
			text: value,
			taskState: null,
		};
	}

	return {
		text: match[2] ?? "",
		taskState:
			(match[1] ?? " ").toLowerCase() === "x"
				? "checked"
				: "unchecked",
	};
}

function toHeadingLevel(level: number): MindMapHeadingLevel {
	if (level >= 1 && level <= 6) {
		return level as MindMapHeadingLevel;
	}

	throw new Error(`Unsupported heading level: ${level}`);
}

function toListMarker(marker: string): MindMapListMarker {
	if (marker === "-" || marker === "*" || marker === "+") {
		return marker;
	}

	return marker as MindMapListMarker;
}

function isUnorderedListMarker(
	marker: MindMapListMarker,
): marker is "-" | "*" | "+" {
	return marker === "-" || marker === "*" || marker === "+";
}

function normalizeContent(content: string): string {
	return content.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

function removeClosingHeadingMarker(value: string): string {
	return value.replace(/[ \t]+#+[ \t]*$/, "");
}

function getIndentWidth(whitespace: string): number {
	let width = 0;
	for (const character of whitespace) {
		width += character === "\t" ? 4 : 1;
	}
	return width;
}

function appendBodyNote(
	owner: MutableMindMapNode,
	block: MindMapNodeBodyBlock,
): void {
	if (block.text.length === 0) {
		return;
	}
	const notes = owner.bodyNotes ?? [];
	if (notes.length >= MAX_BODY_NOTES_PER_NODE) {
		return;
	}
	owner.bodyNotes = [...notes, block];
}

function clampBodyNoteText(text: string): string {
	const trimmed = text.trim();
	if (trimmed.length <= MAX_BODY_NOTE_CHARS) {
		return trimmed;
	}
	return `${trimmed.slice(0, MAX_BODY_NOTE_CHARS - 1)}…`;
}

function getFenceOpen(
	line: string,
	startLine: number,
	owner: MutableMindMapNode,
): Fence | undefined {
	const match = FENCE_OPEN_PATTERN.exec(line);
	const marker = match?.[1];
	if (!marker) {
		return undefined;
	}

	const character = marker[0];
	if (character !== "`" && character !== "~") {
		return undefined;
	}

	return {
		character,
		length: marker.length,
		language: (match?.[2] ?? "").trim(),
		startLine,
		owner,
		lines: [],
	};
}

function isFenceClose(line: string, fence: Fence): boolean {
	const marker = FENCE_CLOSE_PATTERN.exec(line)?.[1];
	if (!marker || marker.length < fence.length) {
		return false;
	}

	return [...marker].every(
		(character) => character === fence.character,
	);
}

function parseFrontmatterSummary(
	lines: readonly string[],
): MindMapFrontmatterSummary | undefined {
	if (lines.length === 0) {
		return undefined;
	}
	const properties: MindMapFrontmatterProperty[] = [];
	const tagSet = new Set<string>();
	let currentListKey: string | null = null;
	const pushTag = (raw: string): void => {
		const cleaned = raw.trim().replace(/^['"]|['"]$/g, "").replace(/^#/, "");
		if (cleaned.length > 0) {
			tagSet.add(cleaned);
		}
	};

	for (const rawLine of lines) {
		const line = rawLine.trimEnd();
		if (line.trim().length === 0 || line.trim().startsWith("#")) {
			continue;
		}
		if (currentListKey === "tags" || currentListKey === "tag") {
			const listItem = /^[ \t]*-[ \t]+(.+)$/.exec(line);
			if (listItem !== null) {
				pushTag(listItem[1] ?? "");
				continue;
			}
		}
		currentListKey = null;
		const keyValue = /^([a-zA-Z0-9_.-]+)[ \t]*:[ \t]*(.*)$/.exec(line);
		if (keyValue === null) {
			continue;
		}
		const key = (keyValue[1] ?? "").trim();
		const value = (keyValue[2] ?? "").trim();
		if (key === "tags" || key === "tag") {
			if (value.length === 0) {
				currentListKey = key;
				continue;
			}
			const bracketMatch = /^\[(.*)\]$/.exec(value);
			const items = (bracketMatch?.[1] ?? value).split(/[\s,]+/);
			for (const item of items) {
				pushTag(item);
			}
			continue;
		}
		if (value.length > 0 && properties.length < MAX_FRONTMATTER_PROPERTIES) {
			properties.push({
				key,
				value: value.replace(/^['"]|['"]$/g, ""),
			});
		}
	}

	if (properties.length === 0 && tagSet.size === 0) {
		return undefined;
	}
	return {
		properties,
		tags: [...tagSet],
	};
}
