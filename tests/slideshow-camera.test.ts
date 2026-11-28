import { describe, expect, it } from "vitest";

import {
	beginMindMapSlideshowCameraTransition,
	cancelMindMapSlideshowCameraTransition,
	createMindMapSlideshowCameraState,
	isMindMapSlideshowCameraTransitionActive,
	sampleMindMapSlideshowCameraState,
} from "../src/slideshow/camera";
import { resolveMindMapSlideshowMotionPolicy } from "../src/slideshow/motion-policy";

describe("MindMap slideshow camera transitions", () => {
	it("samples a smooth viewport transition and completes it without mutation", () => {
		const initial = createMindMapSlideshowCameraState({
			centerX: 0,
			centerY: 10,
			scale: 1,
		});
		const moving = beginMindMapSlideshowCameraTransition(
			initial,
			{ centerX: 100, centerY: 50, scale: 3 },
			{
				atMs: 0,
				motion: resolveMindMapSlideshowMotionPolicy({
					prefersReducedMotion: false,
					cameraTransitionDurationMs: 100,
				}),
			},
		);

		expect(initial.transition).toBeNull();
		expect(moving.transition?.id).toBe(1);
		const middle = sampleMindMapSlideshowCameraState(moving, 50);
		expect(middle.viewport).toEqual({ centerX: 50, centerY: 30, scale: 2 });
		expect(isMindMapSlideshowCameraTransitionActive(middle, 50)).toBe(true);

		const completed = sampleMindMapSlideshowCameraState(middle, 100);
		expect(completed).toMatchObject({
			viewport: { centerX: 100, centerY: 50, scale: 3 },
			transition: null,
		});
		expect(isMindMapSlideshowCameraTransitionActive(completed)).toBe(false);
	});

	it("cancels at the sampled position and ignores stale cancellation IDs", () => {
		const moving = beginMindMapSlideshowCameraTransition(
			createMindMapSlideshowCameraState({ centerX: 0, centerY: 0, scale: 1 }),
			{ centerX: 100, centerY: 0, scale: 1 },
			{
				atMs: 0,
				motion: resolveMindMapSlideshowMotionPolicy({
					prefersReducedMotion: false,
					cameraTransitionDurationMs: 100,
				}),
			},
		);
		const cancelled = cancelMindMapSlideshowCameraTransition(moving, 25, 1);
		expect(cancelled.transition).toBeNull();
		expect(cancelled.viewport.centerX).toBeCloseTo(15.625);
		expect(sampleMindMapSlideshowCameraState(cancelled, 100).viewport.centerX).toBeCloseTo(
			15.625,
		);

		const retargeted = beginMindMapSlideshowCameraTransition(
			moving,
			{ centerX: 40, centerY: 20, scale: 2 },
			{
				atMs: 25,
				motion: resolveMindMapSlideshowMotionPolicy({
					prefersReducedMotion: false,
					cameraTransitionDurationMs: 100,
				}),
			},
		);
		expect(retargeted.transition?.id).toBe(2);
		expect(retargeted.transition?.from.centerX).toBeCloseTo(15.625);
		const staleCancel = cancelMindMapSlideshowCameraTransition(retargeted, 30, 1);
		expect(staleCancel.transition?.id).toBe(2);
	});

	it("applies a target immediately when reduced motion is active", () => {
		const state = beginMindMapSlideshowCameraTransition(
			createMindMapSlideshowCameraState({ centerX: 1, centerY: 2, scale: 1 }),
			{ centerX: 30, centerY: 40, scale: 1.5 },
			{
				atMs: 10,
				motion: resolveMindMapSlideshowMotionPolicy({
					prefersReducedMotion: true,
				}),
			},
		);

		expect(state).toEqual({
			viewport: { centerX: 30, centerY: 40, scale: 1.5 },
			transition: null,
			nextTransitionId: 1,
		});
	});
});
