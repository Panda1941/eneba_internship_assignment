# CLAUDE.md

The project guidance is shared by every agent and lives in AGENTS.md:

@AGENTS.md

## Claude Code specifics

- The project `Stop` hook in `.claude/settings.json` runs `scripts/export-ai-logs.mjs` after every turn. It rewrites this session's log in `docs/ai-logs/claude-code/`. Don't edit those files by hand; they get overwritten.
