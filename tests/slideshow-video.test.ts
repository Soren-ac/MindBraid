import { describe, expect, it } from "vitest";

import { createBrowserMindMapDeckVideoEncoder } from "../src/ui/slideshow-video";
import type { MindMapDeckExportFrame } from "../src/slideshow/deck-export";

interface FakeVideoResources {
	readonly canvases: FakeCanvas[];
	readonly images: FakeImage[];
	readonly streams: FakeStream[];
	readonly recorders: FakeRecorder[];
	readonly revokedUrls: string[];
}

describe("browser deck video encoder", () => {
	it("releases its canvas, stream tracks, object URLs, and recorder listeners", async () => {
		const resources = createFakeVideoResources(true);
		const encoder = createBrowserMindMapDeckVideoEncoder(
			createFakeVideoDocument(resources),
		);

		expect(encoder.supported).toBe(true);
		const bytes = await encoder.encode({
			frames: [createFrame()],
			width: 320,
			height: 180,
			framesPerSecond: 24,
		});

		expect([...bytes]).toEqual([1, 2, 3]);
		expect(resources.canvases.every((canvas) => canvas.removed)).toBe(true);
		expect(resources.images.every((image) => image.removed)).toBe(true);
		expect(resources.streams.every((stream) => stream.track.stopped)).toBe(true);
		expect(resources.revokedUrls).toHaveLength(1);
		expect(resources.recorders[0]?.listenerCount()).toBe(0);
	});

	it("cancels a pending frame load and still releases recording resources", async () => {
		const resources = createFakeVideoResources(false);
		const encoder = createBrowserMindMapDeckVideoEncoder(
			createFakeVideoDocument(resources),
		);
		const controller = new AbortController();
		const encoding = encoder.encode({
			frames: [createFrame()],
			width: 320,
			height: 180,
			framesPerSecond: 24,
			signal: controller.signal,
		});

		await Promise.resolve();
		controller.abort();

		await expect(encoding).rejects.toMatchObject({ code: "aborted" });
		expect(resources.recorders[0]?.stopCalls).toBeGreaterThan(0);
		expect(resources.canvases.every((canvas) => canvas.removed)).toBe(true);
		expect(resources.streams.every((stream) => stream.track.stopped)).toBe(true);
		expect(resources.revokedUrls).toHaveLength(1);
		expect(resources.recorders[0]?.listenerCount()).toBe(0);
	});
});

function createFrame(): MindMapDeckExportFrame {
	return {
		slideId: "slide-1",
		title: "Slide",
		bytes: new Uint8Array([137, 80, 78, 71]),
		mimeType: "image/png",
		pixelWidth: 320,
		pixelHeight: 180,
		dpi: 96,
		durationMs: 1,
	};
}

function createFakeVideoResources(
	loadImages: boolean,
): FakeVideoResources & { readonly loadImages: boolean } {
	return {
		canvases: [],
		images: [],
		streams: [],
		recorders: [],
		revokedUrls: [],
		loadImages,
	};
}

function createFakeVideoDocument(
	resources: FakeVideoResources & { readonly loadImages: boolean },
): Document {
	const url = {
		createObjectURL: (): string => "blob:deck-frame",
		revokeObjectURL: (value: string): void => {
			resources.revokedUrls.push(value);
		},
	};
	const ownerWindow = {
		MediaRecorder: class extends FakeRecorder {
			public constructor(stream: MediaStream) {
				super(stream, resources);
			}

			public static isTypeSupported(): boolean {
				return true;
			}
		},
		URL: url,
		setTimeout,
		clearTimeout,
	} as unknown as Window;
	const createElement = (
		tagName: "canvas" | "img",
	): HTMLCanvasElement | HTMLImageElement => {
			if (tagName === "canvas") {
				const canvas = new FakeCanvas(resources);
				resources.canvases.push(canvas);
				return canvas as unknown as HTMLCanvasElement;
			}
			const image = new FakeImage(resources.loadImages);
			resources.images.push(image);
			return image as unknown as HTMLImageElement;
	};
	return {
		defaultView: ownerWindow,
		createElement,
	} as unknown as Document;
}

class FakeEventTarget {
	private readonly listeners = new Map<string, Set<EventListener>>();

	public addEventListener(type: string, listener: EventListener): void {
		const listeners = this.listeners.get(type) ?? new Set<EventListener>();
		listeners.add(listener);
		this.listeners.set(type, listeners);
	}

	public removeEventListener(type: string, listener: EventListener): void {
		this.listeners.get(type)?.delete(listener);
	}

	public emit(type: string, event: Event): void {
		for (const listener of this.listeners.get(type) ?? []) {
			listener(event);
		}
	}

	public listenerCount(): number {
		return [...this.listeners.values()].reduce(
			(total, listeners) => total + listeners.size,
			0,
		);
	}
}

class FakeStream {
	public readonly track = {
		stopped: false,
		stop: (): void => {
			this.track.stopped = true;
		},
	};

	public getTracks(): MediaStreamTrack[] {
		return [this.track as unknown as MediaStreamTrack];
	}
}

class FakeCanvas {
	public className = "";
	public width = 0;
	public height = 0;
	public removed = false;
	private stream: FakeStream | null = null;

	public constructor(private readonly resources: FakeVideoResources) {}

	public getContext(): CanvasRenderingContext2D {
		return {
			save: (): void => undefined,
			restore: (): void => undefined,
			fillRect: (): void => undefined,
			drawImage: (): void => undefined,
			fillStyle: "",
		} as unknown as CanvasRenderingContext2D;
	}

	public captureStream(): MediaStream {
		this.stream ??= new FakeStream();
		if (!this.resources.streams.includes(this.stream)) {
			this.resources.streams.push(this.stream);
		}
		return this.stream as unknown as MediaStream;
	}

	public remove(): void {
		this.removed = true;
	}
}

class FakeImage extends FakeEventTarget {
	public className = "";
	public alt = "";
	public removed = false;
	private value = "";

	public constructor(private readonly loadImages: boolean) {
		super();
	}

	public get src(): string {
		return this.value;
	}

	public set src(value: string) {
		this.value = value;
		if (this.loadImages) {
			queueMicrotask(() => this.emit("load", new Event("load")));
		}
	}

	public remove(): void {
		this.removed = true;
	}
}

class FakeRecorder extends FakeEventTarget {
	public state: RecordingState = "inactive";
	public stopCalls = 0;

	public constructor(
		private readonly stream: MediaStream,
		resources: FakeVideoResources,
	) {
		super();
		resources.recorders.push(this);
	}

	public start(): void {
		this.state = "recording";
	}

	public stop(): void {
		this.stopCalls += 1;
		if (this.state === "inactive") {
			return;
		}
		this.state = "inactive";
		this.emit(
			"dataavailable",
			{ data: new Blob([new Uint8Array([1, 2, 3])]) } as unknown as Event,
		);
		this.emit("stop", new Event("stop"));
	}
}
