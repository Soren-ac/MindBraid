import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createMindMapNodeLocator } from "../src/topic/node-identity";
import {
	createMindMapDeck,
	createMindMapDeckNodeTarget,
	createMindMapDeckSlide,
	createMindMapDeckStore,
} from "../src/slideshow/deck";
import {
	reconcileMindMapDeck,
	reconcileMindMapDeckStore,
} from "../src/slideshow/deck-reconcile";

function locate(document: ReturnType<typeof parseMarkdown>, id: string) {
	const locator = createMindMapNodeLocator(document, id);
	if (locator === null) {
		throw new Error("Expected locator.");
	}
	return createMindMapDeckNodeTarget(locator);
}

function initialDocument() {
	return parseMarkdown("# Alpha\n## Beta\n# Gamma", "Deck.md", "Deck");
}

describe("saved deck structural reconciliation", () => {
	it("refreshes structural locators after source line shifts without using text IDs", () => {
		const first = initialDocument();
		const beta = first.root.children[0]?.children[0];
		if (beta === undefined) {
			throw new Error("Expected Beta.");
		}
		const deck = createMindMapDeck({
			id: "deck-1",
			documentPath: first.root.source.path,
			title: "Walkthrough",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "branch",
					target: locate(first, beta.id),
					visibleDepth: 2,
					ancestorContextDepth: 1,
				}),
			],
		});
		const shifted = parseMarkdown(
			"# Intro\n# Alpha\n## Beta\n# Gamma",
			"Deck.md",
			"Deck",
		);
		const reconciled = reconcileMindMapDeck(deck, shifted);
		const slide = reconciled.deck.slides[0];
		if (slide === undefined || slide.kind !== "branch") {
			throw new Error("Expected branch slide.");
		}
		expect(reconciled.sourceMatches).toBe(true);
		expect(reconciled.changed).toBe(true);
		expect(reconciled.deck.revision).toBe(2);
		expect(slide.revision).toBe(2);
		expect(slide.status).toBe("attached");
		expect(slide.target.locator.sourceAnchor.line).toBe(2);
		expect(reconciled.slides[0]?.targetNodeIds).toHaveLength(1);
		expect(reconciled.slides[0]?.targets[0]?.strategy).not.toBeNull();
	});

	it("marks only unresolved targets orphaned and keeps a partially resolved selection usable", () => {
		const first = initialDocument();
		const alpha = first.root.children[0];
		const beta = alpha?.children[0];
		if (alpha === undefined || beta === undefined) {
			throw new Error("Expected fixture topics.");
		}
		const deck = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deck.md",
			title: "Selection",
			nextSlideOrdinal: 3,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "topic",
					target: locate(first, beta.id),
				}),
				createMindMapDeckSlide("slide-2", {
					kind: "selection",
					targets: [locate(first, alpha.id), locate(first, beta.id)],
				}),
			],
		});
		const deleted = parseMarkdown("# Alpha", "Deck.md", "Deck");
		const reconciled = reconcileMindMapDeck(deck, deleted);
		const topic = reconciled.deck.slides[0];
		const selection = reconciled.deck.slides[1];
		if (
			topic === undefined ||
			topic.kind !== "topic" ||
			selection === undefined ||
			selection.kind !== "selection"
		) {
			throw new Error("Expected reconciled slide types.");
		}
		expect(topic.status).toBe("orphaned");
		expect(topic.target.status).toBe("orphaned");
		expect(selection.status).toBe("attached");
		expect(selection.targets.map((target) => target.status)).toEqual([
			"attached",
			"orphaned",
		]);
		expect(reconciled.orphanedTargetCount).toBe(2);
		expect(reconciled.orphanedSlideCount).toBe(1);
		expect(reconciled.slides[1]?.targetNodeIds).toHaveLength(1);
	});

	it("does not orphan a deck when another document is active and only updates matching store decks", () => {
		const first = initialDocument();
		const alpha = first.root.children[0];
		if (alpha === undefined) {
			throw new Error("Expected Alpha.");
		}
		const matching = createMindMapDeck({
			id: "deck-1",
			documentPath: "Deck.md",
			title: "Matching",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "topic",
					target: locate(first, alpha.id),
				}),
			],
		});
		const other = createMindMapDeck({
			id: "deck-2",
			documentPath: "Other.md",
			title: "Other",
		});
		const wrongDocument = parseMarkdown("# Other", "Other.md", "Other");
		const direct = reconcileMindMapDeck(matching, wrongDocument);
		expect(direct).toMatchObject({ sourceMatches: false, changed: false });
		expect(direct.deck.slides[0]?.status).toBe("attached");

		const store = createMindMapDeckStore({
			defaultDeckId: matching.id,
			nextDeckOrdinal: 3,
			decks: [matching, other],
		});
		const current = parseMarkdown("# Intro\n# Alpha", "Deck.md", "Deck");
		const reconciled = reconcileMindMapDeckStore(store, current);
		expect(reconciled.changed).toBe(true);
		expect(reconciled.changedDeckIds).toEqual(["deck-1"]);
		expect(reconciled.store.revision).toBe(2);
		expect(reconciled.store.decks[1]?.revision).toBe(1);
	});

	it("projects child-by-child reveals in source child order with contextual framing", () => {
		const document = parseMarkdown(
			[
				"# Alpha",
				"## First",
				"### First detail",
				"#### Hidden at cap",
				"## Second",
				"### Second detail",
				"# Omega",
			].join("\n"),
			"Deck.md",
			"Deck",
		);
		const alpha = document.root.children[0];
		const first = alpha?.children[0];
		const firstDetail = first?.children[0];
		const hiddenAtCap = firstDetail?.children[0];
		const second = alpha?.children[1];
		const secondDetail = second?.children[0];
		if (
			alpha === undefined ||
			first === undefined ||
			firstDetail === undefined ||
			hiddenAtCap === undefined ||
			second === undefined ||
			secondDetail === undefined
		) {
			throw new Error("Expected nested child fixture topics.");
		}
		const deck = createMindMapDeck({
			id: "deck-1",
			documentPath: document.root.source.path,
			title: "Walkthrough",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-1", {
					kind: "branch",
					target: locate(document, alpha.id),
					visibleDepth: 2,
					ancestorContextDepth: 1,
					progressiveReveal: {
						mode: "by-child",
						initialVisibleDepth: 0,
						depthIncrement: 1,
					},
				}),
			],
		});

		const reconciled = reconcileMindMapDeck(deck, document);
		const projection = reconciled.slides[0];
		if (projection === undefined) {
			throw new Error("Expected reconciled slide projection.");
		}
		expect(projection.ancestorContextNodeIds).toEqual([document.root.id]);
		expect(projection.directChildNodeIds).toEqual([first.id, second.id]);
		expect(projection.revealStages).toEqual([
			{
				index: 0,
				kind: "initial",
				visibleDepth: 0,
				triggerNodeId: null,
				revealedNodeIds: [alpha.id],
				visibleNodeIds: [alpha.id],
			},
			{
				index: 1,
				kind: "child",
				visibleDepth: 2,
				triggerNodeId: first.id,
				revealedNodeIds: [first.id, firstDetail.id],
				visibleNodeIds: [alpha.id, first.id, firstDetail.id],
			},
			{
				index: 2,
				kind: "child",
				visibleDepth: 2,
				triggerNodeId: second.id,
				revealedNodeIds: [second.id, secondDetail.id],
				visibleNodeIds: [
					alpha.id,
					first.id,
					firstDetail.id,
					second.id,
					secondDetail.id,
				],
			},
		]);
		expect(
			projection.revealStages.at(-1)?.visibleNodeIds,
		).not.toContain(hiddenAtCap.id);
	});

	it("batches very broad child reveals within an explicit stage budget", () => {
		const document = parseMarkdown(
			["# Root", ...Array.from({ length: 1_000 }, (_, index) => `## Child ${String(index)}`)].join("\n"),
			"Deck.md",
			"Deck",
		);
		const root = document.root.children[0];
		if (root === undefined) {
			throw new Error("Expected broad root topic.");
		}
		const deck = createMindMapDeck({
			id: "deck-wide",
			documentPath: document.root.source.path,
			title: "Wide",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-wide", {
					kind: "branch",
					target: locate(document, root.id),
					visibleDepth: 1,
					progressiveReveal: {
						mode: "by-child",
						initialVisibleDepth: 0,
						depthIncrement: 1,
					},
				}),
			],
		});

		const projection = reconcileMindMapDeck(deck, document, {
			maximumRevealStages: 5,
			maximumVisibleNodeIds: 2_000,
		}).slides[0];
		expect(projection?.revealStages).toHaveLength(5);
		expect(projection?.revealStages.at(-1)?.visibleNodeIds).toHaveLength(1_001);
		expect(
			projection?.revealStages.slice(1).every(
				(stage) => stage.revealedNodeIds.length === 250,
			),
		).toBe(true);
	});

	it("caps cumulative reveal projections before materializing a huge route", () => {
		const document = parseMarkdown(
			["# Root", ...Array.from({ length: 200 }, (_, index) => `## Child ${String(index)}`)].join("\n"),
			"Deck.md",
			"Deck",
		);
		const root = document.root.children[0];
		if (root === undefined) {
			throw new Error("Expected broad root topic.");
		}
		const deck = createMindMapDeck({
			id: "deck-capped",
			documentPath: document.root.source.path,
			title: "Capped",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-capped", {
					kind: "branch",
					target: locate(document, root.id),
					visibleDepth: 1,
					progressiveReveal: {
						mode: "by-child",
						initialVisibleDepth: 0,
						depthIncrement: 1,
					},
				}),
			],
		});

		const projection = reconcileMindMapDeck(deck, document, {
			maximumRevealStages: 256,
			maximumVisibleNodeIds: 20,
		}).slides[0];
		expect(projection?.revealStages.at(-1)?.visibleNodeIds).toHaveLength(20);
		expect(
			projection?.revealStages.every(
				(stage) => stage.visibleNodeIds.length <= 20,
			),
		).toBe(true);
	});

	it("coalesces very deep layer reveals into the configured stage budget", () => {
		const document = parseMarkdown(
			Array.from(
				{ length: 24 },
				(_, index) => `${"  ".repeat(index)}- Level ${String(index)}`,
			).join("\n"),
			"Deck.md",
			"Deck",
		);
		const root = document.root.children[0];
		if (root === undefined) {
			throw new Error("Expected deep list fixture.");
		}
		const deck = createMindMapDeck({
			id: "deck-deep",
			documentPath: document.root.source.path,
			title: "Deep",
			nextSlideOrdinal: 2,
			slides: [
				createMindMapDeckSlide("slide-deep", {
					kind: "branch",
					target: locate(document, root.id),
					visibleDepth: null,
					progressiveReveal: {
						mode: "by-layer",
						initialVisibleDepth: 0,
						depthIncrement: 1,
					},
				}),
			],
		});

		const stages = reconcileMindMapDeck(deck, document, {
			maximumRevealStages: 4,
			maximumVisibleNodeIds: 100,
		}).slides[0]?.revealStages;
		expect(stages).toHaveLength(4);
		expect(stages?.at(-1)?.visibleDepth).toBe(23);
		expect(stages?.at(-1)?.visibleNodeIds).toHaveLength(24);
	});
});
