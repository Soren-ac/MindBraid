import { zip } from "fflate";

import { encodeRasterPagesToPdf } from "../export/pdf-writer";
import {
	MindMapExportError,
	throwIfMindMapExportAborted,
} from "../export/types";

/** Hard encoder boundary; the host advertises a lower interactive limit. */
const MAXIMUM_DECK_EXPORT_SLIDES = 1_024;

export type MindMapDeckExportFormat =
	| "pdf"
	| "png-sequence"
	| "jpeg-sequence"
	| "webm";

export interface MindMapDeckExportFrame {
	readonly slideId: string;
	readonly title: string;
	readonly bytes: Uint8Array;
	readonly mimeType: "image/png" | "image/jpeg";
	readonly pixelWidth: number;
	readonly pixelHeight: number;
	readonly dpi: number;
	readonly durationMs: number;
}

export interface MindMapDeckVideoEncodingRequest {
	readonly frames: readonly MindMapDeckExportFrame[];
	readonly width: number;
	readonly height: number;
	readonly framesPerSecond: number;
	readonly signal?: AbortSignal;
	readonly onProgress?: (completed: number, total: number) => void;
}

/** Browser adapter port. The framework-free export planner never touches DOM APIs. */
export interface MindMapDeckVideoEncoder {
	readonly supported: boolean;
	encode(request: MindMapDeckVideoEncodingRequest): Promise<Uint8Array>;
}

export interface MindMapDeckExportOptions {
	readonly format: MindMapDeckExportFormat;
	readonly fileName: string;
	readonly framesPerSecond?: number;
}

export interface MindMapDeckExportArtifact {
	readonly format: MindMapDeckExportFormat;
	readonly fileName: string;
	readonly mimeType: string;
	readonly bytes: Uint8Array;
	readonly width: number;
	readonly height: number;
}

export interface MindMapDeckExportDependencies {
	readonly videoEncoder?: MindMapDeckVideoEncoder;
}

/**
 * Encodes already captured immutable slide frames. Capturing remains owned by
 * the renderer adapter, so this operation cannot disturb the live viewport.
 */
export async function createMindMapDeckExportArtifact(
	frames: readonly MindMapDeckExportFrame[],
	options: MindMapDeckExportOptions,
	dependencies: MindMapDeckExportDependencies = {},
	signal?: AbortSignal,
	onProgress?: (completed: number, total: number) => void,
): Promise<MindMapDeckExportArtifact> {
	const validatedFrames = validateMindMapDeckExportFrames(frames);
	throwIfMindMapExportAborted(signal);
	const baseName = normalizeDeckExportBaseName(options.fileName);
	switch (options.format) {
		case "pdf": {
			const bytes = await encodeMindMapDeckPdf(
				validatedFrames,
				signal,
				onProgress,
			);
			return createDeckArtifact(
				"pdf",
				`${baseName}.pdf`,
				"application/pdf",
				bytes,
				validatedFrames,
			);
		}
		case "png-sequence":
		case "jpeg-sequence": {
			const requiredMimeType =
				options.format === "png-sequence" ? "image/png" : "image/jpeg";
			if (validatedFrames.some((frame) => frame.mimeType !== requiredMimeType)) {
				throw new MindMapExportError(
					`The ${options.format} export requires matching captured frames.`,
					"invalid-options",
				);
			}
			const bytes = await encodeMindMapDeckImageSequence(
				validatedFrames,
				requiredMimeType,
				signal,
				onProgress,
			);
			throwIfMindMapExportAborted(signal);
			return createDeckArtifact(
				options.format,
				`${baseName}-${options.format}.zip`,
				"application/zip",
				bytes,
				validatedFrames,
			);
		}
		case "webm": {
			const encoder = dependencies.videoEncoder;
			if (encoder === undefined || !encoder.supported) {
				throw new MindMapExportError(
					"Local WebM export is not supported by this browser.",
					"invalid-options",
				);
			}
			const width = Math.max(
				1,
				...validatedFrames.map((frame) => frame.pixelWidth),
			);
			const height = Math.max(
				1,
				...validatedFrames.map((frame) => frame.pixelHeight),
			);
			const bytes = await encoder.encode({
				frames: validatedFrames,
				width,
				height,
				framesPerSecond: normalizeFramesPerSecond(
					options.framesPerSecond ?? 30,
				),
				signal,
				onProgress,
			});
			throwIfMindMapExportAborted(signal);
			return createDeckArtifact(
				"webm",
				`${baseName}.webm`,
				"video/webm",
				bytes,
				validatedFrames,
			);
		}
	}
}

export function validateMindMapDeckExportFrames(
	frames: readonly MindMapDeckExportFrame[],
): readonly MindMapDeckExportFrame[] {
	if (frames.length === 0 || frames.length > MAXIMUM_DECK_EXPORT_SLIDES) {
		throw new MindMapExportError(
			"A deck export requires a bounded, non-empty slide list.",
			"invalid-options",
		);
	}
	const slideIds = new Set<string>();
	return frames.map((frame, index) => {
		if (
			frame.slideId.length === 0 ||
			slideIds.has(frame.slideId) ||
			frame.bytes.length === 0 ||
			(frame.mimeType !== "image/png" && frame.mimeType !== "image/jpeg") ||
			!Number.isSafeInteger(frame.pixelWidth) ||
			!Number.isSafeInteger(frame.pixelHeight) ||
			frame.pixelWidth <= 0 ||
			frame.pixelHeight <= 0 ||
			!Number.isFinite(frame.dpi) ||
			frame.dpi <= 0 ||
			!Number.isFinite(frame.durationMs) ||
			frame.durationMs <= 0
		) {
			throw new MindMapExportError(
				`Deck export frame ${String(index + 1)} is invalid.`,
				"invalid-options",
			);
		}
		slideIds.add(frame.slideId);
		return {
			...frame,
			bytes: new Uint8Array(frame.bytes),
		};
	});
}

async function encodeMindMapDeckPdf(
	frames: readonly MindMapDeckExportFrame[],
	signal?: AbortSignal,
	onProgress?: (completed: number, total: number) => void,
): Promise<Uint8Array> {
	return Promise.resolve(
		encodeRasterPagesToPdf(
			frames,
			signal,
			(completed, total) => reportDeckExportProgress(onProgress, completed, total),
		),
	);
}

async function encodeMindMapDeckImageSequence(
	frames: readonly MindMapDeckExportFrame[],
	mimeType: "image/png" | "image/jpeg",
	signal?: AbortSignal,
	onProgress?: (completed: number, total: number) => void,
): Promise<Uint8Array> {
	const extension = mimeType === "image/png" ? "png" : "jpg";
	const width = String(frames.length).length;
	const entries: Record<string, Uint8Array> = {};
	for (const [index, frame] of frames.entries()) {
		throwIfMindMapExportAborted(signal);
		const ordinal = String(index + 1).padStart(width, "0");
		const title = normalizeArchiveSegment(frame.title || frame.slideId);
		entries[`${ordinal}-${title}.${extension}`] = new Uint8Array(frame.bytes);
		reportDeckExportProgress(onProgress, index + 1, frames.length);
	}
	throwIfMindMapExportAborted(signal);
	return encodeMindMapDeckZip(entries, signal);
}

/**
 * `fflate.zip` keeps compression out of the UI event turn and exposes a
 * terminator.  That lets an explicit cancel immediately release the worker
 * instead of waiting for a large image sequence to finish compressing.
 */
function encodeMindMapDeckZip(
	entries: Readonly<Record<string, Uint8Array>>,
	signal?: AbortSignal,
): Promise<Uint8Array> {
	return new Promise<Uint8Array>((resolve, reject) => {
		let settled = false;
		let terminate: (() => void) | null = null;
		const settle = (callback: () => void): void => {
			if (settled) {
				return;
			}
			settled = true;
			signal?.removeEventListener("abort", abort);
			callback();
		};
		const abort = (): void => {
			terminate?.();
			settle(() => reject(createAbortedDeckExportError()));
		};

		if (signal?.aborted) {
			abort();
			return;
		}
		signal?.addEventListener("abort", abort, { once: true });
		try {
			terminate = zip(entries, { level: 6 }, (error, bytes) => {
				if (error !== null) {
					settle(() =>
						reject(
							new MindMapExportError(
								"The presentation image archive could not be encoded.",
								"encode-failed",
							),
						),
					);
					return;
				}
				if (signal?.aborted) {
					abort();
					return;
				}
				settle(() => resolve(new Uint8Array(bytes)));
			});
		} catch (error: unknown) {
			settle(() =>
				reject(
					error instanceof MindMapExportError
						? error
						: new MindMapExportError(
							"The presentation image archive could not be encoded.",
							"encode-failed",
						),
				),
			);
		}
	});
}

function createAbortedDeckExportError(): MindMapExportError {
	return new MindMapExportError("The presentation export was cancelled.", "aborted");
}

function createDeckArtifact(
	format: MindMapDeckExportFormat,
	fileName: string,
	mimeType: string,
	bytes: Uint8Array,
	frames: readonly MindMapDeckExportFrame[],
): MindMapDeckExportArtifact {
	return {
		format,
		fileName,
		mimeType,
		bytes,
		width: Math.max(...frames.map((frame) => frame.pixelWidth)),
		height: Math.max(...frames.map((frame) => frame.pixelHeight)),
	};
}

function normalizeDeckExportBaseName(value: string): string {
	const normalized = replaceUnsafeDeckFileNameCharacters(value.trim())
		.replace(/\s+/g, " ")
		.slice(0, 180);
	return normalized.length === 0 ? "MindBraid-presentation" : normalized;
}

function normalizeArchiveSegment(value: string): string {
	const normalized = replaceUnsafeDeckFileNameCharacters(value.trim())
		.replace(/\s+/g, "-")
		.slice(0, 96);
	return normalized.length === 0 ? "slide" : normalized;
}

function replaceUnsafeDeckFileNameCharacters(value: string): string {
	const forbidden = new Set(["\\", "/", ":", "*", "?", '"', "<", ">", "|"]);
	return Array.from(value, (character) =>
		character.codePointAt(0)! < 32 || forbidden.has(character) ? "-" : character,
	).join("");
}

function normalizeFramesPerSecond(value: number): number {
	if (!Number.isFinite(value) || value < 1 || value > 60) {
		throw new MindMapExportError(
			"Video frame rate must be between 1 and 60.",
			"invalid-options",
		);
	}
	return Math.round(value);
}

function reportDeckExportProgress(
	listener: ((completed: number, total: number) => void) | undefined,
	completed: number,
	total: number,
): void {
	try {
		listener?.(completed, total);
	} catch {
		// Display-only progress cannot affect the export artifact.
	}
}
