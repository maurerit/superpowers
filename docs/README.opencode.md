# Superpowers for OpenCode

Complete guide for using Superpowers with [OpenCode.ai](https://opencode.ai).

## Installation

Installation differs between OpenCode V1 and V2 (`opencode`).
Install Superpowers separately for each version if you use both.

### OpenCode V1 (`opencode`)

Add superpowers to the `plugin` array in your `opencode.json` (global or project-level):

```json
{
  "plugin": ["superpowers@git+https://github.com/obra/superpowers.git"]
}
```

Restart OpenCode. The plugin installs through OpenCode's plugin manager and
registers all skills.

Verify by asking: "Tell me about your superpowers"

### Role-specific background subagents

This fork routes implementation and review templates to dedicated OpenCode
subagents. Define them in `opencode.json`:

```json
{
  "model": "openai/gpt-5.6-sol",
  "agent": {
    "implementer": {
      "description": "Background implementation worker for bounded Superpowers tasks.",
      "mode": "subagent",
      "model": "openai/gpt-5.6-terra",
      "permission": {
        "task": "deny"
      }
    },
    "reviewer": {
      "description": "Background read-only reviewer for task, spec, plan, and branch reviews.",
      "mode": "subagent",
      "model": "openai/gpt-5.6-sol",
      "permission": {
        "edit": "deny",
        "task": "deny",
        "todowrite": "deny"
      }
    }
  }
}
```

`mode: "subagent"` keeps these roles out of the primary-agent Tab rotation;
they remain available to OpenCode's `task` tool. Replace the model IDs if your
provider uses different implementation and review tiers.

OpenCode uses its own plugin install. If you also use Claude Code, Codex, or
another harness, install Superpowers separately for each one.
### OpenCode V2 (`opencode`)

V2 supports git-backed packages in the `plugins` field. Pin a known-compatible
commit when installing from a fork.

Add the package to `opencode.json`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    "superpowers@git+https://github.com/obra/superpowers.git"
  ]
}
```

Use `/reload` after saving the config, then ask: "Tell me about your superpowers".
For a local checkout, use its directory as a `plugins` entry instead.

### Running V1 and V2 Side by Side

V1 and V2 share `~/.config/opencode/`. V2 still accepts the V1 `plugin` field,
but use `plugins` for V2 configuration. The default export supports V2 while
the named export continues to support V1.

To use different plugin sources for each version, point V2 at a separate
config directory via the `OPENCODE_CONFIG_DIR` environment variable:

```bash
# In ~/.bashrc (or equivalent shell config)
export OPENCODE_CONFIG_DIR="$HOME/.config/opencode2"
```

Then maintain two config files:

- `~/.config/opencode/opencode.json` — V1 config, using `git+https://` sources
- `~/.config/opencode2/opencode.json` — V2 config, using `plugins` sources

Both versions can now run independently without interfering with each other.

### Migrating from the old symlink-based install (V1)

If you previously installed superpowers using `git clone` and symlinks, remove the old setup:

```bash
# Remove old symlinks
rm -f ~/.config/opencode/plugins/superpowers.js
rm -rf ~/.config/opencode/skills/superpowers

# Optionally remove the cloned repo
rm -rf ~/.config/opencode/superpowers

# Remove skills.paths from opencode.json if you added one for superpowers
```

Then follow the installation steps above.

## Usage

### Finding Skills

Use OpenCode's native `skill` tool to list all available skills:

```
use skill tool to list skills
```

### Loading a Skill

```
use skill tool to load brainstorming
```

### Personal Skills

Create your own skills in `~/.config/opencode/skills/`:

```bash
mkdir -p ~/.config/opencode/skills/my-skill
```

Create `~/.config/opencode/skills/my-skill/SKILL.md`:

```markdown
---
name: my-skill
description: Use when [condition] - [what it does]
---

# My Skill

[Your skill content here]
```

### Project Skills

Create project-specific skills in `.opencode/skills/` within your project.

**Skill Priority:** Project skills > Personal skills > Superpowers skills

## Updating

### V1 (`opencode`)

OpenCode installs Superpowers through a git-backed package spec. Some OpenCode
and Bun versions pin that resolved git dependency in a lockfile or cache, so a
restart may not pick up the newest Superpowers commit. If updates do not appear,
clear OpenCode's package cache or reinstall the plugin.

To pin a specific version, use a branch or tag:

```json
{
  "plugin": ["superpowers@git+https://github.com/obra/superpowers.git#v5.0.3"]
}
```

### V2 (`opencode`)

```bash
cd ~/superpowers && git pull
# Use /reload in OpenCode
```

## How It Works

The plugin does two things, using host-flavor-specific APIs:

1. **Registers the skills directory** so OpenCode discovers all superpowers skills without symlinks or manual config.
    - **V1:** via the `config` hook, injecting into `config.skills.paths`
    - **V2:** via the `setup()` function using `ctx.skill.transform()` (V2 native API, confirmed active at runtime)
2. **Injects bootstrap context** into the first user message of each conversation, adding superpowers awareness. The bootstrap includes a tool mapping that is also flavor-specific: V1 sessions get the V1 tool names below, V2 sessions get the V2 names.
    - **V1:** via `experimental.chat.messages.transform` hook
    - **V2:** via `ctx.session.hook()` on `context`, `compaction`, and `generate` — the V2 equivalent (confirmed active at runtime). Registering on all three keeps compaction requests on the same cached prompt prefix as normal turns.

### Tool Mapping

Skills speak in actions rather than naming any one runtime's tools. The bootstrap maps them to the tools your OpenCode flavor actually exposes.

**V1 (`opencode` 1.x):**

- "Create a todo" / "mark complete in todo list" → `todowrite`
- implementation-role templates → OpenCode's `task` tool with `subagent_type: "implementer"`
- review-role templates → OpenCode's `task` tool with `subagent_type: "reviewer"`
- remaining `Subagent (general-purpose):` templates → OpenCode's `task` tool with `subagent_type: "general"` (or `"explore"` for codebase exploration)
- "Invoke a skill" → OpenCode's native `skill` tool with the bare skill name (`superpowers:brainstorming` → `name: "brainstorming"`)
- "Read a file" → `read`
- "Create a file" / "edit a file" / "delete a file" → `apply_patch`
- "Run a shell command" → `bash`
- "Search file contents" / "find files by name" → `grep`, `glob`
- "Fetch a URL" → `webfetch`

**V2 (`opencode`):**

- "Create a todo" → use an available todo or plan tool; otherwise track the plan in markdown
- `Subagent (general-purpose):` template → OpenCode's `subagent` tool with `agent: "general"` (or `"explore"`); pass `sessionID` to continue a previous subagent
- "Invoke a skill" → OpenCode's native `skill` tool with the bare skill id (`superpowers:brainstorming` → `id: "brainstorming"`)
- "Read a file" → `read`
- "Create / overwrite a file" → `write`
- "Edit a file" → `edit` for targeted changes, or `patch` with its native input format
- "Delete a file" → `patch` or `shell`
- "Run a shell command" → `shell` (`command`, `workdir`, `timeout`, `background`)
- "Search file contents" / "find files by name" → `grep`, `glob`
- "Fetch a URL" → `webfetch`
- "Search the web" → `websearch`

V2 uses `subagent`, `patch`, and `shell` in place of V1's `task`, `apply_patch`, and `bash`; check the tool catalog for optional todo/plan tools.

(V1 list checked against OpenCode 1.18.x; V2 availability varies by release and client.)

## Troubleshooting

### Plugin not loading

**V1:** Check OpenCode logs:

```
opencode run --print-logs "hello" 2>&1 | grep -i superpowers
```

**V2:** Check the server log:

```
opencode service status
```

Then inspect `~/.local/share/opencode/log/opencode.log`, filtering for `role=server`.

Also verify the plugin path in your `opencode.json` is correct and that you're
running a recent version of OpenCode.

### Windows install issues

Some Windows OpenCode builds have upstream installer issues with git-backed
plugin specs, including cache paths for `git+https` URLs and Bun not finding
`git.exe` even when it works in a normal terminal. If OpenCode cannot install
the plugin, try installing with system npm and pointing OpenCode at the local
package:

```powershell
npm install superpowers@git+https://github.com/obra/superpowers.git --prefix "$HOME\.config\opencode"
```

Then use the installed package path in `opencode.json`:

```json
{
  "plugins": ["/home/your-username/.config/opencode/node_modules/superpowers"]
}
```

### Skills not found

1. Use OpenCode's `skill` tool to list available skills
2. Check that the plugin is loading (see above)
3. Each skill needs a `SKILL.md` file with valid YAML frontmatter

### Bootstrap not appearing

- **V1:** Check OpenCode version supports `experimental.chat.messages.transform` hook. Restart OpenCode after config changes.
- **V2:** The plugin uses `ctx.session.hook()` on `context`, `compaction`, and `generate` for bootstrap injection. Verify the plugin loaded via `opencode api get /api/plugin`. Use `/reload` after config changes.

## Getting Help

- Report issues: https://github.com/obra/superpowers/issues
- Main documentation: https://github.com/obra/superpowers
- OpenCode V2 docs: https://opencode.ai/docs/
- OpenCode V1 docs: https://opencode.ai/v1/docs/
