import { strToU8, zipSync } from "fflate";
import type { MindMapNode } from "../core/model";

interface XMindJsonTopic {
	readonly id: string;
	readonly class: "topic";
	readonly title: string;
	readonly markers?: ReadonlyArray<{ readonly markerId: string }>;
	readonly notes?: {
		readonly plain: {
			readonly content: string;
		};
	};
	readonly children?: {
		readonly attached: readonly XMindJsonTopic[];
	};
}

export interface XMindExportOptions {
	readonly title?: string;
}

function toSafeTopicId(rawId: string, index: number): string {
	const cleaned = rawId.replace(/[^A-Za-z0-9_.:-]/g, "_");
	return cleaned.length > 0 ? cleaned : `topic_${String(index)}`;
}

function buildXMindTopic(
	node: MindMapNode,
	counter: { value: number },
): XMindJsonTopic {
	const currentIndex = ++counter.value;
	const notesText = (node.bodyNotes ?? [])
		.map((block) => block.text.trimEnd())
		.filter((part) => part.length > 0)
		.join("\n\n");
	const markers =
		node.kind === "list" && node.taskState !== null
			? [
					{
						markerId:
							node.taskState === "checked" ? "task-done" : "task-start",
					},
				]
			: undefined;
	const attachedChildren =
		node.children.length > 0
			? node.children.map((child) => buildXMindTopic(child, counter))
			: undefined;

	return {
		id: toSafeTopicId(node.id, currentIndex),
		class: "topic",
		title: node.text.trim().length > 0 ? node.text : "Topic",
		...(markers !== undefined ? { markers } : {}),
		...(notesText.length > 0
			? { notes: { plain: { content: notesText } } }
			: {}),
		...(attachedChildren !== undefined
			? { children: { attached: attachedChildren } }
			: {}),
	};
}

/**
 * Packages a MindBraid tree into a valid XMind Zen ZIP archive
 * (`content.json`, `manifest.json`, `metadata.json`) compatible with XMind
 * desktop applications and MindBraid's own XMind importer.
 */
export function serializeMindMapToXmindArchive(
	root: MindMapNode,
	options: XMindExportOptions = {},
): Uint8Array {
	const sheetTitle = (options.title ?? root.text).trim() || "Mind Map";
	const counter = { value: 0 };
	const sheet = {
		id: "obmind-sheet-1",
		class: "sheet",
		title: sheetTitle,
		rootTopic: buildXMindTopic(root, counter),
		topicPositioning: "fixed",
	};

	const contentJson = JSON.stringify([sheet], null, 2);
	const manifestJson = JSON.stringify(
		{
			"file-entries": {
				"content.json": {},
				"metadata.json": {},
			},
		},
		null,
		2,
	);
	const metadataJson = JSON.stringify(
		{
			creator: {
				name: "MindBraid",
				version: "1.0.0",
			},
		},
		null,
		2,
	);

	return zipSync(
		{
			"content.json": strToU8(contentJson),
			"manifest.json": strToU8(manifestJson),
			"metadata.json": strToU8(metadataJson),
		},
		{ level: 6 },
	);
}
