# Deployment runbook

How Warriors and Cavalry runs on the internet, and the one-time steps to set it up. The design is in
`../docs/superpowers/specs/2026-12-06-internet-play-design.md`.

```
Internet ──80/443──► edge: Caddy ──┬─ play.<domain> ──► wac-prod-game:80
                                   └─ test.<domain> ──► wac-test-game:80
Each stack (wac-prod, wac-test): game (nginx: dist/ + /hubs → server:8080), server (:8080, ops :8081),
migrate (runs once), postgres (named volume). Only Caddy publishes ports.
```

| File | Holds |
| --- | --- |
| `compose.yaml` | One environment's stack, configured by its `.env` (`.env.example` lists every key) |
| `compose.smoke.yaml` | Override for the smoke test and the rehearsal: the game on `localhost:8080`, no Caddy |
| `edge/compose.yaml`, `edge/Caddyfile` | The edge proxy; host names and the certificate email from `edge/.env` |
| `scripts/deploy.sh` | The deploy: pull, drain, swap, health check |
| `scripts/smoke.sh`, `scripts/rehearse.sh` | CI's checks of the stack and of `deploy.sh`, runnable locally (Git Bash, Docker) |

How a change reaches players: a merge to `main` runs `main.yml` (checks, then images pushed to `ghcr.io` as
`<7-char commit>`, and the game also as `<commit>-test` with the dev aids, then **TEST** deployed). After trying it on
TEST, the owner runs **Promote** with the same commit; once approved, **PROD** is deployed, waiting up to 45 minutes
for running matches to end.

## One-time setup

Do the steps in order. Commands run on your own machine unless they say "on the VM".

### 1. Hetzner Cloud

1. Create an account at Hetzner. Pay by PayPal or SEPA direct debit; before signing up, ask Hetzner support whether
   a new account can be verified without a payment card.
2. Create an SSH key for yourself if you have none: `ssh-keygen -t ed25519 -C "you@wac"`. Add the public half
   (`~/.ssh/id_ed25519.pub`) in the console under **Security → SSH keys**.
3. Create a server: **CX23** (2 vCPU, 4 GB), image **Ubuntu 24.04**, location Falkenstein, Nuremberg or Helsinki,
   IPv4 (IPv6 too if you like, but see step 2), your SSH key. Note its IPv4 and IPv6 addresses.
4. **Firewalls → Create firewall**, inbound rules only: TCP 22 (better: only from your own IP), TCP 80, TCP 443,
   UDP 443 (HTTP/3). Apply it to the server. Do not use `ufw`: Docker writes its own iptables rules and goes around it.

### 2. Domain

Use a domain you own (or a free dynamic-DNS name). Add DNS records pointing at the VM's **IPv4** address:

| Name | Type | Value |
| --- | --- | --- |
| `play` | A | the VM's IPv4 |
| `test` | A | the VM's IPv4 |

**No AAAA (IPv6) records.** Docker's networks here are IPv4 only, so a player arriving over IPv6 would reach Caddy
through Docker's proxy and be seen as the Docker gateway's address: every IPv6 player would share one address, and the
per-address limits (8 connections) would refuse the ninth of them anywhere in the world. Add AAAA records only after
enabling IPv6 in Docker (`/etc/docker/daemon.json`: `{"ipv6": true, "ip6tables": true}`, `enable_ipv6: true` on the
`edge` network, `set_real_ip_from fd00::/8;` in nginx) and checking that the server logs real IPv6 client addresses.

Check: `nslookup play.<domain>` answers the VM's IPv4 address.

### 3. The VM

Log in as root once: `ssh root@<vm-ip>`. Then, **on the VM**:

```bash
# A user for everything from now on, with your key.
adduser --disabled-password --gecos "" deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
cp /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
usermod -aG sudo deploy && passwd deploy        # a password for sudo only; SSH stays key-only

# SSH: keys only, no root.
# The file name sorts before cloud-init's 50-cloud-init.conf: sshd keeps the first value it reads.
cat > /etc/ssh/sshd_config.d/01-hardening.conf <<'EOF'
PasswordAuthentication no
PermitRootLogin no
EOF
systemctl restart ssh
sshd -T | grep -Ei '^(passwordauthentication|permitrootlogin) '   # must say: no, no

# Security updates by themselves, and a 2 GB swap file.
apt-get update && apt-get install -y unattended-upgrades
dpkg-reconfigure -f noninteractive unattended-upgrades
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

In a second terminal, check `ssh deploy@<vm-ip>` works before closing the root session.

Docker Engine and the compose plugin from Docker's apt repository (**on the VM**, as `deploy` with `sudo`):

```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker deploy     # log out and in again
docker compose version
```

The directories and the three `.env` files (**on the VM**, as `deploy`). Copy the `.env.example` contents from this
repository and fill them in:

```bash
sudo install -d -o deploy -g deploy /opt/wac /opt/wac/edge /opt/wac/prod /opt/wac/test
openssl rand -base64 32    # run once per environment: the POSTGRES_PASSWORD
nano /opt/wac/prod/.env && nano /opt/wac/test/.env && nano /opt/wac/edge/.env
chmod 600 /opt/wac/*/.env
```

| Key | `/opt/wac/prod/.env` | `/opt/wac/test/.env` |
| --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `wac-prod` | `wac-test` |
| `IMAGE_REPO` | `ghcr.io/noeducation/warriors-and-cavalry` | same |
| `IMAGE_TAG` / `GAME_TAG` | `0000000` / `0000000` (the first deploy writes them) | `0000000` / `0000000-test` |
| `ASPNETCORE_ENVIRONMENT` | `Production` | `Staging` |
| `POSTGRES_PASSWORD` | its own `openssl rand` value | another one |
| `EDGE_ALIAS` | `wac-prod-game` | `wac-test-game` |
| `DRAIN_SECONDS` | `2700` | `0` |

`/opt/wac/edge/.env`: `PROD_HOST=play.<domain>`, `TEST_HOST=test.<domain>`, `ACME_EMAIL=<your email>`.

### 4. The edge, first

From your machine, copy the edge files once, then start Caddy **on the VM**:

```bash
scp deploy/edge/compose.yaml deploy/edge/Caddyfile deploy@<vm-ip>:/opt/wac/edge/
ssh deploy@<vm-ip> 'cd /opt/wac/edge && docker compose up -d && docker network ls | grep edge'
```

The `edge` network must be listed: both stacks join it. Until a stack runs, Caddy answers 502 for its host name.

### 5. GitHub

1. A key pair used only for deploys (on your machine): `ssh-keygen -t ed25519 -f wac-deploy -N "" -C "wac deploy"`.
   Append `wac-deploy.pub` to `/home/deploy/.ssh/authorized_keys` on the VM.
2. The VM's host key, to pin: `ssh-keyscan -t ed25519 <vm-ip>`. Check it is really the VM's: compare its fingerprint
   (`ssh-keyscan -t ed25519 <vm-ip> | ssh-keygen -lf -`) with the one the VM itself shows in the Hetzner web console
   (**Server → Console**, log in, `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`), not over the network.
3. Repository **Settings → Environments**: create `test` and `production`. On `production` add yourself as a
   **required reviewer**, and under **Deployment branches and tags** allow `main` only (so Promote cannot run a
   workflow file from another branch). In **each** environment add the secrets:

   | Secret | Value |
   | --- | --- |
   | `SSH_PRIVATE_KEY` | the contents of `wac-deploy` (the private half) |
   | `SSH_KNOWN_HOSTS` | the `ssh-keyscan` line from step 2 |
   | `SSH_HOST` | the VM's IPv4 address |
   | `SSH_USER` | `deploy` |

   Then delete the local `wac-deploy` private key file, or keep it somewhere safe.
4. **Settings → Branches**: `checks / game`, `checks / server` and `checks / images` as required status checks on
   `main`.

### 6. First deploy

1. Merge a pull request to `main` (or re-run the latest `main` workflow). `main.yml` pushes the images and deploys TEST.
   A `main` run before steps 1–5 were done (for example the merge of the pull request that added these files) fails
   at **deploy test**: that is expected; re-run its failed job once the setup is done.
2. After that first run, make the three packages public: GitHub → your profile → **Packages** →
   `warriors-and-cavalry/game`, `/server`, `/migrate` → **Package settings → Change visibility → Public**. Re-run the
   failed deploy job if it ran before this (the VM pulls without logging in).
3. Open `https://test.<domain>`: the game loads, and **Play online** lists lobbies.
4. **Actions → promote → Run workflow**, with the full commit TEST runs (`git rev-parse <short>`). Approve the
   `production` deployment when GitHub asks. Open `https://play.<domain>`.

## Day to day

All **on the VM**, in `/opt/wac/prod` (or `/opt/wac/test`):

| Task | Command |
| --- | --- |
| Logs | `docker compose logs -f server` (also `game`, `migrate`, `postgres`) |
| What runs | `docker compose ps` |
| Server status | `docker compose exec -T game wget -qO- http://server:8081/ops/status` |
| Leave drain mode after an SSH session was lost mid-deploy | `scripts/deploy.sh prod --resume` |
| Deploy without waiting for matches (**cuts them**) | `scripts/deploy.sh prod <tag> --force` |
| Roll back | **Promote** the earlier commit (its images are still in `ghcr.io`) |
| Change the edge (Caddyfile, Caddy image) | Only a PROD deploy (Promote) copies `edge/` and reloads Caddy. A reload keeps open matches; a new Caddy image restarts it and drops every connection of **both** environments, so promote such a change when no one plays |

A deploy that waited the full 45 minutes and gave up has already resumed: PROD takes players again and nothing
changed. Try again later, or use `--force` on purpose.

Optional: the Aspire dashboard for traces and logs, bound to the VM's loopback only (**on the VM**):

```bash
docker run -d --name aspire-dashboard --restart unless-stopped -p 127.0.0.1:18888:18888 \
  mcr.microsoft.com/dotnet/aspire-dashboard:13.3
```

Set `OTEL_EXPORTER_OTLP_ENDPOINT=http://aspire-dashboard:18889` on the server to send it data (attach the dashboard
to the stack's internal network first), and open it through a tunnel: `ssh -L 18888:127.0.0.1:18888 deploy@<vm-ip>`,
then `http://localhost:18888`. Never publish it on a public port.

## Check from outside

From another network (a phone hotspot): `nmap -Pn <vm-ip>`. Only 22, 80 and 443 may be open.
