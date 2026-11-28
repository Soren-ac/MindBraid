import { createObMindTranslator, type ObMindTranslator } from "../i18n/i18n";
import {
	createHandDrawnNodeContour,
	type HandDrawnNodeContourShape,
} from "../presentation/hand-drawn";
import {
	isSafeHostColorToken,
	isSafeLiteralColor,
	type MindMapColorScheme,
	type MindMapNodeShape,
	type MindMapThemeColor,
} from "../presentation/presentation";
import type { MindMapRenderEffectResolver } from "../presentation/render-effects";
import {
	createMindMapStylePreviewEdgePathData,
	createMindMapStylePreviewScene,
	createMindMapStylePreviewTaperedEdgePathData,
	type MindMapStylePreviewEdge,
	type MindMapStylePreviewEffects,
	type MindMapStylePreviewNode,
} from "../presentation/style-preview-scene";
import type {
	MindMapPaletteCapability,
	MindMapStyleCapability,
} from "./frontend";

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
	createElementNS<K extends keyof SVGElementTagNameMap>(
		namespaceURI: "http://www.w3.org/2000/svg",
		qualifiedName: K,
	): SVGElementTagNameMap[K];
}

export function updateStylePresetGrid(
	container: HTMLElement,
	capabilities: readonly MindMapStyleCapability[],
	effects: MindMapRenderEffectResolver,
	selectedId: string,
	translator: ObMindTranslator,
): void {
	const effectSignature = effects
		.list()
		.map((effect) => `${effect.id}:${effect.kind}`)
		.join(",");
	const existing = new Map(
		Array.from(
			container.querySelectorAll<HTMLButtonElement>(
				"button[data-obmind-style-id]",
			),
		).map((button) => [button.dataset.obmindStyleId, button]),
	);
	const ordered = capabilities.map((capability) => {
		const signature =
			`${capability.id}:${String(capability.style.revision)}:` +
			`${capability.label}:${translator.language}:${effectSignature}`;
		const button =
			existing.get(capability.id) ??
			createPresetButton(container.ownerDocument, "style");
		button.dataset.obmindStyleId = capability.id;
		button.title = capability.label;
		button.setAttribute(
			"aria-label",
			translator.t("frontend.preset.style.aria", {
				label: capability.label,
			}),
		);
		button.setAttribute(
			"aria-pressed",
			String(capability.id === selectedId),
		);
		if (button.dataset.obmindPresetSignature !== signature) {
			button.dataset.obmindPresetSignature = signature;
			button.replaceChildren(
				createStylePresetPreview(
					container.ownerDocument,
					capability,
					effects,
				),
				createPresetLabel(container.ownerDocument, capability.label),
			);
		}
		existing.delete(capability.id);
		return button;
	});
	for (const stale of existing.values()) {
		stale.remove();
	}
	if (!childrenMatchOrder(container, ordered)) {
		container.append(...ordered);
	}
}

export function updatePalettePresetGrid(
	container: HTMLElement,
	capabilities: readonly MindMapPaletteCapability[],
	selectedId: string,
	colorScheme: MindMapColorScheme,
	translator: ObMindTranslator,
): void {
	const existing = new Map(
		Array.from(
			container.querySelectorAll<HTMLButtonElement>(
				"button[data-obmind-palette-id]",
			),
		).map((button) => [button.dataset.obmindPaletteId, button]),
	);
	const ordered = capabilities.map((capability) => {
		const signature =
			`${capability.id}:${String(capability.palette.revision)}:` +
			`${colorScheme}:${capability.label}:${translator.language}`;
		const button =
			existing.get(capability.id) ??
			createPresetButton(container.ownerDocument, "palette");
		button.dataset.obmindPaletteId = capability.id;
		button.title = capability.label;
		button.setAttribute(
			"aria-label",
			translator.t("frontend.preset.palette.aria", {
				label: capability.label,
			}),
		);
		button.setAttribute(
			"aria-pressed",
			String(capability.id === selectedId),
		);
		if (button.dataset.obmindPresetSignature !== signature) {
			button.dataset.obmindPresetSignature = signature;
			button.replaceChildren(
				createPalettePresetPreview(
					container.ownerDocument,
					capability,
					colorScheme,
				),
				createPresetLabel(container.ownerDocument, capability.label),
			);
		}
		existing.delete(capability.id);
		return button;
	});
	for (const stale of existing.values()) {
		stale.remove();
	}
	if (!childrenMatchOrder(container, ordered)) {
		container.append(...ordered);
	}
}

function childrenMatchOrder(
	container: HTMLElement,
	ordered: readonly HTMLElement[],
): boolean {
	if (container.children.length !== ordered.length) {
		return false;
	}
	for (let index = 0; index < ordered.length; index += 1) {
		if (container.children[index] !== ordered[index]) {
			return false;
		}
	}
	return true;
}

function createPresetHtmlElement<K extends keyof HTMLElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
	className: string,
): HTMLElementTagNameMap[K] {
	const element = (ownerDocument as HtmlElementFactory).createElement(tagName);
	element.className = className;
	return element;
}

function createPresetButton(
	ownerDocument: Document,
	kind: "style" | "palette",
): HTMLButtonElement {
	const button = createPresetHtmlElement(
		ownerDocument,
		"button",
		`obmind-preset-card obmind-${kind}-card`,
	);
	button.type = "button";
	return button;
}

function createPresetLabel(
	ownerDocument: Document,
	label: string,
): HTMLElement {
	const element = createPresetHtmlElement(
		ownerDocument,
		"span",
		"obmind-preset-card-label",
	);
	element.textContent = label;
	return element;
}

function createStylePresetPreview(
	ownerDocument: Document,
	capability: MindMapStyleCapability,
	effects: MindMapRenderEffectResolver,
): HTMLElement {
	const preview = createPresetHtmlElement(
		ownerDocument,
		"span",
		"obmind-preset-preview obmind-style-preview",
	);
	const scene = createMindMapStylePreviewScene(capability.style, effects);
	const svg = createPreviewSvg(ownerDocument, scene.width, scene.height);
	const canvasEffect = scene.effects.canvasTexture;
	if (canvasEffect !== null) {
		preview.dataset.obmindCanvasEffect = canvasEffect.profileId;
		preview.dataset.obmindPreviewCanvasTreatment =
			canvasEffect.presentation.canvasTexture;
	}
	for (const edge of scene.edges) {
		appendStylePreviewEdge(svg, edge);
	}
	for (const node of scene.nodes) {
		appendStylePreviewNode(svg, node, scene.effects);
	}
	preview.classList.toggle(
		"obmind-style-preview-textured",
		canvasEffect !== null &&
			canvasEffect.presentation.canvasTexture !== "none",
	);
	preview.append(svg);
	return preview;
}

function appendStylePreviewNode(
	svg: SVGSVGElement,
	node: MindMapStylePreviewNode,
	effects: MindMapStylePreviewEffects,
): void {
	const group = createPreviewSvgElement(svg.ownerDocument, "g");
	group.setAttribute("class", "obmind-style-preview-topic");
	group.dataset.obmindPreviewRole = node.role;
	group.dataset.obmindNodeShape = node.shape;
	group.dataset.obmindPreviewFillSource = node.fillSource;
	const strokeTreatment = effects.nodeStroke?.presentation.nodeStroke ?? "single";
	const fillTreatment = effects.nodeFill?.presentation.nodeFill ?? "none";
	if (strokeTreatment === "double") {
		const echo = createPreviewNodeShape(svg.ownerDocument, node, 0.8, 0.6);
		if (echo !== null) {
			configureStylePreviewNodeShape(
				echo,
				node,
				effects,
				"obmind-style-preview-node obmind-style-preview-node-echo",
			);
			group.append(echo);
		}
	}
	const shape =
		strokeTreatment === "dry"
			? createDryPreviewNodeShape(
					svg.ownerDocument,
					node,
					effects.nodeStroke,
				)
			: createPreviewNodeShape(svg.ownerDocument, node);
	if (shape !== null) {
		configureStylePreviewNodeShape(
			shape,
			node,
			effects,
			"obmind-style-preview-node",
		);
		group.append(shape);
	}
	const text = createPreviewSvgElement(svg.ownerDocument, "text");
	text.setAttribute("class", "obmind-style-preview-node-text");
	text.setAttribute("x", String(node.x + node.width / 2));
	text.setAttribute("y", String(node.y + node.height / 2));
	text.setAttribute("text-anchor", "middle");
	text.setAttribute("dominant-baseline", "central");
	text.setAttribute(
		"font-family",
		`var(--${resolvePreviewFontFamilyToken(node.metrics.typography.fontFamilyToken)})`,
	);
	text.setAttribute(
		"font-size",
		String(
			Math.min(
				4.6,
				Math.max(2.35, node.metrics.typography.fontSize * 0.16),
			),
		),
	);
	text.setAttribute("font-weight", String(node.metrics.typography.fontWeight));
	text.dataset.obmindPreviewRole = node.role;
	text.dataset.obmindPreviewFillTreatment = fillTreatment;
	text.dataset.obmindPreviewFillSource = node.fillSource;
	text.textContent = node.label;
	group.append(text);
	svg.append(group);
}

function createDryPreviewNodeShape(
	ownerDocument: Document,
	node: MindMapStylePreviewNode,
	effect: MindMapStylePreviewEffects["nodeStroke"],
): SVGElement | null {
	const shape = resolvePreviewContourShape(node.shape);
	if (shape === null) {
		return createPreviewNodeShape(ownerDocument, node);
	}
	const configuredRoughness = effect?.options.roughness;
	const roughness =
		typeof configuredRoughness === "number" &&
		Number.isFinite(configuredRoughness)
			? configuredRoughness
			: 1.55;
	const contour = createHandDrawnNodeContour({
		shape,
		width: node.width,
		height: node.height,
		radius:
			node.shape === "rounded-rectangle"
				? Math.min(node.height / 2, node.metrics.radius * 0.25)
				: undefined,
		inset: 0.9,
		stableKey: `style-preview:${node.id}`,
		roughness: roughness * 0.44,
		sampleSpacing: 4,
		maximumPointCount: 48,
	});
	const path = createPreviewSvgElement(ownerDocument, "path");
	path.setAttribute(
		"d",
		contour
			.map(
				(point, index) =>
					`${index === 0 ? "M" : "L"} ${String(node.x + point.x)} ${String(node.y + point.y)}`,
			)
			.join(" ") + " Z",
	);
	return path;
}

function resolvePreviewContourShape(
	shape: MindMapNodeShape,
): HandDrawnNodeContourShape | null {
	switch (shape) {
		case "rectangle":
		case "rounded-rectangle":
		case "pill":
		case "ellipse":
		case "diamond":
			return shape;
		case "none":
		case "underline":
			return null;
	}
}

function createPreviewNodeShape(
	ownerDocument: Document,
	node: MindMapStylePreviewNode,
	offsetX = 0,
	offsetY = 0,
): SVGElement | null {
	const x = node.x + offsetX;
	const y = node.y + offsetY;
	if (node.shape === "ellipse") {
		const ellipse = createPreviewSvgElement(ownerDocument, "ellipse");
		ellipse.setAttribute("cx", String(x + node.width / 2));
		ellipse.setAttribute("cy", String(y + node.height / 2));
		ellipse.setAttribute("rx", String(node.width / 2));
		ellipse.setAttribute("ry", String(node.height / 2));
		return ellipse;
	}
	if (node.shape === "diamond") {
		const polygon = createPreviewSvgElement(ownerDocument, "polygon");
		const centerX = x + node.width / 2;
		const centerY = y + node.height / 2;
		polygon.setAttribute(
			"points",
			`${String(centerX)},${String(y)} ${String(x + node.width)},${String(centerY)} ${String(centerX)},${String(y + node.height)} ${String(x)},${String(centerY)}`,
		);
		return polygon;
	}
	if (node.shape === "none") {
		return null;
	}
	if (node.shape === "underline") {
		const line = createPreviewSvgElement(ownerDocument, "line");
		line.setAttribute("x1", String(x));
		line.setAttribute("x2", String(x + node.width));
		line.setAttribute("y1", String(y + node.height));
		line.setAttribute("y2", String(y + node.height));
		return line;
	}
	const rect = createPreviewSvgElement(ownerDocument, "rect");
	rect.setAttribute("x", String(x));
	rect.setAttribute("y", String(y));
	rect.setAttribute("width", String(node.width));
	rect.setAttribute("height", String(node.height));
	rect.setAttribute(
		"rx",
		node.shape === "pill"
			? String(node.height / 2)
			: node.shape === "rounded-rectangle"
				? String(Math.min(node.height / 2, node.metrics.radius * 0.25))
				: "0",
	);
	return rect;
}

function appendStylePreviewEdge(
	svg: SVGSVGElement,
	edge: MindMapStylePreviewEdge,
): void {
	const taperedPathData = createMindMapStylePreviewTaperedEdgePathData(edge);
	const path = createPreviewSvgElement(svg.ownerDocument, "path");
	path.setAttribute(
		"class",
		taperedPathData === null
			? "obmind-style-preview-edge"
			: "obmind-style-preview-edge obmind-style-preview-edge-tapered",
	);
	path.setAttribute(
		"d",
		taperedPathData ?? createMindMapStylePreviewEdgePathData(edge),
	);
	path.dataset.obmindConnectorProfile = edge.connectorProfile.kind;
	path.dataset.obmindPreviewEdgeTreatment =
		edge.edgeEffect?.presentation.edgeStroke ?? "clean";
	if (edge.edgeEffect !== null) {
		path.dataset.obmindEdgeEffect = edge.edgeEffect.profileId;
	}
	if (taperedPathData === null) {
		path.setAttribute("fill", "none");
		path.setAttribute("stroke", "currentColor");
		path.setAttribute("stroke-width", String(edge.strokeWidth));
		if (edge.lineStyle === "dashed") {
			path.setAttribute("stroke-dasharray", "5 3");
		} else if (edge.lineStyle === "dotted") {
			path.setAttribute("stroke-dasharray", "1.5 2.5");
		}
	} else {
		path.setAttribute("fill", "currentColor");
	}
	svg.append(path);
}

function configureStylePreviewNodeShape(
	element: SVGElement,
	node: MindMapStylePreviewNode,
	effects: MindMapStylePreviewEffects,
	className: string,
): void {
	element.setAttribute("class", className);
	element.setAttribute(
		"stroke-width",
		String(Math.min(1.8, Math.max(0.65, node.metrics.borderWidth))),
	);
	element.dataset.obmindPreviewRole = node.role;
	element.dataset.obmindNodeShape = node.shape;
	element.dataset.obmindPreviewFillSource = node.fillSource;
	element.dataset.obmindPreviewStrokeTreatment =
		effects.nodeStroke?.presentation.nodeStroke ?? "single";
	element.dataset.obmindPreviewFillTreatment =
		effects.nodeFill?.presentation.nodeFill ?? "none";
	const strokeDashArray =
		effects.nodeStroke?.presentation.nodeStrokeDashArray;
	if (strokeDashArray === null || strokeDashArray === undefined) {
		element.removeAttribute("stroke-dasharray");
	} else {
		element.setAttribute("stroke-dasharray", strokeDashArray.join(" "));
	}
	if (effects.nodeStroke !== null) {
		element.dataset.obmindNodeStrokeEffect = effects.nodeStroke.profileId;
	}
	if (effects.nodeFill !== null) {
		element.dataset.obmindNodeFillEffect = effects.nodeFill.profileId;
	}
}

function resolvePreviewFontFamilyToken(token: string): string {
	return /^[A-Za-z][A-Za-z0-9-]*$/.test(token) ? token : "font-interface";
}

function createPalettePresetPreview(
	ownerDocument: Document,
	capability: MindMapPaletteCapability,
	colorScheme: MindMapColorScheme,
): HTMLElement {
	const preview = createPresetHtmlElement(
		ownerDocument,
		"span",
		"obmind-preset-preview obmind-palette-preview",
	);
	const colors = {
		...capability.palette.colors,
		...(colorScheme === "light"
			? capability.palette.lightColors
			: undefined),
	};
	preview.style.backgroundColor = resolvePresetColor(colors.canvas);
	preview.style.color = resolvePresetColor(colors.text);

	const branchColors =
		colors.branchPalette.length > 0
			? colors.branchPalette
			: [colors.accent];
	const rootRole = {
		...capability.palette.roles.root,
		...(colorScheme === "light"
			? capability.palette.lightRoles?.root
			: undefined),
	};
	const svg = createPreviewSvg(ownerDocument);
	const childPositions = [
		[6, 9, 26, 12],
		[6, 37, 26, 12],
		[88, 9, 26, 12],
		[88, 37, 26, 12],
	] as const;
	for (const [index, [x, y, width, height]] of childPositions.entries()) {
		const color = resolvePresetColor(
			branchColors[index % branchColors.length] ?? colors.accent,
		);
		const isLeft = x < 40;
		const fromX = isLeft ? 45 : 75;
		const toX = isLeft ? x + width : x;
		const ctrlX = isLeft ? 38 : 82;
		const midY = y + height / 2;
		const path = createPreviewSvgElement(ownerDocument, "path");
		path.setAttribute(
			"d",
			`M ${fromX} 29 C ${ctrlX} 29, ${ctrlX} ${midY}, ${toX} ${midY}`,
		);
		path.setAttribute("fill", "none");
		path.setAttribute("stroke", color);
		path.setAttribute("stroke-width", "1.7");
		path.setAttribute("stroke-linecap", "round");

		const rect = createPreviewSvgElement(ownerDocument, "rect");
		rect.setAttribute("x", String(x));
		rect.setAttribute("y", String(y));
		rect.setAttribute("width", String(width));
		rect.setAttribute("height", String(height));
		rect.setAttribute("rx", "4.5");
		rect.setAttribute("fill", color);
		rect.setAttribute("stroke", color);

		const bar = createPreviewSvgElement(ownerDocument, "line");
		bar.setAttribute("x1", String(x + 6));
		bar.setAttribute("x2", String(x + width - 6));
		bar.setAttribute("y1", String(midY));
		bar.setAttribute("y2", String(midY));
		bar.setAttribute("stroke", resolvePresetColor(colors.textOnAccent));
		bar.setAttribute("stroke-width", "2");
		bar.setAttribute("stroke-linecap", "round");
		bar.setAttribute("opacity", "0.85");

		svg.append(path, rect, bar);
	}

	const root = createPreviewSvgElement(ownerDocument, "rect");
	root.setAttribute("x", "45");
	root.setAttribute("y", "19");
	root.setAttribute("width", "30");
	root.setAttribute("height", "20");
	root.setAttribute("rx", "6.5");
	root.setAttribute(
		"fill",
		resolvePresetColor(rootRole.fill ?? colors.surfaceEmphasis),
	);
	root.setAttribute(
		"stroke",
		resolvePresetColor(rootRole.stroke ?? colors.accent),
	);
	root.setAttribute("stroke-width", "1.4");

	const rootBar = createPreviewSvgElement(ownerDocument, "line");
	rootBar.setAttribute("x1", "52");
	rootBar.setAttribute("x2", "68");
	rootBar.setAttribute("y1", "29");
	rootBar.setAttribute("y2", "29");
	rootBar.setAttribute(
		"stroke",
		resolvePresetColor(rootRole.textColor ?? colors.textOnAccent),
	);
	rootBar.setAttribute("stroke-width", "2.6");
	rootBar.setAttribute("stroke-linecap", "round");
	rootBar.setAttribute("opacity", "0.92");

	svg.append(root, rootBar);

	const swatches = createPresetHtmlElement(
		ownerDocument,
		"span",
		"obmind-palette-preview-swatches",
	);
	for (const color of branchColors.slice(0, 6)) {
		const swatch = createPresetHtmlElement(
			ownerDocument,
			"span",
			"obmind-palette-preview-swatch",
		);
		swatch.style.backgroundColor = resolvePresetColor(color);
		swatches.append(swatch);
	}
	preview.append(svg, swatches);
	return preview;
}

function createPreviewSvg(
	ownerDocument: Document,
	width = 120,
	height = 62,
): SVGSVGElement {
	const svg = createPreviewSvgElement(ownerDocument, "svg");
	svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("focusable", "false");
	return svg;
}

function createPreviewSvgElement<K extends keyof SVGElementTagNameMap>(
	ownerDocument: Document,
	tagName: K,
): SVGElementTagNameMap[K] {
	const factory: HtmlElementFactory = ownerDocument;
	return factory.createElementNS(
		"http://www.w3.org/2000/svg",
		tagName,
	);
}

function resolvePresetColor(color: MindMapThemeColor): string {
	if (color.kind === "host") {
		return isSafeHostColorToken(color.token)
			? `var(--${color.token})`
			: "transparent";
	}
	return isSafeLiteralColor(color.value) ? color.value : "transparent";
}

export function getPreviewTranslatorFallback(): ObMindTranslator {
	return createObMindTranslator("en");
}
