# ShaneZone 多 AI 交接手册

当前批次 SZ-20261228-02。基线 2a59eb9，发布目标 main，入口 https://shanezone.com/ 。用 git log -1 --oneline -- sections/lab.html 找到此批次实现提交。线上结果以发布核验记录为准，不能以推送成功代替。

## 接手的前五分钟

1. 读本文件和最新的交接记录。执行 git status -sb、git log -3 --oneline、git diff --stat HEAD。若有未归属修改先确认负责人，不覆盖。工作区干净时用 git pull --ff-only 同步。
2. 记录任务编号、基线 SHA、可改文件和验收条件。每个文件同时只给一位写入者。多人写文章时分别交正文草稿，由整合者统一处理首页、公共样式和 sitemap.xml。
3. 只提供必要的公开片段。不要在仓库、浏览器、提示词、日志里写入凭据、私人任务、账户会话或用户输入。不要更改桌面端登录、DNS、CNAME 或 Cloudflare 设置。
4. 模型交接时附实际文件、版本、测试输入和输出。未执行写“待测”，中断、截断、未授权不能算作完成。外部模型交付的代码先审查再运行，只有发布负责人可以更新 main。

## 本批分工与证据

| 负责人 | 交付 | 接手检查 |
| --- | --- | --- |
| Codex 主负责人 | 首页入口、五栏目整合、JSON/二维码/WebP、交接单、浏览器回归和部署 | 保留原首页收藏键和主题，核对生产文件 |
| Codex 资源子代理 | sections/ai.html、perks.html 的资源正文 | 5 个 CLI 和 5 项福利，官方链接与复查日期 |
| Codex 写作子代理 | posts/pages.html、cache.html、review.html 正文 | 回退流程、代理状态、空行复现样本 |
| Codex 测试子代理 | scripts/check.mjs | 静态链接、锚点、数量、脚本、canonical 和站点地图 |
| DeepSeek Flash，独立 API 任务 | 需求验收建议、JSON 用例、sections/lab.html 中 #duel 评分器代码 | 整份工具评审曾截断，改为单模块复核。评分器经主负责人复核与浏览器验证 |

## 路径与发布清单

静态站，无构建命令。直接维护 HTML 源文件。首页工具卡有唯一 data-fav，data-search 需含小写搜索词。同步组内数量与文章数。新文章同时写入 sections/blog.html、index.html 和 sitemap.xml。五栏导航在 sections/*.html 和本批新增文章中，新增栏目时同步。旧版 preview.html 不作为发布首页。

- sections/tools.html 聚合 6 项本地工具。assets/tools.js 还负责实验室交接单。二维码库仅由 sections/qr.html 加载，见 assets/THIRD-PARTY.md。公共样式在 assets/sections.css。
- sections/lab.html 只做人工匿名评分和 Markdown 交接单，不提供线上模型权限。TeamDesk 属于独立本机应用，禁止把私有接口和历史记录发布到本站。
- 站内目录现在有 20 张工具卡，9 篇文章，18 条 sitemap 记录。404 另测。福利及 CLI 命令于 2026-12-28 校对。下次更新优先复核官方套餐、地区、限额和登录方式，过期项注明或撤下。外部服务可用性及个人资格不保证。

## 复测

在仓库根目录，Node 24 和 Edge。静态检查不需依赖。浏览器脚本使用 Playwright Core 拦截站点 URL，返回本地文件并阻断外部请求，不会访问个人浏览器配置。PowerShell 示例：

~~~powershell
node scripts/check.mjs
npm install --prefix ../shane-qa playwright-core@1.66.1 --ignore-scripts --no-audit --no-fund
$env:NODE_PATH=(Resolve-Path ../shane-qa/node_modules).Path
node scripts/browser.mjs
git diff --check
~~~

本批本地通过。宽度 320/390/1366，19 页。检查搜索收藏、浅色主题、重复 id 键及 9007199254740993 保真、非法 JSON、中文 QR 生成与超限、PNG 转 WebP、评分器缺项/平局/B 领先/重置、下载交接单、空行去重。未覆盖真实手机扫码、Safari、所有第三方登录和额度。图片工具只面向静态图。

## 发布与回退

核对 git diff --cached --stat 和待发文件。发布前重查远端 main 是否仍为基线，出现新提交先整合并重测。普通快进推送，禁止强推。等 Pages 部署后核对 https://shanezone.com/ 、所有新增 URL 和静态资源的响应正文。新旧内容混合时先查部署版本与缓存响应头，不直接清全站缓存。需回退时确认工作区干净，检查 git show，再 git revert 实际提交号，复测后发布新提交。

## 每次换人复制本段并填写

- 任务 / 时间 / 当前负责人 → 下一位
- 目标 / 禁止改动 / 基线与当前提交
- 已改路径 / 仍未提交的内容 / 设计选择及原因
- 复现命令 / 输入 / 预期 / 实际结果 / 未测环境
- 剩余风险 / 阻塞条件 / 下一条可执行动作
- 发布人 / 发布提交 / 线上网址 / 核验记录 / 回退目标

## 更新 SZ-20261228-03 · 时间戳工具

接手基线 0c91077。新增 [时间戳转换器](sections/time.html) 和 [转换规则及测试说明](time.md)。首页现有 21 个工具入口，工具箱 7 项，文章 9 篇，站点地图 19 条。用 git log -1 --oneline -- sections/time.html 查找实现版本。

- DeepSeek Flash 通过项目 MCP 交付脚本、页面片段、测试和文档。初版 e7921cbd 单测 6/10，返工 fbdf9462 修复清空和 CSS，但断言仍与接口不符。adf72f25 按实测字段修订，最终 10/10。仅以仓库中合并后的文件为准。
- 主管核实字段，接入首页、工具箱和站点地图，补充修改输入后清除旧输出、负数说明、浏览器用例。无需服务端或 API 密钥。不要从旧快照直接覆盖现有文件。
- 复测顺序为 node --test scripts/time.test.mjs、node scripts/check.mjs、node scripts/browser.mjs。已通过 Node 24 单测和 20 页三种宽度的 Edge 检查，包括 0 秒、负毫秒、错误清空、北京时区反推、当前时间。下次优先补真机测试。固定 UTC+08:00 不处理历史夏令时。
- 后续模型交接先给接口实例和最小失败输入。任务返回 finish 后核对真实文件差异，不能只看交付摘要。
