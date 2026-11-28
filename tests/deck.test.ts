import { describe, expect, it } from "vitest";

import { parseMarkdown } from "../src/core/parser";
import { createMindMapNodeLocator } from "../src/topic/node-identity";
import {
	cloneMindMapDeckStore,
	createMindMapDeck,
	createMindMapDeckNodeTarget,
	createMindMapDeckSlide,
	createMindMapDeckStore,
	isMindMapDeckStore,
	normalizeMindMapDeckStore,
} from "../src/slideshow/deck";

function fixture() {
	return parseMarkdown("# Alpha\n## Beta\n# Gamma", "Deck.md", "Deck");
}

function target(document = fixture(), nodeId?: string) {
	const id = nodeId ?? document.root.children[0]?.id;
	if (id === undefined) {
		throw new Error("Expected fixture target.");
	}
	const locator = createMindMapNodeLocator(document, id);
	if (locator === null) {
		throw new Error("Expected a valid locator.");
	}
	return createMindMapDeckNodeTarget(locator);
}

describe("saved mind-map deck model", () => {
	it("creates an ownership-safe, JSON-safe deck with authored playback fields", () => {
		const document = fixture();
		const slide = createMindMapDeckSlide("slide-1", {
			kind: "branch",
			target: target(document),
			title: "Branch framing",
			notes: "Talk through the first branch.",
			visibleDepth: 3,
			ancestorContextDepth: 2,
			durationMs: 15_000,
			progressiveReveal: {
				mode: "by-layer",
				initialVisibleDepth: 0,
				depthIncrement: 1,
			},
			camera: { padding: 72, alignment: "top-right" },
		});
		const deck = createMindMapDeck({
			id: "deck-1",
			documentPath: document.root.source.path,
			title: "Roadmap",
			aspectRatio: "16:9",
			chromeTheme: "dark",
			transition: "slide",
			nextSlideOrdinal: 2,
			slides: [slide],
		});
		const store = createMindMapDeckStore({
			defaultDeckId: deck.id,
			nextDeckOrdinal: 2,
			decks: [deck],
		});

		expect(isMindMapDeckStore(store)).toBe(true);
		expect(JSON.parse(JSON.stringify(store))).toEqual(store);
		const cloned = cloneMindMapDeckStore(store);
		const clonedTarget = cloned.decks[0]?.slides[0];
		if (clonedTarget === undefined || clonedTarget.kind !== "branch") {
			throw new Error("Expected cloned branch slide.");
		}
		const mutableCloneLocator = clonedTarget.target.locator as {
			sourceAnchor: { line: number };
		};
		mutableCloneLocator.sourceAnchor.line = 99;
		expect(
			(deck.slides[0] as Extract<typeof slide, { kind: "branch" }>).target
				.locator.sourceAnchor.line,
		).not.toBe(99);
	});

	it("normalizes unknown JSON per slide while retaining valid sibling decks", () => {
		const document = fixture();
		const validSlide = createMindMapDeckSlide("slide-1", {
			kind: "topic",
			target: target(document),
		});
		const first = createMindMapDeck({
			id: "deck-1",
			documentPath: document.root.source.path,
			title: "First",
			nextSlideOrdinal: 2,
			slides: [validSlide],
		});
		const second = createMindMapDeck({
			id: "deck-2",
			documentPath: document.root.source.path,
			title: "Second",
		});
		const raw = JSON.parse(
			JSON.stringify(
				createMindMapDeckStore({
					defaultDeckId: first.id,
					nextDeckOrdinal: 3,
					decks: [first, second],
				}),
			),
		) as {
			decks: Array<{ slides: unknown[] }>;
			defaultDeckId: string;
		};
		raw.decks[0]?.slides.push({ id: "slide-bad", kind: "topic", target: {} });
		raw.defaultDeckId = "missing";

		const normalized = normalizeMindMapDeckStore(raw);
		expect(normalized.migrated).toBe(true);
		expect(normalized.store.decks.map((deck) => deck.id)).toEqual([
			"deck-1",
			"deck-2",
		]);
		expect(normalized.store.decks[0]?.slides).toHaveLength(1);
		expect(normalized.store.defaultDeckId).toBeNull();
		expect(normalized.issues).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ collection: "slides", reason: "invalid-entry" }),
				expect.objectContaining({ collection: "store", reason: "invalid-default" }),
			]),
		);
	});

	it("accepts child-by-child reveal configuration as persisted authored data", () => {
		const document = fixture();
		const slide = createMindMapDeckSlide("slide-1", {
			kind: "branch",
			target: target(document),
			progressiveReveal: {
				mode: "by-child",
				initialVisibleDepth: 0,
				depthIncrement: 1,
			},
		});
		const raw = JSON.parse(JSON.stringify(slide)) as unknown;
		const store = normalizeMindMapDeckStore({
			version: 1,
			revision: 1,
			nextDeckOrdinal: 2,
			defaultDeckId: "deck-1",
			decks: [
				{
					version: 1,
					id: "deck-1",
					revision: 1,
					documentPath: document.root.source.path,
					title: "Child reveal",
					aspectRatio: "auto",
					chromeTheme: "auto",
					transition: "fade",
					nextSlideOrdinal: 2,
					slides: [raw],
				},
			],
		});
		expect(store.migrated).toBe(false);
		expect(store.store.decks[0]?.slides[0]?.progressiveReveal.mode).toBe(
			"by-child",
		);
	});

	it("rejects invalid persistent values rather than accepting unsafe timing or target data", () => {
		const document = fixture();
		expect(() =>
			createMindMapDeckSlide("slide-1", {
				kind: "topic",
				target: target(document),
				durationMs: 0,
			}),
		).toThrow(RangeError);
		expect(() =>
			createMindMapDeck({
				id: "deck-1",
				documentPath: document.root.source.path,
				title: "Unsafe",
				aspectRatio: "url(javascript:bad)" as "16:9",
			}),
		).toThrow(TypeError);
		expect(isMindMapDeckStore({ version: 1, revision: Number.NaN })).toBe(false);
	});
});
