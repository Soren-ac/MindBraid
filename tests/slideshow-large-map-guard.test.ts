import { describe, expect, it } from "vitest";

import type { MindMapNode } from "../src/core/model";
import { parseMarkdown } from "../src/core/parser";
import { limitMindMapSlideshowVisibleNodeIds } from "../src/slideshow/large-map-guard";

function collectNodeIds(root: MindMapNode): ReadonlySet<string> {
	const ids = new Set<string>();
	const pending = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		ids.add(node.id);
		pending.push(...node.children);
	}
	return ids;
}

describe("authored slideshow large-map guard", () => {
	it("prioritizes the target path and bounds revealed descendants", () => {
		const document = parseMarkdown(
			"# A\n## B\n### C\n- one\n  - nested\n- two\n- three",
			"Large.md",
			"Large",
		);
		const target = document.root.children[0]?.children[0]?.children[0];
		if (target === undefined) {
			throw new Error("Expected a deep target fixture.");
		}
		const visible = limitMindMapSlideshowVisibleNodeIds(
			document.root,
			collectNodeIds(document.root),
			target.id,
			{ maximumTargetDepth: 1, maximumVisibleNodes: 5 },
		);
		if (visible === null) {
			throw new Error("Expected a guarded target projection.");
		}
		expect(visible.size).toBeLessThanOrEqual(5);
		expect(visible.has(document.root.id)).toBe(true);
		expect(visible.has(target.id)).toBe(true);
		expect(visible.has(target.children[0]!.id)).toBe(true);
		expect(visible.has(target.children[0]?.children[0]?.id ?? "missing")).toBe(false);
	});

	it("keeps a deep target path truthful even when it exceeds the soft budget", () => {
		const document = parseMarkdown(
			"# A\n## B\n### C\n#### D\n##### E\n###### F",
			"Deep.md",
			"Deep",
		);
		let target: MindMapNode = document.root;
		while (target.children[0] !== undefined) {
			target = target.children[0];
		}
		const visible = limitMindMapSlideshowVisibleNodeIds(
			document.root,
			collectNodeIds(document.root),
			target.id,
			{ maximumTargetDepth: 2, maximumVisibleNodes: 3 },
		);
		if (visible === null) {
			throw new Error("Expected a truthful deep target projection.");
		}
		expect(visible.size).toBeGreaterThan(3);
		expect(visible.has(document.root.id)).toBe(true);
		expect(visible.has(target.id)).toBe(true);
	});

	it("rejects a target path beyond the explicit hard safety boundary", () => {
		const document = parseMarkdown(
			"# A\n## B\n### C\n#### D\n##### E\n###### F",
			"Deep.md",
			"Deep",
		);
		let target: MindMapNode = document.root;
		while (target.children[0] !== undefined) {
			target = target.children[0];
		}
		expect(
			limitMindMapSlideshowVisibleNodeIds(
				document.root,
				collectNodeIds(document.root),
				target.id,
				{
					maximumTargetDepth: 2,
					maximumVisibleNodes: 3,
					maximumTargetPathNodes: 4,
				},
			),
		).toBeNull();
	});

	it("rejects invalid budgets", () => {
		const document = parseMarkdown("# A", "Invalid.md", "Invalid");
		expect(() =>
			limitMindMapSlideshowVisibleNodeIds(
				document.root,
				collectNodeIds(document.root),
				document.root.id,
				{ maximumTargetDepth: -1, maximumVisibleNodes: 0 },
			),
		).toThrow(RangeError);
	});
});
