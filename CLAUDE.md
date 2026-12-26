@AGENTS.md

## Claude Code

`AGENTS.md` is the single source of project rules for both Codex and Claude Code. Put shared rules there; keep only Claude-specific notes here.

- Start the app with `preview_start` using `dev` or `dev-admin` from `.claude/launch.json` when the desktop app's browser tools are available; both run the repository wrapper on port 3000. Otherwise run the same `bun run` script as a background command.
- The "in-app Browser" in `AGENTS.md` is Claude's built-in browser. Set the canonical viewports with `resize_window`, and reset it to `desktop` afterwards.
- `.claude/settings.json` denies reading and editing `.env`. Do not work around it through shell commands or scripts.
- Personal overrides belong in `.claude/settings.local.json` or `CLAUDE.local.md`, which are not committed.
