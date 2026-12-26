---
name: rebase-conflicts
description: "Resolve a pull request's or branch's merge conflicts by rebasing it onto the latest main, checking the result and pushing safely. Use when asked to resolve conflicts, rebase, or update a branch."
user-invocable: true
---

# Resolve conflicts with a rebase

Bring a feature branch onto the latest base branch with a rebase, never a merge commit, keeping what both sides meant.

Being asked to use this skill on a branch covers one force-push of that branch. It never covers pushing to `main`, or
rewriting a branch that holds someone else's commits: ask first in that case.

## 1. Prepare

1. Read the root `AGENTS.md` and the one of each project the branch touches. Their rules win over this skill.
2. The working tree must be clean. Commit or set aside open work first.
3. Fetch, and look at both sides (`main` stands for the pull request's real base):

   ```bash
   git fetch origin main <branch>
   git status -sb
   git log --oneline HEAD..origin/main                    # what is new on the base
   git log --format='%h %an %s' origin/main..HEAD         # what will be replayed
   git rev-parse HEAD origin/<branch>                     # must match
   ```

4. If the remote branch has commits you lack, take them in before you start. If any commit is not the branch owner's,
   stop and ask.
5. Note the remote branch's commit id and the old base (`git merge-base HEAD origin/main`), and keep a local way back:
   `git tag -f backup/pre-rebase HEAD`.

## 2. Rebase

```bash
git rebase origin/main
```

At each stop:

1. List the conflicts with `git status --short` and read them with `git diff`.
2. Find out why each side changed the lines: `git log -p -3 origin/main -- <file>` for the base,
   `git show REBASE_HEAD -- <file>` for the commit being replayed. In a rebase, `HEAD` / "ours" is the base and "theirs"
   is the branch's commit, the reverse of a merge.
3. Write the version that keeps both intentions. Never take a whole side with `--ours` or `--theirs` just to get past
   the stop. When order matters (which check runs first, which error is shown), choose it on purpose and remember why.
4. For `package-lock.json` or another generated file, take the base's version and generate it again with its tool.
5. `SELF_TEST_EXPECTED` is a computed number: when both sides changed it, neither is right. Finish the merge of the
   rules first, then take the number the self-test gives.
6. If the two sides really contradict each other, so that one behaviour must be dropped, ask the owner which to keep.
7. `git add <files>`, then `GIT_EDITOR=true git rebase --continue`.

If it goes wrong, `git rebase --abort` returns to the start.

Commits keep their author. The owner is the only author here, so the committer must be the owner too: set
`GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL` for the rebase when the local git identity is another one.

## 3. Check

```bash
git grep -nE '^(<<<<<<<|>>>>>>>)'                                # no markers left
git range-diff <old-base>..backup/pre-rebase origin/main..HEAD   # only the conflicts differ
```

- Read the range-diff: any difference outside the resolved conflicts needs an explanation.
- Changes that merge without a conflict can still break each other, for example a renamed function or a new rule. Run
  the gate of every project the branch touches on the rebased HEAD. Reinstall dependencies first if a lock file changed.
- Fix what breaks before pushing. Never skip a test to get past it.

## 4. Push

```bash
git push --force-with-lease=<branch>:<remote commit id from step 1> origin <branch>
```

Never use plain `--force`. If the push is refused, someone pushed meanwhile: fetch, look at the new commits and start
again.

Then fetch the base once more, in case it moved, and confirm on GitHub that the pull request has no conflicts. Checks
start again after the push. Do not merge the pull request unless asked.

## 5. Report

In a few sentences: which files conflicted, what each side wanted, how it was resolved, and which checks passed. Say if
the push dismissed an approval. Delete the backup tag once the pull request is merged.
