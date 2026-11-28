import type {
	MindMapInteractionState,
	MindMapViewportState,
} from "../presentation/presentation";

/**
 * A source identity captured when a quick presentation is started.
 *
 * The source revision is intentionally opaque.  The Markdown controller owns
 * its hashing algorithm; slideshow code only compares the two values.
 */
export interface MindMapSlideshowSource {
	readonly path: string;
	readonly revision: string;
}

/** Controller-friendly spelling used by some host adapters. */
export interface MindMapSlideshowSourceSnapshot {
	readonly sourcePath: string;
	readonly sourceRevision: string;
}

export type MindMapSlideshowSourceInput =
	| MindMapSlideshowSource
	| MindMapSlideshowSourceSnapshot;

export type MindMapSlideshowStatus =
	| "inactive"
	| "preparing"
	| "playing"
	| "paused"
	| "stale"
	| "finished";

export type MindMapSlideshowStepMode = "overview" | "topic" | "branch";

export type MindMapSlideshowRouteStrategy =
	| "branch-tour"
	| "progressive-build"
	| "all-nodes";

/**
 * Renderer-neutral visual emphasis state for one active presentation frame.
 * All sets contain runtime node IDs and are never persisted or used to mutate
 * source Markdown or node geometry.
 */
export interface MindMapSlideshowVisualFocus {
	readonly mode: "overview" | "spotlight" | "progressive";
	readonly focusedNodeIds: ReadonlySet<string>;
	readonly contextNodeIds: ReadonlySet<string>;
	/** `null` keeps the full document tree visible on canvas. */
	readonly visibleNodeIds: ReadonlySet<string> | null;
}

/**
 * One deterministic stop in a generated quick-presentation route.
 *
 * Spatial spotlight fields (`focusNodeIds`, `contextNodeIds`, `visibleNodeIds`)
 * preserve full-map topology and visual identity. Legacy `focusRootNodeId` /
 * `visibleDepthLimit` remain optional only when an explicit caller requests
 * subtree isolation or large-map depth capping.
 */
export interface MindMapSlideshowStep {
	readonly id: string;
	readonly targetNodeId: string;
	readonly mode: MindMapSlideshowStepMode;
	readonly focusRootNodeId: string | null;
	readonly visibleDepthLimit: number | null;
	readonly parentNodeId: string | null;
	/** Root-to-target path, useful for breadcrumbs and a future navigator. */
	readonly breadcrumbNodeIds: readonly string[];
	readonly focusNodeIds?: readonly string[];
	readonly contextNodeIds?: readonly string[];
	readonly visibleNodeIds?: readonly string[] | null;
	readonly isClosingOverview?: boolean;
}

/**
 * An immutable route generated from one parsed Markdown snapshot.
 */
export interface MindMapSlideshowPlan extends MindMapSlideshowSource {
	/** Explicit names for adapters that keep source fields namespaced. */
	readonly sourcePath: string;
	readonly sourceRevision: string;
	readonly startNodeId: string;
	readonly strategy?: MindMapSlideshowRouteStrategy;
	readonly steps: readonly MindMapSlideshowStep[];
	readonly nodeCount: number;
	readonly truncated: boolean;
	readonly omittedNodeCount: number;
}

/**
 * State captured before entering presentation mode.  The interaction object
 * is copied by the session, including all Set instances, so restoring it does
 * not share mutable collections with a live tab.
 *
 * The optional chrome fields let a frontend preserve its sidebar and inline
 * editor without making the framework-free slideshow depend on DOM details.
 */
export interface MindMapSlideshowBaseline {
	readonly interaction: MindMapInteractionState;
	/** Optional direct alias for hosts that keep viewport outside interaction. */
	readonly viewport?: MindMapViewportState | null;
	readonly sidebarVisible?: boolean;
	readonly inlineEditNodeId?: string | null;
}

export interface MindMapSlideshowState {
	readonly status: MindMapSlideshowStatus;
	readonly plan: MindMapSlideshowPlan | null;
	readonly currentStepIndex: number;
	readonly baseline: MindMapSlideshowBaseline | null;
	readonly staleReason: MindMapSlideshowStaleReason | null;
}

export type MindMapSlideshowStaleReason =
	| "source-path-changed"
	| "source-revision-changed"
	| "source-unavailable"
	| "plan-invalid";

export type MindMapSlideshowAction =
	| {
			readonly type: "prepare";
			readonly plan: MindMapSlideshowPlan;
			readonly baseline: MindMapSlideshowBaseline;
			readonly initialStepIndex?: number;
	  }
	| {
			readonly type: "start";
			readonly plan: MindMapSlideshowPlan;
			readonly baseline: MindMapSlideshowBaseline;
			readonly initialStepIndex?: number;
	  }
	| { readonly type: "next" }
	| { readonly type: "previous" }
	| { readonly type: "first" }
	| { readonly type: "last" }
	| { readonly type: "go-to"; readonly index: number }
	| { readonly type: "pause" }
	| { readonly type: "resume" }
	| {
			readonly type: "mark-stale";
			readonly reason: MindMapSlideshowStaleReason;
	  }
	| { readonly type: "exit" };

export interface MindMapSlideshowExitResult {
	readonly baseline: MindMapSlideshowBaseline | null;
	readonly previousState: MindMapSlideshowState;
}

export function createInactiveMindMapSlideshowState(): MindMapSlideshowState {
	return {
		status: "inactive",
		plan: null,
		currentStepIndex: 0,
		baseline: null,
		staleReason: null,
	};
}

export function cloneMindMapSlideshowSource(
	source: MindMapSlideshowSource,
): MindMapSlideshowSource {
	return { path: source.path, revision: source.revision };
}

export function cloneMindMapSlideshowStep(
	step: MindMapSlideshowStep,
): MindMapSlideshowStep {
	return {
		id: step.id,
		targetNodeId: step.targetNodeId,
		mode: step.mode,
		focusRootNodeId: step.focusRootNodeId,
		visibleDepthLimit: step.visibleDepthLimit,
		parentNodeId: step.parentNodeId,
		breadcrumbNodeIds: [...step.breadcrumbNodeIds],
		...(step.focusNodeIds === undefined
			? {}
			: { focusNodeIds: [...step.focusNodeIds] }),
		...(step.contextNodeIds === undefined
			? {}
			: { contextNodeIds: [...step.contextNodeIds] }),
		...(step.visibleNodeIds === undefined
			? {}
			: {
					visibleNodeIds:
						step.visibleNodeIds === null ? null : [...step.visibleNodeIds],
				  }),
		...(step.isClosingOverview === undefined
			? {}
			: { isClosingOverview: step.isClosingOverview }),
	};
}

export function cloneMindMapSlideshowPlan(
	plan: MindMapSlideshowPlan,
): MindMapSlideshowPlan {
	return {
		path: plan.path,
		revision: plan.revision,
		sourcePath: plan.sourcePath,
		sourceRevision: plan.sourceRevision,
		startNodeId: plan.startNodeId,
		...(plan.strategy === undefined ? {} : { strategy: plan.strategy }),
		steps: plan.steps.map(cloneMindMapSlideshowStep),
		nodeCount: plan.nodeCount,
		truncated: plan.truncated,
		omittedNodeCount: plan.omittedNodeCount,
	};
}

export function cloneMindMapInteractionState(
	interaction: MindMapInteractionState,
): MindMapInteractionState {
	return {
		collapsedNodeIds: new Set(interaction.collapsedNodeIds),
		selectedNodeIds: new Set(interaction.selectedNodeIds),
		primarySelectedNodeId: interaction.primarySelectedNodeId,
		selectionAnchorNodeId: interaction.selectionAnchorNodeId,
		focusedNodeId: interaction.focusedNodeId,
		hoveredNodeId: interaction.hoveredNodeId,
		focusRootNodeId: interaction.focusRootNodeId,
		visibleDepthLimit: interaction.visibleDepthLimit,
		selectedDecorationId: interaction.selectedDecorationId,
		minimapVisible: interaction.minimapVisible,
		viewport:
			interaction.viewport === null
				? null
				: { ...interaction.viewport },
	};
}

export function cloneMindMapSlideshowBaseline(
	baseline: MindMapSlideshowBaseline,
): MindMapSlideshowBaseline {
	return {
		interaction: cloneMindMapInteractionState(baseline.interaction),
		...(baseline.viewport === undefined
			? {}
			: {
					viewport:
						baseline.viewport === null ? null : { ...baseline.viewport },
				  }),
		...(baseline.sidebarVisible === undefined
			? {}
			: { sidebarVisible: baseline.sidebarVisible }),
		...(baseline.inlineEditNodeId === undefined
			? {}
			: { inlineEditNodeId: baseline.inlineEditNodeId }),
	};
}

export function cloneMindMapSlideshowState(
	state: MindMapSlideshowState,
): MindMapSlideshowState {
	return {
		status: state.status,
		plan: state.plan === null ? null : cloneMindMapSlideshowPlan(state.plan),
		currentStepIndex: state.currentStepIndex,
		baseline:
			state.baseline === null
				? null
				: cloneMindMapSlideshowBaseline(state.baseline),
		staleReason: state.staleReason,
	};
}

export function getMindMapSlideshowCurrentStep(
	state: MindMapSlideshowState,
): MindMapSlideshowStep | null {
	const plan = state.plan;
	if (plan === null) {
		return null;
	}
	return plan.steps[state.currentStepIndex] ?? null;
}

export function getMindMapSlideshowProgress(
	state: MindMapSlideshowState,
): { readonly current: number; readonly total: number } {
	const total = state.plan?.steps.length ?? 0;
	return {
		current: total === 0 ? 0 : Math.min(state.currentStepIndex + 1, total),
		total,
	};
}


export function isMindMapSlideshowActive(
	state: MindMapSlideshowState,
): boolean {
	return (
		state.status === "preparing" ||
		state.status === "playing" ||
		state.status === "paused" ||
		state.status === "finished"
	);
}

export function isMindMapSlideshowSourceCurrent(
	plan: MindMapSlideshowPlan,
	source: MindMapSlideshowSourceInput,
): boolean {
	const normalized = normalizeMindMapSlideshowSource(source);
	return (
		plan.path === normalized.path &&
		plan.revision === normalized.revision &&
		plan.sourcePath === normalized.path &&
		plan.sourceRevision === normalized.revision
	);
}

export function normalizeMindMapSlideshowSource(
	source: MindMapSlideshowSourceInput,
): MindMapSlideshowSource {
	if ("path" in source && "revision" in source) {
		return { path: source.path, revision: source.revision };
	}
	return { path: source.sourcePath, revision: source.sourceRevision };
}

/**
 * Pure state transition helper used by the session and by reducer-level
 * tests.  It never mutates a plan or baseline supplied by its caller.
 */
export function reduceMindMapSlideshowState(
	state: MindMapSlideshowState,
	action: MindMapSlideshowAction,
): MindMapSlideshowState {
	switch (action.type) {
		case "prepare":
			if (action.plan.steps.length === 0) {
				throw new RangeError("A slideshow plan must contain at least one step.");
			}
			return {
				status: "preparing",
				plan: cloneMindMapSlideshowPlan(action.plan),
				currentStepIndex: clampInitialStepIndex(
					action.initialStepIndex,
					action.plan.steps.length,
				),
				baseline: cloneMindMapSlideshowBaseline(action.baseline),
				staleReason: null,
			};
		case "start":
			if (action.plan.steps.length === 0) {
				throw new RangeError("A slideshow plan must contain at least one step.");
			}
			return {
				status: "playing",
				plan: cloneMindMapSlideshowPlan(action.plan),
				currentStepIndex: clampInitialStepIndex(
					action.initialStepIndex,
					action.plan.steps.length,
				),
				baseline: cloneMindMapSlideshowBaseline(action.baseline),
				staleReason: null,
			};
		case "next":
			return moveMindMapSlideshowCursor(state, 1);
		case "previous":
			return moveMindMapSlideshowCursor(state, -1);
		case "first":
			return moveMindMapSlideshowToBoundary(state, "first");
		case "last":
			return moveMindMapSlideshowToBoundary(state, "last");
		case "go-to":
			return moveMindMapSlideshowToIndex(state, action.index);
		case "pause":
			return state.status === "playing"
				? { ...cloneMindMapSlideshowState(state), status: "paused" }
				: state;
		case "resume":
			return state.status === "paused"
				? { ...cloneMindMapSlideshowState(state), status: "playing" }
				: state;
		case "mark-stale":
			if (!isMindMapSlideshowActive(state)) {
				return state;
			}
			return {
				...cloneMindMapSlideshowState(state),
				status: "stale",
				staleReason: action.reason,
			};
		case "exit":
			return createInactiveMindMapSlideshowState();
	}
}

function moveMindMapSlideshowCursor(
	state: MindMapSlideshowState,
	delta: -1 | 1,
): MindMapSlideshowState {
	if (
		(state.status !== "playing" && state.status !== "paused" && state.status !== "finished") ||
		state.plan === null
	) {
		return state;
	}

	const lastIndex = state.plan.steps.length - 1;
	const nextIndex = Math.max(
		0,
		Math.min(lastIndex, state.currentStepIndex + delta),
	);
	const nextStatus =
		delta > 0 && nextIndex === lastIndex ? "finished" :
			delta < 0 && state.status === "finished" ? "playing" :
			state.status;
	return {
		...cloneMindMapSlideshowState(state),
		status: nextStatus,
		currentStepIndex: nextIndex,
	};
}

function moveMindMapSlideshowToBoundary(
	state: MindMapSlideshowState,
	boundary: "first" | "last",
): MindMapSlideshowState {
	if (
		(state.status !== "playing" && state.status !== "paused" && state.status !== "finished") ||
		state.plan === null
	) {
		return state;
	}
	const index = boundary === "first" ? 0 : state.plan.steps.length - 1;
	return {
		...cloneMindMapSlideshowState(state),
		status: boundary === "last" ? "finished" : "playing",
		currentStepIndex: index,
	};
}

function clampInitialStepIndex(
	index: number | undefined,
	stepCount: number,
): number {
	if (index === undefined || !Number.isSafeInteger(index)) {
		return 0;
	}
	return Math.max(0, Math.min(stepCount - 1, index));
}

function moveMindMapSlideshowToIndex(
	state: MindMapSlideshowState,
	requestedIndex: number,
): MindMapSlideshowState {
	if (
		(state.status !== "playing" &&
			state.status !== "paused" &&
			state.status !== "finished") ||
		state.plan === null ||
		!Number.isSafeInteger(requestedIndex)
	) {
		return state;
	}
	const lastIndex = state.plan.steps.length - 1;
	const index = Math.max(0, Math.min(lastIndex, requestedIndex));
	const nextStatus =
		index === lastIndex
			? "finished"
			: state.status === "finished"
				? "playing"
				: state.status;
	return {
		...cloneMindMapSlideshowState(state),
		status: nextStatus,
		currentStepIndex: index,
	};
}
