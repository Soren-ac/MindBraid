import type { LayoutOrientation, MindMapNode } from "../core/model";
import {
	resolveMindMapConnectorStrokeWidths,
	type VariableWidthConnectorOutline,
} from "../layout/connector-geometry";
import type {
	LayoutEdge,
	LayoutPath,
	LayoutResult,
	PositionedNode,
} from "../layout/layout";
import { BILATERAL_TREE_LAYOUT_ENGINE_ID } from "../layout/layouts";
import {
	createMindMapAssetVisualDescriptor,
	type MindMapAssetRegistry,
	type MindMapAssetVisualDescriptor,
} from "../presentation/assets";
import {
	parseMindMapCssColor,
	type MindMapThemeColorResolver,
} from "../presentation/color-contrast";
import { resolveMindMapConnectorStrokeProfile } from "../presentation/formatting";
import {
	createHandDrawnNodeContour,
	type HandDrawnNodeContourShape,
	type HandDrawnPoint,
} from "../presentation/hand-drawn";
import type {
	MindMapColorScheme,
	MindMapEdgePresentation,
	MindMapEdgeRouting,
	MindMapLineStyle,
	MindMapNodePresentation,
	MindMapPresentation,
	MindMapThemeColor,
	MindMapThemeColorTokens,
} from "../presentation/presentation";
import {
	createMindMapTaskCheckmarkPathData,
	MIND_MAP_TASK_CONTROL_SIZE,
	resolveMindMapTaskCheckmarkStrokeWidth,
} from "../presentation/task-control";
import {
	createMindMapAssetExportPrimitives,
	type MindMapAssetExportColors,
} from "../export/presentation-primitives";
import {
	MindMapExportError,
	throwIfMindMapExportAborted,
	type MindMapExportCaptureRequest,
	type MindMapExportEllipsePrimitive,
	type MindMapExportImagePrimitive,
	type MindMapExportPaint,
	type MindMapExportPathPrimitive,
	type MindMapExportPrimitive,
	type MindMapExportRectPrimitive,
	type MindMapExportScene,
	type MindMapExportTextPrimitive,
} from "../export/types";
import { createObMindTranslator, type ObMindLanguage } from "../i18n/i18n";
import type {
	DomSvgMindMapEffectRegistry,
	DomSvgNodeFillEffect,
	DomSvgNodeStrokeEffect,
} from "./dom-svg-effects";
import type { MindMapRenderInput } from "./render-contract";

const EXPORT_WORK_BATCH_SIZE = 48;
const MIND_MAP_NODE_ASSET_SIZE = 16;
const MIND_MAP_NODE_ASSET_GAP = 4;

export type MindMapExportCaptureStage =
	| "preparing"
	| "measuring"
	| "layout"
	| "drawing"
	| "complete";

export interface MindMapExportCaptureProgress {
	readonly stage: MindMapExportCaptureStage;
	readonly completed: number;
	readonly total: number;
}

export type MindMapExportCaptureProgressCallback = (
	progress: MindMapExportCaptureProgress,
) => void;

export interface MindMapExportNodeEntry {
	readonly node: MindMapNode;
	readonly depth: number;
}

export type ExportColorResolver = (color: string) => string;

export interface MindMapExportColorResolverSession {
	readonly resolve: ExportColorResolver;
	dispose(): void;
}

export interface MindMapExportAbortContext {
	readonly controller: AbortController;
	readonly signal: AbortSignal;
	dispose(): void;
}

export interface MindMapExportNodeAssetContext {
	readonly input: MindMapRenderInput;
	readonly colors: MindMapThemeColorTokens;
	readonly branchIndexes: ReadonlyMap<string, number>;
	readonly assetRegistry: MindMapAssetRegistry;
	readonly effects: DomSvgMindMapEffectRegistry;
	readonly resolvedImageDataUrls?: ReadonlyMap<HTMLImageElement, string>;
}

export interface MindMapExportEdgeCaptureAdapters {
	readonly resolveEdgePresentation: (
		edge: LayoutEdge,
		presentation: MindMapPresentation,
		branchIndex: number | undefined,
	) => MindMapEdgePresentation | undefined;
	readonly resolveEdgeColor: (
		edgePresentation: MindMapEdgePresentation | undefined,
		presentation: MindMapPresentation,
		colors: MindMapThemeColorTokens,
	) => MindMapThemeColor;
	readonly createFallbackLayoutPath: (
		from: PositionedNode,
		to: PositionedNode,
		orientation: LayoutOrientation,
		routing: MindMapEdgeRouting,
	) => LayoutPath;
	readonly applyRoutingToEnginePath: (
		path: LayoutPath,
		routing: MindMapEdgeRouting,
	) => LayoutPath;
	readonly resolveMindMapConnectorWidth: (
		presentation: MindMapPresentation,
		edgePresentation: MindMapEdgePresentation | undefined,
	) => number;
	readonly createVariableWidthConnectorOutlinesForLineStyle: (
		path: LayoutPath | readonly HandDrawnPoint[],
		profile: ReturnType<typeof resolveMindMapConnectorStrokeProfile>,
		startWidth: number,
		endWidth: number,
		lineStyle: MindMapLineStyle,
	) => readonly VariableWidthConnectorOutline[];
	readonly sampleLayoutPath: (path: LayoutPath) => readonly HandDrawnPoint[];
	readonly createLayoutPathData: (path: LayoutPath) => string;
	readonly createPolylinePathData: (points: readonly HandDrawnPoint[]) => string;
	readonly calculateTerminalMarkerGeometry: (
		path: LayoutPath,
		size: number,
	) => { readonly center: { readonly x: number; readonly y: number }; readonly radius: number };
	readonly resolveThemeColor: (color: MindMapThemeColor) => string;
}

export interface ExportNodeAppearanceColors {
	readonly fill: MindMapThemeColor;
	readonly stroke: MindMapThemeColor;
	readonly textColor?: MindMapThemeColor;
	readonly branchColor?: MindMapThemeColor;
}

export interface MindMapExportNodeCaptureAdapters {
	readonly resolveNodePresentation: (
		node: MindMapNode,
		depth: number,
		presentation: MindMapPresentation,
		colorScheme: MindMapColorScheme,
		branchIndex: number | undefined,
		resolveColor: MindMapThemeColorResolver,
	) => MindMapNodePresentation;
	readonly resolveNodeAppearanceColors: (
		nodePresentation: MindMapNodePresentation,
		presentation: MindMapPresentation,
		colors: MindMapThemeColorTokens,
		isRoot: boolean,
	) => ExportNodeAppearanceColors;
	readonly createMindMapAssetExportColorsForAppearance: (
		themeColors: MindMapThemeColorTokens,
		appearance: ExportNodeAppearanceColors,
		resolveColor: ExportColorResolver,
	) => MindMapAssetExportColors;
	readonly createClosedPolylinePathData: (
		points: readonly HandDrawnPoint[],
	) => string;
	readonly resolveThemeColor: (color: MindMapThemeColor) => string;
}

interface HtmlElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
}

interface MutableExportTextRun {
	primitive: MindMapExportTextPrimitive;
	endX: number;
	top: number;
	styleSignature: string;
}

interface MindMapExportTextLineFragment {
	readonly text: string;
	readonly rect: DOMRect;
}

export function collectExportNodeEntries(
	root: MindMapNode,
	collapsedNodeIds: ReadonlySet<string>,
): readonly MindMapExportNodeEntry[] {
	const entries: MindMapExportNodeEntry[] = [];
	const pending: MindMapExportNodeEntry[] = [{ node: root, depth: 0 }];
	while (pending.length > 0) {
		const entry = pending.pop();
		if (entry === undefined) {
			continue;
		}
		entries.push(entry);
		if (collapsedNodeIds.has(entry.node.id)) {
			continue;
		}
		for (
			let index = entry.node.children.length - 1;
			index >= 0;
			index -= 1
		) {
			const child = entry.node.children[index];
			if (child !== undefined) {
				pending.push({ node: child, depth: entry.depth + 1 });
			}
		}
	}
	return entries;
}

/**
 * Export deliberately receives an interaction-free view of the current
 * document. The presentation data contracts are immutable; clone their
 * collection boundaries so a later render cannot reuse a mutable Map/array
 * owned by an integration adapter while this capture awaits fonts or layout.
 */
export function createMindMapExportRenderInput(
	input: MindMapRenderInput,
	scope: MindMapExportCaptureRequest["scope"],
): MindMapRenderInput {
	const collapsedNodeIds =
		scope === "full-map"
			? new Set<string>()
			: new Set(input.interaction.collapsedNodeIds);
	return {
		root: input.root,
		sourceRevision: input.sourceRevision,
		language: input.language,
		colorScheme: input.colorScheme,
		presentation: {
			...input.presentation,
			nodes: new Map(input.presentation.nodes),
			edges: new Map(input.presentation.edges),
			decorations: [...input.presentation.decorations],
		},
		interaction: {
			collapsedNodeIds,
			selectedNodeIds: new Set(),
			primarySelectedNodeId: null,
			selectionAnchorNodeId: null,
			focusedNodeId: null,
			hoveredNodeId: null,
			focusRootNodeId: input.interaction.focusRootNodeId,
			visibleDepthLimit: input.interaction.visibleDepthLimit,
			selectedDecorationId: null,
			minimapVisible: false,
			viewport: null,
		},
		topicCommandAvailability: {
			...input.topicCommandAvailability,
		},
	};
}

/**
 * Keep a measurement layer visually isolated from subsequent tab renders.
 * The renderer writes theme/effect variables inline on its container; copying
 * the resolved custom-property values at click time prevents a palette/theme
 * change during an awaited font load from leaking into the export snapshot.
 */
export function copyMindMapExportCssSnapshot(
	source: HTMLElement,
	target: HTMLElement,
): void {
	for (let index = 0; index < source.attributes.length; index += 1) {
		const attribute = source.attributes.item(index);
		if (attribute === null) {
			continue;
		}
		if (attribute.name.startsWith("data-obmind-")) {
			target.setAttribute(attribute.name, attribute.value);
		}
	}
	for (let index = 0; index < source.style.length; index += 1) {
		const property = source.style.item(index);
		if (!property.startsWith("--")) {
			continue;
		}
		setExportCssProperty(
			target,
			property,
			source.style.getPropertyValue(property),
		);
	}

	const ownerWindow = source.ownerDocument.defaultView;
	if (ownerWindow === null) {
		return;
	}
	const computed = ownerWindow.getComputedStyle(source);
	for (let index = 0; index < computed.length; index += 1) {
		const property = computed.item(index);
		if (!property.startsWith("--")) {
			continue;
		}
		const value = computed.getPropertyValue(property).trim();
		if (value.length > 0) {
			setExportCssProperty(target, property, value);
		}
	}
}

export function reportMindMapExportCaptureProgress(
	callback: MindMapExportCaptureProgressCallback | undefined,
	stage: MindMapExportCaptureStage,
	completed: number,
	total: number,
): void {
	if (callback === undefined) {
		return;
	}
	const normalizedTotal = Math.max(0, Math.floor(total));
	const normalizedCompleted = Math.min(
		normalizedTotal,
		Math.max(0, Math.floor(completed)),
	);
	if (!shouldReportMindMapExportProgress(normalizedCompleted, normalizedTotal)) {
		return;
	}
	try {
		callback({
			stage,
			completed: normalizedCompleted,
			total: normalizedTotal,
		});
	} catch {
		// Progress is informational. A frontend repaint failure must not turn a
		// user-authorized, otherwise valid export into an error.
	}
}

export function shouldReportMindMapExportProgress(
	completed: number,
	total: number,
): boolean {
	if (total <= EXPORT_WORK_BATCH_SIZE) {
		return true;
	}
	const interval = Math.max(1, Math.ceil(total / 24));
	return completed === 0 || completed === total || completed % interval === 0;
}

export function shouldYieldMindMapExportWork(
	completed: number,
	total: number,
): boolean {
	return (
		completed > 0 &&
		completed < total &&
		completed % EXPORT_WORK_BATCH_SIZE === 0
	);
}

/**
 * Cache entries never escape directly. Consumers receive a fresh structural
 * copy so an encoder or future UI adapter cannot mutate the renderer's
 * per-tab export snapshot before a second export starts.
 */
export function cloneMindMapExportScene(
	scene: MindMapExportScene,
): MindMapExportScene {
	return {
		...scene,
		bounds: { ...scene.bounds },
		canvasTexture:
			scene.canvasTexture === null ? null : { ...scene.canvasTexture },
		primitives: scene.primitives.map(cloneMindMapExportPrimitive),
		nodeShapes: [...scene.nodeShapes],
	};
}

function cloneMindMapExportPrimitive(
	primitive: MindMapExportPrimitive,
): MindMapExportPrimitive {
	switch (primitive.kind) {
		case "rect":
		case "ellipse":
		case "circle":
			return {
				...primitive,
				fill: cloneMindMapExportPaint(primitive.fill),
			};
		case "path":
			return {
				...primitive,
				fill: cloneMindMapExportPaint(primitive.fill),
				dashArray:
					primitive.dashArray === undefined
						? undefined
						: [...primitive.dashArray],
			};
		case "image":
		case "text":
			return { ...primitive };
	}
}

function cloneMindMapExportPaint(
	paint: MindMapExportPaint,
): MindMapExportPaint {
	switch (paint.kind) {
		case "none":
			return { kind: "none" };
		case "color":
			return { kind: "color", value: paint.value };
		case "hatch":
		case "speckle":
			return { ...paint };
	}
}

export function createMindMapExportAbortContext(
	upstream: AbortSignal | undefined,
): MindMapExportAbortContext {
	const controller = new AbortController();
	const forwardAbort = (): void => {
		controller.abort();
	};
	if (upstream?.aborted === true) {
		forwardAbort();
	} else {
		upstream?.addEventListener("abort", forwardAbort, { once: true });
	}
	return {
		controller,
		signal: controller.signal,
		dispose(): void {
			upstream?.removeEventListener("abort", forwardAbort);
		},
	};
}

export async function waitForMindMapExportFonts(
	ownerDocument: Document,
	signal: AbortSignal | undefined,
	language: ObMindLanguage,
): Promise<void> {
	const ready = ownerDocument.fonts?.ready;
	if (ready === undefined) {
		return;
	}
	await waitForMindMapExportPromise(ready, signal, language);
}

export function waitForMindMapExportPromise<T>(
	promise: PromiseLike<T>,
	signal: AbortSignal | undefined,
	language: ObMindLanguage,
): Promise<T> {
	throwIfMindMapExportAborted(signal);
	return new Promise<T>((resolve, reject) => {
		const cleanup = (): void => {
			signal?.removeEventListener("abort", handleAbort);
		};
		const handleAbort = (): void => {
			cleanup();
			reject(
				new MindMapExportError(
					createObMindTranslator(language).t("renderer.export.cancelled"),
					"aborted",
				),
			);
		};
		void promise.then(
			(value) => {
				cleanup();
				resolve(value);
			},
			(error: unknown) => {
				cleanup();
				reject(
					error instanceof Error
						? error
						: new Error(
								createObMindTranslator(language).t(
									"renderer.export.preparation-failed",
								),
							),
				);
			},
		);
		signal?.addEventListener("abort", handleAbort, { once: true });
		if (signal?.aborted === true) {
			handleAbort();
		}
	});
}

export async function waitForExportLayout(
	ownerDocument: Document,
	signal: AbortSignal | undefined,
	language: ObMindLanguage,
): Promise<void> {
	throwIfMindMapExportAborted(signal);
	const ownerWindow = ownerDocument.defaultView;
	if (ownerWindow === null) {
		return;
	}
	await new Promise<void>((resolve, reject) => {
		let frame = 0;
		const cleanup = (): void => {
			if (frame !== 0) {
				ownerWindow.cancelAnimationFrame(frame);
			}
			signal?.removeEventListener("abort", handleAbort);
		};
		const handleAbort = (): void => {
			cleanup();
			reject(
				new MindMapExportError(
					createObMindTranslator(language).t("renderer.export.cancelled"),
					"aborted",
				),
			);
		};
		frame = ownerWindow.requestAnimationFrame(() => {
			frame = 0;
			cleanup();
			resolve();
		});
		signal?.addEventListener("abort", handleAbort, { once: true });
		if (signal?.aborted === true) {
			handleAbort();
		}
	});
}

export function createExportColorResolver(
	ownerDocument: Document,
	container: HTMLElement,
): MindMapExportColorResolverSession {
	const ownerWindow = ownerDocument.defaultView;
	const probe = (ownerDocument as HtmlElementFactory).createElement("span");
	probe.className = "obmind-export-color-probe";
	container.append(probe);
	const cache = new Map<string, string>();
	return {
		resolve(color: string): string {
			const candidate = color.trim();
			const cached = cache.get(candidate);
			if (cached !== undefined) {
				return cached;
			}
			if (
				candidate.length === 0 ||
				candidate.toLowerCase().includes("url(") ||
				candidate.includes(";") ||
				candidate.includes("{") ||
				candidate.includes("}")
			) {
				cache.set(candidate, "transparent");
				return "transparent";
			}
			setExportCssProperty(probe, "color", null);
			setExportCssProperty(probe, "color", candidate);
			const resolved =
				ownerWindow?.getComputedStyle(probe).color.trim() ?? "";
			const result =
				resolved.length > 0 && !resolved.toLowerCase().includes("url(")
					? resolved
					: "transparent";
			cache.set(candidate, result);
			return result;
		},
		dispose(): void {
			probe.remove();
			cache.clear();
		},
	};
}

export async function appendExportEdgePrimitives(
	primitives: MindMapExportPrimitive[],
	result: LayoutResult,
	input: MindMapRenderInput,
	colors: MindMapThemeColorTokens,
	branchIndexes: ReadonlyMap<string, number>,
	effects: DomSvgMindMapEffectRegistry,
	resolveColor: ExportColorResolver,
	signal: AbortSignal | undefined,
	options: {
		readonly ownerDocument: Document;
		readonly yieldBetweenBatches: boolean;
		readonly onProcessed: () => void;
		readonly adapters: MindMapExportEdgeCaptureAdapters;
	},
): Promise<void> {
	const { adapters } = options;
	const nodesById = new Map(
		result.nodes.map((positioned) => [positioned.node.id, positioned]),
	);
	for (let index = 0; index < result.edges.length; index += 1) {
		throwIfMindMapExportAborted(signal);
		const edge = result.edges[index];
		if (edge === undefined) {
			continue;
		}
		const from = nodesById.get(edge.fromId);
		const to = nodesById.get(edge.toId);
		if (from === undefined || to === undefined) {
			options.onProcessed();
			continue;
		}
		const edgePresentation = adapters.resolveEdgePresentation(
			edge,
			input.presentation,
			branchIndexes.get(edge.toId),
		);
		const routing =
			edgePresentation?.routing ??
			input.presentation.theme.tokens.edge.routing;
		const geometry =
			edge.path === undefined
				? adapters.createFallbackLayoutPath(
						from,
						to,
						input.presentation.layout.orientation,
						routing,
					)
				: input.presentation.layout.engineId ===
							BILATERAL_TREE_LAYOUT_ENGINE_ID &&
					  edge.preservePathGeometry !== true
					? adapters.applyRoutingToEnginePath(edge.path, routing)
					: edge.path;
		const color = resolveColor(
			adapters.resolveThemeColor(
				adapters.resolveEdgeColor(
					edgePresentation,
					input.presentation,
					colors,
				),
			),
		);
		const width = adapters.resolveMindMapConnectorWidth(
			input.presentation,
			edgePresentation,
		);
		const connectorProfile = resolveMindMapConnectorStrokeProfile(
			input.presentation.formatting.connectorProfile,
			input.presentation.theme.tokens.edge.connectorProfile,
		);
		const lineStyle =
			edgePresentation?.lineStyle ??
			input.presentation.theme.tokens.edge.lineStyle;
		const dashArray =
			lineStyle === "dashed"
				? [6, 4]
				: lineStyle === "dotted"
					? [2, 3]
					: undefined;
		const handDrawn = effects.createEdgeStrokes(
			input.presentation.theme.tokens.effects.edgeStroke,
			adapters.sampleLayoutPath(geometry),
			edge.id,
		);
		if (connectorProfile.kind === "taper-to-child") {
			const widths = resolveMindMapConnectorStrokeWidths(
				width,
				connectorProfile,
			);
			const strokes =
				handDrawn ??
				[
					{
						points: geometry,
						opacity: 1,
						widthScale: 1,
					},
				];
			for (let passIndex = 0; passIndex < strokes.length; passIndex += 1) {
				const stroke = strokes[passIndex];
				if (stroke === undefined) {
					continue;
				}
				const outlines =
					adapters.createVariableWidthConnectorOutlinesForLineStyle(
						stroke.points,
						connectorProfile,
						widths.startWidth * stroke.widthScale,
						widths.endWidth * stroke.widthScale,
						lineStyle,
					);
				for (
					let segmentIndex = 0;
					segmentIndex < outlines.length;
					segmentIndex += 1
				) {
					const outline = outlines[segmentIndex];
					if (outline === undefined) {
						continue;
					}
					primitives.push({
						kind: "path",
						id: `${edge.id}:connector:${String(passIndex)}:${String(segmentIndex)}`,
						data: adapters.createLayoutPathData(outline.closedPath),
						fill: { kind: "color", value: color },
						stroke: "transparent",
						strokeWidth: 0,
						opacity: stroke.opacity,
					});
				}
			}
		} else if (handDrawn === null) {
			primitives.push({
				kind: "path",
				id: edge.id,
				data: adapters.createLayoutPathData(geometry),
				fill: { kind: "none" },
				stroke: color,
				strokeWidth: width,
				dashArray,
				lineCap: "round",
				lineJoin: "round",
			});
		} else {
			for (const stroke of handDrawn) {
				primitives.push({
					kind: "path",
					id: edge.id,
					data: adapters.createPolylinePathData(stroke.points),
					fill: { kind: "none" },
					stroke: color,
					strokeWidth: width * stroke.widthScale,
					dashArray,
					lineCap: "round",
					lineJoin: "round",
					opacity: stroke.opacity,
				});
			}
		}

		const markerSpec =
			input.presentation.theme.tokens.effects.terminalMarker;
		const markerEffect = effects.resolveTerminalMarker(
			markerSpec?.effect ?? null,
		);
		const shouldRenderMarker =
			markerSpec !== null &&
			markerEffect !== null &&
			(markerSpec.placement === "all-targets" ||
				to.node.children.length === 0);
		if (shouldRenderMarker) {
			const marker = adapters.calculateTerminalMarkerGeometry(
				geometry,
				markerSpec.size,
			);
			primitives.push({
				kind: "circle",
				id: `${edge.id}:terminal`,
				centerX: marker.center.x,
				centerY: marker.center.y,
				radius: marker.radius,
				fill: { kind: "color", value: color },
				stroke: "transparent",
				strokeWidth: 0,
				opacity: markerEffect.opacity,
			});
		}
		options.onProcessed();
		if (
			options.yieldBetweenBatches &&
			shouldYieldMindMapExportWork(index + 1, result.edges.length)
		) {
			await waitForExportLayout(
				options.ownerDocument,
				signal,
				input.language,
			);
		}
	}
}

export function appendExportNodePrimitives(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	shapes: Set<MindMapExportScene["nodeShapes"][number]>,
	assetContext: MindMapExportNodeAssetContext,
	resolveColor: ExportColorResolver,
	signal: AbortSignal | undefined,
	coordinateScale: number,
	adapters: MindMapExportNodeCaptureAdapters,
): void {
	throwIfMindMapExportAborted(signal);
	const content = element.querySelector<HTMLElement>(".obmind-node-content");
	const ownerWindow = element.ownerDocument.defaultView;
	if (content === null || ownerWindow === null) {
		return;
	}
	const style = ownerWindow.getComputedStyle(content);
	const shape = resolveExportNodeShape(element.dataset.obmindNodeShape);
	shapes.add(shape);
	const width = content.offsetWidth || positioned.width;
	const height = content.offsetHeight || positioned.height;
	const x = positioned.x;
	const y = positioned.y;
	const stroke = resolveColor(
		style.getPropertyValue("--obmind-node-stroke").trim() ||
			style.borderTopColor ||
			style.color,
	);
	const strokeWidth = parseCssPixelValue(style.borderTopWidth, 0);
	const strokeEffect = assetContext.effects.resolveNodeStroke(
		assetContext.input.presentation.theme.tokens.effects.nodeStroke,
		positioned.node.id,
	);
	const effectStroke = resolveExportNodeEffectStroke(
		element,
		stroke,
		strokeEffect,
		ownerWindow,
		resolveColor,
	);
	const fillEffect = assetContext.effects.resolveNodeFill(
		assetContext.input.presentation.theme.tokens.effects.nodeFill,
	);
	const fill = createExportNodeFill(
		fillEffect,
		style,
		effectStroke,
		resolveColor,
	);
	const baseStroke =
		strokeEffect?.exportEffect.baseStroke === "replace"
			? "transparent"
			: stroke;
	const baseStrokeWidth =
		strokeEffect?.exportEffect.baseStroke === "replace" ? 0 : strokeWidth;

	if (shape === "underline") {
		const bottomWidth = parseCssPixelValue(
			style.borderBottomWidth,
			strokeWidth,
		);
		primitives.push({
			kind: "path",
			id: `${positioned.node.id}:shape`,
			data: `M ${String(x)} ${String(y + height)} L ${String(x + width)} ${String(y + height)}`,
			fill: { kind: "none" },
			stroke: resolveColor(style.borderBottomColor || stroke),
			strokeWidth: bottomWidth,
			lineCap: "round",
		});
	} else if (shape !== "none") {
		primitives.push(
			createExportNodeShapePrimitive(
				positioned.node.id,
				shape,
				x,
				y,
				width,
				height,
				fill,
				baseStroke,
				baseStrokeWidth,
				style,
			),
		);
		appendExportNodeStrokeEffect(
			primitives,
			positioned.node.id,
			shape,
			x,
			y,
			width,
			height,
			effectStroke,
			strokeWidth,
			style,
			strokeEffect,
			adapters.createClosedPolylinePathData,
		);
	}

	appendExportTaskPrimitive(
		primitives,
		element,
		positioned,
		content,
		resolveColor,
		coordinateScale,
	);
	appendExportTaskRollupPrimitives(
		primitives,
		element,
		positioned,
		content,
		resolveColor,
		coordinateScale,
	);
	appendExportNodeAssetPrimitives(
		primitives,
		element,
		positioned,
		content,
		assetContext,
		resolveColor,
		coordinateScale,
		signal,
		adapters,
	);
	appendExportNodeMediaPrimitives(
		primitives,
		element,
		positioned,
		content,
		assetContext.resolvedImageDataUrls,
		coordinateScale,
		signal,
	);
	appendExportInlineBackgroundPrimitives(
		primitives,
		element,
		positioned,
		content,
		resolveColor,
		coordinateScale,
		signal,
	);
	appendExportInlineMathSvgPrimitives(
		primitives,
		element,
		positioned,
		content,
		resolveColor,
		coordinateScale,
		signal,
	);
	primitives.push(
		...captureExportTextPrimitives(
			element,
			positioned,
			content,
			resolveColor,
			signal,
			coordinateScale,
		),
	);
}

function resolveExportNodeEffectStroke(
	element: HTMLElement,
	fallbackStroke: string,
	effect: DomSvgNodeStrokeEffect | null,
	ownerWindow: Window,
	resolveColor: ExportColorResolver,
): string {
	if (effect?.contour === null || effect?.contour === undefined) {
		return fallbackStroke;
	}
	const path = element.querySelector<SVGPathElement>(
		".obmind-node-stroke-path",
	);
	if (path === null) {
		return fallbackStroke;
	}
	const resolved = resolveColor(ownerWindow.getComputedStyle(path).stroke);
	return resolved === "transparent" ? fallbackStroke : resolved;
}

export function resolveExportNodeShape(
	value: string | undefined,
): MindMapExportScene["nodeShapes"][number] {
	switch (value) {
		case "rectangle":
		case "pill":
		case "ellipse":
		case "diamond":
		case "underline":
		case "none":
		case "rounded-rectangle":
			return value;
		default:
			return "rounded-rectangle";
	}
}

export function resolveHandDrawnNodeContourShape(
	shape: MindMapNodePresentation["shape"],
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
		case undefined:
			return "rounded-rectangle";
	}
}

function createExportNodeFill(
	effect: DomSvgNodeFillEffect | null,
	style: CSSStyleDeclaration,
	stroke: string,
	resolveColor: ExportColorResolver,
): MindMapExportPaint {
	const background = resolveColor(style.backgroundColor);
	return (
		effect?.createExportPaint({ background, stroke }) ?? {
			kind: "color",
			value: background,
		}
	);
}

function createExportNodeShapePrimitive(
	id: string,
	shape: MindMapExportScene["nodeShapes"][number],
	x: number,
	y: number,
	width: number,
	height: number,
	fill: MindMapExportPaint,
	stroke: string,
	strokeWidth: number,
	style: CSSStyleDeclaration,
):
	| MindMapExportRectPrimitive
	| MindMapExportEllipsePrimitive
	| MindMapExportPathPrimitive {
	if (shape === "ellipse") {
		return {
			kind: "ellipse",
			id: `${id}:shape`,
			centerX: x + width / 2,
			centerY: y + height / 2,
			radiusX: width / 2,
			radiusY: height / 2,
			fill,
			stroke,
			strokeWidth,
		};
	}
	if (shape === "diamond") {
		const centerX = x + width / 2;
		const centerY = y + height / 2;
		return {
			kind: "path",
			id: `${id}:shape`,
			data: `M ${String(centerX)} ${String(y)} L ${String(x + width)} ${String(centerY)} L ${String(centerX)} ${String(y + height)} L ${String(x)} ${String(centerY)} Z`,
			fill,
			stroke,
			strokeWidth,
			lineJoin: "round",
		};
	}
	const radius =
		shape === "rectangle"
			? 0
			: shape === "pill"
				? Math.min(width, height) / 2
				: parseCssPixelValue(style.borderTopLeftRadius, 8);
	return {
		kind: "rect",
		id: `${id}:shape`,
		x,
		y,
		width,
		height,
		radiusX: radius,
		radiusY: radius,
		fill,
		stroke,
		strokeWidth,
	};
}

function appendExportNodeStrokeEffect(
	primitives: MindMapExportPrimitive[],
	id: string,
	shape: MindMapExportScene["nodeShapes"][number],
	x: number,
	y: number,
	width: number,
	height: number,
	stroke: string,
	strokeWidth: number,
	style: CSSStyleDeclaration,
	effect: DomSvgNodeStrokeEffect | null,
	createClosedPolylinePathData: (points: readonly HandDrawnPoint[]) => string,
): void {
	if (effect === null) {
		return;
	}
	const { exportEffect } = effect;
	const effectStrokeWidth = Math.max(
		exportEffect.minimumWidth,
		strokeWidth * exportEffect.widthScale,
	);
	const contourShape = resolveHandDrawnNodeContourShape(shape);
	if (effect.contour !== null && contourShape !== null) {
		const contourInset = Math.max(
			exportEffect.inset,
			effect.contour.roughness + effectStrokeWidth / 2 + 0.25,
		);
		const contour = createHandDrawnNodeContour({
			shape: contourShape,
			width,
			height,
			radius:
				shape === "pill"
					? Math.min(width, height) / 2
					: parseCssPixelValue(style.borderTopLeftRadius, 8),
			inset: contourInset,
			stableKey: id,
			roughness: effect.contour.roughness,
			sampleSpacing: effect.contour.sampleSpacing,
			maximumPointCount: effect.contour.maximumPointCount,
		}).map((point) => ({ x: x + point.x, y: y + point.y }));
		primitives.push({
			kind: "path",
			id: `${id}:contour`,
			data: createClosedPolylinePathData(contour),
			fill: { kind: "none" },
			stroke,
			strokeWidth: effectStrokeWidth,
			dashArray: effect.contour.dashArray ?? undefined,
			lineCap: "round",
			lineJoin: "round",
			opacity: exportEffect.opacity,
		});
		return;
	}
	const inset = exportEffect.inset;
	const offsetX = exportEffect.offsetX;
	const offsetY = exportEffect.offsetY;
	const rotation = exportEffect.rotationDegrees;
	const innerWidth = Math.max(1, width - inset * 2);
	const innerHeight = Math.max(1, height - inset * 2);
	const primitive = createExportNodeShapePrimitive(
		`${id}:double`,
		shape,
		x + inset + offsetX,
		y + inset + offsetY,
		innerWidth,
		innerHeight,
		{ kind: "none" },
		stroke,
		effectStrokeWidth,
		style,
	);
	primitives.push({
		...primitive,
		opacity: exportEffect.opacity,
		transform:
			Math.abs(rotation) > 0.001
				? `rotate(${String(rotation)} ${String(x + width / 2)} ${String(y + height / 2)})`
				: undefined,
	});
}

function appendExportTaskPrimitive(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	resolveColor: ExportColorResolver,
	coordinateScale: number,
): void {
	const task = element.querySelector<HTMLButtonElement>(
		".obmind-node-task-checkbox",
	);
	if (task === null || task.hidden) {
		return;
	}
	const ownerWindow = element.ownerDocument.defaultView;
	if (ownerWindow === null) {
		return;
	}
	const style = ownerWindow.getComputedStyle(task);
	const contentRect = content.getBoundingClientRect();
	const taskRect = task.getBoundingClientRect();
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	const width =
		task.offsetWidth ||
		taskRect.width / scale ||
		MIND_MAP_TASK_CONTROL_SIZE;
	const height =
		task.offsetHeight ||
		taskRect.height / scale ||
		MIND_MAP_TASK_CONTROL_SIZE;
	const x = positioned.x + (taskRect.left - contentRect.left) / scale;
	const y = positioned.y + (taskRect.top - contentRect.top) / scale;
	primitives.push({
		kind: "rect",
		id: `${positioned.node.id}:task`,
		x,
		y,
		width,
		height,
		radiusX: parseCssPixelValue(style.borderTopLeftRadius, 3),
		radiusY: parseCssPixelValue(style.borderTopLeftRadius, 3),
		fill: { kind: "color", value: resolveColor(style.backgroundColor) },
		stroke: resolveColor(style.borderTopColor || style.color),
		strokeWidth: parseCssPixelValue(style.borderTopWidth, 1),
	});
	if (task.getAttribute("aria-checked") === "true") {
		primitives.push({
			kind: "path",
			id: `${positioned.node.id}:task-check`,
			data: createMindMapTaskCheckmarkPathData({
				x,
				y,
				width,
				height,
			}),
			fill: { kind: "none" },
			stroke: resolveColor(style.color),
			strokeWidth: resolveMindMapTaskCheckmarkStrokeWidth(width, height),
			lineCap: "round",
			lineJoin: "round",
		});
	}
}

function appendExportTaskRollupPrimitives(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	resolveColor: ExportColorResolver,
	coordinateScale: number,
): void {
	const chip = element.querySelector<HTMLElement>(".obmind-node-task-rollup");
	if (chip === null || chip.hidden) {
		return;
	}
	const ownerWindow = element.ownerDocument.defaultView;
	if (ownerWindow === null) {
		return;
	}
	const style = ownerWindow.getComputedStyle(chip);
	const contentRect = content.getBoundingClientRect();
	const chipRect = chip.getBoundingClientRect();
	if (chipRect.width <= 0 || chipRect.height <= 0) {
		return;
	}
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	const x = positioned.x + (chipRect.left - contentRect.left) / scale;
	const y = positioned.y + (chipRect.top - contentRect.top) / scale;
	const width = chipRect.width / scale;
	const height = chipRect.height / scale;
	const radius = Math.min(height / 2, parseCssPixelValue(style.borderTopLeftRadius, 999));
	primitives.push({
		kind: "rect",
		id: `${positioned.node.id}:task-rollup`,
		x,
		y,
		width,
		height,
		radiusX: radius,
		radiusY: radius,
		fill: { kind: "color", value: resolveColor(style.backgroundColor) },
		stroke: resolveColor(style.borderTopColor || style.color),
		strokeWidth: Math.max(0.5, parseCssPixelValue(style.borderTopWidth, 1)),
	});
	const countEl = chip.querySelector<HTMLElement>(".obmind-node-task-rollup-count");
	const countText = countEl?.textContent?.trim() ?? "";
	if (countEl !== null && countText.length > 0) {
		const countStyle = ownerWindow.getComputedStyle(countEl);
		const countRect = countEl.getBoundingClientRect();
		const fontSize = parseCssPixelValue(countStyle.fontSize, 11);
		primitives.push({
			kind: "text",
			id: `${positioned.node.id}:task-rollup-text`,
			x:
				countRect.width > 0
					? positioned.x + (countRect.left - contentRect.left) / scale
					: x + 6,
			y:
				countRect.height > 0
					? positioned.y +
						(countRect.top - contentRect.top) / scale +
						countRect.height / scale * 0.78
					: y + height * 0.72,
			text: countText,
			fontFamily: countStyle.fontFamily || "sans-serif",
			fontSize,
			fontWeight: countStyle.fontWeight || "600",
			fontStyle: countStyle.fontStyle === "italic" ? "italic" : "normal",
			fill: resolveColor(countStyle.color),
			textAnchor: "start",
		});
	}
}

function appendExportNodeAssetPrimitives(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	context: MindMapExportNodeAssetContext,
	resolveColor: ExportColorResolver,
	coordinateScale: number,
	signal: AbortSignal | undefined,
	adapters: MindMapExportNodeCaptureAdapters,
): void {
	const container = element.querySelector<HTMLElement>(".obmind-node-assets");
	const ownerWindow = element.ownerDocument.defaultView;
	if (container === null || container.hidden || ownerWindow === null) {
		return;
	}
	const contrastResolver: MindMapThemeColorResolver = (color) =>
		parseMindMapCssColor(resolveColor(adapters.resolveThemeColor(color)));
	const nodePresentation = adapters.resolveNodePresentation(
		positioned.node,
		positioned.depth,
		context.input.presentation,
		context.input.colorScheme,
		context.branchIndexes.get(positioned.node.id),
		contrastResolver,
	);
	const appearance = adapters.resolveNodeAppearanceColors(
		nodePresentation,
		context.input.presentation,
		context.colors,
		positioned.depth === 0,
	);
	const colors = adapters.createMindMapAssetExportColorsForAppearance(
		context.colors,
		appearance,
		resolveColor,
	);
	const contentRect = content.getBoundingClientRect();
	const contentStyle = ownerWindow.getComputedStyle(content);
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	const fallbackX =
		positioned.x + parseCssPixelValue(contentStyle.paddingLeft, 8);
	const fallbackY =
		positioned.y +
		Math.max(0, (positioned.height - MIND_MAP_NODE_ASSET_SIZE) / 2);
	const assetElements = Array.from(
		container.querySelectorAll<SVGSVGElement>(".obmind-node-asset"),
	);
	for (let index = 0; index < assetElements.length; index += 1) {
		throwIfMindMapExportAborted(signal);
		const assetElement = assetElements[index];
		const assetId = assetElement?.dataset.obmindAssetId;
		if (assetElement === undefined || assetId === undefined) {
			continue;
		}
		let asset: MindMapAssetVisualDescriptor;
		try {
			asset = createMindMapAssetVisualDescriptor(
				context.assetRegistry.resolve(assetId),
			);
		} catch {
			continue;
		}
		const rect = assetElement.getBoundingClientRect();
		const width =
			rect.width > 0
				? rect.width / scale
				: MIND_MAP_NODE_ASSET_SIZE;
		const height =
			rect.height > 0
				? rect.height / scale
				: MIND_MAP_NODE_ASSET_SIZE;
		const x =
			rect.width > 0
				? positioned.x + (rect.left - contentRect.left) / scale
				: fallbackX +
					index * (MIND_MAP_NODE_ASSET_SIZE + MIND_MAP_NODE_ASSET_GAP);
		const y =
			rect.height > 0
				? positioned.y + (rect.top - contentRect.top) / scale
				: fallbackY;
		primitives.push(
			...createMindMapAssetExportPrimitives({
				asset,
				bounds: { x, y, width, height },
				colors,
				fit: "contain",
				idPrefix: `${positioned.node.id}:asset:${String(index)}`,
			}),
		);
	}
}

function captureExportTextPrimitives(
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	resolveColor: ExportColorResolver,
	signal: AbortSignal | undefined,
	coordinateScale: number,
): readonly MindMapExportTextPrimitive[] {
	const label = element.querySelector<HTMLElement>(".obmind-node-label");
	const ownerDocument = element.ownerDocument;
	const ownerWindow = ownerDocument.defaultView;
	if (label === null || ownerWindow === null) {
		return [];
	}
	const contentRect = content.getBoundingClientRect();
	const runs: MutableExportTextRun[] = [];
	let hasUsableTextGeometry = false;
	const walker = ownerDocument.createTreeWalker(label, 4);
	let textNode = walker.nextNode();
	while (textNode !== null) {
		throwIfMindMapExportAborted(signal);
		const parent = textNode.parentElement ?? label;
		if (
			parent.closest("mjx-assistive-mml, .obmind-node-text-run-math svg") !==
			null
		) {
			textNode = walker.nextNode();
			continue;
		}
		const style = ownerWindow.getComputedStyle(parent);
		for (const fragment of collectMindMapExportTextLineFragments(
			ownerDocument,
			textNode,
			signal,
		)) {
			if (fragment.rect.width > 0) {
				hasUsableTextGeometry = true;
			}
			if (fragment.rect.width > 0 || fragment.text.trim().length > 0) {
				appendExportTextRun(
					runs,
					fragment.text,
					fragment.rect,
					contentRect,
					positioned,
					style,
					resolveColor,
					coordinateScale,
				);
			}
		}
		textNode = walker.nextNode();
	}

	if (runs.length > 0 && hasUsableTextGeometry) {
		return runs.map(({ primitive }) => primitive);
	}
	const style = ownerWindow.getComputedStyle(label);
	const fontSize = parseCssPixelValue(style.fontSize, 13);
	const lineHeight = parseCssPixelValue(style.lineHeight, fontSize * 1.2);
	return [
		{
			kind: "text",
			id: `${positioned.node.id}:text`,
			x:
				positioned.x +
				parseCssPixelValue(
					ownerWindow.getComputedStyle(content).paddingLeft,
					8,
				),
			y:
				positioned.y +
				parseCssPixelValue(
					ownerWindow.getComputedStyle(content).paddingTop,
					4,
				) +
				(lineHeight - fontSize) / 2 +
				fontSize * 0.8,
			text: extractExportLabelFallbackText(label, positioned.node.text),
			fill: resolveColor(style.color),
			fontFamily: style.fontFamily,
			fontSize,
			fontWeight: style.fontWeight,
			fontStyle: style.fontStyle === "italic" ? "italic" : "normal",
			textDecoration: style.textDecorationLine.includes("line-through")
				? "line-through"
				: undefined,
		},
	];
}

function extractExportLabelFallbackText(
	label: HTMLElement,
	fallback: string,
): string {
	const clone = label.cloneNode(true) as HTMLElement;
	for (const hidden of Array.from(
		clone.querySelectorAll("mjx-assistive-mml, .obmind-node-text-run-math svg"),
	)) {
		hidden.remove();
	}
	return clone.textContent ?? fallback;
}

/**
 * Resolve text one rendered line/run at a time using binary search over code-point
 * boundaries rather than per-character DOM Range allocations.
 */
function collectMindMapExportTextLineFragments(
	ownerDocument: Document,
	textNode: Node,
	signal: AbortSignal | undefined,
): readonly MindMapExportTextLineFragment[] {
	const text = textNode.textContent ?? "";
	const fragments: MindMapExportTextLineFragment[] = [];
	let logicalLineStart = 0;
	for (let offset = 0; offset <= text.length; offset += 1) {
		const isLineEnd =
			offset === text.length ||
			text[offset] === "\n" ||
			text[offset] === "\r";
		if (!isLineEnd) {
			continue;
		}
		if (logicalLineStart < offset) {
			appendMindMapExportVisualLineFragments(
				fragments,
				ownerDocument,
				textNode,
				text,
				logicalLineStart,
				offset,
				signal,
			);
		}
		if (text[offset] === "\r" && text[offset + 1] === "\n") {
			offset += 1;
		}
		logicalLineStart = offset + 1;
	}
	return fragments;
}

function appendMindMapExportVisualLineFragments(
	fragments: MindMapExportTextLineFragment[],
	ownerDocument: Document,
	textNode: Node,
	text: string,
	start: number,
	end: number,
	signal: AbortSignal | undefined,
): void {
	let lineStart = start;
	while (lineStart < end) {
		throwIfMindMapExportAborted(signal);
		const lineEnd = findMindMapExportVisualLineEnd(
			ownerDocument,
			textNode,
			text,
			lineStart,
			end,
		);
		if (lineEnd <= lineStart) {
			break;
		}
		const rect = getMindMapExportTextRangeRect(
			ownerDocument,
			textNode,
			lineStart,
			lineEnd,
		);
		if (rect !== null) {
			fragments.push({
				text: text.slice(lineStart, lineEnd),
				rect,
			});
		}
		lineStart = lineEnd;
	}
}

function findMindMapExportVisualLineEnd(
	ownerDocument: Document,
	textNode: Node,
	text: string,
	start: number,
	end: number,
): number {
	const boundaries = collectMindMapExportTextBoundaries(text, start, end);
	if (boundaries.length <= 1) {
		return end;
	}
	let lower = 1;
	let upper = boundaries.length - 1;
	let best = 1;
	while (lower <= upper) {
		const middle = Math.floor((lower + upper) / 2);
		const boundary = boundaries[middle];
		if (boundary === undefined) {
			break;
		}
		const rectangles = getMindMapExportTextRangeRects(
			ownerDocument,
			textNode,
			start,
			boundary,
		);
		if (rectangles.length <= 1) {
			best = middle;
			lower = middle + 1;
		} else {
			upper = middle - 1;
		}
	}
	return boundaries[best] ?? end;
}

function collectMindMapExportTextBoundaries(
	text: string,
	start: number,
	end: number,
): readonly number[] {
	const boundaries: number[] = [start];
	let offset = start;
	while (offset < end) {
		const codePoint = text.codePointAt(offset);
		offset += codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
		boundaries.push(Math.min(offset, end));
	}
	return boundaries;
}

function getMindMapExportTextRangeRect(
	ownerDocument: Document,
	textNode: Node,
	start: number,
	end: number,
): DOMRect | null {
	return (
		getMindMapExportTextRangeRects(ownerDocument, textNode, start, end)[0] ??
		null
	);
}

function getMindMapExportTextRangeRects(
	ownerDocument: Document,
	textNode: Node,
	start: number,
	end: number,
): readonly DOMRect[] {
	const range = ownerDocument.createRange();
	try {
		range.setStart(textNode, start);
		range.setEnd(textNode, end);
		const rectangles = range.getClientRects();
		const values: DOMRect[] = [];
		for (let index = 0; index < rectangles.length; index += 1) {
			const rectangle = rectangles.item(index);
			if (rectangle !== null) {
				values.push(rectangle);
			}
		}
		return values;
	} finally {
		range.detach();
	}
}

function appendExportTextRun(
	runs: MutableExportTextRun[],
	text: string,
	rect: DOMRect,
	contentRect: DOMRect,
	positioned: PositionedNode,
	style: CSSStyleDeclaration,
	resolveColor: ExportColorResolver,
	coordinateScale: number,
): void {
	const fontSize = parseCssPixelValue(style.fontSize, 13);
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	const x = positioned.x + (rect.left - contentRect.left) / scale;
	const top = positioned.y + (rect.top - contentRect.top) / scale;
	const y = top + Math.max(rect.height / scale, fontSize) * 0.8;
	const styleSignature = [
		style.color,
		style.fontFamily,
		style.fontSize,
		style.fontWeight,
		style.fontStyle,
		style.textDecorationLine,
	].join("|");
	const previous = runs.at(-1);
	if (
		previous !== undefined &&
		previous.styleSignature === styleSignature &&
		Math.abs(previous.top - top) <= 1 &&
		Math.abs(previous.endX - x) <= Math.max(2, fontSize * 0.2)
	) {
		previous.primitive = {
			...previous.primitive,
			text: previous.primitive.text + text,
		};
		previous.endX = x + rect.width / scale;
		return;
	}
	runs.push({
		primitive: {
			kind: "text",
			x,
			y,
			text,
			fill: resolveColor(style.color),
			fontFamily: style.fontFamily,
			fontSize,
			fontWeight: style.fontWeight,
			fontStyle: style.fontStyle === "italic" ? "italic" : "normal",
			textDecoration: style.textDecorationLine.includes("line-through")
				? "line-through"
				: undefined,
		},
		endX: x + rect.width / scale,
		top,
		styleSignature,
	});
}

function normalizeMindMapExportCoordinateScale(value: number): number {
	return Number.isFinite(value) && value > 0 ? value : 1;
}

export function parseCssPixelValue(
	value: string | undefined,
	fallback: number,
): number {
	if (value === undefined) {
		return fallback;
	}
	const parsed = Number.parseFloat(value);
	return Number.isFinite(parsed) ? parsed : fallback;
}

const SAFE_DATA_IMAGE_PREFIX_PATTERN =
	/^data:image\/[a-z0-9.+-]+(?:;[a-z0-9=._+-]+)*,/i;
const MAX_EXPORT_NODE_IMAGE_SIDE_PX = 1_024;

export function collectResolvedExportImageDataUrls(
	elements: Iterable<HTMLElement>,
	ownerDocument: Document,
	signal: AbortSignal | undefined,
): ReadonlyMap<HTMLImageElement, string> {
	const resolved = new Map<HTMLImageElement, string>();
	for (const element of elements) {
		throwIfMindMapExportAborted(signal);
		const images = element.querySelectorAll<HTMLImageElement>(
			".obmind-node-media img.obmind-node-image",
		);
		for (const image of Array.from(images)) {
			throwIfMindMapExportAborted(signal);
			const source = image.getAttribute("src") ?? image.src ?? "";
			if (SAFE_DATA_IMAGE_PREFIX_PATTERN.test(source)) {
				resolved.set(image, source);
				continue;
			}
			if (
				!image.complete ||
				image.naturalWidth <= 0 ||
				image.naturalHeight <= 0
			) {
				continue;
			}
			const longestSide = Math.max(
				image.naturalWidth,
				image.naturalHeight,
			);
			const downscale =
				longestSide > MAX_EXPORT_NODE_IMAGE_SIDE_PX
					? MAX_EXPORT_NODE_IMAGE_SIDE_PX / longestSide
					: 1;
			const targetWidth = Math.max(
				1,
				Math.round(image.naturalWidth * downscale),
			);
			const targetHeight = Math.max(
				1,
				Math.round(image.naturalHeight * downscale),
			);
			const canvas = (ownerDocument as HtmlElementFactory).createElement(
				"canvas",
			);
			canvas.width = targetWidth;
			canvas.height = targetHeight;
			try {
				const context = canvas.getContext("2d");
				if (context === null) {
					continue;
				}
				context.drawImage(image, 0, 0, targetWidth, targetHeight);
				const dataUrl = canvas.toDataURL("image/png");
				if (SAFE_DATA_IMAGE_PREFIX_PATTERN.test(dataUrl)) {
					resolved.set(image, dataUrl);
				}
			} catch {
				// Tainted cross-origin images or non-2d test canvases cannot be serialized.
			} finally {
				canvas.width = 0;
				canvas.height = 0;
			}
		}
	}
	return resolved;
}

function appendExportNodeMediaPrimitives(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	resolvedImageDataUrls: ReadonlyMap<HTMLImageElement, string> | undefined,
	coordinateScale: number,
	signal: AbortSignal | undefined,
): void {
	if (resolvedImageDataUrls === undefined || resolvedImageDataUrls.size === 0) {
		return;
	}
	const ownerWindow = element.ownerDocument.defaultView;
	const media = element.querySelector<HTMLElement>(".obmind-node-media");
	if (media === null || media.hidden || ownerWindow === null) {
		return;
	}
	const contentRect = content.getBoundingClientRect();
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	const images = Array.from(
		media.querySelectorAll<HTMLImageElement>("img.obmind-node-image"),
	);
	for (let index = 0; index < images.length; index += 1) {
		throwIfMindMapExportAborted(signal);
		const img = images[index];
		if (img === undefined) {
			continue;
		}
		const href = resolvedImageDataUrls.get(img);
		if (href === undefined) {
			continue;
		}
		const rect = img.getBoundingClientRect();
		const width =
			rect.width > 0
				? rect.width / scale
				: Math.max(0, img.width / scale);
		const height =
			rect.height > 0
				? rect.height / scale
				: Math.max(0, img.height / scale);
		if (width <= 0 || height <= 0) {
			continue;
		}
		const x =
			rect.width > 0 && contentRect.width > 0
				? positioned.x + (rect.left - contentRect.left) / scale
				: positioned.x + 12;
		const y =
			rect.height > 0 && contentRect.height > 0
				? positioned.y + (rect.top - contentRect.top) / scale
				: positioned.y + 8;
		const style = ownerWindow.getComputedStyle(img);
		const radius = Math.min(
			width / 2,
			height / 2,
			parseCssPixelValue(style.borderTopLeftRadius, 6),
		);
		const opacity = Number.parseFloat(style.opacity);
		const imagePrimitive: MindMapExportImagePrimitive = {
			kind: "image",
			id: `${positioned.node.id}:media:${String(index)}`,
			x,
			y,
			width,
			height,
			href,
			...(radius > 0 ? { radiusX: radius, radiusY: radius } : {}),
			preserveAspectRatio: "xMidYMid slice",
			...(Number.isFinite(opacity) && opacity < 0.999 ? { opacity } : {}),
		};
		primitives.push(imagePrimitive);
	}
}

function appendExportInlineBackgroundPrimitives(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	resolveColor: ExportColorResolver,
	coordinateScale: number,
	signal: AbortSignal | undefined,
): void {
	const label = element.querySelector<HTMLElement>(".obmind-node-label");
	const ownerDocument = element.ownerDocument;
	const ownerWindow = ownerDocument.defaultView;
	if (label === null || ownerWindow === null) {
		return;
	}
	const runs = Array.from(
		label.querySelectorAll<HTMLElement>(
			".obmind-node-text-run-code, .obmind-node-text-run-highlight, .obmind-node-text-run-tag, .obmind-node-math-fallback",
		),
	);
	if (runs.length === 0) {
		return;
	}
	const contentRect = content.getBoundingClientRect();
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	for (let runIndex = 0; runIndex < runs.length; runIndex += 1) {
		throwIfMindMapExportAborted(signal);
		const run = runs[runIndex];
		if (run === undefined) {
			continue;
		}
		const style = ownerWindow.getComputedStyle(run);
		const background = resolveColor(style.backgroundColor);
		const borderWidth = parseCssPixelValue(style.borderTopWidth, 0);
		const borderColor =
			borderWidth > 0 ? resolveColor(style.borderTopColor) : "transparent";
		if (
			(background === "transparent" || background === "none") &&
			(borderWidth <= 0 || borderColor === "transparent")
		) {
			continue;
		}
		const rect = run.getBoundingClientRect();
		const width = rect.width / scale;
		const height = rect.height / scale;
		if (width <= 0 || height <= 0) {
			continue;
		}
		const x = positioned.x + (rect.left - contentRect.left) / scale;
		const y = positioned.y + (rect.top - contentRect.top) / scale;
		const radius = Math.min(
			width / 2,
			height / 2,
			parseCssPixelValue(style.borderTopLeftRadius, 4),
		);
		primitives.push({
			kind: "rect",
			id: `${positioned.node.id}:inline-bg:${String(runIndex)}`,
			x,
			y,
			width,
			height,
			radiusX: radius,
			radiusY: radius,
			fill:
				background === "transparent" || background === "none"
					? { kind: "none" }
					: { kind: "color", value: background },
			stroke: borderColor,
			strokeWidth: borderWidth,
		});
	}
}

function appendExportInlineMathSvgPrimitives(
	primitives: MindMapExportPrimitive[],
	element: HTMLElement,
	positioned: PositionedNode,
	content: HTMLElement,
	resolveColor: ExportColorResolver,
	coordinateScale: number,
	signal: AbortSignal | undefined,
): void {
	const label = element.querySelector<HTMLElement>(".obmind-node-label");
	const ownerWindow = element.ownerDocument.defaultView;
	if (label === null || ownerWindow === null || typeof XMLSerializer === "undefined") {
		return;
	}
	const svgs = Array.from(
		label.querySelectorAll<SVGSVGElement>(".obmind-node-text-run-math svg"),
	);
	if (svgs.length === 0) {
		return;
	}
	const contentRect = content.getBoundingClientRect();
	const scale = normalizeMindMapExportCoordinateScale(coordinateScale);
	const serializer = new XMLSerializer();
	for (let index = 0; index < svgs.length; index += 1) {
		throwIfMindMapExportAborted(signal);
		const svg = svgs[index];
		if (svg === undefined) {
			continue;
		}
		const rect = svg.getBoundingClientRect();
		const width = rect.width / scale;
		const height = rect.height / scale;
		if (width <= 0 || height <= 0) {
			continue;
		}
		const clone = svg.cloneNode(true) as SVGSVGElement;
		clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
		const resolvedColor = resolveColor(
			ownerWindow.getComputedStyle(svg).color,
		);
		if (resolvedColor !== "transparent" && resolvedColor.length > 0) {
			clone.setAttribute("color", resolvedColor);
			clone.style.color = resolvedColor;
		}
		const serialized = serializer.serializeToString(clone);
		const href = encodeUtf8SvgDataUrl(serialized);
		if (href === null) {
			continue;
		}
		primitives.push({
			kind: "image",
			id: `${positioned.node.id}:math:${String(index)}`,
			x: positioned.x + (rect.left - contentRect.left) / scale,
			y: positioned.y + (rect.top - contentRect.top) / scale,
			width,
			height,
			href,
			preserveAspectRatio: "xMidYMid meet",
		});
	}
}

function encodeUtf8SvgDataUrl(svgMarkup: string): string | null {
	try {
		const bytes = new TextEncoder().encode(svgMarkup);
		let binary = "";
		for (let index = 0; index < bytes.length; index += 1) {
			const byte = bytes[index];
			if (byte !== undefined) {
				binary += String.fromCharCode(byte);
			}
		}
		return `data:image/svg+xml;base64,${btoa(binary)}`;
	} catch {
		return null;
	}
}

function setExportCssProperty(
	element: HTMLElement | SVGElement,
	property: string,
	value: string | null,
): void {
	if (value === null) {
		element.style.removeProperty(property);
		return;
	}
	element.style.setProperty(property, value);
}
