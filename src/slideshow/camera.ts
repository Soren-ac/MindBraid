import type { MindMapViewportState } from "../presentation/presentation";
import {
	DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY,
	type MindMapSlideshowMotionPolicy,
} from "./motion-policy";

export type MindMapSlideshowCameraEasing = "smoothstep";

/**
 * One host-driven camera transition. The transition is pure data: renderers
 * sample it from their own animation frame, timer, or test clock.
 */
export interface MindMapSlideshowCameraTransition {
	readonly id: number;
	readonly startedAtMs: number;
	readonly durationMs: number;
	readonly from: MindMapViewportState;
	readonly target: MindMapViewportState;
	readonly easing: MindMapSlideshowCameraEasing;
}

export interface MindMapSlideshowCameraState {
	/** The last sampled camera position. */
	readonly viewport: MindMapViewportState;
	readonly transition: MindMapSlideshowCameraTransition | null;
	/** The next transition ID; lets a host discard stale animation callbacks. */
	readonly nextTransitionId: number;
}

export interface MindMapSlideshowCameraTransitionOptions {
	readonly atMs: number;
	readonly motion?: MindMapSlideshowMotionPolicy;
}

/** Creates an ownership-safe camera state for one presentation tab. */
export function createMindMapSlideshowCameraState(
	viewport: MindMapViewportState,
): MindMapSlideshowCameraState {
	assertViewport(viewport, "viewport");
	return {
		viewport: cloneViewport(viewport),
		transition: null,
		nextTransitionId: 1,
	};
}

export function cloneMindMapSlideshowCameraState(
	state: MindMapSlideshowCameraState,
): MindMapSlideshowCameraState {
	assertCameraState(state);
	return {
		viewport: cloneViewport(state.viewport),
		transition:
			state.transition === null
				? null
				: cloneMindMapSlideshowCameraTransition(state.transition),
		nextTransitionId: state.nextTransitionId,
	};
}

export function cloneMindMapSlideshowCameraTransition(
	transition: MindMapSlideshowCameraTransition,
): MindMapSlideshowCameraTransition {
	assertTransition(transition);
	return {
		id: transition.id,
		startedAtMs: transition.startedAtMs,
		durationMs: transition.durationMs,
		from: cloneViewport(transition.from),
		target: cloneViewport(transition.target),
		easing: transition.easing,
	};
}

/**
 * Starts a smooth transition from the position sampled at `atMs`. Starting a
 * second transition implicitly cancels the prior one without a camera jump.
 */
export function beginMindMapSlideshowCameraTransition(
	state: MindMapSlideshowCameraState,
	target: MindMapViewportState,
	options: MindMapSlideshowCameraTransitionOptions,
): MindMapSlideshowCameraState {
	assertViewport(target, "target");
	const atMs = normalizeTimestamp(options.atMs);
	const sampled = sampleMindMapSlideshowCameraState(state, atMs);
	const motion = options.motion ?? DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY;
	assertMotionPolicy(motion);

	if (
		motion.cameraTransitionDurationMs === 0 ||
		viewportsEqual(sampled.viewport, target)
	) {
		return {
			viewport: cloneViewport(target),
			transition: null,
			nextTransitionId: sampled.nextTransitionId,
		};
	}

	const id = sampled.nextTransitionId;
	return {
		viewport: cloneViewport(sampled.viewport),
		transition: {
			id,
			startedAtMs: atMs,
			durationMs: motion.cameraTransitionDurationMs,
			from: cloneViewport(sampled.viewport),
			target: cloneViewport(target),
			easing: "smoothstep",
		},
		nextTransitionId: id + 1,
	};
}

/**
 * Samples a transition at a caller-owned monotonic timestamp. The result can
 * replace the prior state; neither state nor its transition is mutated.
 */
export function sampleMindMapSlideshowCameraState(
	state: MindMapSlideshowCameraState,
	atMs: number,
): MindMapSlideshowCameraState {
	assertCameraState(state);
	const timestamp = normalizeTimestamp(atMs);
	const transition = state.transition;
	if (transition === null) {
		return cloneMindMapSlideshowCameraState(state);
	}

	const progress = resolveTransitionProgress(transition, timestamp);
	const viewport = interpolateViewport(
		transition.from,
		transition.target,
		easeSmoothstep(progress),
	);
	return {
		viewport,
		transition:
			progress >= 1 ? null : cloneMindMapSlideshowCameraTransition(transition),
		nextTransitionId: state.nextTransitionId,
	};
}

/**
 * Stops a transition at its current sampled position. An optional expected ID
 * makes late callbacks harmless when a newer transition already owns the tab.
 */
export function cancelMindMapSlideshowCameraTransition(
	state: MindMapSlideshowCameraState,
	atMs: number,
	expectedTransitionId?: number,
): MindMapSlideshowCameraState {
	const sampled = sampleMindMapSlideshowCameraState(state, atMs);
	const transition = sampled.transition;
	if (
		transition === null ||
		(expectedTransitionId !== undefined &&
			expectedTransitionId !== transition.id)
	) {
		return sampled;
	}
	return {
		viewport: cloneViewport(sampled.viewport),
		transition: null,
		nextTransitionId: sampled.nextTransitionId,
	};
}

export function isMindMapSlideshowCameraTransitionActive(
	state: MindMapSlideshowCameraState,
	atMs?: number,
): boolean {
	assertCameraState(state);
	if (state.transition === null) {
		return false;
	}
	if (atMs === undefined) {
		return true;
	}
	return resolveTransitionProgress(state.transition, normalizeTimestamp(atMs)) < 1;
}

function assertCameraState(state: MindMapSlideshowCameraState): void {
	assertViewport(state.viewport, "state.viewport");
	if (!Number.isSafeInteger(state.nextTransitionId) || state.nextTransitionId < 1) {
		throw new RangeError("nextTransitionId must be a positive safe integer.");
	}
	if (state.transition !== null) {
		assertTransition(state.transition);
	}
}

function assertTransition(transition: MindMapSlideshowCameraTransition): void {
	if (!Number.isSafeInteger(transition.id) || transition.id < 1) {
		throw new RangeError("transition.id must be a positive safe integer.");
	}
	normalizeTimestamp(transition.startedAtMs);
	if (!Number.isFinite(transition.durationMs) || transition.durationMs <= 0) {
		throw new RangeError("transition.durationMs must be a finite positive number.");
	}
	if (transition.easing !== "smoothstep") {
		throw new TypeError("Unsupported slideshow camera easing.");
	}
	assertViewport(transition.from, "transition.from");
	assertViewport(transition.target, "transition.target");
}

function assertMotionPolicy(policy: MindMapSlideshowMotionPolicy): void {
	if (
		!Number.isFinite(policy.cameraTransitionDurationMs) ||
		policy.cameraTransitionDurationMs < 0
	) {
		throw new RangeError(
			"motion.cameraTransitionDurationMs must be a finite non-negative number.",
		);
	}
}

function assertViewport(viewport: MindMapViewportState, name: string): void {
	if (!Number.isFinite(viewport.centerX) || !Number.isFinite(viewport.centerY)) {
		throw new RangeError(`${name} center coordinates must be finite.`);
	}
	if (!Number.isFinite(viewport.scale) || viewport.scale <= 0) {
		throw new RangeError(`${name}.scale must be a finite positive number.`);
	}
}

function cloneViewport(viewport: MindMapViewportState): MindMapViewportState {
	return {
		centerX: viewport.centerX,
		centerY: viewport.centerY,
		scale: viewport.scale,
	};
}

function normalizeTimestamp(value: number): number {
	if (!Number.isFinite(value) || value < 0) {
		throw new RangeError("A slideshow camera timestamp must be finite and non-negative.");
	}
	return value;
}

function resolveTransitionProgress(
	transition: MindMapSlideshowCameraTransition,
	atMs: number,
): number {
	if (atMs <= transition.startedAtMs) {
		return 0;
	}
	return Math.min(1, (atMs - transition.startedAtMs) / transition.durationMs);
}

function interpolateViewport(
	from: MindMapViewportState,
	target: MindMapViewportState,
	progress: number,
): MindMapViewportState {
	return {
		centerX: from.centerX + (target.centerX - from.centerX) * progress,
		centerY: from.centerY + (target.centerY - from.centerY) * progress,
		scale: from.scale + (target.scale - from.scale) * progress,
	};
}

function easeSmoothstep(progress: number): number {
	return progress * progress * (3 - 2 * progress);
}

function viewportsEqual(
	left: MindMapViewportState,
	right: MindMapViewportState,
): boolean {
	return (
		left.centerX === right.centerX &&
		left.centerY === right.centerY &&
		left.scale === right.scale
	);
}
