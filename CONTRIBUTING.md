# Contributing to ATILLAYALCIN_AI_OS

Contributions for new domain commands, evaluation rubrics, or OpenCode 2.x compatibility improvements are welcome.

## Local Verification

Before opening a Pull Request, run the full verification suite:

```bash
python3 scripts/verify_package.py
node --check bin/cli.mjs
```

## Guidelines

- Every agent in `agents/*.md` must use OpenCode 2.x V2 object `permissions:` (`action`, `resource`, `effect`).
- Every slash command in `commands/*.md` must include YAML frontmatter with a clear `[DOM-X]` tag and concise description.
- Never hardcode API keys, private emails, or proprietary customer data.
