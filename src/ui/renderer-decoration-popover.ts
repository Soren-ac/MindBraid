import type { ObMindTranslator } from "../i18n/i18n";
import type { MindMapDecorationGeometryDescriptor } from "../presentation/decorations";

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

export function resolveDecorationAnchorScenePoint(
	descriptor: MindMapDecorationGeometryDescriptor,
): { readonly x: number; readonly y: number } {
	switch (descriptor.kind) {
		case "boundary":
			return {
				x: descriptor.bounds.x + descriptor.bounds.width / 2,
				y: descriptor.bounds.y - 16,
			};
		case "summary":
			return {
				x: descriptor.textAnchor.x,
				y: descriptor.textAnchor.y - 16,
			};
		case "relationship": {
			const anchor = descriptor.labelAnchor ?? descriptor.control;
			return {
				x: anchor.x,
				y: anchor.y - 16,
			};
		}
		case "marker":
			return {
				x: descriptor.anchor.x + 12,
				y: descriptor.anchor.y - 26,
			};
	}
}

export function getDecorationCurrentText(
	descriptor: MindMapDecorationGeometryDescriptor,
): string {
	return descriptor.kind === "summary"
		? descriptor.text
		: (descriptor.label ?? "");
}

export function canRebindDecorationTargets(
	kind: MindMapDecorationGeometryDescriptor["kind"],
	selectedNodeCount: number,
): boolean {
	return kind === "relationship"
		? selectedNodeCount === 2
		: selectedNodeCount >= 1;
}

function resolveTextPlaceholder(
	kind: MindMapDecorationGeometryDescriptor["kind"],
	translator: ObMindTranslator,
): string {
	switch (kind) {
		case "summary":
			return translator.t("renderer.decoration-toolbar.placeholder.summary");
		case "boundary":
			return translator.t("renderer.decoration-toolbar.placeholder.boundary");
		case "relationship":
			return translator.t(
				"renderer.decoration-toolbar.placeholder.relationship",
			);
		case "marker":
			return translator.t("renderer.decoration-toolbar.placeholder.marker");
	}
}

export function createDecorationToolbarElement(options: {
	readonly ownerDocument: Document;
	readonly descriptor: MindMapDecorationGeometryDescriptor;
	readonly selectedNodeCount: number;
	readonly editing: boolean;
	readonly translator: ObMindTranslator;
	readonly onStartEdit: () => void;
	readonly onSubmitText: (text: string) => void;
	readonly onCancelEdit: () => void;
	readonly onRebind: () => void;
	readonly onDelete: () => void;
}): {
	readonly element: HTMLElement;
	readonly input: HTMLInputElement | null;
} {
	const {
		ownerDocument,
		descriptor,
		selectedNodeCount,
		editing,
		translator,
		onStartEdit,
		onSubmitText,
		onCancelEdit,
		onRebind,
		onDelete,
	} = options;
	const container = createHtmlElement(
		ownerDocument,
		"div",
		"obmind-decoration-toolbar obmind-floating-panel",
	);
	container.setAttribute("role", "toolbar");
	container.setAttribute(
		"aria-label",
		translator.t("renderer.decoration-toolbar.aria"),
	);
	container.dataset.obmindDecorationToolbarFor = descriptor.id;
	container.addEventListener("pointerdown", (event) => {
		event.stopPropagation();
	});

	if (editing) {
		const form = createHtmlElement(
			ownerDocument,
			"form",
			"obmind-decoration-inline-form",
		);
		const input = createHtmlElement(
			ownerDocument,
			"input",
			"obmind-decoration-inline-input",
		);
		input.type = "text";
		input.maxLength = 100_000;
		input.autocomplete = "off";
		input.value = getDecorationCurrentText(descriptor);
		input.placeholder = resolveTextPlaceholder(descriptor.kind, translator);
		input.setAttribute(
			"aria-label",
			translator.t("renderer.decoration-toolbar.edit-text"),
		);

		const saveButton = createHtmlElement(
			ownerDocument,
			"button",
			"obmind-decoration-toolbar-btn obmind-decoration-toolbar-save",
		);
		saveButton.type = "submit";
		saveButton.dataset.obmindDecorationAction = "save";
		saveButton.textContent = translator.t("renderer.decoration-toolbar.save");

		const cancelButton = createHtmlElement(
			ownerDocument,
			"button",
			"obmind-decoration-toolbar-btn",
		);
		cancelButton.type = "button";
		cancelButton.dataset.obmindDecorationAction = "cancel";
		cancelButton.textContent = translator.t(
			"renderer.decoration-toolbar.cancel",
		);
		cancelButton.addEventListener("click", (event) => {
			event.preventDefault();
			event.stopPropagation();
			onCancelEdit();
		});

		input.addEventListener("keydown", (event) => {
			event.stopPropagation();
			if (event.key === "Escape") {
				event.preventDefault();
				onCancelEdit();
			}
		});
		form.addEventListener("submit", (event) => {
			event.preventDefault();
			event.stopPropagation();
			onSubmitText(input.value);
		});

		form.append(input, saveButton, cancelButton);
		container.append(form);
		return { element: container, input };
	}

	const editButton = createHtmlElement(
		ownerDocument,
		"button",
		"obmind-decoration-toolbar-btn",
	);
	editButton.type = "button";
	editButton.dataset.obmindDecorationAction = "edit-text";
	editButton.textContent = translator.t(
		"renderer.decoration-toolbar.edit-text",
	);
	editButton.addEventListener("click", (event) => {
		event.preventDefault();
		event.stopPropagation();
		onStartEdit();
	});

	const canRebind = canRebindDecorationTargets(
		descriptor.kind,
		selectedNodeCount,
	);
	const rebindButton = createHtmlElement(
		ownerDocument,
		"button",
		"obmind-decoration-toolbar-btn",
	);
	rebindButton.type = "button";
	rebindButton.dataset.obmindDecorationAction = "rebind";
	rebindButton.textContent = translator.t("renderer.decoration-toolbar.rebind");
	rebindButton.disabled = !canRebind;
	if (!canRebind) {
		rebindButton.title = translator.t(
			descriptor.kind === "relationship"
				? "renderer.decoration-toolbar.rebind-requires-two"
				: "renderer.decoration-toolbar.rebind-requires-nodes",
		);
	}
	rebindButton.addEventListener("click", (event) => {
		event.preventDefault();
		event.stopPropagation();
		if (canRebind) {
			onRebind();
		}
	});

	const deleteButton = createHtmlElement(
		ownerDocument,
		"button",
		"obmind-decoration-toolbar-btn obmind-decoration-toolbar-danger",
	);
	deleteButton.type = "button";
	deleteButton.dataset.obmindDecorationAction = "delete";
	deleteButton.textContent = translator.t("renderer.decoration-toolbar.delete");
	deleteButton.addEventListener("click", (event) => {
		event.preventDefault();
		event.stopPropagation();
		onDelete();
	});

	container.append(editButton, rebindButton, deleteButton);
	return { element: container, input: null };
}

export function createDecorationContextMenuElement(options: {
	readonly ownerDocument: Document;
	readonly descriptor: MindMapDecorationGeometryDescriptor;
	readonly selectedNodeCount: number;
	readonly translator: ObMindTranslator;
	readonly onAction: (action: "edit-text" | "rebind" | "delete") => void;
}): HTMLElement {
	const {
		ownerDocument,
		descriptor,
		selectedNodeCount,
		translator,
		onAction,
	} = options;
	const menu = createHtmlElement(
		ownerDocument,
		"div",
		"obmind-node-context-menu obmind-decoration-context-menu obmind-floating-panel",
	);
	menu.setAttribute("role", "menu");
	menu.setAttribute(
		"aria-label",
		translator.t("renderer.decoration-toolbar.aria"),
	);
	menu.addEventListener("pointerdown", (event) => {
		event.stopPropagation();
	});

	const addItem = (
		action: "edit-text" | "rebind" | "delete",
		label: string,
		disabled = false,
		danger = false,
	): void => {
		const button = createHtmlElement(
			ownerDocument,
			"button",
			"obmind-node-context-menu-item",
		);
		button.type = "button";
		button.setAttribute("role", "menuitem");
		button.dataset.obmindDecorationMenuAction = action;
		if (danger) {
			button.dataset.obmindContextTone = "danger";
		}
		button.disabled = disabled;
		button.textContent = label;
		button.addEventListener("click", (event) => {
			event.preventDefault();
			event.stopPropagation();
			if (!disabled) {
				onAction(action);
			}
		});
		menu.append(button);
	};

	addItem(
		"edit-text",
		translator.t("renderer.decoration-toolbar.edit-text"),
	);
	addItem(
		"rebind",
		translator.t("renderer.decoration-toolbar.rebind"),
		!canRebindDecorationTargets(descriptor.kind, selectedNodeCount),
	);
	const sep = createHtmlElement(
		ownerDocument,
		"div",
		"obmind-node-context-menu-separator",
	);
	sep.setAttribute("role", "separator");
	menu.append(sep);
	addItem(
		"delete",
		translator.t("renderer.decoration-toolbar.delete"),
		false,
		true,
	);
	return menu;
}
