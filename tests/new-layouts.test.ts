// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from "vitest";

import { BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION } from "../src/application/composition/built-in-composition";
import { parseMarkdown } from "../src/core/parser";
import type { LayoutOrientation, MindMapNode } from "../src/core/model";
import { serializeMindMapExportSceneToSvg } from "../src/export/svg";
import {
  getLayoutPathPoints,
  type LayoutEngine,
  type LayoutRequest,
  type LayoutResult,
  type NodeSize,
  type PositionedNode,
} from "../src/layout/layout";
import {
  BRACE_TREE_LAYOUT_ENGINE_ID,
  BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY,
  FISHBONE_LAYOUT_ENGINE_ID,
  ORG_CHART_LAYOUT_ENGINE_ID,
  TIMELINE_LAYOUT_ENGINE_ID,
} from "../src/layout/layouts";
import {
  createDefaultMindMapInteractionState,
  createDefaultMindMapPresentation,
} from "../src/presentation/presentation";
import { applyMindMapPresentationPatch } from "../src/presentation/presentation-patch";
import { DomSvgMindMapRenderer } from "../src/ui/renderer";

afterEach(() => {
  document.body.replaceChildren();
});

const SAMPLE_MARKDOWN = [
  "# Alpha Branch",
  "## Alpha Child One",
  "- Alpha Leaf A",
  "- Alpha Leaf B",
  "## Alpha Child Two",
  "# Beta Branch",
  "## Beta Child One",
  "## Beta Child Two",
  "- Beta Leaf A",
  "# Gamma Branch",
  "## Gamma Child One",
  "# Delta Branch",
  "## Delta Child One",
].join("\n");

function measureTree(root: MindMapNode): ReadonlyMap<string, NodeSize> {
  const sizes = new Map<string, NodeSize>();
  const stack: MindMapNode[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === undefined) {
      continue;
    }
    sizes.set(node.id, {
      width: node.kind === "root" ? 168 : 124,
      height: node.kind === "root" ? 54 : 36,
    });
    stack.push(...node.children);
  }
  return sizes;
}

function collectNodes(root: MindMapNode): MindMapNode[] {
  const result: MindMapNode[] = [];
  const visit = (node: MindMapNode): void => {
    result.push(node);
    for (const child of node.children) {
      visit(child);
    }
  };
  visit(root);
  return result;
}

function assertZeroOverlaps(nodes: readonly PositionedNode[]): void {
  const epsilon = 0.01;
  for (let i = 0; i < nodes.length; i += 1) {
    const a = nodes[i];
    if (a === undefined) {
      continue;
    }
    for (let j = i + 1; j < nodes.length; j += 1) {
      const b = nodes[j];
      if (b === undefined) {
        continue;
      }
      const overlapsX =
        a.x < b.x + b.width - epsilon && b.x < a.x + a.width - epsilon;
      const overlapsY =
        a.y < b.y + b.height - epsilon && b.y < a.y + a.height - epsilon;
      expect(
        overlapsX && overlapsY,
        `Overlap between "${a.node.text}" and "${b.node.text}"`,
      ).toBe(false);
    }
  }
}

function assertBoundsContainScene(result: LayoutResult): void {
  const { bounds } = result;
  for (const node of result.nodes) {
    expect(node.x).toBeGreaterThanOrEqual(bounds.x - 0.5);
    expect(node.y).toBeGreaterThanOrEqual(bounds.y - 0.5);
    expect(node.x + node.width).toBeLessThanOrEqual(
      bounds.x + bounds.width + 0.5,
    );
    expect(node.y + node.height).toBeLessThanOrEqual(
      bounds.y + bounds.height + 0.5,
    );
  }
  for (const edge of result.edges) {
    if (edge.path === undefined) {
      continue;
    }
    for (const point of getLayoutPathPoints(edge.path)) {
      expect(point.x).toBeGreaterThanOrEqual(bounds.x - 0.5);
      expect(point.y).toBeGreaterThanOrEqual(bounds.y - 0.5);
      expect(point.x).toBeLessThanOrEqual(bounds.x + bounds.width + 0.5);
      expect(point.y).toBeLessThanOrEqual(bounds.y + bounds.height + 0.5);
    }
  }
}

function runLayout(
  engineId: string,
  orientation: LayoutOrientation,
  options: LayoutRequest["options"] = {},
  collapsedTexts: readonly string[] = [],
): { root: MindMapNode; engine: LayoutEngine; result: LayoutResult } {
  const document = parseMarkdown(SAMPLE_MARKDOWN, "Root Focus.md", "Root Focus");
  const allNodes = collectNodes(document.root);
  const collapsedIds = new Set(
    allNodes
      .filter((node) => collapsedTexts.includes(node.text))
      .map((node) => node.id),
  );
  const engine = BUILT_IN_MIND_MAP_LAYOUT_ENGINE_REGISTRY.resolve(engineId);
  const result = engine.layout({
    layoutId: `${engineId}-${orientation}`,
    documentId: document.root.id,
    revision: 1,
    engineId,
    root: document.root,
    sizes: measureTree(document.root),
    orientation,
    collapsedIds,
    spacing: {
      primaryGap: 64,
      secondaryGap: 22,
      siblingGap: 20,
      subtreeGap: 24,
    },
    options,
  });
  return { root: document.root, engine, result };
}

function byText(
  nodes: readonly PositionedNode[],
  text: string,
): PositionedNode {
  const match = nodes.find((item) => item.node.text === text);
  if (match === undefined) {
    throw new Error(`Missing positioned node "${text}".`);
  }
  return match;
}

describe("additional built-in layout engines", () => {
  it("lays out org-chart cleanly without overlaps in top-to-bottom and bottom-to-top", () => {
    for (const orientation of ["top-to-bottom", "bottom-to-top"] as const) {
      for (const compactness of ["compact", "comfortable", "spacious"] as const) {
        const { result } = runLayout(ORG_CHART_LAYOUT_ENGINE_ID, orientation, {
          compactness,
        });
        assertZeroOverlaps(result.nodes);
        assertBoundsContainScene(result);
        expect(result.edges).toHaveLength(result.nodes.length - 1);

        const root = byText(result.nodes, "Root Focus");
        const alpha = byText(result.nodes, "Alpha Branch");
        const beta = byText(result.nodes, "Beta Branch");
        expect(alpha.y).toBeCloseTo(beta.y, 1);
        if (orientation === "top-to-bottom") {
          expect(alpha.y).toBeGreaterThan(root.y + root.height);
        } else {
          expect(alpha.y + alpha.height).toBeLessThan(root.y);
        }
      }
    }
  });

  it("supports fishbone rib placement options and directional mirroring", () => {
    for (const orientation of ["left-to-right", "right-to-left"] as const) {
      for (const fishboneRibPlacement of [
        "alternating",
        "top-only",
        "bottom-only",
      ] as const) {
        const { result } = runLayout(FISHBONE_LAYOUT_ENGINE_ID, orientation, {
          fishboneRibPlacement,
        });
        assertZeroOverlaps(result.nodes);
        assertBoundsContainScene(result);
        expect(result.edges.length).toBeGreaterThanOrEqual(
          result.nodes.length - 1,
        );

        const root = byText(result.nodes, "Root Focus");
        const alpha = byText(result.nodes, "Alpha Branch");
        const beta = byText(result.nodes, "Beta Branch");
        const rootCenterY = root.y + root.height / 2;

        if (orientation === "left-to-right") {
          expect(alpha.x).toBeGreaterThan(root.x + root.width);
        } else {
          expect(alpha.x + alpha.width).toBeLessThan(root.x);
        }

        if (fishboneRibPlacement === "top-only") {
          expect(alpha.y + alpha.height).toBeLessThan(rootCenterY);
          expect(beta.y + beta.height).toBeLessThan(rootCenterY);
        } else if (fishboneRibPlacement === "bottom-only") {
          expect(alpha.y).toBeGreaterThan(rootCenterY);
          expect(beta.y).toBeGreaterThan(rootCenterY);
        } else {
          expect(alpha.y + alpha.height).toBeLessThan(rootCenterY);
          expect(beta.y).toBeGreaterThan(rootCenterY);
        }
      }
    }
  });

  it("orders timeline milestones chronologically across all 4 orientations", () => {
    for (const orientation of [
      "left-to-right",
      "right-to-left",
      "top-to-bottom",
      "bottom-to-top",
    ] as const) {
      for (const timelineBranchPlacement of [
        "alternating",
        "same-side",
      ] as const) {
        const { result } = runLayout(TIMELINE_LAYOUT_ENGINE_ID, orientation, {
          timelineBranchPlacement,
        });
        assertZeroOverlaps(result.nodes);
        assertBoundsContainScene(result);

        const root = byText(result.nodes, "Root Focus");
        const alpha = byText(result.nodes, "Alpha Branch");
        const beta = byText(result.nodes, "Beta Branch");
        const gamma = byText(result.nodes, "Gamma Branch");

        if (orientation === "left-to-right") {
          expect(alpha.x).toBeGreaterThan(root.x + root.width);
          expect(beta.x).toBeGreaterThan(alpha.x);
          expect(gamma.x).toBeGreaterThan(beta.x);
          if (timelineBranchPlacement === "same-side") {
            expect(alpha.y).toBeCloseTo(beta.y, 1);
          }
        } else if (orientation === "right-to-left") {
          expect(alpha.x + alpha.width).toBeLessThan(root.x);
          expect(beta.x).toBeLessThan(alpha.x);
          expect(gamma.x).toBeLessThan(beta.x);
        } else if (orientation === "top-to-bottom") {
          expect(alpha.y).toBeGreaterThan(root.y + root.height);
          expect(beta.y).toBeGreaterThan(alpha.y);
          expect(gamma.y).toBeGreaterThan(beta.y);
        } else {
          expect(alpha.y + alpha.height).toBeLessThan(root.y);
          expect(beta.y).toBeLessThan(alpha.y);
          expect(gamma.y).toBeLessThan(beta.y);
        }
      }
    }
  });

  it("stacks brace-tree outline nodes vertically without overlap in both directions", () => {
    for (const orientation of ["left-to-right", "right-to-left"] as const) {
      const { result } = runLayout(BRACE_TREE_LAYOUT_ENGINE_ID, orientation);
      assertZeroOverlaps(result.nodes);
      assertBoundsContainScene(result);

      const root = byText(result.nodes, "Root Focus");
      const alpha = byText(result.nodes, "Alpha Branch");
      const alphaChild1 = byText(result.nodes, "Alpha Child One");
      const beta = byText(result.nodes, "Beta Branch");

      expect(alphaChild1.y).toBeGreaterThan(alpha.y);
      expect(alpha.y).toBeGreaterThan(root.y + root.height);
      expect(alphaChild1.y).toBeGreaterThan(alpha.y);
      expect(beta.y).toBeGreaterThan(alphaChild1.y);
      if (orientation === "left-to-right") {
        expect(alpha.x).toBeGreaterThan(root.x);
        expect(alphaChild1.x).toBeGreaterThan(alpha.x);
      } else {
        expect(alpha.x + alpha.width).toBeLessThan(root.x + root.width);
        expect(alphaChild1.x + alphaChild1.width).toBeLessThan(
          alpha.x + alpha.width,
        );
      }
    }
  });

  it("excludes collapsed descendants and preserves canonical node identities", () => {
    for (const [engineId, orientation] of [
      [ORG_CHART_LAYOUT_ENGINE_ID, "top-to-bottom"],
      [FISHBONE_LAYOUT_ENGINE_ID, "left-to-right"],
      [TIMELINE_LAYOUT_ENGINE_ID, "left-to-right"],
      [BRACE_TREE_LAYOUT_ENGINE_ID, "left-to-right"],
    ] as const) {
      const { root, result } = runLayout(
        engineId,
        orientation,
        {},
        ["Alpha Branch"],
      );
      const texts = result.nodes.map((item) => item.node.text);
      expect(texts).toContain("Alpha Branch");
      expect(texts).not.toContain("Alpha Child One");
      expect(texts).not.toContain("Alpha Leaf A");
      expect(result.nodes.find((item) => item.node === root)).toBeDefined();
      assertZeroOverlaps(result.nodes);
    }
  });

  it("resolves drop placements cleanly across all four engines", () => {
    for (const [engineId, orientation] of [
      [ORG_CHART_LAYOUT_ENGINE_ID, "top-to-bottom"],
      [FISHBONE_LAYOUT_ENGINE_ID, "left-to-right"],
      [TIMELINE_LAYOUT_ENGINE_ID, "left-to-right"],
      [BRACE_TREE_LAYOUT_ENGINE_ID, "left-to-right"],
    ] as const) {
      const { engine, result } = runLayout(engineId, orientation);
      const target = byText(result.nodes, "Alpha Branch");

      expect(
        engine.resolveNodeDropPlacement?.({
          target,
          orientation,
          point: { x: target.x + 6, y: target.y + 4 },
        }),
      ).toBe("before");

      expect(
        engine.resolveNodeDropPlacement?.({
          target,
          orientation,
          point: {
            x: target.x + target.width / 2,
            y: target.y + target.height / 2,
          },
        }),
      ).toBe("child");

      expect(
        engine.resolveNodeDropPlacement?.({
          target,
          orientation,
          point: {
            x: target.x + target.width - 4,
            y: target.y + target.height - 4,
          },
        }),
      ).toBe("after");
    }
  });

  it("mounts, renders, exports SVG, and switches layouts via presentation patches", async () => {
    const documentModel = parseMarkdown(
      SAMPLE_MARKDOWN,
      "Root Focus.md",
      "Root Focus",
    );
    let presentation = createDefaultMindMapPresentation("left-to-right");

    for (const [engineId, orientation] of [
      [ORG_CHART_LAYOUT_ENGINE_ID, "top-to-bottom"],
      [FISHBONE_LAYOUT_ENGINE_ID, "left-to-right"],
      [TIMELINE_LAYOUT_ENGINE_ID, "top-to-bottom"],
      [BRACE_TREE_LAYOUT_ENGINE_ID, "left-to-right"],
    ] as const) {
      presentation = applyMindMapPresentationPatch(
        presentation,
        {
          layout: {
            ...presentation.layout,
            engineId,
            orientation,
            options: {},
          },
        },
        { capabilities: BUILT_IN_MIND_MAP_FRONTEND_COMPOSITION.capabilities },
      );

      const container = document.createElementNS(
        "http://www.w3.org/1999/xhtml",
        "div",
      ) as HTMLDivElement;
      document.body.append(container);
      const renderer = new DomSvgMindMapRenderer({
        interaction: () => undefined,
      });
      renderer.mount(container);
      const renderInput = {
        root: documentModel.root,
        sourceRevision: documentModel.sourceRevision,
        language: "en" as const,
        colorScheme: "light" as const,
        presentation,
        interaction: createDefaultMindMapInteractionState(),
        topicCommandAvailability: {
          hasInternalClipboard: false,
          hasUndoEntry: false,
          hasRedoEntry: false,
        },
      };
      renderer.render(renderInput);
      const scene = await renderer.captureExportScene({ scope: "full-map" });
      const serialized = serializeMindMapExportSceneToSvg(scene, {
        background: "transparent",
        padding: 24,
      });
      expect(serialized.svg).toContain("<svg");
      expect(serialized.svg).toContain("Root Focus");
      expect(serialized.svg).toContain("Alpha Branch");
      expect(serialized.svg).toContain("<path");
      renderer.destroy();
      container.remove();
    }
  });
});
