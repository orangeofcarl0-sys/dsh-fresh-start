# Changelog

本文件记录 `dsh-fresh-start` 的所有重要变更。

- 格式：[Keep a Changelog 1.1.0](https://keepachangelog.com/zh-CN/1.1.0/)
- 版本号：[Semantic Versioning](https://semver.org/lang/zh-CN/)
- 日期格式：`YYYY-MM-DD`
- 兼容基线、门禁规则与升级检查清单见 [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)

## [1.8.9] - 2026-12-27

适配 dsh `0.4.0-rc.1`（跨越 `0.4.0-alpha.2`、`0.4.0-alpha.3`、`0.4.0-rc.1` 三个预发布；大更新，但**插件代码零改动**）。声明、测试依赖与文档同步。

### 变更

- `engines.dsh` 升至 `^0.4.0-rc.1`；peers 改为 `@deepseek-ai/cordis ~4.3.0`、`@deepseek-ai/dsh-agent-preset-registry ^0.4.0-rc.1`、`@deepseek-ai/dsh-llm ^0.4.0-rc.1`；devDeps 改为 cordis 4.3.0、dsh-error/dsh-llm 0.4.0-rc.1。
- `^0.4.0-rc.1` 不再接受 `0.4.0-alpha.1`–`alpha.3`：这些宿主继续使用 1.8.8（`^0.4.0-alpha.1`）；0.3.x 基线保留在 1.8.7/1.8.5/1.8.4/1.8.3；0.2.2-rc.5 用 1.8.2。
- 0.4.0-rc.1 变化（逐包比对 npm pristine alpha.1 与 rc.1 安装树：384 个 `@deepseek-ai/*` 包版本变化，382 个逐文件比对；`dsh-cua-macos` / `dsh-cua-windows` 仅记录版本变化，未下载比对二进制。`dsh` 包内 `docs/upgrade-guide` 新增 `v0.4.0-alpha.2` 15 篇、`v0.4.0-alpha.3` 1 篇，并把 `compaction-pressure-trigger` 归到 `v0.4.0-alpha.1`）：
  - **与插件相关且兼容**：`dsh-agent-loop` 移除 `ctx.agentLoop.create()`（改用 `ctx.agents.create()`）；`dsh-agent` 的 `ctx.agents.createFromData(data, { agentOptions, setup, signal })`、`ctx.sessionData.create(id, meta, { seed, signal })` 与 `AGENT_INVALID_OPTIONS` 校验未变；`dsh-session` / `dsh-session-data(-persisted)` / `dsh-session-store` 源码与 `requestHeader()` / `requestContext()` / `deriveMessages()`、seed 校验（`assistant/message.stream`、`request/header`、`request/context`）未变（`dsh-session` 仅类型导入路径与格式化变化）。
  - **Workspace**：新增 `deleteSession()`（永久删除含 subagent/side 后代的会话集合）、`workspace/session-stop` 载荷由 `{ sessionId }` 改为 `{ sessionIds }`、新增 `workspace/session-deleted`；`archiveSession(id, { stopActivity? })`、`resolveByPath(path)`、`attachSession(id)` 行为未变。
  - **Compaction**：`dsh-compaction-basic` 只改自动压力压缩与摘要请求——压力触发阈值不再扣请求输出上限，默认 `thresholdRatio` 0.8→0.9、`headroomTokens` 65536→32768；摘要 `maxTokens` 跟随已配置的 headroom、否则默认 65536；未配置 `summarizationProvider/Model` 时触发阈值必须给摘要留出 `minSummaryTokens`，否则该模型首次请求后的步骤跳过自动压缩、切换该模型以 `MODEL_SWITCH_COMPACTION_FAILED` 失败；自动压力压缩不再先跑 `ctx.toolResultPruner`；摘要模型与当前路由一致时沿用该请求的 `reasoningEffort`。`compactNow(agent, signal, sourceCommandId?)` 与 `CompactionResult` 未变；`dsh-compaction` 仅类型导入路径变化。
  - **LLM / Cordis**：`dsh-llm` 仅新增图片坐标空间（`coordinateSpace` / `image_resize_notice`）与 `@deepseek-ai/dsh-llm/types` 类型导出，`ctx.llm.stream` / `BlockAssembler` / `createUserMessage` / `GenerateOptions` 未变；`cordis` 4.2.2-alpha.4 → 4.3.0 仅 `package.json` 版本号变化（代码零差异），cordis-plugin-* / cosmokit / schemastery 同样只改版本号。
  - **命令与门禁**：`dsh-commands` / `dsh-cmdline` / `dsh-agent-preset-registry`（`resolve` / `mount` / `composedPreset` / `serviceFor`）/ `dsh-agent-preset`（仅 `dsh-doc/references/packages.md` 增补新包）/ `dsh-app-boot`（门禁 `engines.dsh` 优先与精确豁免规则不变）/ `dsh-package-manifest` / `dsh-api-workspace-controller` 源码/API 未变。
  - **新会话搜索**：新增 `dsh-session-search`、`dsh-session-search-sqlite`、`dsh-util-text-detection` 与 `unicode-case-folding`；base 新增 `session-search-sqlite` 行（web-app 开启 `warmup: true`）；一元 Remote 端点 `session/search` 移除，改为流式 `session/searchStream`，客户端 `sessions.search()` 改为 `sessions.searchStream()`；`sessionQuery` 的 `openAt` 不再影响内容搜索。
  - **新客户端包**：`dsh-client-commands` 与 `dsh-client-input-trigger`；`ui-commands` 从前者导入 `commandUi` 定义、`ui-input-trigger` 只保留候选菜单；web-app 组合树新增 `input-trigger`、`client-commands` 行（位于 `ui-input-trigger` / `ui-commands` 之前）。
  - **其他**：`dsh-ptc-runtime-node` 移除 `executionMode` / `scriptPersistence` / `replScoped` 与 `./configuration`（固定 `scoped-repl`）；`dsh-workspace-files` 六个 RPC 改用 `(sessionId, location: { path, hostId? }, …)` 与绝对路径、`WorkspaceFileScope.roots`；`dsh-experimental-forge` 拆分 `ctx.forge.status/actions/code/review/discussion/viewer` 六个子服务；`dsh-cua` 改为加载预构建辅助程序（接受但忽略 `sourceSigning` / `buildTimeoutMs`）；`dsh-subagent` 的 fork 继承语义调整；`dsh-agent-team` 菜单保存新根会话默认 Team 开关；`pi-ai` 仍为 1.12.0、模型目录未变（`dsh-llm-pi-ai` 仅 `.d.ts` 调整）。
  - **Client 链路**：`dsh-client-ui-workspace` 的 `UiWorkspaceService.openSession` / `navigation.ts` 未变；`dsh-api-session-controller` 客户端 `sessions.list` 快照（`ids` / `byId[].parentId`）与 `refresh()` 未变；`dsh-client-ui-session` 源码未变；`dsh-client-modules` 将 boot-graph 逻辑拆到 `src/boot-graph.ts`（`orderByModuleGraph` / `bootInjections`，`window.__ModuleLoader__.load` 注册约定不变）；UI 变化集中在侧边栏会话搜索改流式、`searchRetryMs` / `searchRetryMaxMs` 配置、输入区/草稿编辑器/队列等。`lib/client.js` 代码零改动。
  - **包集合**：alpha.1 → rc.1 仅新增上述 5 个 `@deepseek-ai` 包与 `unicode-case-folding`，移除传递依赖 `acorn-walk`；`dsh-web-frontend` 仅重建产物。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；clean install 解析 cordis 4.3.0 + dsh 0.4.0-rc.1，不需要 `--legacy-peer-deps`。
- 隔离 web profile（default web template + tarball 安装）：门禁零跳过、含 `- id: fresh-start` 与 rc.1 新增的 `session-search-sqlite` / `input-trigger` / `client-commands` / `ui-cua` 行；启动日志 `[fresh-start] installed: /⁠fresh command registered`；client 组合脚本返回 200 且含 `dsh-fresh-start/client.js` 与 `RETRY_DELAYS_MS`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 7 surface nodes)`、44 chars 摘要、新会话创建（`parentSession` 指向旧会话、`agentPreset: "standard"`、`request/header` 与 `request/context` 为 `mock/mock-model` / `contextWindow: 100000`）、旧会话归档（`workspace.json` v3 `archivedSessionIds` 累积）、自动跳转；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、UI 显示极简模式、归档与自动跳转；
  - `/fresh chat`：同一降级路径、新会话 `agentPreset: "chat"`、UI 显示聊天模式（rc.1 收紧后的 chat preset 仍可解析挂载）；
  - 故障注入（mock 返回 500）：`summarization failed (500: ...); old session kept (not archived)`，未创建新会话、旧会话未归档，失败命令记录落盘；
  - 冷启动重启后最新 seed 会话历史约 1.4 秒载入，显示聊天模式、`Mock Model`、摘要与失败命令记录。
- OpenCode Go 真实模型 `opencode-go/deepseek-v4.1-flash`（独立 `DSH_HOME`，凭据复制自本机 `.dsh/.credentials.yaml`，未改动生产凭据）：首轮真实回复「已记住。」（6 秒）；`/fresh` 完成 `compacted (shadowed 5 surface nodes); summarized (55 chars); ... archived ...`；新会话 header `parentSession` 指向旧会话、`agentPreset: "standard"`、`request/context` 继承 `opencode-go/deepseek-v4.1-flash` / `contextWindow: 1000000`；Web UI 自动跳转并渲染真实摘要（`DeepSeek V4.1 Flash (OpenCode)`）。
- 生产 profile 现状：已安装 `1.8.8`（`engines.dsh: ^0.4.0-alpha.1`，rc.1 门禁下不跳过），`dsh --profile web --dump-config` 含 `- id: fresh-start`；仍被跳过的第三方 bundle 为 `dsh-background-agents@0.10.3`、`dsh-rules-manager@1.7.0`、`dsh-checkpoint-rewind@0.6.45`；验证时 3080 上无运行中的 `dsh web` 进程。待发布后按流程拉回 1.8.9。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.9 与 0.4.0-rc.1；新增 rc.1 逐包比对结论、alpha.2/alpha.3 指南清单、mock/真实模型端到端结果与排障条目。

## [1.8.8] - 2026-12-24

适配 dsh `0.4.0-alpha.1`（大更新）。**宿主侧创建链路已按新契约改造**；client 代码零改动；声明、测试依赖与文档同步。

### 变更

- **0.4.0 破坏点适配**：`dsh-agent` 的 `ctx.agents.create()` 只创建空会话，传入 `seed` / `isSeeded` / `inheritedEventCount` / `parentSource` 会抛 `HarnessError`（`AGENT_INVALID_OPTIONS`）。插件改为先用 `ctx.sessionData.create(sessionId, meta, { seed, signal })` 写入 header（`cwd` / `agentPreset` / `parentSession`）与 seed 事件，再把可写数据交给 `ctx.agents.createFromData(data, { agentOptions, setup, signal })` 启动 Agent；`inject` 加入 `sessionData`。交接前取消时主动关闭数据；交接后由宿主 registry/factory 清理。
- `engines.dsh` 升至 `^0.4.0-alpha.1`；peers 改为 `@deepseek-ai/cordis ~4.2.2-alpha.3`、`@deepseek-ai/dsh-agent-preset-registry ^0.4.0-alpha.1`、`@deepseek-ai/dsh-llm ^0.4.0-alpha.1`；devDeps 改为 cordis 4.2.2-alpha.3、dsh-error/dsh-llm 0.4.0-alpha.1。
- rc.5/rc.4/rc.3 基线保留在 1.8.7；rc.2 用 1.8.5；rc.1 用 1.8.4；0.3.0-alpha.1 用 1.8.3；0.2.2-rc.5 用 1.8.2。
- 0.4.0-alpha.1 变化（逐包比对 pristine 0.3.0-rc.5 与 0.4.0-alpha.1 安装树，`dsh` 包内 `docs/upgrade-guide/v0.4.0-alpha.1` 共 11 篇指南）：
  - **Agent**：创建接口拆分为 `create()` / `createFromData()` / `resume()`；`agent/request-error` 由 `agent/request-finish` 取代；新增 `agent/paused` / `agent/resumed`、`Agent.wake()`、initiator scope；移除 `agentCarrier` 导出（改用 `scopeTarget(agent, agent)`）。
  - **LLM**：按上下文窗口自动压低请求输出上限（至少 1024；`max-tokens` finish 可带 `maxTokens`），新增 `traceId` 诊断字段；`ctx.llm.stream` 接口未变。
  - **Compaction**：`compactNow(agent, signal, sourceCommandId?)` 与 `CompactionResult` 未变；`dsh-compaction-basic` 内部新增 recent-messages 引用、`quoteRatio`/`quoteTokens`、`summaryToolResultLimits`、`minSummaryTokens`、`maxSummaryOmissions`、`maxPressureFailures`，默认摘要模型失败时尝试当前选中模型。
  - **Cordis 4.2.2-alpha.3**：关联服务键从 `.` 改为 `:`（本版仍静默归一化）；`ctx.on/once` 第三参数不再接受 boolean 简写。本插件不声明 associated key、不直接注册事件，`ctx.get('compaction')` 不受影响。
  - **Workspace / Session**：workspace 存储升级到 v3（`environments`、`defaultEnvironmentId`，移除 `Workspace.path` / `status()`），`resolveByPath` 按主目录匹配、`attachSession` 拒绝被其他 workspace 占用的会话；`dsh-session` 新增 `environment/change`，保留退役 `tool-workflow/*` 读取；`requestHeader()` / `requestContext()` / `deriveMessages()` 与 seed 校验未变。
  - **包集合与功能**：新增 `dsh-auxiliary-model`、`dsh-client-ui-code-viewer`、`dsh-client-ui-worktree`、`dsh-exec-host-policy`、`dsh-progress-updates`、`dsh-session-environment`；移除 workflow/ralph/exec-host 相关 8 个包；Web 端移除 `newFilePreview` 开关与 workflow 节点，并在有 `profileContext.runtimeVersion` 时启用 telemetry；`pi-ai` 1.11 移除 57 个模型、下调 30 个模型容量并移除 2 个 reasoning 档位（`opencode-go/deepseek-v4.1-flash` 未受影响）。
  - **Client 链路**：`UiWorkspace.openSession`、`workspaces.list.archivedSessionIds`、`sessions.list.byId[].parentId`、`sessions.refresh()` 保留；`lib/client.js` 无改动。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；clean install 解析 cordis 4.2.2-alpha.3 + dsh 0.4.0-alpha.1，不需要 `--legacy-peer-deps`；smoke/cordis mock 改为验证 `sessionData.create` → `agents.createFromData`。
- 隔离 web profile（default web template + tarball 安装）：门禁零跳过、`[fresh-start] installed: /fresh command registered`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 5 surface nodes)`、总结 58 chars、新会话创建并归属 workspace v3（`parentSession` 指向旧会话、`agentPreset: "standard"`）、旧会话归档、自动跳转；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话为极简模式、再次归档与自动跳转；
  - 故障注入（mock 返回 500）：`compaction skipped (...); summarization failed (500: ...); old session kept (not archived)`，旧会话保留且未归档；
  - 冷启动后最新 seed 会话历史正常加载（首次投影约数秒），显示极简模式、`Mock Model` 与持久化的失败命令记录。
- 另用 OpenCode Go 真实模型 `opencode-go/deepseek-v4.1-flash` 在隔离 web profile 复测 `/fresh`：首轮真实回复正常；`/fresh` 完成 `compacted (shadowed 5 surface nodes)`、真实摘要 103 chars、seed 创建、归档与自动跳转；Web UI 渲染真实摘要，模型显示 `DeepSeek V4.1 Flash`。
- 验证时生产 `web` profile 仍为 1.8.7，0.4.0-alpha.1 启动会因 `engines.dsh: ^0.3.0-rc.5` 等旧声明跳过本插件与若干第三方 bundle；运行中的生产 `dsh web`（PID 61488，`127.0.0.1:3080`，2026-12-24 16:00:02 启动）未重启。待发布后按「push、发布、拉回」流程安装 1.8.8。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.8 与 0.4.0-alpha.1；记录新创建链路、0.4.0 变化清单、逐包比对结论、mock/真实模型端到端结果与 workspace v3 影响。

## [1.8.7] - 2026-12-24

适配 dsh `0.3.0-rc.5`（跨越 rc.4 与 rc.5 两个小版本，核心 API 零改动）。**插件代码零改动**；声明、测试依赖与文档同步。

### 变更

- `engines.dsh` 升至 `^0.3.0-rc.5`；peers 改为 `@deepseek-ai/cordis ~4.2.1`、`@deepseek-ai/dsh-agent-preset-registry ^0.3.0-rc.5`、`@deepseek-ai/dsh-llm ^0.3.0-rc.5`；devDeps 改为 cordis 4.2.1、dsh-error/dsh-llm 0.3.0-rc.5。
- rc.4/rc.3 基线保留在 1.8.6；rc.2 用 1.8.5；rc.1 用 1.8.4；alpha.1 用 1.8.3；0.2.2-rc.5 用 1.8.2。
- rc.4（2026-12-17）与 rc.5（2026-12-23）变化（逐包比对，dsh 包内 `docs/upgrade-guide` 无新增）：
  - rc.4 `dsh-tool-bash`：模型 schema 仍要求 `description`/`command`，但执行与回放参数接受省略 `description`（提供时仍须为非空字符串），`presentCall` 适配无 `description` 的调用；`dsh-client-ui-tool` 终端卡片模型同步支持省略 `description` 的 shell 调用（以记录到的 `cwd` 判断 one-shot bash，否则按 persistent shell 保持通用输出），README 同步更新。
  - rc.5 `dsh-tool-pwsh`：与 bash 对齐，执行接受省略 `description`、模型 schema 仍要求；`dsh-client-ui-tool` 将无 `description` 的 one-shot 检测推广到 bash 与 pwsh，并新增对超时转后台标记 `[still running after ...ms; moved to background job ...]` 的识别（`isSpilledShellCall` 更名为 `isStatuslessShellCall`），`bash-sample.tsx` 同步。
  - rc.4/rc.5 均更新 `dsh-cua-windows` 原生二进制；`dsh-client-modules` 仅内嵌 commit hash；`dsh-client-ui-connectors` / `settings-account` / `settings-general` / `sidebar`、`dsh-timeline` 仅内嵌版本字符串；`dsh-exec-host` 仅 daemon 头部版本号。
  - 依赖声明：rc.4/rc.5 保持 cordis `~4.2.1`、schemastery `~3.20.1` 等既有范围；顶层及关键包清单无版本号以外的差异。
- 插件链路逐包比对：`dsh-app-boot`、`dsh-package-manifest`、`dsh-plugin-manager`、`dsh-official-bundles`、`dsh-web-app`、`dsh-agent-default-model`、`dsh-agent-preset-registry`、`dsh-agent-preset`、`dsh-agent`、`dsh-agent-loop`、`dsh-session`、`dsh-session-data(-persisted)`、`dsh-session-store`、`dsh-session-format`、`dsh-commands`、`dsh-cmdline`、`dsh-compaction(-basic)`、`dsh-llm(-pi-ai)`、`dsh-workspace`、`dsh-api-session-controller`、`dsh-api-workspace-controller`、`dsh-client-ui-session/workspace/commands/conversation`、`dsh-tool-registry-native`、`dsh-working-directory(-context)`、`dsh-user-questions`、`dsh-cordis-host-runner` / `client-runner` 等在 rc.3 → rc.5 源码/API 完全一致。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；clean install 解析 cordis 4.2.1 + dsh 0.3.0-rc.5，不需要 `--legacy-peer-deps`。
- 隔离 web profile（default web template + tarball 安装）：门禁零跳过、`[fresh-start] installed: /fresh command registered`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 4 surface nodes)`、总结 71 chars、新会话创建（`parentSession` 指向旧会话、`agentPreset: "standard"`、`request/context` 为 `mock/mock-model` / `contextWindow: 100000`）、旧会话归档、自动跳转；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - 冷启动后最新 seed 会话历史正常加载（首次投影约 7 秒），显示极简模式与 `Mock Model`。
- 另用 OpenCode Go 真实模型 `opencode-go/deepseek-v4.1-flash` 在隔离 web profile 复测 `/fresh`：首轮真实回复正常；`/fresh` 完成 `compacted (shadowed 4 surface nodes)`、真实摘要 67 chars、seed 创建、归档与自动跳转；新会话 `request/context` 继承 `opencode-go/deepseek-v4.1-flash` / `contextWindow: 1000000`，Web UI 渲染真实摘要。
- 验证时生产 `web` profile 已装 1.8.6 且运行中的 `dsh web`（rc.5）未跳过；`--dump-config` 包含 `- id: fresh-start`；仅 `dsh-rules-manager@1.7.0` 因 0.2.x 声明被跳过。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.7 与 0.3.0-rc.5；补充 rc.4/rc.5 差异、逐包比对结论与 mock/真实模型端到端结果。

## [1.8.6] - 2026-12-16

适配 dsh `0.3.0-rc.3`。rc.3 是 rc.2 之后的小更新，**插件代码零改动**；声明、测试依赖与文档同步。

### 变更

- `engines.dsh` 升至 `^0.3.0-rc.3`；peers 对齐为 `@deepseek-ai/cordis ~4.2.1`、`@deepseek-ai/dsh-agent-preset-registry ^0.3.0-rc.3`、`@deepseek-ai/dsh-llm ^0.3.0-rc.3`；devDeps 改为 cordis 4.2.1、dsh-error/dsh-llm 0.3.0-rc.3。
- rc.2 基线保留在 1.8.5；rc.1 用 1.8.4；alpha.1 用 1.8.3；0.2.2-rc.5 用 1.8.2。
- rc.3 官方变化（逐包比对 + dsh 包内 upgrade-guide 新增文档）：
  - 内置 `chat` preset 收紧：仅提供可用的 `web_search` / `web_fetch`，并省略 `Current working directory` 提示；`dsh-web-app` 与 `dsh-sdk-preset` 的 `presets/chat.patch.yml` 新增 `optional-working-directory-context` 与 `tool-registry-native`（`allow: [web_search, web_fetch]`）；`dsh-tool-registry-native` 新增 `Config.allow`，`dsh-working-directory-context` 新增作用域 `Config.required`（默认 true，可设 false）。
  - Computer Use：`dsh-cua` 的 `ui-cua.enabled` 默认值改为 `true`，`offerSkill` 默认值改为 `true`；新增 `approvalTimeoutMs`（默认 30000，可设 false）与首次使用提示 `FirstUseNotice`；`dsh-cua` / `dsh-cua-animations` / `dsh-cua-windows` 客户端与原生二进制更新。
  - 其他新增/更新：`dsh-user-questions` 增加问题截止时间（`QuestionDeadline`、`askTimed`、`watchTimeout`、`holdTimeout`、`QuestionTimeoutId`）；`dsh-app-cast` 新增 overlay 源与 `app-cast.overlay` slot；`dsh-cordis-host-runner` API catalog 与 `dsh-cordis-client-runner` slot catalog 同步新增项；`dsh-agent-preset` 的 `dsh-doc/references/packages.md` 将 `dsh-working-directory-context` 与 `dsh-tool-registry-native` 标为正式。
  - 依赖声明：dsh rc.3 包依赖/peer 统一指向 rc.3，cordis 范围由 `~4.2.0` 升为 `~4.2.1`；`@deepseek-ai/cordis` 4.2.0 → 4.2.1 除 `package.json` 版本号外无文件内容差异。
- 插件链路逐包比对：`dsh-app-boot`、`dsh-package-manifest`、`dsh-plugin-manager`、`dsh-agent-preset-registry`、`dsh-agent`、`dsh-agent-default-model`、`dsh-commands`、`dsh-cmdline`、`dsh-session`、`dsh-session-data(-persisted)`、`dsh-session-store`、`dsh-compaction(-basic)`、`dsh-llm(-pi-ai)`、`dsh-workspace`、`dsh-api-session-controller`、`dsh-api-workspace-controller`、`dsh-client-ui-session/workspace/commands`、`dsh-client-ui-conversation` 等源码/API 均未变；`dsh-client-modules` 仅内嵌 commit hash 变化；`dsh-web-app` 仅 README 与 chat patch；`dsh-agent-loop` 仅 README 文案；`dsh-agent-preset` 仅 docs 变化。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；clean install 解析 cordis 4.2.1 + dsh 0.3.0-rc.3，不需要 `--legacy-peer-deps`。
- 隔离 web profile（default web template + tarball 安装）：门禁零跳过、`[fresh-start] installed: /fresh command registered`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 4 surface nodes)`、总结 71 chars、新会话创建、旧会话归档、自动跳转；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`、`request/context` 为 `mock/mock-model` / `contextWindow: 100000`；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - `/fresh chat`：同一降级路径，新会话 `agentPreset: "chat"`，Web UI 显示聊天模式，验证 rc.3 收紧后的 chat preset 仍可解析挂载；
  - 冷启动后最新 seed 会话历史正常加载（首次投影约 6–7 秒），显示聊天模式与 `Mock Model`。
- 另用 OpenCode Go 真实模型 `opencode-go/deepseek-v4.1-flash` 在隔离 web profile 复测 `/fresh`：首轮真实回复正常；`/fresh` 完成 `compacted (shadowed 4 surface nodes)`、真实摘要 187 chars、seed 创建、归档与自动跳转；新会话 `request/context` 继承 `opencode-go/deepseek-v4.1-flash` / `contextWindow: 1000000`，Web UI 渲染真实摘要。
- 验证时生产 `web` profile 已装 1.8.5；rc.3 下 `--dump-config` 包含 `- id: fresh-start`，无跳过；仅 `dsh-rules-manager@1.7.0` 因 0.2.x 声明被跳过。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.6 与 0.3.0-rc.3；补充 chat preset/CUA/user-questions/app-cast 变化、逐包比对结论与 mock/真实模型端到端结果。

## [1.8.5] - 2026-12-15

适配 dsh `0.3.0-rc.2`。rc.2 是 rc.1 之后的小更新，**插件代码零改动**；声明、测试依赖与文档同步。

### 变更

- `engines.dsh` 升至 `^0.3.0-rc.2`；peers 改为 `@deepseek-ai/cordis ~4.2.0`、`@deepseek-ai/dsh-agent-preset-registry ^0.3.0-rc.2`、`@deepseek-ai/dsh-llm ^0.3.0-rc.2`；devDeps 改为 dsh-error/dsh-llm 0.3.0-rc.2（cordis 4.2.0 不变）。
- rc.1 基线保留在 1.8.4；dsh 0.3.0-alpha.1 用 1.8.3；dsh 0.2.2-rc.5 用 1.8.2。
- rc.2 官方变化：
  - Computer Use 移出实验组：`@deepseek-ai/dsh-cua-bundle` 退役，改为内置插件配置 `ui-cua.enabled`（默认关闭）；`dsh-app-boot` 启动时用 `migrateCuaBundle()` 自动迁移旧 profile，`dsh-web-app` 新增 `cua.patch.yml`（`ui-cua` / `cua-runtime` 行）。`v0.3.0-rc.2` 的 `make clean` 指南只涉及源码构建产物清理。
  - `dsh-agent-loop` 的废弃 `Config.agents` 由「任何值校验失败」改为「忽略并告警」；本插件不配置该字段，只调用 `ctx.agents.create`。
  - `dsh-api-session-controller` 的 `projection-store.ts` 仅注释路径变化，无行为变化。
- 逐包比对相关包：`dsh-app-boot`（除 CUA 迁移外）、`dsh-agent-preset-registry`、`dsh-session`、`dsh-session-data(-persisted)`、`dsh-session-store`、`dsh-agent`、`dsh-commands`、`dsh-cmdline`、`dsh-compaction(-basic)`、`dsh-llm`、`dsh-client-ui-session/workspace/commands`、`dsh-workspace`、`dsh-api-workspace-controller` 源码/API 均未变；`dsh-agent-preset` 仅文档变化。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；clean install 使用 cordis 4.2.0 + dsh 0.3.0-rc.2，不需要 `--legacy-peer-deps`。
- 隔离 web profile（default web template + tarball 安装）：门禁零跳过、`[fresh-start] installed: /fresh command registered`；client 组合脚本包含 `dsh-fresh-start/client.js`，服务端 bundle 含 `RETRY_DELAYS_MS`。
- 本机 7866 代理未运行，改用本地 mock OpenAI-compatible 端点完成真实宿主 + 真实 Web UI 的端到端：
  - `/fresh`：Compact-First `compacted (shadowed 4 surface nodes)`、总结 88 chars、新会话创建、旧会话归档、自动跳转；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`；workspace `archivedSessionIds` 含旧会话；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - 冷启动后最新 seed 会话历史正常加载（首次投影约数秒），模式为极简、模型仍为 `mock/mock-model`。
- 另用 OpenCode Go 真实模型 `opencode-go/deepseek-v4.1-flash` 在隔离 web profile 复测 `/fresh`：首轮真实回复正常；`/fresh` 完成 `compacted (shadowed 4 surface nodes)`、真实摘要 223 chars、seed 创建、归档与自动跳转；新会话 `request/context` 继承 `opencode-go/deepseek-v4.1-flash` / `contextWindow: 1000000`，Web UI 渲染真实摘要。
- 生产 `web` profile（1.8.4）在 rc.2 下 `--dump-config` 包含 `- id: fresh-start`，无跳过；组合树新增 `ui-cua` / `cua-runtime` 行；四个第三方 bundle 仍因 0.2.x 声明被跳过。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.5 与 0.3.0-rc.2；补充 CUA 包迁移、agent-loop 配置变化、逐包比对结论与 rc.2 端到端结果。

## [1.8.4] - 2026-12-12

适配 dsh `0.3.0-rc.1`。rc.1 是 alpha.1 之后的小更新，**插件代码零改动**；声明、测试依赖与文档同步。

### 变更

- `engines.dsh` 升至 `^0.3.0-rc.1`；peers 改为 `@deepseek-ai/cordis ~4.2.0`、`@deepseek-ai/dsh-agent-preset-registry ^0.3.0-rc.1`、`@deepseek-ai/dsh-llm ^0.3.0-rc.1`；devDeps 改为 cordis 4.2.0、dsh-error/dsh-llm 0.3.0-rc.1。
- alpha.1 宿主继续使用 1.8.3；dsh 0.2.2-rc.5 继续使用 1.8.2。
- rc.1 官方变化：移除实验性 `@deepseek-ai/dsh-client-ui-rewind` bundle、`ctx.rewind` 服务与 `rewind` Remote；新增 `conversation.session.panel.activity.item.actions` slot；`dsh-cua` 新增 `blockAnimations`；cordis / schemastery 依赖稳定化。本插件均不涉及。
- 逐包比对 20 个相关包：源码与 API 文件与 alpha.1 一致，仅 `package.json` 版本号与生成的 `RemoteErrorDetailsMap`（移除 `rewind/in-flight`）不同。`compactNow(agent, signal, sourceCommandId?)`、`requestContext()`、`composedPreset()`、`agents.create` 的 seed 校验、`uiWorkspace.openSession`、`sessions.refresh`、`archiveSession` 均未变。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；clean install 使用 cordis 4.2.0 + dsh 0.3.0-rc.1，不需要 `--legacy-peer-deps`。
- 隔离 web profile（default web template + tarball 安装）：门禁零跳过、`[fresh-start] installed: /fresh command registered`；client 组合脚本包含 `dsh-fresh-start/client.js`，服务端 bundle 含 `RETRY_DELAYS_MS`。
- 本机 7866 代理未运行，改用本地 mock OpenAI-compatible 端点完成真实宿主 + 真实 Web UI 的端到端：
  - `/fresh`：Compact-First `compacted (shadowed 4 surface nodes)`、总结 88 chars、新会话创建、旧会话归档、自动跳转；
  - 新会话 header 的 `parentSession` 指向旧会话、`agentPreset: "standard"`；workspace `archivedSessionIds` 含旧会话；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - 冷启动后最新 seed 会话历史正常加载，模式为极简、模型仍为 `mock/mock-model`。
- 生产 `web` profile（1.8.3）在 rc.1 下 `--dump-config` 包含 `- id: fresh-start`，不再跳过；`dsh-better-sidebar`、`dsh-large-proj-perf`、`dsh-plugin-message-edit`、`dsh-rules-manager` 四个第三方 bundle 仍因 0.2.x 声明被跳过。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.4 与 0.3.0-rc.1；补充 rc.1 变更、逐包比对结论、mock 端到端结果与生产 profile 现状。

## [1.8.3] - 2026-12-12

适配 dsh `0.3.0-alpha.1`（跨越 0.2.2-rc.5 → 0.2.3-alpha.1～4 的升级指南）。本次不是零改动：0.3.0 的会话数据层重构与 client 时序变化需要插件代码适配。

### 修复

- **0.3.0 会话 `Session.events` 移除**：1.8.2 的 `sessionRequestContext` 依赖 `session.events`，在 0.3.0 上永远拿不到 `request/context`，真实 `/fresh` 报 `cannot create seeded session (session log lacks request/context); old session kept (not archived)`。
  - 改用 `session.requestContext()`（Store 增量折叠，O(1) 读取）；旧宿主没有该方法时仍回退事件扫描。
  - 当前 preset 改用 `ctx.agentPresets.composedPreset(agent.ctx)`，覆盖建会话后切换 preset；事件扫描与 header 仅作旧宿主兜底。
- **0.3.0 自动跳转时序竞争**：`ctx.uiWorkspace.openSession` 在 Session Controller 尚未认识新会话时会同步抛错；1.8.2 把这类失败当确定性错误直接放弃，表现为「新会话已创建但界面停在旧会话」。
  - 增加 pending + `[250, 500, 1000, 2000, 4000]` 有界退避重试，超过 5 次才告警放弃。
  - 增加 `opening` 与 `sweeping` 防重入：`openSession` 会同步触发 store 更新，1.8.2 的重试逻辑在极端情况下会递归重开同一会话（实测日志数秒内膨胀到 23 万条）。
  - 首帧 workspace 快照可能还在 loading，首个 ready 快照只建立归档基线，避免页面每次加载都为历史归档会话触发跳转尝试。

### 变更

- `engines.dsh` 升至 `^0.3.0-alpha.1`；`engines.node` 改为 `^24.22.3 || >=26.13.1`（与 dsh 0.3.0 的 Node 要求一致）。
- peers：`@deepseek-ai/cordis ~4.2.0-alpha.4`、`@deepseek-ai/dsh-agent-preset-registry ^0.3.0-alpha.1`、`@deepseek-ai/dsh-llm ^0.3.0-alpha.1`。
- 仍使用 dsh `0.2.2-rc.5` 的用户请继续使用 1.8.2；`^0.3.0-alpha.1` 不接受 0.2.x，0.3.0 宿主会跳过 1.8.2。
- 0.3.0 的 `compactNow`、`ctx.get('compaction')`、`ctx.agents.create` 的 seed/meta/setup、seed 校验（`stream` / `request/header` / `request/context`）、bundle 与 client 清单均未变。

### 测试

- 98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；真实 cordis 升级到 4.2.0-alpha.4。
- 新增覆盖：0.3.0 `requestContext()` 访问器、live `composedPreset` 优先、`openSession` 首次抛错后的重试、重入保护、首帧 loading 基线、真实 cordis 下 seed 路由继承。
- 真机（隔离 `DSH_HOME` + 独立 profile + 本机 OpenAI 兼容代理，真实模型）：
  - 门禁零跳过，`[fresh-start] installed: /fresh command registered`；
  - `/fresh` 实际完成 Compact-First、总结、seed 创建、归档与自动跳转；
  - `/fresh minimal` / `/fresh standard` 参数保留，新会话 header 的 `agentPreset` 正确；
  - 重启后 seed 会话历史加载，模型选择继承创建时的 provider/model；
  - 冷启动首次打开 seed 会话时投影加载可能耗时十余秒，最终完成。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.3 与 0.3.0-alpha.1，补充会话数据层迁移、client 重试/重入、版本门禁与精确豁免、生产 profile 跳过现状。

## [1.8.2] - 2026-11-19

适配 dsh `0.2.2-rc.5`（rc.1 → rc.5 累计核对）。**插件代码零改动**，规范、声明与文档同步。

### 变更

- `engines.dsh` 升至 `^0.2.2-rc.5`；peers/devDeps 的 `dsh-agent-preset-registry`、`dsh-llm` 升至 `^0.2.2-rc.5`；cordis 保持 `^4.1.0`。
- 官方插件规范由 `cordis-plugin-development` 合并为 **`dsh-doc`**（旧路径不再存在）；按 `host-plugin.md`、`plugin-details.md`、`configuration.md` 复核：
  - display checklist 继续要求双语 locale、`./locale/*.json`、`./icon` 与 sentence case；
  - 新增可选 `meta.detail` / `docs/DETAIL.md` 单图详情页；本插件不使用，保留 README fallback；
  - `meta.description` 需覆盖功能、用法与关键限制，`locale/en.json`、`locale/zh.json` 已补充 `/fresh <preset>` 用法与「摘要+创建成功后才归档」。
- rc.2 的 `Session.append` 新增数组批量重载：本插件不包装/替换 `append`，无影响。
- rc.2 起归档会话会触发 worktree 清理（默认删除 clean worktree、保留 branch/commit；`retainOnArchive` 可全局保留）：`/fresh` 遵循宿主策略，已记录到 README/ARCHITECTURE。
- 插件管理的 `BundleInfo.updatable` 由 `BundleInfo.update` 取代：本插件不消费插件管理 API，无影响。
- rc.3–rc.5 为模型响应、搜索与 UI 修复；`uiWorkspace.openSession`、`sessions.refresh`、seed 的 `stream`/`request/header`/`request/context` 校验未变。

### 测试

- `dsh-llm` rc.5 新增 `@deepseek-ai/dsh-error` peer；测试环境补该 devDependency，clean install 后可独立运行。
- 88 条断言（69 smoke + 13 client + 6 cordis）ALL PASS。
- rc.5 真机（隔离 `DSH_HOME`）：门禁零跳过、`[fresh-start] installed`、client 组合脚本包含插件、Compact-First 实际调用到引擎；真实模型额度耗尽时正确返回 `summarization failed (Insufficient Balance ...); old session kept (not archived)`，未归档旧会话。另用仅限测试的摘要桩补测 seed 创建、归档、自动跳转与重启后历史加载，均通过；成功路径的实际模型调用因该隔离账号额度耗尽未重复。

### 文档

- README/ARCHITECTURE/COMPATIBILITY/COMPACT_FIRST_SPEC 更新到 1.8.2，补充 `dsh-doc` 规范迁移、worktree 清理策略与 rc.5 验证结论。

## [1.8.1] - 2026-11-09

修复 issue #1 及真机实测发现的关联问题：总结失败仍归档、Compact-First 读不到全局压缩服务、`/fresh <preset>` 参数被客户端丢弃、seed 会话重启后历史加载失败、归档后自动跳转失效。

### 修复

- **归档安全**：`/fresh` 现在只有在摘要成功且新会话创建成功后才归档旧会话。
  - 总结失败：返回 `kind: "error"`，不创建、不归档，文本含 `summarization failed (…); old session kept (not archived)`。
  - 空上下文：返回 `kind: "error"`，不创建、不归档（`nothing to summarize (empty context); no new session created`）。
  - 新会话创建失败：返回 `kind: "error"`，不归档（`new session FAILED (…); old session kept (not archived)`）。
  - 归档失败仍返回 `success`（新会话已创建），文本记录失败原因。
- **Compact-First 服务读取**：不再直接访问未注入的 `ctx.compaction`。cordis 对未声明 `inject` 的服务属性会抛 `cannot get property "compaction" without inject`，导致 `??` 后面的 `serviceFor` 兜底永远不执行。改用 `ctx.get('compaction')` 读取全局服务；读取失败或缺失时回退 `agentPresets.serviceFor(agent, 'compaction')`。
- **`/fresh <preset>` 参数**：命令注册新增 `input: { hint: 'preset (optional)' }`。dsh 客户端只对声明了 `input` 的命令保留参数；未声明时菜单选择会丢弃参数并直接执行裸 `/fresh`（issue 中 `args: ""`、目标 preset 被继承的现象）。
- **seed 事件补齐（0.2.2 真机实测）**：
  - `assistant/message` 增加 `stream: []`，满足 `assertAssistantSettlementShape`，否则新会话创建失败。
  - 新增 `request/header` 与 `request/context`，并继承旧会话真实的 provider/model 与 `contextWindow`/`systemPromptUpdate`；缺失时重启后会出现「历史加载失败：Maximum call stack size exceeded」或卡在「载入历史」，同时新会话模型选择丢失。
  - 旧会话日志缺少 `request/context` 时拒绝创建新会话（`session log lacks request/context; old session kept`），避免制造无法重新加载的 seed 会话。
- **client 跳转 API**：dsh 0.2.2 的 view selection 改为 `ctx.uiWorkspace.openSession(id)`，旧 `ctx.sessions.open` 已不存在。client 改为优先 `uiWorkspace`，保留旧宿主 `sessions.open` 回退。
- **连续跳转兜底**：归档时若新会话尚未进入列表，除 pending 外再主动调用 `ctx.sessions.refresh()` 后重扫，避免只依赖会话列表推送而错过跳转。

### 测试

- 新增回归用例：总结失败不归档、创建失败不归档、空上下文不动作、旧会话缺 `request/context` 时拒绝创建、`ctx.get` 读取全局压缩、`ctx.get` 失败时 `serviceFor` 兜底、命令声明 `input`、参数首尾空白裁剪、seed 的 `request/header`/`request/context` 继承、`uiWorkspace.openSession` 与旧宿主回退、归档后主动 refresh。
- 新增 `tests/cordis_test.mjs`：用真实 cordis 验证未 inject 的 `ctx.compaction` 会抛错、`ctx.get('compaction')` 可读取全局引擎、插件激活与 `/fresh` 全流程。
- smoke 69 + client 13 + cordis 6 = **88 断言**，ALL PASS。
- 真机（隔离 DSH_HOME + dsh 0.2.2-rc.1）实测：连续两次 `/fresh` 创建+归档+自动跳转成功；`/fresh minimal` 新会话 `agentPreset` 为 `minimal`；重启后 seed 会话历史正常加载、模型继承正确；故障注入总结失败时旧会话保留且无新会话。

### 文档

- README、ARCHITECTURE、COMPATIBILITY、COMPACT_FIRST_SPEC 同步归档安全、Compact-First 服务读取、seed 事件模型与 client 跳转方式。
- COMPATIBILITY 的 0.2.2 节补充 1.8.1 真机实测差异，避免沿用 1.8.0「host API 全未变」的不完整结论。
- 全面重构项目文档：
  - `README.md` 重写为入口指南（安装、使用、流程、设计要点、兼容性、排障、开发、发布、局限）；
  - 新增 `docs/ARCHITECTURE.md`，记录 host/client 调用链、seed 事件模型、跨端握手与设计决策；
  - 新增 `docs/COMPATIBILITY.md`，记录版本矩阵、宿主门禁规则、升级 SOP、排障手册与历史验证结论；
  - `docs/COMPACT_FIRST_SPEC.md` 从「待实现」更新为 as-built（全局 compaction 优先、`serviceFor` 兜底、接口返回字符串）；
  - `CHANGELOG.md` 统一为 Keep a Changelog 结构，保留全部版本事实。

## [1.8.0] - 2026-11-06

适配 dsh `0.2.2-rc.1`。**插件代码零改动**，依赖声明与规范核对同步。

### 变更

- `engines.dsh` 升至 `^0.2.2-rc.1`。
- peers/devDeps 的 `dsh-agent-preset-registry`、`dsh-llm` 升至 `^0.2.2-rc.1`。
- `@deepseek-ai/cordis` 升至 `^4.1.0`（宿主树 4.0.5 → 4.1.0）。
- 官方规范 `cordis-plugin-development` 有实质更新（`host-plugin.md` 5300 → 6883 字节）：
  - 新增「Persist your own configuration」：插件不得读写 profile 的 `cordis.patch.yml`，须经 `configEditor`（`ctx.fiber.entry` + `ctx.get('configEditor').edit()`）修改自身配置；密钥使用 `ctx.credentials`。
  - display checklist 新增英文标题 sentence case 要求（如 `Git worktrees`）。
  - 模板目录 `locale` 由单文件改为目录形式。

### 背景

- 0.2.2-rc.1 的插件相关变化：插件管理页支持更新第三方插件包、热更新失败时自动恢复旧版本；支持富文本详情；会话列表支持插件图标。

### 验证

- **完整链路复核（rc.1 实测全部未变）**：`unmetRequirements` 门禁（`engines.dsh` 优先）、`iconOf` 双路径、locale 子路径解析、client 扫描条件、`agentPresets`（服务名 + `resolve/mount/serviceFor`）、`agents.create(options)`、`workspaceRegistry` 三件套、`compactNow(agent, signal, commandId)`、`commands.register`、`requestHeader/deriveMessages`、seed 事件词表、`BlockAssembler/createUserMessage`。
- **规范符合性**：英文标题 `Fresh Start` 已是 sentence case；双语 locale、顶层 `icon` 与 `./icon` 导出、`files` 覆盖均符合；插件不读写 profile 配置、不声明 `Config`、无持久化需求。
- **真机端到端验证**（隔离 profile）：npm 安装 1.7.2 → 门禁 0 跳过 → entry 进组合树 → `[fresh-start] installed: /fresh command registered` → client 组合脚本 200（2.5 MB）→ `readPluginMeta` 双语元数据 + icon 无 error。
- 66 断言（57+9）ALL PASS。

## [1.7.2] - 2026-10-24

适配 dsh `0.2.1-rc.3`。发布说明仅 UI 改进（侧栏「更多」菜单）与草稿修复，**官方插件规范与 rc.2 字节相同**；本轮做完整链路复核 + 声明对齐。

### 变更

- `engines.dsh` 升至 `^0.2.1-rc.3`。
- peers/devDeps 的 `dsh-agent-preset-registry`、`dsh-llm` 升至 `^0.2.1-rc.3`（cordis 保持 `^4.0.5`）。

### 验证

- 门禁、icon、locale、client 扫描四条机制链与全部运行时 API 在 rc.3 实测未变。
- 隔离 profile 端到端：安装 → 门禁 0 跳过 → entry 进组合树 → 启动日志 → client 组合脚本 200 → `readPluginMeta` 无 error。
- 66 断言（57+9）ALL PASS。

### 排障记录

- 首次验证时 entry 报 `pending (waiting for services: agentPresets, workspaceRegistry)`。排查确认不是兼容性问题，而是测试 profile 的 `dsh.profile.bundles` 只有 `["@deepseek-ai/dsh-base", "dsh-fresh-start"]`，缺少提供这两个服务的 `@deepseek-ai/dsh-web-app`。补齐后立即正常激活。
- `--from-default-profile web` 初始化被中断时可能留下不完整的 bundles 列表；遇到此类 pending 应先核对 bundles 是否含 `web-app`。

## [1.7.1] - 2026-10-17

适配 dsh `0.2.1-rc.2`。rc.2 是模型/Search API 适配的小版本，**官方插件规范与 rc.1 完全一致**；本轮做完整链路复核 + 声明对齐。

### 变更

- `engines.dsh` 升至 `^0.2.1-rc.2`。
- peers/devDeps 的 `dsh-agent-preset-registry`、`dsh-llm` 升至 `^0.2.1-rc.2`（cordis 保持 `^4.0.5`）。

### 验证

- 门禁、icon、locale、client 扫描与全部运行时 API 在 rc.2 实测未变。
- 隔离 profile 端到端通过；66 断言（57+9）ALL PASS。

### 发现

- **pnpm 新版本冷却策略**（0.2.1 起）：`dsh plugin add <pkg>` 默认不会安装刚发布不久的版本（1.7.0 发布约 8 小时后仍解析到 1.6.1）。需要最新版时用精确版本 `dsh plugin add <pkg>@<version>`，插件管理器会把它写入 profile 的 `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude`。这是预期行为，不是插件缺陷。

## [1.7.0] - 2026-10-17

适配 dsh `0.2.1-rc.1`，按 0.2.1 更新后的官方插件规范升级。**插件代码零改动**。

### 变更

- **兼容性声明改用 `engines.dsh`**：0.2.1 的 `unmetRequirements` 规定「own `engines.dsh` 存在时单独决定兼容性，`peerDependencies` 被完全忽略」。现声明 `engines: { node: ">=22", dsh: "^0.2.1-rc.1" }`，peer 保留供包管理器解析。
- **`exports` 新增 `./icon`**：display checklist 要求导出 `./locale/*.json` 与 `./icon`；宿主 `iconOf` 优先读顶层 `icon`、缺失时回退 `./icon` 导出，两条路径都指向 `icon.svg`。
- **依赖线对齐**：peers/devDeps 升 `dsh-llm@^0.2.1-rc.1`、`dsh-agent-preset-registry@^0.2.1-rc.1`、cordis `^4.0.5`。

### 验证

- `agentPresets` 服务名与 `resolve/mount/serviceFor` 不变；`agents.create(options)`、`workspaceRegistry` 三件套、`compactNow(agent, signal, commandId)`、`commands.register`、`requestHeader/deriveMessages`、seed 事件词表、`BlockAssembler/createUserMessage`、`dsh.client.platform:"web"` 全部健在。
- 隔离 profile 端到端通过；66 断言（57+9）ALL PASS。

### 背景

0.2.1 的插件管理变化：新增自定义插件索引源；插件启用/停用/卸载/更新后自动同步依赖，HMR 开启时可替换插件直接生效；可选插件支持极简模式；新增实验性 Session 状态记录接口。

## [1.6.1] - 2026-10-11

npm 发布准备：按 dsh 官方 bundle 规范与权威插件形态补齐发布元数据。

### 新增

- **Plugin Manager 显示元数据**：`locale/en.json` + `locale/zh.json`（`meta.title` / `meta.description`）与 `icon.svg`；`package.json` 增加顶层 `icon` 字段、`exports` 暴露 `./locale/*.json` 与 `./cordis.patch.yml`。宿主 `readPluginMeta` 经 `${specifier}/locale/en.json` 子路径解析，缺则卡片退化为默认文案。

### 变更

- 发布元数据：`engines.node >= 22`、`publishConfig.access: "public"`、`prepublishOnly` 自动跑测试。
- `files` 补 `locale/*.json` / `icon.svg` / `README.md` / `LICENSE` / `CHANGELOG.md`。

### 验证

- `npm pack --dry-run` 产出 10 文件 / 23.0 kB。
- tarball 装入隔离 profile 实测：门禁 0 跳过、`[fresh-start] installed: /fresh command registered` 正常输出、locale 与 icon 就位。
- 用宿主 `readPluginMeta` 实测：双语标题描述与 icon data URI 均正确读出。

### 文档

- README 安装节新增 npm 渠道与 Plugins 页说明；新增「发布」章节记录发布物与官方规范对应关系。

## [1.6.0] - 2026-09-30

适配 dsh `0.2.0-rc.2`（大版本更新）。**唯一破坏点是 0.2.0 新增的 peer 版本门禁**，插件代码零改动；peer 声明升级即可恢复加载。

### 修复

- **peer 版本门禁**：宿主启动时经 `dsh-app-boot` 的 `evaluatePluginCompatibility` 校验每个 profile bundle 的 `peerDependencies` 中所有 `@deepseek-ai/dsh` / `@deepseek-ai/dsh-*` 范围是否满足运行时版本（预发布参与比较，`includePrerelease: true`）；不满足则 `skipping profile bundle` 并整体跳过（旧版静默加载）。1.5.1 的 `^0.1.7-rc.2` 对 `0.2.0-rc.2` 不成立，插件被跳过。修复为把两个 dsh peer 升到 `^0.2.0-rc.2`；`@deepseek-ai/cordis` 无 `dsh-` 前缀，不参与校验（保持 `^4.0.4`）。

### 变更

- client 半边交付形式变化（不影响本插件，但排障须知）：0.2.0 起 client 脚本由「每包一个 `/plugins/<pkg>/client.js`」改为组合脚本 `plugins/??pkg1/client.js,pkg2/client.js&rev=<hash>`；裸包路径不再响应（404 属正常），排障时须带 `?rev=`。
- 新增 `dsh-plugin-manager` 服务与 Web 侧边栏 Plugins 页；bundle 启用/禁用改由 profile `cordis.patch.yml` 的 `disabled` 覆盖行管理，安装/移除走 `pnpm add`，安装后自动加入 `dsh.profile.bundles`。
- 本插件的 `dsh.bundle.patch` + `dsh.client.platform` 声明与 `- insert:` patch 形态在新机制下仍然有效。

### 验证

- 隔离测试 profile 端到端：门禁放行（`--dump-config` 无 skipping 行、patch 层进树）；真实 web 结构 profile 启动日志输出 `[fresh-start] installed: /fresh command registered`；client 组合脚本返回 200 / 3420 B；headless profile 下 entry 为 `pending (waiting for services: agentPresets, workspaceRegistry)`——这两个服务由 web-app bundle 提供，属 profile 差异。
- 其余 API 在 0.2.0 下逐一核对全部健在；66 断言（57+9）ALL PASS。
- 依赖图简化：0.2.0 下 clean install 后无需任何 `--no-save` 辅助闭包。

## [1.5.1] - 2026-09-13

兼容性验证轮：dsh `0.1.7-rc.2`。无破坏性变更，**零代码改动**，仅依赖声明与文档对齐。

### 变更

- peers/devDeps 升 `^0.1.7-rc.2`；cordis 保持 `^4.0.4`。

### 验证

- 逐包发布产物比对（0.1.7-rc.1 → rc.2）：
  - `dsh-llm`：纯增量（`createDeveloperMessage`、`projectToolUpdates`、tool 声明/工具历史助手）；`BlockAssembler` / `createUserMessage` 不变。
  - `dsh-agent-preset-registry`：服务名与 `resolve / mount / serviceFor` 不变；`list()` 默认选中策略简化（移除 `modeSelectionEnabled`，回退 `selectedDefault ?? default`），本插件不消费。
  - `dsh-session`：新增 tool-history 折叠与类型；核心 API 与 seed 事件词表未变。
  - `dsh-permission-presets`：Auto preset approval 策略 `never` → `ask`；本插件 seed 预置 `workspace-write`/`ask`，seeded 分支不变。
  - `dsh-compaction` / `dsh-client-modules` / `dsh-command-compact`：仅 `package.json` 重指。
- 66 断言（57+9）ALL PASS。

## [1.5.0] - 2026-09-12

适配 dsh `0.1.7-rc.1`：宿主包拆分、cordis 升 4.0.4、内置 preset 数据格式迁移。**零代码改动**，依赖声明迁移 + 文档。

### 变更

- **宿主包拆分**：`@deepseek-ai/dsh-agent-presets` 拆为 `dsh-agent-preset`（agent facet）与 `dsh-agent-preset-registry`（服务提供方）。新 registry 仍以 `super(ctx, "agentPresets")` 注册服务，`resolve / mount / serviceFor / list` 签名不变。本插件自 1.3.0 起不再 import 该包，代码零改动；peer/devDeps 迁移到 `dsh-agent-preset-registry ^0.1.7-rc.1`。
- **cordis 4.0.2 → 4.0.4**：本插件声明同步 `^4.0.4`。
- **内置 preset 数据迁移**：`agent.cordis.yml` → `dsh-web-app/presets/*.patch.yml`，preset id 不变，`/fresh <preset>` 与别名映射不受影响。
- compaction 实现仍在 `dsh-compaction-basic`，`compactNow(agent, signal, commandId)` 调用形状与返回字段同前。

### 验证

- `requestHeader / deriveMessages`、seed 事件词表、permission seeded 分支、`dsh.client.platform:"web"`、`commands.register`、`agents.create`（seed/setup/meta.parentSession）、`workspaceRegistry` 三件套逐一核对未变。
- 依赖图简化：agent-presets 退出后，测试安装只需 cordis + dsh-llm；66 断言（57+9）ALL PASS。

## [1.4.0] - 2026-09-11

移除 dsh-std 轨道（1.2.10 双轨制引入的惰性清单）。`/fresh` 功能零影响。

### 移除

- `dsh-plugin.json`（Community v0.15 清单）、`lib/std/host.js`（占位宿主 facet 入口）、`tests/std_manifest_test.mjs`。
- `package.json` 同步清除 files/keywords（`dsh-std`、`community-v0.15`）/devDependencies（`@dsh-std/manifest`）与 test 脚本项。
- README 移除 dsh-std 徽章与章节。

### 理由

- std 生态自 2026-08-31 后停更（core/composition 停在 0.1.0-rc1）；`adapter-dsh@0.1.1-rc.2` 的 peer 窗口为 `>=0.1.2-alpha.2 <0.1.3`，与本插件当时的宿主线（`0.1.5-rc.2`）不兼容——该轨道从未在真实宿主中生效（清单始终惰性，占位入口空贡献）。保留仅剩发版同步成本与误导性宣传。

### 重新评估条件

- `@dsh-std/adapter-dsh` 发布支持 0.1.5+ 宿主的版本，且 std 侧补齐可承载 session/workspace 生命周期能力的协议后。

### 验证

- 测试套件精简为 smoke（57）+ client（9）共 66 断言，ALL PASS。

## [1.3.5] - 2026-09-11

兼容性验证轮：dsh `0.1.5-rc.2`。无破坏性变更，**零代码改动**。

### 变更

- peers/devDeps 升 `^0.1.5-rc.2`；cordis `^4.0.2` 不变。

### 验证

- 本插件用到的七个包发布产物逐字节比对，lib 与全部数据目录完全一致，仅 package.json 版本号与依赖范围重指。
- 73 断言（34+9+std）ALL PASS（当时仍含 dsh-std 测试）。

## [1.3.4] - 2026-09-10

兼容性验证轮：dsh `0.1.5-rc.1`。无破坏性变更，**零代码改动**。

### 变更

- peers/devDeps 升 `^0.1.5-rc.1`；cordis `^4.0.2` 不变。

### 验证

- 逐包比对（0.1.5-alpha.1 → rc.1）：
  - `dsh-session`：事件词表仅新增 `deliverables/presented`、`subagent/catalog`；seed 所用 `approval/policy` / `permission/preset` / `sandbox/mode` 仍在词表；`canonicalHeader` 仍未含 `system`。
  - `dsh-agent-presets`：`lib/index.js` 字节级一致；仅内置 preset 组合数据与 typert 协议文件更新。
  - `dsh-llm`：仅 typert 协议文件。
  - `dsh-compaction` / `dsh-permission-presets` / `dsh-client-modules` / `dsh-command-compact`：仅 `package.json` 重指。
- 73 断言（34+9+std）ALL PASS。

## [1.3.3] - 2026-09-09

兼容性验证轮：dsh `0.1.5-alpha.1`。无破坏性变更，**零代码改动**。

### 变更

- peers/devDeps 的 `@deepseek-ai/dsh-agent-presets` 升至 `^0.1.5-alpha.1`；`dsh-llm` 保持 `^0.1.5-alpha.1`；cordis `^4.0.2` 不变。

### 验证

- 逐包比对（0.1.3-alpha.2 → 0.1.5-alpha.1）：
  - `dsh-agent-presets`：`lib/index.js` 字节级一致；typert 协议为增量与类型调整（`SurfaceIntent` 仍含 `surfaceOp`；`EpochHeader.system` 移除；Inbox 接口化），不影响运行时。
  - `dsh-permission-presets`：仅文档与 `package.json`（seeded 分支不变）。
  - `dsh-client-modules`：宿主连线重构（webServer 变可选 carrier），`window.__ModuleLoader__` 契约不变。
  - `dsh-llm/session/compaction/command-compact`：无变化。
- `session.header.{cwd,parentSession,agentPreset}` 校验与 `agents.create` 链路逐一核对未变。
- 73 断言（34+9+std）ALL PASS。

### 记录

- **已知上游行为漂移**：0.1.5 起 `session.requestHeader()` 的 canonical header 不再含 `system`（系统提示迁移到 `createSystemMessage` / `systemPromptUpdate` 通道）。插件条件透传安全降级——总结请求将不含 system 提示；若需带 system 总结，可改经新通道提取（列为待办，未实现）。

## [1.3.2] - 2026-09-08

兼容性验证轮：dsh 子包双线（`agent-presets` / `permission-presets` / `client-modules` 为 `0.1.3-alpha.2`；`dsh-llm` / `session` / `compaction` / `command-compact` 为 `0.1.5-alpha.1`）。**零代码改动**。

### 变更

- peers/devDeps 升 `@deepseek-ai/dsh-agent-presets@^0.1.3-alpha.2`、`@deepseek-ai/dsh-llm@^0.1.5-alpha.1`；cordis `^4.0.2` 不变。

### 验证

- `dsh-agent-presets`：`lib/index.js` 字节级一致；仅 typert 协议增量（file 块 / AssistantStreamRecord）与内置 preset 组合模板升级。
- `dsh-session`：`SESSION_FORMAT_VERSION` 0 → 3（宿主迁移链处理）；显式事件词表含本插件 seed 全部类型；`surfaceOp append` 豁免校验。
- `dsh-llm`：纯增量（`createSystemMessage`、assistant-stream 助手）；`BlockAssembler` / `createUserMessage` 不变。
- `dsh-compaction` / `dsh-permission-presets` / `dsh-client-modules` / `dsh-command-compact`：仅 `package.json` 重指。
- `agents.create`（`meta.parentSession` / seed / setup）与 `workspaceRegistry` 链路逐一核对未变。
- 73 断言（34+9+std）ALL PASS。

## [1.3.1] - 2026-09-04

兼容性验证轮：dsh `0.1.2-rc.1`（alpha.5 → rc.1）。无破坏性变更，**零代码改动**。

### 变更

- 本插件用到的七个包 lib 目录字节级一致，仅 `package.json` 版本号与依赖范围重指；presets 目录不变。
- peers/devDeps 升至 `^0.1.2-rc.1`；cordis peer/devDep 对齐宿主树的 `^4.0.2`。
- 预发布版本的范围解析在不同 npm / semver 版本下可能有差异，因此显式升级范围，不依赖旧范围继续匹配。

### 验证

- 测试套件在 rc.1 依赖下重装实跑：73 断言（34+9+std）ALL PASS。

## [1.3.0] - 2026-09-03

dsh `0.1.2-alpha.5` 适配轮（跨越式更新）。alpha.5 删除了本插件依赖的 `@deepseek-ai/dsh-agent-presets#resolveSessionPreset`，升级后插件被宿主停用；本版为自行适配。

### 变更

- **preset 继承内联实现**：alpha.5 以 `agent-preset/selected` 事件记录挂载变更（事件 `data.agentPreset`，投影初始态取 `header.agentPreset`）。等价实现为倒序扫描取最后一次选择、无事件回退 header，替代已删除的 `resolveSessionPreset`。
- **preset 别名语义反转**：alpha.5 内置 preset 为 `standard/minimal/ptc/cordis`，`code` 更名 `ptc` 且不留别名。`/fresh ptc` 直接命中内置 id；`/fresh code` 作为旧输入兼容映射到 `ptc`；`create`/`creator` → `cordis` 不变。
- **Compact-First 走全局压缩 seam**：alpha.5 起 `ctx.compaction` 是全局服务（与 `/compact` 同款，`compactNow(agent, signal, commandId)` 调用形状不变），优先使用；`agentPresets.serviceFor(agent,'compaction')` 作为 rc.2 形态兜底保留。
- **移除 dsh-client-runtime 依赖**：该包在 alpha 线已停止发布，从 peerDependencies 删除；`dsh.client` 声明移除指向它的 `inject`（client 半边零宿主 import，`window.__ModuleLoader__.load` 注册方式与 alpha.5 client-modules 机制一致）。
- peers/devDeps 升 `^0.1.2-alpha.5`。

### 验证

- `agents.create`（seed/meta/setup 形状）、`workspaceRegistry.archiveSession/resolveByPath/attachSession`、`commands.register`、`session.requestHeader/deriveMessages`、`BlockAssembler`、`createUserMessage`、`agentPresets.resolve/mount`、permission seeded 分支逐一核对 alpha.5 均未变。

## [1.2.10] - 2026-08-25

依赖对齐轮 + 双轨制。`@deepseek-ai/*` 升至 `0.1.1-rc.2`；新增惰性 dsh-std Community v0.15 清单（1.4.0 已移除）。

### 变更

- peerDependencies 与 devDependencies 统一升至 `^0.1.1-rc.2`。rc.7 → rc.8、rc.1 → rc.2 发布产物逐包比对均为增量变更，本插件所用 API 无变化。
- `@deepseek-ai/cordis` 进入 devDependencies（测试套件需本地可解析，peer 声明不参与安装）。
- **双轨制**：新增 dsh-std Community v0.15 的 `dsh-plugin.json`（id `io.github.orangeofcarl0-sys.dsh-fresh-start`）与占位宿主 facet 入口 `lib/std/host.js`；`/fresh` 功能仍全部由原生 cordis 入口提供。`contributes.commands` 刻意留空，避免适配器环境下投影出第二个 `/fresh`。
- `tests/std_manifest_test.mjs`：用 `@dsh-std/manifest@0.1.0-rc1` 的 `parseManifest` 断言清单结构与 package.json 版本同步。
- README 徽章新增 dsh-std Community v0.15，新增「dsh-std 兼容性」节。

## [1.2.9] - 2026-08-22

Compact-First 总结策略（规范：[docs/COMPACT_FIRST_SPEC.md](docs/COMPACT_FIRST_SPEC.md)，CFS-001/002/003）。

### 新增

- **Compact-First**：`/fresh` 总结前先尝试宿主压缩引擎（`serviceFor(agent,'compaction')` + `compactNow`）强制压缩当前会话；压缩成功后 `deriveMessages()` 收紧（surface `replaceGeneration` 递增），对话式总结请求体显著缩小，并复用压缩摘要。
- **安静降级**：无引擎（`minimal` preset）、agent busy、无可压缩范围或引擎抛错时，回退为纯对话式总结；所有失败捕获不冒泡。
- **可诊断**：返回文本与日志含 compaction 段（`compacted (shadowed N surface nodes)` / `compaction skipped (<原因>)`）。
- `compactNow` 使用 `invocation.commandId` 作为 `sourceCommandId`（审计归属）。
- `tests/smoke_test.mjs` 新增 F-02..F-05（压缩成功/无范围/失败降级/先压后总结）。

### 文档

- 新增 `docs/COMPACT_FIRST_SPEC.md`；README 总结流程说明更新。

## [1.2.8] - 2026-08-22

修复极简模式（`minimal` preset）下 `/fresh` 无法创建新会话；新增 `/fresh <preset>` 参数。

### 修复

- **seeded 会话创建崩溃（非沙箱 shell）**：
  - 症状：`/fresh` 报 `new session FAILED (session event "sandbox/mode" carries non-JSON-serializable data)`。
  - 根因：seed 会话走 `dsh-permission-presets` 的 `pinInitialPermission()` seeded 分支，因 seed 里没有 `sandbox/mode` 事件，回填 `ctx.shell.sandboxMode`；在非沙箱 shell（如 `dsh-bash-local`）上该值为 `undefined`，`setSandboxMode(session, undefined)` 追加的事件无法通过 `session.append` 的 JSON 序列化校验。
  - 修复：seed 事件序列前置 `permission/preset` + `sandbox/mode` + `approval/policy`（`workspace-write` / `workspace-write` / `ask`），seeded 分支读到有效 sandbox 值后跳过回填。

### 新增

- `/fresh <preset>`：新会话使用指定 preset（覆盖继承值）。
- 指定不存在的 preset 时命令明确报错，不静默回退。
- 别名：`code` → `ptc`（旧输入兼容）、`create`/`creator` → `cordis`；`standard` / `minimal` 直接用 id。

### 变更

- `lib/index.js`：seed knob 预置 + preset 参数解析 + 别名映射；命令描述更新。
- `tests/smoke_test.mjs`：seed 结构断言更新，新增 knob 预置、`/fresh <preset>`、未知 preset、`ptc`/`create` 别名用例。
- README 补充 `/fresh <preset>` 用法与别名表。

## [1.2.7] - 2026-08-20

兼容性验证轮：dsh `0.1.0-rc.8`。无破坏性变更，依赖声明与文档对齐。

### 验证

- `dsh-llm`：新增 `interruptedBlocks()`、图片超限卸载常量、重试默认值 2 → 5；`BlockAssembler.push/finish/blocks()` 与 `createUserMessage` 不变。
- `dsh-session`：仅新增 `turn/end` 可选 `interrupted` 标记与 4 个 team 事件类型；`requestHeader()` / `deriveMessages()` 不变。
- `dsh-client-runtime`：`prompt` 新增可选 `signal` 参数与路径缩写辅助函数；client 插件接口（`__ModuleLoader__` / `archivedSessionIds` / `parentId` / `sessions.open`）不变。
- `dsh-app-boot`：仅新增一个平台常量；`dsh-cordis-client-runner`：slots 契约文案与新增槽位，与本插件注入无关。
- `dsh-agent-presets` / `dsh-agent` / `dsh-scope` / `dsh-base` / `dsh-workspace` / `dsh-command-compact`：代码零变化。
- harness 主包：依赖无移除，preset 配置仅注释文案调整，preset id 不变。

### 变更

- peers/devDeps 更新为 `^0.1.0-rc.8`。
- README 的 dsh badge 与「局限」更新为 rc.8 并记录比对结论；源码注释版本引用同步。
- 40 断言 ALL PASS。

## [1.2.6] - 2026-08-18

兼容性验证轮：dsh `0.1.0-rc.7`。无破坏性变更，依赖声明与文档对齐。

### 验证

- `dsh-llm`：新增 `assembled()`（返回 `{blocks, replay}`）；`BlockAssembler.push/finish/blocks()` 与 `createUserMessage` 不变。
- `dsh-agent-presets` / `dsh-agent` / `dsh-session` / `dsh-scope` / `dsh-base` / `dsh-app-boot` / `dsh-workspace` / `dsh-command-compact`：代码零变化。
- `dsh-client-runtime`：仅删除一个 settings 错误码 schema；client 插件接口不变。
- `dsh-cordis-client-runner`：唯一变更为 `slots` 注入的 keyed 化重构（`settings.plugin.item`），与本插件注入无关。
- harness 主包 lib 产物与 rc.6 逐字节一致。

### 变更

- peers/devDeps 更新为 `^0.1.0-rc.7`。
- README 的 dsh badge 与「局限」更新为 rc.7；行为描述与源码注释对齐「总结请求不传 tools」。
- 40 断言 ALL PASS。

## [1.2.5] - 2026-08-16

代码审查修复轮：补全依赖声明与测试基建，收紧 host/client 两侧的健壮性。

### 修复

- **依赖与测试基建**：`peerDependencies` 补齐 `@deepseek-ai/dsh-llm` 与 `@deepseek-ai/dsh-agent-presets`（`^0.1.0-rc.6`）；新增 `devDependencies` 与 `npm test` 脚本。此前新克隆环境下 smoke 测试因缺依赖无法运行。
- **host 侧**：
  - `deriveMessages()` 返回值改为防御性拷贝，不再可能就地污染会话内部数组；
  - provider/model 严格校验：`header.config` 存在但缺 provider/model 时回退到 agent 选项；
  - `session.header` 前置读取容错，异常时返回结构化 `{kind:'error'}`；
  - 新增取消检查点（开新会话前 / 归档前）；归档前取消会保住老会话并在结果文本中说明；
  - 总结请求不再向 LLM 传 `tools`，消除模型发起 tool call 导致总结无文本的失败路径；
  - 删除从未使用的 `disposers` 死代码。
- **client 侧**：`tryOpenChild` 三态返回（`opened` / `missing` / `failed`）；`sessions.open` 抛错后不再于每次会话列表更新时无限重试，改为告警一次后放弃。

### 测试与文档

- smoke 31 断言 / client 9 断言，新增用例覆盖全部新行为。
- README：版本 badge 对齐 package.json、断言数更正、补充 `npm install && npm test` 说明。
- 新增本 CHANGELOG。
