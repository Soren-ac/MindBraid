import type { MindMapNode } from "../core/model";
import {
	projectMindMapFocus,
	type MindMapFocusBreadcrumb,
} from "../topic/interaction/node-focus";
import {
	type MindMapInteractionState,
} from "../presentation/presentation";
import {
	cloneMindMapInteractionState,
	type MindMapSlideshowStep,
	type MindMapSlideshowVisualFocus,
} from "./slideshow";

export interface MindMapSlideshowProjectionOptions {
	/** Optional tab-local guard. Playback never expands beyond this depth. */
	readonly maximumVisibleDepth?: number | null;
	/** Keep the minimap preference from the normal tab while playing. */
	readonly preserveMinimapVisibility?: boolean;
}

export interface MindMapSlideshowViewportTarget {
	readonly nodeId: string;
	readonly nodeIds: readonly string[];
	readonly padding: number;
	readonly maxScale: number;
	readonly mode: "overview" | "focus";
}

export interface MindMapSlideshowProjection {
	readonly stepId: string;
	readonly targetNodeId: string;
	readonly root: MindMapNode;
	readonly focusRootNodeId: string | null;
	readonly visibleDepthLimit: number | null;
	readonly breadcrumbs: readonly MindMapFocusBreadcrumb[];
	readonly visibleNodeIds: ReadonlySet<string>;
	readonly interaction: MindMapInteractionState;
	readonly slideshowFocus: MindMapSlideshowVisualFocus;
	readonly viewportTarget: MindMapSlideshowViewportTarget;
}

/**
 * Resolve one route step into a temporary tree/interaction projection.
 *
 * Returns `null` if a stale route references a node that no longer exists.
 * The source tree and the supplied baseline are never mutated.
 */
export function projectMindMapSlideshowStep(
	documentRoot: MindMapNode,
	step: MindMapSlideshowStep,
	baselineInteraction: MindMapInteractionState,
	options: MindMapSlideshowProjectionOptions = {},
): MindMapSlideshowProjection | null {
	if (!containsNode(documentRoot, step.targetNodeId)) {
		return null;
	}
	if (
		step.focusRootNodeId !== null &&
		!containsNode(documentRoot, step.focusRootNodeId)
	) {
		return null;
	}

	const visibleDepthLimit = resolveDepthLimit(
		step.visibleDepthLimit,
		options.maximumVisibleDepth,
	);
	let focus = projectMindMapFocus(
		documentRoot,
		step.focusRootNodeId,
		visibleDepthLimit,
	);
	if (
		!focus.visibleNodeIds.has(step.targetNodeId) &&
		step.focusRootNodeId === null &&
		visibleDepthLimit !== null
	) {
		focus = projectMindMapFocus(
			documentRoot,
			step.targetNodeId,
			visibleDepthLimit,
		);
	}
	if (!focus.visibleNodeIds.has(step.targetNodeId)) {
		return null;
	}

	const slideshowFocus = resolveSlideshowVisualFocus(
		step,
		focus.visibleNodeIds,
	);
	const baseline = cloneMindMapInteractionState(baselineInteraction);
	const interaction: MindMapInteractionState = {
		collapsedNodeIds: new Set(),
		selectedNodeIds: new Set([step.targetNodeId]),
		primarySelectedNodeId: step.targetNodeId,
		selectionAnchorNodeId: step.targetNodeId,
		focusedNodeId: step.targetNodeId,
		hoveredNodeId: null,
		focusRootNodeId: focus.focusRootNodeId,
		visibleDepthLimit: focus.visibleDepthLimit,
		selectedDecorationId: null,
		minimapVisible:
			options.preserveMinimapVisibility === false
				? false
				: baseline.minimapVisible,
		viewport: null,
	};

	const targetNodeIds =
		step.mode === "overview"
			? [...slideshowFocus.focusedNodeIds]
			: slideshowFocus.focusedNodeIds.size > 0
				? [...slideshowFocus.focusedNodeIds]
				: [step.targetNodeId];

	return {
		stepId: step.id,
		targetNodeId: step.targetNodeId,
		root: focus.root,
		focusRootNodeId: focus.focusRootNodeId,
		visibleDepthLimit: focus.visibleDepthLimit,
		breadcrumbs: resolveStepBreadcrumbs(documentRoot, step, focus.breadcrumbs),
		visibleNodeIds: new Set(focus.visibleNodeIds),
		interaction,
		slideshowFocus,
		viewportTarget: {
			nodeId: step.targetNodeId,
			nodeIds: targetNodeIds,
			padding: step.mode === "overview" ? 48 : 56,
			maxScale: step.mode === "overview" ? 1 : 1.45,
			mode: step.mode === "overview" ? "overview" : "focus",
		},
	};
}

function resolveSlideshowVisualFocus(
	step: MindMapSlideshowStep,
	treeVisibleNodeIds: ReadonlySet<string>,
): MindMapSlideshowVisualFocus {
	const rawVisible = step.visibleNodeIds ?? null;
	const visibleNodeIds =
		rawVisible === null
			? null
			: filterNodeIdSet([...rawVisible, step.targetNodeId], treeVisibleNodeIds);
	const effectiveVisible = visibleNodeIds ?? treeVisibleNodeIds;

	const rawFocus =
		step.focusNodeIds !== undefined
			? step.focusNodeIds
			: step.mode === "overview"
				? [...effectiveVisible]
				: [step.targetNodeId];
	const focusedNodeIds = filterNodeIdSet(rawFocus, effectiveVisible);
	if (focusedNodeIds.size === 0 && effectiveVisible.has(step.targetNodeId)) {
		focusedNodeIds.add(step.targetNodeId);
	}

	const rawContext =
		step.contextNodeIds !== undefined
			? step.contextNodeIds
			: step.mode === "overview"
				? []
				: step.breadcrumbNodeIds.slice(0, -1);
	const contextNodeIds = new Set<string>();
	for (const nodeId of rawContext) {
		if (effectiveVisible.has(nodeId) && !focusedNodeIds.has(nodeId)) {
			contextNodeIds.add(nodeId);
		}
	}

	const mode: MindMapSlideshowVisualFocus["mode"] =
		visibleNodeIds !== null
			? "progressive"
			: step.mode === "overview"
				? "overview"
				: "spotlight";

	return {
		mode,
		focusedNodeIds,
		contextNodeIds,
		visibleNodeIds,
	};
}

function resolveStepBreadcrumbs(
	documentRoot: MindMapNode,
	step: MindMapSlideshowStep,
	fallback: readonly MindMapFocusBreadcrumb[],
): readonly MindMapFocusBreadcrumb[] {
	if (step.breadcrumbNodeIds.length === 0) {
		return fallback.map((breadcrumb) => ({ ...breadcrumb }));
	}
	const textById = indexNodeTexts(documentRoot);
	const breadcrumbs: MindMapFocusBreadcrumb[] = [];
	for (const nodeId of step.breadcrumbNodeIds) {
		const text = textById.get(nodeId);
		if (text !== undefined) {
			breadcrumbs.push({ nodeId, text });
		}
	}
	return breadcrumbs.length > 0
		? breadcrumbs
		: fallback.map((breadcrumb) => ({ ...breadcrumb }));
}

function indexNodeTexts(root: MindMapNode): ReadonlyMap<string, string> {
	const texts = new Map<string, string>();
	const pending: MindMapNode[] = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		texts.set(node.id, node.text);
		for (const child of node.children) {
			pending.push(child);
		}
	}
	return texts;
}

function filterNodeIdSet(
	ids: readonly string[],
	allowed: ReadonlySet<string>,
): Set<string> {
	const result = new Set<string>();
	for (const nodeId of ids) {
		if (allowed.has(nodeId)) {
			result.add(nodeId);
		}
	}
	return result;
}

function resolveDepthLimit(
	stepLimit: number | null,
	maximum: number | null | undefined,
): number | null {
	if (maximum === undefined || maximum === null) {
		return stepLimit;
	}
	if (!Number.isSafeInteger(maximum) || maximum < 0) {
		throw new RangeError("maximumVisibleDepth must be a non-negative integer.");
	}
	return stepLimit === null ? maximum : Math.min(stepLimit, maximum);
}

function containsNode(root: MindMapNode, nodeId: string): boolean {
	const pending: MindMapNode[] = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		if (node.id === nodeId) {
			return true;
		}
		for (const child of node.children) {
			pending.push(child);
		}
	}
	return false;
}
