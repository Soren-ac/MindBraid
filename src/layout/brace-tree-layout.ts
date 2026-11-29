import type { MindMapNode } from "../core/model";
import {
  calculateLayoutBounds,
  createLayoutEdgeId,
  measureLayoutNodeSize,
  orientLayoutNodeInsets,
  resolveLayoutNodeInset,
  resolveLayoutSpacing,
  transformLayoutPath,
  type LayoutEdge,
  type LayoutEngine,
  type LayoutNodeDropPlacementResolver,
  type LayoutPath,
  type LayoutPoint,
  type LayoutRequest,
  type LayoutResult,
  type PositionedNode,
} from "./layout";
import { resolveMindMapBraceTreeLayoutOptions } from "./layout-options";

export const BRACE_TREE_LAYOUT_ENGINE_ID = "brace-tree";

const DROP_EDGE_RATIO = 0.25;

export const resolveBraceTreeDropPlacement: LayoutNodeDropPlacementResolver = ({
  target,
  point,
}) => {
  if (target.height <= 0) {
    return "child";
  }
  const ratio = (point.y - target.y) / target.height;
  if (ratio < DROP_EDGE_RATIO) {
    return "before";
  }
  if (ratio > 1 - DROP_EDGE_RATIO) {
    return "after";
  }
  return "child";
};

/**
 * Indented outline / brace tree layout.
 *
 * Stacks visible topics sequentially top-to-bottom in reading order, indenting
 * each structural depth and linking children with rounded orthogonal stems.
 */
export const BRACE_TREE_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
  id: BRACE_TREE_LAYOUT_ENGINE_ID,
  resolveNodeDropPlacement: resolveBraceTreeDropPlacement,
  layout(request: LayoutRequest): LayoutResult {
    const orientation =
      request.orientation === "right-to-left"
        ? "right-to-left"
        : "left-to-right";
    const canonical = layoutCanonicalBraceTree({
      ...request,
      nodeInsets: orientLayoutNodeInsets(request.nodeInsets, orientation),
    });
    if (orientation === "left-to-right") {
      return canonical;
    }

    const mirrorPoint = (point: LayoutPoint): LayoutPoint => ({
      x: -point.x,
      y: point.y,
    });
    const nodes = canonical.nodes.map((positioned): PositionedNode => ({
      ...positioned,
      x: -(positioned.x + positioned.width),
    }));
    const edges = canonical.edges.map((edge): LayoutEdge =>
      edge.path === undefined
        ? edge
        : {
            ...edge,
            path: transformLayoutPath(edge.path, mirrorPoint),
          },
    );
    return {
      nodes,
      edges,
      bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
    };
  },
});

function layoutCanonicalBraceTree(request: LayoutRequest): LayoutResult {
  const options = resolveMindMapBraceTreeLayoutOptions(request.options);
  const spacing = resolveLayoutSpacing(request.spacing, options.spacingScale);
  const indentStep = Math.min(88, Math.max(26, spacing.primaryGap * 0.45));
  const rowGap = Math.max(8, spacing.siblingGap * 0.55);
  const branchGap = Math.max(rowGap, spacing.subtreeGap * 0.9);

  const entries: Array<{
    readonly node: MindMapNode;
    readonly parentId: string | null;
    readonly depth: number;
  }> = [];

  const visit = (
    node: MindMapNode,
    parentId: string | null,
    depth: number,
  ): void => {
    entries.push({ node, parentId, depth });
    if (request.collapsedIds.has(node.id)) {
      return;
    }
    for (const child of node.children) {
      visit(child, node.id, depth + 1);
    }
  };
  visit(request.root, null, 0);

  const nodes: PositionedNode[] = [];
  const positionedById = new Map<string, PositionedNode>();
  let cursorY = 0;

  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (entry === undefined) {
      continue;
    }
    if (index > 0 && entry.depth === 1) {
      cursorY += branchGap - rowGap;
    }
    const size = measureLayoutNodeSize(entry.node, request.sizes);
    const inset = resolveLayoutNodeInset(request.nodeInsets, entry.node.id);
    const positioned: PositionedNode = {
      node: entry.node,
      x: entry.depth * indentStep + inset.left,
      y: cursorY + inset.top,
      width: size.width,
      height: size.height,
      depth: entry.depth,
    };
    nodes.push(positioned);
    positionedById.set(entry.node.id, positioned);
    cursorY += inset.top + size.height + inset.bottom + rowGap;
  }

  const edges: LayoutEdge[] = [];
  for (const entry of entries) {
    if (entry.parentId === null) {
      continue;
    }
    const parent = positionedById.get(entry.parentId);
    const child = positionedById.get(entry.node.id);
    if (parent === undefined || child === undefined) {
      continue;
    }
    edges.push({
      id: createLayoutEdgeId(parent.node.id, child.node.id),
      fromId: parent.node.id,
      toId: child.node.id,
      path: createBraceEdgePath(parent, child, indentStep),
    });
  }

  return {
    nodes,
    edges,
    bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
  };
}

function createBraceEdgePath(
  parent: PositionedNode,
  child: PositionedNode,
  indentStep: number,
): LayoutPath {
  const stemOffset = Math.min(18, Math.max(10, indentStep * 0.45), parent.width * 0.25);
  const stemX = parent.x + stemOffset;
  const startY = parent.y + parent.height;
  const childCenterY = child.y + child.height / 2;
  const dx = Math.max(0, child.x - stemX);
  const dy = Math.max(0, childCenterY - startY);
  const radius = Math.min(8, dx * 0.45, dy * 0.45);

  if (radius < 1) {
    return {
      start: { x: stemX, y: startY },
      segments: [
        { kind: "line", to: { x: stemX, y: childCenterY } },
        { kind: "line", to: { x: child.x, y: childCenterY } },
      ],
    };
  }

  return {
    start: { x: stemX, y: startY },
    segments: [
      { kind: "line", to: { x: stemX, y: childCenterY - radius } },
      {
        kind: "quadratic",
        control: { x: stemX, y: childCenterY },
        to: { x: stemX + radius, y: childCenterY },
      },
      { kind: "line", to: { x: child.x, y: childCenterY } },
    ],
  };
}
