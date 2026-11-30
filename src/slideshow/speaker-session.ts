import {
	cloneMindMapSlideshowPlan,
	cloneMindMapSlideshowStep,
	isMindMapSlideshowSourceCurrent,
	normalizeMindMapSlideshowSource,
	type MindMapSlideshowPlan,
	type MindMapSlideshowSourceInput,
	type MindMapSlideshowStaleReason,
	type MindMapSlideshowStep,
} from "./slideshow";

export type MindMapSlideshowSpeakerStatus =
	| "inactive"
	| "playing"
	| "paused"
	| "stale"
	| "finished";

export interface MindMapSlideshowSpeakerTimerState {
	/** Elapsed active presentation time; paused and stale time is excluded. */
	readonly elapsedMs: number;
	/** Elapsed active time for the page currently being presented. */
	readonly pageElapsedMs: number;
	/** Last host-supplied monotonic timestamp used by the session. */
	readonly lastTickAtMs: number | null;
}

export interface MindMapSlideshowSpeakerAutoPlayState {
	readonly enabled: boolean;
	/**
	 * The fallback duration used when the current route step has no explicit
	 * timing rule. Quick Presentation only uses this value, preserving its
	 * original fixed-interval behavior.
	 */
	readonly intervalMs: number;
	/**
	 * Resolved duration for the current route step. `null` means that this page
	 * is intentionally manual even while automatic playback is enabled.
	 */
	readonly pageDurationMs: number | null;
	/** Time until the current page advances while playback is active. */
	readonly remainingMs: number;
}

export interface MindMapSlideshowSpeakerAutoPlayInput {
	readonly enabled: boolean;
	readonly intervalMs?: number;
}

/**
 * One optional timing override for a route step. Saved Deck playback can
 * assign a duration independently to every slide and every progressive reveal
 * phase because each phase is represented by a distinct route-step ID.
 *
 * `null` explicitly disables automatic advancement for that step. Omitting a
 * step from `MindMapSlideshowSpeakerStartOptions.stepTiming` falls back to
 * `autoPlay.intervalMs`, retaining Quick Presentation's legacy behavior.
 */
export interface MindMapSlideshowSpeakerStepTiming {
	readonly stepId: string;
	readonly durationMs: number | null;
}

/** A point in renderer-neutral scene coordinates. */
export interface MindMapSlideshowScenePoint {
	readonly x: number;
	readonly y: number;
}

export interface MindMapSlideshowSpotlightState {
	readonly enabled: boolean;
	readonly center: MindMapSlideshowScenePoint | null;
	readonly radius: number;
}

export interface MindMapSlideshowLaserPointerState {
	readonly enabled: boolean;
	readonly position: MindMapSlideshowScenePoint | null;
}

/**
 * Per-tab presenter state. It is a presentation-only companion to the route
 * cursor: it never reads source content, owns no browser timer, and makes no
 * Markdown or annotation changes.
 */
export interface MindMapSlideshowSpeakerState {
	readonly status: MindMapSlideshowSpeakerStatus;
	readonly plan: MindMapSlideshowPlan | null;
	readonly currentStepIndex: number;
	readonly timer: MindMapSlideshowSpeakerTimerState;
	readonly autoPlay: MindMapSlideshowSpeakerAutoPlayState;
	/** Immutable per-step timing configuration captured when the session starts. */
	readonly stepTiming: readonly MindMapSlideshowSpeakerStepTiming[];
	readonly blackout: boolean;
	readonly spotlight: MindMapSlideshowSpotlightState;
	readonly laserPointer: MindMapSlideshowLaserPointerState;
	readonly staleReason: MindMapSlideshowStaleReason | null;
}

export interface MindMapSlideshowSpeakerStartOptions {
	readonly autoPlay?: MindMapSlideshowSpeakerAutoPlayInput;
	/**
	 * Optional saved-Deck timing overrides. Unknown route-step IDs are ignored
	 * so a host may pass a deck-wide timing collection when starting at a later
	 * slide. Duplicate IDs and invalid durations are rejected.
	 */
	readonly stepTiming?: readonly MindMapSlideshowSpeakerStepTiming[];
	/** Lets a host open presenter controls before the first page starts moving. */
	readonly startPaused?: boolean;
	/** Optional zero-based initial route step index. Defaults to `0`. */
	readonly initialStepIndex?: number;
}

export interface MindMapSlideshowSpeakerPages {
	readonly current: MindMapSlideshowStep | null;
	readonly next: MindMapSlideshowStep | null;
}

export const DEFAULT_MIND_MAP_SLIDESHOW_AUTO_PLAY_INTERVAL_MS = 30_000;
export const DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS = 120;
export const MIN_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS = 60;
export const MAX_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS = 360;
export const MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS_STEP = 20;

export function clampMindMapSlideshowSpotlightRadius(radius: number): number {
	if (!Number.isFinite(radius)) {
		return DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS;
	}
	return Math.round(
		Math.min(
			MAX_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
			Math.max(MIN_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS, radius),
		),
	);
}

export function createInactiveMindMapSlideshowSpeakerState(): MindMapSlideshowSpeakerState {
	return {
		status: "inactive",
		plan: null,
		currentStepIndex: 0,
		timer: {
			elapsedMs: 0,
			pageElapsedMs: 0,
			lastTickAtMs: null,
		},
		autoPlay: {
			enabled: false,
			intervalMs: DEFAULT_MIND_MAP_SLIDESHOW_AUTO_PLAY_INTERVAL_MS,
			pageDurationMs: null,
			remainingMs: 0,
		},
		stepTiming: [],
		blackout: false,
		spotlight: {
			enabled: false,
			center: null,
			radius: DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
		},
		laserPointer: {
			enabled: false,
			position: null,
		},
		staleReason: null,
	};
}

export function cloneMindMapSlideshowSpeakerState(
	state: MindMapSlideshowSpeakerState,
): MindMapSlideshowSpeakerState {
	assertSpeakerState(state);
	return {
		status: state.status,
		plan: state.plan === null ? null : cloneMindMapSlideshowPlan(state.plan),
		currentStepIndex: state.currentStepIndex,
		timer: {
			elapsedMs: state.timer.elapsedMs,
			pageElapsedMs: state.timer.pageElapsedMs,
			lastTickAtMs: state.timer.lastTickAtMs,
		},
		autoPlay: {
			enabled: state.autoPlay.enabled,
			intervalMs: state.autoPlay.intervalMs,
			pageDurationMs: state.autoPlay.pageDurationMs,
			remainingMs: state.autoPlay.remainingMs,
		},
		stepTiming: cloneMindMapSlideshowSpeakerStepTiming(state.stepTiming),
		blackout: state.blackout,
		spotlight: cloneMindMapSlideshowSpotlightState(state.spotlight),
		laserPointer: cloneMindMapSlideshowLaserPointerState(state.laserPointer),
		staleReason: state.staleReason,
	};
}

export function cloneMindMapSlideshowSpotlightState(
	state: MindMapSlideshowSpotlightState,
): MindMapSlideshowSpotlightState {
	assertSpotlightState(state);
	return {
		enabled: state.enabled,
		center: state.center === null ? null : cloneScenePoint(state.center),
		radius: state.radius,
	};
}

export function cloneMindMapSlideshowLaserPointerState(
	state: MindMapSlideshowLaserPointerState,
): MindMapSlideshowLaserPointerState {
	assertLaserPointerState(state);
	return {
		enabled: state.enabled,
		position: state.position === null ? null : cloneScenePoint(state.position),
	};
}

export function getMindMapSlideshowSpeakerCurrentPage(
	state: MindMapSlideshowSpeakerState,
): MindMapSlideshowStep | null {
	assertSpeakerState(state);
	const step = state.plan?.steps[state.currentStepIndex];
	return step === undefined ? null : cloneMindMapSlideshowStep(step);
}

export function getMindMapSlideshowSpeakerNextPage(
	state: MindMapSlideshowSpeakerState,
): MindMapSlideshowStep | null {
	assertSpeakerState(state);
	const step = state.plan?.steps[state.currentStepIndex + 1];
	return step === undefined ? null : cloneMindMapSlideshowStep(step);
}

export function getMindMapSlideshowSpeakerPages(
	state: MindMapSlideshowSpeakerState,
): MindMapSlideshowSpeakerPages {
	return {
		current: getMindMapSlideshowSpeakerCurrentPage(state),
		next: getMindMapSlideshowSpeakerNextPage(state),
	};
}

export function isMindMapSlideshowSpeakerActive(
	state: MindMapSlideshowSpeakerState,
): boolean {
	return (
		state.status === "playing" ||
		state.status === "paused" ||
		state.status === "finished"
	);
}

/**
 * Applies host clock progress to one immutable session snapshot. A caller can
 * suppress automatic page changes while handling a manual presenter command.
 */
export function advanceMindMapSlideshowSpeakerState(
	state: MindMapSlideshowSpeakerState,
	nowMs: number,
	allowAutoAdvance = true,
): MindMapSlideshowSpeakerState {
	assertSpeakerState(state);
	const timestamp = normalizeTimestamp(nowMs);
	const base = cloneMindMapSlideshowSpeakerState(state);
	if (base.status !== "playing" || base.timer.lastTickAtMs === null) {
		return base;
	}

	const effectiveTimestamp = Math.max(base.timer.lastTickAtMs, timestamp);
	let remainingDeltaMs = effectiveTimestamp - base.timer.lastTickAtMs;
	let status: MindMapSlideshowSpeakerStatus = base.status;
	let currentStepIndex = base.currentStepIndex;
	let elapsedMs = base.timer.elapsedMs;
	let pageElapsedMs = base.timer.pageElapsedMs;
	let autoPlayRemainingMs = base.autoPlay.remainingMs;
	let pageDurationMs = base.autoPlay.pageDurationMs;
	const lastStepIndex = (base.plan?.steps.length ?? 1) - 1;

	if (
		!allowAutoAdvance ||
		!base.autoPlay.enabled ||
		pageDurationMs === null
	) {
		elapsedMs += remainingDeltaMs;
		pageElapsedMs += remainingDeltaMs;
		if (base.autoPlay.enabled && pageDurationMs !== null) {
			autoPlayRemainingMs = Math.max(
				0,
				autoPlayRemainingMs - remainingDeltaMs,
			);
		}
		remainingDeltaMs = 0;
	} else {
		while (remainingDeltaMs > 0 && status === "playing") {
			if (autoPlayRemainingMs > remainingDeltaMs) {
				elapsedMs += remainingDeltaMs;
				pageElapsedMs += remainingDeltaMs;
				autoPlayRemainingMs -= remainingDeltaMs;
				remainingDeltaMs = 0;
				continue;
			}

			elapsedMs += autoPlayRemainingMs;
			pageElapsedMs += autoPlayRemainingMs;
			remainingDeltaMs -= autoPlayRemainingMs;
			if (currentStepIndex >= lastStepIndex) {
				status = "finished";
				autoPlayRemainingMs = 0;
				break;
			}

			currentStepIndex += 1;
			pageElapsedMs = 0;
			pageDurationMs = resolveMindMapSlideshowSpeakerStepDuration(
				base.plan,
				currentStepIndex,
				base.stepTiming,
				base.autoPlay.intervalMs,
			);
			autoPlayRemainingMs = pageDurationMs ?? 0;
			if (currentStepIndex === lastStepIndex) {
				status = "finished";
				autoPlayRemainingMs = 0;
			}
		}
	}

	return {
		...base,
		status,
		currentStepIndex,
		timer: {
			elapsedMs,
			pageElapsedMs,
			lastTickAtMs: effectiveTimestamp,
		},
		autoPlay: {
			...base.autoPlay,
			pageDurationMs,
			remainingMs: base.autoPlay.enabled ? autoPlayRemainingMs : 0,
		},
	};
}

/**
 * Speaker controls stay distinct from the base slideshow route session so a
 * host can opt into this richer presenter view without persisting any state.
 */
export class MindMapSlideshowSpeakerSession {
	private state: MindMapSlideshowSpeakerState =
		createInactiveMindMapSlideshowSpeakerState();

	public getState(): MindMapSlideshowSpeakerState {
		return cloneMindMapSlideshowSpeakerState(this.state);
	}

	public getPages(): MindMapSlideshowSpeakerPages {
		return getMindMapSlideshowSpeakerPages(this.state);
	}

	public getCurrentPage(): MindMapSlideshowStep | null {
		return getMindMapSlideshowSpeakerCurrentPage(this.state);
	}

	public getNextPage(): MindMapSlideshowStep | null {
		return getMindMapSlideshowSpeakerNextPage(this.state);
	}

	public isActive(): boolean {
		return isMindMapSlideshowSpeakerActive(this.state);
	}

	public start(
		plan: MindMapSlideshowPlan,
		nowMs: number,
		options: MindMapSlideshowSpeakerStartOptions = {},
	): MindMapSlideshowSpeakerState {
		const timestamp = normalizeTimestamp(nowMs);
		if (plan.steps.length === 0) {
			throw new RangeError("A speaker session plan must contain at least one page.");
		}
		const clonedPlan = cloneMindMapSlideshowPlan(plan);
		const initialStepIndex =
			options.initialStepIndex !== undefined &&
			Number.isSafeInteger(options.initialStepIndex)
				? Math.max(
						0,
						Math.min(clonedPlan.steps.length - 1, options.initialStepIndex),
				  )
				: 0;
		const stepTiming = normalizeMindMapSlideshowSpeakerStepTiming(
			options.stepTiming,
			clonedPlan,
		);
		const autoPlay = resolveAutoPlay(
			options.autoPlay ?? { enabled: false },
			DEFAULT_MIND_MAP_SLIDESHOW_AUTO_PLAY_INTERVAL_MS,
			clonedPlan,
			initialStepIndex,
			stepTiming,
		);
		this.state = {
			status: options.startPaused === true ? "paused" : "playing",
			plan: clonedPlan,
			currentStepIndex: initialStepIndex,
			timer: {
				elapsedMs: 0,
				pageElapsedMs: 0,
				lastTickAtMs: timestamp,
			},
			autoPlay,
			stepTiming,
			blackout: false,
			spotlight: {
				enabled: false,
				center: null,
				radius: DEFAULT_MIND_MAP_SLIDESHOW_SPOTLIGHT_RADIUS,
			},
			laserPointer: {
				enabled: false,
				position: null,
			},
			staleReason: null,
		};
		return this.getState();
	}

	/** Apply an explicit host tick. This class intentionally schedules nothing. */
	public tick(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = advanceMindMapSlideshowSpeakerState(this.state, nowMs);
		return this.getState();
	}

	public pause(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		const advanced = advanceMindMapSlideshowSpeakerState(
			this.state,
			nowMs,
			false,
		);
		this.state =
			advanced.status === "playing"
				? { ...advanced, status: "paused" }
				: advanced;
		return this.getState();
	}

	public resume(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		const timestamp = normalizeTimestamp(nowMs);
		if (this.state.status === "paused") {
			const lastTickAtMs = this.state.timer.lastTickAtMs;
			this.state = {
				...cloneMindMapSlideshowSpeakerState(this.state),
				status: "playing",
				timer: {
					...this.state.timer,
					lastTickAtMs:
						lastTickAtMs === null ? timestamp : Math.max(lastTickAtMs, timestamp),
				},
			};
		}
		return this.getState();
	}

	public next(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		return this.move(1, nowMs, source);
	}

	public previous(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		return this.move(-1, nowMs, source);
	}

	public first(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		return this.moveTo(0, nowMs, source);
	}

	public last(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		const index = Math.max(0, (this.state.plan?.steps.length ?? 1) - 1);
		return this.moveTo(index, nowMs, source);
	}

	public goTo(
		index: number,
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		return this.moveTo(index, nowMs, source);
	}

	public setAutoPlay(
		input: MindMapSlideshowSpeakerAutoPlayInput,
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		const advanced = advanceMindMapSlideshowSpeakerState(
			this.state,
			nowMs,
			false,
		);
		const autoPlay = resolveAutoPlay(
			input,
			advanced.autoPlay.intervalMs,
			advanced.plan,
			advanced.currentStepIndex,
			advanced.stepTiming,
		);
		this.state = { ...advanced, autoPlay };
		return this.getState();
	}

	public toggleAutoPlay(
		nowMs: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowSpeakerState {
		return this.setAutoPlay(
			{ enabled: !this.state.autoPlay.enabled },
			nowMs,
			source,
		);
	}

	public setBlackout(enabled: boolean): MindMapSlideshowSpeakerState {
		if (typeof enabled !== "boolean") {
			throw new TypeError("blackout must be a boolean.");
		}
		this.state = {
			...cloneMindMapSlideshowSpeakerState(this.state),
			blackout: enabled,
		};
		return this.getState();
	}

	public toggleBlackout(): MindMapSlideshowSpeakerState {
		return this.setBlackout(!this.state.blackout);
	}

	public setSpotlight(
		spotlight: MindMapSlideshowSpotlightState,
	): MindMapSlideshowSpeakerState {
		this.state = {
			...cloneMindMapSlideshowSpeakerState(this.state),
			spotlight: cloneMindMapSlideshowSpotlightState(spotlight),
		};
		return this.getState();
	}

	public setLaserPointer(
		laserPointer: MindMapSlideshowLaserPointerState,
	): MindMapSlideshowSpeakerState {
		this.state = {
			...cloneMindMapSlideshowSpeakerState(this.state),
			laserPointer: cloneMindMapSlideshowLaserPointerState(laserPointer),
		};
		return this.getState();
	}

	/** Mark an existing plan stale after a host source event. */
	public markSourceStale(
		reason: MindMapSlideshowStaleReason = "source-revision-changed",
	): MindMapSlideshowSpeakerState {
		if (this.state.status === "inactive" || this.state.status === "stale") {
			return this.getState();
		}
		this.state = {
			...cloneMindMapSlideshowSpeakerState(this.state),
			status: "stale",
			timer: { ...this.state.timer, lastTickAtMs: null },
			staleReason: reason,
		};
		return this.getState();
	}

	/** Stops and forgets a presenter-only session without touching the route host. */
	public reset(): void {
		this.state = createInactiveMindMapSlideshowSpeakerState();
	}

	private move(
		delta: -1 | 1,
		nowMs: number,
		source: MindMapSlideshowSourceInput | undefined,
	): MindMapSlideshowSpeakerState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		const plan = this.state.plan;
		if (plan === null) {
			return this.getState();
		}
		const target = Math.max(
			0,
			Math.min(plan.steps.length - 1, this.state.currentStepIndex + delta),
		);
		return this.moveTo(target, nowMs, source);
	}

	private moveTo(
		index: number,
		nowMs: number,
		source: MindMapSlideshowSourceInput | undefined,
	): MindMapSlideshowSpeakerState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		const plan = this.state.plan;
		if (
			plan === null ||
			(this.state.status !== "playing" &&
				this.state.status !== "paused" &&
				this.state.status !== "finished")
		) {
			return this.getState();
		}
		if (!Number.isSafeInteger(index) || index < 0 || index >= plan.steps.length) {
			throw new RangeError("Speaker page index is outside the current plan.");
		}
		const advanced = advanceMindMapSlideshowSpeakerState(
			this.state,
			nowMs,
			false,
		);
		const lastStepIndex = plan.steps.length - 1;
		const status =
			index === lastStepIndex
				? "finished"
				: advanced.status === "finished"
					? "playing"
					: advanced.status;
		const pageDurationMs = resolveMindMapSlideshowSpeakerStepDuration(
			plan,
			index,
			advanced.stepTiming,
			advanced.autoPlay.intervalMs,
		);
		this.state = {
			...advanced,
			status,
			currentStepIndex: index,
			timer: {
				...advanced.timer,
				pageElapsedMs: 0,
			},
			autoPlay: {
				...advanced.autoPlay,
				pageDurationMs,
				remainingMs: advanced.autoPlay.enabled
					? (pageDurationMs ?? 0)
					: 0,
			},
		};
		return this.getState();
	}

	private ensureCurrentSource(
		source: MindMapSlideshowSourceInput | undefined,
	): boolean {
		if (
			source === undefined ||
			this.state.plan === null ||
			this.state.status === "inactive"
		) {
			return true;
		}
		if (this.state.status === "stale") {
			return false;
		}
		if (isMindMapSlideshowSourceCurrent(this.state.plan, source)) {
			return true;
		}
		const normalized = normalizeMindMapSlideshowSource(source);
		const reason: MindMapSlideshowStaleReason =
			normalized.path !== this.state.plan.path
				? "source-path-changed"
				: "source-revision-changed";
		this.state = {
			...cloneMindMapSlideshowSpeakerState(this.state),
			status: "stale",
			timer: { ...this.state.timer, lastTickAtMs: null },
			staleReason: reason,
		};
		return false;
	}
}

function resolveAutoPlay(
	input: MindMapSlideshowSpeakerAutoPlayInput,
	fallbackIntervalMs: number,
	plan: MindMapSlideshowPlan | null,
	currentStepIndex: number,
	stepTiming: readonly MindMapSlideshowSpeakerStepTiming[],
): MindMapSlideshowSpeakerAutoPlayState {
	if (typeof input.enabled !== "boolean") {
		throw new TypeError("autoPlay.enabled must be a boolean.");
	}
	const intervalMs = normalizePositiveDuration(
		input.intervalMs ?? fallbackIntervalMs,
		"autoPlay.intervalMs",
	);
	const pageDurationMs = resolveMindMapSlideshowSpeakerStepDuration(
		plan,
		currentStepIndex,
		stepTiming,
		intervalMs,
	);
	return {
		enabled: input.enabled,
		intervalMs,
		pageDurationMs,
		remainingMs: input.enabled ? (pageDurationMs ?? 0) : 0,
	};
}

function resolveMindMapSlideshowSpeakerStepDuration(
	plan: MindMapSlideshowPlan | null,
	stepIndex: number,
	stepTiming: readonly MindMapSlideshowSpeakerStepTiming[],
	fallbackIntervalMs: number,
): number | null {
	const step = plan?.steps[stepIndex];
	if (step === undefined) {
		return null;
	}
	const timing = stepTiming.find((entry) => entry.stepId === step.id);
	return timing === undefined ? fallbackIntervalMs : timing.durationMs;
}

function normalizeMindMapSlideshowSpeakerStepTiming(
	input: readonly MindMapSlideshowSpeakerStepTiming[] | undefined,
	plan: MindMapSlideshowPlan,
): readonly MindMapSlideshowSpeakerStepTiming[] {
	if (input === undefined) {
		return [];
	}
	const rawInput: unknown = input;
	if (!Array.isArray(rawInput)) {
		throw new TypeError("speaker step timing must be an array.");
	}
	const knownStepIds = new Set(plan.steps.map((step) => step.id));
	const seenStepIds = new Set<string>();
	const normalized: MindMapSlideshowSpeakerStepTiming[] = [];
	for (const rawEntry of rawInput) {
		const entry = normalizeMindMapSlideshowSpeakerStepTimingEntry(rawEntry);
		if (seenStepIds.has(entry.stepId)) {
			throw new RangeError("speaker step timing cannot contain duplicate step IDs.");
		}
		seenStepIds.add(entry.stepId);
		// A host may retain timings for slides that were before the chosen start
		// slide. They are irrelevant to this route and intentionally ignored.
		if (!knownStepIds.has(entry.stepId)) {
			continue;
		}
		normalized.push({
			stepId: entry.stepId,
			durationMs: entry.durationMs,
		});
	}
	return normalized;
}

function normalizeMindMapSlideshowSpeakerStepTimingEntry(
	value: unknown,
): MindMapSlideshowSpeakerStepTiming {
	if (!isRecord(value) || typeof value.stepId !== "string" || value.stepId.length === 0) {
		throw new TypeError("speaker step timing must include a non-empty stepId.");
	}
	if (value.durationMs !== null && typeof value.durationMs !== "number") {
		throw new TypeError("speaker step duration must be a number or null.");
	}
	if (value.durationMs !== null) {
		normalizePositiveDuration(value.durationMs, "speaker step duration");
	}
	return { stepId: value.stepId, durationMs: value.durationMs };
}

function cloneMindMapSlideshowSpeakerStepTiming(
	entries: readonly MindMapSlideshowSpeakerStepTiming[],
): readonly MindMapSlideshowSpeakerStepTiming[] {
	return entries.map((entry) => ({
		stepId: entry.stepId,
		durationMs: entry.durationMs,
	}));
}

function assertSpeakerState(state: MindMapSlideshowSpeakerState): void {
	if (
		state.status !== "inactive" &&
		state.status !== "playing" &&
		state.status !== "paused" &&
		state.status !== "stale" &&
		state.status !== "finished"
	) {
		throw new TypeError("Unsupported speaker session status.");
	}
	if (!Number.isSafeInteger(state.currentStepIndex) || state.currentStepIndex < 0) {
		throw new RangeError("currentStepIndex must be a non-negative safe integer.");
	}
	if (state.plan === null) {
		if (state.status !== "inactive" || state.currentStepIndex !== 0) {
			throw new Error("An inactive speaker session cannot retain a page cursor.");
		}
	} else {
		if (state.plan.steps.length === 0) {
			throw new RangeError("A speaker session plan must contain at least one page.");
		}
		if (state.currentStepIndex >= state.plan.steps.length) {
			throw new RangeError("currentStepIndex is outside the speaker session plan.");
		}
		if (state.status === "inactive") {
			throw new Error("An active speaker plan cannot have inactive status.");
		}
	}
	assertTimerState(state.timer);
	assertMindMapSlideshowSpeakerStepTiming(state.stepTiming, state.plan);
	assertAutoPlayState(state.autoPlay);
	const expectedPageDurationMs = resolveMindMapSlideshowSpeakerStepDuration(
		state.plan,
		state.currentStepIndex,
		state.stepTiming,
		state.autoPlay.intervalMs,
	);
	if (state.autoPlay.pageDurationMs !== expectedPageDurationMs) {
		throw new Error("autoPlay.pageDurationMs must match the active route step.");
	}
	if (typeof state.blackout !== "boolean") {
		throw new TypeError("blackout must be a boolean.");
	}
	assertSpotlightState(state.spotlight);
	assertLaserPointerState(state.laserPointer);
}

function assertTimerState(state: MindMapSlideshowSpeakerTimerState): void {
	normalizeNonNegativeDuration(state.elapsedMs, "timer.elapsedMs");
	normalizeNonNegativeDuration(state.pageElapsedMs, "timer.pageElapsedMs");
	if (state.lastTickAtMs !== null) {
		normalizeTimestamp(state.lastTickAtMs);
	}
}

function assertAutoPlayState(state: MindMapSlideshowSpeakerAutoPlayState): void {
	if (typeof state.enabled !== "boolean") {
		throw new TypeError("autoPlay.enabled must be a boolean.");
	}
	normalizePositiveDuration(state.intervalMs, "autoPlay.intervalMs");
	if (state.pageDurationMs !== null) {
		normalizePositiveDuration(state.pageDurationMs, "autoPlay.pageDurationMs");
	}
	normalizeNonNegativeDuration(state.remainingMs, "autoPlay.remainingMs");
	if (state.pageDurationMs === null && state.remainingMs !== 0) {
		throw new RangeError("A manual page cannot retain automatic remaining time.");
	}
	if (
		state.pageDurationMs !== null &&
		state.remainingMs > state.pageDurationMs
	) {
		throw new RangeError("autoPlay.remainingMs cannot exceed pageDurationMs.");
	}
	if (!state.enabled && state.remainingMs !== 0) {
		throw new RangeError("Disabled auto-play cannot retain a remaining duration.");
	}
}

function assertMindMapSlideshowSpeakerStepTiming(
	entries: readonly MindMapSlideshowSpeakerStepTiming[],
	plan: MindMapSlideshowPlan | null,
): void {
	const rawEntries: unknown = entries;
	if (!Array.isArray(rawEntries)) {
		throw new TypeError("speaker step timing must be an array.");
	}
	const knownStepIds = new Set(plan?.steps.map((step) => step.id) ?? []);
	const seenStepIds = new Set<string>();
	for (const rawEntry of rawEntries) {
		const entry = normalizeMindMapSlideshowSpeakerStepTimingEntry(rawEntry);
		if (seenStepIds.has(entry.stepId)) {
			throw new RangeError("speaker step timing cannot contain duplicate step IDs.");
		}
		seenStepIds.add(entry.stepId);
		if (!knownStepIds.has(entry.stepId)) {
			throw new RangeError("speaker step timing refers to an unknown route step.");
		}
	}
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null;
}

function assertSpotlightState(state: MindMapSlideshowSpotlightState): void {
	if (typeof state.enabled !== "boolean") {
		throw new TypeError("spotlight.enabled must be a boolean.");
	}
	if (state.center !== null) {
		assertScenePoint(state.center, "spotlight.center");
	}
	if (!Number.isFinite(state.radius) || state.radius <= 0) {
		throw new RangeError("spotlight.radius must be a finite positive number.");
	}
}

function assertLaserPointerState(state: MindMapSlideshowLaserPointerState): void {
	if (typeof state.enabled !== "boolean") {
		throw new TypeError("laserPointer.enabled must be a boolean.");
	}
	if (state.position !== null) {
		assertScenePoint(state.position, "laserPointer.position");
	}
}

function assertScenePoint(point: MindMapSlideshowScenePoint, name: string): void {
	if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
		throw new RangeError(`${name} coordinates must be finite.`);
	}
}

function cloneScenePoint(point: MindMapSlideshowScenePoint): MindMapSlideshowScenePoint {
	return { x: point.x, y: point.y };
}

function normalizeTimestamp(value: number): number {
	if (!Number.isFinite(value) || value < 0) {
		throw new RangeError("A speaker session timestamp must be finite and non-negative.");
	}
	return value;
}

function normalizeNonNegativeDuration(value: number, name: string): number {
	if (!Number.isFinite(value) || value < 0) {
		throw new RangeError(`${name} must be a finite non-negative number.`);
	}
	return value;
}

function normalizePositiveDuration(value: number, name: string): number {
	if (!Number.isFinite(value) || value <= 0) {
		throw new RangeError(`${name} must be a finite positive number.`);
	}
	return value;
}
