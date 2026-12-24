# Deployment runbook

How Warriors and Cavalry runs on the internet, and the one-time steps to set it up. There is one environment,
production, on one Hetzner VM. The design is in `../docs/superpowers/specs/2026-12-06-internet-play-design.md`.

## How a change reaches players

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Owner
    participant GH as GitHub (repository)
    participant R as GitHub Actions runner<br/>(throwaway Linux VM)
    participant REG as ghcr.io<br/>(image registry)
    participant VM as Hetzner VM<br/>(/opt/wac)

    Dev->>GH: open a pull request
    GH->>R: checks.yml: run the checks
    Note over R: game tests + build, server build + tests,<br/>build the 3 images locally,<br/>smoke test + deploy rehearsal (no push)
    R-->>GH: checks green or red
    Dev->>GH: merge to main
    GH->>R: checks.yml: the same checks again (nothing is built for the VM)
    Dev->>GH: Actions → build: tick game and/or server
    R->>REG: docker push (game:abc1234, server:abc1234, migrate:abc1234),<br/>each labelled wac.protocol
    Dev->>GH: Actions → deploy: tag abc1234, tick game and/or server
    Note over R: production environment:<br/>its secrets and variables (approval first, if set)
    R->>VM: scp compose.yaml, Caddyfile, scripts/ (from main)
    R->>VM: ssh: scripts/deploy.sh abc1234 game server,<br/>the settings on standard input
    VM->>REG: docker compose pull (the images that change)
    Note over VM: protocol check, then drain: no new matches,<br/>wait up to 45 min for running ones to end
    VM->>VM: migrate, then only the services asked for
    VM->>VM: wait for /health, take players again
    VM-->>R: "game … -> abc1234, server … -> abc1234"
```

- **Five pipelines.** **checks** runs by itself on every pull request and every push to `main`: the tests of both
  projects, the smoke test and the deploy rehearsal. It builds nothing for the VM. The other four are started by hand
  (**Actions** tab):
  - **build** builds a commit of `main` into images, for the services you tick. The tag is the commit's 7-character
    short form.
  - **deploy** puts one tag on the VM for the services you tick (blank tag = the head of `main`); the others keep the
    tag they run. A rollback is a deploy of an older tag.
  - **tools** applies Caddy (its image, its Caddyfile) and the Aspire Dashboard.
  - **opengame** uploads the single-player game to opengame.io, where you publish it by hand. It never touches the VM;
    see **Publish to opengame.io**.
- **No settings file on the VM.** Every setting and secret lives in the GitHub `production` environment (setup step
  6). A run sends them to `deploy.sh` over the SSH session's standard input; they are never written to the VM's disk.
- **The deploy files come from `main` as it is now**, whatever the tags: a rollback runs today's `compose.yaml` with
  older images.
- **Game and server must speak one protocol.** Every image carries the label `wac.protocol`, and `deploy.sh` refuses to
  run a game and a server whose labels differ (also with `force`). Ship a protocol change by deploying both services at
  once.

The images are built **on GitHub's runner**, stored in **ghcr.io** (GitHub's container registry), and only
**downloaded** by the VM. The VM holds no source code and builds nothing: it runs exactly the bytes CI tested.

What runs on the VM, all in one Docker Compose project (`wac`) in `/opt/wac`:

```mermaid
flowchart LR
    P["Players (browser)"] -->|"HTTPS :443"| C["caddy<br/>certificates, HTTPS"]
    C -->|"edge network"| G["game<br/>nginx: the game files,<br/>/hubs → server"]
    G -->|"internal network"| S["server<br/>:8080 hub, :8081 operations"]
    M["migrate<br/>runs once per server deploy"] --> DB[("postgres<br/>volume wac_pgdata")]
    S --> DB
    S -->|"OTLP :18889"| D["dashboard<br/>Aspire Dashboard"]
    M -->|"OTLP"| D
    O["Owner, SSH tunnel"] -->|"127.0.0.1:18888"| D
```

Only Caddy has ports open to the internet (80, 443). The dashboard's UI listens on the VM's loopback only. Postgres,
the server and its operations port are reachable only from inside the Docker networks.

| File | Holds |
| --- | --- |
| `compose.yaml` | The six containers and how they connect; values from the deploy run's environment |
| `Caddyfile` | The site's host name and HTTPS |
| `scripts/deploy.sh` | Runs on the VM for **deploy**: pull, protocol check, drain, swap, health check |
| `scripts/tools.sh` | Runs on the VM for **tools**: pull, drain only if Caddy is recreated, swap, health check |
| `scripts/lib.sh` | What both share: settings from standard input, the drain, the health check and Caddy reload |
| `scripts/protocol-version.sh` | Reads the protocol version from the source, for the `wac.protocol` label |
| `compose.smoke.yaml`, `scripts/smoke.sh`, `scripts/rehearse.sh` | CI's checks of the stack and of the deploy scripts; also runnable locally (Git Bash, Docker) |
| `../.github/workflows/checks.yml`, `build.yml`, `deploy.yml`, `tools.yml`, `opengame.yml` | The five pipelines; `../.github/actions/deploy-to-vm` is the SSH part `deploy` and `tools` share |

## One-time setup

Do the steps in order. Each command has a note: what it does, and why it is needed. Commands run on your own machine
unless the block says **on the VM**.

### 1. Hetzner Cloud

In the Hetzner Cloud console (no commands):

1. Create an account. Pay by PayPal or SEPA direct debit; before signing up, ask Hetzner support whether a new account
   can be verified without a payment card.
2. Create a server: **CX23** (2 vCPU, 4 GB RAM, about €6 a month), image **Ubuntu 24.04**, location Falkenstein,
   Nuremberg or Helsinki, with IPv4. Add your SSH public key (next step) while creating it.
3. **Firewalls → Create firewall** with inbound rules only for TCP 22 (better: only from your own IP), TCP 80, TCP 443
   and UDP 443. Apply it to the server. This is what keeps everything else closed; do not rely on `ufw`, because Docker
   writes its own firewall rules and goes around it.

Your own SSH key, if you have none yet:

```bash
# Creates a key pair in ~/.ssh/id_ed25519 (private) and ~/.ssh/id_ed25519.pub (public).
# Why: the VM lets you in with this key instead of a password. Paste the .pub file into Hetzner (Security → SSH keys).
ssh-keygen -t ed25519 -C "you@wac"
```

### 2. Domain

At your domain's DNS provider, add one record:

| Name | Type | Value |
| --- | --- | --- |
| `play` (or any name you like) | A | the VM's IPv4 address |

```bash
# Asks DNS for the name's address. Why: Caddy can only get an HTTPS certificate once the name points at the VM.
nslookup play.<domain>
```

**No AAAA (IPv6) record.** Docker's networks here are IPv4 only, so a player arriving over IPv6 would be seen as the
Docker gateway's address: every IPv6 player would share one address, and the per-address limit (8 connections) would
refuse the ninth of them anywhere in the world. Add AAAA only after enabling IPv6 in Docker
(`/etc/docker/daemon.json`: `{"ipv6": true, "ip6tables": true}`, `enable_ipv6: true` on the networks,
`set_real_ip_from fd00::/8;` in nginx) and checking that the server logs real IPv6 client addresses.

### 3. The VM: user and SSH

```bash
# Logs in as root, once. Why: a fresh Hetzner VM only has root; you create your everyday user next.
ssh root@<vm-ip>
```

**On the VM** (as root):

```bash
# Creates the user "deploy", without a password login. Why: never work (or deploy) as root.
adduser --disabled-password --gecos "" deploy

# Gives "deploy" your SSH key (copied from root). Why: so you can log in as deploy with the same key.
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
cp /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys

# Lets "deploy" use sudo, and sets the password sudo asks for. Why: admin tasks without logging in as root.
# This password is for sudo only; SSH stays key-only.
usermod -aG sudo deploy
passwd deploy

# Turns off SSH password logins and root logins. Why: only someone with your key can get in.
# The file name starts with 01 so it is read before cloud-init's 50-cloud-init.conf (sshd keeps the first value).
cat > /etc/ssh/sshd_config.d/01-hardening.conf <<'EOF'
PasswordAuthentication no
PermitRootLogin no
EOF

# Restarts SSH with the new settings, then prints them. Why: check they are active; both lines must end in "no".
systemctl restart ssh
sshd -T | grep -Ei '^(passwordauthentication|permitrootlogin) '
```

Before closing the root session, check in a **second terminal** that the new user works (if it does not, you can still
fix things in the first one):

```bash
# Logs in as deploy with your key. Why: proves you are not locked out before root login is gone.
ssh deploy@<vm-ip>
```

### 4. The VM: updates, swap, Docker

**On the VM** (as `deploy`):

```bash
# Installs automatic security updates and turns them on. Why: the VM is on the internet; patches apply by themselves.
sudo apt-get update
sudo apt-get install -y unattended-upgrades
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

# Creates and turns on a 2 GB swap file, also after reboots. Why: a safety margin if memory runs short (4 GB RAM).
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Adds Docker's own package repository and its signing key. Why: Ubuntu's own Docker package is older and lacks
# the compose plugin version the deploy script uses.
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

# Installs Docker Engine and Docker Compose. Why: everything on the VM runs as containers.
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Lets "deploy" run docker without sudo. Why: the deploy script runs as deploy. Log out and in again afterwards.
sudo usermod -aG docker deploy

# Prints the compose version. Why: checks the install worked (after logging in again).
docker compose version
```

### 5. The VM: the app's folder

**On the VM** (as `deploy`):

```bash
# Creates /opt/wac, owned by deploy. Why: the deploy copies compose.yaml, the Caddyfile and scripts/ here.
# Nothing else goes in it: the settings live in GitHub (next step).
sudo install -d -o deploy -g deploy /opt/wac
```

### 6. GitHub: deploy key, settings and approval

On your machine:

```bash
# Creates a second key pair, only for GitHub's deploys (files wac-deploy and wac-deploy.pub).
# Why: GitHub's runner logs in to the VM with it; it is separate from your own key and can be replaced on its own.
ssh-keygen -t ed25519 -f wac-deploy -N "" -C "wac deploy"

# Adds the deploy key's public half to deploy's allowed keys on the VM. Why: lets the runner log in as deploy.
ssh deploy@<vm-ip> 'cat >> ~/.ssh/authorized_keys' < wac-deploy.pub

# Prints the VM's host key (its identity). Why: GitHub pins it, so the runner refuses to talk to an impostor.
ssh-keyscan -t ed25519 <vm-ip>

# Prints that host key's fingerprint. Why: compare it with the VM's own (next block) before trusting it.
ssh-keyscan -t ed25519 <vm-ip> | ssh-keygen -lf -
```

In the Hetzner web console (**Server → Console**, log in as deploy), not over the network:

```bash
# Prints the VM's host key fingerprint from the VM itself. Why: it must equal the one above; if not, stop.
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Then on GitHub, repository **Settings**:

1. **Environments → New environment** `production`:
   - **Required reviewers**: yourself, if you want a second click after starting a run. The runs are started by hand
     already, so this is optional; with it, no deploy or tools run touches the VM until you click **Approve**.
   - **Deployment branches and tags**: `main` only. A workflow file from another branch can then never deploy.
   - **Environment secrets** (a secret can be replaced but never read back):

     | Secret | Value |
     | --- | --- |
     | `SSH_PRIVATE_KEY` | the contents of the file `wac-deploy` (the private half) |
     | `SSH_KNOWN_HOSTS` | the line `ssh-keyscan -t ed25519 <vm-ip>` printed |
     | `SSH_HOST` | the VM's IPv4 address |
     | `SSH_USER` | `deploy` |
     | `POSTGRES_PASSWORD` | a random value: `openssl rand -hex 32`. Postgres takes it only when its volume is first made; to change it later, see **Rotate the database password** |
     | `DASHBOARD_TOKEN` | a random value: `openssl rand -hex 32`. The Aspire Dashboard's login token |

   - **Environment variables** (visible, not secret):

     | Variable | Value |
     | --- | --- |
     | `SITE_HOST` | `play.<domain>` (the name from step 2) |
     | `ACME_EMAIL` | your email (Let's Encrypt writes to it about the certificate) |
     | `DRAIN_SECONDS` | `2700` (45 minutes: how long a deploy waits for running matches) |
     | `ASPNETCORE_ENVIRONMENT` | `Production` (picks `appsettings.Production.json`; see **Settings per environment**) |
     | `COMPOSE_PROJECT_NAME` | `wac` (names the containers: `wac-server-1` …) |
     | `DEPLOY_DIR` | `/opt/wac` |

   The image repository is not a setting: the pipelines use `ghcr.io/<owner>/<repository>`, in lower case.

2. **Branches → branch protection on `main`**: require the status checks `game`, `server` and `images` (from
   the **checks** pipeline).

Afterwards delete the local `wac-deploy` private key file (GitHub holds it now), or keep it somewhere safe.

### 7. First deploy

1. **Actions → build → Run workflow**: leave `ref` blank (the head of `main`), tick **game** and **server**. The
   summary prints the tag, e.g. `abc1234`.
2. Make the three packages public: GitHub → your profile → **Packages** → `warriors-and-cavalry/game`, `/server`,
   `/migrate` → **Package settings → Change visibility → Public**. Why: the VM downloads them without logging in.
3. **Actions → deploy → Run workflow**: `tag` `abc1234` (or blank), **game** and **server** both ticked (a first
   deploy must name every service). Approve it if you set a required reviewer.
4. Open `https://play.<domain>`: the game loads, and **Play online** lists lobbies.

The first deploy also starts Postgres, Caddy and the dashboard. Later deploys only make sure they run; changing them
is the **tools** pipeline's job.

### Moving a VM that still has `/opt/wac/.env` (once)

A VM set up before the settings moved to GitHub runs images without the `wac.protocol` label, and keeps its settings
in `/opt/wac/.env`.

1. Add the new secrets and variables of step 6 to the `production` environment: copy `SITE_HOST`, `ACME_EMAIL`,
   `DRAIN_SECONDS` and **the same** `POSTGRES_PASSWORD` from `/opt/wac/.env` (the database keeps its password; see
   **Rotate the database password**); add `DASHBOARD_TOKEN`, `ASPNETCORE_ENVIRONMENT`, `COMPOSE_PROJECT_NAME`,
   `DEPLOY_DIR`.
2. **build** with both services ticked.
3. **deploy** with both services ticked: the running images have no protocol label, so a deploy of one service alone is
   refused. This also starts the dashboard.
4. **tools**, to apply the current Caddyfile.
5. **On the VM**: `rm /opt/wac/.env`. Why: it is no longer read, and it holds the database password.

## Settings per environment

The server reads its configuration in layers; a later one overrides an earlier one:

1. `appsettings.json` (in `backend-server/src/WarriorsAndCavalry.Server/`): the defaults every environment shares;
2. `appsettings.{ASPNETCORE_ENVIRONMENT}.json`: only the entries that differ, e.g. `appsettings.Production.json`, or
   `appsettings.Staging.json` for a test environment. A missing file is skipped;
3. environment variables (`Section__Key`): only what `compose.yaml` passes (the database, telemetry, the environment's
   name).

So:

- **A setting that differs per environment and is not secret** (a limit, a timeout, a log level) goes in that
  environment's `appsettings.{Environment}.json`, in the repository, through a pull request. Every server image holds
  all of these files and `ASPNETCORE_ENVIRONMENT` picks one at start, so the same tag can run in any environment.
  To change one: edit the file, merge, **build** with only **server** ticked, **deploy** that tag with only **server** ticked. Only
  the server is recreated.
- **A secret or a host-specific value** (a password, a token, a host name) goes in the GitHub environment, under the
  same name in each environment, and reaches the containers through `compose.yaml`.

A second environment (TEST) later: a GitHub environment `test` with the same names (`ASPNETCORE_ENVIRONMENT=Staging`,
`COMPOSE_PROJECT_NAME=wac-test`, `DEPLOY_DIR=/opt/wac-test`, its own `SITE_HOST` …), `test` added to the
`environment` choice of `deploy.yml` and `tools.yml`, its folder and DNS name made once.

## Publish to opengame.io

opengame.io hosts static browser builds, not container images. The **opengame** pipeline therefore builds the tag's
commit again as the single-player version (`npm run build:opengame`, described by `game-engine/opengame.json`) and
uploads that. It needs no run of **build** first.

**Set up once:**

1. The game must exist on your OpenGame account. If it does not, upload it the first time from your own machine:

   ```bash
   # Installs OpenGame's command line tool and signs you in through the browser.
   npm install -g @opengamehq/cli
   opengame login

   # Uploads the game, from game-engine/. Why: the pipeline only updates a game that already exists.
   opengame deploy .
   ```

2. Get the game's id and a token for the pipeline:

   ```bash
   # Lists your games with their ids.
   opengame games

   # Opens the browser to make a token for this game that can upload but not publish. It is shown once.
   opengame token create --name "GitHub deploys" --scopes deploy --game <id>
   ```

3. On GitHub, **Settings → Environments → New environment** `opengame`, with **Deployment branches and tags**: `main`
   only. Add the secret `OPENGAME_TOKEN` (the token) and the variable `OPENGAME_GAME_ID` (the id).

**Each release:** **Actions → opengame → Run workflow** with a `tag` (blank = the head of `main`). The run waits up to
5 minutes for OpenGame's checks and links the release's page. OpenGame then reviews the release; when that passes, press
**Publish** on that page. Until then players keep the version that is live.

What to know:

- **5 uploads in 24 hours** per account.
- **Tags from before 15 December 2026** have no OpenGame build, so the run refuses them.
- **To go back to an earlier version**, run `opengame rollback <release>` on your own machine (`opengame releases` lists
  them). Uploading an older tag works too, but goes through review again.
- **Exit code 6** means OpenGame no longer accepts the pinned version of its tool: raise `CLI_VERSION` in
  `opengame.yml` in a pull request.

## Aspire Dashboard: live logs and metrics

The dashboard shows what the server and the migrations send over OpenTelemetry, live: **structured logs** (filter by
level, text, a match or a connection), **traces** (each hub call and HTTP request, with its timing) and **metrics**
(requests, connections, .NET runtime: memory, GC, thread pool).

**Open it** — from your own machine:

```bash
# Forwards your local port 18888 to the dashboard on the VM, through SSH; keep this terminal open.
# Why: the dashboard listens only on the VM's loopback (127.0.0.1); nothing outside the VM reaches it otherwise.
ssh -N -L 18888:127.0.0.1:18888 deploy@<vm-ip>
```

Then open `http://localhost:18888` and log in with the `DASHBOARD_TOKEN` value. GitHub never shows a secret again,
so keep a copy in your password manager; if it is lost, set a new one and run **tools** (it recreates the dashboard).

What to know:

- **In memory only.** It keeps up to 20,000 log entries, 5,000 traces and its metrics, and loses them when its
  container restarts (a **tools** run that changes it, a VM reboot). It is for looking at what happens now, not an
  archive.
- **Memory limit 512 MB** (`mem_limit` in `compose.yaml`), so it cannot starve the game on the 4 GB VM.
- **Not in it:** Caddy, nginx (the game container) and Postgres do not speak OpenTelemetry. Their logs:
  `docker logs -f wac-caddy-1`, `wac-game-1`, `wac-postgres-1`.
- **If it is down**, the server drops its telemetry and plays on; nothing else depends on it.
- Its telemetry API (`/api/telemetry/…`) takes the same token as the key `x-api-key`; the smoke test uses it.
- Its version is pinned in `compose.yaml`; to update it, change the tag in a pull request and run **tools**.

## Connect to an environment's database

Each environment has its own Postgres: the container `<COMPOSE_PROJECT_NAME>-postgres-1` (`wac-postgres-1` in
production, `wac-test-postgres-1` in a TEST environment) with its own volume, on that environment's VM. It publishes
no port, not even on the VM's loopback; you reach it over SSH.

| What | Value |
| --- | --- |
| Database | `game` |
| User | `postgres` |
| Password | the `POSTGRES_PASSWORD` secret of that GitHub environment (GitHub never shows it again: keep a copy in your password manager; if it is lost, set a new one, see **Rotate the database password**) |
| Host and port | through the tunnel below: `localhost` and the local port you pick |

**A SQL prompt on the VM**, the quickest way (no password asked: `psql` inside the container is trusted):

```bash
# On the VM. Opens psql inside the environment's Postgres container. Why: nothing to forward, nothing to install.
# Swap wac for the environment's COMPOSE_PROJECT_NAME (wac-test …).
docker exec -it wac-postgres-1 psql -U postgres -d game
```

**A client on your own machine** (DBeaver, DataGrip, pgAdmin, a local `psql`): forward a local port through SSH to
the container's address on the VM's Docker network.

```bash
# Prints the Postgres container's address on its Docker network, e.g. 172.18.0.3.
# Why: Postgres listens only there; the address can change when the container is recreated, so ask again then.
ssh deploy@<vm-ip> "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' wac-postgres-1"

# Forwards your local port 15432 to that address, port 5432, through SSH; keep this terminal open.
# Why: the VM's firewall lets only SSH in; the tunnel carries the database connection inside it.
# Pick a different local port per environment (e.g. 15433 for TEST) so two tunnels can be open at once.
ssh -N -L 15432:<container-ip>:5432 deploy@<vm-ip>
```

Then connect to `localhost:15432`, database `game`, user `postgres`, with that environment's password, SSL off (the
tunnel already encrypts it). As a connection string:
`Host=localhost;Port=15432;Username=postgres;Database=game;Password=…`.

What to know:

- **It is the live database.** The user is `postgres`, a superuser: a stray `UPDATE` or `DROP` hits the players at
  once. Prefer read-only sessions (DBeaver: **Read-only connection**; `psql`: `SET default_transaction_read_only = on;`).
- **Schema changes go through migrations** (`backend-server/`, DbUp), never by hand: the next deploy's migrate would
  not know about them.
- **Close the tunnel** (Ctrl+C) when done.

## Rotate the database password

Postgres reads `POSTGRES_PASSWORD` only when its volume is first made, so changing the secret alone does nothing to
the database. In order:

```bash
# On the VM. Sets the new password in the database. Why: the server and migrate log in with it from now on.
# psql prompts for it (no password on the command line or in the shell history).
docker exec -it wac-postgres-1 psql -U postgres -d game -c '\password postgres'
```

1. Then set the same value as the `POSTGRES_PASSWORD` secret on GitHub.
2. **deploy** with only **server** ticked and `tag` set to the one running now (the run prints it as `server abc1234 -> …`, or see
   `docker ps`): the server and migrate start with the new password.

Until step 2, the running server keeps its open connections; a new database connection in between fails.

## Day to day

**On the VM**: no settings are there, so use `docker` itself rather than `docker compose`:

| Command | What it does | When |
| --- | --- | --- |
| `docker ps` | Lists the containers, their images (with tags) and whether they run | Check everything is up, see which tag runs |
| `docker logs -f wac-server-1` | Follows the server's log (also `wac-game-1`, `wac-caddy-1`, `wac-migrate-1`, `wac-postgres-1`, `wac-dashboard-1`) | Find out what went wrong |
| `docker exec wac-game-1 wget -qO- http://server:8081/ops/status` | Shows `draining`, open lobbies, running matches, connections | Before a deploy, or to see who plays |
| `docker exec -it wac-postgres-1 psql -U postgres -d game` | Opens a SQL prompt on the database | Look at stored data |
| `bash /opt/wac/scripts/deploy.sh --resume` | Makes the server take new matches again | Only if a deploy was killed mid-drain and players see "about to update" |

On GitHub (**Actions**):

| Pipeline | What it does |
| --- | --- |
| **build** | Builds the ticked services of a commit on `main` and pushes them |
| **deploy** with a tag and ticked services | Puts that tag on the VM for the ticked services; the others keep theirs. An older tag is a rollback (its images stay in ghcr.io) |
| **deploy** with **force** | Deploys without waiting for matches (**cuts them**): an urgent fix, on purpose |
| **tools** | Applies a new Caddy image (drains first, then restarts Caddy) and the dashboard. A changed Caddyfile is applied by every **tools** and **deploy** run, by a reload: matches keep going |
| **opengame** with a tag | Builds that commit for opengame.io and uploads it; it goes live when you press **Publish** there |
| A deploy while matches run | It waits up to `DRAIN_SECONDS` for them; if they outlast it, nothing changes, the server takes players again, and you run it again later |

## Check from outside

```bash
# Scans the VM's ports from another network (e.g. a phone hotspot). Why: only 22, 80 and 443 may be open.
nmap -Pn <vm-ip>
```
