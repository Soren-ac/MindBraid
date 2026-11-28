import { describe, expect, it } from "vitest";
import { findMindMapNodeForSourceLine, parseMarkdown } from "../src/core/parser";

describe("parser bodyNotes and source line lookup", () => {
	it("attaches paragraph, blockquote, and fenced code blocks onto the owning node", () => {
		const markdown = [
			"# Heading 1",
			"",
			"Intro paragraph for heading.",
			"",
			"> Quote line 1",
			"> Quote line 2",
			"",
			"```ts",
			"const a = 1;",
			"```",
			"",
			"- Leaf item",
			"  Body detail under leaf",
		].join("\n");

		const doc = parseMarkdown(markdown, "notes.md", "notes");
		const h1 = doc.root.children[0]!;
		expect(h1.rawText).toBe("Heading 1");
		expect(h1.bodyNotes?.map((note) => ({ kind: note.kind, text: note.text, language: note.language }))).toEqual([
			{ kind: "paragraph", text: "Intro paragraph for heading.", language: undefined },
			{ kind: "blockquote", text: "Quote line 1\nQuote line 2", language: undefined },
			{ kind: "code", text: "const a = 1;", language: "ts" },
		]);

		const leaf = h1.children[0]!;
		expect(leaf.bodyNotes?.[0]?.text).toBe("Body detail under leaf");
	});

	it("leaves bodyNotes undefined when a node has no non-structural body content", () => {
		const doc = parseMarkdown("- Plain\n  - Child", "plain.md", "plain");
		expect(doc.root.children[0]?.bodyNotes).toBeUndefined();
	});

	it("finds the innermost node matching or preceding a cursor line", () => {
		const markdown = [
			"# Topic A",
			"- Sub A1",
			"- Sub A2",
			"Body note under Sub A2",
			"# Topic B",
		].join("\n");
		const doc = parseMarkdown(markdown, "cursor.md", "cursor");
		expect(findMindMapNodeForSourceLine(doc.root, 0).text).toBe("Topic A");
		expect(findMindMapNodeForSourceLine(doc.root, 1).text).toBe("Sub A1");
		expect(findMindMapNodeForSourceLine(doc.root, 3).text).toBe("Sub A2");
		expect(findMindMapNodeForSourceLine(doc.root, 4).text).toBe("Topic B");
	});
});
