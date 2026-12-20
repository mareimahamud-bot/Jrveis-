# JRVEIS CLI — terminal interface (Claude Code style)

No logo, no graphical interface: a command line, like Claude Code.

## Run on the VPS / any machine
```bash
cd ~/Jrveis-            # repo root
git pull origin main
node cli/jrveis.mjs
```
Optional shortcut: `alias jrveis='node ~/Jrveis-/cli/jrveis.mjs'`

## Commands
`/help` `/status` `/health` `/agents [search]` `/login <email> <password>` `/logout`
`/key <provider> <key>` (openai|anthropic|gemini|openrouter) `/provider <name>`
`/model [name]` `/backend <url>` `/tasks` `/clear` `/exit`

Anything else is a chat message: via the JRVEIS backend when logged in,
otherwise directly with your provider key. Keys/session are stored in
`~/.jrveis/config.json` with mode 0600, never in the repo.

The web page on the VPS (localhost:8080) is now the same terminal interface
(`web/`), with the same slash commands; keys there stay in that browser.
