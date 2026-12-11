// dsh-fresh-start client 插件测试：归档老会话后自动跳转到新会话（parentId 匹配）
import { readFileSync } from 'node:fs'
let failures = 0
const check = (label, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  ' + extra : ''}`)
  if (!cond) failures++
}

// 模拟浏览器 __ModuleLoader__，执行 client.js 顶层（window.__ModuleLoader__.load）
const factories = new Map()
globalThis.window = { __ModuleLoader__: { load: (handoff) => { factories.set(handoff.id, handoff.factory) } } }
const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function(code)()
const factory = factories.get('dsh-fresh-start')
check('registered id dsh-fresh-start', factory !== void 0)
const plugin = factory(() => { throw new Error('require not used') })
check('factory returns apply+inject', typeof plugin.apply === 'function' && Array.isArray(plugin.inject))
check('inject includes uiWorkspace', plugin.inject.includes('uiWorkspace'))

// 极简 snapshot store（subscribe/getSnapshot）
function makeStore(initial) {
  let state = { ...initial }
  const listeners = new Set()
  return {
    getSnapshot: () => state,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn) },
    _set: (patch) => { state = { ...state, ...patch }; for (const fn of [...listeners]) fn() },
  }
}

function makeCtx(initialWorkspace = {}, initialSessions = {}) {
  const opened = []
  let refreshCalls = 0
  const workspaces = makeStore({ archivedSessionIds: [], ...initialWorkspace })
  const sessions = makeStore({ ids: [], byId: {}, current: void 0, ...initialSessions })
  const ctx = {
    workspaces: { list: workspaces },
    sessions: {
      list: sessions,
      refresh: async () => { refreshCalls++ },
    },
    // dsh 0.2.2：view selection 走 uiWorkspace.openSession
    uiWorkspace: { openSession: (id) => { opened.push(id) } },
  }
  return { ctx, opened, workspaces, sessions, refreshCalls: () => refreshCalls }
}

// 用例 1：归档老会话 → 跳转到 parentId 匹配的新会话
{
  const { ctx, opened, workspaces, sessions } = makeCtx(
    { archivedSessionIds: ['old-1'] },
    { ids: ['old-1', 'new-1'], byId: { 'old-1': { id: 'old-1' }, 'new-1': { id: 'new-1', parentId: 'old-1' } }, current: 'old-1' },
  )
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-1', 'old-2'] })
  check('no jump for unrelated archive', opened.length === 0, `opened=${JSON.stringify(opened)}`)
  sessions._set({ ids: ['old-1', 'new-1', 'new-2'], byId: { 'old-1': { id: 'old-1' }, 'new-1': { id: 'new-1', parentId: 'old-1' }, 'new-2': { id: 'new-2', parentId: 'old-3' } } })
  workspaces._set({ archivedSessionIds: ['old-1', 'old-2', 'old-3'] })
  check('jump to child of newly-archived parent', opened.includes('new-2'), `opened=${JSON.stringify(opened)}`)
  dispose()
}

// 用例 2：归档时新会话尚未同步 → pending 兜底补跳
{
  const { ctx, opened, workspaces, sessions, refreshCalls } = makeCtx(
    { archivedSessionIds: [] },
    { ids: [], byId: {}, current: void 0 },
  )
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-a'] })
  check('not open yet (child missing)', opened.length === 0)
  check('pending archive requests a session-list refresh', refreshCalls() === 1)
  sessions._set({ ids: ['old-a', 'new-a'], byId: { 'old-a': { id: 'old-a' }, 'new-a': { id: 'new-a', parentId: 'old-a' } } })
  check('pending sweep opens child', opened.includes('new-a'), `opened=${JSON.stringify(opened)}`)
  dispose()
}

// 用例 3：不相关归档不跳转
{
  const { ctx, opened, workspaces } = makeCtx(
    { archivedSessionIds: [] },
    { ids: ['a', 'b'], byId: { a: { id: 'a' }, b: { id: 'b', parentId: 'x' } } },
  )
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['unrelated'] })
  check('unrelated archive no jump', opened.length === 0)
  dispose()
}

// 用例 4：open 抛错不崩溃
{
  const { ctx, workspaces, sessions } = makeCtx(
    { archivedSessionIds: [] },
    { ids: [], byId: {} },
  )
  let openThrew = false
  ctx.uiWorkspace.openSession = () => { openThrew = true; throw new Error('boom') }
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-z'] })
  sessions._set({ ids: ['new-z'], byId: { 'new-z': { id: 'new-z', parentId: 'old-z' } } })
  check('open error swallowed', openThrew === true)
  dispose()
}

// 用例 5：open 抛错会按有界退避重试，而不是无限重试
{
  const { ctx, workspaces, sessions } = makeCtx(
    { archivedSessionIds: [] },
    { ids: [], byId: {} },
  )
  let openCalls = 0
  ctx.uiWorkspace.openSession = () => { openCalls++; throw new Error('boom') }
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-q'] })
  sessions._set({ ids: ['new-q'], byId: { 'new-q': { id: 'new-q', parentId: 'old-q' } } })
  sessions._set({ ids: ['new-q', 'extra'], byId: { 'new-q': { id: 'new-q', parentId: 'old-q' }, extra: { id: 'extra' } } })
  check('open failure retried a bounded number of times', openCalls >= 1 && openCalls <= 6, `openCalls=${openCalls}`)
  const callsAtDispose = openCalls
  dispose()
  check('dispose stops retries', openCalls === callsAtDispose, `openCalls=${openCalls}`)
}

// 用例 5b：0.3.0 时序竞争——子会话已在列表但 Session Controller 尚未就绪，
// 首次 open 抛错；下一次重试成功跳转（而不是永久放弃）。
{
  const { ctx, opened, workspaces, sessions } = makeCtx(
    { archivedSessionIds: [] },
    { ids: ['old-r', 'new-r'], byId: { 'old-r': { id: 'old-r' }, 'new-r': { id: 'new-r', parentId: 'old-r' } } },
  )
  let attempts = 0
  ctx.uiWorkspace.openSession = (id) => {
    attempts++
    if (attempts === 1) throw new Error('unknown session yet')
    opened.push(id)
  }
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-r'] })
  check('first open attempt failed as expected', opened.length === 0 && attempts === 1)
  await new Promise((resolve) => setTimeout(resolve, 0))
  check('retry after refresh opens the child', opened.includes('new-r'), `opened=${JSON.stringify(opened)} attempts=${attempts}`)
  dispose()
}

// 用例 5c：openSession 同步触发 sessions.list 更新时不能递归重开（防重入）
{
  const { ctx, opened, workspaces, sessions } = makeCtx(
    { archivedSessionIds: [] },
    { ids: ['old-s', 'new-s'], byId: { 'old-s': { id: 'old-s' }, 'new-s': { id: 'new-s', parentId: 'old-s' } } },
  )
  let openCalls = 0
  ctx.uiWorkspace.openSession = (id) => {
    openCalls++
    // 模拟真实 uiWorkspace：切换视图会同步更新会话列表 store
    sessions._set({ ids: ['old-s', 'new-s'], byId: { 'old-s': { id: 'old-s' }, 'new-s': { id: 'new-s', parentId: 'old-s' } } })
    opened.push(id)
  }
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-s'] })
  check('reentrant store update does not reopen', openCalls === 1 && opened.length === 1, `openCalls=${openCalls} opened=${JSON.stringify(opened)}`)
  dispose()
}

// 用例 6：旧宿主没有 uiWorkspace → 回退 sessions.open
{
  const { ctx, opened, workspaces, sessions } = makeCtx(
    { archivedSessionIds: [] },
    { ids: [], byId: {}, current: void 0 },
  )
  delete ctx.uiWorkspace
  ctx.sessions.open = (id) => { opened.push(id) }
  const dispose = plugin.apply(ctx)
  workspaces._set({ archivedSessionIds: ['old-l'] })
  check('legacy host: no jump before child sync', opened.length === 0)
  sessions._set({ ids: ['new-l'], byId: { 'new-l': { id: 'new-l', parentId: 'old-l' } } })
  check('legacy sessions.open fallback works', opened.includes('new-l'), `opened=${JSON.stringify(opened)}`)
  dispose()
}

// 用例 7：首帧 loading 后一次性填入历史归档，不应被当成新归档触发跳转
{
  const { ctx, opened, workspaces, sessions } = makeCtx(
    { phase: 'pending', archivedSessionIds: [] },
    { ids: ['old-h', 'new-h'], byId: { 'old-h': { id: 'old-h' }, 'new-h': { id: 'new-h', parentId: 'old-h' } } },
  )
  const dispose = plugin.apply(ctx)
  workspaces._set({ phase: 'ready', archivedSessionIds: ['old-h'] })
  check('historical archive on first ready snapshot does not jump', opened.length === 0, `opened=${JSON.stringify(opened)}`)
  workspaces._set({ phase: 'ready', archivedSessionIds: ['old-h', 'old-i'] })
  sessions._set({ ids: ['old-h', 'new-h', 'new-i'], byId: { 'old-h': { id: 'old-h' }, 'new-h': { id: 'new-h', parentId: 'old-h' }, 'new-i': { id: 'new-i', parentId: 'old-i' } } })
  check('new archive after baseline still jumps', opened.includes('new-i'), `opened=${JSON.stringify(opened)}`)
  dispose()
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAIL`)
process.exit(failures === 0 ? 0 : 1)
