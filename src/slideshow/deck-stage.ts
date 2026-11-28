import type { MindMapColorScheme } from "../presentation/presentation";
import type { MindMapExportScene } from "../export/types";
import type {
	MindMapDeckAspectRatio,
	MindMapDeckCameraAlignment,
	MindMapDeckChromeTheme,
} from "./deck";

export interface MindMapDeckStageOptions {
	readonly aspectRatio: MindMapDeckAspectRatio;
	readonly chromeTheme: MindMapDeckChromeTheme;
	readonly hostColorScheme: MindMapColorScheme;
	readonly padding: number;
	readonly alignment?: MindMapDeckCameraAlignment;
}

/**
 * Places one immutable map scene on a presentation stage without moving any
 * primitive. Expanding the scene bounds is enough for existing SVG/raster/PDF
 * encoders to preserve a consistent deck ratio.
 */
export function createMindMapDeckStageScene(
	scene: MindMapExportScene,
	options: MindMapDeckStageOptions,
): MindMapExportScene {
	assertStageOptions(options);
	const contentWidth = Math.max(1, scene.bounds.width + options.padding * 2);
	const contentHeight = Math.max(1, scene.bounds.height + options.padding * 2);
	const ratio = resolveMindMapDeckAspectRatio(options.aspectRatio);
	const stageWidth =
		ratio === null ? contentWidth : Math.max(contentWidth, contentHeight * ratio);
	const stageHeight =
		ratio === null ? contentHeight : Math.max(contentHeight, contentWidth / ratio);
	const alignment = options.alignment ?? "center";
	return {
		...scene,
		bounds: {
			x: resolveStageAxisStart(
				scene.bounds.x,
				scene.bounds.width,
				stageWidth,
				options.padding,
				alignment.includes("left")
					? "start"
					: alignment.includes("right")
						? "end"
						: "center",
			),
			y: resolveStageAxisStart(
				scene.bounds.y,
				scene.bounds.height,
				stageHeight,
				options.padding,
				alignment.startsWith("top")
					? "start"
					: alignment.startsWith("bottom")
						? "end"
						: "center",
			),
			width: stageWidth,
			height: stageHeight,
		},
		backgroundColor: resolveMindMapDeckStageBackground(options),
		primitives: scene.primitives.map((primitive) => ({ ...primitive })),
		nodeShapes: [...scene.nodeShapes],
	};
}

function resolveStageAxisStart(
	contentStart: number,
	contentSize: number,
	stageSize: number,
	padding: number,
	alignment: "start" | "center" | "end",
): number {
	if (alignment === "start") {
		return contentStart - padding;
	}
	if (alignment === "end") {
		return contentStart + contentSize + padding - stageSize;
	}
	return contentStart + contentSize / 2 - stageSize / 2;
}

export function resolveMindMapDeckAspectRatio(
	aspectRatio: MindMapDeckAspectRatio,
): number | null {
	switch (aspectRatio) {
		case "auto":
			return null;
		case "16:9":
			return 16 / 9;
		case "16:10":
			return 16 / 10;
		case "4:3":
			return 4 / 3;
		case "1:1":
			return 1;
	}
}

export function resolveMindMapDeckStageBackground(
	options: Pick<
		MindMapDeckStageOptions,
		"chromeTheme" | "hostColorScheme"
	>,
): string {
	const scheme =
		options.chromeTheme === "light"
			? "light"
			: options.chromeTheme === "dark"
				? "dark"
				: options.hostColorScheme;
	if (options.chromeTheme === "minimal") {
		return scheme === "light" ? "#ffffff" : "#111111";
	}
	return scheme === "light" ? "#f7f7f5" : "#171717";
}

function assertStageOptions(options: MindMapDeckStageOptions): void {
	if (!Number.isFinite(options.padding) || options.padding < 0 || options.padding > 4_096) {
		throw new RangeError("Deck stage padding must be between 0 and 4096.");
	}
	resolveMindMapDeckAspectRatio(options.aspectRatio);
	resolveMindMapDeckStageBackground(options);
}
