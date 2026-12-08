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
    GH->>R: pr.yml: run the checks
    Note over R: game tests + build, server build + tests,<br/>build the 3 images locally,<br/>smoke test + deploy rehearsal (no push)
    R-->>GH: checks green or red
    Dev->>GH: merge to main
    GH->>R: main.yml: the same checks again
    R->>R: build game, server, migrate images,<br/>tagged with the 7-character commit
    R->>REG: docker push (game:abc1234, server:abc1234, migrate:abc1234)
    R->>Dev: "deploy" waits for approval
    Dev->>GH: Review deployments → Approve
    GH->>R: deploy.yml starts
    R->>VM: scp compose.yaml, Caddyfile, scripts/ (never .env)
    R->>VM: ssh: scripts/deploy.sh abc1234
    VM->>REG: docker compose pull (downloads the abc1234 images)
    Note over VM: drain: no new matches,<br/>wait up to 45 min for running ones to end
    VM->>VM: docker compose up -d (migrate runs, new server and game start)
    VM->>VM: wait for /health, reload Caddy, take players again
    VM-->>R: "deployed abc1234"
```

The images are built **on GitHub's runner**, stored in **ghcr.io** (GitHub's container registry), and only
**downloaded** by the VM. The VM holds no source code and builds nothing: it runs exactly the bytes CI tested.

What runs on the VM, all in one Docker Compose project (`wac`) in `/opt/wac`:

```mermaid
flowchart LR
    P["Players (browser)"] -->|"HTTPS :443"| C["caddy<br/>certificates, HTTPS"]
    C -->|"edge network"| G["game<br/>nginx: the game files,<br/>/hubs → server"]
    G -->|"internal network"| S["server<br/>:8080 hub, :8081 operations"]
    M["migrate<br/>runs once per deploy"] --> DB[("postgres<br/>volume wac_pgdata")]
    S --> DB
```

Only Caddy has ports open to the internet (80, 443). Postgres, the server and its operations port are reachable only
from inside the Docker networks.

| File | Holds |
| --- | --- |
| `compose.yaml` | The five containers and how they connect; values from `.env` |
| `Caddyfile` | The site's host name and HTTPS |
| `.env.example` | Every setting `.env` on the VM needs (the real `.env` is never committed) |
| `scripts/deploy.sh` | Runs on the VM: pull, drain, swap, health check |
| `compose.smoke.yaml`, `scripts/smoke.sh`, `scripts/rehearse.sh` | CI's checks of the stack and of `deploy.sh`; also runnable locally (Git Bash, Docker) |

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

### 5. The VM: the app's folder and settings

**On the VM** (as `deploy`):

```bash
# Creates /opt/wac, owned by deploy. Why: the deploy copies compose.yaml, the Caddyfile and scripts/ here.
sudo install -d -o deploy -g deploy /opt/wac

# Prints a random password. Why: you paste it into .env as POSTGRES_PASSWORD.
openssl rand -hex 32

# Opens the settings file in an editor; paste the contents of deploy/.env.example and fill it in (table below).
# Why: every secret and host-specific value lives only here, never in the repository.
nano /opt/wac/.env

# Makes .env readable by deploy only. Why: it holds the database password.
chmod 600 /opt/wac/.env
```

| Key in `/opt/wac/.env` | Value |
| --- | --- |
| `COMPOSE_PROJECT_NAME` | `wac` |
| `SITE_HOST` | `play.<domain>` (the name from step 2) |
| `ACME_EMAIL` | your email (Let's Encrypt writes to it about the certificate) |
| `IMAGE_REPO` | `ghcr.io/noeducation/warriors-and-cavalry` |
| `IMAGE_TAG` | `0000000` (the first deploy writes the real one) |
| `POSTGRES_PASSWORD` | the `openssl rand` value |
| `DRAIN_SECONDS` | `2700` (45 minutes) |

### 6. GitHub: deploy key and approval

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
   - **Required reviewers**: yourself. This is the approval step: no deploy runs until you click **Approve**.
   - **Deployment branches and tags**: `main` only. A workflow file from another branch can then never deploy.
   - **Environment secrets**:

     | Secret | Value |
     | --- | --- |
     | `SSH_PRIVATE_KEY` | the contents of the file `wac-deploy` (the private half) |
     | `SSH_KNOWN_HOSTS` | the line `ssh-keyscan -t ed25519 <vm-ip>` printed |
     | `SSH_HOST` | the VM's IPv4 address |
     | `SSH_USER` | `deploy` |

2. **Branches → branch protection on `main`**: require the status checks `checks / game`, `checks / server` and
   `checks / images`.

Afterwards delete the local `wac-deploy` private key file (GitHub holds it now), or keep it somewhere safe.

### 7. First deploy

1. Merge a pull request to `main`, or re-run the latest **main** workflow (**Actions → main → Re-run all jobs**). A
   `main` run from before this setup (for example the merge of the pull request that added these files) fails at
   **deploy**: that is expected; re-run it.
2. When **push images** is done, make the three packages public: GitHub → your profile → **Packages** →
   `warriors-and-cavalry/game`, `/server`, `/migrate` → **Package settings → Change visibility → Public**. Why: the
   VM downloads them without logging in.
3. The run shows **deploy: Waiting for review**. Click **Review deployments → production → Approve and deploy**.
4. Open `https://play.<domain>`: the game loads, and **Play online** lists lobbies.

From then on every merge to `main` stops at that approval; nothing reaches players until you approve.

## Day to day

**On the VM**, in `/opt/wac`:

| Command | What it does | When |
| --- | --- | --- |
| `docker compose ps` | Lists the containers and whether they run | Check everything is up |
| `docker compose logs -f server` | Follows the server's log (also `game`, `caddy`, `migrate`, `postgres`) | Find out what went wrong |
| `docker compose exec -T game wget -qO- http://server:8081/ops/status` | Shows `draining`, open lobbies, running matches, connections | Before a deploy, or to see who plays |
| `docker compose exec postgres psql -U postgres -d game` | Opens a SQL prompt on the database | Look at stored data |
| `scripts/deploy.sh --resume` | Makes the server take new matches again | Only if a deploy was killed mid-drain and players see "about to update" |
| `scripts/deploy.sh <tag> --force` | Deploys without waiting for matches (**cuts them**) | An urgent fix, on purpose |

On GitHub:

| Action | What it does |
| --- | --- |
| **Actions → redeploy → Run workflow** with a full commit from `main` | Deploys that earlier commit again (a rollback); its images are still in ghcr.io. Asks for approval like every deploy |
| Approving while matches run | The deploy waits up to 45 minutes for them; if they outlast it, nothing changes, the server takes players again, and you approve a re-run later |

A changed Caddyfile is applied by a reload that keeps open matches. A new Caddy image restarts Caddy and drops every
open connection, so deploy such a change when no one plays.

## Check from outside

```bash
# Scans the VM's ports from another network (e.g. a phone hotspot). Why: only 22, 80 and 443 may be open.
nmap -Pn <vm-ip>
```
