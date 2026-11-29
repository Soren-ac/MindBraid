import { describe, expect, it } from "vitest";
import { parseMarkdown } from "../src/core/parser";
import {
	collectCollapsedNodeIdsAtDepth,
	DEFAULT_CODEBLOCK_HEIGHT_PX,
	extractHeadingSectionMarkdown,
	MAX_CODEBLOCK_HEIGHT_PX,
	MIN_CODEBLOCK_HEIGHT_PX,
	parseMindMapCodeBlockSource,
} from "../src/obsidian/codeblock-options";

describe("Phase 6: embedded mindbraid Markdown code block options & transclusion", () => {
	it("parses header options, height clamping, collapseDepth, and inline outline markdown", () => {
		const raw = [
			"layout: fishbone",
			"style: pencil-sketch",
			"palette: morandi-mint",
			"direction: right-to-left",
			"height: 120",
			"collapseDepth: 2",
			"---",
			"# Incident Review",
			"- People",
			"- Process",
		].join("\n");

		const parsed = parseMindMapCodeBlockSource(raw);
		expect(parsed.layoutEngineId).toBe("fishbone");
		expect(parsed.styleId).toBe("pencil-sketch");
		expect(parsed.paletteId).toBe("morandi-mint");
		expect(parsed.direction).toBe("right-to-left");
		expect(parsed.height).toBe(MIN_CODEBLOCK_HEIGHT_PX);
		expect(parsed.collapseDepth).toBe(2);
		expect(parsed.source).toBeNull();
		expect(parsed.inlineMarkdown).toBe(
			["# Incident Review", "- People", "- Process"].join("\n"),
		);

		const hugeHeight = parseMindMapCodeBlockSource("height: 9999\n# A");
		expect(hugeHeight.height).toBe(MAX_CODEBLOCK_HEIGHT_PX);
		expect(hugeHeight.inlineMarkdown).toBe("# A");

		const plainOutline = parseMindMapCodeBlockSource("# Direct\n- Child");
		expect(plainOutline.height).toBe(DEFAULT_CODEBLOCK_HEIGHT_PX);
		expect(plainOutline.layoutEngineId).toBeNull();
		expect(plainOutline.inlineMarkdown).toBe("# Direct\n- Child");
	});

	it("parses wikilink transclusion source and optional heading reference", () => {
		const parsed = parseMindMapCodeBlockSource(
			"source: [[Projects/Launch#Phase 2 Architecture|Launch]]\nstyle: atlas-cards",
		);
		expect(parsed.source).toBe("Projects/Launch");
		expect(parsed.heading).toBe("Phase 2 Architecture");
		expect(parsed.styleId).toBe("atlas-cards");
		expect(parsed.inlineMarkdown).toBe("");
	});

	it("extracts a heading section while ignoring frontmatter and fenced code headings", () => {
		const note = [
			"---",
			"title: # FakeHeadingInYaml",
			"---",
			"# Overview",
			"- Intro",
			"```md",
			"## Target Section",
			"```",
			"## Target Section ##",
			"- Item 1",
			"### Nested Subheading",
			"- Nested Detail",
			"## Next Sibling",
			"- Outside",
		].join("\n");

		const extracted = extractHeadingSectionMarkdown(note, "Target Section");
		expect(extracted).toBe(
			[
				"## Target Section ##",
				"- Item 1",
				"### Nested Subheading",
				"- Nested Detail",
			].join("\n"),
		);
		expect(extractHeadingSectionMarkdown(note, "Missing")).toBeNull();
	});

	it("collects node IDs to collapse at or beyond collapseDepth without collapsing leaves", () => {
		const doc = parseMarkdown(
			[
				"# Branch A",
				"- Child A1",
				"  - Leaf A1a",
				"- Leaf A2",
			].join("\n"),
			"map.md",
			"Root",
		);
		const collapsed = collectCollapsedNodeIdsAtDepth(doc.root, 2);
		const branchA = doc.root.children[0]!;
		const childA1 = branchA.children[0]!;
		const leafA2 = branchA.children[1]!;

		expect(collapsed.has(doc.root.id)).toBe(false);
		expect(collapsed.has(branchA.id)).toBe(false);
		expect(collapsed.has(childA1.id)).toBe(true);
		expect(collapsed.has(leafA2.id)).toBe(false);
	});
});
