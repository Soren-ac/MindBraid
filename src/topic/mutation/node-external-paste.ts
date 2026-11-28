import { parseMarkdown } from "../../core/parser";
import {
	createNodeClipboardPayload,
	NodeClipboardError,
	type MindMapClipboardPayload,
} from "./node-clipboard";

export const MAX_EXTERNAL_PASTE_CHARS = 65_536;
export const MAX_EXTERNAL_PASTE_LINES = 200;

const HEADING_LINE_PATTERN = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+[ \t]*)?$/;
const LIST_LINE_PATTERN = /^([ \t]*)([-*+]|\d+\.)[ \t]+(.*)$/;
const FENCE_DELIMITER_PATTERN = /^ {0,3}(?:`{3,}|~{3,})/;

/**
 * Converts bounded plain text or Markdown from the system clipboard into a
 * validated `MindMapClipboardPayload` suitable for `planNodePasteInContent`.
 * Returns `null` when the clipboard text contains no structural or non-blank lines.
 */
export function parseExternalTextToClipboardPayload(
	rawText: string,
	sourcePath = "external-clipboard.md",
): MindMapClipboardPayload | null {
	if (rawText.length > MAX_EXTERNAL_PASTE_CHARS) {
		throw new NodeClipboardError(
			"invalid-payload",
			"External clipboard text exceeds the supported character limit.",
		);
	}
	const withoutBom = rawText.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
	const strippedLines = stripLeadingFrontmatter(withoutBom.split("\n"));
	const nonBlankLines = strippedLines.filter(
		(line) =>
			line.trim().length > 0 && !FENCE_DELIMITER_PATTERN.test(line),
	);
	if (nonBlankLines.length === 0) {
		return null;
	}
	if (nonBlankLines.length > MAX_EXTERNAL_PASTE_LINES) {
		throw new NodeClipboardError(
			"invalid-payload",
			"External clipboard text exceeds the supported line limit.",
		);
	}

	const normalizedMarkdown = normalizeExternalLinesToMarkdown(nonBlankLines);
	if (normalizedMarkdown.length === 0) {
		return null;
	}

	const document = parseMarkdown(
		normalizedMarkdown,
		sourcePath,
		"Clipboard",
	);
	const rootIds = document.root.children.map((node) => node.id);
	if (rootIds.length === 0) {
		return null;
	}

	return createNodeClipboardPayload({
		document,
		content: normalizedMarkdown,
		sourceRevision: document.sourceRevision,
		nodeIds: rootIds,
	});
}

function stripLeadingFrontmatter(lines: readonly string[]): readonly string[] {
	if (lines.length < 3 || !/^---[ \t]*$/.test(lines[0] ?? "")) {
		return lines;
	}
	for (let index = 1; index < lines.length; index += 1) {
		if (/^(?:---|\.\.\.)[ \t]*$/.test(lines[index] ?? "")) {
			return lines.slice(index + 1);
		}
	}
	return lines;
}

function normalizeExternalLinesToMarkdown(
	lines: readonly string[],
): string {
	const firstLine = lines[0] ?? "";
	const startsWithHeading = HEADING_LINE_PATTERN.test(firstLine);
	const allStructuredAfterHeading =
		startsWithHeading &&
		lines.every(
			(line) =>
				HEADING_LINE_PATTERN.test(line) || LIST_LINE_PATTERN.test(line),
		);
	if (allStructuredAfterHeading) {
		return normalizeHeadingOnlyLevels(lines).join("\n");
	}

	const indentStack: number[] = [];
	const output: string[] = [];
	for (const line of lines) {
		const headingMatch = HEADING_LINE_PATTERN.exec(line);
		if (headingMatch !== null) {
			indentStack.length = 0;
			indentStack.push(0);
			output.push(`- ${(headingMatch[2] ?? "").trim()}`);
			continue;
		}

		const listMatch = LIST_LINE_PATTERN.exec(line);
		if (listMatch !== null) {
			const width = measureIndentWidth(listMatch[1] ?? "");
			const depth = resolveRelativeIndentDepth(indentStack, width);
			const marker = listMatch[2] ?? "-";
			const body = (listMatch[3] ?? "").trim();
			output.push(`${"  ".repeat(depth)}${marker} ${body}`.trimEnd());
			continue;
		}

		const leadingWidth = measureIndentWidth(/^[ \t]*/.exec(line)?.[0] ?? "");
		const depth = resolveRelativeIndentDepth(indentStack, leadingWidth);
		const content = line.trim();
		if (content.length > 0) {
			output.push(`${"  ".repeat(depth)}- ${content}`);
		}
	}
	return output.join("\n");
}

function normalizeHeadingOnlyLevels(
	lines: readonly string[],
): readonly string[] {
	const topLevels = lines
		.map((line) => HEADING_LINE_PATTERN.exec(line)?.[1]?.length)
		.filter((level): level is number => level !== undefined);
	const minHeadingLevel = Math.min(...topLevels);
	const levelShift = Math.max(0, minHeadingLevel - 1);
	if (levelShift === 0) {
		return lines;
	}
	return lines.map((line) => {
		const match = HEADING_LINE_PATTERN.exec(line);
		if (match === null) {
			return line;
		}
		const level = Math.max(1, (match[1]?.length ?? 1) - levelShift);
		return `${"#".repeat(level)} ${(match[2] ?? "").trim()}`;
	});
}

function resolveRelativeIndentDepth(
	stack: number[],
	width: number,
): number {
	while (stack.length > 0 && (stack[stack.length - 1] ?? 0) > width) {
		stack.pop();
	}
	if (stack.length === 0 || (stack[stack.length - 1] ?? 0) < width) {
		stack.push(width);
	}
	return Math.max(0, stack.length - 1);
}

function measureIndentWidth(whitespace: string): number {
	let width = 0;
	for (const character of whitespace) {
		width += character === "\t" ? 2 : 1;
	}
	return width;
}
