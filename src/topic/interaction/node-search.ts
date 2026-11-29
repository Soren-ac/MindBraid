import type {
	MindMapDocument,
	MindMapNode,
	MindMapTaskState,
	SourceLocation,
} from "../../core/model";

/**
 * One source-derived entry in the current document's searchable topic index.
 *
 * `ancestorIds` is ordered from the synthetic document root to the direct
 * parent. A frontend can therefore reveal a result without re-walking the
 * source tree or importing the parser.
 */
export interface MindMapNodeSearchEntry {
	readonly nodeId: string;
	readonly text: string;
	readonly bodyText: string;
	readonly tags: readonly string[];
	readonly taskState: MindMapTaskState | null;
	readonly hasNotes: boolean;
	readonly source: SourceLocation;
	readonly ancestorIds: readonly string[];
	readonly documentOrder: number;
}

export type MindMapNodeSearchMatchSource = "title" | "body" | "both";

export type MindMapFocusTaskFilter =
	| "all"
	| "open"
	| "completed"
	| "any-task";

export interface MindMapFocusFilter {
	readonly taskFilter: MindMapFocusTaskFilter;
	readonly tag: string | null;
	readonly onlyWithNotes: boolean;
}

export interface MindMapFocusFilterResult {
	readonly active: boolean;
	readonly matchingNodeIds: ReadonlySet<string>;
	readonly contextNodeIds: ReadonlySet<string>;
	readonly matchCount: number;
	readonly availableTags: readonly string[];
}

/**
 * A renderer-neutral, current-document-only search index.
 *
 * It intentionally contains no Vault lookup, editor state, or persisted data.
 * The index is rebuilt from the one document already parsed for the active
 * mind-map frame.
 */
export interface MindMapDocumentSearchIndex {
	readonly path: string;
	readonly sourceRevision: string;
	readonly entries: readonly MindMapNodeSearchEntry[];
	readonly entriesByNodeId: ReadonlyMap<string, MindMapNodeSearchEntry>;
}

/**
 * A deterministic match result. The ancestor chain is copied from the index
 * so a reveal operation can expand only the necessary branches.
 */
export interface MindMapNodeSearchResult
	extends MindMapNodeSearchEntry {
	readonly query: string;
	readonly matchSource: MindMapNodeSearchMatchSource;
}

const SEARCH_TAG_PATTERN =
	/(?:^|[^\p{L}\p{N}_/])#([\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*)/gu;

function extractSearchTags(
	node: MindMapNode,
	frontmatterTags: readonly string[],
): readonly string[] {
	const tags = new Set<string>();
	for (const fmTag of frontmatterTags) {
		const cleaned = fmTag.trim().replace(/^#/, "");
		if (cleaned.length > 0) {
			tags.add(cleaned);
		}
	}
	const collectFromText = (source: string): void => {
		SEARCH_TAG_PATTERN.lastIndex = 0;
		let match = SEARCH_TAG_PATTERN.exec(source);
		while (match !== null) {
			const tag = match[1];
			if (tag !== undefined && tag.length > 0) {
				tags.add(tag);
			}
			match = SEARCH_TAG_PATTERN.exec(source);
		}
	};
	collectFromText(node.rawText ?? node.text);
	for (const block of node.bodyNotes ?? []) {
		if (block.kind !== "code" && block.kind !== "math") {
			collectFromText(block.text);
		}
	}
	return [...tags];
}

/**
 * Build a depth-first source-order index for exactly one parsed Markdown
 * document. Duplicate node IDs are rejected because reveal would otherwise
 * be ambiguous.
 */
export function createMindMapDocumentSearchIndex(
	document: MindMapDocument,
): MindMapDocumentSearchIndex {
	const entries: MindMapNodeSearchEntry[] = [];
	const entriesByNodeId = new Map<string, MindMapNodeSearchEntry>();

	const visit = (
		node: MindMapNode,
		ancestorIds: readonly string[],
	): void => {
		if (entriesByNodeId.has(node.id)) {
			throw new Error(
				`Duplicate mind-map node id "${node.id}" cannot be searched safely.`,
			);
		}

		const notes = node.bodyNotes ?? [];
		const bodyText = notes.map((block) => block.text).join("\n");
		const tags = extractSearchTags(
			node,
			node.id === document.root.id ? (document.frontmatter?.tags ?? []) : [],
		);
		const entry: MindMapNodeSearchEntry = {
			nodeId: node.id,
			text: node.text,
			bodyText,
			tags,
			taskState: node.kind === "list" ? node.taskState : null,
			hasNotes: notes.length > 0,
			source: { ...node.source },
			ancestorIds: [...ancestorIds],
			documentOrder: entries.length,
		};
		entries.push(entry);
		entriesByNodeId.set(entry.nodeId, entry);

		const childAncestors = [...ancestorIds, node.id];
		for (const child of node.children) {
			visit(child, childAncestors);
		}
	};

	visit(document.root, []);

	return {
		path: document.root.source.path,
		sourceRevision: document.sourceRevision,
		entries,
		entriesByNodeId,
	};
}

/**
 * Search visible topic text and body-note content using Unicode normalization
 * and case-insensitive substring matching. Title hits appear with
 * `matchSource: "title"` / `"both"` and body-only hits appear with `"body"`.
 */
export function searchMindMapDocument(
	index: MindMapDocumentSearchIndex,
	query: string,
): readonly MindMapNodeSearchResult[] {
	const normalizedQuery = normalizeSearchText(query);
	if (normalizedQuery.length === 0) {
		return [];
	}

	return index.entries.flatMap((entry) => {
		const titleMatch = normalizeSearchText(entry.text).includes(normalizedQuery);
		const bodyMatch =
			entry.bodyText.length > 0 &&
			normalizeSearchText(entry.bodyText).includes(normalizedQuery);
		if (!titleMatch && !bodyMatch) {
			return [];
		}
		const matchSource: MindMapNodeSearchMatchSource =
			titleMatch && bodyMatch ? "both" : titleMatch ? "title" : "body";
		return [
			{
				...entry,
				tags: [...entry.tags],
				source: { ...entry.source },
				ancestorIds: [...entry.ancestorIds],
				query: normalizedQuery,
				matchSource,
			},
		];
	});
}

export function createDefaultMindMapFocusFilter(): MindMapFocusFilter {
	return {
		taskFilter: "all",
		tag: null,
		onlyWithNotes: false,
	};
}

export function isMindMapFocusFilterActive(
	filter: MindMapFocusFilter,
): boolean {
	return (
		filter.taskFilter !== "all" ||
		(filter.tag !== null && filter.tag.trim().length > 0) ||
		filter.onlyWithNotes
	);
}

/**
 * Filter topics in the current search index by task state, `#tag`, and/or
 * presence of body notes. Produces matching node IDs and their ancestor IDs so
 * the renderer can highlight matches, preserve tree context, and dim others.
 */
export function filterMindMapDocument(
	index: MindMapDocumentSearchIndex,
	filter: MindMapFocusFilter,
): MindMapFocusFilterResult {
	const availableTagSet = new Set<string>();
	for (const entry of index.entries) {
		for (const tag of entry.tags) {
			availableTagSet.add(tag);
		}
	}
	const availableTags = [...availableTagSet].sort((a, b) =>
		a.localeCompare(b),
	);

	const normalizedTag =
		filter.tag !== null && filter.tag.trim().length > 0
			? normalizeSearchText(filter.tag.replace(/^#/, ""))
			: null;
	const active =
		filter.taskFilter !== "all" ||
		normalizedTag !== null ||
		filter.onlyWithNotes;

	const matchingNodeIds = new Set<string>();
	const contextNodeIds = new Set<string>();
	if (!active) {
		return {
			active: false,
			matchingNodeIds,
			contextNodeIds,
			matchCount: 0,
			availableTags,
		};
	}

	for (const entry of index.entries) {
		if (filter.taskFilter === "open" && entry.taskState !== "unchecked") {
			continue;
		}
		if (
			filter.taskFilter === "completed" &&
			entry.taskState !== "checked"
		) {
			continue;
		}
		if (filter.taskFilter === "any-task" && entry.taskState === null) {
			continue;
		}
		if (filter.onlyWithNotes && !entry.hasNotes) {
			continue;
		}
		if (
			normalizedTag !== null &&
			!entry.tags.some((tag) => normalizeSearchText(tag) === normalizedTag)
		) {
			continue;
		}
		matchingNodeIds.add(entry.nodeId);
		for (const ancestorId of entry.ancestorIds) {
			contextNodeIds.add(ancestorId);
		}
	}
	for (const matchedId of matchingNodeIds) {
		contextNodeIds.delete(matchedId);
	}

	return {
		active: true,
		matchingNodeIds,
		contextNodeIds,
		matchCount: matchingNodeIds.size,
		availableTags,
	};
}

/**
 * Resolve one indexed topic for reveal or keyboard navigation without a
 * source-tree traversal.
 */
export function getMindMapNodeSearchEntry(
	index: MindMapDocumentSearchIndex,
	nodeId: string,
): MindMapNodeSearchEntry | null {
	return index.entriesByNodeId.get(nodeId) ?? null;
}

function normalizeSearchText(value: string): string {
	return value.normalize("NFKC").trim().toLowerCase();
}
