import { zlibSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

import { PDF_LIB_MIND_MAP_ENCODER } from "../src/export/pdf";
import { encodeRasterPagesToPdf } from "../src/export/pdf-writer";

const TINY_PNG_BASE64 =
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL1HQAAAABJRU5ErkJggg==";

describe("mind-map PDF export", () => {
	it("encodes one PNG raster image into a valid single-page PDF with SMask", async () => {
		const bytes = await PDF_LIB_MIND_MAP_ENCODER.encode({
			bytes: bytesFromBase64(TINY_PNG_BASE64),
			mimeType: "image/png",
			pixelWidth: 400,
			pixelHeight: 200,
			dpi: 200,
		});
		const text = new TextDecoder("latin1").decode(bytes);

		expect(bytes.length).toBeGreaterThan(100);
		expect(text.slice(0, 8)).toMatch(/^%PDF-1\.4/);
		expect(text).toContain("/Subtype /Image");
		expect(text).toContain("/Filter /FlateDecode");
		expect(text).toContain("/MediaBox [0 0 144 72]");
		expect(text).toContain("xref");
		expect(text).toContain("startxref");
		expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
	});

	it("embeds JPEG images directly using DCTDecode and supports multi-page PDF", () => {
		const fakeJpeg = createMinimalJpeg(320, 180, 3);
		const rgbPng = createSolidRgbPng(2, 2);
		const progress = vi.fn();

		const bytes = encodeRasterPagesToPdf(
			[
				{
					bytes: fakeJpeg,
					mimeType: "image/jpeg",
					pixelWidth: 320,
					pixelHeight: 180,
					dpi: 96,
				},
				{
					bytes: rgbPng,
					mimeType: "image/png",
					pixelWidth: 200,
					pixelHeight: 100,
					dpi: 100,
				},
			],
			undefined,
			progress,
		);
		const text = new TextDecoder("latin1").decode(bytes);

		expect(text).toContain("/Filter /DCTDecode");
		expect(text).toContain("/Filter /FlateDecode");
		expect(text).toContain("/Count 2");
		expect(text).toContain("/Width 320 /Height 180");
		expect(text).toContain("/Width 2 /Height 2");
		expect(progress).toHaveBeenNthCalledWith(1, 1, 2);
		expect(progress).toHaveBeenNthCalledWith(2, 2, 2);
	});

	it("rejects invalid images and cancellation before it creates a document", async () => {
		await expect(
			PDF_LIB_MIND_MAP_ENCODER.encode({
				bytes: new Uint8Array(),
				mimeType: "image/png",
				pixelWidth: 1,
				pixelHeight: 1,
				dpi: 96,
			}),
		).rejects.toMatchObject({ code: "invalid-options" });

		await expect(
			PDF_LIB_MIND_MAP_ENCODER.encode({
				bytes: new Uint8Array([1, 2, 3, 4]),
				mimeType: "image/jpeg",
				pixelWidth: 10,
				pixelHeight: 10,
				dpi: 96,
			}),
		).rejects.toMatchObject({ code: "invalid-options" });

		const controller = new AbortController();
		controller.abort();
		await expect(
			PDF_LIB_MIND_MAP_ENCODER.encode(
				{
					bytes: bytesFromBase64(TINY_PNG_BASE64),
					mimeType: "image/png",
					pixelWidth: 1,
					pixelHeight: 1,
					dpi: 96,
				},
				controller.signal,
			),
		).rejects.toMatchObject({ code: "aborted" });
	});
});

function bytesFromBase64(value: string): Uint8Array {
	return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function createMinimalJpeg(
	width: number,
	height: number,
	components: number,
): Uint8Array {
	return new Uint8Array([
		0xff,
		0xd8, // SOI
		0xff,
		0xc0, // SOF0
		0x00,
		0x0b, // length = 11
		0x08, // 8-bit precision
		(height >> 8) & 0xff,
		height & 0xff,
		(width >> 8) & 0xff,
		width & 0xff,
		components,
		0x01,
		0x11,
		0x00,
		0xff,
		0xd9, // EOI
	]);
}

function createSolidRgbPng(width: number, height: number): Uint8Array {
	const ihdr = new Uint8Array(13);
	writeU32(ihdr, 0, width);
	writeU32(ihdr, 4, height);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 2; // RGB

	const raw = new Uint8Array(height * (1 + width * 3));
	for (let y = 0; y < height; y += 1) {
		const row = y * (1 + width * 3);
		raw[row] = 0; // filter None
		for (let x = 0; x < width; x += 1) {
			const px = row + 1 + x * 3;
			raw[px] = 40;
			raw[px + 1] = 120;
			raw[px + 2] = 220;
		}
	}
	const idat = zlibSync(raw);

	const signature = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
	const chunks = [
		signature,
		makePngChunk("IHDR", ihdr),
		makePngChunk("IDAT", idat),
		makePngChunk("IEND", new Uint8Array(0)),
	];
	const total = chunks.reduce((sum, part) => sum + part.length, 0);
	const out = new Uint8Array(total);
	let offset = 0;
	for (const part of chunks) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
	const chunk = new Uint8Array(12 + data.length);
	writeU32(chunk, 0, data.length);
	for (let i = 0; i < 4; i += 1) {
		chunk[4 + i] = type.charCodeAt(i);
	}
	chunk.set(data, 8);
	return chunk;
}

function writeU32(target: Uint8Array, offset: number, value: number): void {
	target[offset] = (value >>> 24) & 0xff;
	target[offset + 1] = (value >>> 16) & 0xff;
	target[offset + 2] = (value >>> 8) & 0xff;
	target[offset + 3] = value & 0xff;
}
