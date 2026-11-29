import type { MindMapNode } from "../core/model";

function sanitizeXmlText(value: string): string {
	let output = "";
	for (const ch of value) {
		const code = ch.charCodeAt(0);
		if (
			(code >= 0x00 && code <= 0x08) ||
			code === 0x0b ||
			code === 0x0c ||
			(code >= 0x0e && code <= 0x1f) ||
			code === 0x7f
		) {
			continue;
		}
		output += ch;
	}
	return output;
}

function escapeXmlAttribute(value: string): string {
	return sanitizeXmlText(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;")
		.replace(/\r\n|\r|\n/g, "&#10;");
}

function escapeXmlElementText(value: string): string {
	return sanitizeXmlText(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
}

function formatNodeNotesForAttribute(node: MindMapNode): string | null {
	const notes = node.bodyNotes;
	if (notes === undefined || notes.length === 0) {
		return null;
	}
	const joined = notes
		.map((block) => block.text.trimEnd())
		.filter((part) => part.length > 0)
		.join("\n\n");
	return joined.length > 0 ? joined : null;
}

function serializeOutlineNode(node: MindMapNode, indentLevel: number): string {
	const indent = "  ".repeat(indentLevel);
	const attributes: string[] = [`text="${escapeXmlAttribute(node.text)}"`];
	const note = formatNodeNotesForAttribute(node);
	if (note !== null) {
		attributes.push(`_note="${escapeXmlAttribute(note)}"`);
	}
	if (node.kind === "list" && node.taskState !== null) {
		attributes.push('type="checkbox"');
		attributes.push(`_status="${node.taskState}"`);
	}

	if (node.children.length === 0) {
		return `${indent}<outline ${attributes.join(" ")} />`;
	}
	const childrenXml = node.children
		.map((child) => serializeOutlineNode(child, indentLevel + 1))
		.join("\n");
	return `${indent}<outline ${attributes.join(" ")}>\n${childrenXml}\n${indent}</outline>`;
}

/**
 * Serializes a parsed MindBraid tree into standards-compliant OPML 2.0 XML
 * including topic hierarchy, attached body notes (`_note`), and task markers.
 */
export function serializeMindMapToOpml(
	root: MindMapNode,
	title?: string,
): string {
	const effectiveTitle = (title ?? root.text).trim() || "MindBraid";
	const bodyOutline = serializeOutlineNode(root, 2);
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<opml version="2.0">',
		"  <head>",
		`    <title>${escapeXmlElementText(effectiveTitle)}</title>`,
		"  </head>",
		"  <body>",
		bodyOutline,
		"  </body>",
		"</opml>",
		"",
	].join("\n");
}
