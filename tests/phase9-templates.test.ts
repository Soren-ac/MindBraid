import { describe, expect, it } from "vitest";

import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import {
	createAnnotationStore,
	upsertDocumentAnnotationRecord,
} from "../src/application/persistence/annotations";
import {
	MIND_MAP_SCENARIO_TEMPLATE_IDS,
	createTemplateInitialDocumentAnnotation,
	getMindMapScenarioTemplate,
	listMindMapScenarioTemplates,
	sanitizeTemplateNoteTitle,
} from "../src/application/templates";
import { parseMarkdown } from "../src/core/parser";
import { createObMindTranslator } from "../src/i18n/i18n";

describe("Phase 9: Scenario templates", () => {
	it("provides 6 localized templates backed by valid built-in layouts, styles, and palettes", () => {
		const capabilities = BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities;
		const layoutIds = new Set(capabilities.layouts.map((item) => item.engineId));
		const styleIds = new Set(capabilities.styles.map((item) => item.id));
		const paletteIds = new Set(capabilities.palettes.map((item) => item.id));

		expect(MIND_MAP_SCENARIO_TEMPLATE_IDS).toHaveLength(6);

		for (const language of ["zh-CN", "en"] as const) {
			const templates = listMindMapScenarioTemplates(language);
			expect(templates.map((template) => template.id)).toEqual([
				...MIND_MAP_SCENARIO_TEMPLATE_IDS,
			]);

			for (const template of templates) {
				expect(template.name.trim().length).toBeGreaterThan(0);
				expect(template.description.trim().length).toBeGreaterThan(0);
				expect(template.defaultNoteTitle.trim().length).toBeGreaterThan(0);
				expect(layoutIds.has(template.layoutEngineId)).toBe(true);
				expect(styleIds.has(template.styleId)).toBe(true);
				expect(paletteIds.has(template.paletteId)).toBe(true);

				const parsed = parseMarkdown(
					template.markdown,
					`Templates/${template.defaultNoteTitle}.md`,
					template.defaultNoteTitle,
				);
				expect(parsed.root.children.length).toBeGreaterThanOrEqual(4);
			}
		}
	});

	it("builds a valid initial DocumentAnnotationRecord accepted by AnnotationStore", () => {
		const fishbone = getMindMapScenarioTemplate("fishbone-retrospective", "en");
		const annotation = createTemplateInitialDocumentAnnotation(
			"/Retrospectives/Incident Review.md",
			fishbone,
		);

		expect(annotation.path).toBe("Retrospectives/Incident Review.md");
		expect(annotation.layout?.engineId).toBe("fishbone");
		expect(annotation.layout?.orientation).toBe("left-to-right");
		expect(annotation.layout?.spacing.level).toBeGreaterThan(0);
		expect(annotation.styleId).toBe("pencil-sketch");
		expect(annotation.paletteId).toBe("retro-autumn");

		const updatedStore = upsertDocumentAnnotationRecord(
			createAnnotationStore(),
			annotation,
		);
		expect(updatedStore.documents).toHaveLength(1);
		expect(updatedStore.documents[0]?.layout?.engineId).toBe("fishbone");
	});

	it("sanitizes unsafe filename characters and falls back cleanly", () => {
		expect(sanitizeTemplateNoteTitle("  Q1/Q2: Plan*? <2026>  ", "Fallback")).toBe(
			"Q1 Q2 Plan 2026",
		);
		expect(sanitizeTemplateNoteTitle("...///::...", "Fallback Title")).toBe(
			"Fallback Title",
		);
	});

	it("exposes Obsidian template modal translation keys", () => {
		for (const language of ["zh-CN", "en"] as const) {
			const translator = createObMindTranslator(language);
			expect(translator.t("command.create-from-template").length).toBeGreaterThan(0);
			expect(
				translator.t("notice.template-created", { path: "A.md" }),
			).toContain("A.md");
		}
	});
});
