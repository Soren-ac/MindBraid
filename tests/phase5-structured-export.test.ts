// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { parseMarkdown } from "../src/core/parser";
import {
	createBrowserMindMapExporterDependencies,
	createMindMapExportArtifact,
} from "../src/export/exporter";
import { serializeMindMapToStandaloneHtml } from "../src/export/html";
import { serializeMindMapToOpml } from "../src/export/opml";
import type { MindMapExportScene } from "../src/export/types";
import { serializeMindMapToXmindArchive } from "../src/export/xmind";
import { XMIND_IMPORT_ADAPTER } from "../src/import/xmind";
import { parseImportXml } from "../src/import/xml";

describe("Phase 5: bidirectional structured export (XMind, OPML, standalone HTML)", () => {
	it("serializes a MindBraid tree to an XMind Zen archive that round-trips via XMIND_IMPORT_ADAPTER", () => {
		const markdown = [
			"# Q3 Roadmap",
			"## Architecture",
			"- [x] Complete parser refactor",
			"- [ ] Ship <safe> & clean export",
			"  Detailed design rationale.",
		].join("\n");
		const doc = parseMarkdown(markdown, "roadmap.md", "Q3 Roadmap");
		const archiveBytes = serializeMindMapToXmindArchive(doc.root, {
			title: "Q3 Roadmap",
		});

		const imported = XMIND_IMPORT_ADAPTER.parse({
			name: "roadmap.xmind",
			bytes: archiveBytes,
		});
		expect(imported.sheets).toHaveLength(1);
		const rootTopic = imported.sheets[0]!.root;
		expect(rootTopic.text).toBe("Q3 Roadmap");
		const headingTopic = rootTopic.children[0]!;
		expect(headingTopic.text).toBe("Q3 Roadmap");
		const archTopic = headingTopic.children[0]!;
		expect(archTopic.text).toBe("Architecture");
		expect(archTopic.children.map((c) => [c.text, c.taskState])).toEqual([
			["Complete parser refactor", "checked"],
			["Ship <safe> & clean export", "unchecked"],
		]);
	});

	it("serializes a MindBraid tree to valid OPML 2.0 XML with escaped text, notes, and task markers", () => {
		const markdown = [
			"# Strategy & Ops <2026>",
			"",
			"Overview note with \"quotes\" & details.",
			"",
			"- [x] Verify compliance",
			"- Regular item",
		].join("\n");
		const doc = parseMarkdown(markdown, "ops.md", "Ops");
		const opml = serializeMindMapToOpml(doc.root, "Strategy & Ops <2026>");
		const xmlDoc = parseImportXml(opml);
		const titleEl = xmlDoc.querySelector("head > title");
		expect(titleEl?.textContent).toBe("Strategy & Ops <2026>");

		const outlines = xmlDoc.querySelectorAll("body outline");
		expect(outlines.length).toBeGreaterThanOrEqual(4);
		const headingOutline = Array.from(outlines).find(
			(el) => el.getAttribute("text") === "Strategy & Ops <2026>",
		)!;
		expect(headingOutline.getAttribute("_note")).toContain(
			'Overview note with "quotes" & details.',
		);
		const taskOutline = Array.from(outlines).find(
			(el) => el.getAttribute("text") === "Verify compliance",
		)!;
		expect(taskOutline.getAttribute("type")).toBe("checkbox");
		expect(taskOutline.getAttribute("_status")).toBe("checked");
	});

	it("wraps SVG into a self-contained offline interactive HTML viewer with zero external requests", () => {
		const html = serializeMindMapToStandaloneHtml(
			'<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" /></svg>',
			{
				title: "Architecture <Overview>",
				backgroundColor: "#ffffff",
				colorScheme: "light",
			},
		);
		expect(html).toContain("<!DOCTYPE html>");
		expect(html).toContain("<title>Architecture &lt;Overview&gt; — MindBraid</title>");
		expect(html).not.toContain('<?xml version="1.0"');
		expect(html).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
		expect(html).toContain("mb-zoom-in");
		expect(html).toContain("mb-fit");
		expect(html).not.toMatch(/https?:\/\/(?!www\.w3\.org)/i);
	});

	it("exports html, xmind, and opml artifacts through createMindMapExportArtifact", async () => {
		const doc = parseMarkdown("# Root\n- Child A\n- [x] Child B", "doc.md", "Doc");
		const scene: MindMapExportScene = {
			sourcePath: "doc.md",
			sourceRevision: doc.sourceRevision,
			presentationRevision: 1,
			scope: "full-map",
			bounds: { x: 0, y: 0, width: 320, height: 180 },
			backgroundColor: "#ffffff",
			canvasTexture: null,
			primitives: [
				{
					kind: "text",
					id: "root:text",
					x: 40,
					y: 40,
					text: "Doc",
					fontFamily: "sans-serif",
					fontSize: 16,
					fontWeight: "600",
					fontStyle: "normal",
					fill: "#111111",
				},
			],
			nodeShapes: ["rounded-rectangle"],
			root: doc.root,
			colorScheme: "light",
		};
		const dependencies = createBrowserMindMapExporterDependencies(document);

		const xmindArtifact = await createMindMapExportArtifact(
			scene,
			{
				format: "xmind",
				fileName: "My Export",
				scope: "full-map",
				background: "theme",
				padding: 24,
			},
			dependencies,
		);
		expect(xmindArtifact.fileName).toBe("My Export.xmind");
		expect(xmindArtifact.bytes.length).toBeGreaterThan(20);

		const opmlArtifact = await createMindMapExportArtifact(
			scene,
			{
				format: "opml",
				fileName: "My Export",
				scope: "full-map",
				background: "theme",
				padding: 24,
			},
			dependencies,
		);
		expect(opmlArtifact.fileName).toBe("My Export.opml");
		expect(new TextDecoder().decode(opmlArtifact.bytes)).toContain("<opml");

		const htmlArtifact = await createMindMapExportArtifact(
			scene,
			{
				format: "html",
				fileName: "My Export",
				scope: "full-map",
				background: "theme",
				padding: 24,
			},
			dependencies,
		);
		expect(htmlArtifact.fileName).toBe("My Export.html");
		expect(new TextDecoder().decode(htmlArtifact.bytes)).toContain("viewer-stage");
	});
});
