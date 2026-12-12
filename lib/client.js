// dsh-fresh-start — client half (browser)
//
// 配合 host 侧的 `/fresh` 命令：当老会话被归档时，自动把当前视图切换到
// `/fresh` 刚创建的新会话。
//
// 机制（dsh 0.3.0-rc.1 源码级；alpha.1 与 rc.1 的相关 API 未变）：
//   - host 侧 `/fresh` 用 `meta.parentSession = 老会话id` 创建新会话，于是新会话
//     的 header.parentSession 指向老会话，client 侧 summary 暴露为 `parentId`。
//   - 归档老会话时 host 广播归档变化，client 的 workspaces 运行时更新
//     `archivedSessionIds`（快照 store 触发订阅）。
//   - 本插件监听归档变化，找出「parentId === 新归档会话id」的新会话，调用
//     `ctx.uiWorkspace.openSession(id)` 跳转。0.2.2 起 client 的 view selection
//     归 uiWorkspace 管；更早的宿主用 `ctx.sessions.open(id)`，作为 fallback 保留。
//
// 时序兜底：归档广播、workspace 归属与新会话的会话列表同步是不同通道，顺序
// 不保证；0.3.0 里 `uiWorkspace.openSession` 对尚未被 Session Controller 认识的
// 会话会同步抛错（retain 解析不到目标），而不是静默失败。因此：
//   - 子会话尚未出现在 sessions.list → 记为 pending，主动 refresh 后重扫；
//   - 子会话已出现但 openSession 抛错 → 也保留 pending，按有界退避重试；
//   - 打开成功或超过重试上限才移除，避免一次时序竞争导致永久不跳转。
//   - openSession 会同步触发 store 更新；用 `opening` + `sweeping` 防重入，
//     否则订阅回调会在外层删除 pending 之前递归重开同一个会话。
//
// 浏览器 bundle 约定：必须以 `window.__ModuleLoader__.load({ id, factory })` 注册，
// id 为包名（dsh-fresh-start），factory 返回 `{ apply, inject }`。
const RETRY_DELAYS_MS = [250, 500, 1000, 2000, 4000]

window.__ModuleLoader__.load({
  id: 'dsh-fresh-start',
  factory: function (require) {
    const inject = ['sessions', 'workspaces', 'uiWorkspace']

    function apply(ctx) {
      const disposers = []
      // 首帧 workspace 快照可能还在 loading（archivedSessionIds 为空），随后
      // 一次性填入历史归档。若把这次填充当成「新归档」，页面每次加载都会为
      // 所有历史归档会话找子会话并重试跳转。因此只在快照就绪时建立基线，
      // 并且第一个 ready 快照只建立基线、不触发跳转。
      const initial = ctx.workspaces.list.getSnapshot()
      let prevArchived = initial.phase === void 0 || initial.phase === 'ready'
        ? new Set(initial.archivedSessionIds ?? [])
        : null
      // parentSessionId -> { attempts, timer }
      const pending = new Map()
      // 正在 openSession 的 parentId（openSession 会同步触发 store 更新）
      const opening = new Set()
      let sweeping = false

      // 选择并显示目标会话。0.2.2 起由 uiWorkspace 负责 view selection；
      // 更早宿主使用 sessions.open，保留 fallback。两者都不存在时返回 false。
      function openSession(id) {
        if (typeof ctx.uiWorkspace?.openSession === 'function') {
          ctx.uiWorkspace.openSession(id)
          return true
        }
        if (typeof ctx.sessions?.open === 'function') {
          ctx.sessions.open(id)
          return true
        }
        return false
      }

      // 找出 parentId 对应的新会话 id；尚未同步时返回 undefined。
      function findChild(parentId) {
        const snap = ctx.sessions.list.getSnapshot()
        for (const id of snap.ids) {
          if (snap.byId[id]?.parentId === parentId) return id
        }
        return void 0
      }

      // 尝试打开 parentId 的新会话。
      // 返回 'opened' / 'missing' / 'failed'（可退避重试）/ 'opening'（重入保护）。
      function tryOpenChild(parentId) {
        if (opening.has(parentId)) return 'opening'
        const childId = findChild(parentId)
        if (childId === void 0) return 'missing'
        opening.add(parentId)
        try {
          return openSession(childId) ? 'opened' : 'failed'
        } catch {
          return 'failed'
        } finally {
          opening.delete(parentId)
        }
      }

      function clearRetry(state) {
        if (state?.timer !== void 0) {
          clearTimeout(state.timer)
          state.timer = void 0
        }
      }

      // 主动拉一次 Host 会话列表，再清扫；用于归档广播先于列表同步的场景。
      function refreshThenSweep() {
        try {
          const refresh = ctx.sessions?.refresh
          if (typeof refresh === 'function') {
            Promise.resolve(refresh.call(ctx.sessions)).then(
              () => sweepPending(true),
              () => sweepPending(true),
            )
            return
          }
        } catch {
          // 旧宿主没有 refresh：交给 sessions.list 订阅与退避兜底
        }
        sweepPending(true)
      }

      function scheduleRetry(parentId, state) {
        state.timer = setTimeout(() => {
          state.timer = void 0
          if (!pending.has(parentId)) return
          refreshThenSweep()
        }, RETRY_DELAYS_MS[Math.min(state.attempts, RETRY_DELAYS_MS.length - 1)])
        // Node 测试环境不需要阻止事件循环退出
        if (typeof state.timer?.unref === 'function') state.timer.unref()
      }

      function sweepPending(countAttempt = false) {
        // openSession 同步触发的 store 更新会在外层删除 pending 前重入；
        // 这里直接返回，等外层这一轮处理完。
        if (sweeping || pending.size === 0) return
        sweeping = true
        try {
          for (const [parentId, state] of [...pending]) {
            const status = tryOpenChild(parentId)
            if (status === 'opened') {
              clearRetry(state)
              pending.delete(parentId)
              continue
            }
            if (status === 'opening') continue
            // 会话列表更新可能非常频繁（流式状态、token 统计等）。普通列表更新
            // 只做机会性重试并确保有定时器，不消耗重试次数；只有定时器/主动
            // refresh 这一轮才计数并退避，避免列表抖动把 5 次配额瞬间耗光。
            if (!countAttempt) {
              if (state.timer === void 0) scheduleRetry(parentId, state)
              continue
            }
            state.attempts += 1
            if (state.attempts > RETRY_DELAYS_MS.length) {
              console.warn('[fresh-start] gave up opening child of', parentId, `after ${state.attempts} attempts`)
              clearRetry(state)
              pending.delete(parentId)
              continue
            }
            if (status === 'failed' && state.attempts === 1) {
              console.warn('[fresh-start] session open not ready yet for child of', parentId, '— retrying')
            }
            clearRetry(state)
            scheduleRetry(parentId, state)
          }
        } finally {
          sweeping = false
        }
      }

      // 归档变化 → 立即尝试跳转，新会话尚未同步/尚未可打开则进 pending
      disposers.push(ctx.workspaces.list.subscribe(() => {
        const snap = ctx.workspaces.list.getSnapshot()
        const archived = new Set(snap.archivedSessionIds ?? [])
        if (prevArchived === null) {
          if (snap.phase !== void 0 && snap.phase !== 'ready') return
          prevArchived = archived
          return
        }
        const newly = [...archived].filter((id) => !prevArchived.has(id))
        prevArchived = archived
        for (const oldId of newly) {
          if (!pending.has(oldId)) pending.set(oldId, { attempts: 0, timer: void 0 })
          if (tryOpenChild(oldId) === 'opened') {
            clearRetry(pending.get(oldId))
            pending.delete(oldId)
          }
        }
        if (pending.size > 0) refreshThenSweep()
      }))

      // 会话列表更新 → 机会性补跳（不消耗重试配额）
      disposers.push(ctx.sessions.list.subscribe(() => sweepPending(false)))

      return function () {
        for (const state of pending.values()) clearRetry(state)
        pending.clear()
        for (const dispose of disposers) dispose()
      }
    }

    return { apply, inject }
  },
})
