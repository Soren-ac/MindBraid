import type { LayoutOrientation } from "../core/model";
import {
  BUILT_IN_TREE_LAYOUT_ENGINE,
  TREE_LAYOUT_ENGINE_ID,
  calculateLayoutBounds,
  resolveAxisAlignedNodeDropPlacement,
  resolveLayoutNodeInset,
  type LayoutEdge,
  type LayoutEngine,
  type LayoutPath,
  type LayoutRequest,
  type LayoutResult,
  type PositionedNode,
} from "./layout";
import { resolveMindMapOrgChartLayoutOptions } from "./layout-options";

export const ORG_CHART_LAYOUT_ENGINE_ID = "org-chart";

/**
 * Top-down / bottom-up organizational chart engine with shared orthogonal
 * bus connectors between each parent and its direct children.
 */
export const ORG_CHART_LAYOUT_ENGINE: LayoutEngine = Object.freeze({
  id: ORG_CHART_LAYOUT_ENGINE_ID,
  resolveNodeDropPlacement: resolveAxisAlignedNodeDropPlacement,
  layout(request: LayoutRequest): LayoutResult {
    const orientation = normalizeOrgChartOrientation(request.orientation);
    const options = resolveMindMapOrgChartLayoutOptions(request.options);
    const treeResult = BUILT_IN_TREE_LAYOUT_ENGINE.layout({
      ...request,
      engineId: TREE_LAYOUT_ENGINE_ID,
      orientation,
      options: {
        compactness: options.compactness,
        alignSameLevel: options.alignSameLevel,
      },
    });

    const nodeById = new Map<string, PositionedNode>(
      treeResult.nodes.map((positioned) => [positioned.node.id, positioned]),
    );
    const childrenByParent = new Map<string, PositionedNode[]>();
    for (const edge of treeResult.edges) {
      const child = nodeById.get(edge.toId);
      if (child === undefined) {
        continue;
      }
      const list = childrenByParent.get(edge.fromId);
      if (list === undefined) {
        childrenByParent.set(edge.fromId, [child]);
      } else {
        list.push(child);
      }
    }

    const dir = orientation === "top-to-bottom" ? 1 : -1;
    const busYByParent = new Map<string, number>();
    for (const [parentId, children] of childrenByParent) {
      const parent = nodeById.get(parentId);
      if (parent === undefined || children.length === 0) {
        continue;
      }
      const parentAnchorY =
        dir === 1 ? parent.y + parent.height : parent.y;
      let nearestDelta = Number.POSITIVE_INFINITY;
      for (const child of children) {
        const childInset = resolveLayoutNodeInset(
          request.nodeInsets,
          child.node.id,
        );
        const childAnchorY =
          dir === 1
            ? child.y - childInset.top
            : child.y + child.height + childInset.bottom;
        nearestDelta = Math.min(
          nearestDelta,
          Math.abs(childAnchorY - parentAnchorY),
        );
      }
      const offset = Number.isFinite(nearestDelta)
        ? Math.max(8, nearestDelta * 0.5)
        : 16;
      busYByParent.set(parentId, parentAnchorY + dir * offset);
    }

    const edges = treeResult.edges.map((edge): LayoutEdge => {
      const from = nodeById.get(edge.fromId);
      const to = nodeById.get(edge.toId);
      const busY = busYByParent.get(edge.fromId);
      if (from === undefined || to === undefined || busY === undefined) {
        return { ...edge, preservePathGeometry: true };
      }
      return {
        ...edge,
        preservePathGeometry: true,
        path: createOrgChartEdgePath(from, to, busY, orientation),
      };
    });

    return {
      nodes: treeResult.nodes,
      edges,
      bounds: calculateLayoutBounds(
        treeResult.nodes,
        edges,
        request.nodeInsets,
      ),
    };
  },
});

function normalizeOrgChartOrientation(
  orientation: LayoutOrientation,
): "top-to-bottom" | "bottom-to-top" {
  return orientation === "bottom-to-top" ? "bottom-to-top" : "top-to-bottom";
}

function createOrgChartEdgePath(
  from: PositionedNode,
  to: PositionedNode,
  busY: number,
  orientation: "top-to-bottom" | "bottom-to-top",
): LayoutPath {
  const startX = from.x + from.width / 2;
  const startY = orientation === "top-to-bottom" ? from.y + from.height : from.y;
  const endX = to.x + to.width / 2;
  const endY = orientation === "top-to-bottom" ? to.y : to.y + to.height;
  const dx = endX - startX;
  if (Math.abs(dx) < 0.5) {
    return {
      start: { x: startX, y: startY },
      segments: [{ kind: "line", to: { x: endX, y: endY } }],
    };
  }

  const signX = dx > 0 ? 1 : -1;
  const dir1 = busY >= startY ? 1 : -1;
  const dir2 = endY >= busY ? 1 : -1;
  const radius = Math.min(
    10,
    Math.abs(dx) / 2,
    Math.abs(busY - startY) * 0.45,
    Math.abs(endY - busY) * 0.45,
  );

  if (radius < 1) {
    return {
      start: { x: startX, y: startY },
      segments: [
        { kind: "line", to: { x: startX, y: busY } },
        { kind: "line", to: { x: endX, y: busY } },
        { kind: "line", to: { x: endX, y: endY } },
      ],
    };
  }

  return {
    start: { x: startX, y: startY },
    segments: [
      { kind: "line", to: { x: startX, y: busY - dir1 * radius } },
      {
        kind: "quadratic",
        control: { x: startX, y: busY },
        to: { x: startX + signX * radius, y: busY },
      },
      { kind: "line", to: { x: endX - signX * radius, y: busY } },
      {
        kind: "quadratic",
        control: { x: endX, y: busY },
        to: { x: endX, y: busY + dir2 * radius },
      },
      { kind: "line", to: { x: endX, y: endY } },
    ],
  };
}
