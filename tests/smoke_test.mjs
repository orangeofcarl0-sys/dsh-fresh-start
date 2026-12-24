// dsh-fresh-start mock 测试：/fresh 命令（直接总结上下文 → 新对话带摘要 → 归档）
let failures = 0
const check = (label, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  ' + extra : ''}`)
  if (!cond) failures++
}

const plugin = await import('../lib/index.js')

// mock llm.stream：产出 block-start/text-delta/block-end/finish
function makeStream(text, { fail = false } = {}) {
  return (async function* () {
    if (fail) throw new Error('llm boom')
    if (text) {
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'text-delta', index: 0, text }
      yield { type: 'block-end', index: 0, block: { type: 'text', text } }
    }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })()
}

function makeCtx({
  summaryText = 'SUMMARY CONTENT', summaryFail = false, hasMessages = true,
  hasWorkspaces = true, createError = null, compactEngine = null,
  globalCompaction = null, compactionGetterThrows = false, getThrows = false,
  composedPreset = null,
} = {}) {
  const recorded = { registered: [], created: [], dataCreated: [], archived: [], llmOptions: [], resolveByPath: [], attached: [] }
  const ctx = {
    agentPresets: {
      serviceFor: () => compactEngine,
      composedPreset: () => composedPreset,
      resolve: async (id) => {
        if (id === 'no-such-preset') throw new Error(`unknown preset "${id}"`)
        return { id: id ?? 'default' }
      },
      mount: async () => {},
    },
    // 0.4.0：seed 会话必须先经 sessionData.create 生成数据，再交给 createFromData。
    sessionData: {
      create: async (sessionId, meta, options = {}) => {
        const data = {
          sessionId,
          meta,
          seed: options.seed,
          signal: options.signal,
          close: async () => {},
        }
        recorded.dataCreated.push({ sessionId, meta, options })
        return data
      },
    },
    agents: {
      create: async () => { throw new Error('agents.create must not be used for seed sessions') },
      createFromData: async (data, options = {}) => {
        if (createError) throw createError
        recorded.created.push({
          sessionId: data.sessionId,
          meta: data.meta,
          seed: data.seed,
          agentOptions: options.agentOptions,
          setup: options.setup,
          signal: options.signal,
        })
        return { agent: { id: data.sessionId } }
      },
    },
    commands: {
      register: (def) => { recorded.registered.push(def); return () => {} },
    },
    // 模拟 cordis 的 ctx.get：无 inject 读取服务；未提供时为 undefined。
    // getThrows 模拟某些宿主上读取本身失败。
    get: (name) => {
      if (getThrows) throw new Error('cannot read service without inject')
      return name === 'compaction' ? globalCompaction : undefined
    },
    workspaceRegistry: hasWorkspaces ? {
      archiveSession: async (id) => { recorded.archived.push(id) },
      resolveByPath: async (path) => {
        recorded.resolveByPath.push(path)
        return { attachSession: async (id) => { recorded.attached.push(id) } }
      },
    } : void 0,
    llm: {
      // 真实 ctx.llm.stream 返回 AsyncIterable（非 Promise）
      stream: (options) => {
        recorded.llmOptions.push(options)
        if (summaryFail) {
          return (async function* () { throw new Error('llm boom') })()
        }
        return makeStream(summaryText)
      },
    },
    effect: (gen) => { const it = gen(); const step = (r) => { const { value, done } = it.next(r); if (!done) step(typeof value === 'function' ? void 0 : value) }; step() },
  }
  // 模拟真实 cordis：直接访问未 inject 的服务属性会抛错。
  // 新实现必须走 ctx.get('compaction')，否则这里会让用例失败。
  if (compactionGetterThrows) {
    Object.defineProperty(ctx, 'compaction', {
      configurable: true,
      get() { throw new Error('cannot get property "compaction" without inject') },
    })
  }
  return { ctx, recorded }
}

function makeInvocation() {
  const signal = { aborted: false, addEventListener: () => {}, removeEventListener: () => {}, throwIfAborted: () => {} }
  return {
    agent: {
      options: { provider: 'p', model: 'm' },
      session: {
        id: 'session-old',
        header: { cwd: 'C:\\proj', agentPreset: 'code' },
        events: [
          { type: 'request/context', seq: 0, time: 1, data: { provider: 'p', model: 'm', contextWindow: 123, systemPromptUpdate: 'in-history' } },
        ],
        // 0.3.0 的权威入口（Store 增量折叠）；旧宿主没有它时回退 events 扫描
        requestContext: () => ({ provider: 'p', model: 'm', contextWindow: 123, systemPromptUpdate: 'in-history' }),
        requestHeader: () => ({ config: { provider: 'p', model: 'm' }, system: 'sys', tools: [] }),
        deriveMessages: () => [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }],
      },
    },
    signal,
    commandId: 'cmd-1',
    rawInput: '',
  }
}

// 用例 1：全流程（总结成功 → 新会话带 seed → 归档）
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  check('command registered name fresh', def?.name === 'fresh')
  check('command declares input hint', def?.input?.hint === 'preset (optional)')
  const result = await def.handler(makeInvocation())
  check('full flow success', result.kind === 'success', `kind=${result.kind}`)
  check('llm.stream called', recorded.llmOptions.length === 1)
  check('llm messages include instruction', recorded.llmOptions[0].messages.at(-1).content[0].text.includes('Summarize'))
  check('new session seeded with summary via sessionData.create + createFromData', recorded.dataCreated.length === 1 && recorded.created.length === 1 && recorded.created[0].seed?.[8]?.data?.message?.content?.[0]?.text?.includes('SUMMARY CONTENT'))
  check('seed has full turn (non-blank)', recorded.created[0].seed?.[3]?.type === 'turn/start' && recorded.created[0].seed?.[10]?.type === 'turn/end')
  check('seed assistant message has surfaceOp append', recorded.created[0].seed?.[8]?.surfaceOp === 'append')
  check('seed request header inherits route',
    recorded.created[0].seed?.[6]?.type === 'request/header'
    && recorded.created[0].seed?.[6]?.data?.header?.config?.provider === 'p'
    && recorded.created[0].seed?.[6]?.data?.header?.config?.model === 'm')
  check('seed request context inherits model metadata',
    recorded.created[0].seed?.[7]?.type === 'request/context'
    && recorded.created[0].seed?.[7]?.data?.contextWindow === 123
    && recorded.created[0].seed?.[7]?.data?.systemPromptUpdate === 'in-history')
  check('seed prefixed with permission knobs', recorded.created[0].seed?.[0]?.type === 'permission/preset' && recorded.created[0].seed?.[1]?.type === 'sandbox/mode' && recorded.created[0].seed?.[2]?.type === 'approval/policy')
  check('seed knobs carry concrete values', recorded.created[0].seed?.[0]?.data?.preset === 'workspace-write' && recorded.created[0].seed?.[1]?.data?.mode === 'workspace-write' && recorded.created[0].seed?.[2]?.data?.policy === 'ask')
  check('new session cwd+preset', recorded.created[0].meta.cwd === 'C:\\proj' && recorded.created[0].meta.agentPreset === 'code')
  check('new session marked parentSession', recorded.created[0].meta.parentSession === 'session-old')
  check('old session archived', recorded.archived.includes('session-old'))
  check('new session attached to workspace', recorded.attached.includes(recorded.created[0].sessionId), `attached=${JSON.stringify(recorded.attached)}`)
  check('result carries new sessionId', typeof result.sessionId === 'string')
}

// 用例 1b：preset 继承取 agent-preset/selected 事件（alpha.5 投影语义），header 仅兜底
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.header.agentPreset = 'code'
  inv.agent.session.events = [
    { type: 'request/context', seq: 0, time: 1, data: { provider: 'p', model: 'm', contextWindow: 123 } },
    { type: 'turn/start', seq: 1, time: 2, data: { turn: 1 } },
    { type: 'agent-preset/selected', seq: 2, time: 3, data: { agentPreset: 'standard' } },
  ]
  const result = await def.handler(inv)
  check('preset event overrides header', result?.kind === 'success' && recorded.created[0]?.meta?.agentPreset === 'standard',
    `kind=${result?.kind} agentPreset=${JSON.stringify(recorded.created[0]?.meta?.agentPreset)}`)
}

// 用例 1c：0.3.0 会话形状（无 `.events`）→ requestContext() 提供 seed 路由元数据
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  delete inv.agent.session.events
  const result = await def.handler(inv)
  check('0.3.0 accessor: success', result.kind === 'success', `kind=${result.kind}`)
  check('0.3.0 accessor: seed context inherited',
    recorded.created[0]?.seed?.[7]?.data?.contextWindow === 123
    && recorded.created[0]?.seed?.[7]?.data?.systemPromptUpdate === 'in-history',
    JSON.stringify(recorded.created[0]?.seed?.[7]?.data))
}

// 用例 1d：live 组合优先于日志/header（建会话后切换过 preset）
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT', composedPreset: 'cordis' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.events = [
    { type: 'agent-preset/selected', seq: 0, time: 1, data: { agentPreset: 'standard' } },
    { type: 'request/context', seq: 1, time: 2, data: { provider: 'p', model: 'm', contextWindow: 123 } },
  ]
  const result = await def.handler(inv)
  check('composed preset wins over log/header',
    result?.kind === 'success' && recorded.created[0]?.meta?.agentPreset === 'cordis',
    `agentPreset=${JSON.stringify(recorded.created[0]?.meta?.agentPreset)}`)
}

// 用例 2：空上下文（无消息）→ 无摘要，不创建会话、不归档
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.deriveMessages = () => []
  const result = await def.handler(inv)
  check('empty context: error (nothing done)', result.kind === 'error', `kind=${result.kind}`)
  check('empty context: reason reported', result.text.includes('nothing to summarize'))
  check('empty context: no session created', recorded.created.length === 0)
  check('empty context: no archive', recorded.archived.length === 0)
}

// 用例 2b：旧会话日志缺 request/context → 不创建可能无法恢复的 seed 会话
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.events = []
  delete inv.agent.session.requestContext
  const result = await def.handler(inv)
  check('missing request/context: error', result.kind === 'error', `kind=${result.kind}`)
  check('missing request/context: no session created', recorded.created.length === 0)
  check('missing request/context: old session kept', recorded.archived.length === 0 && result.text.includes('lacks request/context'))
}

// 用例 3：总结失败 → 不创建、不归档，旧会话保留
{
  const { ctx, recorded } = makeCtx({ summaryFail: true })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('summary fail: error', result.kind === 'error')
  check('summary fail: reported', result.text.includes('summarization failed'))
  check('summary fail: no new session', recorded.created.length === 0)
  check('summary fail: old session kept (not archived)',
    recorded.archived.length === 0 && result.text.includes('old session kept'))
}

// 用例 4：新会话创建失败 → error 且不归档旧会话
{
  const { ctx, recorded } = makeCtx({ createError: new Error('create boom') })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('create failure: error', result.kind === 'error')
  check('create failure: old session not archived', recorded.archived.length === 0)
  check('create failure: kept reason reported', result.text.includes('old session kept'))
}

// 用例 5：无 workspaceRegistry → 归档跳过但成功
{
  const { ctx, recorded } = makeCtx({ hasWorkspaces: false })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('no workspaceRegistry: success', result.kind === 'success')
  check('no workspaceRegistry: archive skipped reported', result.text.includes('archive skipped'))
}

// 用例 6：不就地污染 deriveMessages() 的返回数组（可能为内部复用数组）
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  const shared = [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }]
  inv.agent.session.deriveMessages = () => shared
  await def.handler(inv)
  check('deriveMessages result not mutated', shared.length === 1, `length=${shared.length}`)
}

// 用例 7：header.config 存在但缺 model → 回退到 agent 选项的 provider/model
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.requestHeader = () => ({ config: { provider: 'from-config', model: '' } })
  await def.handler(inv)
  check('incomplete config falls back to agent options',
    recorded.llmOptions[0]?.provider === 'p' && recorded.llmOptions[0]?.model === 'm',
    `got ${recorded.llmOptions[0]?.provider}/${recorded.llmOptions[0]?.model}`)
}

// 用例 8：config 与 agent 选项都无完整 provider/model → 总结降级但新会话+归档照常
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.requestHeader = () => ({})
  inv.agent.options = {}
  const result = await def.handler(inv)
  check('no provider/model: summarization failed reported', result.text.includes('summarization failed'))
  check('no provider/model: nothing created or archived',
    recorded.created.length === 0 && recorded.archived.length === 0)
}

// 用例 9：signal 已取消 → 总结后中止，不创建不归档
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.signal.aborted = true
  const result = await def.handler(inv)
  check('aborted: cancelled error', result.kind === 'error' && result.text === 'fresh-start cancelled')
  check('aborted: no create no archive', recorded.created.length === 0 && recorded.archived.length === 0)
}

// 用例 10：session.header 异常 → 结构化错误返回（不产生裸 rejection）
{
  const { ctx, recorded } = makeCtx({})
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.agent.session.header = void 0
  const result = await def.handler(inv)
  check('malformed header: structured error',
    result?.kind === 'error' && result.text.includes('cannot read session header'), `kind=${result?.kind}`)
  check('malformed header: nothing done', recorded.created.length === 0 && recorded.archived.length === 0)
}

// 用例 11：/fresh <preset> 指定 preset 覆盖继承值
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.rawInput = 'standard'
  const result = await def.handler(inv)
  check('preset arg: success', result.kind === 'success', `kind=${result.kind}`)
  check('preset arg: new session on requested preset', recorded.created[0]?.meta?.agentPreset === 'standard',
    `agentPreset=${JSON.stringify(recorded.created[0]?.meta?.agentPreset)}`)
}

// 用例 12：/fresh <unknown> → 明确报错，不创建不归档
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.rawInput = 'no-such-preset'
  const result = await def.handler(inv)
  check('unknown preset: error reported', result?.kind === 'error' && result.text.includes('cannot use preset "no-such-preset"'),
    `kind=${result?.kind} text=${result?.text?.slice(0, 80)}`)
  check('unknown preset: nothing created/archived', recorded.created.length === 0 && recorded.archived.length === 0)
}

// 用例 13：/fresh ptc → ptc（alpha.5 内置 id），/fresh code → ptc（旧输入兼容），
// /fresh create → cordis（创造模式别名）
{
  const { ctx: ctxA, recorded: recA } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctxA)
  const defA = recA.registered[0]
  const invA = makeInvocation()
  invA.rawInput = 'ptc'
  const rA = await defA.handler(invA)
  check('alias ptc: success', rA.kind === 'success', `kind=${rA.kind}`)
  check('alias ptc: new session on ptc preset', recA.created[0]?.meta?.agentPreset === 'ptc',
    `agentPreset=${JSON.stringify(recA.created[0]?.meta?.agentPreset)}`)

  const { ctx: ctxC, recorded: recC } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctxC)
  const defC = recC.registered[0]
  const invC = makeInvocation()
  invC.rawInput = 'code'
  const rC = await defC.handler(invC)
  check('alias code (legacy): success', rC.kind === 'success', `kind=${rC.kind}`)
  check('alias code (legacy): new session on ptc preset', recC.created[0]?.meta?.agentPreset === 'ptc',
    `agentPreset=${JSON.stringify(recC.created[0]?.meta?.agentPreset)}`)

  const { ctx: ctxB, recorded: recB } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctxB)
  const defB = recB.registered[0]
  const invB = makeInvocation()
  invB.rawInput = 'create'
  const rB = await defB.handler(invB)
  check('alias create: success', rB.kind === 'success', `kind=${rB.kind}`)
  check('alias create: new session on cordis preset', recB.created[0]?.meta?.agentPreset === 'cordis',
    `agentPreset=${JSON.stringify(recB.created[0]?.meta?.agentPreset)}`)
}

// 用例 13b：参数首尾空白被裁剪（rawInput 含分隔空白）
{
  const { ctx, recorded } = makeCtx({ summaryText: 'SUMMARY CONTENT' })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.rawInput = '   ptc   '
  const result = await def.handler(inv)
  check('preset arg trims surrounding whitespace',
    result.kind === 'success' && recorded.created[0]?.meta?.agentPreset === 'ptc',
    `kind=${result.kind} agentPreset=${JSON.stringify(recorded.created[0]?.meta?.agentPreset)}`)
}

// 用例 14-17：Compact-First（CFS-001/CFS-003）
// F-02：引擎可用、压缩成功 → parts 含 compacted、create 仍调用、摘要用收紧后上下文
{
  const engine = {
    compactNow: async (agent, signal, commandId) => ({
      shadowedSeqs: [1, 2, 3],
      shadowedRange: { start: 1, end: 3 },
      shadowedTokenCount: 500,
      summarySeq: 4,
    }),
  }
  const { ctx, recorded } = makeCtx({ compactEngine: engine })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const inv = makeInvocation()
  inv.rawInput = ''
  const result = await def.handler(inv)
  check('F-02 compact ok: success', result.kind === 'success', `kind=${result.kind}`)
  check('F-02 compact ok: note in result', result.text.includes('compacted (shadowed 3 surface nodes)'),
    `text=${result.text?.slice(0, 120)}`)
  check('F-02 compact ok: new session still created', recorded.created.length === 1)
  check('F-02 compact ok: seed still carries summary', recorded.created[0]?.seed?.[8]?.data?.message?.content?.[0]?.text?.includes('SUMMARY CONTENT'))
}

// F-03：引擎存在但无可用范围（compactNow 返回 null）
{
  const engine = { compactNow: async () => null }
  const { ctx, recorded } = makeCtx({ compactEngine: engine })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('F-03 no range: success', result.kind === 'success')
  check('F-03 no range: note reported', result.text.includes('compaction skipped (no compactable range)'))
  check('F-03 no range: create still called', recorded.created.length === 1)
}

// F-04：引擎抛错（如 busy）→ 安静降级，不冒泡
{
  const engine = { compactNow: async () => { throw new Error('manual compaction requires an idle agent') } }
  const { ctx, recorded } = makeCtx({ compactEngine: engine })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('F-04 engine error: success (no throw)', result.kind === 'success', `kind=${result.kind}`)
  check('F-04 engine error: note reported', result.text.includes('compaction skipped (manual compaction requires an idle agent)'),
    `text=${result.text?.slice(0, 140)}`)
  check('F-04 engine error: create still called', recorded.created.length === 1)
}

// F-05：压缩成功后总结请求基于收紧后的上下文（deriveMessages 重读）
{
  let sawCompact = false
  const engine = {
    compactNow: async () => {
      sawCompact = true
      return { shadowedSeqs: [0], shadowedRange: { start: 0, end: 0 }, summarySeq: 1 }
    },
  }
  const { ctx, recorded } = makeCtx({ compactEngine: engine })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  await def.handler(makeInvocation())
  check('F-05 compact ran before summarize', sawCompact === true)
  check('F-05 summarize still sent one llm request', recorded.llmOptions.length === 1)
  check('F-05 summarize messages present', Array.isArray(recorded.llmOptions[0]?.messages) && recorded.llmOptions[0].messages.length > 0)
}

// F-06：真实 cordis 下直接读未 inject 的 ctx.compaction 会抛错；
// 新实现必须经 ctx.get('compaction') 读取全局引擎。
{
  const engine = { compactNow: async () => ({ shadowedSeqs: [1, 2] }) }
  const { ctx, recorded } = makeCtx({
    globalCompaction: engine,
    compactionGetterThrows: true,
  })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('F-06 global compaction via ctx.get: success', result.kind === 'success', `kind=${result.kind}`)
  check('F-06 global compaction note', result.text.includes('compacted (shadowed 2 surface nodes)'),
    `text=${result.text?.slice(0, 140)}`)
}

// F-07：ctx.get 读取全局服务失败时，serviceFor 兜底仍然生效
{
  const engine = { compactNow: async () => ({ shadowedSeqs: [1, 2, 3, 4] }) }
  const { ctx, recorded } = makeCtx({ compactEngine: engine, getThrows: true })
  plugin.apply(ctx)
  const def = recorded.registered[0]
  const result = await def.handler(makeInvocation())
  check('F-07 serviceFor fallback when ctx.get throws',
    result.text.includes('compacted (shadowed 4 surface nodes)'), `text=${result.text?.slice(0, 140)}`)
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAIL`)
process.exit(failures === 0 ? 0 : 1)
