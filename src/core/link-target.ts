const LOCAL_IMAGE_EXTENSION_PATTERN =
	/\.(?:png|jpe?g|gif|webp|svg|bmp|avif)$/i;

/**
 * Strips any `#heading` or `#^block` subpath fragment from a Vault-local link
 * target before resolving a file path or extension.
 */
export function stripMindMapLinkSubpath(target: string): string {
	const trimmed = target.trim();
	const hashIndex = trimmed.indexOf("#");
	return hashIndex < 0 ? trimmed : trimmed.slice(0, hashIndex).trim();
}

/**
 * ObMind link affordances intentionally open only Vault-local destinations.
 * Scheme-relative and URI-scheme targets could escape to a browser or another
 * application, so the Obsidian adapter must reject them before calling the
 * public workspace link resolver.
 */
export function isLocalMindMapLinkTarget(target: string): boolean {
	const value = target.trim();
	return (
		value.length > 0 &&
		!value.startsWith("//") &&
		!/^[a-z][a-z\d+.-]*:/i.test(value)
	);
}

/** Returns true when a Vault-local link target points to a supported image. */
export function isLocalMindMapImageTarget(target: string): boolean {
	if (!isLocalMindMapLinkTarget(target)) {
		return false;
	}
	const filePart = stripMindMapLinkSubpath(target);
	return LOCAL_IMAGE_EXTENSION_PATTERN.test(filePart);
}
