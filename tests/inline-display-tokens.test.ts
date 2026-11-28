import { describe, expect, it } from "vitest";
import { tokenizeMindMapInlineDisplay } from "../src/core/inline-markdown";

describe("tokenizeMindMapInlineDisplay", () => {
	it("tokenizes bold, italic, code, strike, highlight, math, tags, and links", () => {
		const tokens = tokenizeMindMapInlineDisplay(
			"**Bold** ==Hi== `code` $x^2 + y^2$ #project/alpha [[Note]]",
		);
		expect(tokens.some((t) => t.kind === "bold" && t.text === "Bold")).toBe(
			true,
		);
		expect(
			tokens.some((t) => t.kind === "highlight" && t.text === "Hi"),
		).toBe(true);
		expect(tokens.some((t) => t.kind === "code" && t.text === "code")).toBe(
			true,
		);
		expect(
			tokens.some((t) => t.kind === "math" && t.latex === "x^2 + y^2"),
		).toBe(true);
		expect(
			tokens.some((t) => t.kind === "tag" && t.tag === "#project/alpha"),
		).toBe(true);
		expect(
			tokens.some((t) => t.kind === "link" && t.target === "Note"),
		).toBe(true);
	});

	it("does not misparse currency amounts as inline math", () => {
		const tokens = tokenizeMindMapInlineDisplay(
			"Budget is $10 today and $20 tomorrow",
		);
		expect(tokens.some((t) => t.kind === "math")).toBe(false);
		expect(tokens).toEqual([
			{ kind: "text", text: "Budget is $10 today and $20 tomorrow" },
		]);
	});

	it("does not misparse numeric issue ids as tags", () => {
		const tokens = tokenizeMindMapInlineDisplay("Fix #123 and #valid-tag");
		expect(tokens.some((t) => t.kind === "tag" && t.tag === "#123")).toBe(
			false,
		);
		expect(
			tokens.some((t) => t.kind === "tag" && t.tag === "#valid-tag"),
		).toBe(true);
	});
});
