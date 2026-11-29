import type {
	HeadingMindMapNode,
	ListMindMapNode,
	MindMapDocument,
	MindMapNode,
} from "../../core/model";
import { createMarkdownSourceRevision, parseMarkdown } from "../../core/parser";
import {
	findMindMapNodeAtLine,
	getLineStartOffset,
	indexMindMapNodes,
	splitMutationContent,
} from "./node-mutation";

export type NodeConvertTargetKind = "heading" | "list" | "task";

export type NodeConvertErrorCode =
	| "stale-source"
	| "stale-node"
	| "root-not-supported"
	| "unsupported-conversion"
	| "unsafe-result";

export class NodeConvertError extends Error {
	public constructor(
		public readonly code: NodeConvertErrorCode,
		message: string,
	) {
		super(message);
		this.name = "NodeConvertError";
	}
}

export interface NodeKindConvertRequest {
	readonly document: MindMapDocument;
	readonly content: string;
	readonly sourceRevision: string;
	readonly nodeIds: readonly string[];
	readonly targetKind: NodeConvertTargetKind;
}

export interface NodeKindConvertPlan {
	readonly targetKind: NodeConvertTargetKind;
	readonly sourceRevision: string;
	readonly updatedSourceRevision: string;
	readonly primarySourceLine: number;
	readonly sourceLines: readonly number[];
	readonly changed: boolean;
	readonly updatedContent: string;
	readonly replacementStartOffset: number;
	readonly replacementEndOffset: number;
	readonly replacementText: string;
}

const HEADING_LINE_RE = /^( {0,3})(#{1,6})([ \t]+.*|[ \t]*)$/;
const LIST_LINE_RE = /^([ \t]*)([-*+]|\d+\.)([ \t]+)(?:\[([ xX])\][ \t]+)?(.*)$/;

/**
 * Plan safe, round-trip checked structural conversions (`task` toggle/mark,
 * `heading` -> `list`, or `list` -> `heading`) across selected topics.
 */
export function planNodeKindConvertInContent(
	request: NodeKindConvertRequest,
): NodeKindConvertPlan {
	const actualRevision = createMarkdownSourceRevision(request.content);
	if (
		request.document.sourceRevision !== request.sourceRevision ||
		actualRevision !== request.sourceRevision
	) {
		throw new NodeConvertError(
			"stale-source",
			"Source note changed before conversion could be applied.",
		);
	}

	const index = indexMindMapNodes(request.document.root);
	const targets: Array<{
		readonly node: MindMapNode;
		readonly parent: MindMapNode | null;
	}> = [];
	for (const nodeId of new Set(request.nodeIds)) {
		const entry = index.get(nodeId);
		if (entry === undefined) {
			throw new NodeConvertError(
				"stale-node",
				"Selected topic no longer exists in the document.",
			);
		}
		if (entry.node.kind === "root") {
			throw new NodeConvertError(
				"root-not-supported",
				"Document root cannot be converted.",
			);
		}
		targets.push({ node: entry.node, parent: entry.parent });
	}
	if (targets.length === 0) {
		throw new NodeConvertError(
			"stale-node",
			"Select at least one non-root topic to convert.",
		);
	}

	const split = splitMutationContent(request.content);
	const nextLines = split.lines.map((item) => item.text);
	const touchedLines: number[] = [];

	if (request.targetKind === "task") {
		const listTargets = targets.filter(
			(item): item is { readonly node: ListMindMapNode; readonly parent: MindMapNode | null } =>
				item.node.kind === "list",
		);
		if (listTargets.length === 0) {
			throw new NodeConvertError(
				"unsupported-conversion",
				"Only list items can be converted to tasks.",
			);
		}
		const allAlreadyTasks = listTargets.every(
			({ node }) => node.taskState !== null,
		);
		const markTargetChecked =
			allAlreadyTasks &&
			listTargets.some(({ node }) => node.taskState === "unchecked");
		for (const { node } of listTargets) {
			const rawLine = nextLines[node.source.line];
			if (rawLine === undefined) {
				throw new NodeConvertError(
					"stale-node",
					"Target line is outside document bounds.",
				);
			}
			const match = LIST_LINE_RE.exec(rawLine);
			if (match === null) {
				throw new NodeConvertError(
					"unsupported-conversion",
					"Line does not match a supported list item.",
				);
			}
			const indent = match[1] ?? "";
			const marker = match[2] ?? "-";
			const gap = match[3] ?? " ";
			const existingState = match[4];
			const body = match[5] ?? "";
			const nextMarker =
				existingState === undefined
					? "[ ]"
					: markTargetChecked
						? "[x]"
						: "[ ]";
			nextLines[node.source.line] =
				`${indent}${marker}${gap}${nextMarker} ${body}`;
			touchedLines.push(node.source.line);
		}
	} else if (request.targetKind === "list") {
		const headingTargets = targets.filter(
			(item): item is { readonly node: HeadingMindMapNode; readonly parent: MindMapNode | null } =>
				item.node.kind === "heading",
		);
		if (headingTargets.length === 0) {
			throw new NodeConvertError(
				"unsupported-conversion",
				"Only headings can be converted to list items.",
			);
		}
		for (const { node } of headingTargets) {
			if (node.children.some((child) => child.kind === "heading")) {
				throw new NodeConvertError(
					"unsupported-conversion",
					"Cannot convert a heading that still contains sub-headings into a list item.",
				);
			}
			const rawLine = nextLines[node.source.line];
			if (rawLine === undefined) {
				throw new NodeConvertError(
					"stale-node",
					"Target line is outside document bounds.",
				);
			}
			const match = HEADING_LINE_RE.exec(rawLine);
			if (match === null) {
				throw new NodeConvertError(
					"unsupported-conversion",
					"Line does not match a heading.",
				);
			}
			const headingBody = (match[3] ?? "").trimStart().replace(/[ \t]+#+[ \t]*$/, "");
			nextLines[node.source.line] = `- ${headingBody}`;
			touchedLines.push(node.source.line);
		}
	} else {
		const listTargets = targets.filter(
			(item): item is { readonly node: ListMindMapNode; readonly parent: MindMapNode | null } =>
				item.node.kind === "list",
		);
		if (listTargets.length === 0) {
			throw new NodeConvertError(
				"unsupported-conversion",
				"Only list items can be converted to headings.",
			);
		}
		for (const { node, parent } of listTargets) {
			if (parent !== null && parent.kind === "list") {
				throw new NodeConvertError(
					"unsupported-conversion",
					"Outdent nested list items before converting them to headings.",
				);
			}
			const parentHeadingLevel =
				parent !== null && parent.kind === "heading" ? parent.level : 0;
			if (parentHeadingLevel >= 6) {
				throw new NodeConvertError(
					"unsupported-conversion",
					"Heading level cannot exceed H6.",
				);
			}
			const rawLine = nextLines[node.source.line];
			if (rawLine === undefined) {
				throw new NodeConvertError(
					"stale-node",
					"Target line is outside document bounds.",
				);
			}
			const match = LIST_LINE_RE.exec(rawLine);
			if (match === null) {
				throw new NodeConvertError(
					"unsupported-conversion",
					"Line does not match a supported list item.",
				);
			}
			const hashes = "#".repeat(parentHeadingLevel + 1);
			const body = (match[5] ?? "").trimStart();
			nextLines[node.source.line] = `${hashes} ${body}`;
			touchedLines.push(node.source.line);
		}
	}

	const minLine = Math.min(...touchedLines);
	const maxLine = Math.max(...touchedLines);
	const replacementStartOffset = getLineStartOffset(split, minLine);
	const endLineExclusive = Math.min(maxLine + 1, split.lines.length);
	const replacementEndOffset = getLineStartOffset(split, endLineExclusive);

	const replacementChunks: string[] = [];
	for (let lineIndex = minLine; lineIndex <= maxLine; lineIndex += 1) {
		const text = nextLines[lineIndex] ?? "";
		const terminator = split.lines[lineIndex]?.terminator ?? "";
		replacementChunks.push(text + terminator);
	}
	const replacementText = replacementChunks.join("");
	const updatedContent =
		request.content.slice(0, replacementStartOffset) +
		replacementText +
		request.content.slice(replacementEndOffset);

	const reparsed = parseMarkdown(
		updatedContent,
		request.document.root.source.path,
		"",
	);
	for (const lineNumber of touchedLines) {
		if (findMindMapNodeAtLine(reparsed.root, lineNumber) === null) {
			throw new NodeConvertError(
				"unsafe-result",
				"Conversion did not produce a valid topic.",
			);
		}
	}

	return {
		targetKind: request.targetKind,
		sourceRevision: actualRevision,
		updatedSourceRevision: createMarkdownSourceRevision(updatedContent),
		primarySourceLine: touchedLines[0] ?? 0,
		sourceLines: touchedLines,
		changed: updatedContent !== request.content,
		updatedContent,
		replacementStartOffset,
		replacementEndOffset,
		replacementText,
	};
}
