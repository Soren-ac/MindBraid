import type { MindMapNode } from "../core/model";

export interface MindMapSlideshowVisibleNodeLimit {
	/** Descendant depth retained below the requested page target. */
	readonly maximumTargetDepth: number;
	/** Hard budget for the returned connected projection, including ancestors. */
	readonly maximumVisibleNodes: number;
	/**
	 * Absolute safety boundary for a target's root-to-node path. A path may
	 * exceed the normal visible budget so the requested topic is never silently
	 * replaced by an unrelated overview, but it must remain finitely bounded.
	 */
	readonly maximumTargetPathNodes?: number;
}

interface IndexedMindMapNode {
	readonly node: MindMapNode;
	readonly parentId: string | null;
}

/**
 * Caps one authored-slide visibility set without mutating the source tree.
 *
 * The focused target and its ancestor path are prioritized, then requested
 * descendants and contextual branches are added in stable source order. A
 * target path may exceed the normal soft budget so the requested slide stays
 * truthful. An invalid target or a path beyond the explicit hard boundary
 * returns `null`; callers must reject that page instead of rendering a false
 * overview under its title.
 */
export function limitMindMapSlideshowVisibleNodeIds(
	root: MindMapNode,
	requestedNodeIds: ReadonlySet<string>,
	targetNodeId: string,
	limit: MindMapSlideshowVisibleNodeLimit,
): ReadonlySet<string> | null {
	assertLimit(limit);
	const index = indexMindMapTree(root);
	if (!index.has(targetNodeId)) {
		return null;
	}
	const targetPath = createAncestorPath(targetNodeId, index);
	const maximumTargetPathNodes =
		limit.maximumTargetPathNodes ??
		Math.max(limit.maximumVisibleNodes, 4_096);
	if (targetPath.length > maximumTargetPathNodes) {
		return null;
	}

	const visible = new Set(targetPath);
	const target = index.get(targetNodeId)?.node;
	if (target !== undefined) {
		const pending = target.children.map((node) => ({ node, depth: 1 }));
		let cursor = 0;
		while (cursor < pending.length && visible.size < limit.maximumVisibleNodes) {
			const current = pending[cursor++];
			if (current === undefined || current.depth > limit.maximumTargetDepth) {
				continue;
			}
			if (requestedNodeIds.has(current.node.id)) {
				visible.add(current.node.id);
			}
			for (const child of current.node.children) {
				pending.push({ node: child, depth: current.depth + 1 });
			}
		}
	}

	// Fill any remaining soft budget with requested context in document order. A
	// candidate is accepted only when its complete missing ancestor chain fits.
	const pending: MindMapNode[] = [root];
	let cursor = 0;
	while (cursor < pending.length && visible.size < limit.maximumVisibleNodes) {
		const node = pending[cursor++];
		if (node === undefined) {
			continue;
		}
		if (requestedNodeIds.has(node.id) && !visible.has(node.id)) {
			const path = createAncestorPath(node.id, index);
			const missing = path.filter((nodeId) => !visible.has(nodeId));
			if (visible.size + missing.length <= limit.maximumVisibleNodes) {
				for (const nodeId of missing) {
					visible.add(nodeId);
				}
			}
		}
		pending.push(...node.children);
	}
	return visible;
}

function indexMindMapTree(
	root: MindMapNode,
): ReadonlyMap<string, IndexedMindMapNode> {
	const index = new Map<string, IndexedMindMapNode>();
	const pending: Array<{
		readonly node: MindMapNode;
		readonly parentId: string | null;
	}> = [{ node: root, parentId: null }];
	while (pending.length > 0) {
		const current = pending.pop();
		if (current === undefined || index.has(current.node.id)) {
			continue;
		}
		index.set(current.node.id, current);
		for (let childIndex = current.node.children.length - 1; childIndex >= 0; childIndex -= 1) {
			const child = current.node.children[childIndex];
			if (child !== undefined) {
				pending.push({ node: child, parentId: current.node.id });
			}
		}
	}
	return index;
}

function createAncestorPath(
	nodeId: string,
	index: ReadonlyMap<string, IndexedMindMapNode>,
): readonly string[] {
	const reversed: string[] = [];
	let currentId: string | null = nodeId;
	while (currentId !== null) {
		reversed.push(currentId);
		currentId = index.get(currentId)?.parentId ?? null;
	}
	return reversed.reverse();
}

function assertLimit(limit: MindMapSlideshowVisibleNodeLimit): void {
	if (
		!Number.isSafeInteger(limit.maximumTargetDepth) ||
		limit.maximumTargetDepth < 0 ||
		!Number.isSafeInteger(limit.maximumVisibleNodes) ||
		limit.maximumVisibleNodes < 1 ||
		(limit.maximumTargetPathNodes !== undefined &&
			(!Number.isSafeInteger(limit.maximumTargetPathNodes) ||
				limit.maximumTargetPathNodes < 1))
	) {
		throw new RangeError("Slideshow large-map limits must be safe non-negative integers.");
	}
}
