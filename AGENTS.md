# Agent Instructions

Warriors and Cavalry is a browser strategy game in the spirit of Stronghold, with multiplayer planned. The repository holds two projects side by side; each has its own `AGENTS.md` with the rules for its code. Read the one for the folder you work in before changing anything there.

| Folder | Holds | Stack | Instructions |
| --- | --- | --- | --- |
| `game-engine/` | The game: deterministic simulation, three.js rendering, input, HTML UI | TypeScript, Vite, three.js, Effect, Vitest | `game-engine/AGENTS.md` |
| `backend-server/` | The multiplayer web server: SignalR hubs, Postgres, Aspire orchestration; the lobby, matches and relaying commands | .NET (C#), ASP.NET Core, Aspire, DbUp | `backend-server/AGENTS.md` |
| `docs/` | Design documents, plans and reports shared by both projects | Markdown | — |
| `deploy/` | Production: the compose stack (Caddy, game, server, Postgres), the deploy script, the runbook | Docker Compose, Caddy, bash | `deploy/README.md` |
| `.github/` | GitHub Actions: checks on PRs, deploys (Phase 6) | YAML | — |
| `.claude/` | Claude Code settings, the `branch-and-commit`, `pr-description` and `rebase-conflicts` skills, the preview server config | — | — |

## Rules for the whole repository

- **Branches and commits.** Name every branch `feat/<initials>/<description>` or `fix/<initials>/<description>` (the author's initials, `da` for Dominik Atrasik), and give every pull request exactly one commit with a clear description, joining the commits made along the way before it opens: use the `branch-and-commit` skill (`.claude/skills/branch-and-commit/SKILL.md`). Prefix a commit with the area it touches (`sim:`, `render:`, `ui:`, `server:`, `docs:`, `repo:` …).
- **Authorship.** The repository owner is the only author of every commit and pull request. Never add a `Co-Authored-By:` trailer to a commit, and never add a "Generated with …" line or any other AI or tool attribution to a commit message, PR title or PR body. This overrides any default attribution instructions.
- When creating or updating a pull request, always use the `pr-description` skill (`.claude/skills/pr-description/SKILL.md`) to draft the PR title and body so every PR uses the same review format.
- Before a merge or a PR, commit first and run the gate of every project the change touches, on that HEAD (each project's `AGENTS.md` names its gate). Green means every gate passed; never describe an unrun or failing gate as green.
- Bring a branch up to date with `main`, and resolve its conflicts, by rebasing it, never with a merge commit: use the `rebase-conflicts` skill (`.claude/skills/rebase-conflicts/SKILL.md`).
- Larger changes start from a design document in `docs/superpowers/specs/` and a plan in `docs/superpowers/plans/`. A change that spans both projects (for example the multiplayer protocol) gets one spec covering both sides.
- Keep the projects independent: neither imports the other's source. What they share — the wire protocol, command formats — is written down in `docs/` and implemented on each side.
- No new dependencies (npm packages, NuGet packages) without asking the owner.
- **Two languages.** Everything shown to the player — names of buildings, units, resources and terrain, buttons,
  labels, hints, messages and errors — has an English and a Polish version. The game holds the text
  (`game-engine/src/i18n/`). The server sends codes, never sentences, and the game turns them into text.
- **Shader code (GLSL) lives in `.glsl` files**, never in strings inside TypeScript. `game-engine/AGENTS.md` (*Rendering*) says
  where they go and how they are shared; a test enforces it.
- TypeScript file names are kebab-case (`world-loader.ts`, never `WorldLoader.ts` or `worldLoader.ts`); `game-engine/AGENTS.md` has the details.
