/**
 * Product copy owned by the Obsidian host adapters.  Core, renderer, and
 * replaceable frontend copy deliberately live in their own catalogs so an
 * adapter can be tested without loading Obsidian.
 */
export const OBMIND_OBSIDIAN_EN_MESSAGES = {
	"command.open-current-note": "Open mind map for current note",
	"command.import-file": "Import mind-map file",
	"command.toggle-slideshow": "Start / exit presentation mode",
	"command.export-map": "Export mind map",
	"command.copy-image": "Copy mind-map image to clipboard",
	"command.fold-level-1": "Fold to level 1",
	"command.fold-level-2": "Fold to level 2",
	"command.fold-level-3": "Fold to level 3",
	"command.expand-all": "Expand all branches",
	"command.toggle-split-sync": "Toggle Markdown split cursor sync",
	"command.show-shortcuts": "Show mind-map shortcuts",
	"command.extract-branch": "Extract selected branch to new note",
	"command.toggle-boundary-group": "Group / ungroup selected topics (boundary)",
	"command.toggle-branch-summary": "Add / remove branch summary",
	"ribbon.open-current-note": "Open mind map for current note",

	"settings.appearance.name": "Appearance",
	"settings.appearance.description":
		"Follow the app or force light or dark colors inside mind-map views.",
	"settings.default-layout.name": "Default layout",
	"settings.default-layout.description":
		"Choose the layout engine used by newly opened mind maps.",
	"settings.layout-direction.name": "Layout direction",
	"settings.layout-direction.description":
		"Choose how mind-map branches flow from the document root.",
	"settings.spacing.level.name": "Level spacing",
	"settings.spacing.level.description":
		"Space between parent and child topic levels.",
	"settings.spacing.sibling.name": "Sibling spacing",
	"settings.spacing.sibling.description":
		"Space between adjacent topics under the same parent.",
	"settings.spacing.subtree.name": "Subtree spacing",
	"settings.spacing.subtree.description":
		"Additional separation between neighboring topic branches.",
	"settings.spacing.pixels": "{value} px",
	"settings.default-style.name": "Default style",
	"settings.default-style.description":
		"Choose topic shapes, typography, lines, and visual treatment.",
	"settings.default-palette.name": "Default color scheme",
	"settings.default-palette.description":
		"Choose colors independently from the mind-map style.",
	"settings.task-rollup.name": "Task progress badges",
	"settings.task-rollup.description":
		"Show completed/total task progress badges on the immediate parent of task items.",

	"notice.persistence-failed": "Could not save mind-map presentation data.",
	"notice.source-unavailable": "The source note is no longer available.",
	"notice.link-unavailable": "Only local Markdown and wikilinks can be opened in MindBraid.",
	"notice.source-open-failed":
		"Could not open the source note in the Markdown editor.",
	"notice.import-already-open": "A mind-map import is already open.",
	"notice.import-file-too-large":
		"Could not read mind-map file: the selected file exceeds the {limit} byte import limit.",
	"notice.import-file-read-failed": "Could not read mind-map file.",
	"notice.import-commit-in-progress":
		"Another mind-map import is already being committed.",
	"notice.import-open-view-failed":
		"Imported {count} topics to {path}, but the new view could not be opened.",
	"notice.import-complete": "Imported {count} topics to {path}.",
	"notice.clipboard-required": "Copy a topic or place text in your clipboard before pasting.",
	"notice.external-paste-empty": "Clipboard does not contain text or Markdown to paste.",
	"notice.external-paste-too-large": "Clipboard content exceeds the safe paste limit.",
	"notice.undo-unavailable":
		"There is no applicable MindBraid source edit to undo.",
	"notice.redo-unavailable":
		"There is no applicable MindBraid source edit to redo.",
	"notice.branch-extracted": "Extracted branch into {path}.",
	"notice.branch-extraction-kept-note":
		"Branch extraction was interrupted. Check the new note at {path} before trying again.",
	"history.toggle-branch": "Toggle branch",
	"history.reveal-topic": "Reveal topic",
	"history.expand-all": "Expand all branches",
	"history.collapse-all": "Collapse all branches",
	"history.complete-task": "Complete task",
	"history.reopen-task": "Reopen task",
	"history.edit-topic": "Edit topic",
	"history.edit-body-note": "Edit attached note",
	"history.convert-topic": "Convert topic type",
	"history.extract-branch": "Extract branch to note",
	"history.drop-external-topic": "Drop external link as topic",
	"history.add-child-topic": "Add child topic",
	"history.add-sibling-topic": "Add sibling topic",
	"history.move-topic": "Move topic",
	"history.cut-topic": "Cut topic",
	"history.delete-branch": "Delete branch",
	"history.delete-topic": "Delete topic",
	"history.paste-topic": "Paste topic",
	"history.insert-parent-topic": "Insert parent topic",
	"history.outdent-topic": "Outdent topic",
	"history.replace-presentation": "Replace mind-map presentation",
	"history.create-custom-style": "Create custom mind-map style",
	"history.create-custom-palette": "Create custom mind-map color scheme",
	"history.change-presentation": "Change mind-map presentation",
	"history.change-viewport": "Change mind-map viewport",
	"import.default-destination-name": "Imported mind map.md",

	"import.file-picker.aria-label": "Choose a mind-map file to import",
	"import.file-picker.title": "Choose a mind-map file to import",
	"import-modal.title": "Import mind map",
	"import-modal.no-sheets":
		"Cannot preview an imported workbook without sheets.",
	"import-modal.sheet.name": "Sheet",
	"import-modal.sheet.description":
		"Choose the map to convert into one Markdown note.",
	"import-modal.sheet.aria-label": "Mind-map sheet",
	"import-modal.note-name.name": "Note name",
	"import-modal.note-name.description":
		"The source file is never modified; import creates a new note.",
	"import-modal.note-name.aria-label": "Imported note name",
	"import-modal.cancel.aria-label": "Cancel mind-map import",
	"import-modal.cancel.title": "Cancel mind-map import",
	"import-modal.confirm.aria-label": "Import mind map",
	"import-modal.confirm.title": "Import mind map",
	"import-modal.central-topic": "Central topic: {topic}",
	"import-modal.topics-found":
		"{count} topics found. The central topic becomes the note name; {attachedCount} attached topics become nested Markdown lists.",
	"import-modal.large-map-warning":
		"This import has {count} topics. Its first mind-map view may limit visible levels for responsiveness; you can explicitly show all nodes if needed.",
	"import-modal.destination": "Destination: {path}",
	"import-modal.no-losses":
		"Topic text and hierarchy can be imported without known losses.",
	"import-modal.not-preserved": "Not preserved",
	"import-modal.import": "Import",
	"import-modal.importing": "Importing...",
	"import-modal.import-failed": "Could not import mind map.",
	"import-modal.import-failed-with-reason":
		"Could not import mind map: {message}",

	"import-error.unsupported-format":
		"The selected file is not a supported mind-map format.",
	"import-error.invalid-archive": "The selected mind-map archive is invalid.",
	"import-error.encrypted-archive":
		"Password-protected mind-map archives are not supported.",
	"import-error.unsafe-archive-path":
		"The selected archive contains an unsafe entry path.",
	"import-error.duplicate-archive-entry":
		"The selected archive contains duplicate entries.",
	"import-error.unsupported-compression":
		"The selected archive uses an unsupported compression method.",
	"import-error.missing-content":
		"The selected mind-map file does not contain readable map content.",
	"import-error.invalid-json": "The selected mind-map JSON is invalid.",
	"import-error.invalid-xml": "The selected mind-map XML is invalid.",
	"import-error.unsafe-xml": "The selected mind-map XML is unsafe.",
	"import-error.limit-exceeded":
		"The selected mind-map file exceeds an import safety limit.",
	"import-error.empty-workbook":
		"The selected mind-map file does not contain an importable map.",

	"import-diagnostic.root-title-sanitized":
		"The central topic was adjusted to form a safe Markdown filename; review the destination name before importing.",
	"import-diagnostic.root-task-omitted":
		"The central topic task state is not represented because the central topic becomes the Markdown filename.",
	"import-diagnostic.mindmeister-presentation-omitted":
		"MindMeister notes, links, media, positions, and visual styling are not imported yet.",
	"import-diagnostic.mindmanager-presentation-omitted":
		"MindManager notes, links, media, relationships, callouts, and visual styling are not imported yet.",
	"import-diagnostic.xmind-styles-omitted":
		"XMind styles, themes, and layout choices were not imported.",
	"import-diagnostic.xmind-detached-topics-omitted":
		"Detached XMind topics were not imported because Markdown has no equivalent tree relationship.",
	"import-diagnostic.xmind-summaries-omitted":
		"XMind summary topics were not imported because summaries are not yet rendered by MindBraid.",
	"import-diagnostic.xmind-relationships-omitted":
		"XMind relationships were not imported because relationship rendering is not yet available.",
	"import-diagnostic.xmind-notes-omitted":
		"XMind topic notes were not imported because Markdown topic bodies are not represented by MindBraid's tree model.",
	"import-diagnostic.xmind-labels-omitted": "XMind topic labels were not imported.",
	"import-diagnostic.xmind-images-omitted":
		"XMind topic images and attachments were not imported.",
	"import-diagnostic.xmind-boundaries-omitted":
		"XMind boundaries were not imported because boundary rendering is not yet available.",
	"import-diagnostic.xmind-markers-omitted":
		"Only an unambiguous XMind task-start or task-done marker can be preserved; other markers were omitted.",
	"import-diagnostic.xmind-manifest-unreadable":
		"The optional XMind manifest could not be inspected for encryption metadata.",
	"import-diagnostic.unknown":
		"Some source-map content may not be preserved by this importer.",
	"codeblock.badge": "MindBraid",
	"codeblock.fit": "Fit",
	"codeblock.open-full": "Open mind map",
	"codeblock.source-missing": "Could not find referenced note \"{source}\".",
	"codeblock.heading-missing": "Could not find heading \"{heading}\" in the referenced note.",
	"command.open-example-markdown": "Open example Markdown",
	"demo.save": "Save example to vault",
	"demo.save-failed": "Could not save or open the Markdown example.",
	"command.create-from-template": "Create mind map from template",
	"command.create-new-mind-map": "Create new mind map",
	"empty-tab.create-mind-map": "Create new mind map",
	"new-map.untitled": "Untitled mind map",
	"new-map.branch-1": "Main topic 1",
	"new-map.branch-2": "Main topic 2",
	"template-modal.title": "Create mind map from template",
	"template-modal.subtitle":
		"Choose a scenario preset to generate a structured Markdown note with matching layout and visual style.",
	"template-modal.note-title": "Note title",
	"template-modal.note-title-placeholder": "Enter note title",
	"template-modal.folder": "Target folder",
	"template-modal.folder-placeholder": "Vault root (optional, e.g. Notes/Projects)",
	"template-modal.destination": "Will create: {path}",
	"template-modal.preview": "Starter outline preview",
	"template-modal.meta": "{layout} · {style} · {palette}",
	"template-modal.create": "Create mind map",
	"template-modal.creating": "Creating...",
	"template-modal.cancel": "Cancel",
	"notice.template-created": "Created mind map note: {path}",
	"notice.template-create-failed": "Could not create mind map note from template.",
} as const;

export const OBMIND_OBSIDIAN_ZH_CN_MESSAGES = {
	"command.open-current-note": "为当前笔记打开思维导图",
	"command.import-file": "导入思维导图文件",
	"command.toggle-slideshow": "进入 / 退出演示模式",
	"command.export-map": "导出思维导图",
	"command.copy-image": "复制高清导图图片到剪贴板",
	"command.fold-level-1": "展开至第 1 层分支",
	"command.fold-level-2": "展开至第 2 层分支",
	"command.fold-level-3": "展开至第 3 层分支",
	"command.expand-all": "展开所有分支",
	"command.toggle-split-sync": "切换 Markdown 分屏光标联动",
	"command.show-shortcuts": "打开思维导图快捷键速查",
	"command.extract-branch": "将所选分支提取为独立笔记",
	"command.toggle-boundary-group": "编组 / 取消编组（分组外框）",
	"command.toggle-branch-summary": "添加 / 移除分支摘要",
	"ribbon.open-current-note": "为当前笔记打开思维导图",

	"settings.appearance.name": "外观",
	"settings.appearance.description":
		"跟随 Obsidian，或在思维导图视图中强制使用浅色或深色色彩。",
	"settings.default-layout.name": "默认布局",
	"settings.default-layout.description": "选择新打开思维导图使用的布局引擎。",
	"settings.layout-direction.name": "布局方向",
	"settings.layout-direction.description": "选择分支从文档根节点延伸的方向。",
	"settings.spacing.level.name": "层级间距",
	"settings.spacing.level.description": "父节点与子节点层级之间的间距。",
	"settings.spacing.sibling.name": "同级间距",
	"settings.spacing.sibling.description": "同一父节点下相邻主题之间的间距。",
	"settings.spacing.subtree.name": "子树间距",
	"settings.spacing.subtree.description": "相邻主题分支之间的额外间距。",
	"settings.spacing.pixels": "{value} 像素",
	"settings.default-style.name": "默认样式",
	"settings.default-style.description": "选择主题形状、字体、连线和视觉处理方式。",
	"settings.default-palette.name": "默认配色",
	"settings.default-palette.description": "独立于思维导图样式选择颜色。",
	"settings.task-rollup.name": "任务完成进度徽章",
	"settings.task-rollup.description": "仅在待办任务的直接上级主题上显示完成计数与进度环。",

	"notice.persistence-failed": "无法保存思维导图展示数据。",
	"notice.source-unavailable": "源笔记已不可用。",
	"notice.link-unavailable": "MindBraid 仅打开本地 Markdown 链接和双链。",
	"notice.source-open-failed": "无法在 Markdown 编辑器中打开源笔记。",
	"notice.import-already-open": "已有一个思维导图导入流程正在进行。",
	"notice.import-file-too-large":
		"无法读取思维导图文件：所选文件超过 {limit} 字节的导入限制。",
	"notice.import-file-read-failed": "无法读取思维导图文件。",
	"notice.import-commit-in-progress": "另一个思维导图导入正在写入。",
	"notice.import-open-view-failed":
		"已将 {count} 个主题导入到 {path}，但无法打开新视图。",
	"notice.import-complete": "已将 {count} 个主题导入到 {path}。",
	"notice.clipboard-required": "请先复制主题，或先将 Markdown/文本复制到系统剪贴板。",
	"notice.external-paste-empty": "系统剪贴板中没有可粘贴为导图分支的文本内容。",
	"notice.external-paste-too-large": "剪贴板文本超出安全粘贴大小上限。",
	"notice.undo-unavailable": "没有可撤销的 MindBraid 源文件编辑。",
	"notice.redo-unavailable": "没有可重做的 MindBraid 源文件编辑。",
	"notice.branch-extracted": "已将分支提取至 {path}。",
	"notice.branch-extraction-kept-note":
		"分支提取中断。请先检查新笔记 {path}，再尝试提取。",
	"history.toggle-branch": "切换分支折叠状态",
	"history.reveal-topic": "显示主题",
	"history.expand-all": "展开所有分支",
	"history.collapse-all": "折叠所有分支",
	"history.complete-task": "完成任务",
	"history.reopen-task": "重新打开任务",
	"history.edit-topic": "编辑主题",
	"history.edit-body-note": "编辑关联正文",
	"history.convert-topic": "转换节点类型",
	"history.extract-branch": "提取分支为独立笔记",
	"history.drop-external-topic": "拖放外部链接生成主题",
	"history.add-child-topic": "添加子主题",
	"history.add-sibling-topic": "添加同级主题",
	"history.move-topic": "移动主题",
	"history.cut-topic": "剪切主题",
	"history.delete-branch": "删除分支",
	"history.delete-topic": "删除主题",
	"history.paste-topic": "粘贴主题",
	"history.insert-parent-topic": "插入父主题",
	"history.outdent-topic": "提升主题层级",
	"history.replace-presentation": "替换思维导图展示设置",
	"history.create-custom-style": "创建自定义思维导图样式",
	"history.create-custom-palette": "创建自定义思维导图配色",
	"history.change-presentation": "修改思维导图展示设置",
	"history.change-viewport": "修改思维导图视口",
	"import.default-destination-name": "导入的思维导图.md",

	"import.file-picker.aria-label": "选择要导入的思维导图文件",
	"import.file-picker.title": "选择要导入的思维导图文件",
	"import-modal.title": "导入思维导图",
	"import-modal.no-sheets": "无法预览不含画布的导入文件。",
	"import-modal.sheet.name": "画布",
	"import-modal.sheet.description": "选择要转换为一个 Markdown 笔记的导图。",
	"import-modal.sheet.aria-label": "思维导图画布",
	"import-modal.note-name.name": "笔记名称",
	"import-modal.note-name.description": "不会修改源文件；导入会创建一个新笔记。",
	"import-modal.note-name.aria-label": "导入的笔记名称",
	"import-modal.cancel.aria-label": "取消导入思维导图",
	"import-modal.cancel.title": "取消导入思维导图",
	"import-modal.confirm.aria-label": "导入思维导图",
	"import-modal.confirm.title": "导入思维导图",
	"import-modal.central-topic": "中心主题：{topic}",
	"import-modal.topics-found":
		"找到 {count} 个主题。中心主题会作为笔记名称；其余 {attachedCount} 个关联主题会转换为嵌套 Markdown 列表。",
	"import-modal.large-map-warning":
		"此导入文件包含 {count} 个主题。为保证响应速度，首次打开导图时可能限制可见层级；如有需要可手动显示全部节点。",
	"import-modal.destination": "目标位置：{path}",
	"import-modal.no-losses": "主题文本和层级可在当前已知范围内无损导入。",
	"import-modal.not-preserved": "不会保留",
	"import-modal.import": "导入",
	"import-modal.importing": "正在导入...",
	"import-modal.import-failed": "无法导入思维导图。",
	"import-modal.import-failed-with-reason": "无法导入思维导图：{message}",

	"import-error.unsupported-format": "所选文件不是受支持的思维导图格式。",
	"import-error.invalid-archive": "所选思维导图压缩包无效。",
	"import-error.encrypted-archive": "暂不支持受密码保护的思维导图压缩包。",
	"import-error.unsafe-archive-path": "所选压缩包包含不安全的条目路径。",
	"import-error.duplicate-archive-entry": "所选压缩包包含重复条目。",
	"import-error.unsupported-compression": "所选压缩包使用了不受支持的压缩方式。",
	"import-error.missing-content": "所选思维导图文件不包含可读取的导图内容。",
	"import-error.invalid-json": "所选思维导图 JSON 无效。",
	"import-error.invalid-xml": "所选思维导图 XML 无效。",
	"import-error.unsafe-xml": "所选思维导图 XML 不安全。",
	"import-error.limit-exceeded": "所选思维导图文件超过导入安全限制。",
	"import-error.empty-workbook": "所选思维导图文件不包含可导入的导图。",

	"import-diagnostic.root-title-sanitized":
		"已调整中心主题以生成安全的 Markdown 文件名；导入前请检查目标名称。",
	"import-diagnostic.root-task-omitted":
		"中心主题会作为 Markdown 文件名，因此不会保留它的任务状态。",
	"import-diagnostic.mindmeister-presentation-omitted":
		"暂不导入 MindMeister 的注释、链接、媒体、位置和视觉样式。",
	"import-diagnostic.mindmanager-presentation-omitted":
		"暂不导入 MindManager 的注释、链接、媒体、关系、标注和视觉样式。",
	"import-diagnostic.xmind-styles-omitted": "未导入 XMind 的样式、主题和布局选择。",
	"import-diagnostic.xmind-detached-topics-omitted":
		"Markdown 没有对应的树关系，因此未导入 XMind 浮动主题。",
	"import-diagnostic.xmind-summaries-omitted":
		"MindBraid 暂不渲染摘要，因此未导入 XMind 摘要主题。",
	"import-diagnostic.xmind-relationships-omitted":
		"MindBraid 暂不支持关系线渲染，因此未导入 XMind 关系。",
	"import-diagnostic.xmind-notes-omitted":
		"MindBraid 的树模型不表示 Markdown 主题正文，因此未导入 XMind 主题注释。",
	"import-diagnostic.xmind-labels-omitted": "未导入 XMind 主题标签。",
	"import-diagnostic.xmind-images-omitted": "未导入 XMind 主题图片和附件。",
	"import-diagnostic.xmind-boundaries-omitted":
		"MindBraid 暂不支持边界渲染，因此未导入 XMind 边界。",
	"import-diagnostic.xmind-markers-omitted":
		"只能保留明确的 XMind 待办或完成标记；其他标记未导入。",
	"import-diagnostic.xmind-manifest-unreadable":
		"无法检查可选的 XMind 清单文件中的加密元数据。",
	"import-diagnostic.unknown": "此导入器可能无法保留源导图中的部分内容。",
	"codeblock.badge": "MindBraid",
	"codeblock.fit": "自适应",
	"codeblock.open-full": "打开完整导图",
	"codeblock.source-missing": "未找到引用的笔记“{source}”。",
	"codeblock.heading-missing": "未在引用笔记中找到标题“{heading}”。",
	"command.open-example-markdown": "打开 Markdown 示例",
	"demo.save": "保存示例到库",
	"demo.save-failed": "无法保存或打开 Markdown 示例。",
	"command.create-from-template": "从场景模板新建思维导图",
	"command.create-new-mind-map": "新建思维导图",
	"empty-tab.create-mind-map": "新建思维导图",
	"new-map.untitled": "未命名思维导图",
	"new-map.branch-1": "主要分支 1",
	"new-map.branch-2": "主要分支 2",
	"template-modal.title": "从场景模板新建思维导图",
	"template-modal.subtitle":
		"选择一个场景模板，生成带推荐布局与视觉样式的 Markdown 思维导图笔记。",
	"template-modal.note-title": "笔记标题",
	"template-modal.note-title-placeholder": "输入笔记标题",
	"template-modal.folder": "目标文件夹",
	"template-modal.folder-placeholder": "仓库根目录（可选，例如 Notes/Projects）",
	"template-modal.destination": "将创建：{path}",
	"template-modal.preview": "初始大纲预览",
	"template-modal.meta": "{layout} · {style} · {palette}",
	"template-modal.create": "创建思维导图",
	"template-modal.creating": "正在创建...",
	"template-modal.cancel": "取消",
	"notice.template-created": "已从模板创建思维导图笔记：{path}",
	"notice.template-create-failed": "无法从模板创建思维导图笔记。",
} as const satisfies Record<keyof typeof OBMIND_OBSIDIAN_EN_MESSAGES, string>;

export const OBMIND_OBSIDIAN_ZH_TW_MESSAGES = {
	"command.open-current-note": "為目前筆記開啟思維導圖",
	"command.import-file": "匯入思維導圖檔案",
	"command.toggle-slideshow": "開始 / 退出演示模式",
	"command.export-map": "匯出思維導圖",
	"command.copy-image": "複製思維導圖圖片到剪貼簿",
	"command.fold-level-1": "摺疊到第 1 層",
	"command.fold-level-2": "摺疊到第 2 層",
	"command.fold-level-3": "摺疊到第 3 層",
	"command.expand-all": "展開所有分支",
	"command.toggle-split-sync": "切換 Markdown 分割游標同步",
	"command.show-shortcuts": "顯示思維導圖快速鍵",
	"command.extract-branch": "將選取分支擷取為獨立筆記",
	"command.toggle-boundary-group": "編組 / 取消編組（分組外框）",
	"command.toggle-branch-summary": "新增 / 移除分支摘要",
	"ribbon.open-current-note": "為目前筆記開啟思維導圖",
	"settings.appearance.name": "外觀",
	"settings.appearance.description":
		"跟隨應用程式外觀，或在思維導圖檢視中強制使用淺色／深色配色。",
	"settings.default-layout.name": "預設佈局",
	"settings.default-layout.description": "選擇新開啟思維導圖使用的佈局引擎。",
	"settings.layout-direction.name": "佈局方向",
	"settings.layout-direction.description":
		"選擇思維導圖分支從文件根節點展開的方向。",
	"settings.spacing.level.name": "層級間距",
	"settings.spacing.level.description": "父主題與子主題層級之間的距離。",
	"settings.spacing.sibling.name": "同級間距",
	"settings.spacing.sibling.description": "同一父主題下相鄰主題之間的距離。",
	"settings.spacing.subtree.name": "分支間距",
	"settings.spacing.subtree.description": "相鄰主題分支之間的額外分隔距離。",
	"settings.spacing.pixels": "{value} px",
	"settings.default-style.name": "預設樣式",
	"settings.default-style.description":
		"選擇主題形狀、排版字體、線條與視覺風格。",
	"settings.default-palette.name": "預設配色方案",
	"settings.default-palette.description": "獨立於思維導圖樣式單獨選擇配色。",
	"settings.task-rollup.name": "任務進度彙總徽章",
	"settings.task-rollup.description":
		"僅在待辦任務的直接上級主題上顯示完成計數與進度環。",
	"notice.persistence-failed": "無法儲存思維導圖簡報資料。",
	"notice.source-unavailable": "來源筆記已不可用。",
	"notice.link-unavailable":
		"僅支援在 MindBraid 中開啟本機 Markdown 連結或雙鏈。",
	"notice.source-open-failed": "無法在 Markdown 編輯器中開啟來源筆記。",
	"notice.import-already-open": "已有一個思維導圖匯入視窗處於開啟狀態。",
	"notice.import-file-too-large":
		"無法讀取思維導圖檔案：所選檔案超過 {limit} 位元組的匯入限制。",
	"notice.import-file-read-failed": "無法讀取思維導圖檔案。",
	"notice.import-commit-in-progress": "另一個思維導圖匯入正在寫入中。",
	"notice.import-open-view-failed":
		"已將 {count} 個主題匯入到 {path}，但無法開啟新檢視。",
	"notice.import-complete": "已將 {count} 個主題匯入到 {path}。",
	"notice.clipboard-required": "請先複製主題或在剪貼簿放入文字後再貼上。",
	"notice.external-paste-empty": "剪貼簿中沒有可貼上的文字或 Markdown。",
	"notice.external-paste-too-large": "剪貼簿內容超出安全貼上限制。",
	"notice.undo-unavailable": "目前沒有可復原的 MindBraid 原始碼編輯。",
	"notice.redo-unavailable": "目前沒有可重做的 MindBraid 原始碼編輯。",
	"notice.branch-extracted": "已將分支擷取到筆記：{path}",
	"notice.branch-extraction-kept-note":
		"分支擷取中斷。請先檢查新筆記 {path}，再嘗試擷取。",
	"history.toggle-branch": "展開/收合分支",
	"history.reveal-topic": "顯示主題",
	"history.expand-all": "展開所有分支",
	"history.collapse-all": "收合所有分支",
	"history.complete-task": "完成任務",
	"history.reopen-task": "重開任務",
	"history.edit-topic": "編輯主題",
	"history.edit-body-note": "編輯關聯正文",
	"history.convert-topic": "轉換主題類型",
	"history.extract-branch": "擷取分支為獨立筆記",
	"history.drop-external-topic": "將拖入連結新增為主題",
	"history.add-child-topic": "新增子主題",
	"history.add-sibling-topic": "新增同級主題",
	"history.move-topic": "移動主題",
	"history.cut-topic": "剪下主題",
	"history.delete-branch": "刪除分支",
	"history.delete-topic": "刪除主題",
	"history.paste-topic": "貼上主題",
	"history.insert-parent-topic": "插入父主題",
	"history.outdent-topic": "提升主題層級",
	"history.replace-presentation": "替換思維導圖簡報設定",
	"history.create-custom-style": "建立自訂思維導圖樣式",
	"history.create-custom-palette": "建立自訂思維導圖配色方案",
	"history.change-presentation": "修改思維導圖簡報設定",
	"history.change-viewport": "變更思維導圖檢視區",
	"import.default-destination-name": "匯入的思維導圖.md",
	"import.file-picker.aria-label": "選擇要匯入的思維導圖檔案",
	"import.file-picker.title": "選擇要匯入的思維導圖檔案",
	"import-modal.title": "匯入思維導圖",
	"import-modal.no-sheets": "無法預覽沒有畫布分頁的匯入活頁簿。",
	"import-modal.sheet.name": "畫布分頁",
	"import-modal.sheet.description": "選擇要轉換為單一 Markdown 筆記的導圖。",
	"import-modal.sheet.aria-label": "思維導圖畫布分頁",
	"import-modal.note-name.name": "筆記名稱",
	"import-modal.note-name.description": "絕不會修改來源檔案；匯入將建立新筆記。",
	"import-modal.note-name.aria-label": "匯入後的筆記名稱",
	"import-modal.cancel.aria-label": "取消匯入思維導圖",
	"import-modal.cancel.title": "取消匯入思維導圖",
	"import-modal.confirm.aria-label": "匯入思維導圖",
	"import-modal.confirm.title": "匯入思維導圖",
	"import-modal.central-topic": "中心主題：{topic}",
	"import-modal.topics-found":
		"共發現 {count} 個主題。中心主題會作為筆記名稱；其餘 {attachedCount} 個附屬主題會轉換為巢狀 Markdown 清單。",
	"import-modal.large-map-warning":
		"此次匯入包含 {count} 個主題。首次開啟思維導圖檢視時可能會限制顯示層級以確保流暢效能；需要時可手動顯示全部節點。",
	"import-modal.destination": "目標路徑：{path}",
	"import-modal.no-losses": "可無已知損耗地匯入主題文字與層級結構。",
	"import-modal.not-preserved": "以下內容不會保留",
	"import-modal.import": "匯入",
	"import-modal.importing": "正在匯入...",
	"import-modal.import-failed": "無法匯入思維導圖。",
	"import-modal.import-failed-with-reason": "無法匯入思維導圖：{message}",
	"import-error.unsupported-format": "所選檔案不是支援的思維導圖格式。",
	"import-error.invalid-archive": "所選的思維導圖封存檔案無效。",
	"import-error.encrypted-archive": "不支援受密碼保護的思維導圖封存檔案。",
	"import-error.unsafe-archive-path": "所選封存檔案包含不安全的項目路徑。",
	"import-error.duplicate-archive-entry": "所選封存檔案包含重複項目。",
	"import-error.unsupported-compression": "所選封存檔案使用了不支援的壓縮方式。",
	"import-error.missing-content": "所選思維導圖檔案中沒有可讀取的導圖內容。",
	"import-error.invalid-json": "所選思維導圖中的 JSON 無效。",
	"import-error.invalid-xml": "所選思維導圖中的 XML 無效。",
	"import-error.unsafe-xml": "所選思維導圖中的 XML 不安全。",
	"import-error.limit-exceeded": "所選思維導圖檔案超出匯入安全限制。",
	"import-error.empty-workbook": "所選思維導圖檔案中沒有可匯入的導圖。",
	"import-diagnostic.root-title-sanitized":
		"已調整中心主題以產生安全的 Markdown 檔名；匯入前請檢查目標名稱。",
	"import-diagnostic.root-task-omitted":
		"中心主題會作為 Markdown 檔名，因此不會保留它的任務狀態。",
	"import-diagnostic.mindmeister-presentation-omitted":
		"暫不匯入 MindMeister 的註釋、連結、媒體、位置與視覺樣式。",
	"import-diagnostic.mindmanager-presentation-omitted":
		"暫不匯入 MindManager 的註釋、連結、媒體、關係、標註與視覺樣式。",
	"import-diagnostic.xmind-styles-omitted": "未匯入 XMind 的樣式、主題與佈局選擇。",
	"import-diagnostic.xmind-detached-topics-omitted":
		"Markdown 沒有對應的樹關係，因此未匯入 XMind 浮動主題。",
	"import-diagnostic.xmind-summaries-omitted":
		"MindBraid 暫不算繪摘要，因此未匯入 XMind 摘要主題。",
	"import-diagnostic.xmind-relationships-omitted":
		"MindBraid 暫不支援關係線算繪，因此未匯入 XMind 關係。",
	"import-diagnostic.xmind-notes-omitted":
		"MindBraid 的樹模型不表示 Markdown 主題正文，因此未匯入 XMind 主題註釋。",
	"import-diagnostic.xmind-labels-omitted": "未匯入 XMind 主題標籤。",
	"import-diagnostic.xmind-images-omitted": "未匯入 XMind 主題圖片與附件。",
	"import-diagnostic.xmind-boundaries-omitted":
		"MindBraid 暫不支援邊界算繪，因此未匯入 XMind 邊界。",
	"import-diagnostic.xmind-markers-omitted":
		"只能保留明確的 XMind 待辦或完成標記；其他標記未匯入。",
	"import-diagnostic.xmind-manifest-unreadable":
		"無法檢查可選的 XMind 清單檔案中的加密中繼資料。",
	"import-diagnostic.unknown": "此匯入器可能無法保留來源導圖中的部分內容。",
	"codeblock.badge": "MindBraid",
	"codeblock.fit": "自適應",
	"codeblock.open-full": "開啟完整導圖",
	"codeblock.source-missing": "找不到引用的筆記「{source}」。",
	"codeblock.heading-missing": "在引用筆記中找不到標題「{heading}」。",
	"command.open-example-markdown": "開啟 Markdown 範例",
	"demo.save": "儲存範例至保存庫",
	"demo.save-failed": "無法儲存或開啟 Markdown 範例。",
	"command.create-from-template": "從場景範本新建思維導圖",
	"command.create-new-mind-map": "新增思維導圖",
	"empty-tab.create-mind-map": "新增思維導圖",
	"new-map.untitled": "未命名心智圖",
	"new-map.branch-1": "主要分支 1",
	"new-map.branch-2": "主要分支 2",
	"template-modal.title": "從場景範本新建思維導圖",
	"template-modal.subtitle":
		"選擇一個場景範本，產生帶推薦佈局與視覺樣式的 Markdown 思維導圖筆記。",
	"template-modal.note-title": "筆記標題",
	"template-modal.note-title-placeholder": "輸入筆記標題",
	"template-modal.folder": "目標資料夾",
	"template-modal.folder-placeholder": "儲存庫根目錄（可選，例如 Notes/Projects）",
	"template-modal.destination": "將建立：{path}",
	"template-modal.preview": "初始大綱預覽",
	"template-modal.meta": "{layout} · {style} · {palette}",
	"template-modal.create": "建立思維導圖",
	"template-modal.creating": "正在建立...",
	"template-modal.cancel": "取消",
	"notice.template-created": "已從範本建立思維導圖筆記：{path}",
	"notice.template-create-failed": "無法從範本建立思維導圖筆記。",
} as const satisfies Record<keyof typeof OBMIND_OBSIDIAN_EN_MESSAGES, string>;

export const OBMIND_OBSIDIAN_JA_MESSAGES = {
	"command.open-current-note": "現在のノートのマインドマップを開く",
	"command.import-file": "マインドマップファイルをインポート",
	"command.toggle-slideshow": "プレゼンテーションモードを開始 / 終了",
	"command.export-map": "マインドマップをエクスポート",
	"command.copy-image": "マインドマップ画像をクリップボードにコピー",
	"command.fold-level-1": "第 1 階層まで折りたたむ",
	"command.fold-level-2": "第 2 階層まで折りたたむ",
	"command.fold-level-3": "第 3 階層まで折りたたむ",
	"command.expand-all": "すべてのブランチを展開",
	"command.toggle-split-sync": "Markdown 分割エディタのカーソル同期を切り替え",
	"command.show-shortcuts": "マインドマップのショートカットを表示",
	"command.extract-branch": "選択したブランチを新規ノートとして抽出",
	"command.toggle-boundary-group": "選択トピックをグループ化 / 解除（境界枠）",
	"command.toggle-branch-summary": "ブランチ概要を追加 / 削除",
	"ribbon.open-current-note": "現在のノートのマインドマップを開く",
	"settings.appearance.name": "外観",
	"settings.appearance.description":
		"Obsidian に追従するか、マインドマップビューでライト/ダーク配色を固定します。",
	"settings.default-layout.name": "既定のレイアウト",
	"settings.default-layout.description":
		"新しく開くマインドマップで使用するレイアウトエンジンを選択します。",
	"settings.layout-direction.name": "レイアウト方向",
	"settings.layout-direction.description":
		"ドキュメントのルートからブランチが展開される方向を選択します。",
	"settings.spacing.level.name": "階層間隔",
	"settings.spacing.level.description": "親トピックと子トピックの階層間の余白。",
	"settings.spacing.sibling.name": "同階層間隔",
	"settings.spacing.sibling.description": "同じ親の下にある隣接トピック間の余白。",
	"settings.spacing.subtree.name": "サブツリー間隔",
	"settings.spacing.subtree.description": "隣接するトピックブランチ間の追加余白。",
	"settings.spacing.pixels": "{value} px",
	"settings.default-style.name": "既定のスタイル",
	"settings.default-style.description":
		"トピックの形状、タイポグラフィ、線種、質感を選択します。",
	"settings.default-palette.name": "既定の配色スキーム",
	"settings.default-palette.description":
		"スタイルとは独立して配色スキームを選択します。",
	"settings.task-rollup.name": "タスク進捗バッジ",
	"settings.task-rollup.description":
		"タスク項目の直接の親トピックにのみ完了数と進捗リングを表示します。",
	"notice.persistence-failed":
		"マインドマップのプレゼンテーションデータを保存できませんでした。",
	"notice.source-unavailable": "元のノートが利用できません。",
	"notice.link-unavailable":
		"MindBraid で開けるのはローカルの Markdown リンクと Wiki リンクのみです。",
	"notice.source-open-failed":
		"Markdown エディタで元のノートを開けませんでした。",
	"notice.import-already-open":
		"マインドマップのインポートダイアログはすでに開いています。",
	"notice.import-file-too-large":
		"マインドマップファイルを読み込めません：選択したファイルが {limit} バイトのインポート上限を超えています。",
	"notice.import-file-read-failed":
		"マインドマップファイルを読み込めませんでした。",
	"notice.import-commit-in-progress":
		"別のマインドマップインポート処理が書き込み中です。",
	"notice.import-open-view-failed":
		"{count} 件のトピックを {path} にインポートしましたが、新しいビューを開けませんでした。",
	"notice.import-complete": "{count} 件のトピックを {path} にインポートしました。",
	"notice.clipboard-required":
		"貼り付ける前にトピックをコピーするか、クリップボードにテキストを用意してください。",
	"notice.external-paste-empty":
		"クリップボードに貼り付け可能なテキストまたは Markdown がありません。",
	"notice.external-paste-too-large":
		"クリップボードの内容が安全な貼り付け上限を超えています。",
	"notice.undo-unavailable":
		"元に戻せる MindBraid のソース編集履歴はありません。",
	"notice.redo-unavailable":
		"やり直せる MindBraid のソース編集履歴はありません。",
	"notice.branch-extracted": "ブランチを新規ノート {path} に抽出しました。",
	"notice.branch-extraction-kept-note":
		"ブランチの抽出が中断されました。再試行する前に新規ノート {path} を確認してください。",
	"history.toggle-branch": "ブランチの展開/折りたたみ",
	"history.reveal-topic": "トピックを表示",
	"history.expand-all": "すべてのブランチを展開",
	"history.collapse-all": "すべてのブランチを折りたたむ",
	"history.complete-task": "タスクを完了",
	"history.reopen-task": "タスクを再開",
	"history.edit-topic": "トピックを編集",
	"history.edit-body-note": "関連ノートを編集",
	"history.convert-topic": "トピック種別を変換",
	"history.extract-branch": "ブランチをノートへ抽出",
	"history.drop-external-topic": "ドロップしたリンクをトピックとして追加",
	"history.add-child-topic": "子トピックを追加",
	"history.add-sibling-topic": "兄弟トピックを追加",
	"history.move-topic": "トピックを移動",
	"history.cut-topic": "トピックを切り取り",
	"history.delete-branch": "ブランチを削除",
	"history.delete-topic": "トピックを削除",
	"history.paste-topic": "トピックを貼り付け",
	"history.insert-parent-topic": "親トピックを挿入",
	"history.outdent-topic": "トピックを昇格",
	"history.replace-presentation": "マインドマップのプレゼンテーション設定を置換",
	"history.create-custom-style": "カスタムマインドマップスタイルを作成",
	"history.create-custom-palette": "カスタムマインドマップ配色を作成",
	"history.change-presentation": "マインドマップのプレゼンテーション設定を変更",
	"history.change-viewport": "マインドマップの表示領域を変更",
	"import.default-destination-name": "インポートしたマインドマップ.md",
	"import.file-picker.aria-label":
		"インポートするマインドマップファイルを選択",
	"import.file-picker.title": "インポートするマインドマップファイルを選択",
	"import-modal.title": "マインドマップをインポート",
	"import-modal.no-sheets":
		"シートのないインポートブックはプレビューできません。",
	"import-modal.sheet.name": "シート",
	"import-modal.sheet.description":
		"1 つの Markdown ノートに変換するマップを選択してください。",
	"import-modal.sheet.aria-label": "マインドマップシート",
	"import-modal.note-name.name": "ノート名",
	"import-modal.note-name.description":
		"元のファイルは変更されず、新しいノートが作成されます。",
	"import-modal.note-name.aria-label": "インポート後のノート名",
	"import-modal.cancel.aria-label": "マインドマップのインポートをキャンセル",
	"import-modal.cancel.title": "マインドマップのインポートをキャンセル",
	"import-modal.confirm.aria-label": "マインドマップをインポート",
	"import-modal.confirm.title": "マインドマップをインポート",
	"import-modal.central-topic": "中心トピック: {topic}",
	"import-modal.topics-found":
		"{count} 件のトピックが見つかりました。中心トピックはノート名になり、残りの {attachedCount} 件のトピックはネストされた Markdown リストになります。",
	"import-modal.large-map-warning":
		"このインポートには {count} 件のトピックが含まれています。初回のマインドマップ表示では応答性維持のため表示階層を制限する場合がありますが、必要に応じて全ノードを表示できます。",
	"import-modal.destination": "保存先: {path}",
	"import-modal.no-losses":
		"既知の欠落なくトピックのテキストと階層構造をインポートできます。",
	"import-modal.not-preserved": "保持されない要素",
	"import-modal.import": "インポート",
	"import-modal.importing": "インポート中...",
	"import-modal.import-failed": "マインドマップをインポートできませんでした。",
	"import-modal.import-failed-with-reason":
		"マインドマップをインポートできませんでした: {message}",
	"import-error.unsupported-format":
		"選択したファイルはサポートされているマインドマップ形式ではありません。",
	"import-error.invalid-archive":
		"選択したマインドマップアーカイブは無効です。",
	"import-error.encrypted-archive":
		"パスワードで保護されたマインドマップアーカイブには対応していません。",
	"import-error.unsafe-archive-path":
		"選択したアーカイブに安全でないエントリパスが含まれています。",
	"import-error.duplicate-archive-entry":
		"選択したアーカイブに重複するエントリが含まれています。",
	"import-error.unsupported-compression":
		"選択したアーカイブではサポートされていない圧縮方式が使われています。",
	"import-error.missing-content":
		"選択したマインドマップファイルに読み取り可能なマップ内容がありません。",
	"import-error.invalid-json": "選択したマインドマップの JSON が無効です。",
	"import-error.invalid-xml": "選択したマインドマップの XML が無効です。",
	"import-error.unsafe-xml": "選択したマインドマップの XML が安全ではありません。",
	"import-error.limit-exceeded":
		"選択したマインドマップファイルがインポートの安全上限を超えています。",
	"import-error.empty-workbook":
		"選択したマインドマップファイルにインポート可能なマップがありません。",
	"import-diagnostic.root-title-sanitized":
		"安全な Markdown ファイル名にするため中心トピック名を調整しました。インポート前に保存先名を確認してください。",
	"import-diagnostic.root-task-omitted":
		"中心トピックは Markdown ファイル名になるため、そのタスク状態は保持されません。",
	"import-diagnostic.mindmeister-presentation-omitted":
		"MindMeister のノート、リンク、メディア、位置、および視覚スタイルはまだインポートされません。",
	"import-diagnostic.mindmanager-presentation-omitted":
		"MindManager のノート、リンク、メディア、関連線、コールアウト、および視覚スタイルはまだインポートされません。",
	"import-diagnostic.xmind-styles-omitted":
		"XMind のスタイル、テーマ、およびレイアウト選択はインポートされませんでした。",
	"import-diagnostic.xmind-detached-topics-omitted":
		"Markdown には対応するツリー関係がないため、XMind のフローティングトピックはインポートされませんでした。",
	"import-diagnostic.xmind-summaries-omitted":
		"サマリーは現在 MindBraid で描画対象外のため、XMind のサマリートピックはインポートされませんでした。",
	"import-diagnostic.xmind-relationships-omitted":
		"関連線描画が利用できないため、XMind の関連線はインポートされませんでした。",
	"import-diagnostic.xmind-notes-omitted":
		"MindBraid のツリーモデルでは Markdown 本文ノートを表現しないため、XMind トピックのノートはインポートされませんでした。",
	"import-diagnostic.xmind-labels-omitted":
		"XMind トピックのラベルはインポートされませんでした。",
	"import-diagnostic.xmind-images-omitted":
		"XMind トピックの画像と添付ファイルはインポートされませんでした。",
	"import-diagnostic.xmind-boundaries-omitted":
		"境界枠描画が利用できないため、XMind の境界枠はインポートされませんでした。",
	"import-diagnostic.xmind-markers-omitted":
		"明確な XMind の開始/完了タスクマーカーのみ保持され、その他のマーカーは除外されました。",
	"import-diagnostic.xmind-manifest-unreadable":
		"暗号化メタデータ確認用のオプション XMind マニフェストを読み取れませんでした。",
	"import-diagnostic.unknown":
		"元のマップの一部がこのインポーターで保持されない場合があります。",
	"codeblock.badge": "MindBraid",
	"codeblock.fit": "全体表示",
	"codeblock.open-full": "完全なマップを開く",
	"codeblock.source-missing": "参照先のノート「{source}」が見つかりません。",
	"codeblock.heading-missing":
		"参照先のノート内に見出し「{heading}」が見つかりません。",
	"command.open-example-markdown": "Markdown のサンプルを開く",
	"demo.save": "サンプルを保管庫に保存",
	"demo.save-failed": "Markdown のサンプルを保存または開けませんでした。",
	"command.create-from-template": "シナリオテンプレートからマインドマップを作成",
	"command.create-new-mind-map": "新しいマインドマップを作成",
	"empty-tab.create-mind-map": "新しいマインドマップを作成",
	"new-map.untitled": "無題のマインドマップ",
	"new-map.branch-1": "メイントピック 1",
	"new-map.branch-2": "メイントピック 2",
	"template-modal.title": "シナリオテンプレートからマインドマップを作成",
	"template-modal.subtitle":
		"シナリオプリセットを選択し、最適なレイアウトとスタイル付きの Markdown ノートを生成します。",
	"template-modal.note-title": "ノートタイトル",
	"template-modal.note-title-placeholder": "ノートタイトルを入力",
	"template-modal.folder": "保存先フォルダ",
	"template-modal.folder-placeholder": "Vault ルート（任意、例: Notes/Projects）",
	"template-modal.destination": "作成先: {path}",
	"template-modal.preview": "初期アウトラインプレビュー",
	"template-modal.meta": "{layout} · {style} · {palette}",
	"template-modal.create": "マインドマップを作成",
	"template-modal.creating": "作成中...",
	"template-modal.cancel": "キャンセル",
	"notice.template-created": "テンプレートからマインドマップノートを作成しました: {path}",
	"notice.template-create-failed":
		"テンプレートからマインドマップノートを作成できませんでした。",
} as const satisfies Record<keyof typeof OBMIND_OBSIDIAN_EN_MESSAGES, string>;
