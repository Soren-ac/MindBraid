import { describe, expect, it } from "vitest";
import { MindMapViewSession } from "../src/application/session";
import { parseMarkdown } from "../src/core/parser";

describe("MindMapViewSession folding helpers", () => {
	it("folds and expands trees to depth levels and toggles subtrees", () => {
		const markdown = [
			"# Level 1",
			"## Level 2",
			"- Level 3",
			"  - Level 4",
		].join("\n");
		const doc = parseMarkdown(markdown, "fold.md", "fold");
		const session = new MindMapViewSession();

		expect(session.foldToLevel(doc.root, 1)).toBe(true);
		const l1 = doc.root.children[0]!;
		const l2 = l1.children[0]!;
		const l3 = l2.children[0]!;
		expect(session.getInteractionState().collapsedNodeIds.has(l1.id)).toBe(
			true,
		);

		expect(session.foldToLevel(doc.root, 2)).toBe(true);
		expect(session.getInteractionState().collapsedNodeIds.has(l1.id)).toBe(
			false,
		);
		expect(session.getInteractionState().collapsedNodeIds.has(l2.id)).toBe(
			true,
		);
		expect(session.getInteractionState().collapsedNodeIds.has(l3.id)).toBe(
			true,
		);

		expect(session.foldToLevel(doc.root, 2)).toBe(false);

		expect(session.setSubtreeCollapsed(doc.root, l3.id, true)).toBe(false);
		expect(session.setSubtreeCollapsed(doc.root, l3.id, false)).toBe(true);
		expect(session.getInteractionState().collapsedNodeIds.has(l3.id)).toBe(
			false,
		);
		expect(session.setSubtreeCollapsed(doc.root, l3.id, true)).toBe(true);
		expect(session.getInteractionState().collapsedNodeIds.has(l3.id)).toBe(
			true,
		);

		expect(session.foldToLevel(doc.root, 0)).toBe(true);
		expect(session.getInteractionState().collapsedNodeIds.size).toBe(0);
	});
});
