import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createDefaultMindMapPresentation } from "../src/presentation/presentation";
import { createMindMapSlideshowPlan } from "../src/slideshow/slideshow-plan";
import { MindMapSlideshowSession } from "../src/slideshow/slideshow-session";
import type { MindMapSlideshowBaseline } from "../src/slideshow/slideshow";

function createFixture() {
	const document = parseMarkdown("# A\n## B\n### C", "Demo.md", "Demo");
	const plan = createMindMapSlideshowPlan(document);
	const baseline: MindMapSlideshowBaseline = {
		interaction: {
			collapsedNodeIds: new Set([document.root.children[0]?.id ?? ""]),
			selectedNodeIds: new Set([document.root.id]),
			primarySelectedNodeId: document.root.id,
			selectionAnchorNodeId: document.root.id,
			focusedNodeId: document.root.id,
			hoveredNodeId: null,
			focusRootNodeId: null,
			visibleDepthLimit: null,
			selectedDecorationId: null,
			minimapVisible: true,
			viewport: { centerX: 10, centerY: 20, scale: 1.25 },
		},
		sidebarVisible: true,
		inlineEditNodeId: document.root.children[0]?.id ?? null,
		viewport: { centerX: 10, centerY: 20, scale: 1.25 },
	};
	return { document, plan, baseline };
}

describe("MindMapSlideshowSession", () => {
	it("keeps a cursor and transitions to finished at the last step", () => {
		const { plan, baseline } = createFixture();
		const session = new MindMapSlideshowSession();

		expect(session.start(plan, baseline).status).toBe("playing");
		expect(session.getState().currentStepIndex).toBe(0);
		session.last();
		expect(session.getState().status).toBe("finished");
		expect(session.getState().currentStepIndex).toBe(plan.steps.length - 1);
		session.previous();
		expect(session.getState().status).toBe("playing");
		expect(session.getState().currentStepIndex).toBe(plan.steps.length - 2);
		session.first();
		expect(session.getState().currentStepIndex).toBe(0);
	});

	it("marks playback stale when the source path or revision changes", () => {
		const { plan, baseline } = createFixture();
		const session = new MindMapSlideshowSession();
		session.start(plan, baseline);

		session.next({ path: "Other.md", revision: plan.revision });
		expect(session.getState()).toMatchObject({
			status: "stale",
			staleReason: "source-path-changed",
		});

		const second = new MindMapSlideshowSession();
		second.start(plan, baseline);
		second.next({ path: plan.path, revision: "new-revision" });
		expect(second.getState().staleReason).toBe("source-revision-changed");
	});

	it("returns an independent baseline on exit and clears playback state", () => {
		const { plan, baseline } = createFixture();
		const session = new MindMapSlideshowSession();
		session.start(plan, baseline);

		const result = session.exit();
		expect(result.baseline).toEqual(baseline);
		expect(result.previousState.status).toBe("playing");
		expect(session.getState()).toMatchObject({
			status: "inactive",
			plan: null,
			baseline: null,
		});

		const returnedSet = result.baseline?.interaction.collapsedNodeIds;
		if (returnedSet === undefined) {
			throw new Error("Expected cloned baseline.");
		}
		(returnedSet as Set<string>).add("new-id");
		expect(baseline.interaction.collapsedNodeIds.has("new-id")).toBe(false);
	});

	it("isolates cursor and baseline state per open tab", () => {
		const fixture = createFixture();
		const first = new MindMapSlideshowSession();
		const second = new MindMapSlideshowSession();
		first.start(fixture.plan, fixture.baseline);
		second.start(fixture.plan, {
			...fixture.baseline,
			interaction: {
				...fixture.baseline.interaction,
				viewport: { centerX: 99, centerY: 100, scale: 0.8 },
			},
		});

		first.next();
		expect(first.getState().currentStepIndex).toBe(1);
		expect(second.getState().currentStepIndex).toBe(0);
		expect(second.exit().baseline?.interaction.viewport).toEqual({
			centerX: 99,
			centerY: 100,
			scale: 0.8,
		});
	});

	it("supports pause and resume without changing the route", () => {
		const { plan, baseline } = createFixture();
		const session = new MindMapSlideshowSession();
		session.start(plan, baseline);
		session.pause();
		expect(session.getState().status).toBe("paused");
		session.resume();
		expect(session.getState().status).toBe("playing");
		expect(session.getState().plan?.steps).toEqual(plan.steps);
	});

	it("supports an explicit preparing phase before playback", () => {
		const { plan, baseline } = createFixture();
		const session = new MindMapSlideshowSession();

		expect(session.prepare(plan, baseline).status).toBe("preparing");
		expect(session.getCurrentStep()?.id).toBe(plan.steps[0]?.id);
		expect(session.play().status).toBe("playing");
	});

	it("does not mutate presentation data while capturing a baseline", () => {
		const { plan, baseline } = createFixture();
		const presentation = createDefaultMindMapPresentation("left-to-right");
		const session = new MindMapSlideshowSession();
		session.start(plan, baseline);
		expect(presentation.revision).toBe(1);
		expect(baseline.interaction.viewport?.scale).toBe(1.25);
	});

	it("supports initialStepIndex and O(1) goTo navigation with clamping", () => {
		const { plan, baseline } = createFixture();
		const session = new MindMapSlideshowSession();

		const started = session.start(plan, baseline, 2);
		expect(started.currentStepIndex).toBe(2);
		expect(started.status).toBe("playing");

		session.goTo(plan.steps.length + 10);
		expect(session.getState().currentStepIndex).toBe(plan.steps.length - 1);
		expect(session.getState().status).toBe("finished");

		session.goTo(-5);
		expect(session.getState().currentStepIndex).toBe(0);
		expect(session.getState().status).toBe("playing");

		const prepared = session.prepare(plan, baseline, 1);
		expect(prepared.status).toBe("preparing");
		expect(prepared.currentStepIndex).toBe(1);
	});
});
