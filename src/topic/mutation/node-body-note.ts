import type {
	MindMapNode,
	MindMapNodeEditSnapshot,
} from "../../core/model";
import { createMarkdownSourceRevision, parseMarkdown } from "../../core/parser";
import {
	findMindMapNodeAtLine,
	getLineStartOffset,
	splitMutationContent,
} from "./node-mutation";

export type NodeBodyNoteErrorCode =
	| "stale-source"
	| "stale-node"
	| "unsafe-result";

export class NodeBodyNoteError extends Error {
	public constructor(
		public readonly code: NodeBodyNoteErrorCode,
		message: string,
	) {
		super(message);
		this.name = "NodeBodyNoteError";
	}
}

export interface NodeBodyNoteUpdateRequest {
	readonly node: MindMapNodeEditSnapshot;
	readonly content: string;
	readonly noteText: string;
}

export interface NodeBodyNotePlan {
	readonly nodeId: string;
	readonly sourceLine: number;
	readonly sourceRevision: string;
	readonly updatedSourceRevision: string;
	readonly changed: boolean;
	readonly updatedContent: string;
	readonly replacementStartOffset: number;
	readonly replacementEndOffset: number;
	readonly replacementText: string;
}

/**
 * Plan a stale-checked inline update to a topic's owned body-note blocks
 * without touching child topics or sibling nodes.
 */
export function planNodeBodyNoteUpdateInContent(
	request: NodeBodyNoteUpdateRequest,
): NodeBodyNotePlan {
	const snapshot = request.node;
	const actualRevision = createMarkdownSourceRevision(request.content);
	if (actualRevision !== snapshot.sourceRevision) {
		throw new NodeBodyNoteError(
			"stale-source",
			"Source note content changed before the body-note edit could be applied.",
		);
	}

	const document = parseMarkdown(request.content, snapshot.source.path, "");
	const targetNode: MindMapNode | null =
		snapshot.kind === "root"
			? document.root
			: findMindMapNodeAtLine(document.root, snapshot.source.line);

	if (
		targetNode === null ||
		targetNode.id !== snapshot.id ||
		targetNode.kind !== snapshot.kind
	) {
		throw new NodeBodyNoteError(
			"stale-node",
			"Target topic no longer exists at its expected location.",
		);
	}

	const split = splitMutationContent(request.content);
	const eol = split.preferredTerminator;
	const normalizedNote = request.noteText
		.replace(/\r\n|\r/g, "\n")
		.trimEnd();

	const existingNotes = targetNode.bodyNotes ?? [];
	let startLine: number;
	let endLineExclusive: number;
	if (existingNotes.length > 0) {
		startLine = existingNotes[0]!.startLine;
		endLineExclusive = existingNotes[existingNotes.length - 1]!.endLine + 1;
		// Include surrounding blank lines inside the note slot cleanly when deleting.
		if (
			normalizedNote.trim().length === 0 &&
			startLine > 0 &&
			(split.lines[startLine - 1]?.text.trim().length ?? 1) === 0
		) {
			startLine -= 1;
		}
	} else {
		const insertionLine = resolveNewNoteInsertionLine(
			targetNode,
			split.lines,
			split.contentLineCount,
		);
		startLine = insertionLine;
		endLineExclusive = insertionLine;
	}

	const safeStartLine = Math.max(0, Math.min(startLine, split.contentLineCount));
	const safeEndLine = Math.max(
		safeStartLine,
		Math.min(endLineExclusive, split.contentLineCount),
	);

	const formattedBody = formatBodyLinesForOwner(
		targetNode,
		normalizedNote,
		eol,
	);
	let replacementText = formattedBody;
	if (formattedBody.length > 0) {
		const needsLeadingEol =
			safeStartLine > 0 &&
			safeStartLine === safeEndLine &&
			!(split.lines[safeStartLine - 1]?.terminator.length ?? 0);
		const prefixEol = needsLeadingEol ? eol : "";
		const suffixNeedsBlank =
			safeStartLine === safeEndLine &&
			safeStartLine < split.contentLineCount &&
			(split.lines[safeStartLine]?.text.trim().length ?? 0) > 0;
		const endsWithTerminator =
			formattedBody.endsWith("\r\n") ||
			formattedBody.endsWith("\n") ||
			formattedBody.endsWith("\r");
		const baseReplacement = endsWithTerminator
			? formattedBody
			: `${formattedBody}${eol}`;
		replacementText = `${prefixEol}${baseReplacement}${suffixNeedsBlank && targetNode.kind !== "list" ? eol : ""}`;
		if (
			existingNotes.length === 0 &&
			targetNode.kind !== "list" &&
			safeStartLine > 0 &&
			(split.lines[safeStartLine - 1]?.text.trim().length ?? 1) > 0
		) {
			replacementText = `${eol}${replacementText}`;
		}
	}

	const startOffset = getLineStartOffset(split, safeStartLine);
	const endOffset = getLineStartOffset(split, safeEndLine);

	const updatedContent =
		request.content.slice(0, startOffset) +
		replacementText +
		request.content.slice(endOffset);
	const reparsed = parseMarkdown(updatedContent, snapshot.source.path, "");
	const verifiedNode =
		targetNode.kind === "root"
			? reparsed.root
			: findMindMapNodeAtLine(reparsed.root, targetNode.source.line);
	if (
		verifiedNode === null ||
		verifiedNode.kind !== targetNode.kind ||
		verifiedNode.text !== targetNode.text
	) {
		throw new NodeBodyNoteError(
			"unsafe-result",
			"Updating this body note would alter tree structure unexpectedly.",
		);
	}

	return {
		nodeId: verifiedNode.id,
		sourceLine: verifiedNode.source.line,
		sourceRevision: actualRevision,
		updatedSourceRevision: createMarkdownSourceRevision(updatedContent),
		changed: updatedContent !== request.content,
		updatedContent,
		replacementStartOffset: startOffset,
		replacementEndOffset: endOffset,
		replacementText,
	};
}

function resolveNewNoteInsertionLine(
	node: MindMapNode,
	lines: readonly { readonly text: string }[],
	contentLineCount: number,
): number {
	if (node.kind !== "root") {
		return Math.min(node.source.line + 1, contentLineCount);
	}
	if (
		contentLineCount > 0 &&
		/^---[ \t]*$/.test(lines[0]?.text ?? "")
	) {
		for (let line = 1; line < contentLineCount; line += 1) {
			if (/^(?:---|\.\.\.)[ \t]*$/.test(lines[line]?.text ?? "")) {
				return line + 1;
			}
		}
	}
	return 0;
}

function formatBodyLinesForOwner(
	node: MindMapNode,
	normalizedNote: string,
	eol: string,
): string {
	if (normalizedNote.trim().length === 0) {
		return "";
	}
	if (node.kind !== "list") {
		return normalizedNote.split("\n").join(eol) + eol;
	}
	const indentWidth = countLeadingIndentWidth(node.sourceLine) + 2;
	const indentPrefix = " ".repeat(indentWidth);
	return (
		normalizedNote
			.split("\n")
			.map((line) =>
				line.trim().length === 0 ? "" : `${indentPrefix}${line.trimStart()}`,
			)
			.join(eol) + eol
	);
}

function countLeadingIndentWidth(line: string): number {
	const match = /^[ \t]*/.exec(line)?.[0] ?? "";
	let width = 0;
	for (const ch of match) {
		width += ch === "\t" ? 4 : 1;
	}
	return width;
}
