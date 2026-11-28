import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createMindMapSlideshowPlan } from "../src/slideshow/slideshow-plan";
import { MindMapSlideshowSpeakerSession } from "../src/slideshow/speaker-session";

function createFixture() {
	const document = parseMarkdown("# A\n## B\n# C", "Demo.md", "Demo");
	return { document, plan: createMindMapSlideshowPlan(document) };
}

function requireStepId(
	plan: ReturnType<typeof createMindMapSlideshowPlan>,
	index: number,
): string {
	const step = plan.steps[index];
	if (step === undefined) {
		throw new Error(`Expected slideshow step ${String(index)}.`);
	}
	return step.id;
}

describe("MindMap slideshow speaker session", () => {
	it("exposes current/next pages and advances only from explicit clock ticks", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 100, {
			autoPlay: { enabled: true, intervalMs: 1_000 },
		});

		expect(session.getPages()).toMatchObject({
			current: { id: plan.steps[0]?.id },
			next: { id: plan.steps[1]?.id },
		});
		session.tick(600);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 0,
			timer: { elapsedMs: 500, pageElapsedMs: 500 },
			autoPlay: { remainingMs: 500 },
		});

		session.tick(1_100);
		expect(session.getState()).toMatchObject({
			status: "playing",
			currentStepIndex: 1,
			timer: { elapsedMs: 1_000, pageElapsedMs: 0 },
			autoPlay: { remainingMs: 1_000 },
		});
	});

	it("pauses its timer, resumes without charging paused time, and supports manual pages", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 1_000 },
		});
		session.tick(300);
		session.pause(500);
		expect(session.getState()).toMatchObject({
			status: "paused",
			timer: { elapsedMs: 500, pageElapsedMs: 500 },
		});
		session.tick(5_000);
		expect(session.getState().timer.elapsedMs).toBe(500);

		session.resume(5_000);
		session.tick(5_400);
		expect(session.getState()).toMatchObject({
			status: "playing",
			timer: { elapsedMs: 900, pageElapsedMs: 900 },
		});

		session.next(5_400);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 1,
			timer: { pageElapsedMs: 0 },
		});
		session.last(5_400);
		expect(session.getState()).toMatchObject({
			status: "finished",
			currentStepIndex: plan.steps.length - 1,
		});
		session.previous(5_400);
		expect(session.getState()).toMatchObject({
			status: "playing",
			currentStepIndex: plan.steps.length - 2,
		});
	});

	it("stops automatic playback on the final page and stops the active timer there", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 100 },
		});
		const finishAtMs = (plan.steps.length - 1) * 100;
		session.tick(finishAtMs);

		expect(session.getState()).toMatchObject({
			status: "finished",
			currentStepIndex: plan.steps.length - 1,
			timer: { elapsedMs: finishAtMs },
			autoPlay: { remainingMs: 0 },
		});
		session.tick(finishAtMs + 1_000);
		expect(session.getState().timer.elapsedMs).toBe(finishAtMs);
	});

	it("uses saved Deck timing for individual slides and progressive reveal steps", () => {
		const { plan } = createFixture();
		const firstStepId = requireStepId(plan, 0);
		const manualRevealStepId = requireStepId(plan, 1);
		const laterRevealStepId = requireStepId(plan, 2);
		const suppliedTiming = [
			{ stepId: firstStepId, durationMs: 100 },
			{ stepId: manualRevealStepId, durationMs: null },
			{ stepId: laterRevealStepId, durationMs: 250 },
		];
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 1_000 },
			stepTiming: suppliedTiming,
		});
		// Caller-owned timing input is cloned at the session boundary.
		suppliedTiming[0] = { stepId: firstStepId, durationMs: 9_999 };

		expect(session.getState().autoPlay).toMatchObject({
			intervalMs: 1_000,
			pageDurationMs: 100,
			remainingMs: 100,
		});
		session.tick(100);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 1,
			autoPlay: { pageDurationMs: null, remainingMs: 0 },
		});

		// Explicit null is a manual stage, not a fallback to the previous page's
		// duration or the Quick Presentation interval.
		session.tick(4_100);
		expect(session.getState()).toMatchObject({
			status: "playing",
			currentStepIndex: 1,
			timer: { pageElapsedMs: 4_000 },
			autoPlay: { pageDurationMs: null, remainingMs: 0 },
		});

		session.next(4_100);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 2,
			timer: { pageElapsedMs: 0 },
			autoPlay: { pageDurationMs: 250, remainingMs: 250 },
		});
		session.tick(4_349);
		expect(session.getState().autoPlay.remainingMs).toBe(1);
		// The next reveal phase uses its own 250ms duration, rather than the
		// fallback interval or the manual phase that preceded it.
		session.tick(4_350);
		expect(session.getState()).toMatchObject({
			status: "finished",
			currentStepIndex: 3,
			autoPlay: { pageDurationMs: 1_000, remainingMs: 0 },
		});
	});

	it("preserves per-step timing through pause, resume, and manual page jumps", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 1_000 },
			stepTiming: [
				{ stepId: requireStepId(plan, 0), durationMs: 900 },
				{ stepId: requireStepId(plan, 1), durationMs: 400 },
				{ stepId: requireStepId(plan, 2), durationMs: 700 },
			],
		});

		session.tick(300);
		session.pause(500);
		expect(session.getState()).toMatchObject({
			status: "paused",
			timer: { elapsedMs: 500, pageElapsedMs: 500 },
			autoPlay: { pageDurationMs: 900, remainingMs: 400 },
		});
		session.resume(5_000);
		session.tick(5_200);
		expect(session.getState().autoPlay.remainingMs).toBe(200);

		// A presenter jump intentionally resets the target step's own duration.
		session.next(5_200);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 1,
			timer: { pageElapsedMs: 0 },
			autoPlay: { pageDurationMs: 400, remainingMs: 400 },
		});
		session.previous(5_200);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 0,
			timer: { pageElapsedMs: 0 },
			autoPlay: { pageDurationMs: 900, remainingMs: 900 },
		});
	});

	it("keeps Quick Presentation on its fixed fallback interval without timing overrides", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0, {
			autoPlay: { enabled: true, intervalMs: 1_234 },
		});

		expect(session.getState()).toMatchObject({
			autoPlay: { pageDurationMs: 1_234, remainingMs: 1_234 },
			stepTiming: [],
		});
		session.tick(1_234);
		expect(session.getState()).toMatchObject({
			currentStepIndex: 1,
			autoPlay: { pageDurationMs: 1_234, remainingMs: 1_234 },
		});
	});

	it("keeps blackout, spotlight, and laser pointer state isolated from callers", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0);
		const spotlight = {
			enabled: true,
			center: { x: 20, y: 30 },
			radius: 80,
		};
		const laserPointer = {
			enabled: true,
			position: { x: 40, y: 50 },
		};
		session.setBlackout(true);
		session.setSpotlight(spotlight);
		session.setLaserPointer(laserPointer);
		spotlight.center.x = 999;
		laserPointer.position.y = 999;

		expect(session.getState()).toMatchObject({
			blackout: true,
			spotlight: { enabled: true, center: { x: 20, y: 30 }, radius: 80 },
			laserPointer: { enabled: true, position: { x: 40, y: 50 } },
		});
		expect(session.toggleBlackout().blackout).toBe(false);
	});

	it("marks the companion route stale before a source-mismatched control changes pages", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		session.start(plan, 0);

		session.next(10, { path: plan.path, revision: "different" });
		expect(session.getState()).toMatchObject({
			status: "stale",
			staleReason: "source-revision-changed",
			currentStepIndex: 0,
		});
	});

	it("supports initialStepIndex on start and O(1) goTo navigation", () => {
		const { plan } = createFixture();
		const session = new MindMapSlideshowSpeakerSession();
		const started = session.start(plan, 100, {
			initialStepIndex: 1,
			autoPlay: { enabled: true, intervalMs: 1_000 },
		});
		expect(started.currentStepIndex).toBe(1);
		expect(started.status).toBe("playing");

		session.tick(450);
		session.goTo(plan.steps.length - 1, 500);
		expect(session.getState()).toMatchObject({
			status: "finished",
			currentStepIndex: plan.steps.length - 1,
			timer: { pageElapsedMs: 0 },
		});

		session.goTo(0, 600);
		expect(session.getState()).toMatchObject({
			status: "playing",
			currentStepIndex: 0,
			timer: { pageElapsedMs: 0 },
			autoPlay: { remainingMs: 1_000 },
		});
	});
});
