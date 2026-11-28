/**
 * Motion preferences are resolved by the host and passed in explicitly.
 * This module deliberately does not call `matchMedia`, so it stays usable in
 * tests, exports, and future non-DOM renderers.
 */
export interface MindMapSlideshowMotionPolicyInput {
	/** The host's current `prefers-reduced-motion` result. */
	readonly prefersReducedMotion: boolean;
	/** Normal-motion duration for one camera transition. */
	readonly cameraTransitionDurationMs?: number;
	/** Normal-motion duration for one child reveal. */
	readonly childRevealDurationMs?: number;
	/** Gap after one child reveal before the next begins. */
	readonly childRevealGapMs?: number;
}

export type MindMapSlideshowMotionMode = "full" | "reduced";

/**
 * A resolved, renderer-neutral animation policy. Reduced motion is immediate
 * for every time-based visual operation owned by the slideshow core.
 */
export interface MindMapSlideshowMotionPolicy {
	readonly mode: MindMapSlideshowMotionMode;
	readonly prefersReducedMotion: boolean;
	readonly cameraTransitionDurationMs: number;
	readonly childRevealDurationMs: number;
	readonly childRevealGapMs: number;
}

export const DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY_INPUT: Readonly<MindMapSlideshowMotionPolicyInput> = {
	prefersReducedMotion: false,
	cameraTransitionDurationMs: 320,
	childRevealDurationMs: 180,
	childRevealGapMs: 90,
};

export const DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY: Readonly<MindMapSlideshowMotionPolicy> = {
	mode: "full",
	prefersReducedMotion: false,
	cameraTransitionDurationMs: 320,
	childRevealDurationMs: 180,
	childRevealGapMs: 90,
};

/**
 * Builds the shared policy from a host-owned preference snapshot. Callers
 * should re-resolve when that snapshot changes; no global environment is read.
 */
export function resolveMindMapSlideshowMotionPolicy(
	input: MindMapSlideshowMotionPolicyInput,
): MindMapSlideshowMotionPolicy {
	if (typeof input.prefersReducedMotion !== "boolean") {
		throw new TypeError("prefersReducedMotion must be a boolean.");
	}

	const cameraTransitionDurationMs = normalizeDuration(
		input.cameraTransitionDurationMs,
		DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY.cameraTransitionDurationMs,
		"cameraTransitionDurationMs",
	);
	const childRevealDurationMs = normalizeDuration(
		input.childRevealDurationMs,
		DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY.childRevealDurationMs,
		"childRevealDurationMs",
	);
	const childRevealGapMs = normalizeDuration(
		input.childRevealGapMs,
		DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY.childRevealGapMs,
		"childRevealGapMs",
	);

	if (input.prefersReducedMotion) {
		return {
			mode: "reduced",
			prefersReducedMotion: true,
			cameraTransitionDurationMs: 0,
			childRevealDurationMs: 0,
			childRevealGapMs: 0,
		};
	}

	return {
		mode: "full",
		prefersReducedMotion: false,
		cameraTransitionDurationMs,
		childRevealDurationMs,
		childRevealGapMs,
	};
}

function normalizeDuration(
	value: number | undefined,
	fallback: number,
	name: string,
): number {
	const duration = value ?? fallback;
	if (!Number.isFinite(duration) || duration < 0) {
		throw new RangeError(`${name} must be a finite non-negative number.`);
	}
	return duration;
}
