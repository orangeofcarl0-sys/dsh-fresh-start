# dsh-fresh-start

[![npm version](https://img.shields.io/npm/v/dsh-fresh-start.svg)](https://www.npmjs.com/package/dsh-fresh-start)
[![npm monthly downloads](https://img.shields.io/npm/dm/dsh-fresh-start.svg?label=monthly%20downloads)](https://www.npmjs.com/package/dsh-fresh-start)
[![npm total downloads](https://img.shields.io/npm/dt/dsh-fresh-start.svg?label=total%20downloads)](https://www.npmjs.com/package/dsh-fresh-start)
[![dsh](https://img.shields.io/badge/dsh-0.4.0--rc.1-green)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

DSH（DeepSeek Harness）的 `/fresh` 命令：**总结当前会话 → 开启继承摘要的新会话（自动跳转）→ 归档老会话**。

超大会话（数十万事件）的 live 事件树会持续膨胀，每次构建上下文都更慢、更占内存。`/fresh` 在归档前把仍然有用的上下文压成一份自然语言摘要，带到新会话继续工作——既释放内存，又不丢上下文。

## 目录

- [为什么需要它](#为什么需要它)
- [安装](#安装)
- [使用](#使用)
- [工作原理](#工作原理)
- [设计要点](#设计要点)
- [兼容性](#兼容性)
- [排障](#排障)
- [开发与测试](#开发与测试)
- [发布](#发布)
- [已知局限](#已知局限)
- [文档](#文档)
- [License](#license)

## 为什么需要它

DSH 会把一条会话的完整事件树保留在内存中。会话越大：

- 构建模型上下文越慢，输入框响应和流式输出更容易卡顿；
- 内存占用随事件数增长，长时间工作后压力明显；
- 原生 `/compact` 用「工程 checkpoint 指令 + token 比较」做压缩，在普通对话上经常失败（摘要不够小、模型不返回文本等）。

`/fresh` 换了一条更稳的路径：直接读取 DSH 将要上传给模型的上下文，用一条简单指令让模型写成自然语言摘要；再用这份摘要作为新会话的开场，归档旧会话。它不是压缩算法的替代品，而是「收尾并重新开始」的一键操作。

## 安装

要求：**Node.js `^24.22.3 || >=26.13.1`**，**dsh `^0.4.0-rc.1`**。下文以 `web` profile 为例，请按实际 profile 名替换。仍在使用 dsh `0.4.0-alpha.1`–`alpha.3` 的用户请安装插件 `1.8.8`；仍在使用 dsh `0.3.0-rc.5`（含 rc.4、rc.3）的用户请安装插件 `1.8.7`；仍在使用 dsh `0.3.0-rc.2` 的用户请安装插件 `1.8.5`；仍在使用 dsh `0.3.0-rc.1` 的用户请安装插件 `1.8.4`；仍在使用 dsh `0.3.0-alpha.1` 的用户请安装插件 `1.8.3`；仍在使用 dsh `0.2.2-rc.5` 的用户请安装插件 `1.8.2`（见 [兼容性](#兼容性)）。

### 从 npm 安装（推荐）

```sh
dsh plugin --profile web add dsh-fresh-start
```

### 从 GitHub 安装

```sh
dsh plugin --profile web add github:orangeofcarl0-sys/dsh-fresh-start
```

### 更新

```sh
dsh plugin --profile web update dsh-fresh-start
```

> **npm 新版本冷却**：dsh 0.2.1 起，`dsh plugin add` 受 pnpm `minimumReleaseAge` 约束，默认不会选中刚发布的版本。需要立即安装某个版本时用精确版本号：
>
> ```sh
> dsh plugin --profile web add dsh-fresh-start@1.8.9
> ```
>
> 插件管理器会把该版本写入 profile 的 `minimumReleaseAgeExclude`，这是预期行为。

### 安装后确认

1. dsh 0.2.0 起「安装即启用」，插件会自动加入 profile 的 `dsh.profile.bundles`。
2. 重启 `dsh web`，日志出现下面这行即表示 host 半边注册成功：

   ```text
   [fresh-start] installed: /fresh command registered
   ```

3. Web 侧边栏 **Plugins** 页可查看与启停，卡片显示 `locale/` 中的标题、描述与 `icon.svg`。
4. client 半边会随 `dsh.client` 声明进入浏览器组合脚本（0.2.0 起为
   `plugins/??dsh-fresh-start/client.js&rev=…`），无需手工引入。

> 如果 profile 的 `cordis.patch.yml` 里已有本插件的手工挂载行，请先删除，否则会挂载两个实例。

## 使用

在对话输入框输入 `/fresh`，可带一个 preset 参数：

```sh
/fresh              # 继承当前会话的 preset
/fresh standard     # 用指定 preset 开新会话
```

| 输入 | 目标 preset | 模式 |
|---|---|---|
| `/fresh standard` | `standard` | 标准模式 |
| `/fresh ptc` | `ptc` | PTC 模式（Code Mode SDK） |
| `/fresh minimal` | `minimal` | 极简模式 |
| `/fresh create` / `/fresh creator` | `cordis` | 创造模式 |
| `/fresh code` | `ptc` | 旧输入兼容（`code` 已更名为 `ptc`） |

- **不带参数**：继承当前会话最近一次挂载的 preset（0.3.0 优先读 `agentPresets.composedPreset(agent.ctx)`；旧宿主回退 `agent-preset/selected` 事件与会话 header）。
- **带参数**：显式指定 preset。若 preset 不存在，命令直接报错，不会静默回退到继承值，也不会创建或归档任何会话。
- **参数解析成功但挂载失败**：降级为默认 preset 开新会话，并在日志中告警。

命令返回文本按实际执行的阶段拼接，例如：

```text
compacted (shadowed 128 surface nodes); summarized (4213 chars); new session session-… started (with summary); archived session-…
```

每一段都表示该阶段的结果。总结失败、旧会话缺 `request/context` 或新会话创建失败时，命令返回 `error` 且不会归档旧会话；只有摘要与新会话都成功，才会执行不可逆的归档。

## 工作原理

```text
/fresh
  │
  ├─ 0. 解析参数、继承 preset
  ├─ 1. Compact-First：先用宿主压缩引擎收紧上下文（失败可降级）
  ├─ 2. 对话式总结：读取 DSH 上传的上下文 → LLM → 摘要
  ├─ 3. 创建 seeded 新会话：sessionData.create 写入摘要 → agents.createFromData 启动，标记 parentSession
  ├─ 4. 归档老会话
  └─ 5. client 侧：监听归档 → 按 parentId 匹配新会话 → 自动跳转
```

### 0. 解析参数与继承 preset

读取 `session.header.cwd`，并从 `agentPresets.composedPreset(agent.ctx)` 取得当前实际挂载的 preset；旧宿主没有该方法时，回退到事件流中最后一次 `agent-preset/selected`，再回退到 `header.agentPreset`。随后解析 `/fresh [preset]` 并校验目标 preset 是否存在。

### 1. Compact-First

如果当前环境提供压缩引擎，先强制压缩当前会话，让 `deriveMessages()` 收紧，后续总结请求体显著变小：

```text
engine = ctx.get('compaction') ?? ctx.agentPresets.serviceFor(agent, 'compaction')
result = await engine.compactNow(agent, signal, commandId)
```

- `compaction` 是可选服务：不写进 `inject`，而是用 `ctx.get('compaction')` 读取，避免没有压缩引擎的 profile 一直 pending；也不能直接读 `ctx.compaction`，否则 cordis 会抛 `cannot get property ... without inject`，后面的 `serviceFor` 兜底不会执行。
- 成功：返回文本记录 `compacted (shadowed N surface nodes)`；
- 引擎不存在（如 `minimal` preset）：`no compaction engine (preset lacks the compaction service)`；
- 没有可压缩范围：`compaction skipped (no compactable range)`；
- agent 忙碌或引擎抛错：`compaction skipped (<原因>)`。

以上任何一种情况都不会阻断后续总结。压缩对旧会话是**不可逆**的 shadow：若后续总结与新会话创建成功，旧会话随后会被归档；若总结失败，旧会话保留（可能已处于压缩后的状态）。

### 2. 对话式总结

- 通过 `session.requestHeader()` 与 `session.deriveMessages()` 取得 DSH 当前上传的上下文；
- provider/model 优先取最近一次请求的 `header.config`，缺失时回退到 `agent.options`；
- 追加一条总结指令，经 `ctx.llm.stream` 发给模型；不传 `tools`，避免模型发起工具调用导致没有文本；
- `maxTokens: 2000`，`purpose: 'compaction'`，并透传取消信号；
- 模型返回空文本或流失败时，总结失败；命令直接返回 `error`，不创建新会话、不归档老会话，旧会话保持可打开。

### 3. 创建 seeded 新会话

只有摘要成功且旧会话存在 `request/context` 时才会进入此阶段。dsh 0.4.0 起 `ctx.agents.create()` 只创建空会话并拒绝 `seed`，因此先用 `ctx.sessionData.create(newSessionId, meta, { seed, signal })` 写入 header 与 seed，再把可写数据交给 `ctx.agents.createFromData(data, { agentOptions, setup, signal })` 启动 Agent。新会话继承老会话的 `cwd` 与 preset（可用 `/fresh <preset>` 覆盖），摘要写成一段**已完成的对话轮**：

| 序号 | 事件 | 作用 |
|---|---|---|
| 0 | `permission/preset` | 预置 `workspace-write` |
| 1 | `sandbox/mode` | 预置 `workspace-write`，避免 seeded 分支回填无效值 |
| 2 | `approval/policy` | 预置 `ask` |
| 3 | `turn/start` | 让会话不被判定为 blank |
| 4 | `step/start` | 轮次结构完整 |
| 5 | `user/message` | 总结请求（`surfaceOp: append`） |
| 6 | `request/header` | 继承旧会话真实的 provider/model，历史恢复重建该轮请求 |
| 7 | `request/context` | 继承旧会话的模型路由元数据（`contextWindow` / `systemPromptUpdate`） |
| 8 | `assistant/message` | 摘要正文（`surfaceOp: append`，带空 `stream` 数组） |
| 9 | `step/end` | 轮次结构完整 |
| 10 | `turn/end` | `reason: completed`，历史加载正常 |

新会话的 `meta.parentSession`（写入会话 header）指向老会话，这是 client 侧自动跳转的关联依据。创建后还会通过 `workspaceRegistry.resolveByPath(cwd).attachSession(newId)` 把新会话归属到对应 workspace。`sessionData.create` 成功但 `createFromData` 失败时，数据所有权已转移，由宿主 registry/factory 负责关闭。

### 4. 归档老会话

只有新会话创建成功后才归档。`ctx.workspaceRegistry.archiveSession(oldId)` 归档老会话，释放 live 事件树内存。归档失败只会记录在返回文本中，不会影响已经创建的新会话。

> dsh 0.2.2 起，归档会话会触发宿主的工作树清理：默认删除满足条件的 clean worktree，保留 branch 与 commit；需要保留工作树时，在 **Plugins → worktree** 配置中开启 `retainOnArchive`（全局设置）。`/fresh` 的归档遵循这一宿主策略。

### 5. 自动跳转（client 侧）

client 插件监听 `archivedSessionIds` 的变化：发现老会话被归档后，在会话列表中查找 `parentId === 老会话 id` 的新会话并调用 `ctx.uiWorkspace.openSession(newId)`（0.2.2+；旧宿主回退 `ctx.sessions.open`）。

归档广播与新会话列表同步是两个通道，顺序不保证。如果归档发生时新会话尚未同步，client 会把它记入 pending，并主动刷新会话列表；等列表更新后再补跳。若打开会话本身抛错（0.3.0 的 `openSession` 在目标尚未进入 Session Controller 时会同步抛错），则按 `[250, 500, 1000, 2000, 4000]` 毫秒有界退避重试，超过 5 次才告警放弃；`opening` / `sweeping` 防止 store 同步更新造成的重入。

### 失败降级矩阵

| 阶段 | 失败情形 | 行为 | 返回结果 |
|---|---|---|---|
| 0 | 读取 `session.header` 异常 | 不做任何操作 | `error` |
| 0 | `/fresh <preset>` 目标不存在 | 不做任何操作 | `error` |
| 1 | 无引擎 / 忙碌 / 无范围 / 抛错 | 记录原因，继续总结 | 继续后续阶段 |
| 2 | 总结失败或空文本 | 不创建、不归档；旧会话保留 | `error` |
| 2 | 上下文为空 | 不创建、不归档 | `error` |
| 3 | 创建新会话失败 | 不归档；旧会话保留 | `error` |
| 3 | 旧会话缺 `request/context` | 不创建、不归档；旧会话保留 | `error` |
| 4 | 归档失败 | 记录原因，新会话保留 | `success`（已创建新会话时） |
| — | 总结后收到取消信号 | 不创建、不归档 | `error` |
| — | 归档前收到取消信号 | 保住老会话，返回新会话 id | `error` |

## 设计要点

- **host + client 双端**：host 负责总结、创建、归档；client 只负责归档后的自动跳转。两端通过 `parentSession` / `parentId` 关联，不需要额外服务端状态。
- **seed 是一段完整对话轮**：只有 `turn/start` 而没有 `turn/end` / 助手消息的会话会被判为 blank 或渲染异常，因此 seed 必须构成完整的 turn。0.2.2 还要求 `assistant/message` 带 `stream`，并要求 `request/header` + `request/context`；插件从旧会话继承真实路由，避免历史恢复失败和模型选择丢失。
- **permission knob 前置**：seeded 会话若缺少 `sandbox/mode`，宿主会从 `ctx.shell.sandboxMode` 回填；非沙箱 shell 下该值可能是 `undefined`，产生不可序列化事件并导致创建失败。预置三个 knob 可跳过回填。
- **先创建、后归档**：创建失败时老会话仍然可用；归档失败时新会话已经存在。任何单点失败都不会同时丢掉两个会话。
- **压缩失败降级，总结/创建失败停止**：压缩失败只记录原因并继续；总结或新会话创建失败时立即返回 `error`，不执行不可逆的归档。
- **不在插件内持久化配置**：本插件没有 `Config`，不读写 profile 的 `cordis.patch.yml`，符合 dsh 0.2.2 起的配置持久化规范。

更细的调用链、事件结构与设计取舍见 [docs/ARCHITECTURE.md](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/docs/ARCHITECTURE.md)。

## 兼容性

当前基线：**dsh `0.4.0-rc.1`**，插件版本 **1.8.9**。

- **门禁声明**：`package.json` 的 `engines.dsh` 为 `^0.4.0-rc.1`。dsh 0.2.1 起，只要插件声明了 `engines.dsh`，该范围就**单独决定**兼容性，`peerDependencies` 不再参与门禁比对；不满足时宿主会输出 `skipping profile bundle` 并整体跳过插件。0.3.0 起还支持按 `package@version` + 运行时版本授予精确豁免（`dsh plugin --profile <profile> allow-version`），但兼容性升级应优先发新版本而不是依赖豁免。
- **peer 依赖**：`@deepseek-ai/cordis ~4.3.0`、`@deepseek-ai/dsh-agent-preset-registry ^0.4.0-rc.1`、`@deepseek-ai/dsh-llm ^0.4.0-rc.1`。peer 仍保留，供包管理器解析运行时。
- **展示元数据**：`exports` 暴露 `./locale/*.json`、`./icon`、`./package.json`；`icon` 顶层字段与 `./icon` 导出都指向 `icon.svg`。宿主 `readPluginMeta` 据此生成 Plugins 页卡片。
- **client 交付**：`dsh.client.platform: "web"` + `exports["./client"]`，满足浏览器组合脚本的扫描条件。
- **跳转 API**：0.3.0 的 view selection 走 `ctx.uiWorkspace.openSession`；旧宿主回退 `ctx.sessions.open`。0.3.0 的 `openSession` 在 Session Controller 尚未认识目标会话时会同步抛错，本插件用 pending + 有界退避重试覆盖该时序，并防止 `openSession` 同步更新 store 造成的重入。
- **配置持久化**：不读写 profile 配置，不声明 `Config`，无密钥持久化需求。
- **1.8.1 真机验证**：连续两次 `/fresh`、`/fresh minimal`、服务重启后 seed 历史加载、故障注入总结失败路径均通过（隔离 `DSH_HOME` + dsh 0.2.2-rc.1）。
- **1.8.2 真机验证（rc.5）**：门禁零跳过、client 组合脚本包含插件、Compact-First 调用到引擎；真实模型额度耗尽时正确返回 `summarization failed (...); old session kept (not archived)`，不归档旧会话。另用仅限测试的摘要桩补测 seed 创建、归档、自动跳转与重启后历史加载，均通过。
- **1.8.3 真机验证（0.3.0-alpha.1）**：隔离 profile 门禁零跳过；真实模型完成 Compact-First（`compacted` / `compaction skipped`）、总结、seed 创建、归档、自动跳转，`/fresh minimal` 与 `/fresh standard` 的参数与 preset 切换生效；重启后 seed 历史正常加载且模型选择继承。实测发现并修复了 0.3.0 的 `Session.events` 移除与 `openSession` 时序竞争。
- **1.8.4 验证（0.3.0-rc.1）**：逐包比对 alpha.1 → rc.1，除移除实验性 rewind 外，插件使用的 API 与实现文件均未变；98 条断言全绿；隔离 web profile 门禁零跳过、client 组合脚本包含插件。本机 7866 代理未运行，因此用本地 mock OpenAI-compatible 端点完成真实宿主 + 真实 Web UI 的端到端：`/fresh` 与 `/fresh minimal` 均完成总结、seed 创建、归档、自动跳转，重启后 seed 历史与模型/preset 继承正常。
- **1.8.5 验证（0.3.0-rc.2）**：逐包比对 rc.1 → rc.2，插件使用的 API 与实现文件均未变（仅 app-boot 的 CUA 迁移、agent-loop 的废弃配置告警、api-session-controller 的注释与 web-app 的 CUA patch 变动）；98 条断言全绿；隔离 web profile 门禁零跳过。先用本地 mock 端点完成真实宿主 + Web UI 端到端（`/fresh`、`/fresh minimal`、归档、自动跳转、重启恢复）；随后用 OpenCode Go `opencode-go/deepseek-v4.1-flash` 真实模型复测 `/fresh`，真实摘要 223 chars、归档与自动跳转均成功。
- **1.8.6 验证（0.3.0-rc.3）**：逐包比对 rc.2 → rc.3，插件使用的 API 与实现文件均未变（rc.3 变化集中在 chat preset 工具白名单与 cwd 提示、CUA 默认开启/默认提供技能与审批超时、user-questions 超时、app-cast overlay、working-directory-context/tool-registry-native 新配置；cordis 4.2.0 → 4.2.1 仅版本号变化）；98 条断言全绿；隔离 web profile 门禁零跳过，`/fresh`、`/fresh minimal`、`/fresh chat`、归档、自动跳转与冷启动历史加载均通过；OpenCode Go `opencode-go/deepseek-v4.1-flash` 真实模型 `/fresh` 复测（真实摘要 187 chars）与自动跳转成功。
- **1.8.7 验证（0.3.0-rc.5）**：跨越 rc.3 → rc.5（含 rc.4、rc.5）；插件使用的 API 与实现文件逐包比对未变（变化集中在 `dsh-tool-bash`/`dsh-tool-pwsh` 执行层允许省略 `description`、`dsh-client-ui-tool` 终端卡片适配、`dsh-cua-windows` 原生二进制以及版本字符串/commit hash；cordis 保持 4.2.1）；98 条断言全绿；隔离 web profile 门禁零跳过，`/fresh`、`/fresh minimal`、归档、自动跳转与冷启动历史加载均通过；OpenCode Go `opencode-go/deepseek-v4.1-flash` 真实模型 `/fresh` 复测成功（真实摘要 67 chars）。
- **1.8.8 验证（0.4.0-alpha.1）**：跨越 rc.5 → 0.4.0-alpha.1（大更新）；逐包对比 pristine 0.3.0-rc.5 与 0.4.0-alpha.1 安装树：`dsh-agent` 的 `ctx.agents.create()` 不再接受 `seed`（抛 `AGENT_INVALID_OPTIONS`），新增 `sessionData.create` → `agents.createFromData` 链路；`dsh-compaction(-basic)` 扩展压缩策略但 `compactNow` 签名与 `shadowedSeqs`/`shadowedRange` 结果未变；`Session` 访问器、`UiWorkspace.openSession`、`workspaces.list.archivedSessionIds`、`sessions.list.byId[].parentId` 均保留；workspace 存储升级为 v3（environment），`resolveByPath`/`attachSession` 语义兼容本插件用法。已改造宿主侧创建链路并同步 98 条断言全绿；隔离 web profile 门禁零跳过；mock 端点下 `/fresh`、`/fresh minimal`、故障注入（旧会话保留、不归档）、冷启动历史加载与自动跳转均通过；OpenCode Go `opencode-go/deepseek-v4.1-flash` 真实模型 `/fresh` 复测成功（`compacted (shadowed 5 surface nodes)`，真实摘要 103 chars）。
- **1.8.9 验证（0.4.0-rc.1）**：跨越 0.4.0-alpha.1 → alpha.2 → alpha.3 → rc.1（大更新，插件代码零改动）；逐包比对 pristine alpha.1 与 rc.1 安装树（384 个 `@deepseek-ai/*` 包版本变化，382 个逐文件比对）：`dsh-agent-loop` 移除 `ctx.agentLoop.create()`、`dsh-workspace` 新增 `deleteSession` 且 `workspace/session-stop` 载荷改为 `{ sessionIds }`、`dsh-compaction-basic` 自动压力压缩阈值改为 `thresholdRatio 0.9` / `headroomTokens 32768` 且不再扣输出上限（`compactNow` 签名与结果未变）、新增 `dsh-session-search(-sqlite)` 与流式 `session/searchStream`、新增 `dsh-client-commands` / `dsh-client-input-trigger`（web-app 组合新增 `input-trigger`、`client-commands` 行）、`dsh-ptc-runtime-node` 移除执行模式配置、`dsh-workspace-files` 改用 `WorkspaceLocation`、`dsh-experimental-forge` 拆分六子服务、`cordis` 4.3.0 代码与 4.2.2-alpha.4 相同（仅版本号）；`createFromData` / `sessionData.create` / `Session` 访问器 / `compactNow` / `UiWorkspace.openSession` / `workspaces.list.archivedSessionIds` / `sessions.list.byId[].parentId` 均保留。98 条断言全绿（cordis 4.3.0 + dsh 0.4.0-rc.1 clean install）；隔离 web profile 门禁零跳过、client 组合脚本含插件；mock 端点下 `/fresh`（`compacted (shadowed 7 surface nodes)`，44 chars 摘要）、`/fresh minimal`、`/fresh chat`、故障注入（500，旧会话保留、不归档）、冷启动历史加载与自动跳转全部通过；OpenCode Go `opencode-go/deepseek-v4.1-flash` 真实模型 `/fresh` 复测成功（`compacted (shadowed 5 surface nodes)`，真实摘要 55 chars，新会话继承 `contextWindow: 1000000`）。

完整的版本矩阵、门禁规则、升级检查清单与历史验证结论见 [docs/COMPATIBILITY.md](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/docs/COMPATIBILITY.md)。

## 排障

| 现象 | 可能原因 | 处理 |
|---|---|---|
| 启动日志没有 `[fresh-start] installed` | 插件被门禁跳过，或未加入 profile bundles | 运行 `dsh --dump-config --profile web`，检查是否有 `skipping profile bundle` 与 `- id: fresh-start` |
| `pending (waiting for services: agentPresets, workspaceRegistry)` | profile 缺少提供这两个服务的 `@deepseek-ai/dsh-web-app` | 确认 `dsh.profile.bundles` 含 `@deepseek-ai/dsh-web-app`；用完整 profile 初始化，而不是只装 base |
| `/plugins/dsh-fresh-start/client.js` 返回 404 | 0.2.0 起 client 走组合脚本，裸包路径不再响应 | 检查带 `?rev=` 的组合脚本 URL：`plugins/??…,dsh-fresh-start/client.js,…&rev=<hash>` |
| `dsh plugin add` 装到旧版本 | pnpm `minimumReleaseAge` 冷却 | 用精确版本 `dsh plugin --profile web add dsh-fresh-start@1.8.9` |
| `/fresh` 报 `summarization failed`，没有新会话 | 总结失败（provider/model 缺失、上下文超限、模型无文本） | 旧会话未被归档；检查会话模型与上下文大小后重试 |
| `/fresh <preset>` 被当成裸 `/fresh` 执行 | 旧版命令未声明 `input`，客户端菜单选择丢弃了参数 | 升级到 1.8.1+；确认 `command/run` 的 `args` 非空 |
| 新会话已创建但界面没有自动跳转 | client 半边未加载，或新会话尚未同步到会话列表 | 确认 Plugins 页 client 已启用；1.8.3+ 会 pending + 有界重试，稍等或手动打开新会话 |
| 升级 dsh 后插件整体被跳过 | `engines.dsh` 仍指向旧范围（0.2.x 或旧 rc/alpha） | 安装 1.8.9（`^0.4.0-rc.1`）；0.4.0-alpha.1–alpha.3 宿主用 1.8.8、rc.5/rc.4/rc.3 宿主用 1.8.7、rc.2 宿主用 1.8.5、rc.1 宿主用 1.8.4、alpha.1 宿主用 1.8.3，不要仅授权版本豁免 |
| 升级 dsh 0.4.0-rc.1 后部分第三方插件被跳过 | 它们的 `engines.dsh` 仍指向 0.2.x 或 `<0.4.0` | 逐个升级到 0.4.0 兼容版本，或临时用 `dsh plugin allow-version`。rc.1 实测 `dsh-background-agents`、`dsh-rules-manager`、`dsh-checkpoint-rewind` 被跳过，`dsh-fresh-start` 不在此列 |
| 0.4.0 下 `/fresh` 报 `AGENT_INVALID_OPTIONS` / 新会话创建失败 | 仍在使用 1.8.7 或更早版本，向 `ctx.agents.create()` 传了 `seed` | 升级到 1.8.8+（0.4.0-rc.1 基线用 1.8.9）；新路径为 `sessionData.create` + `agents.createFromData` |
| 出现两个 `/fresh` | profile 的 `cordis.patch.yml` 手工挂载与 bundle 安装重复 | 删除手工挂载行，只保留插件管理器安装 |
| `npm publish` 返回 403 | npm 账号启用了 2FA，普通 token 不能直接发布 | 使用带 bypass-2FA 权限的 token，或交互式 OTP 发布 |
| 安装后 profile 解析不到新版本 | npm registry 可见性有延迟（发布后数分钟） | 等待 `npm view dsh-fresh-start version` 返回新版本后重试 |

## 开发与测试

```sh
npm install   # 安装 devDependencies：@deepseek-ai/dsh-llm 0.4.0-rc.1、@deepseek-ai/dsh-error 0.4.0-rc.1、@deepseek-ai/cordis 4.3.0
npm test
```

测试不需要构建步骤，直接运行 ESM 源码。当前共 **98 条断言**：

- `tests/smoke_test.mjs`（72 条）：命令注册与 `input` 声明、全流程、空上下文、总结失败/创建失败不归档、无 `request/context` 时拒绝创建、seed 的 `request/header` / `request/context` 继承、0.3.0 `requestContext()` 访问器、live `composedPreset` 优先、无 `workspaceRegistry` 降级、`parentSession` 标记、不污染 `deriveMessages()`、provider/model 回退、取消中止、header 异常、preset 参数与别名、参数空白裁剪、Compact-First 分支、`ctx.get` 全局压缩与 `serviceFor` 兜底；mock 验证 0.4.0 的 `sessionData.create` → `agents.createFromData` 路径。
- `tests/client_test.mjs`（19 条）：归档后按 `parentId` 自动跳转、pending 兜底补跳、归档时主动刷新会话列表、0.3.0 `openSession` 首次抛错后的有界重试、重入保护（openSession 同步更新 store）、首帧 loading 不计入新归档、`uiWorkspace.openSession` 与旧宿主 `sessions.open` 回退、`sessions.open` 异常吞掉且不无限重试。
- `tests/cordis_test.mjs`（7 条）：用真实 cordis 4.3.0 验证未 inject 的 `ctx.compaction` 会抛错、`ctx.get('compaction')` 能读取全局引擎、插件激活与 `/fresh` 全流程、seed 从 `requestContext()` 继承路由。

项目结构：

```text
dsh-fresh-start/
├── lib/
│   ├── index.js              # host：/fresh 命令
│   └── client.js             # client：归档后自动跳转
├── cordis.patch.yml          # dsh bundle 挂载清单
├── locale/{en,zh}.json       # Plugins 页显示元数据
├── icon.svg                  # Plugins 页图标
├── docs/                     # 架构、兼容性、Compact-First 规范
└── tests/                    # smoke + client + cordis 测试
```

## 发布

```sh
npm publish     # prepublishOnly 会自动执行 npm test
```

发布物由 `files` 白名单控制，只包含运行所需文件（当前实测 **10 个文件**，约 42.5 kB 压缩包 / 123.7 kB 解压后；`docs/` 与 `tests/` 不会进入安装包）：

```text
lib/index.js  lib/client.js  cordis.patch.yml  locale/en.json  locale/zh.json
icon.svg  package.json  README.md  CHANGELOG.md  LICENSE
```

发布前检查：

1. `package.json` 版本号与 CHANGELOG 一致；
2. `npm test` 全绿；
3. `npm pack --dry-run` 文件列表符合预期；
4. `engines.dsh` 与目标 dsh 版本线一致；
5. README 徽章、兼容性章节已更新。

## 已知局限

- **总结可能超出模型窗口**：总结请求包含 `deriveMessages()` 的完整上下文；超大会话若超过模型上下文上限，总结会失败。此时命令返回 `error`，不创建新会话、不归档老会话，旧会话保持可打开；修复模型/上下文问题后可重试 `/fresh`。
- **空上下文不会执行任何操作**：`deriveMessages()` 为空时没有可继承的内容，命令返回 `error`，不创建空会话、不归档。
- **旧会话缺少 `request/context` 时拒绝创建**：历史恢复需要模型路由元数据；正常会话在首轮请求后都会记录该事件。极旧的 seed 会话若没有，命令会返回 `cannot create seeded session (session log lacks request/context); old session kept (not archived)`，不会制造无法重新加载的新会话。
- **总结可能不带 system 提示**：dsh 0.1.5 起，`session.requestHeader()` 的 canonical header 不再包含 `system`，系统提示改由 `createSystemMessage` / `systemPromptUpdate` 通道下发。插件会在 `system` 存在时透传，缺失时安全省略，因此总结质量可能略低于带系统提示的情况。这是已知的上游行为漂移，尚未改为从新通道提取。
- **压缩不可逆**：Compact-First 对旧会话的 shadow 是持久化事实。若后续总结与创建成功，旧会话随后被归档；若总结失败，旧会话保留但可能已处于压缩后的状态。
- **`minimal` preset 没有压缩引擎**：该模式下始终走纯对话式总结，行为等同于 v1.2.8。
- **归档会遵循宿主的工作树清理策略**：dsh 0.2.2 起，归档会话默认会删除满足条件的 clean worktree（保留 branch 与 commit）；需要保留工作树时，在 **Plugins → worktree** 配置中开启 `retainOnArchive`。`/fresh` 无法按单次操作覆盖该全局策略。
- **自动跳转依赖 client 半边**：在 headless / CLI 场景下没有浏览器运行时，`/fresh` 仍会创建和归档会话，但不会自动切换视图。

## 文档

- [架构与实现](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/docs/ARCHITECTURE.md)
- [兼容性与升级指南](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/docs/COMPATIBILITY.md)
- [Compact-First 规范](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/docs/COMPACT_FIRST_SPEC.md)
- [Issue 自动关闭策略](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/docs/ISSUE_TRIAGE.md)
- [更新日志](https://github.com/orangeofcarl0-sys/dsh-fresh-start/blob/master/CHANGELOG.md)

## License

[MIT](LICENSE)
