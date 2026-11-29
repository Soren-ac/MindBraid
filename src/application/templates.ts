import type { LayoutDirection } from "../core/model";
import {
	DEFAULT_OBMIND_LANGUAGE,
	normalizeObMindLanguage,
	type ObMindLanguage,
} from "../i18n/i18n";
import { createDefaultMindMapLayoutSpec } from "../presentation/presentation";
import type { DocumentAnnotationRecord } from "./persistence/annotations";

export type MindMapTemplateId =
	| "fishbone-retrospective"
	| "product-roadmap"
	| "org-chart"
	| "reading-notes"
	| "decision-matrix"
	| "radial-brainstorm";

export const MIND_MAP_SCENARIO_TEMPLATE_IDS = Object.freeze([
	"fishbone-retrospective",
	"product-roadmap",
	"org-chart",
	"reading-notes",
	"decision-matrix",
	"radial-brainstorm",
] as const satisfies readonly MindMapTemplateId[]);

export interface ResolvedMindMapScenarioTemplate {
	readonly id: MindMapTemplateId;
	readonly name: string;
	readonly description: string;
	readonly defaultNoteTitle: string;
	readonly markdown: string;
	readonly layoutEngineId: string;
	readonly orientation: LayoutDirection;
	readonly styleId: string;
	readonly paletteId: string;
}

interface TemplateLocalizedContent {
	readonly name: string;
	readonly description: string;
	readonly defaultNoteTitle: string;
	readonly markdown: string;
}

interface ScenarioTemplateSpec {
	readonly id: MindMapTemplateId;
	readonly layoutEngineId: string;
	readonly orientation: LayoutDirection;
	readonly styleId: string;
	readonly paletteId: string;
	readonly locales: Readonly<Record<ObMindLanguage, TemplateLocalizedContent>>;
}

const SCENARIO_TEMPLATES: readonly ScenarioTemplateSpec[] = [
	{
		id: "fishbone-retrospective",
		layoutEngineId: "fishbone",
		orientation: "left-to-right",
		styleId: "pencil-sketch",
		paletteId: "retro-autumn",
		locales: {
			"zh-CN": {
				name: "鱼骨图复盘分析",
				description: "从人、流程、工具与环境四个维度拆解根因并跟进改进行动。",
				defaultNoteTitle: "项目复盘根因分析",
				markdown: [
					"## 人员与协作",
					"- 跨团队职责边界不够清晰",
					"- 关键评审缺少决策负责人",
					"- [ ] 明确需求上线前双人走查机制",
					"",
					"## 流程与规范",
					"- 变更范围在开发中途频繁扩充",
					"- 缺少发布前回归检查清单",
					"- [ ] 建立冻结窗口与发布 Gate 检查",
					"",
					"## 工具与自动化",
					"- 集成测试覆盖率不足导致人工漏测",
					"- 监控告警阈值未贴合峰值流量",
					"- [ ] 补齐核心链路自动化冒烟测试",
					"",
					"## 环境与外部依赖",
					"- 测试环境数据与线上分布存在偏差",
					"- 上游接口文档更新存在滞后",
					"- [ ] 建立周度联调与契约同步机制",
				].join("\n"),
			},
			"zh-TW": {
				name: "魚骨圖復盤分析",
				description: "從人員、流程、工具與環境四個維度拆解根因並追蹤改進行動。",
				defaultNoteTitle: "專案復盤根因分析",
				markdown: [
					"## 人員與協作",
					"- 跨團隊職責邊界不夠清晰",
					"- 關鍵評審缺少最終拍板負責人",
					"- [ ] 明確需求上線前雙人覆核機制",
					"",
					"## 流程與規範",
					"- 變更範圍在開發途中頻繁擴充",
					"- 缺少發佈前回歸檢查清單",
					"- [ ] 建立凍結視窗與發佈 Gate 檢查",
					"",
					"## 工具與自動化",
					"- 整合測試覆蓋率不足導致人工漏測",
					"- 監控告警閾值未貼合尖峰流量",
					"- [ ] 補齊核心路徑自動化冒煙測試",
					"",
					"## 環境與外部相依",
					"- 測試環境資料與正式環境分佈存在偏差",
					"- 上游介面文件更新存在滯後",
					"- [ ] 建立每週聯調與契約同步機制",
				].join("\n"),
			},
			en: {
				name: "Fishbone Retrospective",
				description:
					"Analyze root causes across People, Process, Tooling, and Environment with follow-up actions.",
				defaultNoteTitle: "Incident Root Cause Analysis",
				markdown: [
					"## People & Alignment",
					"- Ownership boundaries across teams were ambiguous",
					"- Key design reviews lacked a final sign-off owner",
					"- [ ] Assign explicit pre-release review pairs",
					"",
					"## Process & Safeguards",
					"- Scope expanded mid-sprint without risk reassessment",
					"- No standardized pre-flight release checklist",
					"- [ ] Enforce scope freeze and release gate checks",
					"",
					"## Tooling & Automation",
					"- Integration tests missed regression edge cases",
					"- Alert thresholds lagged behind peak traffic shifts",
					"- [ ] Automate critical-path smoke verification",
					"",
					"## Environment & Dependencies",
					"- Staging dataset diverged from production load",
					"- Upstream API contract changes lacked advance notice",
					"- [ ] Schedule weekly contract sync & seed refresh",
				].join("\n"),
			},
			ja: {
				name: "フィッシュボーン振り返り分析",
				description: "人・プロセス・ツール・環境の4軸から根本原因を分解し改善アクションを追跡します。",
				defaultNoteTitle: "インシデント根本原因分析",
				markdown: [
					"## 人と体制",
					"- チーム間の責任境界が曖昧だった",
					"- 設計レビューに最終承認オーナーが不在だった",
					"- [ ] リリース前のペアレビュー担当を明文化する",
					"",
					"## プロセスと統制",
					"- 開発途中でリスク再評価なしにスコープが拡大した",
					"- 標準化されたリリース前チェックリストがなかった",
					"- [ ] フリーズ期間とリリースゲート点検を徹底する",
					"",
					"## ツールと自動化",
					"- 結合テストが回帰の境界ケースを網羅できていなかった",
					"- アラート閾値がピークトラフィック変化に追従していなかった",
					"- [ ] 主要導線のスモークテストを自動化する",
					"",
					"## 環境と外部依存",
					"- ステージングデータが本番負荷と乖離していた",
					"- 上流 API 仕様変更の事前通知が遅延していた",
					"- [ ] 週次の契約同期とシード更新を実施する",
				].join("\n"),
			},
		},
	},
	{
		id: "product-roadmap",
		layoutEngineId: "timeline",
		orientation: "left-to-right",
		styleId: "colorful",
		paletteId: "colorful",
		locales: {
			"zh-CN": {
				name: "产品季度路线图",
				description: "按 Q1–Q4 阶段规划核心目标、里程碑交付与阶段验收集。",
				defaultNoteTitle: "2026 产品路线图",
				markdown: [
					"## Q1 夯实基础与体验",
					"- [x] 完成核心架构重构与性能基线",
					"- [ ] 发布新版工作区与快捷键体系",
					"- [ ] 关键路径首屏耗时降低 30%",
					"",
					"## Q2 效率工具与协作",
					"- [ ] 上线场景模板库与智能筛选",
					"- [ ] 支持多格式高质量导出（SVG/PDF/HTML）",
					"- [ ] 建立用户反馈闭环看板",
					"",
					"## Q3 生态集成与扩展",
					"- [ ] 深度联动双链笔记与嵌入视图",
					"- [ ] 推出自动化工作流插件接口",
					"- [ ] 完善多语言本地化覆盖",
					"",
					"## Q4 规模化与商业化",
					"- [ ] 企业级团队模板与规范套件",
					"- [ ] 年度复盘与次年规划校准",
				].join("\n"),
			},
			"zh-TW": {
				name: "產品季度路線圖",
				description: "依 Q1–Q4 階段規劃核心目標、里程碑交付與階段驗收項目。",
				defaultNoteTitle: "2026 產品路線圖",
				markdown: [
					"## Q1 穩固基礎與體驗",
					"- [x] 完成核心架構重構與效能基線",
					"- [ ] 發佈新版工作區與快速鍵體系",
					"- [ ] 關鍵路徑首屏載入耗時降低 30%",
					"",
					"## Q2 效率工具與協作",
					"- [ ] 上線場景範本庫與智慧篩選",
					"- [ ] 支援多格式高畫質匯出（SVG/PDF/HTML）",
					"- [ ] 建立使用者回饋閉環看板",
					"",
					"## Q3 生態整合與擴充",
					"- [ ] 深度聯動雙鏈筆記與內嵌檢視",
					"- [ ] 推出自動化工作流擴充介面",
					"- [ ] 完善多語言在地化覆蓋",
					"",
					"## Q4 規模化與精緻打磨",
					"- [ ] 團隊級範本與規範套件",
					"- [ ] 年度復盤與次年規劃校準",
				].join("\n"),
			},
			en: {
				name: "Product Roadmap",
				description:
					"Plan Q1–Q4 milestones, deliverables, and readiness checkpoints along a timeline.",
				defaultNoteTitle: "2026 Product Roadmap",
				markdown: [
					"## Q1 Core Foundation",
					"- [x] Complete architecture cleanup & performance baseline",
					"- [ ] Ship refreshed workspace & keyboard shortcuts",
					"- [ ] Cut initial render latency by 30%",
					"",
					"## Q2 Workflow Velocity",
					"- [ ] Launch scenario templates & instant focus filters",
					"- [ ] Deliver high-fidelity SVG, PDF, and HTML exports",
					"- [ ] Establish closed-loop user feedback triage",
					"",
					"## Q3 Ecosystem & Integrations",
					"- [ ] Deepen note transclusion & embed workflows",
					"- [ ] Open extension hooks for custom layouts",
					"- [ ] Expand multi-language localization coverage",
					"",
					"## Q4 Scale & Polish",
					"- [ ] Release team playbook kits & audit tooling",
					"- [ ] Run annual retrospective & next-year planning",
				].join("\n"),
			},
			ja: {
				name: "製品四半期ロードマップ",
				description: "Q1〜Q4 のマイルストーン、成果物、リリース確認項目を時系列で計画します。",
				defaultNoteTitle: "2026 製品ロードマップ",
				markdown: [
					"## Q1 コア基盤の強化",
					"- [x] コア設計の整理と性能ベースライン確立",
					"- [ ] 刷新されたワークスペースとショートカット体系を公開",
					"- [ ] 初回描画レイテンシを 30% 削減",
					"",
					"## Q2 ワークフロー高速化",
					"- [ ] シナリオテンプレートと即時フォーカス絞り込みを公開",
					"- [ ] 高精度な SVG / PDF / HTML エクスポートを提供",
					"- [ ] ユーザーフィードバックのトリアージ循環を構築",
					"",
					"## Q3 エコシステム連携",
					"- [ ] ノート埋め込みとトランスクルージョン連携を深化",
					"- [ ] カスタムレイアウト向けの拡張フックを公開",
					"- [ ] 多言語ローカライズ対応を拡大",
					"",
					"## Q4 拡張と品質向上",
					"- [ ] チーム向けプレイブック・監査ツールを提供",
					"- [ ] 年次振り返りと翌年計画の策定",
				].join("\n"),
			},
		},
	},
	{
		id: "org-chart",
		layoutEngineId: "org-chart",
		orientation: "left-to-right",
		styleId: "atlas-cards",
		paletteId: "coastal-ink",
		locales: {
			"zh-CN": {
				name: "组织架构与职能图",
				description: "自上而下梳理部门分工、核心小组与职责边界。",
				defaultNoteTitle: "研发组织架构规划",
				markdown: [
					"## 产品管理部",
					"- 核心体验组",
					"  - 交互设计与用户研究",
					"  - 增长与留存分析",
					"- 平台能力组",
					"  - 权限与数据治理",
					"",
					"## 工程研发部",
					"- 前端与可视化引擎",
					"- 服务端与数据基础设施",
					"- 效能工程与质量保障",
					"",
					"## 设计与品牌部",
					"- 设计系统规范",
					"- 内容传播与视觉规范",
					"",
					"## 运营与客户成功部",
					"- 社区运营与内容共建",
					"- 重点客户技术支持",
				].join("\n"),
			},
			"zh-TW": {
				name: "組織架構與職能圖",
				description: "由上而下梳理部門分工、核心小組與職責邊界。",
				defaultNoteTitle: "研發組織架構規劃",
				markdown: [
					"## 產品管理部",
					"- 核心體驗組",
					"  - 互動設計與使用者研究",
					"  - 成長與留存分析",
					"- 平台能力組",
					"  - 權限與資料治理",
					"",
					"## 工程研發部",
					"- 前端與視覺化引擎",
					"- 後端與資料基礎設施",
					"- 開發效能與品質保證",
					"",
					"## 設計與品牌部",
					"- 跨平台設計系統規範",
					"- 文件撰寫與品牌視覺識別",
					"",
					"## 營運與客戶成功部",
					"- 社群營運與知識賦能",
					"- 重點客戶技術支援",
				].join("\n"),
			},
			en: {
				name: "Organization Chart",
				description:
					"Structure departments, sub-teams, and functional ownership in a top-down hierarchy.",
				defaultNoteTitle: "Engineering & Product Org Chart",
				markdown: [
					"## Product Management",
					"- Core Experience Team",
					"  - Interaction design & user research",
					"  - Activation & retention analytics",
					"- Platform Capabilities",
					"  - Governance & workspace workflows",
					"",
					"## Engineering",
					"- Visualization & Canvas Engine",
					"- Sync & Storage Infrastructure",
					"- Developer Productivity & QA",
					"",
					"## Design & Brand",
					"- Cross-platform Design System",
					"- Documentation & Visual Identity",
					"",
					"## Operations & Customer Success",
					"- Community & Enablement",
					"- Solutions Engineering & Support",
				].join("\n"),
			},
			ja: {
				name: "組織図と役割設計",
				description: "部門、サブチーム、役割分担をトップダウン階層で整理します。",
				defaultNoteTitle: "開発・プロダクト組織図",
				markdown: [
					"## プロダクトマネジメント部",
					"- コア体験チーム",
					"  - インタラクション設計・ユーザーリサーチ",
					"  - 定着・リテンション分析",
					"- プラットフォーム基盤チーム",
					"  - ガバナンスとワークフロー設計",
					"",
					"## エンジニアリング部",
					"- 可視化・キャンバスエンジン",
					"- 同期・ストレージ基盤",
					"- 開発生産性・品質保証",
					"",
					"## デザイン・ブランド部",
					"- デザインシステム標準化",
					"- ドキュメント・ビジュアルアイデンティティ",
					"",
					"## オペレーション・カスタマーサクセス部",
					"- コミュニティ運営とイネーブルメント",
					"- ソリューション支援・テクニカルサポート",
				].join("\n"),
			},
		},
	},
	{
		id: "reading-notes",
		layoutEngineId: "bilateral-tree",
		orientation: "left-to-right",
		styleId: "editorial-serif",
		paletteId: "song-celadon",
		locales: {
			"zh-CN": {
				name: "深度读书笔记",
				description: "围绕核心命题、关键论据、经典案例与行动启发沉淀阅读收获。",
				defaultNoteTitle: "读书笔记模板",
				markdown: [
					"## 核心命题",
					"- 作者试图回答的关键问题是什么？",
					"- 全书最浓缩的一句话结论",
					"",
					"## 关键论据与框架",
					"> 在此处摘录最触动你的原文金句，便于点击节点便签回看上下文。",
					"- 论点一：底层规律与判断标准",
					"- 论点二：常见误区与反直觉洞察",
					"",
					"## 经典案例拆解",
					"- 案例 A：背景、关键决策与结果",
					"- 案例 B：可迁移的方法论",
					"",
					"## 反思与实践清单",
					"- 与我现有认知冲突的地方",
					"- [ ] 本周内可落地的一个微习惯或实验",
				].join("\n"),
			},
			"zh-TW": {
				name: "深度讀書筆記",
				description: "圍繞核心命題、關鍵論據、經典案例與行動啟發沉澱閱讀收穫。",
				defaultNoteTitle: "讀書筆記範本",
				markdown: [
					"## 核心命題",
					"- 作者試圖回答的關鍵問題是什麼？",
					"- 全書最濃縮的一句話結論",
					"",
					"## 關鍵論據與框架",
					"> 在此處摘錄最觸動你的原文金句，方便點擊節點便籤回看脈絡。",
					"- 論點一：底層規律與判斷標準",
					"- 論點二：常見誤區與反直覺洞察",
					"",
					"## 經典案例拆解",
					"- 案例 A：背景、關鍵決策與結果",
					"- 案例 B：可遷移的方法論",
					"",
					"## 反思與實踐清單",
					"- 與我現有認知衝突之處",
					"- [ ] 本週內可落地的一個微習慣或實驗",
				].join("\n"),
			},
			en: {
				name: "Reading Notes",
				description:
					"Capture core thesis, supporting arguments with source quotes, case studies, and takeaways.",
				defaultNoteTitle: "Book Notes & Synthesis",
				markdown: [
					"## Core Thesis",
					"- What central question does the author set out to answer?",
					"- One-sentence synthesis of the main argument",
					"",
					"## Key Arguments",
					"> Capture a memorable direct quote here so it renders inside the node note popover.",
					"- Pillar 1: Foundational mental model",
					"- Pillar 2: Counter-intuitive trade-offs",
					"",
					"## Case Studies",
					"- Example A: Context, decision, and outcome",
					"- Example B: Transferable pattern",
					"",
					"## Reflections & Actions",
					"- Where does this challenge my current assumptions?",
					"- [ ] Run one concrete experiment this week",
				].join("\n"),
			},
			ja: {
				name: "読書ノート整理",
				description: "中心命題、主要な論拠と引用、事例、実践アクションをバランスよく構造化します。",
				defaultNoteTitle: "読書ノート・知見整理",
				markdown: [
					"## 中心命題",
					"- 著者が最も答えたかった問いは何か？",
					"- 本書全体の結論を一文で要約",
					"",
					"## 主要な論拠とフレームワーク",
					"> 印象に残った一節をここに引用すると、ノードの関連ノートポップオーバーからすぐ参照できます。",
					"- 論点 1：根底にある思考モデル",
					"- 論点 2：直感に反するトレードオフ",
					"",
					"## ケーススタディ分析",
					"- 事例 A：背景・重要な意思決定・結果",
					"- 事例 B：他領域へ転用できるパターン",
					"",
					"## 振り返りと実践リスト",
					"- 自分の既存の前提と衝突した点",
					"- [ ] 今週試してみる小さな実験を 1 つ実行する",
				].join("\n"),
			},
		},
	},
	{
		id: "decision-matrix",
		layoutEngineId: "matrix",
		orientation: "left-to-right",
		styleId: "sticky-studio",
		paletteId: "studio-pastel",
		locales: {
			"zh-CN": {
				name: "四象限决策矩阵",
				description: "按收益影响与投入成本评估待办事项，快速对齐优先级。",
				defaultNoteTitle: "优先级评估决策矩阵",
				markdown: [
					"## 高价值 · 低投入（优先速赢）",
					"- [ ] 修复高频路径上的体验卡点",
					"- [ ] 补充一键快捷键提示与引导",
					"",
					"## 高价值 · 高投入（战略重点）",
					"- [ ] 建设多维度数据可视化能力",
					"- [ ] 推进核心引擎模块化升级",
					"",
					"## 低价值 · 低投入（顺手优化）",
					"- 统一细节文案与标点规范",
					"- 整理内部归档目录结构",
					"",
					"## 低价值 · 高投入（暂缓 / 舍弃）",
					"- 低频边缘场景的定制配置",
					"- 过早优化非瓶颈模块",
				].join("\n"),
			},
			"zh-TW": {
				name: "四象限決策矩陣",
				description: "依影響收益與投入成本評估待辦事項，快速對齊優先級。",
				defaultNoteTitle: "優先級評估決策矩陣",
				markdown: [
					"## 高價值 · 低投入（優先速贏）",
					"- [ ] 修復高頻路徑上的體驗卡點",
					"- [ ] 補充一鍵快速鍵提示與引導",
					"",
					"## 高價值 · 高投入（戰略重點）",
					"- [ ] 建設多維度資料視覺化能力",
					"- [ ] 推進核心引擎模組化升級",
					"",
					"## 低價值 · 低投入（順手優化）",
					"- 統一細節文案與標點規範",
					"- 整理內部歸檔目錄結構",
					"",
					"## 低價值 · 高投入（暫緩 / 捨棄）",
					"- 低頻邊緣場景的客製設定",
					"- 過早最佳化非瓶頸模組",
				].join("\n"),
			},
			en: {
				name: "Decision Matrix",
				description:
					"Evaluate initiatives across 4 quadrants of Impact vs. Effort to align priorities quickly.",
				defaultNoteTitle: "Priority Decision Matrix",
				markdown: [
					"## High Impact · Low Effort (Quick Wins)",
					"- [ ] Smooth out friction on high-frequency user paths",
					"- [ ] Surface discoverable keyboard shortcut hints",
					"",
					"## High Impact · High Effort (Strategic Bets)",
					"- [ ] Build next-generation visualization capabilities",
					"- [ ] Modularize core runtime pipelines",
					"",
					"## Low Impact · Low Effort (Fill-ins)",
					"- Polish minor copy & micro-interactions",
					"- Tidy archived documentation folders",
					"",
					"## Low Impact · High Effort (Defer / Drop)",
					"- Custom knobs for rare edge workflows",
					"- Premature optimization of cold code paths",
				].join("\n"),
			},
			ja: {
				name: "四象限意思決定マトリクス",
				description: "効果と工数の 4 象限で施策を評価し、優先順位を素早く合意します。",
				defaultNoteTitle: "優先度評価マトリクス",
				markdown: [
					"## 高効果・低工数（クイックウィン）",
					"- [ ] 利用頻度の高い導線の摩擦を解消する",
					"- [ ] ショートカットのヒントを分かりやすく表示する",
					"",
					"## 高効果・高工数（戦略的投資）",
					"- [ ] 次世代の可視化機能を構築する",
					"- [ ] コアランタイム基盤をモジュール化する",
					"",
					"## 低効果・低工数（すき間改善）",
					"- 細部の文言とマイクロインタラクションを整える",
					"- アーカイブフォルダ構成を整理する",
					"",
					"## 低効果・高工数（保留 / 見送り）",
					"- 希少なエッジケース向けの個別設定",
					"- ボトルネックでない箇所の早すぎる最適化",
				].join("\n"),
			},
		},
	},
	{
		id: "radial-brainstorm",
		layoutEngineId: "radial",
		orientation: "left-to-right",
		styleId: "chromatic-type",
		paletteId: "morandi-mint",
		locales: {
			"zh-CN": {
				name: "放射状头脑风暴",
				description: "从中心议题向四周发散目标人群、场景、方案、渠道与指标。",
				defaultNoteTitle: "新功能创意发散",
				markdown: [
					"## 目标人群",
					"- 重度知识管理研究者",
					"- 需要高频汇报的团队负责人",
					"",
					"## 典型使用场景",
					"- 会前快速梳理议程脉络",
					"- 复盘与跨部门方案对齐",
					"",
					"## 核心功能构想",
					"- 多种专业布局一键切换",
					"- 笔记正文与导图双向联动",
					"",
					"## 传播与分发渠道",
					"- 交互式 HTML 只读分享页",
					"- 嵌入式代码块文档呈现",
					"",
					"## 成功验证指标",
					"- 周活跃创建导图数",
					"- 模板复用率与留存表现",
				].join("\n"),
			},
			"zh-TW": {
				name: "放射狀腦力激盪",
				description: "從中心議題向四周發散目標受眾、情境、方案、管道與指標。",
				defaultNoteTitle: "新功能創意發散",
				markdown: [
					"## 目標受眾",
					"- 深度知識管理研究者",
					"- 需要高頻匯報的團隊負責人",
					"",
					"## 典型使用情境",
					"- 會前快速梳理議程脈絡",
					"- 復盤與跨部門方案對齊",
					"",
					"## 核心功能構想",
					"- 多種專業佈局一鍵切換",
					"- 筆記正文與導圖雙向聯動",
					"",
					"## 傳播與分發管道",
					"- 互動式 HTML 唯讀分享頁",
					"- 內嵌式程式碼區塊文件呈現",
					"",
					"## 成功驗證指標",
					"- 週活躍建立導圖數",
					"- 範本複用率與留存表現",
				].join("\n"),
			},
			en: {
				name: "Radial Brainstorm",
				description:
					"Radiate outward from a central theme across Audience, Scenarios, Ideas, Channels, and Metrics.",
				defaultNoteTitle: "Feature Ideation Brainstorm",
				markdown: [
					"## Target Audience",
					"- Deep researchers & knowledge architects",
					"- Team leads preparing strategy reviews",
					"",
					"## Key Scenarios",
					"- Pre-meeting agenda framing",
					"- Cross-team retrospective workshops",
					"",
					"## Core Capabilities",
					"- Seamless layout switching per context",
					"- Live two-way Markdown synchronization",
					"",
					"## Distribution Channels",
					"- Self-contained interactive HTML exports",
					"- Embedded code blocks inside project docs",
					"",
					"## Success Metrics",
					"- Weekly active mind-map sessions",
					"- Template adoption & workflow retention",
				].join("\n"),
			},
			ja: {
				name: "放射状ブレインストーミング",
				description: "中心テーマから対象読者・利用場面・機能案・配布経路・指標へ発散します。",
				defaultNoteTitle: "新機能アイデア発散",
				markdown: [
					"## ターゲット層",
					"- 深い調査を行う知識アーキテクト",
					"- 定例報告や企画整理を担うチームリーダー",
					"",
					"## 主な利用シーン",
					"- 会議前のアジェンダ骨子整理",
					"- 部門横断の振り返りワークショップ",
					"",
					"## コア機能アイデア",
					"- 文脈に応じた専門レイアウトの即時切替",
					"- ノート本文とマップの双方向ライブ同期",
					"",
					"## 配布・共有チャネル",
					"- 単体完結型の対話的 HTML エクスポート",
					"- ドキュメント内埋め込みコードブロック",
					"",
					"## 成功指標",
					"- 週間アクティブマップ作成数",
					"- テンプレート利用率と継続定着率",
				].join("\n"),
			},
		},
	},
];

const TEMPLATE_BY_ID = new Map<MindMapTemplateId, ScenarioTemplateSpec>(
	SCENARIO_TEMPLATES.map((spec) => [spec.id, spec]),
);

const ILLEGAL_TITLE_CHARS = new Set([
	"\\",
	"/",
	":",
	"*",
	"?",
	"\"",
	"<",
	">",
	"|",
]);

export function sanitizeTemplateNoteTitle(
	raw: string,
	fallback: string,
): string {
	let cleaned = "";
	for (const char of raw) {
		const code = char.charCodeAt(0);
		if (code < 32 || code === 127 || ILLEGAL_TITLE_CHARS.has(char)) {
			cleaned += " ";
		} else {
			cleaned += char;
		}
	}
	const collapsed = cleaned
		.replace(/\s+/g, " ")
		.trim()
		.replace(/^\.+|\.+$/g, "")
		.trim();
	if (collapsed.length > 0) {
		return collapsed;
	}
	return fallback.trim() || "MindBraid Map";
}

function resolveTemplateSpec(
	spec: ScenarioTemplateSpec,
	language: ObMindLanguage,
): ResolvedMindMapScenarioTemplate {
	const localized = spec.locales[language];
	return {
		id: spec.id,
		name: localized.name,
		description: localized.description,
		defaultNoteTitle: localized.defaultNoteTitle,
		markdown: localized.markdown,
		layoutEngineId: spec.layoutEngineId,
		orientation: spec.orientation,
		styleId: spec.styleId,
		paletteId: spec.paletteId,
	};
}

export function getMindMapScenarioTemplate(
	id: MindMapTemplateId,
	language: ObMindLanguage = DEFAULT_OBMIND_LANGUAGE,
): ResolvedMindMapScenarioTemplate {
	const spec = TEMPLATE_BY_ID.get(id) ?? SCENARIO_TEMPLATES[0];
	if (spec === undefined) {
		throw new Error(`Unknown scenario template: ${String(id)}`);
	}
	return resolveTemplateSpec(spec, normalizeObMindLanguage(language));
}

export function listMindMapScenarioTemplates(
	language: ObMindLanguage = DEFAULT_OBMIND_LANGUAGE,
): readonly ResolvedMindMapScenarioTemplate[] {
	const normalized = normalizeObMindLanguage(language);
	return SCENARIO_TEMPLATES.map((spec) => resolveTemplateSpec(spec, normalized));
}

function normalizeTemplateDocumentPath(path: string): string {
	return path.replace(/\\/g, "/").replace(/^\/+/, "");
}

export function createTemplateInitialDocumentAnnotation(
	path: string,
	template: ResolvedMindMapScenarioTemplate,
): DocumentAnnotationRecord {
	const layoutSpec = createDefaultMindMapLayoutSpec({
		engineId: template.layoutEngineId,
		orientation: template.orientation,
	});
	const layoutOptions: Record<string, string | number | boolean> = {};
	for (const [key, value] of Object.entries(layoutSpec.options)) {
		if (
			typeof value === "string" ||
			typeof value === "number" ||
			typeof value === "boolean"
		) {
			layoutOptions[key] = value;
		}
	}
	return {
		path: normalizeTemplateDocumentPath(path),
		layout: {
			engineId: layoutSpec.engineId,
			orientation: layoutSpec.orientation,
			spacing: { ...layoutSpec.spacing },
			options: layoutOptions,
		},
		styleId: template.styleId,
		paletteId: template.paletteId,
		fontFamilyId: null,
		connectorWidthId: null,
		connectorProfileId: null,
		nodes: [],
		edges: [],
		decorations: [],
		collapsed: [],
		viewport: null,
	};
}
