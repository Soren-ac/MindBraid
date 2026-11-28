# MindBraid 宣传物料总索引

这套宣传内容由本机实际调用的 `claude-opus-4-8`（Claude Opus 4.8，会话 1530）生成，
并基于当前仓库中的 MindBraid 实现、README、架构约束和已确认功能事实进行整理。

## 先看这几份

| 用途 | 文件 |
| --- | --- |
| 完整宣传策略、渠道文案、视频脚本、图像 Prompt、事实核查 | [PROMO_CLAUDE_OPUS_4_8_REPORT.zh-CN.md](PROMO_CLAUDE_OPUS_4_8_REPORT.zh-CN.md) |
| 图文宣传整体视觉方案与 8 张轮播结构 | [PROMO_IMAGE_CAMPAIGN.zh-CN.md](PROMO_IMAGE_CAMPAIGN.zh-CN.md) |
| 实机录制步骤与功能展示顺序 | [PROMO_RECORDING_SCRIPT.zh-CN.md](PROMO_RECORDING_SCRIPT.zh-CN.md) |
| 15 秒 / 30 秒 / 长视频方案 | [PROMO_VIDEO_PLAN.zh-CN.md](PROMO_VIDEO_PLAN.zh-CN.md) |
| 可直接发布的中文社交媒体文案 | [assets/promo/graphic-campaign-zh/POST_COPY.zh-CN.md](assets/promo/graphic-campaign-zh/POST_COPY.zh-CN.md) |

## 推荐封面

[MindBraid 封面图](assets/promo/graphic-campaign-zh/gpt-edit-v4/26875a5a-844e-4984-90f1-5051fd874ae8-1.png)

这张图适合作为宣传封面或首张轮播图。若要展示具体功能，必须补充真实 Obsidian
运行截图；AI 图片只用于品牌封面、背景和视觉润色，不能伪造产品界面或交互结果。

## 当前已确认的产品事实

- 产品名：MindBraid；稳定插件 ID：`obmind`
- 当前版本：`0.1.4`
- 最低 Obsidian 版本：`1.7.2`
- 桌面端专用
- Markdown 标题和列表可生成可编辑思维导图
- 单击选中，再次点击或双击进入节点内编辑
- `Tab` 创建子节点，`Enter` 创建同级节点
- 支持拖动重组、落点预览、折叠、搜索、聚焦、样式/配色/布局独立切换
- GitHub：<https://github.com/Soren-ac/MindBraid>

## 宣传时不要声称

- 移动端支持、云同步、实时协作或 AI 生成/总结
- 完整 CommonMark 或所有 Markdown 语法无损支持
- 点击节点立即进入编辑，或任何自动/隐式修改 Markdown
- 启动时扫描整个 Vault
- 任意规模导图都不会变慢
- 所有环境都支持 WebM 导出

## 推荐使用顺序

1. 从总案中选择渠道和核心卖点。
2. 从图文方案中制作真实截图轮播。
3. 使用录制脚本在 Obsidian 中录制操作素材。
4. 使用总案中的生图 Prompt 生成封面、背景或截图润色版本。
5. 发布前按总案的事实核查清单逐项检查。

本轮只新增宣传文档和宣传素材索引，未修改插件核心代码，也未执行 Git 提交或推送。
