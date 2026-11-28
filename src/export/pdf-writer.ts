import { unzlibSync, zlibSync } from "fflate";

import {
	MindMapExportError,
	throwIfMindMapExportAborted,
} from "./types";

const PDF_POINTS_PER_INCH = 72;
const MAXIMUM_PDF_PAGE_POINTS = 14_400;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export interface MindMapPdfRasterPage {
	readonly bytes: Uint8Array;
	readonly mimeType: "image/png" | "image/jpeg";
	readonly pixelWidth: number;
	readonly pixelHeight: number;
	readonly dpi: number;
}

interface PdfEmbeddedImage {
	readonly width: number;
	readonly height: number;
	readonly colorSpace: "/DeviceGray" | "/DeviceRGB" | "/DeviceCMYK";
	readonly bitsPerComponent: 8;
	readonly filter: "/FlateDecode" | "/DCTDecode";
	readonly data: Uint8Array;
	readonly smaskData: Uint8Array | null;
}

interface PdfPageObjects {
	readonly pageObjId: number;
	readonly widthPoints: number;
	readonly heightPoints: number;
}

const ASCII_ENCODER = new TextEncoder();

/**
 * Encodes one or more raster PNG/JPEG pages into a standalone PDF 1.4 document
 * without pulling in a heavyweight PDF library.
 */
export function encodeRasterPagesToPdf(
	pages: readonly MindMapPdfRasterPage[],
	signal?: AbortSignal,
	onProgress?: (completed: number, total: number) => void,
): Uint8Array {
	throwIfMindMapExportAborted(signal);
	if (pages.length === 0) {
		throw new MindMapExportError(
			"PDF export requires at least one valid page.",
			"invalid-options",
		);
	}
	for (const page of pages) {
		validatePdfRasterPage(page);
	}

	const chunks: Uint8Array[] = [];
	const offsets: number[] = [0];
	let byteLength = 0;
	let nextObjectId = 3; // 1 = Catalog, 2 = Pages

	const pushBytes = (bytes: Uint8Array): void => {
		chunks.push(bytes);
		byteLength += bytes.length;
	};
	const pushText = (text: string): void => {
		pushBytes(ASCII_ENCODER.encode(text));
	};
	const writeObject = (
		objectId: number,
		header: string,
		stream?: Uint8Array,
	): void => {
		offsets[objectId] = byteLength;
		pushText(`${String(objectId)} 0 obj\n${header}\n`);
		if (stream !== undefined) {
			pushText("stream\n");
			pushBytes(stream);
			pushText("\nendstream\n");
		}
		pushText("endobj\n");
	};

	// PDF 1.4 binary header (includes 4 high-bit bytes so tools treat as binary).
	pushBytes(
		new Uint8Array([
			0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2,
			0xe3, 0xcf, 0xd3, 0x0a,
		]),
	);

	// Reserve slots 1 & 2 (written after page IDs are allocated, or write
	// sequentially by collecting page objects first; writing page objects first
	// with known IDs 1 & 2 works cleanly in PDF xref because offsets[id] is
	// recorded regardless of file order).
	const pageObjects: PdfPageObjects[] = [];
	for (const [index, page] of pages.entries()) {
		throwIfMindMapExportAborted(signal);
		const embedded = decodePdfEmbeddedImage(page);
		throwIfMindMapExportAborted(signal);

		const naturalWidth =
			(page.pixelWidth * PDF_POINTS_PER_INCH) / page.dpi;
		const naturalHeight =
			(page.pixelHeight * PDF_POINTS_PER_INCH) / page.dpi;
		const pageScale = Math.min(
			1,
			MAXIMUM_PDF_PAGE_POINTS / naturalWidth,
			MAXIMUM_PDF_PAGE_POINTS / naturalHeight,
		);
		const widthPoints = Math.max(1, naturalWidth * pageScale);
		const heightPoints = Math.max(1, naturalHeight * pageScale);

		let smaskObjId: number | null = null;
		if (embedded.smaskData !== null) {
			smaskObjId = nextObjectId++;
			writeObject(
				smaskObjId,
				`<< /Type /XObject /Subtype /Image /Width ${String(embedded.width)} /Height ${String(embedded.height)} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${String(embedded.smaskData.length)} >>`,
				embedded.smaskData,
			);
		}

		const imageObjId = nextObjectId++;
		const smaskEntry =
			smaskObjId === null ? "" : ` /SMask ${String(smaskObjId)} 0 R`;
		writeObject(
			imageObjId,
			`<< /Type /XObject /Subtype /Image /Width ${String(embedded.width)} /Height ${String(embedded.height)} /ColorSpace ${embedded.colorSpace} /BitsPerComponent ${String(embedded.bitsPerComponent)} /Filter ${embedded.filter}${smaskEntry} /Length ${String(embedded.data.length)} >>`,
			embedded.data,
		);

		const contentStream = ASCII_ENCODER.encode(
			`q ${formatPdfNumber(widthPoints)} 0 0 ${formatPdfNumber(heightPoints)} 0 0 cm /Im0 Do Q`,
		);
		const contentObjId = nextObjectId++;
		writeObject(
			contentObjId,
			`<< /Length ${String(contentStream.length)} >>`,
			contentStream,
		);

		const pageObjId = nextObjectId++;
		writeObject(
			pageObjId,
			`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${formatPdfNumber(widthPoints)} ${formatPdfNumber(heightPoints)}] /Resources << /XObject << /Im0 ${String(imageObjId)} 0 R >> >> /Contents ${String(contentObjId)} 0 R >>`,
		);

		pageObjects.push({ pageObjId, widthPoints, heightPoints });
		onProgress?.(index + 1, pages.length);
	}

	throwIfMindMapExportAborted(signal);

	const kidsList = pageObjects
		.map(({ pageObjId }) => `${String(pageObjId)} 0 R`)
		.join(" ");
	writeObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
	writeObject(
		2,
		`<< /Type /Pages /Kids [${kidsList}] /Count ${String(pageObjects.length)} >>`,
	);

	const xrefOffset = byteLength;
	const totalObjects = nextObjectId;
	const xrefLines = [
		`xref\n0 ${String(totalObjects)}\n0000000000 65535 f \n`,
	];
	for (let objectId = 1; objectId < totalObjects; objectId += 1) {
		const offset = offsets[objectId] ?? 0;
		xrefLines.push(`${String(offset).padStart(10, "0")} 00000 n \n`);
	}
	xrefLines.push(
		`trailer\n<< /Size ${String(totalObjects)} /Root 1 0 R >>\nstartxref\n${String(xrefOffset)}\n%%EOF\n`,
	);
	pushText(xrefLines.join(""));

	const output = new Uint8Array(byteLength);
	let cursor = 0;
	for (const chunk of chunks) {
		output.set(chunk, cursor);
		cursor += chunk.length;
	}
	return output;
}

function validatePdfRasterPage(page: MindMapPdfRasterPage): void {
	if (
		page.bytes.length === 0 ||
		(page.mimeType !== "image/png" && page.mimeType !== "image/jpeg") ||
		!Number.isFinite(page.pixelWidth) ||
		!Number.isFinite(page.pixelHeight) ||
		!Number.isFinite(page.dpi) ||
		page.pixelWidth <= 0 ||
		page.pixelHeight <= 0 ||
		page.dpi <= 0
	) {
		throw new MindMapExportError(
			"PDF export requires a valid encoded image and positive dimensions.",
			"invalid-options",
		);
	}
}

function decodePdfEmbeddedImage(page: MindMapPdfRasterPage): PdfEmbeddedImage {
	return page.mimeType === "image/jpeg"
		? decodeJpegForPdf(page.bytes)
		: decodePngForPdf(page.bytes);
}

function decodeJpegForPdf(bytes: Uint8Array): PdfEmbeddedImage {
	if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
		throw new MindMapExportError(
			"PDF export received invalid JPEG image data.",
			"invalid-options",
		);
	}

	let offset = 2;
	while (offset < bytes.length) {
		while (offset < bytes.length && bytes[offset] !== 0xff) {
			offset += 1;
		}
		while (offset < bytes.length && bytes[offset] === 0xff) {
			offset += 1;
		}
		if (offset >= bytes.length) {
			break;
		}
		const marker = bytes[offset++];
		if (marker === undefined) {
			break;
		}
		if (
			marker === 0x00 ||
			marker === 0x01 ||
			(marker >= 0xd0 && marker <= 0xd8)
		) {
			continue;
		}
		if (marker === 0xd9 || marker === 0xda) {
			break;
		}
		if (offset + 2 > bytes.length) {
			break;
		}
		const segmentLength = readUint16Be(bytes, offset);
		if (segmentLength < 2 || offset + segmentLength > bytes.length) {
			break;
		}
		if (
			(marker === 0xc0 || marker === 0xc1 || marker === 0xc2) &&
			segmentLength >= 8
		) {
			const precision = bytes[offset + 2];
			const height = readUint16Be(bytes, offset + 3);
			const width = readUint16Be(bytes, offset + 5);
			const components = bytes[offset + 7];
			if (precision !== 8 || width <= 0 || height <= 0) {
				break;
			}
			const colorSpace =
				components === 1
					? "/DeviceGray"
					: components === 3
						? "/DeviceRGB"
						: components === 4
							? "/DeviceCMYK"
							: null;
			if (colorSpace === null) {
				break;
			}
			return {
				width,
				height,
				colorSpace,
				bitsPerComponent: 8,
				filter: "/DCTDecode",
				data: bytes,
				smaskData: null,
			};
		}
		offset += segmentLength;
	}

	throw new MindMapExportError(
		"PDF export could not read JPEG dimensions.",
		"invalid-options",
	);
}

function decodePngForPdf(bytes: Uint8Array): PdfEmbeddedImage {
	if (
		bytes.length < 33 ||
		!PNG_SIGNATURE.every((expected, index) => bytes[index] === expected)
	) {
		throw new MindMapExportError(
			"PDF export received invalid PNG image data.",
			"invalid-options",
		);
	}

	let width = 0;
	let height = 0;
	let bitDepth = 0;
	let colorType = -1;
	let hasHeader = false;
	let palette: Uint8Array | null = null;
	let transparency: Uint8Array | null = null;
	const idatChunks: Uint8Array[] = [];
	let totalIdatLength = 0;

	let offset = 8;
	while (offset + 12 <= bytes.length) {
		const length = readUint32Be(bytes, offset);
		const typeOffset = offset + 4;
		const dataOffset = offset + 8;
		if (dataOffset + length + 4 > bytes.length) {
			throw new MindMapExportError(
				"PDF export encountered a truncated PNG chunk.",
				"invalid-options",
			);
		}
		const chunkType = String.fromCharCode(
			bytes[typeOffset] ?? 0,
			bytes[typeOffset + 1] ?? 0,
			bytes[typeOffset + 2] ?? 0,
			bytes[typeOffset + 3] ?? 0,
		);
		const chunkData = bytes.subarray(dataOffset, dataOffset + length);

		if (chunkType === "IHDR") {
			if (length !== 13) {
				throw new MindMapExportError(
					"PDF export encountered an invalid PNG header.",
					"invalid-options",
				);
			}
			width = readUint32Be(chunkData, 0);
			height = readUint32Be(chunkData, 4);
			bitDepth = chunkData[8] ?? 0;
			colorType = chunkData[9] ?? -1;
			const compression = chunkData[10] ?? -1;
			const filter = chunkData[11] ?? -1;
			const interlace = chunkData[12] ?? -1;
			if (
				width <= 0 ||
				height <= 0 ||
				compression !== 0 ||
				filter !== 0 ||
				interlace !== 0
			) {
				throw new MindMapExportError(
					"PDF export encountered an unsupported PNG format.",
					"invalid-options",
				);
			}
			hasHeader = true;
		} else if (chunkType === "PLTE") {
			palette = chunkData;
		} else if (chunkType === "tRNS") {
			transparency = chunkData;
		} else if (chunkType === "IDAT") {
			idatChunks.push(chunkData);
			totalIdatLength += chunkData.length;
		} else if (chunkType === "IEND") {
			break;
		}

		offset = dataOffset + length + 4;
	}

	if (!hasHeader || idatChunks.length === 0) {
		throw new MindMapExportError(
			"PDF export received an incomplete PNG image.",
			"invalid-options",
		);
	}

	const samplesPerPixel = getPngSamplesPerPixel(colorType, bitDepth);
	if (samplesPerPixel === null) {
		throw new MindMapExportError(
			"PDF export encountered an unsupported PNG color type.",
			"invalid-options",
		);
	}

	const compressed = new Uint8Array(totalIdatLength);
	let idatCursor = 0;
	for (const chunk of idatChunks) {
		compressed.set(chunk, idatCursor);
		idatCursor += chunk.length;
	}

	let inflated: Uint8Array;
	try {
		inflated = unzlibSync(compressed);
	} catch {
		throw new MindMapExportError(
			"PDF export could not decompress PNG image data.",
			"invalid-options",
		);
	}

	const stride = Math.ceil((width * samplesPerPixel * bitDepth) / 8);
	if (inflated.length < height * (stride + 1)) {
		throw new MindMapExportError(
			"PDF export received truncated PNG scanlines.",
			"invalid-options",
		);
	}

	const bytesPerPixel = Math.max(
		1,
		Math.ceil((samplesPerPixel * bitDepth) / 8),
	);
	const unfiltered = unfilterPngScanlines(
		inflated,
		height,
		stride,
		bytesPerPixel,
	);

	const { colorSpace, pixels, alpha } = extractPngPixels(
		unfiltered,
		width,
		height,
		stride,
		bitDepth,
		colorType,
		palette,
		transparency,
	);

	return {
		width,
		height,
		colorSpace,
		bitsPerComponent: 8,
		filter: "/FlateDecode",
		data: zlibSync(pixels, { level: 6 }),
		smaskData: alpha === null ? null : zlibSync(alpha, { level: 6 }),
	};
}

function getPngSamplesPerPixel(
	colorType: number,
	bitDepth: number,
): number | null {
	switch (colorType) {
		case 0:
			return bitDepth === 1 ||
				bitDepth === 2 ||
				bitDepth === 4 ||
				bitDepth === 8 ||
				bitDepth === 16
				? 1
				: null;
		case 2:
			return bitDepth === 8 || bitDepth === 16 ? 3 : null;
		case 3:
			return bitDepth === 1 ||
				bitDepth === 2 ||
				bitDepth === 4 ||
				bitDepth === 8
				? 1
				: null;
		case 4:
			return bitDepth === 8 || bitDepth === 16 ? 2 : null;
		case 6:
			return bitDepth === 8 || bitDepth === 16 ? 4 : null;
		default:
			return null;
	}
}

function unfilterPngScanlines(
	inflated: Uint8Array,
	height: number,
	stride: number,
	bytesPerPixel: number,
): Uint8Array {
	const raw = new Uint8Array(height * stride);
	for (let row = 0; row < height; row += 1) {
		const filterOffset = row * (stride + 1);
		const filterType = inflated[filterOffset] ?? 0;
		const srcStart = filterOffset + 1;
		const dstStart = row * stride;
		const prevStart = dstStart - stride;

		for (let col = 0; col < stride; col += 1) {
			const filteredByte = inflated[srcStart + col] ?? 0;
			const left =
				col >= bytesPerPixel
					? (raw[dstStart + col - bytesPerPixel] ?? 0)
					: 0;
			const up = row > 0 ? (raw[prevStart + col] ?? 0) : 0;
			const upperLeft =
				row > 0 && col >= bytesPerPixel
					? (raw[prevStart + col - bytesPerPixel] ?? 0)
					: 0;

			let value: number;
			switch (filterType) {
				case 0:
					value = filteredByte;
					break;
				case 1:
					value = (filteredByte + left) & 0xff;
					break;
				case 2:
					value = (filteredByte + up) & 0xff;
					break;
				case 3:
					value = (filteredByte + ((left + up) >> 1)) & 0xff;
					break;
				case 4:
					value =
						(filteredByte + paethPredictor(left, up, upperLeft)) &
						0xff;
					break;
				default:
					throw new MindMapExportError(
						"PDF export encountered an invalid PNG filter type.",
						"invalid-options",
					);
			}
			raw[dstStart + col] = value;
		}
	}
	return raw;
}

function paethPredictor(a: number, b: number, c: number): number {
	const p = a + b - c;
	const pa = Math.abs(p - a);
	const pb = Math.abs(p - b);
	const pc = Math.abs(p - c);
	if (pa <= pb && pa <= pc) {
		return a;
	}
	return pb <= pc ? b : c;
}

function extractPngPixels(
	raw: Uint8Array,
	width: number,
	height: number,
	stride: number,
	bitDepth: number,
	colorType: number,
	palette: Uint8Array | null,
	transparency: Uint8Array | null,
): {
	readonly colorSpace: "/DeviceGray" | "/DeviceRGB";
	readonly pixels: Uint8Array;
	readonly alpha: Uint8Array | null;
} {
	const pixelCount = width * height;
	const isGray = colorType === 0 || colorType === 4;
	const colorSpace = isGray ? "/DeviceGray" : "/DeviceRGB";
	const pixels = new Uint8Array(pixelCount * (isGray ? 1 : 3));
	const alpha = new Uint8Array(pixelCount);
	alpha.fill(255);
	let hasTransparency = false;

	if (colorType === 3 && palette === null) {
		throw new MindMapExportError(
			"PDF export encountered an indexed PNG without a palette.",
			"invalid-options",
		);
	}

	for (let row = 0; row < height; row += 1) {
		const rowOffset = row * stride;
		for (let col = 0; col < width; col += 1) {
			const pixelIndex = row * width + col;
			if (colorType === 0) {
				const rawSample = readSubOrMultiByteSample(
					raw,
					rowOffset,
					col,
					bitDepth,
				);
				const scaled =
					bitDepth === 8
						? rawSample
						: bitDepth === 16
							? rawSample >> 8
							: Math.round(
									(rawSample * 255) / ((1 << bitDepth) - 1),
								);
				pixels[pixelIndex] = scaled;
				if (transparency !== null && transparency.length >= 2) {
					const transparentSample = readUint16Be(transparency, 0);
					if (rawSample === transparentSample) {
						alpha[pixelIndex] = 0;
						hasTransparency = true;
					}
				}
			} else if (colorType === 3 && palette !== null) {
				const index = readSubOrMultiByteSample(
					raw,
					rowOffset,
					col,
					bitDepth,
				);
				const paletteOffset = index * 3;
				const dst = pixelIndex * 3;
				pixels[dst] = palette[paletteOffset] ?? 0;
				pixels[dst + 1] = palette[paletteOffset + 1] ?? 0;
				pixels[dst + 2] = palette[paletteOffset + 2] ?? 0;
				if (transparency !== null && index < transparency.length) {
					const a = transparency[index] ?? 255;
					alpha[pixelIndex] = a;
					if (a < 255) {
						hasTransparency = true;
					}
				}
			} else if (colorType === 2) {
				const step = bitDepth === 16 ? 6 : 3;
				const src = rowOffset + col * step;
				const dst = pixelIndex * 3;
				const rRaw =
					bitDepth === 16
						? readUint16Be(raw, src)
						: (raw[src] ?? 0);
				const gRaw =
					bitDepth === 16
						? readUint16Be(raw, src + 2)
						: (raw[src + 1] ?? 0);
				const bRaw =
					bitDepth === 16
						? readUint16Be(raw, src + 4)
						: (raw[src + 2] ?? 0);
				pixels[dst] = bitDepth === 16 ? rRaw >> 8 : rRaw;
				pixels[dst + 1] = bitDepth === 16 ? gRaw >> 8 : gRaw;
				pixels[dst + 2] = bitDepth === 16 ? bRaw >> 8 : bRaw;
				if (transparency !== null && transparency.length >= 6) {
					if (
						rRaw === readUint16Be(transparency, 0) &&
						gRaw === readUint16Be(transparency, 2) &&
						bRaw === readUint16Be(transparency, 4)
					) {
						alpha[pixelIndex] = 0;
						hasTransparency = true;
					}
				}
			} else if (colorType === 4) {
				const step = bitDepth === 16 ? 4 : 2;
				const src = rowOffset + col * step;
				const g = raw[src] ?? 0;
				const a = raw[src + (bitDepth === 16 ? 2 : 1)] ?? 255;
				pixels[pixelIndex] = g;
				alpha[pixelIndex] = a;
				if (a < 255) {
					hasTransparency = true;
				}
			} else if (colorType === 6) {
				const step = bitDepth === 16 ? 8 : 4;
				const src = rowOffset + col * step;
				const dst = pixelIndex * 3;
				const stridePerChannel = bitDepth === 16 ? 2 : 1;
				pixels[dst] = raw[src] ?? 0;
				pixels[dst + 1] = raw[src + stridePerChannel] ?? 0;
				pixels[dst + 2] = raw[src + stridePerChannel * 2] ?? 0;
				const a = raw[src + stridePerChannel * 3] ?? 255;
				alpha[pixelIndex] = a;
				if (a < 255) {
					hasTransparency = true;
				}
			}
		}
	}

	return {
		colorSpace,
		pixels,
		alpha: hasTransparency ? alpha : null,
	};
}

function readSubOrMultiByteSample(
	raw: Uint8Array,
	rowOffset: number,
	col: number,
	bitDepth: number,
): number {
	if (bitDepth === 8) {
		return raw[rowOffset + col] ?? 0;
	}
	if (bitDepth === 16) {
		return readUint16Be(raw, rowOffset + col * 2);
	}
	const samplesPerByte = 8 / bitDepth;
	const byteIndex = rowOffset + Math.floor(col / samplesPerByte);
	const shift = 8 - bitDepth * ((col % samplesPerByte) + 1);
	const mask = (1 << bitDepth) - 1;
	return ((raw[byteIndex] ?? 0) >> shift) & mask;
}

function readUint16Be(bytes: Uint8Array, offset: number): number {
	return ((bytes[offset] ?? 0) << 8) | (bytes[offset + 1] ?? 0);
}

function readUint32Be(bytes: Uint8Array, offset: number): number {
	return (
		(((bytes[offset] ?? 0) << 24) |
			((bytes[offset + 1] ?? 0) << 16) |
			((bytes[offset + 2] ?? 0) << 8) |
			(bytes[offset + 3] ?? 0)) >>>
		0
	);
}

function formatPdfNumber(value: number): string {
	return Number(value.toFixed(4)).toString();
}
