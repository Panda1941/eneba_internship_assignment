import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputDir = join(repoRoot, 'docs', 'ai-logs', 'claude-code')
const transcriptsDir =
  process.env.CLAUDE_TRANSCRIPTS_DIR ??
  join(homedir(), '.claude', 'projects', repoRoot.replace(/[^a-zA-Z0-9]/g, '-'))

const TOOL_TEXT_LIMIT = 6000
// Stripe keys and webhook secrets, and passwords inside database URLs.
const SECRET_PATTERN = /\b(?:[sr]k_(?:test|live)_|whsec_)[A-Za-z0-9]{10,}|(?<=:\/\/[^\s:@/]+:)(?!eneba@)[^\s:@/]+(?=@)/g
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g

function readJsonLines(path) {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .flatMap((line) => {
      try {
        return [JSON.parse(line)]
      } catch {
        return []
      }
    })
}

function clean(text) {
  return text
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '')
    .replace(SECRET_PATTERN, '[secret redacted]')
    .replace(EMAIL_PATTERN, '[email redacted]')
    .trim()
}

function truncate(text) {
  if (text.length <= TOOL_TEXT_LIMIT) return text
  return `${text.slice(0, TOOL_TEXT_LIMIT)}\n… [truncated ${text.length - TOOL_TEXT_LIMIT} characters]`
}

function fence(text) {
  const longestRun = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const ticks = '`'.repeat(longestRun + 1)
  return `${ticks}\n${text}\n${ticks}`
}

function details(summary, body) {
  return `<details><summary>${summary}</summary>\n\n${fence(body)}\n\n</details>`
}

function toolResultText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return JSON.stringify(content, null, 2)
  return content
    .map((block) => (block.type === 'text' ? block.text : `[${block.type}]`))
    .join('\n')
}

function renderBlock(block) {
  switch (block.type) {
    case 'text': {
      const text = clean(block.text)
      return text === '' ? null : text
    }
    case 'document':
      return `_[attached document: ${block.title ?? block.source?.media_type ?? 'file'}]_`
    case 'image':
      return '_[attached image]_'
    case 'thinking': {
      const thinking = clean(block.thinking ?? '')
      return thinking === '' ? null : details('Thinking', thinking)
    }
    case 'tool_use':
      return details(`Tool call: ${block.name}`, clean(truncate(JSON.stringify(block.input, null, 2))))
    case 'tool_result':
      return details(block.is_error ? 'Tool error' : 'Tool result', clean(truncate(toolResultText(block.content))))
    default:
      return null
  }
}

function renderTranscript(entries, headingLevel) {
  const heading = '#'.repeat(headingLevel)
  const parts = []
  let currentRole = null

  for (const entry of entries) {
    if ((entry.type !== 'user' && entry.type !== 'assistant') || entry.isMeta) continue
    const content = entry.message?.content
    const blocks = typeof content === 'string' ? [{ type: 'text', text: content }] : (content ?? [])

    for (const block of blocks) {
      const rendered = renderBlock(block)
      if (rendered === null) continue
      const role = entry.type === 'assistant' || block.type === 'tool_result' ? 'Claude' : 'User'
      if (role !== currentRole) {
        parts.push(`${heading} ${role}`)
        currentRole = role
      }
      parts.push(rendered)
    }
  }
  return parts.join('\n\n')
}

function sessionTitle(sessionDir, entries) {
  const titleFile = join(sessionDir, 'custom-title.json')
  if (existsSync(titleFile)) {
    const title = JSON.parse(readFileSync(titleFile, 'utf8')).customTitle
    if (title) return title
  }
  const titles = entries.filter((entry) => entry.type === 'custom-title').map((entry) => entry.customTitle)
  return titles.at(-1) ?? 'Untitled session'
}

function renderSubagents(sessionDir) {
  const subagentDir = join(sessionDir, 'subagents')
  if (!existsSync(subagentDir)) return ''

  const sections = readdirSync(subagentDir)
    .filter((name) => name.endsWith('.jsonl'))
    .sort()
    .map((name) => {
      const metaPath = join(subagentDir, name.replace(/\.jsonl$/, '.meta.json'))
      const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {}
      const label = [meta.agentType, meta.model, meta.description].filter(Boolean).join(' · ')
      const body = renderTranscript(readJsonLines(join(subagentDir, name)), 4)
      return `### Subagent ${basename(name, '.jsonl')}${label ? ` (${label})` : ''}\n\n${body}`
    })

  return sections.length === 0 ? '' : `\n\n## Subagent transcripts\n\n${sections.join('\n\n')}`
}

function exportSession(transcriptPath) {
  const sessionId = basename(transcriptPath, '.jsonl')
  const sessionDir = join(dirname(transcriptPath), sessionId)
  const entries = readJsonLines(transcriptPath)
  const firstTimestamp = entries.find((entry) => entry.timestamp)?.timestamp ?? new Date().toISOString()
  const date = firstTimestamp.slice(0, 10)
  const title = sessionTitle(sessionDir, entries)

  const markdown = [
    `# ${title}`,
    `- Session: \`${sessionId}\`\n- Started: ${firstTimestamp}\n- Tool: Claude Code`,
    renderTranscript(entries, 2) + renderSubagents(sessionDir),
  ].join('\n\n')

  mkdirSync(outputDir, { recursive: true })
  const outputPath = join(outputDir, `${date}_${sessionId}.md`)
  writeFileSync(outputPath, `${markdown}\n`)
  return outputPath
}

async function readStdin() {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

if (process.argv.includes('--hook')) {
  const input = JSON.parse(await readStdin())
  if (input.transcript_path && existsSync(input.transcript_path)) {
    exportSession(input.transcript_path)
  }
} else {
  if (!existsSync(transcriptsDir)) {
    console.error(`No transcripts found in ${transcriptsDir}`)
    process.exit(1)
  }
  const files = readdirSync(transcriptsDir).filter((name) => name.endsWith('.jsonl'))
  for (const file of files) {
    console.log(exportSession(join(transcriptsDir, file)))
  }
}
