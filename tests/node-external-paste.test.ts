import { describe, expect, it } from "vitest";
import { parseMarkdown } from "../src/core/parser";
import { planNodePasteInContent } from "../src/topic/mutation/node-clipboard";
import {
	MAX_EXTERNAL_PASTE_CHARS,
	parseExternalTextToClipboardPayload,
} from "../src/topic/mutation/node-external-paste";

describe("parseExternalTextToClipboardPayload", () => {
	it("parses indented plain lines into nested list branches", () => {
		const payload = parseExternalTextToClipboardPayload(
			"Parent A\n  Child 1\n  Child 2\nParent B",
		);
		expect(payload).not.toBeNull();
		expect(payload?.branches).toHaveLength(2);
		expect(payload?.branches[0]?.root.text).toBe("Parent A");
		expect(payload?.branches[0]?.root.children.map((c) => c.text)).toEqual([
			"Child 1",
			"Child 2",
		]);
		expect(payload?.branches[1]?.root.text).toBe("Parent B");
	});

	it("parses markdown bullet, numbered, and task lists preserving task markers", () => {
		const payload = parseExternalTextToClipboardPayload(
			"- [ ] Open task\n  - [x] Done subtask\n- Second item",
		);
		expect(payload).not.toBeNull();
		expect(payload?.branches).toHaveLength(2);
		const first = payload?.branches[0]?.root;
		expect(first?.kind).toBe("list");
		if (first?.kind === "list") {
			expect(first.taskState).toBe("unchecked");
		}
		const child = first?.children[0];
		if (child?.kind === "list") {
			expect(child.taskState).toBe("checked");
		}
		expect(payload?.branches[1]?.root.text).toBe("Second item");
	});

	it("parses markdown headings and nested lists cleanly", () => {
		const payload = parseExternalTextToClipboardPayload(
			"# Section 1\n## Sub A\n- Bullet 1\n# Section 2",
		);
		expect(payload).not.toBeNull();
		expect(payload?.branches).toHaveLength(2);
		expect(payload?.branches[0]?.root.kind).toBe("heading");
		expect(payload?.branches[0]?.root.text).toBe("Section 1");
		expect(payload?.branches[0]?.root.children[0]?.text).toBe("Sub A");
		expect(
			payload?.branches[0]?.root.children[0]?.children[0]?.text,
		).toBe("Bullet 1");
	});

	it("returns null for whitespace-only or empty input and rejects oversized input", () => {
		expect(parseExternalTextToClipboardPayload("   \n\t\n  ")).toBeNull();
		expect(() =>
			parseExternalTextToClipboardPayload(
				"a".repeat(MAX_EXTERNAL_PASTE_CHARS + 1),
			),
		).toThrow(/character limit/);
	});

	it("produces payloads accepted directly by planNodePasteInContent", () => {
		const source = "# Root\n- Target";
		const doc = parseMarkdown(source, "note.md", "note");
		const target = doc.root.children[0]!.children[0]!;
		const payload = parseExternalTextToClipboardPayload(
			"Imported A\n  Imported B",
			"note.md",
		);
		expect(payload).not.toBeNull();
		const plan = planNodePasteInContent({
			document: doc,
			content: source,
			sourceRevision: doc.sourceRevision,
			targetNodeId: target.id,
			placement: "child",
			payload: payload!,
		});
		expect(plan.updatedContent).toContain("- Target\n  - Imported A");
		expect(plan.updatedContent).toContain("    - Imported B");
	});
});
