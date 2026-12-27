---
name: branch-and-commit
description: "Use when creating or naming a branch, writing a commit message, preparing a branch for a pull request, changing an open pull request, or merging one in this repository."
user-invocable: true
---

# Branches and commits

One change is one branch, one pull request and one commit, and `main` stays a straight line of such commits.

## 1. Name the branch

`feat/<initials>/<description>` or `fix/<initials>/<description>`. There is no third prefix.

| Prefix | For | Examples |
| --- | --- | --- |
| `feat/` | Something new or improved, including documents, tooling, tests and refactoring | `feat/da/four-castle-walls`, `feat/da/repair-buildings` |
| `fix/` | Something that worked wrongly | `fix/da/soldiers-climbing-keep-walls`, `fix/da/vite-config-warning` |

- The initials are the first letters of the author's first name and surname, in lower case: `da` for Dominik Atrasik. The
  author is the person the work is for, never Claude or another tool.
- The description says what changes, in two to five simple English words: lower case, joined with hyphens.
- It makes sense to someone who sees only the list of branches: no ids, dates or tool names.
- When a change is both, take the prefix of its main purpose. Two unrelated changes are two branches.

Cut it from the latest `main`:

```bash
git fetch origin main
git switch -c feat/da/repair-buildings origin/main
```

This also holds when a tool has assigned a name such as `claude/project-thread-abc123`: before the first push, rename the
branch with `git branch -m feat/<initials>/<description>`. The owner permits creating and pushing the `feat/` or `fix/` branch of the
task in place of the assigned one. If the push is still refused, ask the owner. A branch that already has a pull request
keeps its name, because renaming it on GitHub closes the pull request.

## 2. Write the commit

```
sim: repair damaged buildings for part of their price

A damaged building could only be demolished and built again. A repair now
costs the missing share of the price. It is refused within 10 tiles of an
enemy, so a castle cannot be mended in the middle of a fight.
```

- **Subject**: the area prefix from the root `AGENTS.md` (`sim:`, `render:`, `ui:`, `server:`, `docs:`, `repo:` …), then what
  is different now, in plain words. When a change touches several areas, use the one it is mainly about.
- **Body**: after a blank line, what was wrong or missing, what happens now, and any decision a later reader would
  question. Leave it out only when the subject says everything.
- The owner is the only author and committer, with no attribution lines (*Authorship* in the root `AGENTS.md`). If
  `git config user.name` is someone else, set the identity that `git log -1 --format='%an <%ae>' origin/main` shows.

## 3. One commit per pull request

Commit as often as you like while working. Before opening the pull request, bring the branch onto the latest `main` with
a rebase (section 4), then join the commits into one, with a message written for the whole change:

```bash
git reset --soft "$(git merge-base HEAD origin/main)"
git commit
git log --oneline origin/main..HEAD     # exactly one line
```

The design document and the plan of a change go into the same commit. Run the gates on this final commit.

For later changes to the open pull request, such as review comments, amend that commit and correct its message if it no
longer fits:

```bash
git fetch origin <branch>
git log --oneline HEAD..origin/<branch>     # must be empty: nobody else pushed
git add <files>
git commit --amend
git push --force-with-lease=<branch>:$(git rev-parse origin/<branch>) origin <branch>
```

Rewrite only a branch whose commits are all the owner's. Never rewrite or force-push `main`.

## 4. Rebase, never merge

- To take in a newer `main`, or to resolve conflicts, follow the `rebase-conflicts` skill
  (`.claude/skills/rebase-conflicts/SKILL.md`). Never run `git merge origin/main` or press GitHub's **Update branch** with
  its merge option.
- To land a pull request, once the owner has asked for it, use **Rebase and merge** on GitHub, so that its one commit goes
  onto `main` without a merge commit.

## Check before opening the pull request

- The branch starts with `feat/` or `fix/` and the author's initials, and its name explains the change.
- `git log --oneline origin/main..HEAD` shows one commit, and `git log --merges origin/main..HEAD` shows none.
- The message describes the whole change, not its last step.

Then write the title and body with the `pr-description` skill.
