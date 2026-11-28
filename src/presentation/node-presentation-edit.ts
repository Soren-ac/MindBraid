import type {
	MindMapNodePresentation,
	MindMapNodeShape,
	MindMapThemeColor,
} from "./presentation";
import { isSafeMindMapThemeColor } from "./presentation-patch";

export type MindMapNodeFormattingCommand =
	| {
			readonly type: "shape";
			readonly value: MindMapNodeShape | undefined;
	  }
	| {
			readonly type: "color";
			readonly field: "fill" | "stroke" | "textColor";
			readonly value: MindMapThemeColor | undefined;
	  }
	| {
			readonly type: "metric";
			readonly field: "borderWidth" | "radius";
			readonly value: number | undefined;
	  }
	| {
			readonly type: "typography";
			readonly field: "fontSize" | "fontWeight";
			readonly value: number | undefined;
	  }
	| {
			readonly type: "apply-style";
			readonly style: MindMapNodePresentation;
	  }
	| { readonly type: "reset" };

/**
 * Extracts only the reusable sparse formatting fields (shape, colors, metrics,
 * and typography) from a topic's override so format-painter copy/paste never
 * leaks topic-specific icons, markers, or rich text content.
 */
export function extractMindMapNodeStyleClipboard(
	presentation: MindMapNodePresentation | undefined,
): MindMapNodePresentation | null {
	if (presentation === undefined) {
		return null;
	}
	const copied: {
		-readonly [K in keyof MindMapNodePresentation]: MindMapNodePresentation[K];
	} = {};
	if (presentation.shape !== undefined) {
		copied.shape = presentation.shape;
	}
	if (presentation.fill !== undefined) {
		copied.fill = { ...presentation.fill };
	}
	if (presentation.stroke !== undefined) {
		copied.stroke = { ...presentation.stroke };
	}
	if (presentation.textColor !== undefined) {
		copied.textColor = { ...presentation.textColor };
	}
	if (presentation.borderWidth !== undefined) {
		copied.borderWidth = presentation.borderWidth;
	}
	if (presentation.radius !== undefined) {
		copied.radius = presentation.radius;
	}
	if (presentation.typography !== undefined) {
		const typography: {
			fontFamilyToken?: string;
			fontSize?: number;
			fontWeight?: number;
			lineHeight?: number;
			italic?: boolean;
		} = {};
		if (presentation.typography.fontSize !== undefined) {
			typography.fontSize = presentation.typography.fontSize;
		}
		if (presentation.typography.fontWeight !== undefined) {
			typography.fontWeight = presentation.typography.fontWeight;
		}
		if (presentation.typography.italic !== undefined) {
			typography.italic = presentation.typography.italic;
		}
		if (Object.keys(typography).length > 0) {
			copied.typography = typography;
		}
	}
	return Object.keys(copied).length === 0 ? null : copied;
}

/**
 * Builds one sparse, immutable patch for every selected topic. It never reads
 * Markdown and never writes visual values onto source-derived nodes.
 */
export function createMindMapNodeFormattingPatch(
	current: ReadonlyMap<string, MindMapNodePresentation>,
	nodeIds: readonly string[],
	command: MindMapNodeFormattingCommand,
): ReadonlyMap<string, MindMapNodePresentation | null> {
	const uniqueIds = [...new Set(nodeIds)];
	if (uniqueIds.length === 0 || uniqueIds.some((id) => id.length === 0)) {
		throw new TypeError("Node formatting requires selected node IDs.");
	}
	validateCommand(command);
	const patch = new Map<string, MindMapNodePresentation | null>();
	for (const nodeId of uniqueIds) {
		if (command.type === "reset") {
			const currentPresentation = cloneNodePresentation(
				current.get(nodeId) ?? {},
			);
			clearFormattingFields(currentPresentation);
			patch.set(
				nodeId,
				Object.keys(currentPresentation).length === 0
					? null
					: currentPresentation,
			);
			continue;
		}
		if (command.type === "apply-style") {
			const currentPresentation = cloneNodePresentation(
				current.get(nodeId) ?? {},
			);
			clearFormattingFields(currentPresentation);
			const next = mergeCopiedStyleFields(
				currentPresentation,
				command.style,
			);
			patch.set(nodeId, Object.keys(next).length === 0 ? null : next);
			continue;
		}
		const next = applyCommand(current.get(nodeId) ?? {}, command);
		patch.set(nodeId, Object.keys(next).length === 0 ? null : next);
	}
	return patch;
}

/**
 * Reset only the sparse formatting fields owned by this editor. Node assets
 * and any future presentation fields remain intact for their own controls.
 */
function clearFormattingFields(
	presentation: { -readonly [K in keyof MindMapNodePresentation]: MindMapNodePresentation[K] },
): void {
	delete presentation.shape;
	delete presentation.fill;
	delete presentation.stroke;
	delete presentation.textColor;
	delete presentation.borderWidth;
	delete presentation.radius;
	delete presentation.typography;
}

function cloneNodePresentation(
	presentation: MindMapNodePresentation,
): { -readonly [K in keyof MindMapNodePresentation]: MindMapNodePresentation[K] } {
	const result = { ...presentation } as {
		-readonly [K in keyof MindMapNodePresentation]: MindMapNodePresentation[K];
	};
	if (presentation.typography !== undefined) {
		result.typography = { ...presentation.typography };
	}
	if (presentation.markerIds !== undefined) {
		result.markerIds = [...presentation.markerIds];
	}
	return result;
}

function applyCommand(
	current: MindMapNodePresentation,
	command: Exclude<
		MindMapNodeFormattingCommand,
		{ readonly type: "reset" } | { readonly type: "apply-style" }
	>,
): MindMapNodePresentation {
	if (command.type === "shape") {
		return replaceOptionalField(current, "shape", command.value);
	}
	if (command.type === "color") {
		return replaceOptionalField(current, command.field, command.value);
	}
	if (command.type === "metric") {
		return replaceOptionalField(current, command.field, command.value);
	}

	const typography = { ...current.typography };
	if (command.value === undefined) {
		delete typography[command.field];
	} else {
		typography[command.field] = command.value;
	}
	const next = { ...current };
	if (Object.keys(typography).length === 0) {
		delete next.typography;
	} else {
		next.typography = typography;
	}
	return next;
}

function replaceOptionalField<
	TKey extends "shape" | "fill" | "stroke" | "textColor" | "borderWidth" | "radius",
>(
	current: MindMapNodePresentation,
	key: TKey,
	value: MindMapNodePresentation[TKey],
): MindMapNodePresentation {
	const next = { ...current };
	if (value === undefined) {
		delete next[key];
	} else {
		next[key] = value;
	}
	return next;
}

function mergeCopiedStyleFields(
	target: {
		-readonly [K in keyof MindMapNodePresentation]: MindMapNodePresentation[K];
	},
	style: MindMapNodePresentation,
): MindMapNodePresentation {
	const extracted = extractMindMapNodeStyleClipboard(style);
	if (extracted === null) {
		return target;
	}
	return {
		...target,
		...extracted,
	};
}

function validateCommand(command: MindMapNodeFormattingCommand): void {
	if (command.type === "apply-style") {
		const style = command.style;
		for (const color of [style.fill, style.stroke, style.textColor]) {
			if (color !== undefined && !isSafeMindMapThemeColor(color)) {
				throw new TypeError("Node formatting contains an unsafe color.");
			}
		}
		if (style.borderWidth !== undefined) {
			assertMetricInRange("borderWidth", style.borderWidth);
		}
		if (style.radius !== undefined) {
			assertMetricInRange("radius", style.radius);
		}
		if (style.typography?.fontSize !== undefined) {
			assertMetricInRange("fontSize", style.typography.fontSize);
		}
		if (style.typography?.fontWeight !== undefined) {
			assertMetricInRange("fontWeight", style.typography.fontWeight);
		}
		return;
	}
	if (
		command.type === "color" &&
		command.value !== undefined &&
		!isSafeMindMapThemeColor(command.value)
	) {
		throw new TypeError("Node formatting contains an unsafe color.");
	}
	if (
		(command.type === "metric" || command.type === "typography") &&
		command.value !== undefined
	) {
		assertMetricInRange(command.field, command.value);
	}
}

function assertMetricInRange(
	field: "borderWidth" | "radius" | "fontSize" | "fontWeight",
	value: number,
): void {
	if (!Number.isFinite(value)) {
		throw new TypeError("Node formatting metrics must be finite.");
	}
	const [minimum, maximum] = metricRange(field);
	if (value < minimum || value > maximum) {
		throw new RangeError(
			`${field} must be between ${String(minimum)} and ${String(maximum)}.`,
		);
	}
}

function metricRange(
	field: "borderWidth" | "radius" | "fontSize" | "fontWeight",
): readonly [number, number] {
	switch (field) {
		case "borderWidth":
			return [0, 32];
		case "radius":
			return [0, 240];
		case "fontSize":
			return [6, 160];
		case "fontWeight":
			return [100, 1000];
	}
}
