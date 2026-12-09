# Deploy, simplified: one checks pipeline, deploy by checkbox, a script per job — design

Status: approved by the owner (2026-12-09). Refines `2026-12-09-deploy-pipelines-design.md`: what runs on the VM, the
settings, the drain and the protocol check stay as they are. Only the shape of the pipelines and the scripts changes.

## Intent

- **Fewer pipelines that say what they do.** `pr.yml` and `main.yml` only called `checks.yml` on two events. The owner
  wants pipelines that are clearly named: **checks**, **build**, **deploy**, **tools**.
- **Deploy by checkbox, like build.** Today a service is skipped by leaving its tag blank. The owner wants to tick the
  services to deploy, as in build.
- **A simpler deploy script.** `deploy.sh` (245 lines) does two jobs, app deploys and `tools`, with a branch in every
  step.

## Design

### Pipelines

| File | When | Does |
| --- | --- | --- |
| `checks.yml` | every PR to `main`; every push to `main` | the gates, the smoke test, the rehearsal (jobs `game`, `server`, `images`). A newer push cancels an older PR run; runs on `main` are never cancelled |
| `build.yml` | by hand | unchanged; its summary names the deploy inputs |
| `deploy.yml` | by hand: `environment`, `tag` (blank = the head of `main`), ticks `game`, `server`, `force` | checks the tag's images exist for each ticked service; runs `deploy.sh [--force] <tag> <service>…` |
| `tools.yml` | by hand: `environment`, `force` | runs `tools.sh [--force]` |

`pr.yml` and `main.yml` are removed. The required status checks become `game`, `server` and `images` (they were
`checks / game` …, named after the calling job): the owner updates branch protection once.

`deploy` takes one tag for the ticked services. Two tags at once is two runs; the protocol check still guards each
run. The tag may be given long or short; it is cut to 7 characters.

The shared action `deploy-to-vm` takes `command` (the script and its arguments, e.g. `tools.sh --force`) in place of
`arguments`.

### Scripts (`deploy/scripts/`)

```
deploy.sh [--force] <tag> <service>...   deploy those services (game, server) at that tag; the others keep theirs
deploy.sh --resume                       leave drain mode by hand
tools.sh [--force]                       apply Caddy and the Aspire Dashboard
```

- `lib.sh`, sourced by both: the deploy directory, the service list and their images, reading the settings from
  standard input, the running tags, `ops`, the drain (with its resume trap) and the finish (health, Caddy reload,
  resume).
- `deploy.sh`: arguments, tags, pull, protocol check, Postgres/Caddy/dashboard present, drain, swap (migrate then
  server, then game), finish.
- `tools.sh`: tags of the running app (refuses before a first deploy), pull, dry-run of Caddy, drain only if Caddy is
  recreated, recreate what changed, finish.

The service list stays one line in `lib.sh` (adding a service: that line, `images_of`, a compose entry, a checkbox in
build and deploy), as the earlier design asked.

## Testing

`rehearse.sh` keeps all 14 cases, calling the new arguments and `tools.sh`; it runs in the `images` job of
`checks.yml` and locally (Git Bash, Docker). Workflows are checked by GitHub on the PR.

## Done when

- Four workflow files; deploy has the checkboxes; the rehearsal passes locally and in CI.
- `deploy/README.md` describes the new inputs, scripts and check names.
