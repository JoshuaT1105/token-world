#!/usr/bin/env python3
"""Turn Claude Code's own logs into a page of 3D worlds.

Reads the logs on this computer, counts every message once, works out what it
would cost at API prices, and writes a page you open in a browser. Python 3.8+,
no packages. Nothing is sent anywhere.
"""
import argparse, contextlib, datetime as dt, filecmp, functools, json, os, random, re, shutil, sqlite3, sys, time, unicodedata, webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "docs"
WORLDS = ("city overview blocks metro harbor compare layers aquarium planets balloons tree candy house "
          "coaster library hole ink stadium dominoes launch cash forest popup swarm dive recap").split()
PERIODS = ("week", "month", "year", "total")

# Dollars per million tokens: input, output, cache read. Writing to the cache costs 1.25x input (5 minutes) or 2x (1 hour).
# From https://platform.claude.com/docs/en/about-claude/pricing on 2026-12-28. The 3.x models have left that page: their last known prices.
PRICES = {
    "fable-5-2": (8, 40, .20), "mythos-5-2": (8, 40, .20),
    "fable-5-1": (10, 50, .25), "mythos-5-1": (10, 50, .25),
    "fable-5": (10, 50, 1), "mythos-5": (10, 50, 1),
    "opus-5-6": (4, 20, .20), "opus-5-5": (4, 20, .20), "opus-5": (5, 25, .50),
    "opus-4-8": (5, 25, .50), "opus-4-7": (5, 25, .50), "opus-4-6": (5, 25, .50), "opus-4-5": (5, 25, .50),
    "opus-4-1": (15, 75, 1.50), "opus-4": (15, 75, 1.50), "3-opus": (15, 75, 1.50),
    "sonnet-5-6": (2, 10, .10), "sonnet-5-5": (2, 10, .10), "sonnet-5": (2, 10, .20),
    "sonnet-4-6": (3, 15, .30), "sonnet-4-5": (3, 15, .30), "sonnet-4": (3, 15, .30),
    "3-7-sonnet": (3, 15, .30), "3-5-sonnet": (3, 15, .30), "3-sonnet": (3, 15, .30),
    "haiku-5-5": (.10, .50, .01), "haiku-4-5": (1, 5, .10), "3-5-haiku": (.80, 4, .08), "3-haiku": (.25, 1.25, .03),
}
HAIKU_55_LONG = (.50, 2.50, .05)      # Haiku 5.5, prompts over 100,000 tokens
FAST = {"opus-4-6": 6, "opus-4-7": 6}  # fast mode is twice the price, except on these older models
NEWEST = {"fable": "fable-5-2", "mythos": "mythos-5-2", "opus": "opus-5-6", "sonnet": "sonnet-5-6", "haiku": "haiku-5-5"}


@functools.lru_cache(maxsize=None)
def price_key(model):
    """The price row for a model id, and whether it is a guess (a model newer than this table)."""
    # The same model is claude-opus-4-1-20250805, us.anthropic.claude-opus-4-1-20250805-v1:0, claude-opus-4-1@20250805, ...
    m = re.sub(r"\[.*?\]", "", model.lower()).replace(".", "-").strip()
    m = re.sub(r"[@-]\d{8}.*$", "", m)
    m = re.sub(r"(-latest|-fast|-thinking|-1m|-v\d+|:\w+|@\w+)+$", "", m)
    m = re.sub(r"claude-([4-9](?:-\d+)?)-(opus|sonnet|haiku)$", r"claude-\2-\1", m)
    for k in sorted(PRICES, key=len, reverse=True):
        if re.search(r"(^|[-/])" + re.escape(k) + r"(-0)?$", m):
            return k, False
    for family, k in NEWEST.items():
        if re.search(r"(claude.*[-/]|^)" + family + r"(-|$)", m):
            return k, True
    return None, True


def cost(model, inp, out, w5, w1, read, fast, us, searches):
    key, _ = price_key(model)
    if key is None:
        return 0.0
    i, o, r = PRICES[key]
    if key == "haiku-5-5" and inp + w5 + w1 + read > 100_000:
        i, o, r = HAIKU_55_LONG
    c = (inp * i + out * o + w5 * i * 1.25 + w1 * i * 2 + read * r) / 1e6
    return c * (FAST.get(key, 2) if fast else 1) * (1.1 if us else 1) + searches * .01


# ---------- reading the logs ----------

def log_folders(extra=()):
    """Every place Claude Code keeps its logs on this computer."""
    bases = config_folders() or [Path.home() / ".claude", Path.home() / ".config" / "claude"]
    found = []
    for p in [b / "projects" for b in bases] + [Path(e).expanduser() for e in extra]:
        if p.is_dir() and p.resolve() not in found:
            found.append(p.resolve())
    return found


def config_folders():
    """CLAUDE_CONFIG_DIR: one folder, or several with commas between them."""
    env = os.environ.get("CLAUDE_CONFIG_DIR", "").strip()
    parts = [env] if env and Path(env).expanduser().is_dir() else env.split(",")
    return [Path(p.strip()).expanduser() for p in parts if p.strip()]


def find_logs(folders):
    """Every .jsonl file below these folders as path: (size, time). Follows links, each folder once."""
    files, seen = {}, set()
    for top in folders:
        top = str(top)
        if os.name == "nt" and not top.startswith("\\\\"):
            top = "\\\\?\\" + top  # or Windows hides paths longer than 260 letters
        for here, dirs, names in os.walk(top, followlinks=True):
            real = os.path.realpath(here)
            if real in seen:
                dirs[:] = []
                continue
            seen.add(real)
            for n in names:
                if n.endswith(".jsonl"):
                    p = os.path.join(here, n)
                    try:
                        st = os.stat(p)
                    except OSError:
                        continue
                    files[p] = (st.st_size, st.st_mtime)
    return files


SCHEMA = """
create table if not exists msg(id text primary key, session text, at real, model text,
  inp int, out int, w5 int, w1 int, read int, fast int, us int, searches int) without rowid;
create table if not exists session(id text primary key, name text, rank int) without rowid;
create table if not exists file(path text primary key, size int, mtime real) without rowid;
"""


def open_history(path):
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)  # session names are private
    # Waits its turn when another run is writing. Transactions are written out below.
    db = sqlite3.connect(str(path), timeout=60, isolation_level=None)
    try:
        db.executescript(SCHEMA)
    except sqlite3.Error:
        db.close()
        raise
    return db


def whole(x):
    """A sane count, or 0. Broken logs can hold anything, including Infinity."""
    return int(x) if isinstance(x, (int, float)) and not isinstance(x, bool) and 0 < x < 1e13 else 0


STAMP = re.compile(r"(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d):(\d\d)(?:[.,](\d+))?\s*(?:Z|([+-])(\d\d):?(\d\d))?$", re.I)


def when(s):
    """Seconds since 1970, or None. Python before 3.11 cannot read every ISO time by itself."""
    m = STAMP.match(s.strip()) if isinstance(s, str) else None
    if not m:
        return None
    try:
        at = dt.datetime(*map(int, m.group(1, 2, 3, 4, 5, 6)), tzinfo=dt.timezone.utc).timestamp() + float("0." + (m.group(7) or "0"))
    except ValueError:
        return None
    if m.group(8):
        at -= (1 if m.group(8) == "+" else -1) * (int(m.group(9)) * 3600 + int(m.group(10)) * 60)
    return at if at > 86400 else None


ANSI = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?")


def clean(s, most=120):
    """One line of plain text: no terminal codes, control characters, text-direction tricks or broken emoji."""
    out = []
    for c in ANSI.sub("", s[:20000]):
        kind = unicodedata.category(c)
        if kind == "Cc":
            out.append(" ")
        elif kind not in ("Cf", "Cs", "Co") or c in "\u200c\u200d":
            out.append(c)
    return " ".join("".join(out).split())[:most].strip()


# What Claude Code puts in front of a typed message: open files, reminders, picture markers.
FRONT = re.compile(r"\s*(?:<(system-reminder|ide_\w+|local-command-\w+)>.*?</\1>|\[(?:Image|Pasted text) #[^\]]*\])", re.S)


def first_words(content):
    """A short name from the first thing someone typed, or None if this entry is not that."""
    if isinstance(content, list):
        content = " ".join(b["text"] for b in content if isinstance(b, dict) and b.get("type") == "text" and isinstance(b.get("text"), str))
    if not isinstance(content, str):
        return None
    at = 0
    while True:
        m = FRONT.match(content, at)
        if not m:
            break
        at = m.end()
    t = clean(content[at:at + 20000].split("<system-reminder>")[0], 20000)
    if not t or t[0] in "<[" or t.startswith(("Caveat:", "This session is being continued")):
        return None
    if len(t) > 48:
        t = t[:48].rsplit(" ", 1)[0].rstrip(".,;:!?-") + "…"
    return t[0].upper() + t[1:]


def folder_name(cwd):
    """The project folder's own name, for sessions without a title. Never the home folder: that is often a person's name."""
    if not isinstance(cwd, str) or not cwd or cwd.rstrip("\\/").lower() == str(Path.home()).rstrip("\\/").lower():
        return ""
    return clean(re.split(r"[\\/]+", cwd.rstrip("\\/"))[-1])


def better(new, old):
    """Of two entries for the same reply, the one with the final counts."""
    # Columns 4 to 8 are the token counts. Taken as a whole, because mixing the two could count a cache write twice.
    return (sum(new[4:9]), new[7], new[11]) > (sum(old[4:9]), old[7], old[11])


def read_file(path):
    """The replies and session names in one log file. Broken lines are skipped, and read again once the file has grown."""
    parts = path.parts
    main = "subagents" not in parts
    own = path.stem if main else parts[parts.index("subagents") - 1]
    msgs, names, summaries, seen, folder = {}, {}, [], set(), ""

    def call(sid, name, rank):
        # Titles can change, so the latest wins. Of typed messages, the first one names the session.
        name = clean(name) if isinstance(name, str) else ""
        old = names.get(sid, ("", 0))[1]
        if name and (rank > old or (rank == old and rank > 1)):
            names[sid] = (name, rank)

    with open(str(path), encoding="utf-8-sig", errors="replace") as f:
        for line in f:
            line = line.strip("\0 \t\r\n")
            if not line:
                continue
            try:
                e = json.loads(line)
            except (ValueError, RecursionError):
                continue
            if not isinstance(e, dict):
                continue
            kind, sid = e.get("type"), clean(str(e.get("sessionId") or own))
            # A forked session starts with a copy of another one. Those entries say whose they are.
            fork = e.get("forkedFrom")
            if isinstance(fork, dict) and isinstance(fork.get("sessionId"), str):
                sid = clean(fork["sessionId"]) or sid
            folder = folder or folder_name(e.get("cwd"))
            if isinstance(e.get("uuid"), str):
                seen.add(e["uuid"])
            m = e.get("message") if isinstance(e.get("message"), dict) else {}
            if kind == "custom-title":
                call(sid, e.get("customTitle"), 4)
            elif kind == "ai-title":
                call(sid, e.get("aiTitle"), 3)
            elif kind == "summary" and main:
                summaries.append((sid, e.get("summary"), e.get("leafUuid")))
            elif kind == "user" and main and sid not in names:
                who = e.get("origin")
                if not (e.get("isMeta") or e.get("isSidechain") or e.get("isCompactSummary")
                        or isinstance(who, dict) and who.get("kind", "human") != "human"):
                    call(sid, first_words(m.get("content")), 1)
            u, model, at = m.get("usage"), m.get("model"), when(e.get("timestamp"))
            if kind != "assistant" or not isinstance(u, dict) or not isinstance(model, str) or model.startswith("<") or at is None:
                continue
            model = clean(model)
            fast, us = u.get("speed") == "fast" or "-fast" in model, u.get("inference_geo") == "us"
            # One reply is logged several times (once per block, and again in resumed sessions). The id keeps it to one.
            ask = e.get("requestId") or ""
            key = clean(f"{m['id']}:{ask}" if m.get("id") else str(ask or e.get("uuid") or f"{at}:{model}"), 300)
            replies = [(key, model, u, fast)]
            # A second model asked for advice in the middle of a reply is billed on its own, outside the totals.
            for n, i in enumerate(u["iterations"] if isinstance(u.get("iterations"), list) else []):
                if isinstance(i, dict) and i.get("type") == "advisor_message" and isinstance(i.get("model"), str):
                    replies.append((f"{key}#{n}", clean(i["model"]), i, False))
            for key, model, u, fast in replies:
                made = u.get("cache_creation") if isinstance(u.get("cache_creation"), dict) else {}
                wrote, w1 = whole(u.get("cache_creation_input_tokens")), whole(made.get("ephemeral_1h_input_tokens"))
                w1 = min(w1, wrote) if wrote else w1
                w5 = max(wrote - w1, whole(made.get("ephemeral_5m_input_tokens")) if not wrote else 0)
                tools = u.get("server_tool_use") if isinstance(u.get("server_tool_use"), dict) else {}
                row = (key, sid, at, model, whole(u.get("input_tokens")), whole(u.get("output_tokens")), w5, w1,
                       whole(u.get("cache_read_input_tokens")), int(fast), int(us), whole(tools.get("web_search_requests")))
                if key not in msgs or better(row, msgs[key]):
                    msgs[key] = row
    for sid, text, leaf in summaries:
        # Older versions also wrote the summaries of other sessions here.
        if not leaf or leaf in seen:
            call(sid, text, 2)
    if folder:
        for sid in {r[1] for r in msgs.values()} | {own}:
            names.setdefault(sid, (folder, 0))
    return msgs, names


def store(db, done):
    """Adds what was read to the history, all of it or nothing."""
    db.execute("begin immediate")
    try:
        for path, size, mtime, msgs, names in done:
            for r in msgs.values():
                old = db.execute("select * from msg where id=?", (r[0],)).fetchone()
                if old is None:
                    db.execute("insert into msg values(?,?,?,?,?,?,?,?,?,?,?,?)", r)
                elif better(r, old):
                    db.execute("update msg set inp=?,out=?,w5=?,w1=?,read=?,fast=?,us=?,searches=? where id=?", r[4:] + (r[0],))
            for sid, (name, rank) in names.items():
                old = db.execute("select rank from session where id=?", (sid,)).fetchone()
                if old is None or rank > old[0] or (rank == old[0] and rank > 1):
                    db.execute("insert or replace into session values(?,?,?)", (sid, name, rank))
            db.execute("insert or replace into file values(?,?,?)", (path, size, mtime))
        db.execute("commit")
    except BaseException:
        if db.in_transaction:
            db.execute("rollback")
        raise


def read_logs(db, folders):
    """Reads every log that is new or changed since last time, oldest first."""
    files = find_logs(folders)
    known = {p: (size, mtime) for p, size, mtime in db.execute("select path,size,mtime from file")}
    todo = []
    for p, (size, mtime) in files.items():
        key = p.encode("utf-8", "backslashreplace").decode("utf-8")  # Linux allows names that are not text
        if known.get(key) != (size, mtime):
            todo.append((mtime, p, size, key))
    if sum(t[2] for t in todo) > 5e8:
        print(f"Reading {many(len(todo), 'log')}. The first time can take a minute.", flush=True)
    done, new, bad, last = [], 0, [], time.monotonic()
    for mtime, p, size, key in sorted(todo):
        try:
            # The size is from before reading: if the file grows meanwhile, the next run reads it again.
            done.append((key, size, mtime) + read_file(Path(p)))
            new += 1
        except OSError as err:
            bad.append(f"{p}: {err.strerror or err}")
        if done and time.monotonic() - last > 1:
            store(db, done)
            done, last = [], time.monotonic()
    if done:
        store(db, done)
    if bad:
        print(f"Could not read {many(len(bad), 'log')}, will try again next time. {bad[0]}", file=sys.stderr)
    return len(files), new


def collect(path, folders):
    """Brings the history up to date and works out the page. A damaged history is set aside and made again from the logs."""
    for last in (False, True):
        db = None
        try:
            db = open_history(path)
            return read_logs(db, folders), page_data(db)
        except sqlite3.DatabaseError as err:
            # The plain class means the file itself is damaged. A locked file or a full disk is a subclass.
            if last or type(err) is not sqlite3.DatabaseError:
                raise
        finally:
            if db:
                db.close()
        aside = path.with_name(f"{path.name}.broken-{int(time.time())}-{os.getpid()}")
        os.replace(str(path), str(aside))
        journal = Path(str(path) + "-journal")
        if journal.exists():
            os.replace(str(journal), str(aside) + "-journal")
        print(f"The history file was damaged. It is now {aside}, and a new one was made from the logs that still exist.", file=sys.stderr)


# ---------- the numbers for the page ----------

def page_data(db):
    """What the page needs: a row per day and session, and tokens read again per day."""
    rows, cached, models, guessed = {}, {}, {}, set()
    for sid, at, model, inp, out, w5, w1, read, fast, us, searches in db.execute(
            "select session,at,model,inp,out,w5,w1,read,fast,us,searches from msg"):
        tokens = inp + out + w5 + w1 + read
        if not tokens:
            continue
        day = dt.datetime.fromtimestamp(at).strftime("%Y-%m-%d")
        c = cost(model, inp, out, w5, w1, read, fast, us, searches)
        r = rows.setdefault((day, sid), [0, 0.0])
        r[0] += tokens
        r[1] += c
        cached[day] = cached.get(day, 0) + read
        m = models.setdefault(model, [0, 0.0])
        m[0] += tokens
        m[1] += c
        if price_key(model)[1]:
            guessed.add(model)
    if not rows:
        return None, models, guessed
    size = {}
    for (_, sid), (t, _) in rows.items():
        size[sid] = size.get(sid, 0) + t
    order = sorted(size, key=lambda s: (-size[s], s))
    index = {s: i for i, s in enumerate(order)}
    names = dict(db.execute("select id,name from session"))
    return shape([[d, index[s], t, round(c, 6)] for (d, s), (t, c) in rows.items()],
                 [names.get(s) or "Untitled session" for s in order], cached), models, guessed


def shape(rows, names, cached):
    rows.sort(key=lambda r: (r[0], r[1]))
    last = dt.date.fromisoformat(rows[-1][0])
    first = rows[0][0]
    starts = {"week": last - dt.timedelta(last.weekday()), "month": last.replace(day=1), "year": last.replace(month=1, day=1)}
    periods = [[k, k.capitalize(), max(first, starts[k].isoformat())] if k == "year" else [k, k.capitalize(), starts[k].isoformat()]
               for k in ("week", "month", "year")] + [["total", "Total", first]]
    return {"made": last.isoformat(), "periods": periods, "names": names, "cached": dict(sorted(cached.items())), "rows": rows}


def put(target, fill):
    """Makes a file in one step: a run that is stopped halfway leaves the old file, never half a new one."""
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(f".token-world-{os.getpid()}.tmp")
    try:
        fill(tmp)
        for tries in range(20):
            try:
                os.replace(str(tmp), str(target))
                return
            except PermissionError:  # Windows, while a browser is reading the old file or it is read-only
                if tries == 19:
                    raise
                if target.is_file():
                    os.chmod(str(target), 0o644)
                time.sleep(.1)
    finally:
        if tmp.exists():
            tmp.unlink()


def write_page(out, data, start="city-total"):
    """Copies the site and adds the numbers. index.html comes last, so a page that opens is a complete one."""
    if not (SITE / "index.html").is_file():
        raise OSError(f"the page's own files are missing, expected them in {SITE}")
    out.parent.mkdir(mode=0o700, parents=True, exist_ok=True)  # the history may land here later, and it is private
    out.mkdir(mode=0o700, exist_ok=True)
    listed = out / ".token-world.json"
    theirs = out / "index.html"
    if theirs.is_file() and not listed.is_file() and b"core.js" not in theirs.read_bytes():
        raise OSError("that folder already has another index.html")
    files = sorted(p.relative_to(SITE).as_posix() for p in SITE.rglob("*") if p.is_file())
    files = [f for f in files if f not in ("index.html", "data.js") and not any(x.startswith(".") for x in f.split("/"))]
    for folder in {out} | {(out / f).parent for f in files}:
        for old in folder.glob(".token-world-*.tmp"):  # left by a run that was killed, or in use by one right now
            with contextlib.suppress(OSError):
                if time.time() - old.stat().st_mtime > 3600:
                    old.unlink()

    def copy(name):
        if not (out / name).is_file() or not filecmp.cmp(str(SITE / name), str(out / name), shallow=False):
            put(out / name, lambda tmp: shutil.copyfile(str(SITE / name), str(tmp)))

    def write(name, text):
        put(out / name, lambda tmp: tmp.write_bytes(text.encode("utf-8")))

    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    text = text.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    if out.resolve() == SITE:  # the public demo, made in place
        write("data.js", "// Made by token-world.\nwindow.DATA=" + text + ";\n")
        return theirs
    for name in files:
        copy(name)
    write("data.js", "// Made by token-world.\nwindow.DATA=" + text + ";\n")
    copy("index.html")
    # Windows and macOS drop the #world part when they open a file, so this one carries it.
    write("open.html", f'<!DOCTYPE html><meta charset="utf-8"><title>Token world</title><script>location.replace("index.html#{start}")</script>'
                       f'<a href="index.html#{start}">Open</a>\n')
    # Files from an older version go, but only ones this script wrote: --out can be any folder.
    try:
        before = json.loads(listed.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        before = []
    for name in before if isinstance(before, list) else []:
        if isinstance(name, str) and name not in files and re.match(r"[\w-][\w.-]*(/[\w-][\w.-]*)*$", name) and (out / name).is_file():
            with contextlib.suppress(OSError):
                (out / name).unlink()
    write(".token-world.json", json.dumps(files))
    return theirs


def show(page):
    """Opens the page in the browser. False if there is none to open."""
    if os.name == "nt":
        os.startfile(str(page))
        return True
    if sys.platform.startswith("linux") and not any(os.environ.get(k) for k in ("DISPLAY", "WAYLAND_DISPLAY", "BROWSER")):
        return False  # no screen: a text browser would take over the terminal and wait
    return webbrowser.open(page.resolve().as_uri())


# ---------- made-up numbers, for trying it out ----------

DEMO_NAMES = """Space game with rockets|Recipe website redesign|Weather app for hikers|Budget tracker|Plant care reminders
Chess engine in Rust|Portfolio site|Podcast editor|Photo sorter script|Pixel art maker|Language flashcards|Tiny town game
Home sensor dashboard|Bike route planner|Synth in the browser|Book club site|Fix the login bug|Dungeon map maker
Fantasy league stats|Board game night planner|Markdown notes app|Train delay alerts|Stop motion helper|Receipt scanner
Garden planner|Trivia night quiz|Drum machine|Movie night picker|Workout timer|Star map|Coffee log|Sudoku solver
Travel journal|Birdsong identifier|Color palette tool|Invoice maker|Terminal dashboard|Typing game|Refactor the tests
Speed up the build|Explain this codebase|Write the README|Update dependencies|Dark mode|Search page|Email templates
Set up continuous tests|Move to TypeScript|Database cleanup|Image compressor|Kanban board|Launch page|Logo ideas""".replace("\n", "|").split("|")


# A lively half year: a dozen big projects that overlap, busy weeks and quiet ones.
DEMO = {"big": 8.6e8, "tail": 1.03, "seed": 3, "leads": (.87, .60, .74, .34, .95, .47, .17, .81, .67, .06, .54, .26, .91, .40),
        "longest": 11}


def demo_data(sessions=170, first="2026-07-20", last="2026-12-24", seed=7, big=1.6e9, tail=1.35, leads=(), longest=6):
    """A believable half year of someone who does not exist."""
    rnd = random.Random(seed)
    a, b = dt.date.fromisoformat(first), dt.date.fromisoformat(last)
    span = (b - a).days + 1
    rows, names, cached = [], [], {}
    for i in range(sessions):
        total = big / (i + 1) ** tail * rnd.uniform(.8, 1.2)
        days = 1 if total < 3e7 or span == 1 else min(span, rnd.randint(min(longest // 2, 2 if i > 13 else 9), longest if i < 14 else 6))
        lead = i < 8 and [span - 5, span - 24, span - 48, span - 13, span - 80, span - 4, span - 100, span - 32][i]
        lead = int(leads[i] * span) if i < len(leads) else lead
        start = max(0, min(span - 1, lead if i < max(8, len(leads)) else int(span * rnd.random() ** .8)))
        parts = [rnd.uniform(.4, 1.6) for _ in range(days)]
        for d, p in enumerate(parts):
            day = a + dt.timedelta(min(span - 1, start + d))
            t = max(900, int(total * p / sum(parts)))
            rows.append([day.isoformat(), i, t, round(t * rnd.uniform(.45, 1.1) / 1e6, 6)])
            cached[day.isoformat()] = cached.get(day.isoformat(), 0) + int(t * rnd.uniform(.9, .97))
        names.append(DEMO_NAMES[i % len(DEMO_NAMES)])
    merged = {}
    for d, s, t, c in rows:
        r = merged.setdefault((d, s), [0, 0.0])
        r[0] += t
        r[1] += c
    data = shape([[d, s, t, round(c, 6)] for (d, s), (t, c) in merged.items()], names, cached)
    data["demo"] = True
    return data


# ---------- the short report ----------

def tok(n):
    for size, letter in ((1e9, "B"), (1e6, "M"), (1e3, "K")):
        if n >= size * .9995:
            v = n / size
            return f"{v:.{2 if v < 9.995 else 1 if v < 99.95 else 0}f}{letter}"
    return str(int(n))


def usd(n):
    return f"${n:,.2f}" if n < 100 else f"${n:,.0f}"


def many(n, what):
    return f"{n} {what}{'' if n == 1 else 's'}"


def report(data, models, guessed, period):
    out = []
    for key, label, start in data["periods"]:
        l = [r for r in data["rows"] if r[0] >= start]
        mark = "  <- opens here" if key == period else ""
        out.append(f"{label:<6} {tok(sum(r[2] for r in l)):>7} tokens  {usd(sum(r[3] for r in l)):>9} at API prices"
                   f"  {many(len({r[1] for r in l}), 'session')}, {many(len({r[0] for r in l}), 'day')}{mark}")
    if models:
        out.append("Models: " + ", ".join(f"{m} {tok(t)} ({usd(c)})" for m, (t, c) in sorted(models.items(), key=lambda x: -x[1][1])[:6]))
    unpriced = sorted(m for m in guessed if price_key(m)[0] is None)
    near = sorted(m for m in guessed if price_key(m)[0])
    if near:
        out.append("Priced like the newest model of the same kind, because they are not in the price table: " + ", ".join(near))
    if unpriced:
        out.append("Counted as $0, no known price: " + ", ".join(unpriced))
    return "\n".join(out)


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="backslashreplace")  # a Windows console cannot print every folder name
    if os.name == "nt" and "/" in os.environ.get("TZ", ""):
        # Git Bash can set TZ=Europe/Paris, which Windows reads as UTC. Without it, Windows uses its own setting.
        try:
            import ctypes
            del os.environ["TZ"]
            ctypes.CDLL("ucrtbase")._tzset()
        except Exception:
            pass
    p = argparse.ArgumentParser(prog="token-world", description="See your Claude Code tokens as 3D worlds.")
    p.add_argument("words", nargs="*", help="a period (week, month, year, total) and/or a world (city, aquarium, ...)")
    p.add_argument("--out", help="folder for the page (default ~/.claude/token-world/page)")
    p.add_argument("--history", help="where counts are kept (default ~/.claude/token-world/history.db)")
    p.add_argument("--logs", action="append", default=[], help="another folder of logs to read, can be repeated")
    p.add_argument("--only", action="store_true", help="with --logs: read just those folders")
    p.add_argument("--demo", action="store_true", help="use made-up numbers")
    p.add_argument("--no-open", action="store_true", help="write the page without opening it")
    a = p.parse_intermixed_args(argv)
    words = [w.lower() for w in " ".join(a.words).split()]
    period = next((w for w in words if w in PERIODS), "total")
    world = next((w for w in words if w in WORLDS), "city")
    odd = [w for w in words if w not in PERIODS and w not in WORLDS]
    if odd:
        p.error(f"unknown: {', '.join(odd)}. Periods: {', '.join(PERIODS)}. Worlds: {', '.join(WORLDS)}.")
    home = (config_folders() or [Path.home() / ".claude"])[0] / "token-world"
    out = Path(a.out).expanduser() if a.out else home / ("demo" if a.demo else "page")
    if SITE in out.resolve().parents or (SITE == out.resolve() and not a.demo):
        p.error("--out cannot be the project's own docs folder: that is the public demo, and your page is private.")
    models, guessed = {}, set()
    if a.demo:
        data = demo_data(**DEMO)
    else:
        for e in a.logs:
            if not Path(e).expanduser().is_dir():
                print(f"No such folder: {e}", file=sys.stderr)
        folders = [Path(e).expanduser().resolve() for e in a.logs] if a.only else log_folders(a.logs)
        history = Path(a.history).expanduser() if a.history else home / "history.db"
        try:
            (files, new), (data, models, guessed) = collect(history, folders)
        except (sqlite3.Error, OSError) as err:
            print(f"Could not use the history file {history}: {err}.\n"
                  "If another run is busy, try again when it is done. Use --history to keep it somewhere else.", file=sys.stderr)
            return 1
        if not data:
            print("No Claude Code usage found on this computer yet. Looked in: "
                  + (", ".join(map(str, folders)) or "nowhere, no log folder exists") + "\nTry --demo to see it with made-up numbers.")
            return 1
        print(f"Read {many(files, 'log')}, {new} new or changed.")
    try:
        page = write_page(out, data, f"{world}-{period}")
    except OSError as err:
        print(f"Could not write the page in {out}: {err}.\nUse --out to put it somewhere else.", file=sys.stderr)
        return 1
    print(report(data, models, guessed, period))
    print("Page: " + page.resolve().as_uri() + f"#{world}-{period}")
    if not a.no_open:
        try:
            opened = show(page.with_name("open.html"))
        except Exception:
            opened = False
        if opened is False:
            print("Could not open a browser here. Open the link above yourself.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit("Stopped. What was read so far is kept.")
