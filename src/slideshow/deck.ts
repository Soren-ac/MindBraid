import {
	isMindMapNodeLocator,
	type MindMapNodeLocator,
} from "../topic/node-identity";

/** Versioned, JSON-safe storage for authored (rather than Quick) presentations. */
export const MIND_MAP_DECK_STORE_VERSION = 1;
export const MIND_MAP_DECK_VERSION = 1;
export const MIND_MAP_DECK_SLIDE_VERSION = 1;

export const DEFAULT_MIND_MAP_DECK_CAMERA_PADDING = 48;
export const DEFAULT_MIND_MAP_DECK_REVEAL: MindMapDeckProgressiveReveal =
	Object.freeze({
		mode: "all",
		initialVisibleDepth: 0,
		depthIncrement: 1,
	});

export const DEFAULT_MIND_MAP_DECK_ASPECT_RATIO: MindMapDeckAspectRatio =
	"auto";
export const DEFAULT_MIND_MAP_DECK_CHROME_THEME: MindMapDeckChromeTheme =
	"auto";
export const DEFAULT_MIND_MAP_DECK_TRANSITION: MindMapDeckTransition = "fade";
/** Maximum JSON-safe authored title length shared by decks and slides. */
export const MAX_MIND_MAP_DECK_TITLE_LENGTH = 512;

const SAFE_DECK_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const DECK_ID_PREFIX = "deck-";
const SLIDE_ID_PREFIX = "slide-";
const MAX_DECK_COUNT = 256;
const MAX_SLIDES_PER_DECK = 2_048;
const MAX_SELECTION_TARGETS = 512;
const MAX_NOTES_LENGTH = 65_536;
const MAX_VISIBLE_DEPTH = 4_096;
const MAX_CAMERA_PADDING = 10_000;
const MAX_DURATION_MS = 86_400_000;

/** An opaque monotonic revision owned by the deck store or one deck entry. */
export type MindMapDeckRevision = number;

export type MindMapDeckSlideKind =
	| "overview"
	| "topic"
	| "branch"
	| "selection";

/** Output shape selected by one saved deck; a renderer decides physical size. */
export type MindMapDeckAspectRatio = "auto" | "16:9" | "16:10" | "4:3" | "1:1";

/** Presenter chrome is a deck preference, not a global Obsidian appearance setting. */
export type MindMapDeckChromeTheme = "auto" | "light" | "dark" | "minimal";

/** A future playback adapter may map these to actual camera/chrome animation. */
export type MindMapDeckTransition = "none" | "fade" | "slide";

export type MindMapDeckEntryStatus = "attached" | "orphaned";

/**
 * A persistent topic target. It carries a structural locator rather than a
 * source-derived node ID, so source edits can be reconciled conservatively.
 */
export interface MindMapDeckNodeTarget {
	readonly locator: MindMapNodeLocator;
	readonly status: MindMapDeckEntryStatus;
}

/** How a slide reveals descendants after it first appears. */
export interface MindMapDeckProgressiveReveal {
	readonly mode: "all" | "by-layer" | "by-child";
	/** The descendant depth visible when a by-layer slide first appears. */
	readonly initialVisibleDepth: number;
	/** Number of descendant layers added by each subsequent reveal action. */
	readonly depthIncrement: number;
}

/** A renderer-neutral camera request. The renderer owns actual animation. */
export interface MindMapDeckCamera {
	readonly padding: number;
	readonly alignment: MindMapDeckCameraAlignment;
}

export type MindMapDeckCameraAlignment =
	| "center"
	| "top"
	| "top-right"
	| "right"
	| "bottom-right"
	| "bottom"
	| "bottom-left"
	| "left"
	| "top-left";

interface MindMapDeckSlideBase {
	readonly version: typeof MIND_MAP_DECK_SLIDE_VERSION;
	readonly id: string;
	readonly revision: MindMapDeckRevision;
	/** Empty means the renderer may use an automatic node-derived title. */
	readonly title: string;
	readonly notes: string;
	/** `null` permits the whole selected branch; numbers are descendant depths. */
	readonly visibleDepth: number | null;
	/** Number of ancestors retained as contextual framing around the target. */
	readonly ancestorContextDepth: number;
	/** Optional presenter timer duration. `null` leaves timing entirely manual. */
	readonly durationMs: number | null;
	readonly progressiveReveal: MindMapDeckProgressiveReveal;
	readonly camera: MindMapDeckCamera;
	/** Recomputed by reconciliation; orphaned slides remain persisted for recovery. */
	readonly status: MindMapDeckEntryStatus;
}

export interface MindMapDeckOverviewSlide extends MindMapDeckSlideBase {
	readonly kind: "overview";
}

export interface MindMapDeckTopicSlide extends MindMapDeckSlideBase {
	readonly kind: "topic";
	readonly target: MindMapDeckNodeTarget;
}

export interface MindMapDeckBranchSlide extends MindMapDeckSlideBase {
	readonly kind: "branch";
	readonly target: MindMapDeckNodeTarget;
}

export interface MindMapDeckSelectionSlide extends MindMapDeckSlideBase {
	readonly kind: "selection";
	readonly targets: readonly MindMapDeckNodeTarget[];
}

export type MindMapDeckSlide =
	| MindMapDeckOverviewSlide
	| MindMapDeckTopicSlide
	| MindMapDeckBranchSlide
	| MindMapDeckSelectionSlide;

interface MindMapDeckSlideDefinitionBase {
	readonly title?: string;
	readonly notes?: string;
	readonly visibleDepth?: number | null;
	readonly ancestorContextDepth?: number;
	readonly durationMs?: number | null;
	readonly progressiveReveal?: MindMapDeckProgressiveReveal;
	readonly camera?: MindMapDeckCamera;
}

export interface MindMapDeckOverviewSlideDefinition
	extends MindMapDeckSlideDefinitionBase {
	readonly kind: "overview";
}

export interface MindMapDeckTopicSlideDefinition
	extends MindMapDeckSlideDefinitionBase {
	readonly kind: "topic";
	readonly target: MindMapDeckNodeTarget;
}

export interface MindMapDeckBranchSlideDefinition
	extends MindMapDeckSlideDefinitionBase {
	readonly kind: "branch";
	readonly target: MindMapDeckNodeTarget;
}

export interface MindMapDeckSelectionSlideDefinition
	extends MindMapDeckSlideDefinitionBase {
	readonly kind: "selection";
	readonly targets: readonly MindMapDeckNodeTarget[];
}

/** Editable slide data. IDs, revisions, and orphan status remain core-owned. */
export type MindMapDeckSlideDefinition =
	| MindMapDeckOverviewSlideDefinition
	| MindMapDeckTopicSlideDefinition
	| MindMapDeckBranchSlideDefinition
	| MindMapDeckSelectionSlideDefinition;

/** One document-bound, user-authored saved presentation. */
export interface MindMapDeck {
	readonly version: typeof MIND_MAP_DECK_VERSION;
	readonly id: string;
	readonly revision: MindMapDeckRevision;
	readonly documentPath: string;
	readonly title: string;
	readonly aspectRatio: MindMapDeckAspectRatio;
	readonly chromeTheme: MindMapDeckChromeTheme;
	readonly transition: MindMapDeckTransition;
	/** Retained after deletion so a later slide cannot reuse an old ID. */
	readonly nextSlideOrdinal: number;
	readonly slides: readonly MindMapDeckSlide[];
}

/**
 * The plugin-data payload for all saved decks. `defaultDeckId` is deliberately
 * separate from document defaults: it is only an authored-presentation choice.
 */
export interface MindMapDeckStore {
	readonly version: typeof MIND_MAP_DECK_STORE_VERSION;
	readonly revision: MindMapDeckRevision;
	readonly nextDeckOrdinal: number;
	readonly defaultDeckId: string | null;
	readonly decks: readonly MindMapDeck[];
}

/** Backward-friendly synonym for callers that describe the payload as a library. */
export type MindMapDeckLibrary = MindMapDeckStore;

export interface CreateMindMapDeckOptions {
	readonly id: string;
	readonly documentPath: string;
	readonly title?: string;
	readonly aspectRatio?: MindMapDeckAspectRatio;
	readonly chromeTheme?: MindMapDeckChromeTheme;
	readonly transition?: MindMapDeckTransition;
	readonly revision?: MindMapDeckRevision;
	readonly nextSlideOrdinal?: number;
	readonly slides?: readonly MindMapDeckSlide[];
}

export interface CreateMindMapDeckStoreOptions {
	readonly revision?: MindMapDeckRevision;
	readonly nextDeckOrdinal?: number;
	readonly defaultDeckId?: string | null;
	readonly decks?: readonly MindMapDeck[];
}

export interface MindMapDeckStoreIssue {
	readonly collection: "store" | "decks" | "slides" | "targets";
	readonly reason:
		| "unsupported-version"
		| "invalid-shape"
		| "invalid-entry"
		| "duplicate-id"
		| "invalid-default";
	readonly deckId?: string;
	readonly slideId?: string;
	readonly index?: number;
}

export interface MindMapDeckStoreLoadResult {
	readonly store: MindMapDeckStore;
	readonly migrated: boolean;
	readonly issues: readonly MindMapDeckStoreIssue[];
}

export function createMindMapDeckStore(
	options: CreateMindMapDeckStoreOptions = {},
): MindMapDeckStore {
	const decks = (options.decks ?? []).map(cloneMindMapDeck);
	if (decks.length > MAX_DECK_COUNT) {
		throw new RangeError("A deck store contains too many decks.");
	}
	const deckIds = new Set<string>();
	for (const deck of decks) {
		if (deckIds.has(deck.id)) {
			throw new TypeError(`Duplicate deck ID "${deck.id}".`);
		}
		deckIds.add(deck.id);
	}
	const defaultDeckId = options.defaultDeckId ?? null;
	if (defaultDeckId !== null && !deckIds.has(defaultDeckId)) {
		throw new TypeError("The default deck must exist in the deck store.");
	}
	const minimumOrdinal = nextOrdinalAfterExisting(decks, DECK_ID_PREFIX);
	const nextDeckOrdinal = assertOrdinal(
		options.nextDeckOrdinal ?? minimumOrdinal,
		"Next deck ordinal",
		minimumOrdinal,
	);
	return {
		version: MIND_MAP_DECK_STORE_VERSION,
		revision: assertRevision(options.revision ?? 1, "Deck store revision"),
		nextDeckOrdinal,
		defaultDeckId,
		decks,
	};
}

export function createMindMapDeck(
	options: CreateMindMapDeckOptions,
): MindMapDeck {
	assertIdentifier(options.id, "Deck ID");
	assertDocumentPath(options.documentPath);
	assertText(
		options.title ?? "",
		"Deck title",
		MAX_MIND_MAP_DECK_TITLE_LENGTH,
	);
	const aspectRatio = options.aspectRatio ?? DEFAULT_MIND_MAP_DECK_ASPECT_RATIO;
	const chromeTheme = options.chromeTheme ?? DEFAULT_MIND_MAP_DECK_CHROME_THEME;
	const transition = options.transition ?? DEFAULT_MIND_MAP_DECK_TRANSITION;
	assertAspectRatio(aspectRatio);
	assertChromeTheme(chromeTheme);
	assertTransition(transition);
	const slides = (options.slides ?? []).map(cloneMindMapDeckSlide);
	if (slides.length > MAX_SLIDES_PER_DECK) {
		throw new RangeError("A deck contains too many slides.");
	}
	const slideIds = new Set<string>();
	for (const slide of slides) {
		if (slideIds.has(slide.id)) {
			throw new TypeError(`Duplicate slide ID "${slide.id}".`);
		}
		slideIds.add(slide.id);
		for (const target of getMindMapDeckSlideTargets(slide)) {
			if (target.locator.documentPath !== options.documentPath) {
				throw new TypeError(
					"A deck slide target must belong to the deck document path.",
				);
			}
		}
	}
	const minimumOrdinal = nextOrdinalAfterExisting(slides, SLIDE_ID_PREFIX);
	return {
		version: MIND_MAP_DECK_VERSION,
		id: options.id,
		revision: assertRevision(options.revision ?? 1, "Deck revision"),
		documentPath: options.documentPath,
		title: options.title ?? "",
		aspectRatio,
		chromeTheme,
		transition,
		nextSlideOrdinal: assertOrdinal(
			options.nextSlideOrdinal ?? minimumOrdinal,
			"Next slide ordinal",
			minimumOrdinal,
		),
		slides,
	};
}

/** Builds one target from a validated metadata-free node locator. */
export function createMindMapDeckNodeTarget(
	locator: MindMapNodeLocator,
	status: MindMapDeckEntryStatus = "attached",
): MindMapDeckNodeTarget {
	if (!isMindMapNodeLocator(locator)) {
		throw new TypeError("Deck targets require a valid node locator.");
	}
	assertEntryStatus(status);
	return { locator: cloneLocator(locator), status };
}

/** Builds a slide with a core-owned ID and revision. */
export function createMindMapDeckSlide(
	id: string,
	definition: MindMapDeckSlideDefinition,
	revision: MindMapDeckRevision = 1,
): MindMapDeckSlide {
	assertIdentifier(id, "Slide ID");
	assertRevision(revision, "Slide revision");
	const common = createSlideCommon(definition);
	switch (definition.kind) {
		case "overview":
			return {
				version: MIND_MAP_DECK_SLIDE_VERSION,
				id,
				revision,
				...common,
				kind: "overview",
				status: "attached",
			};
		case "topic": {
			const target = cloneMindMapDeckNodeTarget(definition.target);
			return {
				version: MIND_MAP_DECK_SLIDE_VERSION,
				id,
				revision,
				...common,
				kind: "topic",
				target,
				status: target.status,
			};
		}
		case "branch": {
			const target = cloneMindMapDeckNodeTarget(definition.target);
			return {
				version: MIND_MAP_DECK_SLIDE_VERSION,
				id,
				revision,
				...common,
				kind: "branch",
				target,
				status: target.status,
			};
		}
		case "selection": {
			const targets = cloneAndValidateSelectionTargets(definition.targets);
			return {
				version: MIND_MAP_DECK_SLIDE_VERSION,
				id,
				revision,
				...common,
				kind: "selection",
				targets,
				status: deriveSelectionStatus(targets),
			};
		}
	}
}

/** Returns a detached definition suitable for an edit or copy operation. */
export function createMindMapDeckSlideDefinition(
	slide: MindMapDeckSlide,
): MindMapDeckSlideDefinition {
	const common = {
		title: slide.title,
		notes: slide.notes,
		visibleDepth: slide.visibleDepth,
		ancestorContextDepth: slide.ancestorContextDepth,
		durationMs: slide.durationMs,
		progressiveReveal: cloneMindMapDeckProgressiveReveal(
			slide.progressiveReveal,
		),
		camera: cloneMindMapDeckCamera(slide.camera),
	};
	switch (slide.kind) {
		case "overview":
			return { ...common, kind: "overview" };
		case "topic":
			return {
				...common,
				kind: "topic",
				target: cloneMindMapDeckNodeTarget(slide.target),
			};
		case "branch":
			return {
				...common,
				kind: "branch",
				target: cloneMindMapDeckNodeTarget(slide.target),
			};
		case "selection":
			return {
				...common,
				kind: "selection",
				targets: slide.targets.map(cloneMindMapDeckNodeTarget),
			};
	}
}

/** Clones detached slide-edit data without allocating an ID or changing a revision. */
export function cloneMindMapDeckSlideDefinition(
	definition: MindMapDeckSlideDefinition,
): MindMapDeckSlideDefinition {
	const common = {
		title: definition.title,
		notes: definition.notes,
		visibleDepth: definition.visibleDepth,
		ancestorContextDepth: definition.ancestorContextDepth,
		durationMs: definition.durationMs,
		progressiveReveal:
			definition.progressiveReveal === undefined
				? undefined
				: cloneMindMapDeckProgressiveReveal(definition.progressiveReveal),
		camera:
			definition.camera === undefined
				? undefined
				: cloneMindMapDeckCamera(definition.camera),
	};
	switch (definition.kind) {
		case "overview":
			return { ...common, kind: "overview" };
		case "topic":
			return {
				...common,
				kind: "topic",
				target: cloneMindMapDeckNodeTarget(definition.target),
			};
		case "branch":
			return {
				...common,
				kind: "branch",
				target: cloneMindMapDeckNodeTarget(definition.target),
			};
		case "selection":
			return {
				...common,
				kind: "selection",
				targets: definition.targets.map(cloneMindMapDeckNodeTarget),
			};
	}
}

export function cloneMindMapDeckStore(
	store: MindMapDeckStore,
): MindMapDeckStore {
	return createMindMapDeckStore({
		revision: store.revision,
		nextDeckOrdinal: store.nextDeckOrdinal,
		defaultDeckId: store.defaultDeckId,
		decks: store.decks,
	});
}

export function cloneMindMapDeck(deck: MindMapDeck): MindMapDeck {
	return createMindMapDeck({
		id: deck.id,
		documentPath: deck.documentPath,
		title: deck.title,
		aspectRatio: deck.aspectRatio,
		chromeTheme: deck.chromeTheme,
		transition: deck.transition,
		revision: deck.revision,
		nextSlideOrdinal: deck.nextSlideOrdinal,
		slides: deck.slides,
	});
}

export function cloneMindMapDeckSlide(
	slide: MindMapDeckSlide,
): MindMapDeckSlide {
	return createMindMapDeckSlide(
		slide.id,
		createMindMapDeckSlideDefinition(slide),
		slide.revision,
	);
}

export function cloneMindMapDeckNodeTarget(
	target: MindMapDeckNodeTarget,
): MindMapDeckNodeTarget {
	return createMindMapDeckNodeTarget(target.locator, target.status);
}

export function cloneMindMapDeckProgressiveReveal(
	reveal: MindMapDeckProgressiveReveal,
): MindMapDeckProgressiveReveal {
	return createMindMapDeckProgressiveReveal(reveal);
}

export function cloneMindMapDeckCamera(
	camera: MindMapDeckCamera,
): MindMapDeckCamera {
	return createMindMapDeckCamera(camera);
}

export function createMindMapDeckProgressiveReveal(
	reveal: MindMapDeckProgressiveReveal = DEFAULT_MIND_MAP_DECK_REVEAL,
): MindMapDeckProgressiveReveal {
	if (
		reveal.mode !== "all" &&
		reveal.mode !== "by-layer" &&
		reveal.mode !== "by-child"
	) {
		throw new TypeError("Deck reveal mode must be all, by-layer, or by-child.");
	}
	assertNonNegativeInteger(
		reveal.initialVisibleDepth,
		"Initial reveal depth",
		MAX_VISIBLE_DEPTH,
	);
	assertPositiveInteger(
		reveal.depthIncrement,
		"Reveal depth increment",
		MAX_VISIBLE_DEPTH,
	);
	return {
		mode: reveal.mode,
		initialVisibleDepth: reveal.initialVisibleDepth,
		depthIncrement: reveal.depthIncrement,
	};
}

export function createMindMapDeckCamera(
	camera: MindMapDeckCamera = {
		padding: DEFAULT_MIND_MAP_DECK_CAMERA_PADDING,
		alignment: "center",
	},
): MindMapDeckCamera {
	if (!Number.isFinite(camera.padding) || camera.padding < 0 || camera.padding > MAX_CAMERA_PADDING) {
		throw new RangeError("Deck camera padding must be a finite non-negative value.");
	}
	if (!isCameraAlignment(camera.alignment)) {
		throw new TypeError("Deck camera alignment is invalid.");
	}
	return { padding: camera.padding, alignment: camera.alignment };
}

export function getMindMapDeck(
	store: MindMapDeckStore,
	deckId: string,
): MindMapDeck | null {
	const deck = store.decks.find((candidate) => candidate.id === deckId);
	return deck === undefined ? null : cloneMindMapDeck(deck);
}

export function getDefaultMindMapDeck(
	store: MindMapDeckStore,
): MindMapDeck | null {
	return store.defaultDeckId === null
		? null
		: getMindMapDeck(store, store.defaultDeckId);
}

export function getMindMapDeckSlide(
	deck: MindMapDeck,
	slideId: string,
): MindMapDeckSlide | null {
	const slide = deck.slides.find((candidate) => candidate.id === slideId);
	return slide === undefined ? null : cloneMindMapDeckSlide(slide);
}

export function getMindMapDeckSlideTargets(
	slide: MindMapDeckSlide,
): readonly MindMapDeckNodeTarget[] {
	switch (slide.kind) {
		case "overview":
			return [];
		case "topic":
		case "branch":
			return [slide.target];
		case "selection":
			return slide.targets;
	}
}

/**
 * Accept untrusted plugin data one entry at a time. Invalid locators discard
 * only their owning slide; valid sibling decks remain available.
 */
export function normalizeMindMapDeckStore(
	value: unknown,
): MindMapDeckStoreLoadResult {
	const issues: MindMapDeckStoreIssue[] = [];
	if (!isRecord(value)) {
		issues.push({ collection: "store", reason: "invalid-shape" });
		return { store: createMindMapDeckStore(), migrated: true, issues };
	}

	let migrated = value.version !== MIND_MAP_DECK_STORE_VERSION;
	if (migrated) {
		issues.push({ collection: "store", reason: "unsupported-version" });
	}
	const rawDecks = value.decks;
	const decks: MindMapDeck[] = [];
	const deckIds = new Set<string>();
	if (!Array.isArray(rawDecks) || rawDecks.length > MAX_DECK_COUNT) {
		if (rawDecks !== undefined) {
			issues.push({ collection: "decks", reason: "invalid-shape" });
		}
		migrated = true;
	} else {
		for (const [index, candidate] of rawDecks.entries()) {
			try {
				const normalized = normalizeDeckCandidate(candidate);
				issues.push(...normalized.issues);
				if (deckIds.has(normalized.deck.id)) {
					issues.push({
						collection: "decks",
						index,
						deckId: normalized.deck.id,
						reason: "duplicate-id",
					});
					migrated = true;
					continue;
				}
				deckIds.add(normalized.deck.id);
				decks.push(normalized.deck);
				migrated ||= normalized.migrated;
			} catch {
				issues.push({ collection: "decks", index, reason: "invalid-entry" });
				migrated = true;
			}
		}
	}

	const minimumOrdinal = nextOrdinalAfterExisting(decks, DECK_ID_PREFIX);
	const nextDeckOrdinal = normalizeOrdinal(
		value.nextDeckOrdinal,
		minimumOrdinal,
	);
	migrated ||= nextDeckOrdinal !== value.nextDeckOrdinal;
	const revision = normalizeRevision(value.revision);
	migrated ||= revision !== value.revision;
	const defaultDeckId = normalizeDefaultDeckId(value.defaultDeckId, deckIds);
	migrated ||= defaultDeckId !== value.defaultDeckId;
	if (value.defaultDeckId !== undefined && defaultDeckId !== value.defaultDeckId) {
		issues.push({ collection: "store", reason: "invalid-default" });
	}

	return {
		store: createMindMapDeckStore({
			revision,
			nextDeckOrdinal,
			defaultDeckId,
			decks,
		}),
		migrated,
		issues,
	};
}

export function isMindMapDeckStore(value: unknown): value is MindMapDeckStore {
	if (!isRecord(value) || value.version !== MIND_MAP_DECK_STORE_VERSION) {
		return false;
	}
	const normalized = normalizeMindMapDeckStore(value);
	return !normalized.migrated;
}

export function nextMindMapDeckRevision(
	revision: MindMapDeckRevision,
): MindMapDeckRevision {
	assertRevision(revision, "Deck revision");
	if (revision >= Number.MAX_SAFE_INTEGER) {
		throw new RangeError("Deck revision cannot be advanced further.");
	}
	return revision + 1;
}

export function allocateMindMapDeckId(store: MindMapDeckStore): {
	readonly id: string;
	readonly nextDeckOrdinal: number;
} {
	const used = new Set(store.decks.map(({ id }) => id));
	return allocateIdentifier(used, store.nextDeckOrdinal, DECK_ID_PREFIX);
}

export function allocateMindMapDeckSlideId(deck: MindMapDeck): {
	readonly id: string;
	readonly nextSlideOrdinal: number;
} {
	const used = new Set(deck.slides.map(({ id }) => id));
	return allocateIdentifier(used, deck.nextSlideOrdinal, SLIDE_ID_PREFIX);
}

function createSlideCommon(
	definition: MindMapDeckSlideDefinition,
): Omit<MindMapDeckSlideBase, "version" | "id" | "revision" | "status"> {
	const title = definition.title ?? "";
	const notes = definition.notes ?? "";
	assertText(title, "Slide title", MAX_MIND_MAP_DECK_TITLE_LENGTH);
	assertText(notes, "Slide notes", MAX_NOTES_LENGTH);
	const visibleDepth = definition.visibleDepth ?? null;
	if (visibleDepth !== null) {
		assertNonNegativeInteger(visibleDepth, "Visible depth", MAX_VISIBLE_DEPTH);
	}
	const ancestorContextDepth = definition.ancestorContextDepth ?? 0;
	assertNonNegativeInteger(
		ancestorContextDepth,
		"Ancestor context depth",
		MAX_VISIBLE_DEPTH,
	);
	const durationMs = definition.durationMs ?? null;
	if (durationMs !== null) {
		assertPositiveInteger(durationMs, "Slide duration", MAX_DURATION_MS);
	}
	return {
		title,
		notes,
		visibleDepth,
		ancestorContextDepth,
		durationMs,
		progressiveReveal: createMindMapDeckProgressiveReveal(
			definition.progressiveReveal,
		),
		camera: createMindMapDeckCamera(definition.camera),
	};
}

function cloneAndValidateSelectionTargets(
	targets: readonly MindMapDeckNodeTarget[],
): readonly MindMapDeckNodeTarget[] {
	if (targets.length === 0) {
		throw new RangeError("A selection slide requires at least one target.");
	}
	if (targets.length > MAX_SELECTION_TARGETS) {
		throw new RangeError("A selection slide has too many targets.");
	}
	const seen = new Set<string>();
	const cloned: MindMapDeckNodeTarget[] = [];
	for (const target of targets) {
		const copy = createMindMapDeckNodeTarget(target.locator, target.status);
		const key = targetKey(copy);
		if (seen.has(key)) {
			throw new TypeError("A selection slide cannot contain a duplicate target.");
		}
		seen.add(key);
		cloned.push(copy);
	}
	return cloned;
}

function deriveSelectionStatus(
	targets: readonly MindMapDeckNodeTarget[],
): MindMapDeckEntryStatus {
	return targets.some((target) => target.status === "attached")
		? "attached"
		: "orphaned";
}

function normalizeDeckCandidate(value: unknown): {
	readonly deck: MindMapDeck;
	readonly migrated: boolean;
	readonly issues: readonly MindMapDeckStoreIssue[];
} {
	if (!isRecord(value)) {
		throw new TypeError("Deck is not an object.");
	}
	let migrated = value.version !== MIND_MAP_DECK_VERSION;
	const id = value.id;
	const documentPath = value.documentPath;
	const title = value.title;
	if (typeof id !== "string" || typeof documentPath !== "string" || typeof title !== "string") {
		throw new TypeError("Deck shape is invalid.");
	}
	assertIdentifier(id, "Deck ID");
	assertDocumentPath(documentPath);
	assertText(title, "Deck title", MAX_MIND_MAP_DECK_TITLE_LENGTH);
	const aspectRatio = normalizeAspectRatio(value.aspectRatio);
	const chromeTheme = normalizeChromeTheme(value.chromeTheme);
	const transition = normalizeTransition(value.transition);
	migrated ||= aspectRatio.changed || chromeTheme.changed || transition.changed;
	const rawSlides = value.slides;
	const slides: MindMapDeckSlide[] = [];
	const slideIds = new Set<string>();
	const issues: MindMapDeckStoreIssue[] = [];
	if (!Array.isArray(rawSlides) || rawSlides.length > MAX_SLIDES_PER_DECK) {
		throw new TypeError("Deck slides are invalid.");
	}
	for (const [index, candidate] of rawSlides.entries()) {
		try {
			const normalized = normalizeSlideCandidate(candidate);
			if (slideIds.has(normalized.slide.id)) {
				issues.push({
					collection: "slides",
					deckId: id,
					slideId: normalized.slide.id,
					index,
					reason: "duplicate-id",
				});
				migrated = true;
				continue;
			}
			for (const target of getMindMapDeckSlideTargets(normalized.slide)) {
				if (target.locator.documentPath !== documentPath) {
					throw new TypeError("Deck slide target path does not match its deck.");
				}
			}
			slideIds.add(normalized.slide.id);
			slides.push(normalized.slide);
			migrated ||= normalized.migrated;
		} catch {
			issues.push({
				collection: "slides",
				deckId: id,
				index,
				reason: "invalid-entry",
			});
			migrated = true;
		}
	}
	const minimumOrdinal = nextOrdinalAfterExisting(slides, SLIDE_ID_PREFIX);
	const nextSlideOrdinal = normalizeOrdinal(value.nextSlideOrdinal, minimumOrdinal);
	migrated ||= nextSlideOrdinal !== value.nextSlideOrdinal;
	const revision = normalizeRevision(value.revision);
	migrated ||= revision !== value.revision;
	return {
		deck: createMindMapDeck({
			id,
			documentPath,
			title,
			aspectRatio: aspectRatio.value,
			chromeTheme: chromeTheme.value,
			transition: transition.value,
			revision,
			nextSlideOrdinal,
			slides,
		}),
		migrated,
		issues,
	};
}

function normalizeSlideCandidate(value: unknown): {
	readonly slide: MindMapDeckSlide;
	readonly migrated: boolean;
} {
	if (!isRecord(value) || typeof value.id !== "string") {
		throw new TypeError("Slide shape is invalid.");
	}
	const kind = value.kind;
	if (!isSlideKind(kind)) {
		throw new TypeError("Slide kind is invalid.");
	}
	const title = normalizeText(
		value.title,
		"Slide title",
		MAX_MIND_MAP_DECK_TITLE_LENGTH,
		"",
	);
	const notes = normalizeText(value.notes, "Slide notes", MAX_NOTES_LENGTH, "");
	const visibleDepth = normalizeOptionalDepth(value.visibleDepth);
	const ancestorContextDepth = normalizeNonNegative(value.ancestorContextDepth, 0);
	const durationMs = normalizeOptionalDuration(value.durationMs);
	const progressiveReveal = normalizeReveal(value.progressiveReveal);
	const camera = normalizeCamera(value.camera);
	const revision = normalizeRevision(value.revision);
	let migrated =
		value.version !== MIND_MAP_DECK_SLIDE_VERSION ||
		title.changed ||
		notes.changed ||
		visibleDepth.changed ||
		ancestorContextDepth.changed ||
		durationMs.changed ||
		progressiveReveal.changed ||
		camera.changed ||
		revision !== value.revision;
	const common = {
		title: title.value,
		notes: notes.value,
		visibleDepth: visibleDepth.value,
		ancestorContextDepth: ancestorContextDepth.value,
		durationMs: durationMs.value,
		progressiveReveal: progressiveReveal.value,
		camera: camera.value,
	};

	let definition: MindMapDeckSlideDefinition;
	switch (kind) {
		case "overview":
			definition = { kind, ...common };
			break;
		case "topic":
		case "branch": {
			const target = normalizeTarget(value.target);
			migrated ||= target.changed;
			definition = { kind, ...common, target: target.target };
			break;
		}
		case "selection": {
			const targets = normalizeSelectionTargets(value.targets);
			migrated ||= targets.changed;
			definition = { kind, ...common, targets: targets.targets };
			break;
		}
	}
	const slide = createMindMapDeckSlide(value.id, definition, revision);
	migrated ||= value.status !== slide.status;
	return { slide, migrated };
}

function normalizeTarget(value: unknown): {
	readonly target: MindMapDeckNodeTarget;
	readonly changed: boolean;
} {
	if (!isRecord(value) || !isMindMapNodeLocator(value.locator)) {
		throw new TypeError("Slide target is invalid.");
	}
	const status = value.status === "orphaned" ? "orphaned" : "attached";
	return {
		target: createMindMapDeckNodeTarget(value.locator, status),
		changed: value.status !== status,
	};
}

function normalizeSelectionTargets(value: unknown): {
	readonly targets: readonly MindMapDeckNodeTarget[];
	readonly changed: boolean;
} {
	if (!Array.isArray(value) || value.length === 0 || value.length > MAX_SELECTION_TARGETS) {
		throw new TypeError("Selection slide targets are invalid.");
	}
	const targets: MindMapDeckNodeTarget[] = [];
	let changed = false;
	for (const candidate of value) {
		const normalized = normalizeTarget(candidate);
		targets.push(normalized.target);
		changed ||= normalized.changed;
	}
	return { targets: cloneAndValidateSelectionTargets(targets), changed };
}

function normalizeText(
	value: unknown,
	name: string,
	maximum: number,
	fallback: string,
): { readonly value: string; readonly changed: boolean } {
	if (value === undefined) {
		return { value: fallback, changed: true };
	}
	if (typeof value !== "string") {
		throw new TypeError(`${name} is invalid.`);
	}
	assertText(value, name, maximum);
	return { value, changed: false };
}

function normalizeOptionalDepth(value: unknown): {
	readonly value: number | null;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: null, changed: true };
	}
	if (value === null) {
		return { value: null, changed: false };
	}
	assertNonNegativeInteger(value, "Visible depth", MAX_VISIBLE_DEPTH);
	return { value, changed: false };
}

function normalizeNonNegative(
	value: unknown,
	fallback: number,
): { readonly value: number; readonly changed: boolean } {
	if (value === undefined) {
		return { value: fallback, changed: true };
	}
	assertNonNegativeInteger(value, "Ancestor context depth", MAX_VISIBLE_DEPTH);
	return { value, changed: false };
}

function normalizeOptionalDuration(value: unknown): {
	readonly value: number | null;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: null, changed: true };
	}
	if (value === null) {
		return { value: null, changed: false };
	}
	assertPositiveInteger(value, "Slide duration", MAX_DURATION_MS);
	return { value, changed: false };
}

function normalizeReveal(value: unknown): {
	readonly value: MindMapDeckProgressiveReveal;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: createMindMapDeckProgressiveReveal(), changed: true };
	}
	if (!isRecord(value)) {
		throw new TypeError("Slide reveal is invalid.");
	}
	return {
		value: createMindMapDeckProgressiveReveal({
			mode: value.mode as MindMapDeckProgressiveReveal["mode"],
			initialVisibleDepth: value.initialVisibleDepth as number,
			depthIncrement: value.depthIncrement as number,
		}),
		changed: false,
	};
}

function normalizeCamera(value: unknown): {
	readonly value: MindMapDeckCamera;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: createMindMapDeckCamera(), changed: true };
	}
	if (!isRecord(value)) {
		throw new TypeError("Slide camera is invalid.");
	}
	return {
		value: createMindMapDeckCamera({
			padding: value.padding as number,
			alignment: value.alignment as MindMapDeckCameraAlignment,
		}),
		changed: false,
	};
}

function normalizeRevision(value: unknown): MindMapDeckRevision {
	return typeof value === "number" && Number.isSafeInteger(value) && value > 0
		? value
		: 1;
}

function normalizeAspectRatio(value: unknown): {
	readonly value: MindMapDeckAspectRatio;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: DEFAULT_MIND_MAP_DECK_ASPECT_RATIO, changed: true };
	}
	assertAspectRatio(value);
	return { value, changed: false };
}

function normalizeChromeTheme(value: unknown): {
	readonly value: MindMapDeckChromeTheme;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: DEFAULT_MIND_MAP_DECK_CHROME_THEME, changed: true };
	}
	assertChromeTheme(value);
	return { value, changed: false };
}

function normalizeTransition(value: unknown): {
	readonly value: MindMapDeckTransition;
	readonly changed: boolean;
} {
	if (value === undefined) {
		return { value: DEFAULT_MIND_MAP_DECK_TRANSITION, changed: true };
	}
	assertTransition(value);
	return { value, changed: false };
}

function normalizeOrdinal(value: unknown, minimum: number): number {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum
		? value
		: minimum;
}

function normalizeDefaultDeckId(
	value: unknown,
	deckIds: ReadonlySet<string>,
): string | null {
	return typeof value === "string" && deckIds.has(value) ? value : null;
}

function assertRevision(value: number, name: string): MindMapDeckRevision {
	if (!Number.isSafeInteger(value) || value <= 0) {
		throw new RangeError(`${name} must be a positive safe integer.`);
	}
	return value;
}

function assertOrdinal(value: number, name: string, minimum: number): number {
	if (!Number.isSafeInteger(value) || value < minimum) {
		throw new RangeError(`${name} must be at least ${String(minimum)}.`);
	}
	return value;
}

function assertIdentifier(value: string, name: string): void {
	if (!SAFE_DECK_IDENTIFIER.test(value)) {
		throw new TypeError(`${name} is invalid.`);
	}
}

function assertDocumentPath(path: string): void {
	if (path.length === 0 || path.length > 4_096 || path.includes("\0")) {
		throw new TypeError("Deck document path is invalid.");
	}
}

function assertText(value: string, name: string, maximum: number): void {
	if (value.length > maximum) {
		throw new RangeError(`${name} is too long.`);
	}
}

function assertNonNegativeInteger(
	value: unknown,
	name: string,
	maximum: number,
): asserts value is number {
	if (
		typeof value !== "number" ||
		!Number.isSafeInteger(value) ||
		value < 0 ||
		value > maximum
	) {
		throw new RangeError(`${name} must be a non-negative safe integer.`);
	}
}

function assertPositiveInteger(
	value: unknown,
	name: string,
	maximum: number,
): asserts value is number {
	if (
		typeof value !== "number" ||
		!Number.isSafeInteger(value) ||
		value <= 0 ||
		value > maximum
	) {
		throw new RangeError(`${name} must be a positive safe integer.`);
	}
}

function assertEntryStatus(value: unknown): asserts value is MindMapDeckEntryStatus {
	if (value !== "attached" && value !== "orphaned") {
		throw new TypeError("Deck entry status is invalid.");
	}
}

function assertAspectRatio(
	value: unknown,
): asserts value is MindMapDeckAspectRatio {
	if (
		value !== "auto" &&
		value !== "16:9" &&
		value !== "16:10" &&
		value !== "4:3" &&
		value !== "1:1"
	) {
		throw new TypeError("Deck aspect ratio is invalid.");
	}
}

function assertChromeTheme(
	value: unknown,
): asserts value is MindMapDeckChromeTheme {
	if (
		value !== "auto" &&
		value !== "light" &&
		value !== "dark" &&
		value !== "minimal"
	) {
		throw new TypeError("Deck chrome theme is invalid.");
	}
}

function assertTransition(
	value: unknown,
): asserts value is MindMapDeckTransition {
	if (value !== "none" && value !== "fade" && value !== "slide") {
		throw new TypeError("Deck transition is invalid.");
	}
}

function isSlideKind(value: unknown): value is MindMapDeckSlideKind {
	return (
		value === "overview" ||
		value === "topic" ||
		value === "branch" ||
		value === "selection"
	);
}

function isCameraAlignment(value: unknown): value is MindMapDeckCameraAlignment {
	return (
		value === "center" ||
		value === "top" ||
		value === "top-right" ||
		value === "right" ||
		value === "bottom-right" ||
		value === "bottom" ||
		value === "bottom-left" ||
		value === "left" ||
		value === "top-left"
	);
}

function nextOrdinalAfterExisting(
	entries: readonly { readonly id: string }[],
	prefix: string,
): number {
	let next = 1;
	for (const entry of entries) {
		const ordinal = parseOrdinal(entry.id, prefix);
		if (ordinal !== null && ordinal >= next) {
			next = ordinal + 1;
		}
	}
	return next;
}

function allocateIdentifier(
	used: ReadonlySet<string>,
	start: number,
	prefix: string,
): { readonly id: string; readonly nextDeckOrdinal: number; readonly nextSlideOrdinal: number } {
	let ordinal = start;
	while (ordinal < Number.MAX_SAFE_INTEGER) {
		const id = `${prefix}${String(ordinal)}`;
		if (!used.has(id)) {
			return {
				id,
				nextDeckOrdinal: ordinal + 1,
				nextSlideOrdinal: ordinal + 1,
			};
		}
		ordinal += 1;
	}
	throw new RangeError("No safe deck identifier remains.");
}

function parseOrdinal(id: string, prefix: string): number | null {
	if (!id.startsWith(prefix)) {
		return null;
	}
	const suffix = id.slice(prefix.length);
	if (!/^[1-9]\d*$/.test(suffix)) {
		return null;
	}
	const ordinal = Number(suffix);
	return Number.isSafeInteger(ordinal) ? ordinal : null;
}

function targetKey(target: MindMapDeckNodeTarget): string {
	const locator = target.locator;
	return JSON.stringify({
		path: locator.documentPath,
		line: locator.sourceAnchor.line,
		ch: locator.sourceAnchor.ch,
		ancestry: locator.ancestry,
		node: locator.node,
	});
}

function cloneLocator(locator: MindMapNodeLocator): MindMapNodeLocator {
	return {
		version: locator.version,
		documentPath: locator.documentPath,
		sourceAnchor: { ...locator.sourceAnchor },
		ancestry: locator.ancestry.map((segment) => ({
			kind: segment.kind,
			fingerprint: { ...segment.fingerprint },
			siblingIndex: segment.siblingIndex,
			siblingOccurrence: segment.siblingOccurrence,
			siblingOccurrenceCount: segment.siblingOccurrenceCount,
			kindOccurrence: segment.kindOccurrence,
			kindOccurrenceCount: segment.kindOccurrenceCount,
		})),
		node: {
			kind: locator.node.kind,
			fingerprint: { ...locator.node.fingerprint },
			siblingIndex: locator.node.siblingIndex,
			siblingOccurrence: locator.node.siblingOccurrence,
			siblingOccurrenceCount: locator.node.siblingOccurrenceCount,
			kindOccurrence: locator.node.kindOccurrence,
			kindOccurrenceCount: locator.node.kindOccurrenceCount,
		},
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}
