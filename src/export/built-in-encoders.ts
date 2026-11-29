import { serializeMindMapToStandaloneHtml } from "./html";
import { serializeMindMapToOpml } from "./opml";
import type { MindMapPdfEncoder } from "./pdf";
import { serializeMindMapToXmindArchive } from "./xmind";
import {
	encodeRasterPagesToPdf,
	type MindMapPdfRasterPage,
} from "./pdf-writer";
import type { MindMapRasterBrowserPort } from "./raster";
import { rasterizeMindMapSvg } from "./raster";
import {
	MindMapExportEncoderRegistry,
	type MindMapExportEncoder,
	type MindMapExportEncodingRequest,
} from "./registry";
import {
	DEFAULT_MIND_MAP_EXPORT_LIMITS,
	DEFAULT_MIND_MAP_EXPORT_PDF_RASTER_DPI,
	MIND_MAP_EXPORT_DPI_PRESETS,
	reportMindMapExportProgress,
	type MindMapExportArtifact,
	type MindMapExportEncoderCapability,
	type MindMapExportLimits,
	MindMapExportError,
	type MindMapExportFormat,
	throwIfMindMapExportAborted,
} from "./types";

const DEFAULT_RASTER_DPI = 150;

export interface BuiltInMindMapExportEncoderDependencies {
	readonly rasterPort: MindMapRasterBrowserPort;
	readonly pdfEncoder: MindMapPdfEncoder;
	readonly limits: MindMapExportLimits;
}

const RASTER_DPI_CAPABILITY = Object.freeze({
	minimum: DEFAULT_MIND_MAP_EXPORT_LIMITS.minimumDpi,
	maximum: DEFAULT_MIND_MAP_EXPORT_LIMITS.maximumDpi,
	presets: MIND_MAP_EXPORT_DPI_PRESETS,
	defaultValue: DEFAULT_RASTER_DPI,
	supportsCustomValue: true,
});

export const BUILT_IN_MIND_MAP_EXPORT_ENCODER_CAPABILITIES = Object.freeze([
	Object.freeze({
		format: "jpeg",
		label: "JPG",
		mimeType: "image/jpeg",
		backgrounds: ["theme"] as const,
		dpi: RASTER_DPI_CAPABILITY,
		jpegQuality: Object.freeze({
			minimum: 0.1,
			maximum: 1,
			step: 0.01,
			defaultValue: 0.92,
		}),
	}),
	Object.freeze({
		format: "png",
		label: "PNG",
		mimeType: "image/png",
		backgrounds: ["theme", "transparent"] as const,
		dpi: RASTER_DPI_CAPABILITY,
		jpegQuality: null,
	}),
	Object.freeze({
		format: "pdf",
		label: "PDF",
		mimeType: "application/pdf",
		backgrounds: ["theme"] as const,
		dpi: null,
		fixedRasterDpi: DEFAULT_MIND_MAP_EXPORT_PDF_RASTER_DPI,
		jpegQuality: null,
		pdfMode: "raster-single-page",
	}),
	Object.freeze({
		format: "svg",
		label: "SVG",
		mimeType: "image/svg+xml",
		backgrounds: ["theme", "transparent"] as const,
		dpi: null,
		jpegQuality: null,
	}),
	Object.freeze({
		format: "html",
		label: "HTML",
		mimeType: "text/html;charset=utf-8",
		backgrounds: ["theme"] as const,
		dpi: null,
		jpegQuality: null,
	}),
	Object.freeze({
		format: "xmind",
		label: "XMind",
		mimeType: "application/vnd.xmind.workbook",
		backgrounds: ["theme"] as const,
		dpi: null,
		jpegQuality: null,
	}),
	Object.freeze({
		format: "opml",
		label: "OPML",
		mimeType: "text/x-opml+xml;charset=utf-8",
		backgrounds: ["theme"] as const,
		dpi: null,
		jpegQuality: null,
	}),
] as const satisfies readonly MindMapExportEncoderCapability[]);

/** Creates the built-in registry with its concrete browser/PDF ports injected. */
export function createBuiltInMindMapExportEncoderRegistry(
	dependencies: BuiltInMindMapExportEncoderDependencies,
): MindMapExportEncoderRegistry {
	return new MindMapExportEncoderRegistry([
		createRasterEncoder("jpeg", dependencies),
		createRasterEncoder("png", dependencies),
		createPdfEncoder(dependencies),
		createSvgEncoder(),
		createHtmlEncoder(),
		createXmindEncoder(),
		createOpmlEncoder(),
	]);
}

function createHtmlEncoder(): MindMapExportEncoder {
	const capability = getBuiltInCapability("html");
	return Object.freeze({
		capability,
		async encode(
			request: MindMapExportEncodingRequest,
		): Promise<MindMapExportArtifact> {
			throwIfMindMapExportAborted(request.context?.signal);
			reportMindMapExportProgress(request.context, "encode", "started");
			const title =
				request.scene.root?.text ??
				deriveTitleFromSourcePath(request.scene.sourcePath);
			const html = serializeMindMapToStandaloneHtml(request.serializedSvg.svg, {
				title,
				backgroundColor: request.scene.backgroundColor,
				colorScheme: request.scene.colorScheme ?? "light",
			});
			const artifact: MindMapExportArtifact = {
				format: "html",
				fileName: request.fileName,
				mimeType: capability.mimeType,
				bytes: new TextEncoder().encode(html),
				width: request.serializedSvg.width,
				height: request.serializedSvg.height,
				dpi: null,
			};
			reportMindMapExportProgress(request.context, "encode", "completed", 1);
			return artifact;
		},
	});
}

function createXmindEncoder(): MindMapExportEncoder {
	const capability = getBuiltInCapability("xmind");
	return Object.freeze({
		capability,
		async encode(
			request: MindMapExportEncodingRequest,
		): Promise<MindMapExportArtifact> {
			throwIfMindMapExportAborted(request.context?.signal);
			reportMindMapExportProgress(request.context, "encode", "started");
			const root = requireExportTreeRoot(request);
			const bytes = serializeMindMapToXmindArchive(root, {
				title: root.text || deriveTitleFromSourcePath(request.scene.sourcePath),
			});
			const artifact: MindMapExportArtifact = {
				format: "xmind",
				fileName: request.fileName,
				mimeType: capability.mimeType,
				bytes,
				width: request.serializedSvg.width,
				height: request.serializedSvg.height,
				dpi: null,
			};
			reportMindMapExportProgress(request.context, "encode", "completed", 1);
			return artifact;
		},
	});
}

function createOpmlEncoder(): MindMapExportEncoder {
	const capability = getBuiltInCapability("opml");
	return Object.freeze({
		capability,
		async encode(
			request: MindMapExportEncodingRequest,
		): Promise<MindMapExportArtifact> {
			throwIfMindMapExportAborted(request.context?.signal);
			reportMindMapExportProgress(request.context, "encode", "started");
			const root = requireExportTreeRoot(request);
			const xml = serializeMindMapToOpml(
				root,
				root.text || deriveTitleFromSourcePath(request.scene.sourcePath),
			);
			const artifact: MindMapExportArtifact = {
				format: "opml",
				fileName: request.fileName,
				mimeType: capability.mimeType,
				bytes: new TextEncoder().encode(xml),
				width: request.serializedSvg.width,
				height: request.serializedSvg.height,
				dpi: null,
			};
			reportMindMapExportProgress(request.context, "encode", "completed", 1);
			return artifact;
		},
	});
}

function requireExportTreeRoot(request: MindMapExportEncodingRequest) {
	if (request.scene.root === undefined) {
		throw new MindMapExportError(
			"This export format requires the parsed mind-map topic tree.",
			"encode-failed",
		);
	}
	return request.scene.root;
}

function deriveTitleFromSourcePath(sourcePath: string): string {
	const base = sourcePath.replace(/^.*[/\\]/, "").replace(/\.md$/i, "").trim();
	return base.length > 0 ? base : "MindBraid";
}

function createSvgEncoder(): MindMapExportEncoder {
	const capability = getBuiltInCapability("svg");
	return Object.freeze({
		capability,
		async encode(
			request: MindMapExportEncodingRequest,
		): Promise<MindMapExportArtifact> {
			throwIfMindMapExportAborted(request.context?.signal);
			reportMindMapExportProgress(request.context, "encode", "started");
			const artifact: MindMapExportArtifact = {
				format: "svg",
				fileName: request.fileName,
				mimeType: capability.mimeType,
				bytes: new TextEncoder().encode(request.serializedSvg.svg),
				width: request.serializedSvg.width,
				height: request.serializedSvg.height,
				dpi: null,
			};
			reportMindMapExportProgress(request.context, "encode", "completed", 1);
			return artifact;
		},
	});
}

function createRasterEncoder(
	format: "png" | "jpeg",
	dependencies: BuiltInMindMapExportEncoderDependencies,
): MindMapExportEncoder {
	const capability = getBuiltInCapability(format);
	return Object.freeze({
		capability,
		async encode(
			request: MindMapExportEncodingRequest,
		): Promise<MindMapExportArtifact> {
			const dpi = request.options.dpi ?? DEFAULT_RASTER_DPI;
			const raster = await rasterizeMindMapSvg(
				{
					svg: request.serializedSvg.svg,
					logicalWidth: request.serializedSvg.width,
					logicalHeight: request.serializedSvg.height,
					format,
					dpi,
					jpegQuality: request.options.jpegQuality,
					jpegBackgroundColor: request.scene.backgroundColor,
					limits: dependencies.limits,
				},
				dependencies.rasterPort,
				request.context,
			);
			return {
				format,
				fileName: request.fileName,
				mimeType: raster.mimeType,
				bytes: raster.bytes,
				width: raster.dimensions.pixelWidth,
				height: raster.dimensions.pixelHeight,
				dpi,
			};
		},
	});
}

function createPdfEncoder(
	dependencies: BuiltInMindMapExportEncoderDependencies,
): MindMapExportEncoder {
	const capability = getBuiltInCapability("pdf");
	return Object.freeze({
		capability,
		async encode(
			request: MindMapExportEncodingRequest,
		): Promise<MindMapExportArtifact> {
			if (request.options.pdfLayout === "tiled-a4") {
				return encodeTiledA4Pdf(request, capability, dependencies);
			}
			const raster = await rasterizeMindMapSvg(
				{
					svg: request.serializedSvg.svg,
					logicalWidth: request.serializedSvg.width,
					logicalHeight: request.serializedSvg.height,
					format: "jpeg",
					dpi: DEFAULT_MIND_MAP_EXPORT_PDF_RASTER_DPI,
					jpegQuality: 0.94,
					jpegBackgroundColor: request.scene.backgroundColor,
					limits: dependencies.limits,
				},
				dependencies.rasterPort,
				request.context,
			);
			throwIfMindMapExportAborted(request.context?.signal);
			reportMindMapExportProgress(request.context, "encode", "started");
			const bytes = await dependencies.pdfEncoder.encode(
				{
					bytes: raster.bytes,
					mimeType: raster.mimeType,
					pixelWidth: raster.dimensions.pixelWidth,
					pixelHeight: raster.dimensions.pixelHeight,
					dpi: raster.dimensions.dpi,
				},
				request.context?.signal,
			);
			reportMindMapExportProgress(request.context, "encode", "completed", 1);
			return {
				format: "pdf",
				fileName: request.fileName,
				mimeType: capability.mimeType,
				bytes,
				width: request.serializedSvg.width,
				height: request.serializedSvg.height,
				dpi: null,
			};
		},
	});
}

const A4_PORTRAIT_PIXELS_150_DPI = { width: 1_240, height: 1_754 } as const;
const A4_LANDSCAPE_PIXELS_150_DPI = { width: 1_754, height: 1_240 } as const;
const MAXIMUM_TILED_PDF_PAGES = 64;

async function encodeTiledA4Pdf(
	request: MindMapExportEncodingRequest,
	capability: MindMapExportEncoderCapability,
	dependencies: BuiltInMindMapExportEncoderDependencies,
): Promise<MindMapExportArtifact> {
	const signal = request.context?.signal;
	throwIfMindMapExportAborted(signal);
	const dpi = DEFAULT_MIND_MAP_EXPORT_PDF_RASTER_DPI;
	const scale = dpi / 96;
	const fullWidth = Math.max(
		1,
		Math.ceil(request.serializedSvg.width * scale),
	);
	const fullHeight = Math.max(
		1,
		Math.ceil(request.serializedSvg.height * scale),
	);
	const portraitCols = Math.max(
		1,
		Math.ceil(fullWidth / A4_PORTRAIT_PIXELS_150_DPI.width),
	);
	const portraitRows = Math.max(
		1,
		Math.ceil(fullHeight / A4_PORTRAIT_PIXELS_150_DPI.height),
	);
	const landscapeCols = Math.max(
		1,
		Math.ceil(fullWidth / A4_LANDSCAPE_PIXELS_150_DPI.width),
	);
	const landscapeRows = Math.max(
		1,
		Math.ceil(fullHeight / A4_LANDSCAPE_PIXELS_150_DPI.height),
	);
	const useLandscape =
		landscapeCols * landscapeRows <= portraitCols * portraitRows;
	const pageSize = useLandscape
		? A4_LANDSCAPE_PIXELS_150_DPI
		: A4_PORTRAIT_PIXELS_150_DPI;
	const cols = useLandscape ? landscapeCols : portraitCols;
	const rows = useLandscape ? landscapeRows : portraitRows;
	const totalPages = cols * rows;
	if (totalPages > MAXIMUM_TILED_PDF_PAGES) {
		throw new MindMapExportError(
			`Tiled A4 PDF export requires ${String(totalPages)} pages, which exceeds the safe page limit of ${String(MAXIMUM_TILED_PDF_PAGES)}.`,
			"too-large",
		);
	}

	reportMindMapExportProgress(request.context, "rasterize", "started", 0);
	const image = await dependencies.rasterPort.loadSvg(
		request.serializedSvg.svg,
		signal,
	);
	const pages: MindMapPdfRasterPage[] = [];
	try {
		for (let row = 0; row < rows; row += 1) {
			for (let col = 0; col < cols; col += 1) {
				throwIfMindMapExportAborted(signal);
				const originX = col * pageSize.width;
				const originY = row * pageSize.height;
				const canvas = dependencies.rasterPort.createCanvas(
					pageSize.width,
					pageSize.height,
				);
				try {
					canvas.context.fillStyle = request.scene.backgroundColor;
					canvas.context.fillRect(0, 0, pageSize.width, pageSize.height);
					canvas.context.drawImage(
						image,
						-originX,
						-originY,
						fullWidth,
						fullHeight,
					);
					const bytes = await dependencies.rasterPort.encodeCanvas(
						canvas.element,
						"image/jpeg",
						0.94,
						signal,
					);
					pages.push({
						bytes,
						mimeType: "image/jpeg",
						pixelWidth: pageSize.width,
						pixelHeight: pageSize.height,
						dpi,
					});
				} finally {
					canvas.element.width = 0;
					canvas.element.height = 0;
				}
				reportMindMapExportProgress(
					request.context,
					"rasterize",
					"started",
					pages.length / totalPages,
				);
			}
		}
	} finally {
		dependencies.rasterPort.releaseImage?.(image);
	}
	reportMindMapExportProgress(request.context, "rasterize", "completed", 1);

	throwIfMindMapExportAborted(signal);
	reportMindMapExportProgress(request.context, "encode", "started");
	const bytes = await (dependencies.pdfEncoder.encodePages !== undefined
		? dependencies.pdfEncoder.encodePages(pages, signal)
		: Promise.resolve(encodeRasterPagesToPdf(pages, signal)));
	reportMindMapExportProgress(request.context, "encode", "completed", 1);
	return {
		format: "pdf",
		fileName: request.fileName,
		mimeType: capability.mimeType,
		bytes,
		width: request.serializedSvg.width,
		height: request.serializedSvg.height,
		dpi: null,
	};
}

function getBuiltInCapability(
	format: MindMapExportFormat,
): MindMapExportEncoderCapability {
	const capability = BUILT_IN_MIND_MAP_EXPORT_ENCODER_CAPABILITIES.find(
		(candidate) => candidate.format === format,
	);
	if (capability === undefined) {
		throw new MindMapExportError(
			`No built-in export capability exists for ${format}.`,
			"invalid-options",
		);
	}
	return capability;
}
