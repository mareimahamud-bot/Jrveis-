#!/usr/bin/env bash
# JARVIS AI OS — Google Cloud VM first-time setup
#
# Run ONCE on the VM, from the repo root, as the default (non-root) user:
#   git clone https://github.com/mareimahamud-bot/Jrveis-.git jarvis-ai-os
#   cd jarvis-ai-os
#   bash scripts/gcp/setup-vm.sh
#
# What it does:
#   1. Installs Docker + the Compose plugin (official Docker repo) if missing.
#   2. Adds you to the `docker` group (log out/in once for sudo-less docker).
#   3. Creates a 2 GB swap file — REQUIRED on the 1 GB e2-micro, because the
#      Docker build (npm install + tsc + prisma generate) needs more than
#      1 GB of RAM. The build is slow on swap but finishes.
#   4. Creates .env from .env.example if .env does not exist yet.
#   5. Creates ./storage and pre-pulls the small redis image.
#
# It does NOT set any secrets. After it finishes, edit .env (see the
# deploy guide: DATABASE_URL comes from the Neon console) and then run:
#   docker compose -f docker-compose.gcp.yml up -d --build
#   docker compose -f docker-compose.gcp.yml exec api npx prisma migrate deploy
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

if [ ! -f "docker-compose.gcp.yml" ]; then
  echo "ERROR: run this script from the jarvis-ai-os repo root (docker-compose.gcp.yml not found)." >&2
  exit 1
fi

echo "== 1. Installing base packages =="
sudo apt-get update -qq
sudo apt-get install -y -qq ca-certificates curl git

echo "== 2. Installing Docker (if missing) =="
if ! command -v docker >/dev/null 2>&1; then
  sudo install -m 0755 -d /etc/apt/keyrings
  sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  sudo chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update -qq
  sudo apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
else
  echo "Docker already installed: $(docker --version)"
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: docker compose plugin is missing after install." >&2
  exit 1
fi

echo "== 3. Adding $USER to the docker group =="
sudo usermod -aG docker "$USER" || true
echo "   (Log out and back in once to use 'docker' without sudo.)"

echo "== 4. Creating 2 GB swap file (required on the 1 GB e2-micro) =="
if ! swapon --show | grep -q "/swapfile"; then
  if [ ! -f /swapfile ]; then
    sudo fallocate -l 2G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile >/dev/null
  fi
  sudo swapon /swapfile
  if ! grep -q "/swapfile" /etc/fstab; then
    echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  fi
fi
free -h | head -2

echo "== 5. Preparing .env and storage =="
if [ ! -f .env ]; then
  cp .env.example .env
  echo "   Created .env from .env.example — EDIT IT before starting the stack."
else
  echo "   .env already exists — leaving it untouched."
fi
mkdir -p storage

echo "== 6. Pre-pulling redis image =="
sudo docker pull redis:7-alpine || echo "   (warning: could not pre-pull redis; it will be pulled on first 'up')"

echo ""
echo "Done. Next steps:"
echo "  1. Edit .env — set DATABASE_URL to the Neon pooled URL (from the Neon"
echo "     console), REDIS_URL=redis://redis:6379, the JWT secrets, the"
echo "     bootstrap admin email/password, and GEMINI_API_KEY."
echo "  2. Build and start:  docker compose -f docker-compose.gcp.yml up -d --build"
echo "     (first build takes several minutes on the e2-micro — do not interrupt it)"
echo "  3. Run migrations:   docker compose -f docker-compose.gcp.yml exec api npx prisma migrate deploy"
echo "  4. Check health:     curl http://localhost:3000/health"
