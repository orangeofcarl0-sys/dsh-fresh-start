# 兼容性与升级指南

> 适用版本：dsh-fresh-start `1.8.9`。
> 当前基线：dsh `0.4.0-rc.1`。
> 实现细节见 [ARCHITECTURE.md](ARCHITECTURE.md)；用户安装与使用见 [README](../README.md)。

## 目录

- [1. 兼容性策略](#1-兼容性策略)
- [2. 版本矩阵](#2-版本矩阵)
- [3. 宿主门禁规则](#3-宿主门禁规则)
- [4. 插件面契约](#4-插件面契约)
- [5. 安装与发布机制](#5-安装与发布机制)
- [6. 升级检查清单（SOP）](#6-升级检查清单sop)
- [7. 排障手册](#7-排障手册)
- [8. 历史验证结论](#8-历史验证结论)

## 1. 兼容性策略

- **版本号**：遵循 Semantic Versioning。兼容性适配轮升 minor 或 patch；破坏性变更升 major。
- **每轮验证**：dsh 每个发布线（含 rc）做一次完整适配轮——核对官方插件规范、逐项验证宿主机制链、在隔离 profile 中启动并实际执行 `/fresh` 的成功/失败/重启恢复路径，然后升级声明。
- **支持范围**：当前插件只承诺与 `engines.dsh` 声明的范围兼容（`0.4.x` 线）。`0.3.x` 宿主线请使用插件 1.8.7（rc.5/rc.4/rc.3）、1.8.5（rc.2）、1.8.4（rc.1）或 1.8.3（0.3.0-alpha.1）；`0.2.x` 宿主线使用 1.8.2；更早的 `0.1.x` 宿主线使用对应历史版本（见 §2）。
- **dsh 本身处于预发布阶段**：宿主 API 可能在任何 rc 中变化，因此插件每次适配都会重新核对实际安装树，而不是只改版本号。

## 2. 版本矩阵

| 插件版本 | 日期 | dsh 基线 | 性质 |
|---|---|---|---|
| 1.8.9 | 2026-12-27 | 0.4.0-rc.1 | 0.4.0-alpha.1 → rc.1 跨 alpha.2、alpha.3、rc.1 的大更新，**插件代码零改动**：`dsh-agent-loop` 移除 `ctx.agentLoop.create()`；`dsh-workspace` 新增 `deleteSession`、`workspace/session-stop` 改为 `{ sessionIds }`；`dsh-compaction-basic` 自动压力压缩阈值改为 `thresholdRatio 0.9` / `headroomTokens 32768` 且不再扣输出上限、摘要 `maxTokens` 默认 65536 并新增 `minSummaryTokens` 校验与 `reasoningEffort` 复用（`compactNow` 未变）；新增 `dsh-session-search(-sqlite)`（`session/searchStream` 取代 `session/search`）与 `dsh-client-commands` / `dsh-client-input-trigger`（web-app 组合新增 `input-trigger`、`client-commands` 行）；ptc 执行模式收敛、workspace-files 改用 `WorkspaceLocation`、forge 拆分六子服务；cordis 4.3.0 代码与 4.2.2-alpha.4 相同；98 条断言 + 隔离 mock/真实模型端到端 |
| 1.8.8 | 2026-12-24 | 0.4.0-alpha.1 | 0.4.0-alpha.1 大更新：`dsh-agent` 的 `ctx.agents.create()` 拒绝 `seed`（`AGENT_INVALID_OPTIONS`），改为 `ctx.sessionData.create()` → `ctx.agents.createFromData()`；cordis 4.2.2-alpha.3（关联服务键改 `:`、listener 选项对象化）、workspace 存储 v3（environment）、auxiliary-model、新包补齐与 workflow/ralph 移除；插件宿主侧已适配，client 无需改动；98 条断言 + 隔离 mock/真实模型端到端 |
| 1.8.7 | 2026-12-24 | 0.3.0-rc.5（并覆盖 rc.4） | rc.3 → rc.5 小更新：rc.4 允许 `dsh-tool-bash` 执行省略 `description` 并适配终端卡片，rc.5 将同一变更推广到 `dsh-tool-pwsh` 并识别超时转后台标记；`dsh-cua-windows` 二进制更新，其余为版本字符串/commit hash；插件使用的 API 与实现文件逐包比对未变；98 条断言 + 隔离 mock/真实模型端到端；代码零改动 |
| 1.8.6 | 2026-12-16 | 0.3.0-rc.3 | rc.3 是小更新：chat preset 工具白名单与省略 cwd 提示、CUA 默认开启/默认提供技能、user-questions 超时、app-cast overlay、working-directory-context/tool-registry-native 新配置；插件使用的 API 与实现文件逐包比对未变；98 条断言 + 隔离 mock/真实模型端到端；代码零改动 |
| 1.8.5 | 2026-12-15 | 0.3.0-rc.2 | rc.2 是小更新：CUA 移出实验组（`dsh-cua-bundle` 退役、web-app 新增 `cua.patch.yml`）、agent-loop 废弃 `agents` 配置改为告警、api-session-controller 仅注释变化；插件使用的 API 与实现文件逐包比对未变；98 条断言 + 隔离 Web UI 端到端；代码零改动 |
| 1.8.4 | 2026-12-12 | 0.3.0-rc.1 | rc.1 是小更新：仅移除实验性 rewind，插件使用的 API 与实现文件逐包比对未变；声明升级到 rc.1 / cordis 4.2.0；98 条断言 + 隔离宿主真机端到端；代码零改动 |
| 1.8.3 | 2026-12-12 | 0.3.0-alpha.1 | 适配 0.3.0：`Session.events` 移除改用 `requestContext()` / `composedPreset(agent.ctx)`；client 修复 `openSession` 时序竞争与重入；88→98 条断言；真实模型端到端验证 |
| 1.8.2 | 2026-11-19 | 0.2.2-rc.5 | 规范迁移到 `dsh-doc`；核对 rc.2–rc.5 接口；文档补充归档 worktree 清理与 locale 描述；代码零改动 |
| 1.8.1 | 2026-11-09 | 0.2.2-rc.1 | 修复 issue #1：总结失败不再归档；Compact-First 改用 `ctx.get`；命令声明 `input`；seed 补 `stream`/`request/header`/`request/context`；client 改用 `uiWorkspace.openSession` |
| 1.8.0 | 2026-11-06 | 0.2.2-rc.1 | 规范更新适配（配置持久化、sentence case、cordis 4.1.0）；代码零改动 |
| 1.7.2 | 2026-10-24 | 0.2.1-rc.3 | 链路复核；规范与 rc.2 字节相同；代码零改动 |
| 1.7.1 | 2026-10-17 | 0.2.1-rc.2 | 链路复核；发现 pnpm 新版本冷却；代码零改动 |
| 1.7.0 | 2026-10-17 | 0.2.1-rc.1 | 改用 `engines.dsh`；新增 `./icon` 导出；代码零改动 |
| 1.6.1 | 2026-10-11 | 0.2.0-rc.2 | npm 发布准备：locale/icon/发布元数据；代码零改动 |
| 1.6.0 | 2026-09-30 | 0.2.0-rc.2 | 新增 peer 版本门禁；升级 peer 声明；代码零改动 |
| 1.5.1 | 2026-09-13 | 0.1.7-rc.2 | 逐包产物比对；依赖声明对齐；代码零改动 |
| 1.5.0 | 2026-09-12 | 0.1.7-rc.1 | 宿主包拆分（agent-presets → registry）；代码零改动 |
| 1.4.0 | 2026-09-11 | 0.1.5-rc.2 | 移除 dsh-std 轨道；`/fresh` 功能不变 |
| 1.3.5 | 2026-09-11 | 0.1.5-rc.2 | 逐包产物比对；依赖声明对齐；代码零改动 |
| 1.3.4 | 2026-09-10 | 0.1.5-rc.1 | 逐包产物比对；依赖声明对齐；代码零改动 |
| 1.3.3 | 2026-09-09 | 0.1.5-alpha.1 | 逐包产物比对；记录 system prompt 漂移；代码零改动 |
| 1.3.2 | 2026-09-08 | 0.1.3-alpha.2 / 0.1.5-alpha.1 | 子包双线；依赖声明对齐；代码零改动 |
| 1.3.1 | 2026-09-04 | 0.1.2-rc.1 | 逐包产物字节一致；依赖声明对齐；代码零改动 |
| 1.3.0 | 2026-09-03 | 0.1.2-alpha.5 | 跨越式更新适配：preset 继承内联、别名反转、全局 compaction、移除 client-runtime |
| 1.2.10 | 2026-08-25 | 0.1.1-rc.2 | 依赖对齐；引入 dsh-std 双轨（1.4.0 已移除） |
| 1.2.9 | 2026-08-22 | 0.1.1-rc.2 | Compact-First 总结策略 |
| 1.2.8 | 2026-08-22 | 0.1.1-rc.2 | 修复 seeded 会话创建崩溃；新增 `/fresh <preset>` |
| 1.2.7 | 2026-08-20 | 0.1.0-rc.8 | 逐包产物比对；依赖声明对齐；代码零改动 |
| 1.2.6 | 2026-08-18 | 0.1.0-rc.7 | 逐包产物比对；依赖声明对齐；代码零改动 |
| 1.2.5 | 2026-08-16 | 0.1.0-rc.6 | 代码审查修复；补齐依赖与测试基建 |

> 1.2.5 之前的版本未留下完整变更记录。

## 3. 宿主门禁规则

dsh 0.2.0 起，`dsh-app-boot` 在启动时校验每个 profile bundle 的兼容性；不满足时输出 `skipping profile bundle` 并**整体跳过**该插件（0.1.x 是静默加载）。

### 3.1 判定顺序

```text
if (package.json.engines.dsh 存在)
    ok = semver.satisfies(runtimeVersion, engines.dsh, { includePrerelease: true })
else
    ok = 所有 @deepseek-ai/dsh / @deepseek-ai/dsh-* peer
         均满足 semver.satisfies(runtimeVersion, range, { includePrerelease: true })
```

关键点：

- **`engines.dsh` 优先且排他**：只要声明了它，`peerDependencies` 就完全不参与门禁判定。
- **无 `engines.dsh` 时逐个检查 peer**：只检查包名以 `@deepseek-ai/dsh` 或 `@deepseek-ai/dsh-` 开头的依赖；`@deepseek-ai/cordis` 不带 `dsh-` 前缀，不参与校验。
- **预发布参与比较**：门禁使用 `includePrerelease: true`，所以 `^0.4.0-rc.1` 能接受 `0.4.0-rc.1`、`0.4.0` 与后续 `0.4.x`；它不接受 `0.4.0-alpha.1`–`alpha.3`（这些宿主用 1.8.8，其 `^0.4.0-alpha.1` 同时接受 alpha 线与 rc/正式版），也不再接受 `0.3.0` 线及更早基线（rc.5/rc.4/rc.3 用 1.8.7，rc.2 用 1.8.5，rc.1 用 1.8.4，alpha.1 用 1.8.3）。
- **任一 peer 不满足即整体跳过**：不是逐个包降级，而是整个插件不加载。
- **0.3.0 新增精确版本豁免**：`dsh plugin --profile <profile> allow-version <pkg>@<ver> --dsh-version <runtime> --accept-risk`；豁免不改变依赖、不随插件升级或 dsh 升级继承。兼容性升级应优先发新版本，豁免只用于临时验证。

### 3.2 本插件的声明

```json
"engines": {
  "node": "^24.22.3 || >=26.13.1",
  "dsh": "^0.4.0-rc.1"
}
```

`peerDependencies` 仍保留：

```json
"@deepseek-ai/cordis": "~4.3.0",
"@deepseek-ai/dsh-agent-preset-registry": "^0.4.0-rc.1",
"@deepseek-ai/dsh-llm": "^0.4.0-rc.1"
```

peer 的作用是让包管理器解析运行时依赖；门禁只看 `engines.dsh`。

### 3.3 例外与诊断

- 临时豁免：`dsh plugin --profile <profile> allow-version <pkg>@<ver> --dsh-version <runtime> --accept-risk` 可把某插件加入 `compatibility.json` 豁免列表；`revoke-version` 撤销，`version-exemptions` 查看。
- 诊断命令：

  ```sh
  dsh --dump-config --profile web
  ```

  检查输出中是否有 `skipping profile bundle`，以及组合树中是否存在 `- id: fresh-start`。
- 常见误判：声明了 `engines.dsh` 却仍去改 `peerDependencies`，对门禁没有影响。

### 3.4 版本范围的写法建议

- 每轮适配**显式**把 `engines.dsh` 与 peer 范围升级到目标版本，不依赖旧范围继续匹配。
- 预发布版本的 semver 解析在不同 npm / semver 版本下可能有差异；显式升级是最稳妥的做法。
- 不要写 `*` 或过宽的 `>=0.1`：这会掩盖真实的 API 不兼容。

## 4. 插件面契约

### 4.1 运行时 API

| API | 提供方 | 本插件用途 |
|---|---|---|
| `ctx.commands.register(def)` | 宿主命令注册表 | 注册 `/fresh` |
| `ctx.agentPresets.resolve(id)` | `dsh-agent-preset-registry` | 校验 preset、取规范 id |
| `ctx.agentPresets.mount(agentCtx, id)` | `dsh-agent-preset-registry` | 新会话挂载 preset |
| `ctx.agentPresets.composedPreset(agentCtx)` | `dsh-agent-preset-registry` | 读取 agent 作用域当前挂载的 preset |
| `ctx.agentPresets.serviceFor(agent, 'compaction')` | `dsh-agent-preset-registry` | 压缩引擎兜底 |
| `ctx.get('compaction')` | cordis + `dsh-compaction-basic` | 可选读取全局压缩服务 |
| `globalEngine.compactNow(agent, signal, commandId)` | `dsh-compaction-basic` | Compact-First |
| `ctx.sessionData.create(id, meta, { seed, signal })` | `dsh-session-data` | 生成带 header/seed 的可写会话数据（0.4.0 起必经） |
| `ctx.agents.createFromData(data, { agentOptions, setup, signal })` | `dsh-agent` | 用 seed 数据启动 Agent；0.4.0 起 `ctx.agents.create()` 只接受空会话 |
| `ctx.workspaceRegistry.archiveSession(id)` | `dsh-workspace` | 归档老会话 |
| `ctx.workspaceRegistry.resolveByPath(cwd)` | `dsh-workspace` | 解析 workspace |
| `workspace.attachSession(id)` | `dsh-workspace` | 新会话归属 |
| `session.requestHeader()` | `dsh-session` | 取 `config` / `system` |
| `session.requestContext()` | `dsh-session` | 取最新模型路由元数据（0.3.0 权威入口） |
| `session.deriveMessages()` | `dsh-session` | 取上传上下文 |
| `ctx.llm.stream(options)` | `dsh-llm` | 总结请求 |
| `BlockAssembler` / `createUserMessage` | `dsh-llm` | 聚合流、构造消息 |
| `ctx.workspaces.list` / `ctx.sessions.list` / `ctx.sessions.refresh()` / `ctx.uiWorkspace.openSession` | dsh Web client runtime | 归档监听与跳转 |

### 4.2 包形态契约

| 声明 | 值 | 作用 |
|---|---|---|
| `dsh.bundle.patch` | `./cordis.patch.yml` | 告诉宿主如何把插件插入 cordis 组合树 |
| `cordis.patch.yml` | `- insert: - id: fresh-start, name: dsh-fresh-start` | 实际挂载项 |
| `dsh.client.platform` | `"web"` | client 半边只在 Web 平台加载 |
| `exports["./client"]` | `./lib/client.js` | client 组合脚本的入口 |
| `exports["./package.json"]` | `./package.json` | 宿主读取包元数据 |

### 4.3 展示元数据契约

| 项 | 位置 | 要求 |
|---|---|---|
| 标题/描述 | `locale/en.json`、`locale/zh.json` 的 `meta.title` / `meta.description` | 宿主经 `${specifier}/locale/en.json` 子路径读取；缺失时卡片退化为默认文案 |
| 英文标题风格 | `locale/en.json` | sentence case，例如 `Fresh Start` |
| 图标 | 顶层 `icon` 字段；缺失时回退 `./icon` 导出 | SVG / PNG / JPEG / WebP，≤ 256 KiB，必须位于包内 |
| 子路径导出 | `exports["./locale/*.json"]`、`exports["./icon"]` | 缺任一项，宿主读不到对应资源 |

### 4.4 发布物契约

`files` 白名单只包含运行所需文件：

```text
lib/  cordis.patch.yml  locale/*.json  icon.svg  README.md  LICENSE  CHANGELOG.md
```

`npm pack --dry-run` 当前实测为 10 个文件、约 45.8 kB 压缩包 / 134.3 kB 解压后（1.8.9）。`tests/`、`docs/`、`node_modules/` 不会进入安装包。

## 5. 安装与发布机制

### 5.1 pnpm 新版本冷却

dsh 0.2.1 起，`dsh plugin add <pkg>` 受 pnpm `minimumReleaseAge` 约束，默认不会选中刚发布不久的版本。表现是：npm 上已有新版本，但 `dsh plugin add` 仍解析到旧版本。

处理方式：使用精确版本。

```sh
dsh plugin --profile web add dsh-fresh-start@1.8.9
```

插件管理器会把该版本写入 profile 的 `pnpm-workspace.yaml` 的 `minimumReleaseAgeExclude`。这是预期行为，不是插件缺陷。

### 5.2 npm 发布可见性延迟

`npm publish` 返回 `+ dsh-fresh-start@x.y.z` 后，registry 的版本列表可能仍有数分钟延迟。发布后不要立刻用 `npm view` 判定失败，轮询到新版本出现再执行安装。

### 5.3 2FA 与发布权限

npm 账号启用 2FA 时，普通 token 发布会返回 403。需要使用带 bypass-2FA 权限的 token，或交互式 OTP。

npm 自 2026-07-31 起限制 bypass-2FA granular token 执行敏感的包管理操作：删除 dist-tag 等操作必须走交互式 2FA（实测 `npm dist-tag rm` 返回 403 `Granular access tokens that bypass two-factor authentication may not perform this action`，请改用 npmjs.com 包页面或 `npm login --auth-type=web` 后的交互式会话）。npm 并计划自 2027-01 起取消 bypass-2FA token 的直接发布，后续发布应改用 trusted publishing（OIDC）、staged publishing 或交互式登录。

### 5.4 安装即启用

dsh 0.2.0 起，`dsh plugin add` 会自动把包加入 profile 的 `dsh.profile.bundles`。不需要手工编辑 profile 的 `cordis.patch.yml`；手工再挂一次会产生两个 `/fresh` 实例。

### 5.5 发布通道与版本号（dist-tag）

发布通道只按目标 dsh 版本线是 **rc** 还是 **alpha** 决定，与 dsh 自身的 npm dist-tag（`latest` / `next` / `alpha`）无关：

- 目标 dsh 为 **rc** 版本或正式版（含 `0.4.0-rc.1`）→ 版本号 `x.y.z`，发布到 `latest`；
- 目标 dsh 为 **alpha** 版本（如 `0.4.0-alpha.1`）→ 版本号 `x.y.z-dev.N`（如 `1.8.8-dev.1`），发布到 `dev`。

`dev` 只承载 `-dev.N` 预发布版本，正式版本号 `x.y.z` 不占用 `dev`。alpha 线转入 rc/正式版时，把开发版本定版为同一 `x.y.z` 再发布到 `latest`（例如 `1.8.8-dev.1` → `1.8.8`）。

历史例外：1.8.8（目标 dsh `0.4.0-alpha.1`）当时以正式版本号直接发布到 `dev`，该版本号已定版不可重发；`dev` 标签目前仍指向 1.8.8，需在交互式 2FA 下移除（npmjs.com 包页面，或 `npm login --auth-type=web` 后执行 `npm dist-tag rm dsh-fresh-start dev`；bypass-2FA granular token 会被 registry 以 403 拒绝，见 §5.3）。自 1.8.9 起按上述规则执行（1.8.9，`0.4.0-rc.1`，发布到 `latest`）。

## 6. 升级检查清单（SOP）

每轮 dsh 更新后按以下顺序执行：

1. **确认版本**
   - 本机 `dsh --version`；
   - npm 上的目标版本与 dist-tag；
   - 当前插件版本与 `engines.dsh`。

2. **阅读发布说明**
   - 逐条筛出与插件相关的变更：插件管理、插件规范、client 交付、会话/压缩/命令 API。

3. **核对官方规范**
   - 对比 dsh 内置 `dsh-doc` skill 的文件内容（旧名 `cordis-plugin-development`，rc.5 起合并；0.3.0 起位于 `@deepseek-ai/dsh-agent-preset/skills/dsh-doc`），尤其 `references/host-plugin.md`、`references/plugin-details.md`、`references/configuration.md`、`references/upgrading.md`、`references/dsh-version.md`；
   - 关注新增章节（例如 0.2.2 的「Persist your own configuration」、0.3.0 的版本豁免）与 display checklist 变化。

4. **核对机制链**
   - 门禁：`unmetRequirements` 的 `engines.dsh` 优先级；0.3.0 起额外核对 `compatibility.json` 精确豁免；
   - 展示：`iconOf` 的双路径、locale 子路径解析；
   - client：`dsh.client.platform` + `exports["./client"]` 扫描条件；
   - 组合：`dsh.bundle.patch` 与 `- insert:` patch 形态。

5. **核对 API**
   - 按 §4.1 逐项 grep 实际安装树，确认服务名、方法签名、返回形状未变；
   - 0.4.0 重点：`dsh-agent` 的 `ctx.agents.create()` 只创建空会话并拒绝 `seed`（`AGENT_INVALID_OPTIONS`），seeded 会话必须走 `ctx.sessionData.create()` → `ctx.agents.createFromData()`；`cordis` 4.2.2-alpha.3 的关联服务键 `remote.<ns>` / `connection.authentication` / `uiSession.sessionStatus` 改为 `:`（本版仍临时兼容 `.`），`ctx.on/once` 第三参数改为 `EventOptions` 对象（本插件不直接注册事件）；`agent/request-error` 由 `agent/request-finish` 取代（本插件不订阅）；`dsh-compaction(-basic)` 内部策略扩展但 `compactNow` 签名与结果字段未变；`dsh-workspace` v3 environment、`dsh-session` 新增 `environment/change` 已知事件；`dsh-llm` 自动按上下文窗口压低输出上限；
   - 0.4.0-rc.1 重点（alpha.2 / alpha.3 / rc.1）：`dsh-agent-loop.create()` 已移除；`workspace/session-stop` 载荷改为 `{ sessionIds }` 并新增 `deleteSession` / `workspace/session-deleted`（本插件不监听该事件，`archiveSession` 调用不变）；`dsh-compaction-basic` 压力阈值默认值改为 `thresholdRatio 0.9` / `headroomTokens 32768` 且不再扣输出上限，摘要 `maxTokens` 默认 65536、新增 `minSummaryTokens` 配置校验，自动压力压缩不再先跑 `toolResultPruner`，摘要请求复用当前路由 `reasoningEffort`（`compactNow` 手动压缩路径未变）；新会话内容搜索 `ctx.sessionSearch` 与流式 `session/searchStream` 取代 `session/search`；web-app 组合新增 `input-trigger`、`client-commands` 行与 `dsh-client-commands` / `dsh-client-input-trigger` 包；`dsh-ptc-runtime-node` 移除 `executionMode` / `scriptPersistence` / `replScoped`；`dsh-workspace-files` 改用 `WorkspaceLocation`；`dsh-experimental-forge` 拆分六子服务；`cordis` 4.3.0 与 4.2.2-alpha.4 代码相同（仅版本号）；`types` 声明迁移到 `@deepseek-ai/dsh-llm/types`（本插件为纯 JS，无影响）；
- 0.3.0 重点：`Session` 不再暴露 `.events`，`requestContext()` / `composedPreset()` 成为权威入口；`openSession` 在会话未就绪时会抛错；rc.1 移除实验性 rewind，并新增 session panel activity actions slot；rc.3 收紧内置 chat preset（工具白名单与省略 cwd 提示）并默认启用 CUA；rc.4/rc.5 允许 `bash`/`pwsh` 执行省略 `description`（模型 schema 仍要求）并更新终端卡片与 CUA Windows 二进制；本插件不消费这些 UI/工具配置，`/fresh chat` 仍可解析挂载；
   - 注意默认值或错误类型的变化（例如 permission preset 的 approval 策略）。

6. **隔离环境端到端验证**
   - 使用独立的 `DSH_HOME` / 测试 profile，不触碰生产 profile；
   - 从 npm 或 tarball 安装目标版本；
   - `dsh --dump-config` 确认零跳过、entry 进组合树；
   - 启动 web profile，确认 `[fresh-start] installed: /fresh command registered`；
   - 请求 client 组合脚本，确认 200 且内容含 `__ModuleLoader__`；
   - 调用宿主 `readPluginMeta`，确认双语标题、描述与 icon 均正确；
   - **实际执行 `/fresh`**：成功路径（创建 + 归档 + 自动跳转）、总结失败路径（旧会话保留、不归档）、服务重启后 seed 会话历史加载；
   - `/fresh <preset>` 的 `command/run.args` 非空，新会话 header 的 `agentPreset` 为目标值。

7. **升级与回归**
   - 更新 `engines.dsh`、peer/devDeps、cordis 范围；
   - `npm install` 后运行 `npm test`（98 条断言）；
   - 更新 README 徽章与兼容性章节、CHANGELOG；
   - 按 §5.5 确定版本号与发布通道：dsh alpha 线用 `x.y.z-dev.N` 发布到 `dev`，dsh rc/正式版定版为 `x.y.z` 发布到 `latest`；`dev` 不占用正式版本号；
   - 提交；只有收到明确推送指令后才 push / publish；
   - 本机用精确版本重新安装，重启 `dsh web` 验证。

## 7. 排障手册

| 现象 | 根因 | 处理 |
|---|---|---|
| 日志没有 `[fresh-start] installed` | 门禁跳过，或插件不在 profile bundles | `dsh --dump-config --profile web` 查 `skipping profile bundle` 与 `- id: fresh-start`；核对 `engines.dsh` |
| `pending (waiting for services: agentPresets, workspaceRegistry)` | profile 缺少 `@deepseek-ai/dsh-web-app` | 确认 `dsh.profile.bundles` 含 `@deepseek-ai/dsh-web-app`；用完整 default profile 初始化 |
| `/plugins/dsh-fresh-start/client.js` 404 | 0.2.0 起 client 走组合脚本 | 检查 `plugins/??…,dsh-fresh-start/client.js,…&rev=<hash>` |
| `dsh plugin add` 装到旧版本 | pnpm `minimumReleaseAge` 冷却 | 用精确版本 `dsh-fresh-start@x.y.z` |
| `/fresh` 创建了新会话但没有摘要（≤1.8.0） | 总结失败：provider/model 缺失、上下文超限、模型无文本 | 1.8.1 起不会创建新会话；看返回文本的 `summarization failed (…)`，旧会话保持可打开 |
| `/fresh <preset>` 参数被忽略 | 旧版命令未声明 `input`，客户端菜单选择丢弃参数 | 升级到 1.8.1+；确认 `command/run` 的 `args` 非空 |
| 新会话已创建但未自动跳转 | client 未加载；或 client 仍调用旧 `sessions.open`；或 `openSession` 在 Session Controller 就绪前抛错；或会话列表尚未同步 | 升级到 1.8.3+（pending + 有界退避重试；0.4.0-rc.1 基线用 1.8.9，0.4.0-alpha.1–alpha.3 用 1.8.8，rc.5 基线用 1.8.7，rc.3/rc.4 用 1.8.6，rc.2 用 1.8.5）；确认 Plugins 页 client 已启用；仍不跳转时手动打开新会话，并检查浏览器控制台是否有 `gave up opening child` |
| seed 会话重启后「历史加载失败」或停在「载入历史」 | seed 缺 `request/header` / `request/context`，或 `assistant/message` 缺 `stream`；0.3.0 冷启动首次载入投影可能较慢 | 升级到 1.8.3+（0.4.0-rc.1 基线用 1.8.9，0.4.0-alpha.1–alpha.3 用 1.8.8，rc.5 基线用 1.8.7，rc.3/rc.4 用 1.8.6，rc.2 用 1.8.5）；该版本补齐三类事件并使用 `requestContext()`；冷启动首次打开 seed 会话可等待投影加载完成 |
| `/fresh` 归档后工作树被删除 | dsh 0.2.2 起归档默认清理满足条件的 clean worktree（保留 branch/commit） | 在 **Plugins → worktree** 开启 `retainOnArchive`，或在归档前 `git worktree lock` 目标工作树 |
| `/fresh` 报 `session log lacks request/context` | 旧会话日志没有模型路由元数据（极旧 seed 会话），或 0.3.0 上仍在用 1.8.2（`Session.events` 已移除） | 升级到 1.8.3+；旧会话保留；在新会话中重新执行 `/fresh`，或先正常发起一轮请求 |
| 升级 dsh 0.3.0 后多个第三方插件被跳过 | 它们的 `engines.dsh` / peer 仍指向 0.2.x | 逐个升级到 0.3.0 兼容版本；临时验证可用 `dsh plugin allow-version`，但不要作为长期方案。rc.1 实测 `dsh-better-sidebar`、`dsh-large-proj-perf`、`dsh-plugin-message-edit`、`dsh-rules-manager` 仍被跳过，`dsh-fresh-start` 不在此列 |
| 升级 dsh 0.4.0-rc.1 后部分第三方插件被跳过 | 它们的 `engines.dsh` 仍指向 0.2.x 或 `<0.4.0` | 逐个升级到 0.4.0 兼容版本；临时验证可用 `dsh plugin allow-version`。rc.1 实测 `dsh-background-agents@0.10.3`、`dsh-rules-manager@1.7.0`、`dsh-checkpoint-rewind@0.6.45` 被跳过，`dsh-fresh-start` 不在此列 |
| 出现两个 `/fresh` | 手工 patch 与 bundle 安装重复 | 删除 profile `cordis.patch.yml` 中的手工挂载行 |
| `npm publish` 403 | 2FA 限制 | 使用 bypass-2FA token 或 OTP |
| 安装后仍解析旧版本 | registry 可见性延迟 | 等 `npm view dsh-fresh-start version` 返回新版本 |
| 总结质量下降 / 缺少系统提示 | dsh 0.1.5 起 canonical header 不再含 `system` | 已知上游漂移；插件在 `system` 存在时透传，缺失时省略 |
| 0.4.0 下 `/fresh` 报 `new session FAILED (... AGENT_INVALID_OPTIONS ...)` | 仍安装 1.8.7 或更早版本，仍向 `ctx.agents.create()` 传 `seed` | 升级到 1.8.8+（0.4.0-rc.1 基线用 1.8.9）；确认日志有 `sessionData.create` 路径的 `new session ... started` |
| 0.4.0 升级后默认标题/Timeline/翻译模型或计费变化 | `auxiliary-model` 统一辅助模型，默认优先账户/API key 的 DeepSeek Flash | 在 **Settings → Models** 或对应插件配置里显式指定主模型/辅助模型；需要关闭标题上传时设置 `session-log-deepseek.config.enabled: false` |

## 8. 历史验证结论

### 8.1 dsh 0.4.0-rc.1（插件 1.8.9）

0.4.0-rc.1 覆盖 `0.4.0-alpha.1` 之后的三个预发布（alpha.2、alpha.3、rc.1，均发布于 2026-12-26），属于大更新，但**对插件代码零改动**。逐包比对使用 npm registry 的 pristine alpha.1 与 rc.1 安装树：`@deepseek-ai/*` 共 384 个包版本变化，其中 382 个已下载逐文件比对（`dsh-cua-macos` / `dsh-cua-windows` 仅记录版本变化，未下载比对二进制）；`dsh` 包内 `docs/upgrade-guide` 在 rc.1 新增 `v0.4.0-alpha.2` 15 篇指南与 `v0.4.0-alpha.3` 1 篇（`llm-type-map-declarations`），并把 `compaction-pressure-trigger` 归到 `v0.4.0-alpha.1`。

- **与插件相关且兼容的变化**：
  - `dsh-agent-loop` 移除 `ctx.agentLoop.create()`（官方指南要求改用 `ctx.agents.create()`）；`dsh-agent` 的 `ctx.agents.createFromData(data, { agentOptions, setup, signal })`、`ctx.sessionData.create(id, meta, { seed, signal })` 与 `AGENT_INVALID_OPTIONS` 校验未变；`dsh-session-data(-persisted)` / `dsh-session-store` 源码未变。
  - `dsh-workspace` 新增 `deleteSession()`（永久删除含 subagent/side 后代的会话集合）、`workspace/session-stop` 载荷由 `{ sessionId }` 改为 `{ sessionIds }`、新增 `workspace/session-deleted`；`archiveSession(id, { stopActivity? })`、`resolveByPath(path)`、`attachSession(id)` 行为未变（存档前仍经 `workspace/session-activity` 检查；本插件归档时旧会话已 idle）。
  - `dsh-compaction-basic` 只改自动压力压缩与摘要请求：压力触发阈值不再扣请求输出上限，默认 `thresholdRatio` 0.8→0.9、`headroomTokens` 65536→32768；摘要 `maxTokens` 跟随已配置的 headroom、否则默认 65536；未配置 `summarizationProvider/Model` 时触发阈值必须给摘要留出 `minSummaryTokens`，否则该模型首次请求后的步骤跳过自动压缩、切换该模型以 `MODEL_SWITCH_COMPACTION_FAILED` 失败；自动压力压缩不再先跑 `ctx.toolResultPruner`；摘要模型与当前路由一致时沿用该请求的 `reasoningEffort`。`compactNow(agent, signal, sourceCommandId?)` 与 `CompactionResult` 未变；`dsh-compaction` 仅类型导入路径变化。
  - `dsh-llm` 仅新增图片坐标空间（`coordinateSpace` / `image_resize_notice`）与 `@deepseek-ai/dsh-llm/types` 类型导出；`ctx.llm.stream(options)`、`BlockAssembler`、`createUserMessage` 及 `GenerateOptions`（`purpose` / `maxTokens` / `sessionId` / `signal`）未变。`dsh-session` 仅类型导入路径与格式化变化，`requestHeader()` / `requestContext()` / `deriveMessages()` 与 seed 校验（`assistant/message.stream`、`request/header`、`request/context`）未变。
  - `dsh-commands` / `dsh-cmdline` / `dsh-agent-preset-registry`（`resolve` / `mount` / `composedPreset` / `serviceFor`）/ `dsh-agent-preset`（仅 `dsh-doc/references/packages.md` 增补新包）/ `dsh-app-boot`（门禁 `engines.dsh` 优先与精确豁免规则不变）/ `dsh-package-manifest` / `dsh-api-workspace-controller` 源码/API 未变。
  - `cordis` 4.2.2-alpha.4 → 4.3.0 仅 `package.json` 版本号变化（代码零差异）；`cordis-plugin-include/loader/timer`、`cosmokit`、`schemastery` 同样只改版本号。
- **其他显著变化（本插件不消费）**：
  - 新会话内容搜索：新增 `@deepseek-ai/dsh-session-search`、`dsh-session-search-sqlite`、`dsh-util-text-detection` 与 `unicode-case-folding`；base 新增 `session-search-sqlite` 行（web-app 开启 `warmup: true`）；一元 Remote 端点 `session/search` 移除，改为流式 `session/searchStream`，客户端 `sessions.search()` 改为 `sessions.searchStream()`；`sessionQuery` 的 `openAt` 不再影响内容搜索。
  - 新客户端包 `dsh-client-commands` 与 `dsh-client-input-trigger`：`ui-commands` 改为从前者导入 `commandUi` 定义、`ui-input-trigger` 只保留候选菜单；web-app 组合树新增 `input-trigger` 与 `client-commands` 行（位于 `ui-input-trigger` / `ui-commands` 之前）。
  - `dsh-ptc-runtime-node` 移除 `executionMode` / `scriptPersistence` / `replScoped` 与 `./configuration`（固定 `scoped-repl` 求值器）；`dsh-workspace-files` 六个 RPC 改用 `(sessionId, location: { path, hostId? }, …)` 与绝对路径、`WorkspaceFileScope.roots`；`dsh-experimental-forge` 把变更请求调用拆到 `ctx.forge.status/actions/code/review/discussion/viewer`；`dsh-cua` 改为加载预构建辅助程序（接受但忽略 `sourceSigning` / `buildTimeoutMs`）；`dsh-subagent` 的 fork 继承语义调整；`dsh-agent-team` 菜单会保存新根会话的默认 Team 开关；`dsh-llm-pi-ai` 的 pi-ai 仍为 1.12.0、模型目录未变（仅 `.d.ts` 调整）。
  - 客户端 UI：侧边栏会话搜索改流式并按 `searchRetryMs` / `searchRetryMaxMs` 轮询索引；会话与工作区搜索行、对话输入区/草稿编辑器/队列（QueueDock）等大量交互调整；`dsh-client-modules` 将 boot-graph 顺序与注入逻辑拆到 `src/boot-graph.ts`（`orderByModuleGraph` / `bootInjections` 导出，`window.__ModuleLoader__.load` 注册约定不变）。`dsh-client-ui-session` 源码未变；`dsh-client-ui-workspace` 的 `UiWorkspace.openSession` / `navigation.ts` 未变；`dsh-api-session-controller` 客户端 `sessions.list` 快照（`ids` / `byId[].parentId`）与 `refresh()` 未变。`lib/client.js` 代码零改动。
- **包集合变化**：alpha.1 → rc.1 仅新增 5 个 `@deepseek-ai` 包（`dsh-client-commands`、`dsh-client-input-trigger`、`dsh-session-search`、`dsh-session-search-sqlite`、`dsh-util-text-detection`）与 `unicode-case-folding`，移除传递依赖 `acorn-walk`；`dsh-web-frontend` 仅重建产物（index 哈希更新）。
- **门禁与声明**：1.8.9 显式升级为 `engines.dsh: ^0.4.0-rc.1`、cordis `~4.3.0`、peers `dsh-agent-preset-registry ^0.4.0-rc.1` / `dsh-llm ^0.4.0-rc.1`；`^0.4.0-rc.1` 不再接受 alpha.1–alpha.3，因此 0.4.0-alpha.1/2/3 宿主继续使用 1.8.8（`^0.4.0-alpha.1`），0.3.x 基线保留在 1.8.7/1.8.5/1.8.4/1.8.3。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；devDeps 为 cordis 4.3.0 + dsh 0.4.0-rc.1，clean install 不需要 `--legacy-peer-deps`。
- **隔离宿主验证（mock OpenAI-compatible 端点，本地 3199）**：从 default web template 初始化独立 `DSH_HOME` / `web` profile 并安装 tarball；`--dump-config` 门禁零跳过，包含 `- id: fresh-start` 与 rc.1 新增 `session-search-sqlite` / `input-trigger` / `client-commands` / `ui-cua` 行；启动日志 `[fresh-start] installed: /⁠fresh command registered`；client 组合脚本返回 200 且含 `dsh-fresh-start/client.js` 与 `RETRY_DELAYS_MS`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 7 surface nodes); summarized (44 chars); new session … started (with summary); archived …`，新会话 header `parentSession` 指向旧会话、`agentPreset: "standard"`、`request/header` 与 `request/context` 为 `mock/mock-model` / `contextWindow: 100000`；旧会话归档、`workspace.json` v3 `archivedSessionIds` 累积并归属 workspace，Web UI 自动跳转；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary); summarized (44 chars); … archived …`，新会话 `agentPreset: "minimal"`，UI 显示极简模式并自动跳转；
  - `/fresh chat`：同一降级路径，新会话 `agentPreset: "chat"`，UI 显示聊天模式，确认 rc.1 收紧后的 chat preset 仍可解析挂载；
  - 故障注入（mock 返回 500）：`compaction skipped (…); summarization failed (500: …); old session kept (not archived)`，未创建新会话、旧会话未归档，失败命令记录落盘；
  - 服务重启（冷启动）后最新 seed 会话历史约 1.4 秒载入，显示聊天模式、`Mock Model`、摘要与失败命令记录。
- **真实模型复测（OpenCode Go / `deepseek-v4.1-flash`）**：独立 `DSH_HOME`（凭据文件复制自本机 `.dsh/.credentials.yaml`，未改动生产凭据），隔离 `web` profile 安装 tarball 并声明 `opencode-go` provider：
  - 首轮真实回复正常（6 秒，「已记住。」）；
  - `/fresh`：`compacted (shadowed 5 surface nodes); summarized (55 chars); new session … started (with summary); archived …`；
  - 新会话 header `parentSession` 指向旧会话、`agentPreset: "standard"`，`request/header` 与 `request/context` 继承 `opencode-go/deepseek-v4.1-flash` / `contextWindow: 1000000`；Web UI 自动跳转到新会话并渲染真实摘要，模型显示 `DeepSeek V4.1 Flash (OpenCode)`；`archivedSessionIds` 含旧会话。
- **生产 profile 现状（该轮验证时）**：本机 `web` profile 已安装 `1.8.8`（`engines.dsh: ^0.4.0-alpha.1`，在 rc.1 门禁下不被跳过），`dsh --profile web --dump-config` 包含 `- id: fresh-start`；仍被跳过的第三方 bundle 为 `dsh-background-agents@0.10.3`、`dsh-rules-manager@1.7.0`、`dsh-checkpoint-rewind@0.6.45`。验证时 3080 上无运行中的 `dsh web` 进程。待 1.8.9 发布后按流程拉回生产。

### 8.2 dsh 0.4.0-alpha.1（插件 1.8.8）

0.4.0-alpha.1 是大更新。逐包比对使用 npm 安装的 pristine 0.3.0-rc.5 树与本机 0.4.0-alpha.1 安装树（`dsh` 包内 `docs/upgrade-guide/v0.4.0-alpha.1` 共 11 篇指南：`agent-carrier`、`auxiliary-models`、`cordis-associate-colon`、`cordis-event-options`、`job-registry-detach`、`new-file-preview-removal`、`pi-ai-1-11-model-catalog`、`subagent-parent-options`、`workspace-client-environments`、`workspace-environment`、`workspace-identity-by-id`）。

- **插件必须适配的破坏点：`ctx.agents.create()` 不再接受 seed**。`dsh-agent` 将创建接口拆分为空会话 / 数据启动 / 恢复三条路径：`ctx.agents.create(options)` 只创建空会话，传入 `seed`、`isSeeded`、`inheritedEventCount` 或 `parentSource` 会抛 `HarnessError`（`AGENT_INVALID_OPTIONS`：「ctx.agents.create() starts an empty Session. Use ctx.agents.createFromData() to import or fork history.」）。新契约是先 `await ctx.sessionData.create(sessionId, meta, { seed, signal })` 取得可写 `SessionData`，再 `await ctx.agents.createFromData(data, { agentOptions, setup, signal })` 启动 Agent；`cwd` / `agentPreset` / `parentSession` 等创建元数据随 `meta` 写入会话 header，数据所有权在调用 `createFromData` 时转移。插件 1.8.8 已按此改造 `createSeededSession`，并在 `inject` 中加入 `sessionData`；`signal` 在交接前取消时主动 `data.close()`，交接后由宿主负责清理。1.8.7 及更早版本在 0.4.0 上会在创建阶段失败（总结与压缩成功、旧会话不归档）。
- **Agent / LLM 其他变化**：`agent/request-error` 事件由 `agent/request-finish` 取代，支持在 `max-tokens`（含输出上限被自动压低）或 context overflow 后通过 `beforeResend` 重试；新增 `agent/paused` / `agent/resumed`、`Agent.wake()`、initiator scope；`agentCarrier` 导出移除，改用 `scopeTarget(agent, agent)`（`agentEvents` 默认已处理）。`dsh-llm` 新增按上下文窗口自动压低请求输出上限（保留至少 1024，低于请求的 `maxTokens` 时在 `max-tokens` finish 上带 `maxTokens`），新增 `traceId` 诊断字段；`ctx.llm.stream(options)` 接口未变，本插件 `maxTokens: 2000` / `purpose: 'compaction'` 仍有效。本插件不订阅上述 agent 事件、不直接使用 `agentCarrier`。
- **Compaction 内部增强**：`compactNow(agent, signal, sourceCommandId?)` 与 `CompactionResult`（`shadowedSeqs` / `shadowedRange` / `shadowedTokenCount` / `summarySeq`）未变；`dsh-compaction-basic` 在 checkpoint 中引用最近对话/工具调用，新增 `quoteRatio`/`quoteTokens`、`summaryToolResultLimits`、`minSummaryTokens`、`maxSummaryOmissions`、`maxPressureFailures`，并在默认摘要模型失败时尝试当前选中模型；`dsh-compaction` 的 `CompactionCheckpointSource` 增加 `sourceCommandId` 类型归属。插件读取字段不变。
- **Session 与 workspace v3（environment）**：`dsh-session` 新增 `environment/change` 已知事件并保留退役的 `tool-workflow/*` 读取；`Session.requestHeader()` / `requestContext()` / `deriveMessages()` 与 seed 校验未变。`dsh-workspace` 的 `workspace` 存储域升级到 `version: 3`：`Workspace.path` 与 `status()` 移除，新增 `environments` 表与 `defaultEnvironmentId`，`resolveByPath(path)` 返回主目录匹配的第一个 workspace，`attachSession(id)` 接受任何存在会话、拒绝已被其他 workspace 占用的会话。插件仍使用 `resolveByPath(cwd)` + `attachSession(newId)`，实测新会话正确进入 workspace（`workspace.json` 为 v3，含 environment 与 resources）。该存储升级不可被 0.3.x 回读，回退需恢复 `storages/workspace.json` 与 `schedule.json` 备份（见官方指南）。
- **Cordis 4.2.2-alpha.3 与插件规范**：`cordis` 4.2.1 → 4.2.2-alpha.3（`cosmokit` 1.10.2-alpha.3、`schemastery` 3.20.2-alpha.3、cordis-plugin-* 1.2.2/1.3.2-alpha.3）。关联服务键从 `remote.<ns>` / `connection.authentication` / `uiSession.sessionStatus` 改为 `:`，本版对 `.` 仍静默归一化（后续版本移除）；`ctx.on()` / `ctx.once()` 第三参数不再接受 boolean 简写，须为 `EventOptions` 对象。本插件不声明 associated key，也不调用 `ctx.on/once`，`ctx.get('compaction')` 为普通服务键读取，不受影响；`engines.dsh` / peer 门禁规则未变。
- **包集合与功能变化**：新增 `dsh-auxiliary-model`（统一辅助模型配置，标题/Timeline 报告/翻译默认走 DeepSeek Flash 的账户/API key/主模型链，auto review 默认仍用主模型）、`dsh-client-ui-code-viewer`（只读 CodeMirror 代码查看器）、`dsh-client-ui-worktree`（新会话 Git worktree 选项）、`dsh-exec-host-policy`（会话执行主机策略）、`dsh-progress-updates`、`dsh-session-environment`；移除 `dsh-agent-tool-presentation`、`dsh-client-ui-workflow-run`、`dsh-experimental-ralph-bundle`、`dsh-tool-exec-host`、`dsh-tool-ralph`、`dsh-tool-workflow`、`dsh-workflow`、`dsh-workflow-ptc`。`dsh-web-app` 挂载 code viewer 并移除 workflow 节点与 `newFilePreview` 开关；Web 端在提供 `profileContext.runtimeVersion` 时也启用 telemetry；`pi-ai` 1.10 → 1.11 移除 57 个模型、下调 30 个模型容量/输出上限并移除 2 个模型的 reasoning 档位（`opencode-go/deepseek-v4.1-flash` 未受影响，真实模型复测通过）。
- **Client 链路核对**：`UiWorkspace.openSession`、`workspaces.list` 的快照字段（含 `archivedSessionIds`、`phase`）、`sessions.list` 的 `ids` / `byId` 与 `parentId`（由客户端 `SessionSummary.parentSessionId` 投影为 `parentId`）、`sessions.refresh()` 均保留；workspace follow 新增 `environment`/`environmentRemoved` 增量与 Edit workspace 对话框，但不影响本插件只读归档集与跳转。`lib/client.js` 代码零改动。
- **门禁与声明**：1.8.8 显式升级为 `engines.dsh: ^0.4.0-alpha.1`、cordis `~4.2.2-alpha.3`、peers `^0.4.0-alpha.1`；rc.5/rc.4/rc.3 基线保留在 1.8.7，rc.2 在 1.8.5，rc.1 在 1.8.4，0.3.0-alpha.1 在 1.8.3。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；devDeps 为 cordis 4.2.2-alpha.3 + dsh 0.4.0-alpha.1，clean install 不需要 `--legacy-peer-deps`。smoke / cordis 测试的 mock 已改为断言 `sessionData.create` → `agents.createFromData`（且 `agents.create` 若被误用会直接失败）。
- **隔离宿主验证（mock OpenAI-compatible 端点，本地 3199）**：从 default web template 初始化独立 `DSH_HOME` / profile 并安装 tarball；`--dump-config` 门禁零跳过并包含 `- id: fresh-start`；启动日志出现 `[fresh-start] installed: /fresh command registered`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 5 surface nodes); summarized (58 chars); new session ... started; archived ...`，新会话归属 workspace 并自动跳转；`workspace.json` 为 v3，`archivedSessionIds` 含旧会话；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary); summarized (58 chars); ... archived ...`，新会话为极简模式并自动跳转；
  - 故障注入（mock 返回 500）：`compaction skipped (...); summarization failed (500: ...); old session kept (not archived)`，无新会话、旧会话仍在 workspace 且未归档；
  - 服务重启后最新 seed 会话历史正常加载（冷启动首次投影约数秒），显示极简模式、`Mock Model` 与已持久化的失败命令记录。
- **真实模型复测（OpenCode Go / `deepseek-v4.1-flash`）**：独立 `DSH_HOME` + 隔离 profile，`apiKeyEnv` 经环境注入：
  - 首轮真实模型回复正常；
  - `/fresh`：`compacted (shadowed 5 surface nodes); summarized (103 chars); new session ... started; archived ...`；
  - Web UI 自动跳转到新会话并渲染真实摘要，模型显示 `DeepSeek V4.1 Flash`，旧会话进入归档集。
- **生产 profile 现状（该轮验证时）**：本机 `web` profile 仍安装 1.8.7，dsh 0.4.0-alpha.1 启动会因 `engines.dsh: ^0.3.0-rc.5` 跳过它（同时跳过 `dsh-background-agents`、`dsh-large-proj-perf`、`dsh-rules-manager`、`dsh-checkpoint-rewind`、`dsh-win-computer-use` 等仍声明旧范围的第三方 bundle）；运行中的生产 `dsh web` PID `61488`（`127.0.0.1:3080`，2026-12-24 16:00:02 启动）未重启。待 1.8.8 发布后按流程拉回。

### 8.3 dsh 0.3.0-rc.4–rc.5（插件 1.8.7）

rc.4（2026-12-17）与 rc.5（2026-12-23）是 rc.3 之后的小更新。逐包比对使用 npm 安装的 pristine rc.3 / rc.4 / rc.5 树；`dsh` 包内 `docs/upgrade-guide` 与顶层文档均无新增，以下差异来自包源码/产物比对。

- **rc.4：`dsh-tool-bash` 执行接受省略 `description`**：模型 schema 仍要求 `description` 与 `command`（通过工具对象的 `parameters.required` 保留），但执行/回放参数将 `description` 视为可选；提供时仍须为非空字符串，`presentCall` 对缺失 `description` 的调用不再构造文本内容或 `description` 字段。`dsh-client-ui-tool` 的终端卡片模型同步支持无 `description` 的 shell 调用，并以记录到的 `cwd` 判断 one-shot bash，否则按 persistent shell 保持通用输出；README 同步说明。
- **rc.5：`dsh-tool-pwsh` 对齐 + 终端卡片扩展**：`pwsh` 与 bash 同样在模型 schema 要求 `description`/`command`、执行层接受省略 `description`。`dsh-client-ui-tool` 将无 `description` 的 one-shot 检测推广到 bash 与 pwsh；新增对超时转后台标记 `[still running after ...ms; moved to background job ...]` 的识别，将这类无退出状态的前台输出按通用可展开内容渲染，`isSpilledShellCall` 更名为 `isStatuslessShellCall`，`bash-sample.tsx` 同步。
- **原生与客户端产物**：rc.4 与 rc.5 均更新 `dsh-cua-windows` 原生二进制；`dsh-client-modules` 仅内嵌 commit hash；`dsh-client-ui-connectors`、`settings-account`、`settings-general`、`sidebar`、`dsh-timeline` 仅内嵌版本字符串（文件大小不变）；`dsh-exec-host` 仅 daemon 头部版本号。
- **依赖声明**：顶层 `dsh` 与关键包 `package.json` 除版本号外无差异；cordis 仍为 4.2.1，cordis-plugin-loader/include 1.2.1，cordis-plugin-timer 1.3.1，schemastery 3.20.1。
- **插件使用的链路逐包比对未变**：`dsh-app-boot`、`dsh-package-manifest`、`dsh-plugin-manager`、`dsh-official-bundles`、`dsh-web-app`、`dsh-agent-default-model`、`dsh-agent-preset-registry`、`dsh-agent-preset`、`dsh-agent`、`dsh-agent-loop`、`dsh-session`、`dsh-session-data(-persisted)`、`dsh-session-store`、`dsh-session-format`、`dsh-commands`、`dsh-cmdline`、`dsh-compaction(-basic)`、`dsh-llm(-pi-ai)`、`dsh-workspace`、`dsh-api-session-controller`、`dsh-api-workspace-controller`、`dsh-client-ui-session/workspace/commands/conversation`、`dsh-tool-registry-native`、`dsh-working-directory(-context)`、`dsh-user-questions`、`dsh-cordis-host-runner`/`client-runner` 源码/API 与 rc.3 完全一致。上述 rc.4/rc.5 变化均在本插件不使用的工具/UI 层，`/fresh` 的 host 与 client 链路不受影响。
- **门禁**：规则未变；1.8.6 的 `^0.3.0-rc.3` 本来就能接受 rc.4 与 rc.5。1.8.7 显式升级到 `^0.3.0-rc.5`；rc.4/rc.3 基线保留在 1.8.6，rc.2 在 1.8.5，rc.1 在 1.8.4，alpha.1 在 1.8.3。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；devDeps 为 cordis 4.2.1 + dsh 0.3.0-rc.5，clean install 不需要 `--legacy-peer-deps`。
- **隔离宿主验证（mock OpenAI-compatible）**：从 default web template 初始化独立 profile + tarball 安装；`--dump-config` 门禁零跳过并包含 `- id: fresh-start`；启动日志 `[fresh-start] installed: /fresh command registered`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 4 surface nodes)`、总结 71 chars、新会话创建（`parentSession` 指向旧会话、`agentPreset: "standard"`、`request/context` 为 `mock/mock-model` / `contextWindow: 100000`）、旧会话归档、自动跳转；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - 服务重启后最新 seed 会话历史正常加载（冷启动首次投影约 7 秒），显示极简模式与 `Mock Model`。
- **真实模型复测（OpenCode Go / `deepseek-v4.1-flash`）**：隔离 profile 使用本机 dsh 凭证 `OPENCODE_GO_API_KEY`：
  - 首轮真实模型回复正常（「好的，我记住了：青松-417。」）；
  - `/fresh`：`compacted (shadowed 4 surface nodes); summarized (67 chars); new session ...; archived ...`；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`；`request/context` 为 `opencode-go/deepseek-v4.1-flash`、`contextWindow: 1000000`；
  - Web UI 自动跳转到新会话并渲染真实摘要。
- **生产 profile**：验证时本机 `web` profile 已装 1.8.6，运行中的 `dsh web`（rc.5，PID 22504，2026-12-24 13:35 启动）加载正常；`--dump-config` 包含 `- id: fresh-start`（`^0.3.0-rc.3` 接受 rc.5），仅 `dsh-rules-manager@1.7.0` 因 0.2.x 声明被跳过。待 1.8.7 发布后按流程拉回。

### 8.4 dsh 0.3.0-rc.3（插件 1.8.6）

rc.3 是 rc.2 之后的小更新。逐包比对使用 npm 安装的 pristine rc.2 / rc.3 树（排除生产安装树中的本机 hack 文件）；dsh 包内 `docs/upgrade-guide` 本次新增 3 篇说明（挂在 `v0.3.0-rc.2/` 目录：`chat-tools`、`computer-use-skill`、`cua-default-enabled`），对应行为变化实际落在 rc.3 包中。

- **chat preset 收紧**：Web / Desktop / `sdk-preset` 的内置 `chat` preset 只提供可用的 `web_search` / `web_fetch`，并省略常规 `Current working directory` 提示；`dsh-web-app` 与 `dsh-sdk-preset` 的 `presets/chat.patch.yml` 新增 `optional-working-directory-context`（`required: false`）与 `tool-registry-native`（`allow: [web_search, web_fetch]`）。`dsh-tool-registry-native` 新增 `Config.allow` 过滤，`dsh-working-directory-context` 新增作用域 `Config.required`（默认 `true`），`dsh-working-directory` 仅注释文案变化。
- **Computer Use 默认开启/默认提供技能**：`dsh-cua` 的 `ui-cua.enabled` 默认值改为 `true`（macOS/Windows 默认加载原生 provider、窗口预览与 `cua` / `cua_run_code` 工具）；`offerSkill` 默认值改为 `true`（内置 `computer-use` skill 覆盖同层用户/自定义同名 skill，项目同名 skill 仍优先）；新增 `approvalTimeoutMs`（默认 30000，可设 `false`）与首次使用提示 `FirstUseNotice`。`dsh-cua-animations` 新增 pointer 客户端资源，`dsh-cua-windows` 原生二进制同步更新。
- **其他新增/更新**：`dsh-user-questions` 增加问题截止时间（`QuestionDeadline`、`askTimed`、`watchTimeout`、`holdTimeout`、`QuestionTimeoutId`）；`dsh-app-cast` 新增 overlay 源与 `app-cast.overlay` slot；`dsh-cordis-host-runner` API catalog 与 `dsh-cordis-client-runner` slot catalog 新增对应服务/slot；`dsh-client-ui-approval`、`user-questions`、`sidebar`、`settings-account/general`、`timeline`、`api-remotes`、`connectors` 等客户端 bundle 更新；`dsh-experimental-liveshare` 为新的 `userQuestions` Remote 端点补充 owner-only 分类；`dsh-agent-preset` 的 `dsh-doc/references/packages.md` 将 `dsh-working-directory-context` 与 `dsh-tool-registry-native` 标为正式。
- **依赖声明对齐**：dsh rc.3 各包的依赖/peer 统一指向 rc.3，cordis 范围由 `~4.2.0` 升为 `~4.2.1`；`@deepseek-ai/cordis` 4.2.0 → 4.2.1 除 `package.json` 版本号外无文件内容差异。
- **插件使用的链路逐包比对未变**：`dsh-app-boot`、`dsh-package-manifest`、`dsh-plugin-manager`、`dsh-agent-preset-registry`、`dsh-agent`、`dsh-agent-default-model`、`dsh-commands`、`dsh-cmdline`、`dsh-session`、`dsh-session-data(-persisted)`、`dsh-session-store`、`dsh-compaction(-basic)`、`dsh-llm(-pi-ai)`、`dsh-workspace`、`dsh-api-session-controller`、`dsh-api-workspace-controller`、`dsh-client-ui-session/workspace/commands`、`dsh-client-ui-conversation` 等源码/API 均未变；`dsh-client-modules` 仅内嵌 commit hash 变化；`dsh-web-app` 仅 README 与 `chat.patch.yml` 变化；`dsh-agent-loop` 仅 README 文案；`dsh-agent-preset` 仅 docs 变化。
- **门禁**：规则未变；1.8.5 的 `^0.3.0-rc.2` 本来就能接受 rc.3。1.8.6 显式升级到 `^0.3.0-rc.3`；rc.2 基线保留在 1.8.5，rc.1 在 1.8.4，alpha.1 在 1.8.3。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；devDeps 为 cordis 4.2.1 + dsh 0.3.0-rc.3，clean install 不需要 `--legacy-peer-deps`。
- **隔离宿主验证（mock OpenAI-compatible）**：从 default web template 初始化独立 profile + tarball 安装；`--dump-config` 门禁零跳过并包含 `- id: fresh-start`；启动日志 `[fresh-start] installed: /fresh command registered`；真实宿主 + 真实 Web UI：
  - `/fresh`：`compacted (shadowed 4 surface nodes)`、总结 71 chars、新会话创建（`parentSession` 指向旧会话、`agentPreset: "standard"`、`request/context` 为 `mock/mock-model` / `contextWindow: 100000`）、旧会话归档、自动跳转；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - `/fresh chat`：`compaction skipped (...)`、新会话 `agentPreset: "chat"`，Web UI 显示聊天模式，验证 rc.3 收紧后的 chat preset 仍可被 `/fresh` 解析挂载；
  - 服务重启后最新 seed 会话历史正常加载（冷启动首次投影约 6–7 秒），显示聊天模式与 `Mock Model`。
- **真实模型复测（OpenCode Go / `deepseek-v4.1-flash`）**：隔离 profile 使用本机 dsh 凭证 `OPENCODE_GO_API_KEY`：
  - 首轮真实模型回复正常；
  - `/fresh`：`compacted (shadowed 4 surface nodes); summarized (187 chars); new session ...; archived ...`；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`；`request/context` 为 `opencode-go/deepseek-v4.1-flash`、`contextWindow: 1000000`；
  - Web UI 自动跳转到新会话并渲染真实摘要。
- **生产 profile**：验证时本机 `web` profile 已装 1.8.5；rc.3 下 `--dump-config` 包含 `- id: fresh-start`（`^0.3.0-rc.2` 接受 rc.3），无跳过；仅 `dsh-rules-manager@1.7.0` 因 0.2.x 声明被跳过。待 1.8.6 发布后按流程拉回。

### 8.5 dsh 0.3.0-rc.2（插件 1.8.5）

官方升级指南新增 `v0.3.0-rc.1`、`v0.3.0-rc.2` 两节；rc.2 是 rc.1 之后的小更新。

- **CUA 移出实验组**：`v0.3.0-rc.1` 将 Computer Use 从可选 bundle 改为内置插件配置（`ui-cua.enabled`，默认关闭），退役 `@deepseek-ai/dsh-cua-bundle`；启动时 `dsh-app-boot` 的 `migrateCuaBundle()` 会迁移仍选择该 bundle 的 profile（写 `cordis.patch.yml`、移除依赖/bundle）。`v0.3.0-rc.2` 处理旧构建产物清理。本插件不引用 CUA 或 `@deepseek-ai/dsh-cua-bundle`；生产与隔离 profile 均无该 bundle。web-app 新增 `cua.patch.yml`（`ui-cua` / `cua-runtime` 行），不影响本插件。
- **agent-loop**：`Config.agents` 由「任何值都校验失败」改为「忽略并告警」（非空数组或非数组 truthy 值每次加载警告一次）。本插件不配置 `agentLoop.agents`，只通过 `ctx.agents.create` 创建，行为不变。
- **api-session-controller**：`projection-store.ts` 仅注释路径变化，无行为变化。
- **其余相关包**：`dsh-app-boot`（除 CUA 迁移外）、`dsh-agent-preset-registry`、`dsh-session`、`dsh-session-data(-persisted)`、`dsh-session-store`、`dsh-agent`、`dsh-commands`、`dsh-cmdline`、`dsh-compaction(-basic)`、`dsh-llm`、`dsh-client-ui-session/workspace/commands`、`dsh-workspace`、`dsh-api-workspace-controller` 源码/API 均未变；`dsh-agent-preset` 仅文档（CUA 包分组）变化。
- **门禁**：规则未变；1.8.4 的 `^0.3.0-rc.1` 本来就能接受 rc.2。1.8.5 显式升级到 `^0.3.0-rc.2`；rc.1 基线保留在 1.8.4，alpha.1 在 1.8.3。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；devDeps 为 cordis 4.2.0 + dsh 0.3.0-rc.2，clean install 不需要 `--legacy-peer-deps`。
- **隔离宿主验证**：从 default web template 初始化独立 profile，tarball 安装；门禁零跳过并包含 `- id: fresh-start`；启动日志 `[fresh-start] installed: /fresh command registered`；组合脚本包含 `dsh-fresh-start/client.js`，服务端 bundle 含 `RETRY_DELAYS_MS`。
- **真实链路（本地 mock OpenAI-compatible 端点）**：本机 7866 代理未运行，先用本地 mock 完成真实宿主 + 真实 Web UI 的端到端：
  - `/fresh`：`compacted (shadowed 4 surface nodes)`、总结 88 chars、新会话创建、旧会话归档、自动跳转；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`；workspace `archivedSessionIds` 含旧会话；
  - `/fresh minimal`：`compaction skipped (manual compaction could not produce a smaller summary)`、新会话 `agentPreset: "minimal"`、再次归档与自动跳转；
  - 冷启动后最新 seed 会话历史正常加载（首次投影约数秒），模式为极简，模型仍为 `mock/mock-model`。
- **真实模型复测（OpenCode Go / `deepseek-v4.1-flash`）**：隔离 profile 使用本机 dsh 凭证 `OPENCODE_GO_API_KEY`，默认模型设为 `opencode-go/deepseek-v4.1-flash`：
  - 首轮真实模型回复正常（含用户指定的暗号「青松-417」）；
  - `/fresh`：`compacted (shadowed 4 surface nodes); summarized (223 chars); new session ... archived ...`；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`；`request/context` 为 `opencode-go/deepseek-v4.1-flash`、`contextWindow: 1000000`；
  - Web UI 自动跳转到新会话并渲染真实摘要。
- **生产 profile**：本机 `web` profile 已装 1.8.4，rc.2 下 `--dump-config` 包含 `- id: fresh-start`，无跳过；组合树新增 `ui-cua` / `cua-runtime` 行；四个第三方 bundle 仍因 0.2.x 声明被跳过。

### 8.6 dsh 0.3.0-rc.1（插件 1.8.4）

官方升级指南新增 `v0.3.0-alpha.1` 一节，记录 alpha.1 → rc.1 的变更。

- **移除 rewind**：`@deepseek-ai/dsh-client-ui-rewind` bundle、`ctx.rewind` 服务、`rewind` Remote 与已发送消息撤回控件全部移除。本插件不引用它们；仓库与 profile 补丁中也没有 `id: rewind` / `ctx.rewind`。
- **新增 slot**：`conversation.session.panel.activity.item.actions [keyed, inline]`；本插件不渲染 UI，无影响。
- **其他配置**：`dsh-cua` 新增 `blockAnimations`；本插件不使用。
- **依赖稳定化**：cordis `~4.2.0`、cordis 插件 `~1.2.0` / `~1.3.0`、schemastery `~3.20.0`。逐包比对 20 个相关包（app-boot、agent-preset-registry、session、session-data(-persisted)、agent-loop、commands、cmdline、compaction(-basic)、llm、client-ui-session/workspace/commands、web-app、api-session-controller、api-workspace-controller、workspace 等）：源码与 API 文件均未变，只有 `package.json` 版本号与生成的 `RemoteErrorDetailsMap`（删除 `rewind/in-flight`）不同。
- **门禁**：`engines.dsh` 优先规则不变；1.8.3 的 `^0.3.0-alpha.1` 本来就能接受 rc.1。1.8.4 显式收紧到 `^0.3.0-rc.1`，alpha.1 基线保留在 1.8.3。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS；devDeps 为 cordis 4.2.0 + dsh 0.3.0-rc.1，clean install 不需要 `--legacy-peer-deps`。
- **隔离宿主验证**：从 default web template 初始化独立 profile，tarball 安装；`--dump-config` 门禁零跳过并包含 `- id: fresh-start`；启动日志出现 `[fresh-start] installed: /fresh command registered`；组合脚本包含 `dsh-fresh-start/client.js`，服务端 bundle 含 `RETRY_DELAYS_MS`。
- **真实链路（本地 mock OpenAI-compatible 端点）**：本机 7866 代理未运行，使用本地 mock 完成真实宿主 + 真实 Web UI 的端到端：
  - 首轮对话正常；`/fresh` 完成 Compact-First（`compacted (shadowed 4 surface nodes)`）、总结（88 chars）、新会话创建、旧会话归档与自动跳转；
  - 新会话 header：`parentSession` 指向旧会话、`agentPreset: "standard"`；workspace 的 `archivedSessionIds` 含旧会话；
  - `/fresh minimal`：压缩降级为 `compaction skipped (manual compaction could not produce a smaller summary)`，新会话 `agentPreset: "minimal"`，再次归档与自动跳转；
  - 冷启动后最新 seed 会话历史正常加载，模式为极简、模型仍为 `mock/mock-model`。
- **生产 profile**：该轮验证时本机 `web` profile 已装 1.8.3，rc.1 下 `--dump-config` 包含 `- id: fresh-start`，无跳过；四个第三方 bundle 仍因 0.2.x 声明被跳过。该版本已随后升级到 1.8.4。

### 8.7 dsh 0.3.0-alpha.1（插件 1.8.3）

跨越的官方升级指南：`v0.2.2-rc.5`、`v0.2.3-alpha.1`～`v0.2.3-alpha.4`（v0.2.3-alpha.4 一节即 0.3.0-alpha.1 的变更）。

- **Node 要求**：Node `^24.22.3 || >=26.13.1`；本机 `v24.22.3` 满足。
- **门禁**：判定逻辑未变（`engines.dsh` 优先且排他，`includePrerelease: true`）。新增 `compatibility.json` 精确版本豁免与 `dsh plugin allow-version / revoke-version / version-exemptions`；豁免不随版本升级继承。
- **bundle 规范**：`dsh.bundle.patch`、`dsh.client.platform: "web"`、`exports["./client"]` 均未变；`dsh-doc` skill 迁移到 `@deepseek-ai/dsh-agent-preset/skills/dsh-doc`，`references/host-plugin.md` 结构与要求基本一致。
- **会话数据层重构**：
  - `Session` 不再暴露 `.events`；新增/保留 `snapshotEvents()`、`readEvents()`、`ownEvents()`，以及增量折叠的 `requestContext()`。
  - `ctx.agents.create({ sessionId, seed, meta, agentOptions, setup })` 仍可用；`CreateAgentOptions.meta` 仍支持 `cwd` / `parentSession` / `agentPreset`。
  - seed 校验未变：`assistant/message` 仍要求 `stream: []`；`request/header` 仍要求 provider/model 与合法 `reason`；`request/context` 形状未变。
  - `ctx.agents.create` 的 `setup(agentCtx, agent)` 仍支持 `agentPresets.mount`。
- **Client**：`ctx.uiWorkspace.openSession`、`ctx.sessions.refresh()`、`sessions.list` 的 `ids / byId / parentId`、`workspaces.list` 的 `archivedSessionIds` 均保留；React 19 与 slot props 变化不影响本插件（无 UI 渲染）。
- **Compaction**：`ctx.get('compaction')`、`compactNow(agent, signal, sourceCommandId?)`、`CompactionResult.shadowedSeqs` 未变。
- **真实模型端到端验证**（隔离 `DSH_HOME` + 独立 profile + 本机 OpenAI 兼容代理）：
  - 门禁零跳过，`[fresh-start] installed: /fresh command registered`；
  - `/fresh` 实际执行到 Compact-First（`compacted (shadowed N surface nodes)` 或 `compaction skipped (...)`）、真实模型总结、seed 创建、归档、自动跳转；
  - `/fresh minimal` / `/fresh standard`：客户端菜单保留参数，新会话 header 的 `agentPreset` 分别为 `minimal` / `standard`；
  - 重启后 seed 会话历史正常加载，模型选择继承为创建时的 `omnigate2api/deepseek-v4.1-flash`；
  - 冷启动首次打开 seed 会话时投影加载可能耗时十余秒（「载入历史…」），最终完成，不是插件阻断。
- **实测发现并修复的两个 0.3.0 差异**：
  1. `session.events` 移除导致 1.8.2 的 `sessionRequestContext` 永远返回 `undefined`，真实 `/fresh` 报 `cannot create seeded session (session log lacks request/context); old session kept (not archived)`。1.8.3 改用 `session.requestContext()`，preset 改用 `agentPresets.composedPreset(agent.ctx)`，旧事件扫描仅作兜底。
  2. `uiWorkspace.openSession` 在 Session Controller 尚未认识新会话时会同步抛错；同时它会同步触发 store 更新。1.8.3 增加 pending + `[250, 500, 1000, 2000, 4000]` 有界退避、`opening` 重入保护、`sweeping` 防重入，以及首帧 loading 基线，避免「不跳转」与「递归重开」。
- **生产 profile 现状（该轮验证时）**：本机 `web` profile 当时仍安装 1.8.2，dsh 0.3.0 启动时会跳过它（`engines.dsh: ^0.2.2-rc.5`），同时还会跳过 `dsh-large-proj-perf`、`dsh-better-sidebar`、`dsh-rules-manager`、`dsh-plugin-message-edit` 等仍声明 0.2.x 的第三方 bundle。现已升级到 1.8.3，rc.1 下不再跳过；四个第三方 bundle 仍需逐个升级。
- **测试**：98 条断言（72 smoke + 19 client + 7 cordis）ALL PASS。

### 8.8 dsh 0.2.2-rc.1–rc.5（插件 1.8.0–1.8.2）

- 发布说明中的插件相关变化：插件管理支持更新第三方插件包、热更新失败自动恢复旧版本、插件管理页富文本详情、会话列表支持插件图标。
- 官方规范 `cordis-plugin-development` 实质性更新：`host-plugin.md` 5300 → 6883 字节（rc.5 起该 skill 合并为 `dsh-doc`，旧路径不再存在）。
  - 新增「Persist your own configuration」：插件不得读写 profile 的 `cordis.patch.yml`，须经 `configEditor`（`ctx.fiber.entry` + `ctx.get('configEditor').edit()`）修改自身配置；密钥使用 `ctx.credentials`。
  - display checklist 新增英文标题 sentence case 要求。
  - 模板中的 `locale` 由单文件改为目录形式。
- cordis 4.0.5 → 4.1.0。
- host 侧四条机制链（门禁、icon、locale、client 扫描）与 host 运行时 API 未变。
- **1.8.1 真机实测确认的 0.2.2 差异**：
  - client 的 `ctx.sessions.open` 已移除，view selection 改为 `ctx.uiWorkspace.openSession`；旧 client 调用会抛错并被当作确定性失败，表现为归档后不跳转。
  - seed 的 `assistant/message` 必须带 `stream` 数组；否则新会话创建失败（`invalid settlement fields`）。
  - seed 必须带 `request/header` 与 `request/context`，并继承真实 provider/model/`contextWindow`/`systemPromptUpdate`；否则重启后出现「历史加载失败：Maximum call stack size exceeded」或卡在「载入历史」，同时新会话显示「请选择模型」。
- **1.8.1 真机验证**（隔离 `DSH_HOME` + 独立 profile）：
  - 连续两次 `/fresh`：创建、归档、自动跳转均成功；
  - `/fresh minimal`：新会话原始 header 中 `agentPreset: "minimal"`，参数未被客户端丢弃；
  - 服务重启后：新标签页正常加载 seed 会话历史，模型继承正确；
  - 故障注入总结失败：`summarization failed (...); old session kept (not archived)`，无新会话、旧会话仍可打开。
- 本插件不读写 profile 配置、不声明 `Config`，符合「Persist your own configuration」规范。
- **rc.2–rc.5 的插件相关变化**：
  - `dsh-doc` 取代 `cordis-plugin-development` 等 Creator skills；`host-plugin.md` 由 6883 字节变为 6489 字节，新增可选 `meta.detail` / `docs/DETAIL.md` 与 `plugin-details.md` 说明。本插件不使用 `meta.detail`，使用 README fallback；`locale` 描述已补充用法与关键限制。
  - `Session.append` 新增数组批量重载：本插件不包装或替换 `append`，无影响。
  - 归档会话新增 worktree 清理：worktree 服务监听 `workspace/session-archived`，默认删除满足条件的 clean worktree（保留 branch/commit），`retainOnArchive` 为全局开关。`/fresh` 的归档遵循该策略，已在 README/ARCHITECTURE 记录。
  - 插件管理的 `BundleInfo.updatable` 由 `BundleInfo.update` 取代：本插件不消费插件管理 API，无影响。
  - rc.3/rc.4/rc.5 主要是模型响应、搜索与 UI 修复；`uiWorkspace.openSession`、`sessions.refresh`、seed 的 `stream`/`request/header`/`request/context` 校验保持不变。
- **1.8.2 真机验证（rc.5）**：门禁零跳过、`[fresh-start] installed`、client 组合脚本包含插件、Compact-First 实际调用到引擎；真实模型额度耗尽时返回 `summarization failed (Insufficient Balance ...); old session kept (not archived)`，未归档旧会话。另用仅限测试的摘要桩补测 seed 创建、归档、自动跳转与重启后历史加载，均通过；成功路径的实际模型调用因该隔离账号额度耗尽未重复。

### 8.9 dsh 0.2.1 线（插件 1.7.0–1.7.2）

- 0.2.1-rc.1：引入 `engines.dsh` 优先规则与 `./icon` 导出要求；插件改用 `engines.dsh`。
- 0.2.1-rc.2：模型与 Search API 适配；官方规范与 rc.1 字节相同；发现 pnpm 新版本冷却。
- 0.2.1-rc.3：仅 UI 改进与草稿修复；官方规范与 rc.2 字节相同。
- 排障记录：测试 profile 的 `dsh.profile.bundles` 缺少 `@deepseek-ai/dsh-web-app` 时，entry 会停在 `pending (waiting for services: agentPresets, workspaceRegistry)`；补齐后正常激活。这是 profile 差异，不是兼容性问题。

### 8.10 dsh 0.2.0-rc.2（插件 1.6.0）

- **唯一破坏点**：0.2.0 新增 peer 版本门禁。1.5.1 的 peer 范围 `^0.1.7-rc.2` 不满足 `0.2.0-rc.2`，插件被 `skipping profile bundle` 整体跳过。修复为把两个 dsh peer 升到 `^0.2.0-rc.2`。
- client 交付改为组合脚本，裸包路径 404 属正常。
- 新增 `dsh-plugin-manager` 服务与 Web Plugins 页；安装/移除走 `pnpm add`，安装即加入 `dsh.profile.bundles`。
- 其余 API 逐一核对全部健在。

### 8.11 dsh 0.1.7 线（插件 1.5.0–1.5.1）

- 0.1.7-rc.1：`dsh-agent-presets` 拆分为 `dsh-agent-preset` 与 `dsh-agent-preset-registry`；服务名与 `resolve / mount / serviceFor` 不变，插件代码零改动。
- 0.1.7-rc.2：逐包产物比对为增量变更；permission preset 的 Auto approval 策略由 `never` 改为 `ask`，本插件 seed 预置 `workspace-write` / `ask`，不受影响。

### 8.12 dsh 0.1.2–0.1.5（插件 1.3.0–1.3.5）

- 0.1.2-alpha.5：`resolveSessionPreset` 删除（内联为事件倒序扫描 + header 回退）；`code` preset 更名 `ptc`；compaction 变为全局服务；`dsh-client-runtime` 停止发布。这是本插件历史上最大的一次代码适配。
- 0.1.2-rc.1：七个依赖包 lib 与数据目录字节级一致，仅版本重指。
- 0.1.3-alpha.2 / 0.1.5-alpha.1：`SESSION_FORMAT_VERSION` 0 → 3；事件词表只增不减；seed 所用事件类型全部仍在词表。
- 0.1.5 起：`session.requestHeader()` 的 canonical header 不再含 `system`，系统提示迁移到 `createSystemMessage` / `systemPromptUpdate` 通道；插件安全降级为省略 `system`。

### 8.13 dsh 0.1.0 rc.6–rc.8（插件 1.2.5–1.2.7）

- 逐包比对均为增量变更：dsh-llm 新增 `interruptedBlocks()` / `assembled()` 等，`BlockAssembler` 与 `createUserMessage` 不变；dsh-session 新增事件类型，`requestHeader / deriveMessages` 不变；client runtime 的 `__ModuleLoader__` 契约不变。
- 插件代码零改动，仅升级依赖声明。
