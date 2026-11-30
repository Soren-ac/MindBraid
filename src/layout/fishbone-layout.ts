import type { LayoutOrientation } from "../core/model";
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
  type LayoutPath,
  type LayoutPoint,
  type LayoutRequest,
  type LayoutResult,
  type PositionedNode,
} from "./layout";
import { resolveMindMapFishboneLayoutOptions } from "./layout-options";

export const FISHBONE_LAYOUT_ENGINE_ID = "fishbone";

const RIB_SLOPE = 0.56;
const RIB_HORIZONTAL_GAP = 22;
const DROP_EDGE_RATIO = 0.25;

export const resolveFishboneDropPlacement: LayoutNodeDropPlacementResolver = ({
  target,
  point,
  orientation,
}) => {
  if (target.depth === 1) {
    if (target.width <= 0) {
      return "child";
    }
    const ratio = (point.x - target.x) / target.width;
    const rtl = orientation === "right-to-left";
    const normalizedRatio = rtl ? 1 - ratio : ratio;
    if (normalizedRatio < DROP_EDGE_RATIO) {
      return "before";
    }
    if (normalizedRatio > 1 - DROP_EDGE_RATIO) {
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
 * Ishikawa / fishbone diagram layout engine.
 *
 * Places the root head on the left (`left-to-right`) or right (`right-to-left`),
 * extends a horizontal central spine, attaches alternating angled main cause ribs,
 * and grows sub-causes horizontally parallel to the spine.
 */
export const FISHBONE_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
  id: FISHBONE_LAYOUT_ENGINE_ID,
  resolveNodeDropPlacement: resolveFishboneDropPlacement,
  layout(request: LayoutRequest): LayoutResult {
    const orientation =
      request.orientation === "right-to-left"
        ? "right-to-left"
        : "left-to-right";
    const canonical = layoutCanonicalFishbone({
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

function layoutCanonicalFishbone(request: LayoutRequest): LayoutResult {
  const options = resolveMindMapFishboneLayoutOptions(request.options);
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
      bounds: calculateLayoutBounds([rootPositioned], [], request.nodeInsets),
    };
  }

  const spineStartGap = Math.max(40, spacing.primaryGap * 0.72);
  const subGapX = Math.max(32, spacing.primaryGap * 0.58);
  const rowGapY = Math.max(14, spacing.siblingGap * 0.78);
  const branchStaggerX = Math.max(44, spacing.subtreeGap * 1.4);

  const nodes: PositionedNode[] = [rootPositioned];
  const edges: LayoutEdge[] = [];
  const rootInset = resolveLayoutNodeInset(request.nodeInsets, request.root.id);
  const rootRightEdge = rootSize.width + rootInset.right;

  let topRightEdgeX = rootRightEdge + spineStartGap * 0.4;
  let bottomRightEdgeX = rootRightEdge + spineStartGap * 0.4;
  let lastJunctionX = rootRightEdge + spineStartGap * 0.35;

  for (const [index, branchNode] of request.root.children.entries()) {
    const side: "top" | "bottom" =
      options.ribPlacement === "top-only"
        ? "top"
        : options.ribPlacement === "bottom-only"
          ? "bottom"
          : index % 2 === 0
            ? "top"
            : "bottom";
    const sign = side === "top" ? -1 : 1;

    const branchSize = measureLayoutNodeSize(branchNode, request.sizes);
    const childSubtrees = request.collapsedIds.has(branchNode.id)
      ? []
      : branchNode.children.map((child) =>
          BUILT_IN_TREE_LAYOUT_ENGINE.layout({
            ...request,
            layoutId: `${request.layoutId}:fishbone:${child.id}`,
            engineId: TREE_LAYOUT_ENGINE_ID,
            root: child,
            orientation: "left-to-right",
            spacing: {
              primaryGap: subGapX,
              secondaryGap: rowGapY,
              siblingGap: rowGapY,
              subtreeGap: Math.max(rowGapY, spacing.subtreeGap * 0.85),
            },
            options: {
              compactness: "comfortable",
              alignSameLevel: false,
            },
          }),
        );

    const localNodes: PositionedNode[] = [];
    const localDepth2Entries: Array<{
      readonly node: PositionedNode;
      readonly ribX: number;
      readonly centerY: number;
    }> = [];
    const localDeepEdges: LayoutEdge[] = [];

    let curAbsY = Math.max(24, spacing.subtreeGap * 0.9);
    for (const [subIndex, subtree] of childSubtrees.entries()) {
      const subRoot = subtree.nodes.find(
        (candidate) => candidate.node.id === branchNode.children[subIndex]?.id,
      );
      if (subRoot === undefined) {
        continue;
      }
      const subTopY =
        sign === -1 ? -(curAbsY + subtree.bounds.height) : curAbsY;
      const offsetY = subTopY - subtree.bounds.y;
      const subRootCenterY = subRoot.y + subRoot.height / 2 + offsetY;
      const ribJoinX = RIB_SLOPE * Math.abs(subRootCenterY);
      const offsetX = ribJoinX + RIB_HORIZONTAL_GAP - subRoot.x;

      for (const positioned of subtree.nodes) {
        const mapped: PositionedNode = {
          node: positioned.node,
          x: positioned.x + offsetX,
          y: positioned.y + offsetY,
          width: positioned.width,
          height: positioned.height,
          depth: positioned.depth + 2,
        };
        localNodes.push(mapped);
        if (mapped.depth === 2) {
          localDepth2Entries.push({
            node: mapped,
            ribX: ribJoinX,
            centerY: mapped.y + mapped.height / 2,
          });
        }
      }

      const shiftedNodeById = new Map(
        localNodes.map((positioned) => [positioned.node.id, positioned]),
      );
      for (const edge of subtree.edges) {
        const from = shiftedNodeById.get(edge.fromId);
        const to = shiftedNodeById.get(edge.toId);
        if (from === undefined || to === undefined) {
          continue;
        }
        localDeepEdges.push({
          ...edge,
          path: createHorizontalCurvePath(from, to),
        });
      }

      curAbsY += subtree.bounds.height + rowGapY;
    }

    const branchInset = resolveLayoutNodeInset(request.nodeInsets, branchNode.id);
    const boneTipAbsY =
      (childSubtrees.length > 0
        ? curAbsY + 8
        : Math.max(46, rootSize.height * 0.95)) +
      (sign === -1 ? branchInset.bottom : branchInset.top);
    const ribTipX = RIB_SLOPE * boneTipAbsY;
    const boneY = sign === -1 ? -(boneTipAbsY + branchSize.height) : boneTipAbsY;
    const boneAnchorY = sign === -1 ? boneY + branchSize.height : boneY;
    const localBone: PositionedNode = {
      node: branchNode,
      x: ribTipX - branchSize.width / 2,
      y: boneY,
      width: branchSize.width,
      height: branchSize.height,
      depth: 1,
    };

    let minLocalX = Math.min(0, localBone.x - branchInset.left);
    let maxLocalX = Math.max(
      ribTipX,
      localBone.x + localBone.width + branchInset.right,
    );
    for (const placed of localNodes) {
      const placedInset = resolveLayoutNodeInset(
        request.nodeInsets,
        placed.node.id,
      );
      minLocalX = Math.min(minLocalX, placed.x - placedInset.left);
      maxLocalX = Math.max(
        maxLocalX,
        placed.x + placed.width + placedInset.right,
      );
    }

    const sideCursorX = side === "top" ? topRightEdgeX : bottomRightEdgeX;
    const junctionX = Math.max(
      rootRightEdge + spineStartGap,
      lastJunctionX + branchStaggerX,
      sideCursorX + spacing.subtreeGap - minLocalX,
    );

    const worldBone: PositionedNode = {
      ...localBone,
      x: localBone.x + junctionX,
    };
    const worldBoneAnchor: LayoutPoint = {
      x: ribTipX + junctionX,
      y: boneAnchorY,
    };
    nodes.push(worldBone);

    edges.push({
      id: createLayoutEdgeId(request.root.id, branchNode.id),
      fromId: request.root.id,
      toId: branchNode.id,
      preservePathGeometry: true,
      path: {
        start: { x: rootSize.width, y: 0 },
        segments: [
          { kind: "line", to: { x: junctionX, y: 0 } },
          { kind: "line", to: worldBoneAnchor },
        ],
      },
    });

    for (const entry of localDepth2Entries) {
      const worldChild: PositionedNode = {
        ...entry.node,
        x: entry.node.x + junctionX,
      };
      edges.push({
        id: createLayoutEdgeId(branchNode.id, worldChild.node.id),
        fromId: branchNode.id,
        toId: worldChild.node.id,
        preservePathGeometry: true,
        path: {
          start: worldBoneAnchor,
          segments: [
            { kind: "line", to: { x: entry.ribX + junctionX, y: entry.centerY } },
            { kind: "line", to: { x: worldChild.x, y: entry.centerY } },
          ],
        },
      });
    }

    for (const placed of localNodes) {
      nodes.push({
        ...placed,
        x: placed.x + junctionX,
      });
    }
    for (const deepEdge of localDeepEdges) {
      edges.push(
        deepEdge.path === undefined
          ? { ...deepEdge, preservePathGeometry: true }
          : {
              ...deepEdge,
              preservePathGeometry: true,
              path: transformLayoutPath(deepEdge.path, (pt) => ({
                x: pt.x + junctionX,
                y: pt.y,
              })),
            },
      );
    }

    lastJunctionX = junctionX;
    if (side === "top") {
      topRightEdgeX = junctionX + maxLocalX;
    } else {
      bottomRightEdgeX = junctionX + maxLocalX;
    }
  }

  return {
    nodes,
    edges,
    bounds: calculateLayoutBounds(nodes, edges, request.nodeInsets),
  };
}

function createHorizontalCurvePath(
  from: PositionedNode,
  to: PositionedNode,
): LayoutPath {
  const start = {
    x: from.x + from.width,
    y: from.y + from.height / 2,
  };
  const end = {
    x: to.x,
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

export function normalizeFishboneOrientation(
  orientation: LayoutOrientation,
): "left-to-right" | "right-to-left" {
  return orientation === "right-to-left" ? "right-to-left" : "left-to-right";
}
