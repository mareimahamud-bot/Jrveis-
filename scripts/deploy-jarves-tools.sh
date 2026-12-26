#!/usr/bin/env bash
# Idempotent deploy on jarves (Debian, 8GB/20GB, ephemeral): install the five
# tools into a venv, enable plugins, restart JRVEIS, prove real execution.
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== disk =="; df -h . | tail -1
command -v ffmpeg >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg python3-venv; }
mkdir -p .tmp; export TMPDIR="$PWD/.tmp"
python3 -m venv .tools-venv
.tools-venv/bin/pip install -q --no-cache-dir --upgrade pip
# DuckDB CLI ships inside the wheel's data? Use python entry + CLI download fallback.
.tools-venv/bin/pip install -q --no-cache-dir duckdb moviepy "litellm[proxy]" aider-chat
cp scripts/duckdb-cli.py .tools-venv/bin/duckdb
sed -i "1s|.*|#!$PWD/.tools-venv/bin/python|" .tools-venv/bin/duckdb
chmod +x .tools-venv/bin/duckdb
if ! command -v trivy >/dev/null && [ ! -x .tools-venv/bin/trivy ]; then
  curl -sfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh \
    | sh -s -- -b "$PWD/.tools-venv/bin"
fi
export JRVEIS_TOOLS_VENV="$PWD/.tools-venv"
# Enable plugins persistently (state.json survives restarts on the machine).
node -e "const fs=require('fs');fs.mkdirSync('plugins',{recursive:true});
let s={};try{s=JSON.parse(fs.readFileSync('plugins/state.json','utf8'))}catch{}
for(const id of ['tools500','browser','email','web-search','hello'])s[id]=true;
fs.writeFileSync('plugins/state.json',JSON.stringify(s,null,2));console.log('enabled:',s)"
# Restart JRVEIS whichever way it runs here; never fail the deploy on this.
(docker compose up -d --build api worker 2>/dev/null) || \
(systemctl --user restart jrveis 2>/dev/null) || \
echo "restart JRVEIS manually (no compose/systemd unit found)"
echo "== prove execution =="
node --input-type=module -e "
import plugin from './plugins/tools500/index.mjs';
console.log('status', JSON.stringify(await plugin.tools.status()));
console.log('duckdb', JSON.stringify(await plugin.tools.duckdb_query({sql:'select 40+2 as answer'})));
const clip = await plugin.tools.moviepy_render({title:'JRVEIS', seconds:2});
console.log('moviepy', JSON.stringify(clip));
"
echo "DEPLOY_OK"
