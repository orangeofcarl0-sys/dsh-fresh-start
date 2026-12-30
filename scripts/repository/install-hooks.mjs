// Install only per-clone forwarding stubs. Never replace a hook manager or
// write into a user's shared core.hooksPath.
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const gitPath = (...args) => resolve(execFileSync('git', ['rev-parse', '--path-format=absolute', ...args], { encoding: 'utf8' }).trim())
const local = join(gitPath('--git-common-dir'), 'hooks')
const active = gitPath('--git-path', 'hooks')
const names = ['prepare-commit-msg', 'commit-msg', 'pre-push']
const delegates = process.argv[2] === '--delegated'
if (process.argv.length !== (delegates ? 3 : 2) || gitPath('--show-toplevel') !== process.cwd()) {
  throw new Error('Run node scripts/repository/install-hooks.mjs [--delegated] from the repository root.')
}
if (active === resolve('.githooks')) {
  console.log('Git already uses .githooks.')
} else {
  if (active !== local && !delegates) {
    throw new Error(`Git uses ${active}. Chain .githooks from that manager. Use --delegated ONLY if it already forwards to ${local}.`)
  }
  const stubs = names.map(name => {
    const file = join(local, name)
    const text = `#!/bin/sh\nexec sh .githooks/${name} "$@"\n`
    const present = existsSync(file)
    if (present && (!lstatSync(file).isFile() || readFileSync(file, 'utf8') !== text)) {
      throw new Error(`Existing ${file} left untouched. Chain .githooks/${name} from your hook manager.`)
    }
    return { file, text, present }
  })
  mkdirSync(local, { recursive: true })
  for (const { file, text, present } of stubs) {
    if (!present) writeFileSync(file, text, { flag: 'wx', mode: 0o755 })
    chmodSync(file, 0o755)
  }
  console.log(`Installed ${names.join(', ')} in ${local}. Active path: ${active}.`)
}
