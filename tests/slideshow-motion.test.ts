import { describe, expect, it } from "vitest";

import {
	DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY,
	resolveMindMapSlideshowMotionPolicy,
} from "../src/slideshow/motion-policy";

describe("MindMap slideshow motion policy", () => {
	it("resolves host-supplied full-motion timing without reading browser state", () => {
		const policy = resolveMindMapSlideshowMotionPolicy({
			prefersReducedMotion: false,
			cameraTransitionDurationMs: 480,
			childRevealDurationMs: 210,
			childRevealGapMs: 55,
		});

		expect(policy).toEqual({
			mode: "full",
			prefersReducedMotion: false,
			cameraTransitionDurationMs: 480,
			childRevealDurationMs: 210,
			childRevealGapMs: 55,
		});
		expect(DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY.mode).toBe("full");
	});

	it("turns all slideshow visual timing into immediate transitions for reduced motion", () => {
		const policy = resolveMindMapSlideshowMotionPolicy({
			prefersReducedMotion: true,
			cameraTransitionDurationMs: 480,
			childRevealDurationMs: 210,
			childRevealGapMs: 55,
		});

		expect(policy).toEqual({
			mode: "reduced",
			prefersReducedMotion: true,
			cameraTransitionDurationMs: 0,
			childRevealDurationMs: 0,
			childRevealGapMs: 0,
		});
	});

	it("rejects invalid strategy input", () => {
		expect(() =>
			resolveMindMapSlideshowMotionPolicy({
				prefersReducedMotion: false,
				cameraTransitionDurationMs: -1,
			}),
		).toThrow(RangeError);
		expect(() =>
			resolveMindMapSlideshowMotionPolicy({
				prefersReducedMotion: false,
				childRevealGapMs: Number.NaN,
			}),
		).toThrow(RangeError);
	});
});
