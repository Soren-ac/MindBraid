import { describe, expect, it } from "vitest";

import { normalizeObMindSettings } from "../src/application/config";
import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import { listMindMapScenarioTemplates } from "../src/application/templates";
import { parseMarkdown } from "../src/core/parser";
import { localizeMindMapFrontendCapabilities } from "../src/i18n/capability-i18n";
import {
	DEFAULT_OBMIND_LANGUAGE,
	OBMIND_LANGUAGES,
	createObMindTranslator,
	getObMindMessageParameters,
	getObMindTranslationKeys,
	isObMindLanguage,
	translateObMind,
} from "../src/i18n/i18n";

describe("Phase 10: Traditional Chinese (zh-TW) and Japanese (ja) locales", () => {
	it("registers all 4 supported locales while preserving zh-CN as fallback", () => {
		expect(OBMIND_LANGUAGES).toEqual(["zh-CN", "zh-TW", "en", "ja"]);
		expect(DEFAULT_OBMIND_LANGUAGE).toBe("zh-CN");
		for (const language of OBMIND_LANGUAGES) {
			expect(isObMindLanguage(language)).toBe(true);
		}
		expect(normalizeObMindSettings({ language: "zh-TW" }).language).toBe("zh-TW");
		expect(normalizeObMindSettings({ language: "ja" }).language).toBe("ja");
		expect(normalizeObMindSettings({ language: "es" }).language).toBe("zh-CN");
	});

	it("ensures every translation key is non-empty and matches EN placeholders across all 4 locales", () => {
		const keys = getObMindTranslationKeys();
		expect(keys.length).toBeGreaterThan(200);
		for (const key of keys) {
			const expectedPlaceholders = [
				...getObMindMessageParameters("en", key),
			].sort();
			for (const language of OBMIND_LANGUAGES) {
				const translated = translateObMind(language, key);
				expect(translated.trim().length).toBeGreaterThan(0);
				expect([...getObMindMessageParameters(language, key)].sort()).toEqual(
					expectedPlaceholders,
				);
			}
		}
	});

	it("localizes built-in capabilities for zh-TW and ja without mutating stable IDs", () => {
		const capabilities = BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities;
		const tw = localizeMindMapFrontendCapabilities(capabilities, "zh-TW");
		const ja = localizeMindMapFrontendCapabilities(capabilities, "ja");

		expect(tw.layouts.map((item) => item.engineId)).toEqual(
			capabilities.layouts.map((item) => item.engineId),
		);
		expect(ja.layouts.map((item) => item.engineId)).toEqual(
			capabilities.layouts.map((item) => item.engineId),
		);
		expect(
			tw.layouts.find((item) => item.engineId === "fishbone")?.label,
		).toBe("魚骨圖");
		expect(
			ja.layouts.find((item) => item.engineId === "fishbone")?.label,
		).toBe("フィッシュボーン図");
		expect(
			createObMindTranslator("zh-TW").t("command.create-from-template"),
		).toBe("從場景範本新建思維導圖");
		expect(
			createObMindTranslator("ja").t("command.create-from-template"),
		).toBe("シナリオテンプレートからマインドマップを作成");
	});

	it("provides parseable scenario templates in zh-TW and ja", () => {
		for (const language of ["zh-TW", "ja"] as const) {
			const templates = listMindMapScenarioTemplates(language);
			expect(templates).toHaveLength(6);
			for (const template of templates) {
				expect(template.name.trim().length).toBeGreaterThan(0);
				const parsed = parseMarkdown(
					template.markdown,
					`Templates/${template.defaultNoteTitle}.md`,
					template.defaultNoteTitle,
				);
				expect(parsed.root.children.length).toBeGreaterThanOrEqual(4);
			}
		}
	});
});
