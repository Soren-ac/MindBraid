import { normalizePath, type Vault } from "obsidian";

export function normalizeVaultFolderPrefix(
	folderPath: string | null | undefined,
): string {
	const cleaned = (folderPath ?? "")
		.replace(/\\/g, "/")
		.replace(/^\/+|\/+$/g, "");
	return cleaned.length > 0 ? `${cleaned}/` : "";
}

export function allocateUniqueMarkdownNotePath(
	vault: Vault,
	folderPath: string | null | undefined,
	baseTitle: string,
): {
	readonly candidateName: string;
	readonly path: string;
} {
	const prefix = normalizeVaultFolderPrefix(folderPath);
	let candidateName = baseTitle;
	let path = normalizePath(`${prefix}${candidateName}.md`);
	let suffix = 2;
	while (vault.getAbstractFileByPath(path) !== null) {
		candidateName = `${baseTitle} ${String(suffix)}`;
		path = normalizePath(`${prefix}${candidateName}.md`);
		suffix += 1;
	}
	return { candidateName, path };
}

export async function ensureVaultFolderExists(
	vault: Vault,
	folderPath: string | null | undefined,
): Promise<void> {
	const cleaned = (folderPath ?? "")
		.replace(/\\/g, "/")
		.replace(/^\/+|\/+$/g, "");
	if (cleaned.length === 0) {
		return;
	}
	const segments = cleaned.split("/").filter((part) => part.length > 0);
	let current = "";
	for (const segment of segments) {
		current = current.length > 0 ? `${current}/${segment}` : segment;
		const normalized = normalizePath(current);
		if (vault.getAbstractFileByPath(normalized) === null) {
			await vault.createFolder(normalized);
		}
	}
}
