# AI conversation logs

The assignment asks for the full agent chat history, prompts and responses both. Each session gets its own file here, so parallel sessions never write to the same file.

**[`FULL_LOG.md`](FULL_LOG.md) has all of them in one file**, oldest first with a list of sessions at the top. It was put together once, at submission, and doesn't update by itself. The last session, which only cleaned up branches, built that file and prepared the submission, is not logged.

## Claude Code (automatic)

`claude-code/<date>_<session-id>.md` is generated from Claude Code's local transcript (`~/.claude/projects/<project>/<session-id>.jsonl`), including subagent transcripts.

- The `Stop` hook in `.claude/settings.json` regenerates the current session's file after every turn.
- To regenerate every session by hand: `node scripts/export-ai-logs.mjs` from the repo root.

What the export keeps and drops:

- **Kept in full:** every user prompt and every assistant reply.
- **Kept, folded into `<details>`:** tool calls, tool results and thinking. Tool calls and results are cut at 6,000 characters each, because file dumps and command output would otherwise drown the conversation.
- **Dropped:** the harness's `<system-reminder>` blocks (injected context, not part of the conversation) and attachment bytes (a PDF shows as `[attached document]`). Email addresses are replaced with `[email redacted]`.

## Other tools

Sessions in other tools (another agent, or a web chat) go in a folder named after the tool, for example `gemini/` or `codex/`. Add the exported Markdown there, or a link to the shared chat.
