# 2026-12-30 主线归因修复记录

经维护者授权，`master` 在 2026-12-30 10:33 UTC 用绑定旧 SHA 的条件推送完成切换。修复对象为已确认的 3 条 Claude Code 机器共同作者尾注。没有重置任何人的身份。

| 范围 | 值 |
| --- | --- |
| 切换前 HEAD | `67150e46c890cf8198a4024da66672af2fc1451c` |
| 切换后 HEAD | `729050f8a92bb7b6281ade33dcf2a6acc2134047` |
| 两侧相同的 Tree | `c46733a191704491e1d5ab53461697130d867af6` |
| 最后一个无需改动的提交 | `dee96274fea9d134882f42d6ab7765dc462aeb7e` |
| 已验证的离线 Bundle SHA-256 | `7b6b2d340c0b1f29febddfc548c0c897826eb01454b9c8caea1e082cb3e37d76` |

[完整映射](master-rewrite-2026-12-30.tsv)按父提交在前的顺序列出全部 53 个提交。前 50 个 SHA 不变。最后 3 个各删除一个尾注及其分隔空行，后两个同时更新父 SHA。逐项校验了原始消息差异、原身份和时间、Tree、父链及顺序。没有签名提交，9 个附注标签保持原对象和指向，切换时无 GitHub Release、开放 PR 或活动工作流。没有仅由标签保留的旧提交。

切换前 GitHub 首页显示 2 位贡献者，Insights 的 All 视图为维护者 53 次和 Claude 3 次。REST Contributors 当时只列维护者 53 次。切换后从 GitHub 重新克隆，53 个原始对象与预期一一相符。Insights 的 All 视图已只列维护者 53 次。首页侧栏使用独立缓存，不能只凭该侧栏决定再次改写历史。

## 核验与协作

- 原始历史、标签和远端配置快照由维护者离线保管。历史记录里的旧 SHA 是当时的证据。定位当前提交时用映射表第二列。
- 旧克隆先备份未推送改动并执行 `git fetch origin`。从 `origin/master` 建新分支，仅迁移自己的新改动。不要把旧主线合入新主线。新克隆按[安装说明](../docs/COMMIT_ATTRIBUTION.md)安装钩子。
- 审计固定的历史范围可运行以下命令。返回结果应为 53 个干净提交，输出的 Tree 应与表格一致。

```sh
node scripts/repository/attribution-filter.mjs range 0000000000000000000000000000000000000000 729050f8a92bb7b6281ade33dcf2a6acc2134047
git rev-parse '729050f8a92bb7b6281ade33dcf2a6acc2134047^{tree}'
```

[防护 PR #2](https://github.com/orangeofcarl0-sys/dsh-fresh-start/pull/2) 在修复后单独引入钩子及工作流，合入提交为 `5e7cbd1a28fe34695e221bdbf336e15839b118ca`。[首次主线审计](https://github.com/orangeofcarl0-sys/dsh-fresh-start/actions/runs/52735859732)通过后启用了[默认分支规则集](https://github.com/orangeofcarl0-sys/dsh-fresh-start/rules/30884264)。后续防护及审计文件会正常改变主线 Tree，不属于上述历史改写。

[PR #3](https://github.com/orangeofcarl0-sys/dsh-fresh-start/pull/3) 首次触发时遇到公开仓库的默认事件限制。维护者为归因工作流单独配置了事件策略。对同一个 Head `8566c8773bc3b897b1b0237a35c631d779f77c1c`，无链接测试字段令[正文检查失败](https://github.com/orangeofcarl0-sys/dsh-fresh-start/actions/runs/52736992762)，合入被阻止。仅移除测试段落后，[相同 Head 通过](https://github.com/orangeofcarl0-sys/dsh-fresh-start/actions/runs/52737123316)。测试没有将异常署名提交至主线。
