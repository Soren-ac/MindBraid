import type { LayoutOrientation, MindMapNode } from "../core/model";
import {
  BUILT_IN_TREE_LAYOUT_ENGINE,
  TREE_LAYOUT_ENGINE_ID,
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
  type LayoutNodeInset,
  type LayoutPath,
  type LayoutPoint,
  type LayoutRequest,
  type LayoutResult,
  type PositionedNode,
} from "./layout";
import { resolveMindMapTimelineLayoutOptions } from "./layout-options";

export const TIMELINE_LAYOUT_ENGINE_ID = "timeline";

const DROP_EDGE_RATIO = 0.25;

export const resolveTimelineDropPlacement: LayoutNodeDropPlacementResolver = ({
  target,
  point,
  orientation,
}) => {
  const horizontal =
    orientation === "left-to-right" || orientation === "right-to-left";
  if (target.depth === 1) {
    if (horizontal) {
      if (target.width <= 0) {
        return "child";
      }
      const ratio = (point.x - target.x) / target.width;
      const normalized = orientation === "right-to-left" ? 1 - ratio : ratio;
      if (normalized < DROP_EDGE_RATIO) {
        return "before";
      }
      if (normalized > 1 - DROP_EDGE_RATIO) {
        return "after";
      }
      return "child";
    }
    if (target.height <= 0) {
      return "child";
    }
    const ratio = (point.y - target.y) / target.height;
    const normalized = orientation === "bottom-to-top" ? 1 - ratio : ratio;
    if (normalized < DROP_EDGE_RATIO) {
      return "before";
    }
    if (normalized > 1 - DROP_EDGE_RATIO) {
      return "after";
    }
    return "child";
  }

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
 * Chronological timeline layout supporting all four orientations.
 *
 * Horizontal orientations place alternating (or single-side) milestones above and
 * below a central horizontal spine with indented vertical sub-items. Vertical
 * orientations place milestones to the left and right of a central vertical axis
 * with horizontal branch trees.
 */
export const TIMELINE_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
  id: TIMELINE_LAYOUT_ENGINE_ID,
  resolveNodeDropPlacement: resolveTimelineDropPlacement,
  layout(request: LayoutRequest): LayoutResult {
    const orientation = request.orientation;
    const canonicalInsets = orientLayoutNodeInsets(
      request.nodeInsets,
      orientation,
    );
    const canonicalRequest: LayoutRequest = {
      ...request,
      nodeInsets: canonicalInsets,
    };
    if (
      orientation === "left-to-right" ||
      orientation === "right-to-left"
    ) {
      const canonical = layoutHorizontalTimeline(canonicalRequest);
      if (orientation === "left-to-right") {
        return canonical;
      }
      return mirrorTimelineResult(canonical, "horizontal", request.nodeInsets);
    }

    const canonical = layoutVerticalTimeline(canonicalRequest);
    if (orientation === "top-to-bottom") {
      return canonical;
    }
    return mirrorTimelineResult(canonical, "vertical", request.nodeInsets);
  },
});

function mirrorTimelineResult(
  result: LayoutResult,
  axis: "horizontal" | "vertical",
  nodeInsets?: ReadonlyMap<string, LayoutNodeInset>,
): LayoutResult {
  const mirrorPoint = (point: LayoutPoint): LayoutPoint =>
    axis === "horizontal"
      ? { x: -point.x, y: point.y }
      : { x: point.x, y: -point.y };
  const nodes = result.nodes.map((positioned): PositionedNode =>
    axis === "horizontal"
      ? { ...positioned, x: -(positioned.x + positioned.width) }
      : { ...positioned, y: -(positioned.y + positioned.height) },
  );
  const edges = result.edges.map((edge): LayoutEdge =>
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
    bounds: calculateLayoutBounds(nodes, edges, nodeInsets),
  };
}

function layoutHorizontalTimeline(request: LayoutRequest): LayoutResult {
  const options = resolveMindMapTimelineLayoutOptions(request.options);
  const spacing = resolveLayoutSpacing(request.spacing, options.spacingScale);
  const rootSize = measureLayoutNodeSize(request.root, request.sizes);
  const rootPositioned: PositionedNode = {
    node: request.root,
    x: 0,
    y: -rootSize.height / 2,
    width: rootSize.width,
    height: rootSize.height,
    depth: 0,
  };

  if (
    request.collapsedIds.has(request.root.id) ||
    request.root.children.length === 0
  ) {
    return {
      nodes: [rootPositioned],
      edges: [],
      bounds: calculateLayoutBounds([rootPositioned], []),
    };
  }

  const rootInset = resolveLayoutNodeInset(request.nodeInsets, request.root.id);
  const gapAfterRoot = Math.max(44, spacing.primaryGap * 0.72) + rootInset.right;
  const stemGap = Math.max(28, spacing.primaryGap * 0.45);
  const childIndent = 22;
  const childRowGap = Math.max(10, spacing.siblingGap * 0.55);
  const minMilestoneStep = Math.max(48, spacing.subtreeGap * 1.6);

  const nodes: PositionedNode[] = [rootPositioned];
  const edges: LayoutEdge[] = [];

  let topCursorX = rootSize.width + gapAfterRoot * 0.4;
  let bottomCursorX = rootSize.width + gapAfterRoot * 0.4;
  let lastStemX = rootSize.width + gapAfterRoot * 0.25;

  for (const [index, milestone] of request.root.children.entries()) {
    const side: "top" | "bottom" =
      options.branchPlacement === "same-side"
        ? "bottom"
        : index % 2 === 0
          ? "top"
          : "bottom";
    const mSize = measureLayoutNodeSize(milestone, request.sizes);
    const mInset = resolveLayoutNodeInset(request.nodeInsets, milestone.id);
    const descendants = collectVisibleDescendants(
      milestone,
      request.collapsedIds,
    );

    let subHeight = 0;
    let maxRight = mInset.left + mSize.width + mInset.right;
    const childSpecs = descendants.map((entry) => {
      const size = measureLayoutNodeSize(entry.node, request.sizes);
      const inset = resolveLayoutNodeInset(request.nodeInsets, entry.node.id);
      const localX = (entry.relativeDepth - 1) * childIndent + childIndent;
      maxRight = Math.max(
        maxRight,
        localX + inset.left + size.width + inset.right,
      );
      return {
        node: entry.node,
        parentId: entry.parentId,
        depth: entry.relativeDepth + 1,
        localX,
        size,
        inset,
      };
    });
    if (childSpecs.length > 0) {
      subHeight =
        childSpecs.reduce(
          (total, spec) =>
            total + spec.inset.top + spec.size.height + spec.inset.bottom,
          0,
        ) +
        childRowGap * childSpecs.length;
    }

    const sideCursor = side === "top" ? topCursorX : bottomCursorX;
    const colX = Math.max(
      rootSize.width + gapAfterRoot,
      lastStemX + minMilestoneStep,
      sideCursor + spacing.subtreeGap,
    );
    const stemX = colX + mInset.left + 8;

    const milestoneY =
      side === "top"
        ? -(stemGap + mInset.bottom + mSize.height + subHeight)
        : stemGap + mInset.top;
    const positionedMilestone: PositionedNode = {
      node: milestone,
      x: colX + mInset.left,
      y: milestoneY,
      width: mSize.width,
      height: mSize.height,
      depth: 1,
    };
    nodes.push(positionedMilestone);

    const milestoneAnchorY = milestoneY + mSize.height;
    edges.push({
      id: createLayoutEdgeId(request.root.id, milestone.id),
      fromId: request.root.id,
      toId: milestone.id,
      path: createAxisTurnPath(
        { x: rootSize.width, y: 0 },
        { x: stemX, y: side === "top" ? milestoneAnchorY : milestoneY },
        "horizontal",
      ),
    });

    const placedById = new Map<string, PositionedNode>([
      [milestone.id, positionedMilestone],
    ]);
    let childY = milestoneY + mSize.height + mInset.bottom + childRowGap;
    for (const spec of childSpecs) {
      const childPositioned: PositionedNode = {
        node: spec.node,
        x: colX + spec.localX + spec.inset.left,
        y: childY + spec.inset.top,
        width: spec.size.width,
        height: spec.size.height,
        depth: spec.depth,
      };
      nodes.push(childPositioned);
      placedById.set(spec.node.id, childPositioned);

      const parent = placedById.get(spec.parentId);
      if (parent !== undefined) {
        const parentAnchorX =
          parent.node.id === milestone.id ? stemX : parent.x + 10;
        const startY = parent.y + parent.height;
        const childCenterY = childPositioned.y + childPositioned.height / 2;
        edges.push({
          id: createLayoutEdgeId(parent.node.id, childPositioned.node.id),
          fromId: parent.node.id,
          toId: childPositioned.node.id,
          path: createBraceConnectorPath(
            parentAnchorX,
            startY,
            childPositioned.x,
            childCenterY,
          ),
        });
      }
      childY += spec.inset.top + spec.size.height + spec.inset.bottom + childRowGap;
    }

    lastStemX = stemX;
    if (side === "top") {
      topCursorX = colX + maxRight;
    } else {
      bottomCursorX = colX + maxRight;
    }
  }

  return {
    nodes,
    edges,
    bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
  };
}

function layoutVerticalTimeline(request: LayoutRequest): LayoutResult {
  const options = resolveMindMapTimelineLayoutOptions(request.options);
  const spacing = resolveLayoutSpacing(request.spacing, options.spacingScale);
  const rootSize = measureLayoutNodeSize(request.root, request.sizes);
  const rootPositioned: PositionedNode = {
    node: request.root,
    x: -rootSize.width / 2,
    y: 0,
    width: rootSize.width,
    height: rootSize.height,
    depth: 0,
  };

  if (
    request.collapsedIds.has(request.root.id) ||
    request.root.children.length === 0
  ) {
    return {
      nodes: [rootPositioned],
      edges: [],
      bounds: calculateLayoutBounds([rootPositioned], []),
    };
  }

  const gapAfterRoot = Math.max(44, spacing.primaryGap * 0.65);
  const stemGap = Math.max(36, spacing.primaryGap * 0.62);
  const branchGap = Math.max(36, spacing.primaryGap * 0.58);
  const rowGap = Math.max(14, spacing.siblingGap * 0.8);
  const minMilestoneStep = Math.max(40, spacing.subtreeGap * 1.35);

  const nodes: PositionedNode[] = [rootPositioned];
  const edges: LayoutEdge[] = [];

  let leftCursorY = rootSize.height + gapAfterRoot * 0.4;
  let rightCursorY = rootSize.height + gapAfterRoot * 0.4;
  let lastAnchorY = rootSize.height + gapAfterRoot * 0.25;

  for (const [index, milestone] of request.root.children.entries()) {
    const side: "left" | "right" =
      options.branchPlacement === "same-side"
        ? "right"
        : index % 2 === 0
          ? "right"
          : "left";
    const orientation: LayoutOrientation =
      side === "right" ? "left-to-right" : "right-to-left";

    const subtree = BUILT_IN_TREE_LAYOUT_ENGINE.layout({
      ...request,
      layoutId: `${request.layoutId}:timeline-v:${milestone.id}`,
      engineId: TREE_LAYOUT_ENGINE_ID,
      root: milestone,
      orientation,
      spacing: {
        primaryGap: branchGap,
        secondaryGap: rowGap,
        siblingGap: rowGap,
        subtreeGap: Math.max(rowGap, spacing.subtreeGap * 0.9),
      },
      options: {
        compactness: "comfortable",
        alignSameLevel: false,
      },
    });

    const positionedM = subtree.nodes.find(
      (candidate) => candidate.node.id === milestone.id,
    );
    if (positionedM === undefined) {
      continue;
    }

    const sideCursor = side === "left" ? leftCursorY : rightCursorY;
    const mCenterOffset = positionedM.y + positionedM.height / 2 - subtree.bounds.y;
    const minSubtreeY = Math.max(
      rootSize.height + gapAfterRoot,
      sideCursor + spacing.subtreeGap,
      lastAnchorY + minMilestoneStep - mCenterOffset,
    );
    const deltaY = minSubtreeY - subtree.bounds.y;
    const deltaX =
      side === "right"
        ? stemGap - positionedM.x
        : -stemGap - (positionedM.x + positionedM.width);

    const translatedNodes = subtree.nodes.map((positioned): PositionedNode => ({
      ...positioned,
      x: positioned.x + deltaX,
      y: positioned.y + deltaY,
      depth: positioned.depth + 1,
    }));
    const translatedById = new Map(
      translatedNodes.map((positioned) => [positioned.node.id, positioned]),
    );
    for (const placed of translatedNodes) {
      nodes.push(placed);
    }

    const worldM = translatedById.get(milestone.id);
    if (worldM === undefined) {
      continue;
    }
    const mAnchorY = worldM.y + worldM.height / 2;
    edges.push({
      id: createLayoutEdgeId(request.root.id, milestone.id),
      fromId: request.root.id,
      toId: milestone.id,
      path: createAxisTurnPath(
        { x: 0, y: rootSize.height },
        {
          x: side === "right" ? worldM.x : worldM.x + worldM.width,
          y: mAnchorY,
        },
        "vertical",
      ),
    });

    for (const edge of subtree.edges) {
      const from = translatedById.get(edge.fromId);
      const to = translatedById.get(edge.toId);
      if (from === undefined || to === undefined) {
        continue;
      }
      edges.push({
        ...edge,
        path: createHorizontalBranchCurve(from, to, side),
      });
    }

    lastAnchorY = mAnchorY;
    if (side === "left") {
      leftCursorY = minSubtreeY + subtree.bounds.height;
    } else {
      rightCursorY = minSubtreeY + subtree.bounds.height;
    }
  }

  return {
    nodes,
    edges,
    bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
  };
}

function collectVisibleDescendants(
  root: MindMapNode,
  collapsedIds: ReadonlySet<string>,
): ReadonlyArray<{
  readonly node: MindMapNode;
  readonly parentId: string;
  readonly relativeDepth: number;
}> {
  if (collapsedIds.has(root.id)) {
    return [];
  }
  const result: Array<{
    readonly node: MindMapNode;
    readonly parentId: string;
    readonly relativeDepth: number;
  }> = [];
  const visit = (parent: MindMapNode, relativeDepth: number): void => {
    for (const child of parent.children) {
      result.push({ node: child, parentId: parent.id, relativeDepth });
      if (!collapsedIds.has(child.id)) {
        visit(child, relativeDepth + 1);
      }
    }
  };
  visit(root, 1);
  return result;
}

function createAxisTurnPath(
  axisStart: LayoutPoint,
  target: LayoutPoint,
  axis: "horizontal" | "vertical",
): LayoutPath {
  if (axis === "horizontal") {
    const dy = target.y - axisStart.y;
    const dx = target.x - axisStart.x;
    if (Math.abs(dy) < 0.5) {
      return {
        start: axisStart,
        segments: [{ kind: "line", to: target }],
      };
    }
    const radius = Math.min(10, Math.abs(dy) * 0.45, Math.abs(dx) * 0.45);
    const signX = dx >= 0 ? 1 : -1;
    const signY = dy >= 0 ? 1 : -1;
    if (radius < 1) {
      return {
        start: axisStart,
        segments: [
          { kind: "line", to: { x: target.x, y: axisStart.y } },
          { kind: "line", to: target },
        ],
      };
    }
    return {
      start: axisStart,
      segments: [
        { kind: "line", to: { x: target.x - signX * radius, y: axisStart.y } },
        {
          kind: "quadratic",
          control: { x: target.x, y: axisStart.y },
          to: { x: target.x, y: axisStart.y + signY * radius },
        },
        { kind: "line", to: target },
      ],
    };
  }

  const dx = target.x - axisStart.x;
  const dy = target.y - axisStart.y;
  if (Math.abs(dx) < 0.5) {
    return {
      start: axisStart,
      segments: [{ kind: "line", to: target }],
    };
  }
  const radius = Math.min(10, Math.abs(dx) * 0.45, Math.abs(dy) * 0.45);
  const signX = dx >= 0 ? 1 : -1;
  const signY = dy >= 0 ? 1 : -1;
  if (radius < 1) {
    return {
      start: axisStart,
      segments: [
        { kind: "line", to: { x: axisStart.x, y: target.y } },
        { kind: "line", to: target },
      ],
    };
  }
  return {
    start: axisStart,
    segments: [
      { kind: "line", to: { x: axisStart.x, y: target.y - signY * radius } },
      {
        kind: "quadratic",
        control: { x: axisStart.x, y: target.y },
        to: { x: axisStart.x + signX * radius, y: target.y },
      },
      { kind: "line", to: target },
    ],
  };
}

function createBraceConnectorPath(
  stemX: number,
  startY: number,
  childX: number,
  childCenterY: number,
): LayoutPath {
  const dx = childX - stemX;
  const dy = childCenterY - startY;
  const radius = Math.min(7, Math.max(0, dx * 0.45), Math.max(0, dy * 0.45));
  if (radius < 1) {
    return {
      start: { x: stemX, y: startY },
      segments: [
        { kind: "line", to: { x: stemX, y: childCenterY } },
        { kind: "line", to: { x: childX, y: childCenterY } },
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
      { kind: "line", to: { x: childX, y: childCenterY } },
    ],
  };
}

function createHorizontalBranchCurve(
  from: PositionedNode,
  to: PositionedNode,
  side: "left" | "right",
): LayoutPath {
  const start = {
    x: side === "right" ? from.x + from.width : from.x,
    y: from.y + from.height / 2,
  };
  const end = {
    x: side === "right" ? to.x : to.x + to.width,
    y: to.y + to.height / 2,
  };
  const controlX = (start.x + end.x) / 2;
  return {
    start,
    segments: [
      {
        kind: "cubic",
        control1: { x: controlX, y: start.y },
        control2: { x: controlX, y: end.y },
        to: end,
      },
    ],
  };
}
