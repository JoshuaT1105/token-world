---
name: token-world
description: Turns this computer's Claude Code token usage into a page of 26 3D worlds (a city with a tower per day, an aquarium, a solar system and more) with tokens, API-price cost, days and sessions. Use when someone types /token-world or asks to see, visualize or show off their Claude Code tokens, usage or cost.
argument-hint: "[week|month|year|total] [city|aquarium|planets|...]"
allowed-tools: Bash(python3 "${CLAUDE_SKILL_DIR}/scripts/token_world.py" *) Bash(python "${CLAUDE_SKILL_DIR}/scripts/token_world.py" *) Bash(py -3 "${CLAUDE_SKILL_DIR}/scripts/token_world.py" *)
---

Run this once. It reads the logs, writes the page and opens it in the browser.

```
python3 "${CLAUDE_SKILL_DIR}/scripts/token_world.py" <words>
```

If `python3` is missing, use `python` or `py -3`.

What the person typed: $ARGUMENTS

Turn that into `<words>`:

- A period: `week`, `month`, `year` or `total`. Leave it out for total.
- A world: `city overview blocks metro harbor compare layers aquarium planets balloons tree candy house coaster library hole ink stadium dominoes launch cash forest popup swarm dive recap`. Leave it out for city. Match plain words to these, such as "solar system" to `planets`, "black hole" to `hole`, "neighborhoods" to `blocks`.
- `--demo` if they want made-up numbers.
- `--no-open` if there is no browser on this machine, such as over SSH.

Nothing typed means no words at all.

Then answer in two or three short lines: total tokens, what they would cost at API prices, sessions, and the page link the script printed. Pass on anything it says about models without a known price or a damaged history file. If it cannot write the page or the history file, run it again with `--out <folder>` or `--history <file>` somewhere writable. Do not read the logs yourself, and do not print session names unless asked.

Worth knowing if they ask:

- It covers Claude Code on this computer only. Sessions on the web or on other computers are not in these logs.
- Claude Code deletes old logs after about 30 days by default. Every run saves the counts in `~/.claude/token-world/history.db`, so they are kept from the first run on.
- Costs are what the same tokens would cost at API prices, not a bill. Subscribers do not pay this.
- Everything stays on the computer. The page shows session names, so before they share a picture, point them to the "Hide names" button.
