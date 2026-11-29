import type { ObMindTranslator } from "../i18n/i18n";
import {
	isMindMapFocusFilterActive,
	type MindMapFocusFilter,
	type MindMapFocusFilterResult,
	type MindMapFocusTaskFilter,
} from "../topic/interaction/node-search";

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
}

function createHtmlElement<K extends keyof HTMLElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
	className: string,
): HTMLElementTagNameMap[K] {
	const factory: HtmlElementFactory = ownerDocument;
	const element = factory.createElement(tagName);
	if (className.length > 0) {
		element.className = className;
	}
	return element;
}

export function renderMindMapFocusFilterPanel(options: {
	readonly button: HTMLButtonElement;
	readonly panel: HTMLElement;
	readonly open: boolean;
	readonly filter: MindMapFocusFilter;
	readonly result: MindMapFocusFilterResult | null;
	readonly translator: ObMindTranslator;
}): void {
	const { button, panel, open, filter, result, translator } = options;
	const filterActive = isMindMapFocusFilterActive(filter);
	const toggleLabel = translator.t("frontend.filter.toggle");
	button.title = toggleLabel;
	button.setAttribute("aria-label", toggleLabel);
	button.setAttribute("aria-expanded", open ? "true" : "false");
	button.dataset.obmindFilterActive = filterActive ? "true" : "false";

	panel.hidden = !open;
	if (!open) {
		return;
	}
	const doc = panel.ownerDocument;
	const header = createHtmlElement(doc, "div", "obmind-focus-filter-header");
	const heading = createHtmlElement(doc, "span", "obmind-focus-filter-title");
	heading.textContent = translator.t("frontend.filter.title");
	const clearButton = createHtmlElement(
		doc,
		"button",
		"obmind-focus-filter-clear",
	);
	clearButton.type = "button";
	clearButton.dataset.obmindFilterAction = "clear";
	clearButton.textContent = translator.t("frontend.filter.clear");
	clearButton.disabled = !filterActive;
	header.append(heading, clearButton);

	const taskGroup = createHtmlElement(doc, "div", "obmind-focus-filter-row");
	const taskLabel = createHtmlElement(doc, "label", "obmind-focus-filter-label");
	taskLabel.textContent = translator.t("frontend.filter.tasks");
	const taskSelect = createHtmlElement(
		doc,
		"select",
		"obmind-focus-filter-select",
	);
	taskSelect.dataset.obmindFilterField = "taskFilter";
	for (const optionDef of [
		{ value: "all", key: "frontend.filter.tasks.all" },
		{ value: "open", key: "frontend.filter.tasks.open" },
		{ value: "completed", key: "frontend.filter.tasks.completed" },
		{ value: "any-task", key: "frontend.filter.tasks.any" },
	] as const) {
		const option = createHtmlElement(doc, "option", "");
		option.value = optionDef.value;
		option.textContent = translator.t(optionDef.key);
		taskSelect.append(option);
	}
	taskSelect.value = filter.taskFilter;
	taskGroup.append(taskLabel, taskSelect);

	const tagGroup = createHtmlElement(doc, "div", "obmind-focus-filter-row");
	const tagLabel = createHtmlElement(doc, "label", "obmind-focus-filter-label");
	tagLabel.textContent = translator.t("frontend.filter.tag");
	const tagSelect = createHtmlElement(
		doc,
		"select",
		"obmind-focus-filter-select",
	);
	tagSelect.dataset.obmindFilterField = "tag";
	const allTagsOption = createHtmlElement(doc, "option", "");
	allTagsOption.value = "";
	allTagsOption.textContent = translator.t("frontend.filter.tag.all");
	tagSelect.append(allTagsOption);
	for (const tag of result?.availableTags ?? []) {
		const option = createHtmlElement(doc, "option", "");
		option.value = tag;
		option.textContent = `#${tag}`;
		tagSelect.append(option);
	}
	tagSelect.value = filter.tag ?? "";
	tagGroup.append(tagLabel, tagSelect);

	const notesRow = createHtmlElement(
		doc,
		"label",
		"obmind-focus-filter-checkbox-row",
	);
	const notesInput = createHtmlElement(
		doc,
		"input",
		"obmind-focus-filter-checkbox",
	);
	notesInput.type = "checkbox";
	notesInput.dataset.obmindFilterField = "onlyWithNotes";
	notesInput.checked = filter.onlyWithNotes;
	const notesText = createHtmlElement(
		doc,
		"span",
		"obmind-focus-filter-checkbox-label",
	);
	notesText.textContent = translator.t("frontend.filter.notes-only");
	notesRow.append(notesInput, notesText);

	const footer = createHtmlElement(doc, "div", "obmind-focus-filter-footer");
	if (filterActive && result !== null) {
		footer.textContent = translator.t("frontend.filter.matches", {
			count: translator.formatNumber(result.matchCount),
		});
	}

	panel.replaceChildren(header, taskGroup, tagGroup, notesRow, footer);
}

export function parseMindMapFocusFilterChange(
	target: EventTarget | null,
	currentFilter: MindMapFocusFilter,
): MindMapFocusFilter | null {
	if (!(target instanceof HTMLElement)) {
		return null;
	}
	const field = target.dataset.obmindFilterField;
	const selectEl = target.closest("select");
	if (field === "taskFilter" && selectEl !== null) {
		return {
			...currentFilter,
			taskFilter: selectEl.value as MindMapFocusTaskFilter,
		};
	}
	if (field === "tag" && selectEl !== null) {
		return {
			...currentFilter,
			tag: selectEl.value.length > 0 ? selectEl.value : null,
		};
	}
	const inputEl = target.closest("input");
	if (field === "onlyWithNotes" && inputEl !== null) {
		return {
			...currentFilter,
			onlyWithNotes: inputEl.checked,
		};
	}
	return null;
}
