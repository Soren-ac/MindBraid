import type { MindMapNode } from "../core/model";
import {
	DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY,
	type MindMapSlideshowMotionPolicy,
} from "./motion-policy";

export interface MindMapSlideshowChildRevealOptions {
	/** Time the focused parent remains alone before its first child appears. */
	readonly initialDelayMs?: number;
	/** Duration of each individual child reveal in normal-motion mode. */
	readonly childRevealDurationMs?: number;
	/** Hold time between completed child reveals in normal-motion mode. */
	readonly childRevealGapMs?: number;
	/** A host-resolved motion policy. Reduced motion resolves to an instant plan. */
	readonly motion?: MindMapSlideshowMotionPolicy;
}

/** One cumulative, stable-ID stage in a focused node's child reveal. */
export interface MindMapSlideshowChildRevealStage {
	readonly id: string;
	readonly index: number;
	readonly childNodeId: string;
	readonly startAtMs: number;
	readonly endAtMs: number;
	/** All children visible from this stage's start onward. */
	readonly visibleChildNodeIds: readonly string[];
}

/**
 * A deterministic timeline for revealing direct children of one focused node.
 * It describes no DOM or source mutation and can be sampled by any renderer.
 */
export interface MindMapSlideshowChildRevealTimeline {
	readonly parentNodeId: string;
	readonly initialDelayMs: number;
	readonly childRevealDurationMs: number;
	readonly childRevealGapMs: number;
	readonly stages: readonly MindMapSlideshowChildRevealStage[];
	readonly totalDurationMs: number;
}

export type MindMapSlideshowChildRevealPhase =
	| "waiting"
	| "revealing"
	| "holding"
	| "complete";

/** A renderer-friendly snapshot at one elapsed time within a reveal timeline. */
export interface MindMapSlideshowChildRevealState {
	readonly elapsedMs: number;
	readonly phase: MindMapSlideshowChildRevealPhase;
	readonly activeStage: MindMapSlideshowChildRevealStage | null;
	readonly activeChildNodeId: string | null;
	readonly activeChildProgress: number | null;
	readonly visibleChildNodeIds: ReadonlySet<string>;
	readonly complete: boolean;
}

/**
 * Builds a direct-child timeline in source order. Node IDs, never visible text,
 * identify reveal stages so duplicate topic labels remain unambiguous.
 */
export function createMindMapSlideshowChildRevealTimeline(
	parent: MindMapNode,
	options: MindMapSlideshowChildRevealOptions = {},
): MindMapSlideshowChildRevealTimeline {
	assertNodeId(parent.id, "parent.id");
	const timing = resolveRevealTiming(options);
	const childIds = new Set<string>();
	const stages: MindMapSlideshowChildRevealStage[] = [];
	let startAtMs = timing.initialDelayMs;

	for (const [index, child] of parent.children.entries()) {
		assertNodeId(child.id, `parent.children[${String(index)}].id`);
		if (childIds.has(child.id)) {
			throw new Error(
				`A child reveal timeline cannot contain duplicate node id "${child.id}".`,
			);
		}
		childIds.add(child.id);
		const endAtMs = startAtMs + timing.childRevealDurationMs;
		stages.push({
			id: `child:${parent.id}:${String(index)}:${child.id}`,
			index,
			childNodeId: child.id,
			startAtMs,
			endAtMs,
			visibleChildNodeIds: [...childIds],
		});
		startAtMs = endAtMs + timing.childRevealGapMs;
	}

	const finalStage = stages.at(-1);
	return {
		parentNodeId: parent.id,
		initialDelayMs: timing.initialDelayMs,
		childRevealDurationMs: timing.childRevealDurationMs,
		childRevealGapMs: timing.childRevealGapMs,
		stages: stages.map(cloneMindMapSlideshowChildRevealStage),
		totalDurationMs: finalStage?.endAtMs ?? 0,
	};
}

export function cloneMindMapSlideshowChildRevealStage(
	stage: MindMapSlideshowChildRevealStage,
): MindMapSlideshowChildRevealStage {
	assertStage(stage, "stage");
	return {
		id: stage.id,
		index: stage.index,
		childNodeId: stage.childNodeId,
		startAtMs: stage.startAtMs,
		endAtMs: stage.endAtMs,
		visibleChildNodeIds: [...stage.visibleChildNodeIds],
	};
}

export function cloneMindMapSlideshowChildRevealTimeline(
	timeline: MindMapSlideshowChildRevealTimeline,
): MindMapSlideshowChildRevealTimeline {
	assertTimeline(timeline);
	return {
		parentNodeId: timeline.parentNodeId,
		initialDelayMs: timeline.initialDelayMs,
		childRevealDurationMs: timeline.childRevealDurationMs,
		childRevealGapMs: timeline.childRevealGapMs,
		stages: timeline.stages.map(cloneMindMapSlideshowChildRevealStage),
		totalDurationMs: timeline.totalDurationMs,
	};
}

/**
 * Resolves which direct children should be present at an elapsed time. During
 * a reveal, the active child is included in `visibleChildNodeIds` and the
 * renderer can use `activeChildProgress` for opacity/scale if it chooses.
 */
export function resolveMindMapSlideshowChildRevealState(
	timeline: MindMapSlideshowChildRevealTimeline,
	elapsedMs: number,
): MindMapSlideshowChildRevealState {
	assertTimeline(timeline);
	const elapsed = normalizeDuration(elapsedMs, "elapsedMs");
	const firstStage = timeline.stages[0];
	if (firstStage === undefined || elapsed >= timeline.totalDurationMs) {
		return {
			elapsedMs: elapsed,
			phase: "complete",
			activeStage: null,
			activeChildNodeId: null,
			activeChildProgress: null,
			visibleChildNodeIds: new Set(
				timeline.stages.map((stage) => stage.childNodeId),
			),
			complete: true,
		};
	}

	if (elapsed < firstStage.startAtMs) {
		return {
			elapsedMs: elapsed,
			phase: "waiting",
			activeStage: null,
			activeChildNodeId: null,
			activeChildProgress: null,
			visibleChildNodeIds: new Set(),
			complete: false,
		};
	}

	const visibleChildNodeIds = new Set<string>();
	let activeStage: MindMapSlideshowChildRevealStage | null = null;
	for (const stage of timeline.stages) {
		if (stage.startAtMs > elapsed) {
			break;
		}
		visibleChildNodeIds.add(stage.childNodeId);
		if (
			stage.endAtMs > stage.startAtMs &&
			elapsed < stage.endAtMs
		) {
			activeStage = stage;
			break;
		}
	}

	if (activeStage === null) {
		return {
			elapsedMs: elapsed,
			phase: "holding",
			activeStage: null,
			activeChildNodeId: null,
			activeChildProgress: null,
			visibleChildNodeIds,
			complete: false,
		};
	}

	return {
		elapsedMs: elapsed,
		phase: "revealing",
		activeStage: cloneMindMapSlideshowChildRevealStage(activeStage),
		activeChildNodeId: activeStage.childNodeId,
		activeChildProgress:
			(elapsed - activeStage.startAtMs) /
			(activeStage.endAtMs - activeStage.startAtMs),
		visibleChildNodeIds,
		complete: false,
	};
}

function resolveRevealTiming(
	options: MindMapSlideshowChildRevealOptions,
): {
	readonly initialDelayMs: number;
	readonly childRevealDurationMs: number;
	readonly childRevealGapMs: number;
} {
	const motion = options.motion ?? DEFAULT_MIND_MAP_SLIDESHOW_MOTION_POLICY;
	assertMotionPolicy(motion);
	const initialDelayMs = normalizeDuration(
		options.initialDelayMs ?? 0,
		"initialDelayMs",
	);
	const childRevealDurationMs = normalizeDuration(
		options.childRevealDurationMs ?? motion.childRevealDurationMs,
		"childRevealDurationMs",
	);
	const childRevealGapMs = normalizeDuration(
		options.childRevealGapMs ?? motion.childRevealGapMs,
		"childRevealGapMs",
	);

	if (motion.prefersReducedMotion) {
		return {
			initialDelayMs: 0,
			childRevealDurationMs: 0,
			childRevealGapMs: 0,
		};
	}
	return { initialDelayMs, childRevealDurationMs, childRevealGapMs };
}

function assertTimeline(timeline: MindMapSlideshowChildRevealTimeline): void {
	assertNodeId(timeline.parentNodeId, "timeline.parentNodeId");
	normalizeDuration(timeline.initialDelayMs, "timeline.initialDelayMs");
	normalizeDuration(
		timeline.childRevealDurationMs,
		"timeline.childRevealDurationMs",
	);
	normalizeDuration(timeline.childRevealGapMs, "timeline.childRevealGapMs");
	normalizeDuration(timeline.totalDurationMs, "timeline.totalDurationMs");

	let previousEndAtMs = timeline.initialDelayMs;
	const childIds = new Set<string>();
	for (const [index, stage] of timeline.stages.entries()) {
		assertStage(stage, `timeline.stages[${String(index)}]`);
		if (stage.index !== index || stage.startAtMs < previousEndAtMs) {
			throw new RangeError("Reveal stages must be ordered and contiguous.");
		}
		if (childIds.has(stage.childNodeId)) {
			throw new Error("Reveal stages must use unique child node IDs.");
		}
		childIds.add(stage.childNodeId);
		if (
			stage.visibleChildNodeIds.length !== childIds.size ||
			stage.visibleChildNodeIds.some((id, visibleIndex) =>
				id !== [...childIds][visibleIndex],
			)
		) {
			throw new Error("Reveal stage visibility must be cumulative in child order.");
		}
		previousEndAtMs = stage.endAtMs + timeline.childRevealGapMs;
	}
	const finalStage = timeline.stages.at(-1);
	if ((finalStage?.endAtMs ?? 0) !== timeline.totalDurationMs) {
		throw new RangeError("Reveal totalDurationMs must match its final stage.");
	}
}

function assertStage(stage: MindMapSlideshowChildRevealStage, name: string): void {
	assertNodeId(stage.id, `${name}.id`);
	if (!Number.isSafeInteger(stage.index) || stage.index < 0) {
		throw new RangeError(`${name}.index must be a non-negative safe integer.`);
	}
	assertNodeId(stage.childNodeId, `${name}.childNodeId`);
	normalizeDuration(stage.startAtMs, `${name}.startAtMs`);
	normalizeDuration(stage.endAtMs, `${name}.endAtMs`);
	if (stage.endAtMs < stage.startAtMs) {
		throw new RangeError(`${name}.endAtMs cannot precede startAtMs.`);
	}
	for (const [index, visibleId] of stage.visibleChildNodeIds.entries()) {
		assertNodeId(visibleId, `${name}.visibleChildNodeIds[${String(index)}]`);
	}
}

function assertMotionPolicy(policy: MindMapSlideshowMotionPolicy): void {
	if (typeof policy.prefersReducedMotion !== "boolean") {
		throw new TypeError("motion.prefersReducedMotion must be a boolean.");
	}
	normalizeDuration(
		policy.childRevealDurationMs,
		"motion.childRevealDurationMs",
	);
	normalizeDuration(policy.childRevealGapMs, "motion.childRevealGapMs");
}

function assertNodeId(id: string, name: string): void {
	if (typeof id !== "string" || id.length === 0) {
		throw new TypeError(`${name} must be a non-empty node ID.`);
	}
}

function normalizeDuration(value: number, name: string): number {
	if (!Number.isFinite(value) || value < 0) {
		throw new RangeError(`${name} must be a finite non-negative number.`);
	}
	return value;
}
