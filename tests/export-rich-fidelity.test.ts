// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createBuiltInMindMapExportEncoderRegistry } from "../src/export/built-in-encoders";
import type { MindMapPdfRasterPage } from "../src/export/pdf-writer";
import { planMindMapExport } from "../src/export/plan";
import { serializeMindMapExportSceneToSvg } from "../src/export/svg";
import {
	DEFAULT_MIND_MAP_EXPORT_LIMITS,
	type MindMapExportImagePrimitive,
	type MindMapExportRectPrimitive,
	type MindMapExportTextPrimitive,
} from "../src/export/types";
import {
	createDefaultMindMapInteractionState,
	createDefaultMindMapPresentation,
} from "../src/presentation/presentation";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";
import { createExportScene } from "./export-fixtures";

afterEach(() => {
	document.body.replaceChildren();
	vi.restoreAllMocks();
});

const SAMPLE_PNG_DATA_URL =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR4AWP4//8/AwAI/AL+X8s4NwAAAABJRU5ErkJggg==";

describe("rich export fidelity and tiled A4 PDF", () => {
	it("serializes image primitives with rounded clipPath and blocks non-data hrefs", () => {
		const scene = createExportScene({
			primitives: [
				{
					kind: "image",
					id: "node-1:media:0",
					x: 12,
					y: 16,
					width: 96,
					height: 64,
					radiusX: 8,
					radiusY: 8,
					href: SAMPLE_PNG_DATA_URL,
					preserveAspectRatio: "xMidYMid slice",
				},
			],
		});
		const serialized = serializeMindMapExportSceneToSvg(scene, {
			background: "theme",
			padding: 20,
		});
		expect(serialized.svg).toContain("<clipPath id=\"obmind-export-image-clip-1\">");
		expect(serialized.svg).toContain("<image data-obmind-export-id=\"node-1:media:0\"");
		expect(serialized.svg).toContain("clip-path=\"url(#obmind-export-image-clip-1)\"");
		expect(serialized.svg).toContain(SAMPLE_PNG_DATA_URL);

		const unsafeScene = createExportScene({
			primitives: [
				{
					kind: "image",
					id: "unsafe",
					x: 0,
					y: 0,
					width: 50,
					height: 50,
					href: "https://example.com/pixel.png",
				},
			],
		});
		expect(() =>
			serializeMindMapExportSceneToSvg(unsafeScene, {
				background: "transparent",
				padding: 12,
			}),
		).toThrow();
	});

	it("captures inline pill backgrounds, embedded node images, and inline MathJax SVGs while ignoring assistive MML", async () => {
		const doc = parseMarkdown(
			"- Topic with $x^2$ and ==focus== and `code` and #ship and ![[pic.png]]",
			"Rich.md",
			"Rich",
		);
		const topic = doc.root.children[0];
		if (topic === undefined) {
			throw new Error("Expected topic node.");
		}
		const container = document.createElementNS(
			"http://www.w3.org/1999/xhtml",
			"div",
		) as HTMLDivElement;
		document.body.append(container);
		const renderer = new DomSvgMindMapRenderer(
			{
				interaction: () => undefined,
			},
			{
				richContentAdapter: {
					resolveLocalImageUrl: () => SAMPLE_PNG_DATA_URL,
					renderInlineMath: (latex, host) => {
						const docNs = host.ownerDocument;
						const svgNamespace = "http://www.w3.org/2000/svg";
						const svg = docNs.createElementNS(svgNamespace, "svg");
						svg.setAttribute("width", "18");
						svg.setAttribute("height", "12");
						const path = docNs.createElementNS(svgNamespace, "path");
						path.setAttribute("d", "M 0 0 L 10 10");
						svg.append(path);
						const mml = docNs.createElementNS(
							"http://www.w3.org/1999/xhtml",
							"mjx-assistive-mml",
						);
						mml.textContent = `assistive:${latex}`;
						host.append(svg, mml);
						return true;
					},
				},
			},
		);
		renderer.mount(container);
		renderer.render({
			root: doc.root,
			sourceRevision: doc.sourceRevision,
			language: "en",
			colorScheme: "light",
			presentation: createDefaultMindMapPresentation("left-to-right"),
			interaction: createDefaultMindMapInteractionState(),
			topicCommandAvailability: {
				hasInternalClipboard: false,
				hasUndoEntry: false,
				hasRedoEntry: false,
			},
		});

		const baseGetComputedStyle = window.getComputedStyle.bind(window);
		vi.spyOn(window, "getComputedStyle").mockImplementation(
			(target: Element): CSSStyleDeclaration => {
				const computed = baseGetComputedStyle(target);
				if (
					target.classList.contains("obmind-node-text-run-code") ||
					target.classList.contains("obmind-node-text-run-highlight") ||
					target.classList.contains("obmind-node-text-run-tag")
				) {
					return new Proxy(computed, {
						get(inner, prop, receiver) {
							if (prop === "backgroundColor") {
								return "rgb(238, 242, 255)";
							}
							if (prop === "borderTopLeftRadius") {
								return "4px";
							}
							const value: unknown = Reflect.get(inner, prop, receiver);
							return typeof value === "function"
								? (value as (...args: unknown[]) => unknown).bind(inner)
								: value;
						},
					});
				}
				return computed;
			},
		);

		vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
			function (this: Element): DOMRect {
				if (this.classList.contains("obmind-node-content")) {
					return new DOMRect(10, 10, 220, 90);
				}
				if (this.classList.contains("obmind-node-image")) {
					return new DOMRect(18, 18, 120, 48);
				}
				if (this.classList.contains("obmind-node-text-run-code")) {
					return new DOMRect(20, 70, 36, 16);
				}
				if (this.classList.contains("obmind-node-text-run-highlight")) {
					return new DOMRect(60, 70, 40, 16);
				}
				if (this.classList.contains("obmind-node-text-run-tag")) {
					return new DOMRect(105, 70, 34, 16);
				}
				if (this.matches(".obmind-node-text-run-math svg")) {
					return new DOMRect(142, 70, 18, 12);
				}
				return new DOMRect(0, 0, 0, 0);
			},
		);

		const scene = await renderer.captureExportScene({ scope: "visible-map" });
		const imagePrimitives = scene.primitives.filter(
			(primitive): primitive is MindMapExportImagePrimitive =>
				primitive.kind === "image",
		);
		expect(
			imagePrimitives.some(
				(primitive) =>
					primitive.id === `${topic.id}:media:0` &&
					primitive.href === SAMPLE_PNG_DATA_URL,
			),
		).toBe(true);
		expect(
			imagePrimitives.some(
				(primitive) =>
					primitive.id === `${topic.id}:math:0` &&
					primitive.href.startsWith("data:image/svg+xml;base64,"),
			),
		).toBe(true);

		const inlineBgPrimitives = scene.primitives.filter(
			(primitive): primitive is MindMapExportRectPrimitive =>
				primitive.kind === "rect" &&
				Boolean(primitive.id?.includes(":inline-bg:")),
		);
		expect(inlineBgPrimitives.length).toBeGreaterThanOrEqual(2);

		const textContent = scene.primitives
			.filter(
				(primitive): primitive is MindMapExportTextPrimitive =>
					primitive.kind === "text",
			)
			.map((primitive) => primitive.text)
			.join(" ");
		expect(textContent).not.toContain("assistive:");
		renderer.destroy();
	});

	it("plans and encodes multi-page tiled A4 PDFs without failing oversized single raster limits", async () => {
		const scene = createExportScene({
			bounds: { x: 0, y: 0, width: 2_600, height: 1_900 },
		});
		const tiledPlan = planMindMapExport(scene, {
			format: "pdf",
			scope: "full-map",
			fileName: "WideMap",
			background: "theme",
			padding: 32,
			pdfLayout: "tiled-a4",
		});
		expect(tiledPlan.canExport).toBe(true);

		let capturedPagesCount = 0;
		const registry = createBuiltInMindMapExportEncoderRegistry({
			rasterPort: {
				loadSvg: vi.fn(async () => ({}) as CanvasImageSource),
				createCanvas: (width, height) => {
					const canvas = document.createElementNS(
						"http://www.w3.org/1999/xhtml",
						"canvas",
					) as HTMLCanvasElement;
					canvas.width = width;
					canvas.height = height;
					return {
						element: canvas,
						context: {
							fillStyle: "#ffffff",
							fillRect: vi.fn(),
							drawImage: vi.fn(),
						} as unknown as CanvasRenderingContext2D,
					};
				},
				encodeCanvas: vi.fn(async () => new Uint8Array([0xff, 0xd8, 0xff])),
				releaseImage: vi.fn(),
			},
			pdfEncoder: {
				encode: vi.fn(async () => new Uint8Array()),
				encodePages: vi.fn(
					async (pages: readonly MindMapPdfRasterPage[]) => {
						capturedPagesCount = pages.length;
						return new TextEncoder().encode(
							`PDF_PAGES:${String(pages.length)}`,
						);
					},
				),
			},
			limits: DEFAULT_MIND_MAP_EXPORT_LIMITS,
		});

		const pdfEncoder = registry.resolve("pdf");
		const serialized = serializeMindMapExportSceneToSvg(scene, {
			background: "theme",
			padding: 32,
		});
		const artifact = await pdfEncoder.encode({
			scene,
			options: {
				format: "pdf",
				scope: "full-map",
				fileName: "WideMap",
				background: "theme",
				padding: 32,
				pdfLayout: "tiled-a4",
			},
			fileName: "WideMap.pdf",
			serializedSvg: serialized,
		});

		expect(capturedPagesCount).toBeGreaterThan(1);
		expect(new TextDecoder().decode(artifact.bytes)).toBe(
			`PDF_PAGES:${String(capturedPagesCount)}`,
		);
	});
});
