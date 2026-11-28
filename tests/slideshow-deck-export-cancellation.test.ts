import { describe, expect, it, vi } from "vitest";

const archive = vi.hoisted(() => ({
	terminate: vi.fn(),
	zip: vi.fn(),
}));

vi.mock("fflate", () => ({
	zip: archive.zip,
}));

import { createMindMapDeckExportArtifact } from "../src/slideshow/deck-export";

describe("mind-map deck image-sequence cancellation", () => {
	it("terminates a pending archive encoder when the user cancels", async () => {
		archive.terminate.mockReset();
		archive.zip.mockReset();
		archive.zip.mockReturnValue(archive.terminate);
		const controller = new AbortController();

		const exportPromise = createMindMapDeckExportArtifact(
			[
				{
					slideId: "slide-1",
					title: "Slide",
					bytes: new Uint8Array([137, 80, 78, 71]),
					mimeType: "image/png",
					pixelWidth: 1,
					pixelHeight: 1,
					dpi: 96,
					durationMs: 1_000,
				},
			],
			{ format: "png-sequence", fileName: "Demo" },
			{},
			controller.signal,
		);

		await Promise.resolve();
		expect(archive.zip).toHaveBeenCalledTimes(1);
		controller.abort();

		await expect(exportPromise).rejects.toMatchObject({ code: "aborted" });
		expect(archive.terminate).toHaveBeenCalledTimes(1);
	});
});
