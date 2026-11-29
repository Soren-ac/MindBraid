import {
	encodeRasterPagesToPdf,
	type MindMapPdfRasterPage,
} from "./pdf-writer";
import { throwIfMindMapExportAborted } from "./types";

export interface MindMapPdfImage {
	readonly bytes: Uint8Array;
	readonly mimeType: "image/png" | "image/jpeg";
	readonly pixelWidth: number;
	readonly pixelHeight: number;
	readonly dpi: number;
}

export interface MindMapPdfEncoder {
	encode(
		image: MindMapPdfImage,
		signal?: AbortSignal,
	): Promise<Uint8Array>;
	encodePages?(
		pages: readonly MindMapPdfRasterPage[],
		signal?: AbortSignal,
	): Promise<Uint8Array>;
}

export const PDF_LIB_MIND_MAP_ENCODER: MindMapPdfEncoder = Object.freeze({
	async encode(
		image: MindMapPdfImage,
		signal?: AbortSignal,
	): Promise<Uint8Array> {
		throwIfMindMapExportAborted(signal);
		return encodeRasterPagesToPdf([image], signal);
	},
	async encodePages(
		pages: readonly MindMapPdfRasterPage[],
		signal?: AbortSignal,
	): Promise<Uint8Array> {
		throwIfMindMapExportAborted(signal);
		return encodeRasterPagesToPdf(pages, signal);
	},
});
