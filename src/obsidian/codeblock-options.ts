import type { LayoutOrientation, MindMapNode } from "../core/model";

export const DEFAULT_CODEBLOCK_HEIGHT_PX = 420;
export const MIN_CODEBLOCK_HEIGHT_PX = 200;
export const MAX_CODEBLOCK_HEIGHT_PX = 960;

export interface MindMapCodeBlockConfig {
	readonly layoutEngineId: string | null;
	readonly styleId: string | null;
	readonly paletteId: string | null;
	readonly direction: LayoutOrientation | null;
	readonly height: number;
	readonly source: string | null;
	readonly heading: string | null;
	readonly collapseDepth: number | null;
	readonly inlineMarkdown: string;
}

const KNOWN_KEYS = new Set([
	"layout",
	"style",
	"palette",
	"direction",
	"height",
	"source",
	"heading",
	"collapsedepth",
	"collapse-depth",
]);

const CONFIG_LINE_PATTERN = /^([a-zA-Z_-]+)[ \t]*:[ \t]*(.*)$/;
const VALID_DIRECTIONS = new Set<LayoutOrientation>([
	"left-to-right",
	"right-to-left",
	"top-to-bottom",
	"bottom-to-top",
]);

function stripQuotes(value: string): string {
	const trimmed = value.trim();
	if (
		(trimmed.startsWith('"') && trimmed.endsWith('"')) ||
		(trimmed.startsWith("'") && trimmed.endsWith("'"))
	) {
		return trimmed.slice(1, -1).trim();
	}
	return trimmed;
}

function parseSourceReference(rawSource: string): {
	readonly source: string | null;
	readonly heading: string | null;
} {
	let cleaned = stripQuotes(rawSource);
	if (cleaned.startsWith("[[") && cleaned.endsWith("]]")) {
		cleaned = cleaned.slice(2, -2).trim();
	}
	const pipeIndex = cleaned.indexOf("|");
	if (pipeIndex >= 0) {
		cleaned = cleaned.slice(0, pipeIndex).trim();
	}
	if (cleaned.length === 0) {
		return { source: null, heading: null };
	}
	const hashIndex = cleaned.indexOf("#");
	if (hashIndex < 0) {
		return { source: cleaned, heading: null };
	}
	const pathPart = cleaned.slice(0, hashIndex).trim();
	const headingPart = cleaned.slice(hashIndex + 1).trim();
	return {
		source: pathPart.length > 0 ? pathPart : null,
		heading: headingPart.length > 0 ? headingPart : null,
	};
}

function clampHeight(raw: string): number {
	const parsed = Number.parseInt(raw.trim(), 10);
	if (!Number.isFinite(parsed)) {
		return DEFAULT_CODEBLOCK_HEIGHT_PX;
	}
	return Math.min(MAX_CODEBLOCK_HEIGHT_PX, Math.max(MIN_CODEBLOCK_HEIGHT_PX, parsed));
}

/**
 * Parses a ```mindbraid code block into optional presentation/transclusion
 * settings and inline Markdown outline content. Supports leading key-value
 * config lines (optionally terminated by `---`) followed by Markdown content,
 * or raw Markdown outline lines directly.
 */
export function parseMindMapCodeBlockSource(raw: string): MindMapCodeBlockConfig {
	const normalized = raw.replace(/\r\n|\r/g, "\n");
	const lines = normalized.split("\n");

	let layoutEngineId: string | null = null;
	let styleId: string | null = null;
	let paletteId: string | null = null;
	let direction: LayoutOrientation | null = null;
	let height = DEFAULT_CODEBLOCK_HEIGHT_PX;
	let source: string | null = null;
	let heading: string | null = null;
	let collapseDepth: number | null = null;

	let bodyStartLine = 0;
	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index] ?? "";
		const trimmed = line.trim();
		if (trimmed.length === 0) {
			bodyStartLine = index + 1;
			continue;
		}
		if (trimmed === "---") {
			if (index > 0) {
				bodyStartLine = index + 1;
				break;
			}
			// Leading "---" opens a fenced YAML block at line 0; continue scanning options.
			bodyStartLine = index + 1;
			continue;
		}
		const match = CONFIG_LINE_PATTERN.exec(trimmed);
		if (match === null) {
			break;
		}
		const key = (match[1] ?? "").toLowerCase();
		if (!KNOWN_KEYS.has(key)) {
			break;
		}
		const value = stripQuotes(match[2] ?? "");
		bodyStartLine = index + 1;
		switch (key) {
			case "layout":
				if (value.length > 0) {
					layoutEngineId = value;
				}
				break;
			case "style":
				if (value.length > 0) {
					styleId = value;
				}
				break;
			case "palette":
				if (value.length > 0) {
					paletteId = value;
				}
				break;
			case "direction":
				if (VALID_DIRECTIONS.has(value as LayoutOrientation)) {
					direction = value as LayoutOrientation;
				}
				break;
			case "height":
				height = clampHeight(value);
				break;
			case "source": {
				const parsed = parseSourceReference(value);
				source = parsed.source;
				if (parsed.heading !== null && heading === null) {
					heading = parsed.heading;
				}
				break;
			}
			case "heading":
				if (value.length > 0) {
					heading = value.replace(/^#+\s*/, "").trim();
				}
				break;
			case "collapsedepth":
			case "collapse-depth": {
				const parsedDepth = Number.parseInt(value, 10);
				if (Number.isFinite(parsedDepth) && parsedDepth >= 1) {
					collapseDepth = Math.min(12, parsedDepth);
				}
				break;
			}
		}
	}

	return {
		layoutEngineId,
		styleId,
		paletteId,
		direction,
		height,
		source,
		heading,
		collapseDepth,
		inlineMarkdown: lines.slice(bodyStartLine).join("\n").trim(),
	};
}

/**
 * Extracts a heading section (the matched heading and all content until the next
 * heading of equal or higher level) from Markdown content, ignoring YAML
 * frontmatter and fenced code blocks.
 */
export function extractHeadingSectionMarkdown(
	content: string,
	headingTitle: string,
): string | null {
	const target = headingTitle.trim().toLowerCase();
	if (target.length === 0) {
		return null;
	}
	const lines = content.replace(/\r\n|\r/g, "\n").split("\n");
	let startLine = -1;
	let startLevel = 7;
	let endLine = lines.length;
	let inFrontmatter = lines[0]?.trim() === "---";
	let fenceChar: string | null = null;

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index] ?? "";
		if (inFrontmatter) {
			if (index > 0 && /^(?:---|\.\.\.)[ \t]*$/.test(line)) {
				inFrontmatter = false;
			}
			continue;
		}
		const fenceMatch = /^ {0,3}(`{3,}|~{3,})/.exec(line);
		if (fenceMatch !== null) {
			const marker = fenceMatch[1]?.[0] ?? null;
			if (fenceChar === null) {
				fenceChar = marker;
			} else if (fenceChar === marker) {
				fenceChar = null;
			}
			continue;
		}
		if (fenceChar !== null) {
			continue;
		}
		const headingMatch = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/.exec(line);
		if (headingMatch === null) {
			continue;
		}
		const level = headingMatch[1]?.length ?? 6;
		const titleText = (headingMatch[2] ?? "")
			.replace(/[ \t]+#+[ \t]*$/, "")
			.trim()
			.toLowerCase();
		if (startLine < 0) {
			if (titleText === target) {
				startLine = index;
				startLevel = level;
			}
		} else if (level <= startLevel) {
			endLine = index;
			break;
		}
	}

	if (startLine < 0) {
		return null;
	}
	return lines.slice(startLine, endLine).join("\n");
}

export function collectCollapsedNodeIdsAtDepth(
	root: MindMapNode,
	collapseDepth: number,
): Set<string> {
	const collapsed = new Set<string>();
	if (collapseDepth < 1) {
		return collapsed;
	}
	const visit = (node: MindMapNode, depth: number): void => {
		if (depth >= collapseDepth && node.children.length > 0) {
			collapsed.add(node.id);
			return;
		}
		for (const child of node.children) {
			visit(child, depth + 1);
		}
	};
	visit(root, 0);
	return collapsed;
}
