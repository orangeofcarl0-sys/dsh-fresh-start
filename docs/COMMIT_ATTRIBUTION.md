# 提交归因与 PR 说明

本项目允许使用 Claude Code 编程。Git 作者、提交者及共同作者应反映真实贡献。保留项目或上游要求的 AI 使用说明、技术讨论和人工审阅记录。不要用提交过滤器隐去必要披露。

## 新克隆

在仓库根目录运行一次，使用本项目的 Node.js 和 Git。无需下载依赖。

```sh
node scripts/repository/install-hooks.mjs
node --test scripts/repository/attribution-filter.test.mjs
```

安装器在当前克隆的 Git 公共目录下安装三个转发脚本，重复运行安全。它不写全局配置，不替换已有的钩子。若已使用 `.githooks`，Git 可直接运行这三个文件。切换到早于本防护的分支时，转发脚本会因缺少项目文件拒绝操作，请使用独立克隆处理旧版本。

有其他钩子管理器时，先检查 `git config --show-origin --get-all core.hooksPath` 和 `git rev-parse --git-path hooks`。仅当管理器已将三个钩子转发到本克隆的 `.git/hooks` 时，使用 `node scripts/repository/install-hooks.mjs --delegated`。其他情况请在管理器中串联同名的 `.githooks/<hook>`，转交全部参数并保留非零退出码。多个 pre-push 消费者需要分别读取同一份原始标准输入。

## 哪些内容会被处理

- `prepare-commit-msg` 在编辑器之前清理明确的机器尾注，包括自定义名称的 Anthropic 机器邮箱、Claude Code 生成标记和明确标注的会话链接。`git commit --no-verify` 仍会运行此钩子。
- `commit-msg` 在编辑后再清理一次，重读文件做只读验证。两个钩子都检查 Git 的实际 Author 和 Committer，不改身份。仅剩署名、归属有疑问、消息损坏等情况会中止操作。请核对原文并补充真实变更摘要。
- 人名包含 Claude、普通 Anthropic 员工邮箱、签署及审阅行、工单关联和围栏内的示例保留。正文中的独立机器署名、身份与模型名冲突或不明会话链接需要人工核实。描述技术行为时可用行内引用或闭合代码围栏。
- `pre-push` 读取每一条 ref 更新，检查远端旧值到本地新值之间的所有原始提交。新分支和新标签检查全部可达提交，删除引用不引入提交。它只报告问题，不重写历史。缺少对象请先获取完整历史。
- 项目级 `.claude/settings.json` 的 `attribution: false` 需要 Claude Code 2.1.281 或更新版本。更早版本可能跳过整个文件。兼容旧客户端时改用 `{"attribution":{"commit":"","pr":"","sessionUrl":false}}`。该设置只减少自动生成内容，Git 与 CI 检查独立运行。

## 手工复核与修复

```sh
git var GIT_AUTHOR_IDENT
git var GIT_COMMITTER_IDENT
git cat-file commit HEAD
node scripts/repository/attribution-filter.mjs sanitize message.txt
node scripts/repository/attribution-filter.mjs check message.txt
node scripts/repository/attribution-filter.mjs range "$(git rev-parse origin/master)" "$(git rev-parse HEAD)"
```

`sanitize` 只修改指定消息文件，`check` 只读检查消息及当前身份。范围参数为完整提交 SHA。第一个参数全零表示没有旧分支。程序直接读取 `git cat-file --batch` 的原始字节，不使用 mailmap、替换对象或第一父链简化。浅克隆、嫁接历史、缺失对象和无法解码的消息均会失败。

未发布的最后一个提交可用 `git commit --amend` 修复，更早的本地提交可用交互式 rebase 逐个核实。先确认正确身份，再修复错误作者。不要替他人认领提交。已共享或已发布的历史须另行备份和授权。

## 远端准入

本地过滤有边界。`--no-verify` 会跳过编辑后的第二次检查。Git 底层写对象、未安装钩子的客户端、部分变基路径和 GitHub API 也可能绕过本地钩子。

1. [可信检查](../.github/workflows/commit-attribution.yml)使用 `pull_request_target`。只为默认目标分支的 PR 工作。从公开仓库匿名获取完整 Git 历史，验证 `refs/pull/<n>/head` 等于事件中的完整 SHA。从目标分支的基准 SHA 读取单个检查器。候选提交仅作为裸仓库中的对象，绝不在该任务中检出、安装依赖或执行。
2. 逐个检查基准到候选之间的提交，包括中间提交和分支上的合并提交。另行读取当前 PR，核对基准、Head、标题和正文。修改说明会重新触发检查。发现问题请只移除自动尾注，保留必要披露。工作流不编辑 PR、Issue 或评论。
3. 必需状态 `commit-attribution` 直接写到 PR Head。只有读取 PR 和报告状态两个权限。错误或对象缺失不会给出成功状态。另一个[回归工作流](../.github/workflows/attribution-tests.yml)在只读权限下运行候选测试，不能替代可信检查。
4. 主线规则应要求经 PR 合入，候选与基准保持同步，仅接受 GitHub Actions 来源的 `commit-attribution`。仅允许 rebase 合并，避免可编辑的 squash 或 merge 消息重新引入尾注。GitHub 会为变基生成新 SHA，主线 push 再审计实际范围。若此前 SHA 全零，则审计整条历史。
5. 管理员和可写入工作流、发布状态的凭据仍是信任边界。审阅对工作流及过滤器本身的改动，不向候选代码提供这些凭据。公开仓库改为私有前需调整匿名获取对象的步骤。

### 在新仓库启用或排查

公开仓库默认可能禁止 `pull_request_target`。若 Actions 显示 `Startup failure` 且没有生成状态，请先检查运行页的注释。仅在核实工作流没有执行候选代码后，在 Settings → Actions → Policies 中为 **`.github/workflows/commit-attribution.yml` 这一个路径** 配置事件白名单 `pull_request_target` 和 `push`。不要放开其他路径或扩大默认令牌权限。改工作流文件名时须同步更新策略。

首次部署需先在默认分支落地受信任版本并验证 push 审计，再把 GitHub Actions 来源的状态设为必需。若只看到 `regressions` 通过，应继续排查 `inspect` 任务和 Head 上的 `commit-attribution`，不能据此放行。修复事件策略后重新编辑当前 PR 说明即可触发复查，无需创建空提交。

参阅 [GitHub 的默认事件策略](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target)和[工作流执行策略](https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution)。

参考 [Claude Code 归因设置](https://code.claude.com/docs/en/settings-reference#attribution)、[Git 钩子](https://git-scm.com/docs/githooks)、[GitHub 目标分支事件](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request_target)和[分支规则](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)。
