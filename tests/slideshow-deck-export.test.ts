import { describe, expect, it, vi } from "vitest";

import {
	createMindMapDeckExportArtifact,
	type MindMapDeckExportFrame,
} from "../src/slideshow/deck-export";

const TINY_PNG_BASE64 =
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL1HQAAAABJRU5ErkJggg==";

function createFrame(
	id: string,
	title = id,
): MindMapDeckExportFrame {
	return {
		slideId: id,
		title,
		bytes: Uint8Array.from(atob(TINY_PNG_BASE64), (character) =>
			character.charCodeAt(0),
		),
		mimeType: "image/png",
		pixelWidth: 320,
		pixelHeight: 180,
		dpi: 96,
		durationMs: 1_000,
	};
}

describe("mind-map deck export", () => {
	it("encodes every immutable frame into a multi-page PDF", async () => {
		const progress = vi.fn();
		const artifact = await createMindMapDeckExportArtifact(
			[createFrame("slide-1"), createFrame("slide-2")],
			{ format: "pdf", fileName: "Quarterly / plan" },
			{},
			undefined,
			progress,
		);

		expect(artifact.format).toBe("pdf");
		expect(artifact.fileName).toBe("Quarterly - plan.pdf");
		expect(new TextDecoder().decode(artifact.bytes.subarray(0, 8))).toMatch(
			/^%PDF-/,
		);
		expect(progress).toHaveBeenLastCalledWith(2, 2);
	});

	it("creates a numbered image archive without trusting slide titles as paths", async () => {
		const artifact = await createMindMapDeckExportArtifact(
			[createFrame("slide-1", "../Overview"), createFrame("slide-2", "重点")],
			{ format: "png-sequence", fileName: "Demo" },
		);
		const archiveText = new TextDecoder("latin1").decode(artifact.bytes);

		expect(artifact.format).toBe("png-sequence");
		expect(archiveText).toContain("1-..-Overview.png");
		expect(
			containsBytes(artifact.bytes, new TextEncoder().encode("2-重点.png")),
		).toBe(true);
	});

	it("uses an injected browser video encoder and rejects unsupported hosts", async () => {
		await expect(
			createMindMapDeckExportArtifact(
				[createFrame("slide-1")],
				{ format: "webm", fileName: "Demo" },
			),
		).rejects.toMatchObject({ code: "invalid-options" });

		const encode = vi.fn(async () => new Uint8Array([1, 2, 3]));
		const artifact = await createMindMapDeckExportArtifact(
			[createFrame("slide-1")],
			{ format: "webm", fileName: "Demo", framesPerSecond: 24 },
			{ videoEncoder: { supported: true, encode } },
		);

		expect(artifact).toMatchObject({
			format: "webm",
			fileName: "Demo.webm",
			mimeType: "video/webm",
		});
		expect(encode).toHaveBeenCalledWith(
			expect.objectContaining({ framesPerSecond: 24, width: 320, height: 180 }),
		);
	});

	it("rejects duplicate slide IDs and cancellation", async () => {
		await expect(
			createMindMapDeckExportArtifact(
				[createFrame("slide-1"), createFrame("slide-1")],
				{ format: "pdf", fileName: "Demo" },
			),
		).rejects.toMatchObject({ code: "invalid-options" });

		const controller = new AbortController();
		controller.abort();
		await expect(
			createMindMapDeckExportArtifact(
				[createFrame("slide-1")],
				{ format: "pdf", fileName: "Demo" },
				{},
				controller.signal,
			),
		).rejects.toMatchObject({ code: "aborted" });
	});

	it("stops a sequence export when an explicit progress callback cancels it", async () => {
		const controller = new AbortController();
		await expect(
			createMindMapDeckExportArtifact(
				[createFrame("slide-1"), createFrame("slide-2")],
				{ format: "png-sequence", fileName: "Demo" },
				{},
				controller.signal,
				(completed) => {
					if (completed === 1) {
						controller.abort();
					}
				},
			),
		).rejects.toMatchObject({ code: "aborted" });
	});
});

function containsBytes(haystack: Uint8Array, needle: Uint8Array): boolean {
	for (let start = 0; start <= haystack.length - needle.length; start += 1) {
		let matches = true;
		for (let index = 0; index < needle.length; index += 1) {
			if (haystack[start + index] !== needle[index]) {
				matches = false;
				break;
			}
		}
		if (matches) {
			return true;
		}
	}
	return false;
}
