import {
  BILATERAL_TREE_LAYOUT_ENGINE,
  BILATERAL_TREE_LAYOUT_ENGINE_ID,
} from "./bilateral-layout";
import {
  BRACE_TREE_LAYOUT_ENGINE,
  BRACE_TREE_LAYOUT_ENGINE_ID,
} from "./brace-tree-layout";
import {
  FISHBONE_LAYOUT_ENGINE,
  FISHBONE_LAYOUT_ENGINE_ID,
} from "./fishbone-layout";
import {
  MATRIX_LAYOUT_ENGINE,
  MATRIX_LAYOUT_ENGINE_ID,
} from "./matrix-layout";
import {
  BUILT_IN_TREE_LAYOUT_ENGINE,
  TREE_LAYOUT_ENGINE_ID,
  createLayoutEngineResolver,
  type LayoutEngine,
  type LayoutEngineResolver,
} from "./layout";
import {
  ORG_CHART_LAYOUT_ENGINE,
  ORG_CHART_LAYOUT_ENGINE_ID,
} from "./org-chart-layout";
import {
  RADIAL_LAYOUT_ENGINE,
  RADIAL_LAYOUT_ENGINE_ID,
} from "./radial-layout";
import {
  TIMELINE_LAYOUT_ENGINE,
  TIMELINE_LAYOUT_ENGINE_ID,
} from "./timeline-layout";

export interface MindMapLayoutEngineRegistry extends LayoutEngineResolver {
  list(): readonly LayoutEngine[];
  has(engineId: string): boolean;
}

export function createMindMapLayoutEngineRegistry(
  engines: readonly LayoutEngine[],
): MindMapLayoutEngineRegistry {
  const resolver = createLayoutEngineResolver(engines);
  const registered = [...engines];
  const ids = new Set(registered.map(({ id }) => id));
  return {
    ...resolver,
    list(): readonly LayoutEngine[] {
      return registered;
    },
    has(engineId: string): boolean {
      return ids.has(engineId);
    },
  };
}

export const DEFAULT_MIND_MAP_LAYOUT_ENGINE_ID =
  BILATERAL_TREE_LAYOUT_ENGINE_ID;

export const BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY =
  createMindMapLayoutEngineRegistry([
    BILATERAL_TREE_LAYOUT_ENGINE,
    BUILT_IN_TREE_LAYOUT_ENGINE,
    ORG_CHART_LAYOUT_ENGINE,
    FISHBONE_LAYOUT_ENGINE,
    TIMELINE_LAYOUT_ENGINE,
    BRACE_TREE_LAYOUT_ENGINE,
    MATRIX_LAYOUT_ENGINE,
    RADIAL_LAYOUT_ENGINE,
  ]);

export {
  BILATERAL_TREE_LAYOUT_ENGINE_ID,
  BRACE_TREE_LAYOUT_ENGINE_ID,
  FISHBONE_LAYOUT_ENGINE_ID,
  MATRIX_LAYOUT_ENGINE_ID,
  ORG_CHART_LAYOUT_ENGINE_ID,
  RADIAL_LAYOUT_ENGINE_ID,
  TIMELINE_LAYOUT_ENGINE_ID,
  TREE_LAYOUT_ENGINE_ID,
};
