import type { MindMapDocument, MindMapNode } from "../core/model";
import type {
	MindMapDeckCameraAlignment,
	MindMapDeckProgressiveReveal,
	MindMapDeckSlideKind,
} from "./deck";

export const DEFAULT_MIND_MAP_DECK_TEMPLATE_SLIDE_LIMIT = 256;
export const MAXIMUM_MIND_MAP_DECK_TEMPLATE_SLIDE_LIMIT = 1_024;

export type MindMapDeckTemplateId =
	| "overview-branches"
	| "topic-walkthrough";

export interface MindMapDeckTemplateSpec {
	readonly id: MindMapDeckTemplateId;
	readonly labelKey:
		| "frontend.deck.autoBranches"
		| "frontend.deck.autoTopics";
	readonly routeKind: "branch" | "topic";
}

export interface MindMapDeckTemplateSlidePlan {
	readonly kind: MindMapDeckSlideKind;
	readonly targetNodeIds: readonly string[];
	readonly title: string;
	readonly visibleDepth: number | null;
	readonly ancestorContextDepth: number;
	readonly progressiveReveal: MindMapDeckProgressiveReveal;
	readonly camera: {
		readonly padding: number;
		readonly alignment: MindMapDeckCameraAlignment;
	};
}

export interface MindMapDeckTemplatePlan {
	readonly templateId: MindMapDeckTemplateId;
	readonly slides: readonly MindMapDeckTemplateSlidePlan[];
	readonly sourceNodeCount: number;
	readonly truncated: boolean;
	readonly omittedSlideCount: number;
}

export const BUILT_IN_MIND_MAP_DECK_TEMPLATES: readonly MindMapDeckTemplateSpec[] =
	Object.freeze([
		{
			id: "overview-branches",
			labelKey: "frontend.deck.autoBranches",
			routeKind: "branch",
		},
		{
			id: "topic-walkthrough",
			labelKey: "frontend.deck.autoTopics",
			routeKind: "topic",
		},
	]);

/**
 * Creates a bounded, deterministic route from the current document only.
 * The output carries runtime node IDs; the Obsidian persistence boundary must
 * replace them with structural locators before saving any slide.
 */
export function createMindMapDeckTemplatePlan(
	document: MindMapDocument,
	templateId: MindMapDeckTemplateId,
	maximumSlides = DEFAULT_MIND_MAP_DECK_TEMPLATE_SLIDE_LIMIT,
): MindMapDeckTemplatePlan {
	assertSlideLimit(maximumSlides);
	const template = BUILT_IN_MIND_MAP_DECK_TEMPLATES.find(
		(candidate) => candidate.id === templateId,
	);
	if (template === undefined) {
		throw new TypeError(`Unknown mind-map deck template "${String(templateId)}".`);
	}
	const routeNodes =
		template.routeKind === "branch"
			? document.root.children
			: collectPreorder(document.root).filter(
					(node) => node.id !== document.root.id,
				);
	const candidates: MindMapDeckTemplateSlidePlan[] = [
		createOverviewPlan(document.root),
		...routeNodes.map((node) => createNodePlan(node, template.routeKind)),
	];
	const slides = candidates.slice(0, maximumSlides);
	return {
		templateId,
		slides,
		sourceNodeCount: collectPreorder(document.root).length,
		truncated: slides.length < candidates.length,
		omittedSlideCount: Math.max(0, candidates.length - slides.length),
	};
}

export function getMindMapDeckTemplate(
	templateId: MindMapDeckTemplateId,
): MindMapDeckTemplateSpec {
	const template = BUILT_IN_MIND_MAP_DECK_TEMPLATES.find(
		(candidate) => candidate.id === templateId,
	);
	if (template === undefined) {
		throw new TypeError(`Unknown mind-map deck template "${String(templateId)}".`);
	}
	return { ...template };
}

function createOverviewPlan(root: MindMapNode): MindMapDeckTemplateSlidePlan {
	return {
		kind: "overview",
		targetNodeIds: [root.id],
		title: root.text,
		visibleDepth: null,
		ancestorContextDepth: 0,
		progressiveReveal: {
			mode: "all",
			initialVisibleDepth: 0,
			depthIncrement: 1,
		},
		camera: { padding: 64, alignment: "center" },
	};
}

function createNodePlan(
	node: MindMapNode,
	kind: "branch" | "topic",
): MindMapDeckTemplateSlidePlan {
	const branch = kind === "branch" && node.children.length > 0;
	return {
		kind: branch ? "branch" : "topic",
		targetNodeIds: [node.id],
		title: node.text,
		visibleDepth: branch ? null : 0,
		ancestorContextDepth: 1,
		progressiveReveal: branch
			? {
					mode: "by-child",
					initialVisibleDepth: 0,
					depthIncrement: 1,
				}
			: {
					mode: "all",
					initialVisibleDepth: 0,
					depthIncrement: 1,
				},
		camera: { padding: 48, alignment: "center" },
	};
}

function collectPreorder(root: MindMapNode): readonly MindMapNode[] {
	const result: MindMapNode[] = [];
	const pending = [root];
	while (pending.length > 0) {
		const node = pending.pop();
		if (node === undefined) {
			continue;
		}
		result.push(node);
		for (let index = node.children.length - 1; index >= 0; index -= 1) {
			const child = node.children[index];
			if (child !== undefined) {
				pending.push(child);
			}
		}
	}
	return result;
}

function assertSlideLimit(maximumSlides: number): void {
	if (
		!Number.isSafeInteger(maximumSlides) ||
		maximumSlides < 1 ||
		maximumSlides > MAXIMUM_MIND_MAP_DECK_TEMPLATE_SLIDE_LIMIT
	) {
		throw new RangeError(
			`maximumSlides must be between 1 and ${String(MAXIMUM_MIND_MAP_DECK_TEMPLATE_SLIDE_LIMIT)}.`,
		);
	}
}
