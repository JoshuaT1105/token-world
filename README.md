# Token world

**See every Claude Code token you ever used, as a 3D world.**

Type `/token-world` in Claude Code. It reads the logs already on your computer and opens a page where your days are a city, your sessions are planets, and your biggest project is a whale.

![Token world: a city, an aquarium, planets and more, all built from Claude Code usage](images/token-world.webp)

**[Try the live demo](https://joshuat1105.github.io/token-world/)** (made-up numbers, nothing to install)

## Install

macOS and Linux:

```bash
git clone --depth 1 https://github.com/JoshuaT1105/token-world ~/.claude/skills/token-world
```

Windows (PowerShell):

```powershell
git clone --depth 1 https://github.com/JoshuaT1105/token-world "$HOME\.claude\skills\token-world"
```

Then start Claude Code and type:

```
/token-world
```

Other ways to install, if you prefer one of these. The command is the same.

- As a plugin, inside Claude Code 2.1.275 or newer: `/plugin install token-world --marketplace JoshuaT1105/token-world`
- With the skills CLI: `npx skills add JoshuaT1105/token-world`

You need Claude Code and Python 3.8 or newer. There is nothing else to install, no account and no key.

## Use it

| Type | Get |
| --- | --- |
| `/token-world` | The city, with everything you used |
| `/token-world week` | The latest week you used it. Also `month`, `year` and `total` |
| `/token-world aquarium` | Straight to one world |
| `/token-world month planets` | Both |
| `/token-world --demo` | Made-up numbers |

You can also run it without Claude, which uses no tokens at all:

```bash
python3 ~/.claude/skills/token-world/scripts/token_world.py month city
```

On the page, click a tower, a fish or a planet to see that day or session. Switch between week, month, year and total at the top. **Hide names** hides your session names before you take a picture.

## 26 worlds

<table>
<tr>
<td width="33%"><img src="docs/thumbs/city.jpg" alt="City: a tower for every day"><br><b>City</b><br>a tower for every day</td>
<td width="33%"><img src="docs/thumbs/aquarium.jpg" alt="Aquarium: your biggest session is the whale"><br><b>Aquarium</b><br>your biggest session is the whale</td>
<td width="33%"><img src="docs/thumbs/planets.jpg" alt="Planets: bigger planets used more tokens"><br><b>Planets</b><br>bigger planets used more tokens</td>
</tr>
<tr>
<td width="33%"><img src="docs/thumbs/balloons.jpg" alt="Balloons: every session, at sunrise"><br><b>Balloons</b><br>every session, at sunrise</td>
<td width="33%"><img src="docs/thumbs/house.jpg" alt="Doll's house: bigger rooms used more tokens"><br><b>Doll's house</b><br>bigger rooms used more tokens</td>
<td width="33%"><img src="docs/thumbs/hole.jpg" alt="Black hole: your days as rings"><br><b>Black hole</b><br>your days as rings</td>
</tr>
<tr>
<td width="33%"><img src="docs/thumbs/popup.jpg" alt="Pop-up book: your months, folded out of paper"><br><b>Pop-up book</b><br>your months, folded out of paper</td>
<td width="33%"><img src="docs/thumbs/coaster.jpg" alt="Coaster: ride your daily chart"><br><b>Coaster</b><br>ride your daily chart</td>
<td width="33%"><img src="docs/thumbs/candy.jpg" alt="Candy shop: bigger jars hold more tokens"><br><b>Candy shop</b><br>bigger jars hold more tokens</td>
</tr>
<tr>
<td width="33%"><img src="docs/thumbs/stadium.jpg" alt="Stadium: a crowd holds up your total"><br><b>Stadium</b><br>a crowd holds up your total</td>
<td width="33%"><img src="docs/thumbs/tree.jpg" alt="Holiday tree: an ornament for every session"><br><b>Holiday tree</b><br>an ornament for every session</td>
<td width="33%"><img src="docs/thumbs/launch.jpg" alt="Launch: a rocket along your tokens"><br><b>Launch</b><br>a rocket along your tokens</td>
</tr>
<tr>
<td width="33%"><img src="docs/thumbs/overview.jpg" alt="Overview: every number on one sheet"><br><b>Overview</b><br>every number on one sheet</td>
<td width="33%"><img src="docs/thumbs/metro.jpg" alt="Metro map: when each session ran"><br><b>Metro map</b><br>when each session ran</td>
<td width="33%"><img src="docs/thumbs/blocks.jpg" alt="Neighborhoods: one per session"><br><b>Neighborhoods</b><br>one per session</td>
</tr>
</table>

And Harbor, Then and now, Layers, Library, Ink, Dominoes, Cash, Forest, Swarm, Dive and Recap.

## Your data stays on your computer

- The script reads Claude Code's log files and writes a page to `~/.claude/token-world/page`. It uploads nothing.
- The page loads nothing from the internet. The fonts and three.js are included.
- The page contains your session names. Think before you put your own copy online.

## How it counts

- **Tokens** are everything in the logs: input, output, and writing and reading the prompt cache. Most of a big number is usually Claude rereading the conversation, and the page shows that share.
- **Each reply is counted once.** Claude Code writes the same reply to its logs several times, so adding up the lines gives a total that is too high.
- **Cost** is what the same tokens would cost at [API prices](https://platform.claude.com/docs/en/about-claude/pricing). If you have a subscription, it is not what you pay.
- **Old days are kept.** Claude Code deletes logs after about 30 days by default. Every run saves the counts, so your history grows from the first run on.
- **Only this computer.** Claude Code on the web and on other computers keeps its logs elsewhere, so they are not counted.

## Update or remove

```bash
git -C ~/.claude/skills/token-world pull        # update
rm -rf ~/.claude/skills/token-world             # remove the skill
rm -rf ~/.claude/token-world                    # remove its page and saved counts
```

## Make your own world

Each world is one plain JavaScript file in [`docs/`](docs), with no build step. Copy a small one such as [`swarm.js`](docs/swarm.js), add it to `index.html`, and open `docs/index.html`. To check it against very small and very large histories:

```bash
python3 tests/sets.py /tmp/sets
node tests/worlds.js /tmp/sets first swarm      # needs Playwright
python3 -m unittest discover tests
```

Ideas and pull requests are welcome.

## License

[MIT](LICENSE). It includes three.js and two open fonts, listed in [THIRD_PARTY.txt](THIRD_PARTY.txt).

Not made by or affiliated with Anthropic. Claude is a trademark of Anthropic.
