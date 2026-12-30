// No dependencies, project imports, mailmaps or candidate code. CI can run this
// single file directly from a trusted Git blob in a repository with no checkout.
import { isUtf8 } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, writeFileSync, existsSync } from 'node:fs'

const machineEmail = /^(?:noreply@anthropic\.com|(?:\d+\+)?claude(?:\[bot\])?@users\.noreply\.github\.com)$/i
const model = /^claude(?:[ -]+(?:code|opus|sonnet|haiku))+(?:[ -]+v?\d+(?:[.-]\d+)*)?$/i
const coauthor = /^co[ -]?authored[ -]?by[ \t]*:[ \t]*(.*)$/i
const session = /^claude[ -]session[ \t]*:[ \t]*(.*)$/i
const generated = /^(?:🤖\uFE0F?[ \t]*)?generated[ \t]+(?:with|by)[ \t]+(.+)$/i
const product = /^(?:claude[ \t]+code|\[claude[ \t]+code\])(?:[ \t]*\(https:\/\/(?:(?:www\.)?claude\.com\/claude-code|claude\.ai\/code|(?:www\.)?anthropic\.com\/claude-code)\/?\))?\.?$/i
const sessionUrl = /^https:\/\/claude\.ai\/[^\s<>]+$/i
const rawSession = /^https:\/\/claude\.ai\/(?:code\/session[_/-]|session\/|chat\/)[a-z0-9_-]+(?:[/?#][^\s<>]*)?$/i
const address = /^([^<>]*)<([^<>\s]+)>$/
const failure = message => { throw new Error(message) }

function decode(bytes) {
  if (!isUtf8(bytes) || bytes.includes(0)) failure('Invalid UTF-8 or NUL in message. Supply intact UTF-8 text.')
  const value = bytes.toString('utf8')
  if (/\r(?!\n)/.test(value)) failure('Unexpected carriage return. Use LF or CRLF.')
  return value
}

// A person's name can be Claude. Only a known machine mailbox permits
// co-author removal. Malformed or conflicting signals require human review.
function classify(line, pr) {
  const by = coauthor.exec(line)
  if (by) {
    const who = address.exec(by[1])
    if (who && machineEmail.test(who[2])) return 'co-author'
    if (model.test((who?.[1] ?? by[1]).trim()) ||
        /(?:noreply@anthropic\.com|claude(?:\[bot\])?@users\.noreply\.github\.com)/i.test(by[1]) ||
        (!who && /^claude(?:$|\s+(?:code|opus|sonnet|haiku)\b)/i.test(by[1]))) return 'ambiguous co-author'
  }
  const text = generated.exec(line)?.[1]
  if (text && product.test(text)) return 'promotion'
  if (text && /^\[claude[ \t]+code\]\(/i.test(text)) return 'ambiguous promotion'
  const link = session.exec(line)?.[1]
  if (link !== undefined) {
    const url = /^(?:<([^<>]+)>|\[[^\]]+\]\(([^()]+)\))$/.exec(link)
    return sessionUrl.test(url?.[1] ?? url?.[2] ?? link) ? 'session' : 'ambiguous session'
  }
  if (/^\[claude[ -]session\]\(https:\/\/claude\.ai\/[^\s)]+\)$/i.test(line)) return 'session'
  // A bare chat link could be someone's evidence. Never silently remove it.
  if (rawSession.test(line)) return pr ? 'session' : 'ambiguous session'
  if (pr && product.test(line.replace(/^🤖\uFE0F?\s*/, '')) && line.includes('](')) return 'promotion'
}

function inspectMessage(value, { sanitize = false, preparing = false, pr = false, editor = false } = {}) {
  const lines = value.match(/[^\n]*\n|[^\n]+$/g) ?? []
  const hits = new Map()
  let fence, lastProse = -1, content = false, fencedAttribution = false
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim()
    if (!line) continue
    if (editor && /^# -+ >8 -+$/.test(line)) break // git commit -v patch
    if (editor && raw.startsWith('#')) continue
    const marker = /^(`{3,}|~{3,})/.exec(line)?.[1]
    if (fence || marker) {
      if (!fence) {
        fence = marker
        fencedAttribution = false
      }
      else if (marker?.[0] === fence[0] && marker.length >= fence.length && marker === line) fence = undefined
      else if (classify(line, pr)) fencedAttribution = true
      content = true
      lastProse = i
      continue
    }
    const kind = classify(line, pr)
    if (kind) {
      hits.set(i, kind)
      continue
    }
    if (!/^(?:co-authored-by|signed-off-by|reviewed-by|tested-by|acked-by)[ \t]*:/i.test(line)) content = true
    // Ordinary trailers and -x provenance can follow a machine trailer.
    if (!/^[\w-]+[ \t]*:/.test(line) && !/^\(cherry picked from commit [0-9a-f]+\)$/i.test(line)) lastProse = i
  }
  if (fence && fencedAttribution) failure('Unclosed code fence near attribution. Review the message manually.')
  for (const [i, kind] of hits) {
    const detail = `${kind} on line ${i + 1}: ${JSON.stringify(lines[i].trim().slice(0, 250))}`
    if (kind.startsWith('ambiguous') || i < lastProse) failure(`Review uncertain attribution (${detail}). No text removed.`)
    if (!sanitize) failure(`Unexpected ${detail}. Remove only the automatic footer.`)
  }
  if (!content && !pr && (!(preparing && editor) || hits.size)) failure('Empty commit message. Provide a summary of the actual change.')
  if (!hits.size) return value

  // Keep the bytes and line endings of retained lines. Trim only an orphaned
  // separator before a removed suffix, never reformat the rest of the message.
  const kept = lines.filter((_, i) => !hits.has(i))
  while (kept.length && !kept.at(-1).trim()) kept.pop()
  return kept.join('')
}

function identity(role, field) {
  const match = /^([^<>\n]+) <([^<>\s]+)> -?\d+ [+-]\d{4}$/.exec(field)
  if (!match || !match[1].trim() || machineEmail.test(match[2]) || model.test(match[1].trim())) {
    failure(`Invalid ${role} ${JSON.stringify(field)}. Verify git var GIT_${role.toUpperCase()}_IDENT, user.name, user.email and overrides. Do not guess a replacement.`)
  }
}

function git(...args) {
  return execFileSync('git', ['--no-replace-objects', ...args], {
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 32 * 1024 * 1024,
  }).trim()
}

function messageFile(mode, file) {
  const sanitize = mode !== 'check'
  const preparing = mode === 'prepare-commit-msg'
  // Git exports GIT_EDITOR=: for non-interactive commits. There a leading
  // hash (e.g. "#123 fix") is part of the message, not editor scaffolding.
  const editor = (preparing || mode === 'commit-msg') && process.env.GIT_EDITOR !== ':'
  if (mode !== 'sanitize') {
    identity('Author', git('var', 'GIT_AUTHOR_IDENT'))
    identity('Committer', git('var', 'GIT_COMMITTER_IDENT'))
  }
  const stat = lstatSync(file)
  if (!stat.isFile() || (sanitize && stat.nlink !== 1)) failure('Expected a regular, unlinked message file.')
  const value = decode(readFileSync(file))
  const clean = inspectMessage(value, { sanitize, preparing, editor })
  if (clean !== value) writeFileSync(file, clean)
  if (mode === 'commit-msg') inspectMessage(decode(readFileSync(file)), { editor })
}

// No formatting via log/show. Frame each raw object by the byte count returned
// by cat-file so a message cannot inject another object or identity header.
function inspectObject(bytes) {
  const end = bytes.indexOf('\n\n')
  if (end < 0) failure('Missing commit header separator.')
  const headers = decode(bytes.subarray(0, end)).split('\n')
  for (const role of ['author', 'committer']) {
    const fields = headers.filter(line => line.startsWith(role + ' '))
    if (fields.length !== 1) failure(`Expected one ${role} field.`)
    identity(role[0].toUpperCase() + role.slice(1), fields[0].slice(role.length + 1))
  }
  inspectMessage(decode(bytes.subarray(end + 2)))
}

function inspectObjects(ids) {
  if (!ids.length) return
  const data = execFileSync('git', ['--no-replace-objects', 'cat-file', '--batch'], {
    input: ids.join('\n') + '\n', env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
    maxBuffer: 64 * 1024 * 1024,
  })
  let start = 0, errors = 0
  for (const id of ids) {
    const end = data.indexOf(10, start)
    const header = /^([0-9a-f]+) commit (\d+)$/.exec(data.toString('ascii', start, end))
    if (end < 0 || header?.[1] !== id) failure(`Missing or invalid commit ${id}. Fetch the full history.`)
    const next = end + 1 + Number(header[2])
    if (data[next] !== 10) failure(`Truncated commit ${id}.`)
    try {
      inspectObject(data.subarray(end + 1, next))
    } catch (e) {
      console.error(`[commit-attribution] ${id} ${e.message}`)
      errors++
    }
    start = next + 1
  }
  if (start !== data.length) failure('Unexpected data after raw commits.')
  if (errors) failure(`${errors} invalid commit(s). Inspect git cat-file commit <SHA>. For unpublished changes use git commit --amend or git rebase -i, then recheck. Do not rewrite published history without authorization.`)
}

function range(base, head, push = false) {
  const size = git('rev-parse', '--show-object-format') === 'sha256' ? 64 : 40
  const zero = '0'.repeat(size)
  if (![base, head].every(id => id.length === size && /^[0-9a-f]+$/.test(id))) failure('Expected two full Git object IDs.')
  if (push && head === zero) return // deletion
  if (git('rev-parse', '--is-shallow-repository') !== 'false' ||
      existsSync(git('rev-parse', '--git-path', 'info/grafts'))) failure('Incomplete or grafted history. Fetch a full, unmodified clone.')
  const commit = id => {
    // pre-push can receive an annotated tag. CI must name the commit itself.
    const sha = git('rev-parse', '--verify', id + '^{commit}')
    if (!push && sha !== id) failure(`Expected a commit SHA: ${id}`)
    return sha
  }
  const tip = commit(head)
  const revisions = base === zero ? [tip] : [tip, '^' + commit(base)]
  const list = git('rev-list', '--topo-order', '--reverse', ...revisions, '--')
  const ids = list ? list.split(/\r?\n/) : []
  if (ids.some(id => id.length !== size || !/^[0-9a-f]+$/.test(id))) failure('Invalid revision list.')
  inspectObjects(ids)
  console.log(`[commit-attribution] ${ids.length} commit(s) checked through ${tip}.`)
}

function main([mode, ...args]) {
  if (['prepare-commit-msg', 'commit-msg', 'sanitize', 'check'].includes(mode) && args.length === 1) {
    return messageFile(mode, args[0])
  }
  if (mode === 'range' && args.length === 2) return range(...args)
  if (mode === 'pre-push' && !args.length) {
    for (const line of decode(readFileSync(0)).split(/\r?\n/)) {
      if (!line) continue
      const fields = line.split(' ')
      if (fields.length !== 4) failure('Invalid pre-push input.')
      range(fields[3], fields[1], true)
    }
    return
  }
  if (mode === 'pr' && args.length === 2) {
    const pr = JSON.parse(decode(readFileSync(args[0])))
    if (pr.head?.sha !== args[1] || typeof pr.title !== 'string' ||
        (pr.body !== null && typeof pr.body !== 'string')) failure('Missing PR data or stale PR head.')
    inspectMessage(pr.title, { pr: true })
    inspectMessage(pr.body ?? '', { pr: true })
    return
  }
  failure('Usage: attribution-filter.mjs sanitize|check <file> | range <base-sha> <head-sha> | pr <pr.json> <head-sha> | pre-push')
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(`[commit-attribution] ${error.message.replace(/[\r\n]+/g, ' ')}`)
  process.exitCode = 1
}
