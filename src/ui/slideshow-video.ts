import {
	type MindMapDeckExportFrame,
	type MindMapDeckVideoEncoder,
} from "../slideshow/deck-export";
import {
	MindMapExportError,
	throwIfMindMapExportAborted,
} from "../export/types";

interface DeckVideoElementFactory {
	createElement<K extends keyof HTMLElementTagNameMap>(
		tagName: K,
	): HTMLElementTagNameMap[K];
}

/**
 * Best-effort, offline browser adapter for explicit local WebM export.
 * Unsupported Electron/Chromium builds report a disabled capability instead
 * of falling back to Electron, Node.js, a network service, or a bundled codec.
 */
export function createBrowserMindMapDeckVideoEncoder(
	ownerDocument: Document,
): MindMapDeckVideoEncoder {
	const ownerWindow = ownerDocument.defaultView;
	const supported =
		ownerWindow !== null &&
		typeof ownerWindow.MediaRecorder === "function" &&
		supportsMindMapDeckVideoCanvas(ownerDocument);
	return {
		supported,
		async encode(request) {
			if (!supported || ownerWindow === null) {
				throw new MindMapExportError(
					"Local WebM export is not supported by this browser.",
					"invalid-options",
				);
			}
			return encodeMindMapDeckVideo(ownerDocument, request);
		},
	};
}

function supportsMindMapDeckVideoCanvas(ownerDocument: Document): boolean {
	const canvas = createDeckVideoElement(ownerDocument, "canvas");
	try {
		return typeof canvas.captureStream === "function";
	} finally {
		canvas.remove();
	}
}

async function encodeMindMapDeckVideo(
	ownerDocument: Document,
	request: Parameters<MindMapDeckVideoEncoder["encode"]>[0],
): Promise<Uint8Array> {
	throwIfMindMapExportAborted(request.signal);
	const ownerWindow = ownerDocument.defaultView;
	if (ownerWindow === null) {
		throw new MindMapExportError(
			"The presentation window is no longer available.",
			"scene-unavailable",
		);
	}
	const canvas = createDeckVideoElement(ownerDocument, "canvas");
	canvas.className = "obmind-slideshow-video-canvas";
	canvas.width = request.width;
	canvas.height = request.height;
	let stream: MediaStream | null = null;
	try {
		const context = canvas.getContext("2d");
		if (context === null || typeof canvas.captureStream !== "function") {
			throw new MindMapExportError(
				"The browser cannot create a presentation video surface.",
				"scene-unavailable",
			);
		}
		stream = canvas.captureStream(request.framesPerSecond);
		const Recorder = ownerWindow.MediaRecorder;
		if (typeof Recorder !== "function") {
			throw new MindMapExportError(
				"Local WebM export is not supported by this browser.",
				"invalid-options",
			);
		}
		const mimeType = resolveWebmMimeType(Recorder);
		const recorder = new Recorder(
			stream,
			mimeType === null ? undefined : { mimeType },
		);
		const chunks: Blob[] = [];
		let stopped = false;
		let recordingStarted = false;
		let resolveStopped: () => void = () => undefined;
		let rejectStopped: (reason: unknown) => void = () => undefined;
		const stoppedPromise = new Promise<void>((resolve, reject) => {
			resolveStopped = resolve;
			rejectStopped = reject;
		});
		const onDataAvailable = (event: BlobEvent): void => {
			if (event.data.size > 0) {
				chunks.push(event.data);
			}
		};
		const onStop = (): void => {
			stopped = true;
			resolveStopped();
		};
		const onError = (): void => {
			rejectStopped(
				new MindMapExportError(
					"The browser could not encode the presentation video.",
					"encode-failed",
				),
			);
		};
		recorder.addEventListener("dataavailable", onDataAvailable);
		recorder.addEventListener("stop", onStop);
		recorder.addEventListener("error", onError);
		let stopRequested = false;
		const requestStop = (): boolean => {
			if (recorder.state !== "inactive") {
				try {
					stopRequested = true;
					recorder.stop();
					return true;
				} catch {
					// Cleanup must not replace the original capture/encode failure.
					return false;
				}
			}
			return false;
		};
		const abort = (): void => {
			requestStop();
		};
		request.signal?.addEventListener("abort", abort, { once: true });

		try {
			throwIfMindMapExportAborted(request.signal);
			recorder.start(250);
			recordingStarted = true;
			for (const [index, frame] of request.frames.entries()) {
				throwIfMindMapExportAborted(request.signal);
				const image = await loadFrameImage(ownerDocument, frame, request.signal);
				try {
					drawFrame(context, canvas, image, frame);
				} finally {
					image.remove();
				}
				request.onProgress?.(index + 1, request.frames.length);
				await waitForFrameDuration(ownerWindow, frame.durationMs, request.signal);
			}
			requestStop();
			await stoppedPromise;
			throwIfMindMapExportAborted(request.signal);
			if (chunks.length === 0) {
				throw new MindMapExportError(
					"The browser produced an empty presentation video.",
					"encode-failed",
				);
			}
			return new Uint8Array(
				await new Blob(chunks, { type: "video/webm" }).arrayBuffer(),
			);
		} finally {
			request.signal?.removeEventListener("abort", abort);
			if (recordingStarted && !stopped) {
				if (stopRequested || requestStop()) {
					try {
						await stoppedPromise;
					} catch {
						// The primary encode failure or cancellation remains authoritative.
					}
				}
			}
			recorder.removeEventListener("dataavailable", onDataAvailable);
			recorder.removeEventListener("stop", onStop);
			recorder.removeEventListener("error", onError);
		}
	} finally {
		try {
			if (stream !== null) {
				stopMediaStream(stream);
			}
		} finally {
			canvas.remove();
		}
	}
}

async function loadFrameImage(
	ownerDocument: Document,
	frame: MindMapDeckExportFrame,
	signal?: AbortSignal,
): Promise<HTMLImageElement> {
	throwIfMindMapExportAborted(signal);
	const ownerWindow = ownerDocument.defaultView;
	if (ownerWindow === null) {
		throw new MindMapExportError(
			"The presentation window is no longer available.",
			"scene-unavailable",
		);
	}
	const bytes = new Uint8Array(frame.bytes);
	const url = ownerWindow.URL.createObjectURL(
		new Blob([bytes.buffer], { type: frame.mimeType }),
	);
	const image = createDeckVideoElement(ownerDocument, "img");
	image.className = "obmind-slideshow-video-frame";
	image.alt = "";
	image.src = url;
	try {
		await new Promise<void>((resolve, reject) => {
			const cleanup = (): void => {
				signal?.removeEventListener("abort", onAbort);
				image.removeEventListener("load", onLoad);
				image.removeEventListener("error", onError);
			};
			const onAbort = (): void => {
				cleanup();
				reject(createAbortedExportError());
			};
			const onLoad = (): void => {
				cleanup();
				resolve();
			};
			const onError = (): void => {
				cleanup();
				reject(
					new MindMapExportError(
						"A presentation video frame could not be decoded.",
						"encode-failed",
					),
				);
			};
			signal?.addEventListener("abort", onAbort, { once: true });
			image.addEventListener("load", onLoad, { once: true });
			image.addEventListener("error", onError, { once: true });
		});
		return image;
	} finally {
		ownerWindow.URL.revokeObjectURL(url);
	}
}

function drawFrame(
	context: CanvasRenderingContext2D,
	canvas: HTMLCanvasElement,
	image: HTMLImageElement,
	frame: MindMapDeckExportFrame,
): void {
	context.save();
	context.fillStyle = "#000000";
	context.fillRect(0, 0, canvas.width, canvas.height);
	const scale = Math.min(
		canvas.width / frame.pixelWidth,
		canvas.height / frame.pixelHeight,
	);
	const width = frame.pixelWidth * scale;
	const height = frame.pixelHeight * scale;
	context.drawImage(
		image,
		(canvas.width - width) / 2,
		(canvas.height - height) / 2,
		width,
		height,
	);
	context.restore();
}

function createDeckVideoElement<K extends "canvas" | "img">(
	ownerDocument: Document,
	tagName: K,
): HTMLElementTagNameMap[K] {
	const factory: DeckVideoElementFactory = ownerDocument;
	return factory.createElement(tagName);
}

function waitForFrameDuration(
	ownerWindow: Window,
	durationMs: number,
	signal?: AbortSignal,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const timer = ownerWindow.setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, durationMs);
		const onAbort = (): void => {
			ownerWindow.clearTimeout(timer);
			reject(createAbortedExportError());
		};
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

function resolveWebmMimeType(Recorder: typeof MediaRecorder): string | null {
	for (const candidate of [
		"video/webm;codecs=vp9",
		"video/webm;codecs=vp8",
		"video/webm",
	]) {
		if (Recorder.isTypeSupported(candidate)) {
			return candidate;
		}
	}
	return null;
}

function stopMediaStream(stream: MediaStream): void {
	for (const track of stream.getTracks()) {
		track.stop();
	}
}

function createAbortedExportError(): MindMapExportError {
	return new MindMapExportError("The presentation export was cancelled.", "aborted");
}
