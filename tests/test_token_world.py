"""Tests for scripts/token_world.py. Standard library only, temporary folders, no network, never the real ~/.claude.

Run: python3 -m unittest discover -s tests
"""
import contextlib, datetime as dt, importlib.util, io, json, os, shutil, sqlite3, stat, subprocess, sys, tempfile, threading, time, unittest
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).resolve().parent.parent / "scripts" / "token_world.py"
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location("token_world", str(SCRIPT))
tw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tw)
REAL_OPEN = open


def reply(id="m1", req="r1", sid="s1", inp=100, out=10, at="2026-01-05T12:00:00.000Z", model="claude-opus-4-5-20251101", usage=None, **more):
    m = {"id": id, "model": model, "role": "assistant", "content": [], "usage": dict({"input_tokens": inp, "output_tokens": out}, **(usage or {}))}
    e = dict({"type": "assistant", "sessionId": sid, "requestId": req, "timestamp": at, "uuid": f"u-{id}-{out}", "message": m}, **more)
    if id is None:
        del m["id"]
    return {k: v for k, v in e.items() if v is not None}


def typed(text, sid="s1", **more):
    return dict({"type": "user", "sessionId": sid, "timestamp": "2026-01-05T11:59:00.000Z", "message": {"role": "user", "content": text}}, **more)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="token world é ")).resolve()  # a space and an accent, on purpose
        self.addCleanup(self.clean_up)
        self.home = self.tmp / "home"
        self.logs = self.home / ".claude" / "projects"
        self.logs.mkdir(parents=True)
        env = {k: v for k, v in os.environ.items() if k not in ("CLAUDE_CONFIG_DIR", "DISPLAY", "WAYLAND_DISPLAY", "BROWSER")}
        env.update(HOME=str(self.home), USERPROFILE=str(self.home))
        p = mock.patch.dict(os.environ, env, clear=True)
        p.start()
        self.addCleanup(p.stop)
        self.history = self.tmp / "history.db"

    def clean_up(self):
        for here, _, _ in os.walk(str(self.tmp)):
            os.chmod(here, 0o755)
        shutil.rmtree(str(self.tmp), ignore_errors=True)

    def write(self, name, entries, mode="w", mtime=None, end="\n"):
        p = self.logs / "-home-me-app" / name
        p.parent.mkdir(parents=True, exist_ok=True)
        with open(str(p), mode, encoding="utf-8", newline="\n") as f:
            f.write("\n".join(e if isinstance(e, str) else json.dumps(e) for e in entries) + end)
        if mtime:
            os.utime(str(p), (mtime, mtime))
        return p

    def read(self):
        """One run: (files, new), and every reply as id: row."""
        counts, self.page = tw.collect(self.history, tw.log_folders())
        with contextlib.closing(sqlite3.connect(str(self.history))) as db:
            db.row_factory = sqlite3.Row
            self.rows = {r["id"]: dict(r) for r in db.execute("select * from msg")}
            self.names = dict(tuple(r) for r in db.execute("select id,name from session"))
        return counts

    def tokens(self):
        self.read()
        return sum(r["inp"] + r["out"] + r["w5"] + r["w1"] + r["read"] for r in self.rows.values())

    def name(self, *entries):
        """What a session that starts like this is called."""
        self.history = self.tmp / f"{len(list(self.tmp.iterdir()))}.db"
        self.write("s1.jsonl", list(entries) + [reply()])
        self.read()
        return self.names.get("s1")

    def run_main(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = tw.main(list(args) + ["--no-open"])
        return code, out.getvalue(), err.getvalue()

    def data(self, folder=None):
        text = ((folder or self.home / ".claude" / "token-world" / "page") / "data.js").read_text(encoding="utf-8")
        return json.loads(text.split("window.DATA=", 1)[1].rstrip().rstrip(";"))


class Prices(unittest.TestCase):
    # input, 5 minute write, 1 hour write, cache read, output: copied from the price page on 2026-12-28
    PAGE = """claude-fable-5-2 8 10 16 .20 40|claude-mythos-5-2 8 10 16 .20 40|claude-fable-5-1 10 12.5 20 .25 50|claude-mythos-5-1 10 12.5 20 .25 50
claude-fable-5 10 12.5 20 1 50|claude-mythos-5 10 12.5 20 1 50|claude-opus-5-6 4 5 8 .20 20|claude-opus-5-5 4 5 8 .20 20|claude-opus-5 5 6.25 10 .50 25
claude-opus-4-8 5 6.25 10 .50 25|claude-opus-4-7 5 6.25 10 .50 25|claude-opus-4-6 5 6.25 10 .50 25|claude-opus-4-5 5 6.25 10 .50 25
claude-opus-4-1 15 18.75 30 1.50 75|claude-opus-4 15 18.75 30 1.50 75|claude-sonnet-5-6 2 2.5 4 .10 10|claude-sonnet-5-5 2 2.5 4 .10 10
claude-sonnet-5 2 2.5 4 .20 10|claude-sonnet-4-6 3 3.75 6 .30 15|claude-sonnet-4-5 3 3.75 6 .30 15|claude-sonnet-4 3 3.75 6 .30 15
claude-haiku-5-5 .10 .125 .20 .01 .50|claude-haiku-4-5 1 1.25 2 .10 5""".replace("\n", "|").split("|")

    def test_every_row_of_the_price_page(self):
        for line in self.PAGE:
            model, *want = line.split()
            self.assertFalse(tw.price_key(model)[1], model)
            n = 50000  # small enough for the short-prompt price of Haiku 5.5
            got = [tw.cost(model, *[n if i == j else 0 for j in range(5)], False, False, 0) * 1e6 / n for i in (0, 2, 3, 4, 1)]
            for g, w in zip(got, map(float, want)):
                self.assertAlmostEqual(g, w, places=9, msg=line)

    def test_a_cost_worked_out_by_hand(self):
        # Opus 4.5: 1000 x $5 + 2000 x $25 + 4000 x $6.25 + 8000 x $10 + 100000 x $0.50 per million, and 3 searches at $0.01
        want = .005 + .05 + .025 + .08 + .05 + .03
        self.assertAlmostEqual(tw.cost("claude-opus-4-5", 1000, 2000, 4000, 8000, 100000, False, False, 3), want)
        self.assertAlmostEqual(tw.cost("claude-opus-5-6", 1e6, 1e6, 0, 0, 0, True, False, 0), 48)  # fast: $8 and $40
        self.assertAlmostEqual(tw.cost("claude-opus-5-6", 1e6, 1e6, 0, 0, 0, True, True, 1), 48 * 1.1 + .01)

    def test_haiku_5_5_long_prompts(self):
        at_limit = tw.cost("claude-haiku-5-5", 10000, 1000, 20000, 30000, 40000, False, False, 0)
        self.assertAlmostEqual(at_limit, (10000 * .1 + 1000 * .5 + 20000 * .125 + 30000 * .2 + 40000 * .01) / 1e6)
        over = tw.cost("claude-haiku-5-5", 10001, 1000, 20000, 30000, 40000, False, False, 0)
        self.assertAlmostEqual(over, (10001 * .5 + 1000 * 2.5 + 20000 * .625 + 30000 * 1 + 40000 * .05) / 1e6)

    def test_every_way_a_model_is_written(self):
        for model, key in {
            "us.anthropic.claude-opus-4-1-20250805-v1:0": "opus-4-1", "claude-opus-4-5@20251101": "opus-4-5",
            "claude-sonnet-4-20250514": "sonnet-4", "claude-3-5-sonnet-20241022": "3-5-sonnet",
            "anthropic.claude-3-5-sonnet-20241022-v2:0": "3-5-sonnet", "claude-3-5-sonnet-v2@20241022": "3-5-sonnet",
            "claude-sonnet-4-5-20250929[1m]": "sonnet-4-5", "global.anthropic.claude-opus-4-6-v1[1m]": "opus-4-6",
            "us.anthropic.claude-sonnet-4-5-20250929-v1:0[1m]": "sonnet-4-5", "claude-opus-4-6@default": "opus-4-6",
            "arn:aws:bedrock:us-east-1:1:inference-profile/us.anthropic.claude-opus-4-6-v1": "opus-4-6",
            "claude-opus-4-0": "opus-4", "claude-3-7-sonnet-latest": "3-7-sonnet", "claude-3-5-haiku-20241022": "3-5-haiku",
            "claude-3-haiku-20240307": "3-haiku", "claude-3-opus-20240229": "3-opus", "claude-3-sonnet-20240229": "3-sonnet",
            "anthropic/claude-opus-4.6": "opus-4-6", "anthropic/claude-4.5-sonnet": "sonnet-4-5", "claude-opus-4-7-fast": "opus-4-7",
            "Claude-Haiku-4-5-20251001": "haiku-4-5", "claude-opus-5-6[1M]": "opus-5-6",
        }.items():
            self.assertEqual(tw.price_key(model), (key, False), model)

    def test_newer_models_are_priced_as_the_newest_and_said(self):
        for model, key in {"claude-opus-6": "opus-5-6", "claude-opus-4-9": "opus-5-6", "us.anthropic.claude-sonnet-6-1-20270101-v1:0": "sonnet-5-6",
                           "claude-haiku-6": "haiku-5-5", "claude-fable-6[1m]": "fable-5-2", "claude-mythos-preview": "mythos-5-2"}.items():
            self.assertEqual(tw.price_key(model), (key, True), model)

    def test_other_models_cost_nothing(self):
        for model in ("gpt-5", "glm-4.6", "kimi-k2", "magnum-opus-72b", "llama3:8b", "claude-2.1", ""):
            self.assertEqual(tw.price_key(model), (None, True), model)
            self.assertEqual(tw.cost(model, 1e6, 1e6, 0, 0, 0, False, False, 0), 0)


class Counting(Base):
    def test_one_reply_logged_many_times_is_one(self):
        self.write("s1.jsonl", [reply(out=1), reply(out=50), reply(out=50)])
        self.assertEqual(self.tokens(), 150)

    def test_final_count_arrives_in_a_later_run(self):
        self.write("s1.jsonl", [reply(out=1)])
        self.assertEqual(self.tokens(), 101)
        self.write("s1.jsonl", [reply(out=70)], "a")
        self.assertEqual(self.tokens(), 170)
        self.assertEqual(self.read(), (1, 0))

    def test_cache_split_that_arrives_late_is_not_doubled(self):
        early = {"cache_creation_input_tokens": 1000}
        late = {"cache_creation_input_tokens": 1000, "cache_creation": {"ephemeral_1h_input_tokens": 1000, "ephemeral_5m_input_tokens": 0}}
        for first, second in ((early, late), (late, early)):
            self.history = self.tmp / f"{first is early}.db"
            self.write("s1.jsonl", [reply(usage=first)])
            self.read()
            self.write("s1.jsonl", [reply(usage=second)], "a")
            self.assertEqual(self.tokens(), 1110)
            self.assertEqual((self.rows["m1:r1"]["w5"], self.rows["m1:r1"]["w1"]), (0, 1000))

    def test_half_written_last_line(self):
        whole = json.dumps(reply("m2", "r2", out=30))
        p = self.write("s1.jsonl", [reply(), whole[:90]], end="")
        self.assertEqual(self.tokens(), 110)
        with open(str(p), "a", encoding="utf-8") as f:
            f.write(whole[90:] + "\n")
        self.assertEqual(self.tokens(), 240)
        self.assertEqual(self.tokens(), 240)

    def test_file_that_grows_while_it_is_read(self):
        p = self.write("s1.jsonl", [reply()])

        def grow(name, *a, **k):
            f = REAL_OPEN(name, *a, **k)
            if name == str(p) and "a" not in a:
                text = f.read()
                f.close()
                with REAL_OPEN(str(p), "a", encoding="utf-8") as g:
                    g.write(json.dumps(reply("m2", "r2")) + "\n")
                return io.StringIO(text)
            return f
        with mock.patch.object(tw, "open", grow, create=True):
            self.assertEqual(self.tokens(), 110)
        self.assertEqual(self.tokens(), 220)

    def test_forks_and_resumed_copies(self):
        old = [typed("Build the first thing"), reply(), reply("m2", "r2")]
        self.write("s1.jsonl", old, mtime=2e9)
        origin = {"sessionId": "s1", "messageUuid": "x"}
        fork = [dict(e, sessionId="s2", forkedFrom=origin) for e in old]
        self.write("s2.jsonl", fork + [typed("Now try it in red", "s2"), reply("m3", "r3", "s2")], mtime=1e9)  # read first
        self.write("s3.jsonl", [dict(e, sessionId="s3") for e in old] + [reply("m4", "r4", "s3")], mtime=2.1e9)
        self.assertEqual(self.tokens(), 440)
        self.assertEqual([self.rows[k]["session"] for k in ("m1:r1", "m2:r2", "m3:r3", "m4:r4")], ["s1", "s1", "s2", "s3"])
        self.assertEqual((self.names["s1"], self.names["s2"]), ("Build the first thing", "Now try it in red"))

    def test_subagents_belong_to_their_session(self):
        self.write("s1.jsonl", [typed("Main job"), reply()])
        self.write("s1/subagents/agent-a.jsonl", [typed("You are a helper", isSidechain=True), reply("m2", "r2")])
        self.write("s1/subagents/workflows/w/agent-b.jsonl", [reply("m3", "r3", sid=None)])
        self.assertEqual(self.tokens(), 330)
        self.assertEqual({r["session"] for r in self.rows.values()}, {"s1"})
        self.assertEqual(self.names["s1"], "Main job")

    def test_missing_ids(self):
        self.write("s1.jsonl", [reply(None, "r1", out=1), reply(None, "r1", out=9)])         # no message id: the request tells
        self.write("s2.jsonl", [reply("a", None), reply("a", None), reply(None, None, uuid="u1"), reply(None, None, uuid="u2")])
        self.write("s3.jsonl", [reply(None, None, "s3", uuid=None), reply(None, None, "s3", uuid=None)])
        self.assertEqual(self.tokens(), 109 + 110 + 220 + 110)

    def test_advisor_is_billed_apart(self):
        steps = [{"type": "message", "input_tokens": 100, "output_tokens": 10},
                 {"type": "advisor_message", "model": "claude-opus-4-6", "input_tokens": 1000, "output_tokens": 200}]
        self.write("s1.jsonl", [reply(usage={"iterations": steps})] * 2)
        self.assertEqual(self.tokens(), 1310)
        self.assertAlmostEqual(self.page[1]["claude-opus-4-6"][1], .01)

    def test_broken_lines_and_silly_values(self):
        self.write("s1.jsonl", [
            "", "\0\0\0\0" + json.dumps(reply()), "not json", "[]", "null", "3", '"x"', "[" * 200000, '{"type":"assistant"}',
            '{"type":"assistant","message":{"usage":[],"model":3}}', '{"type":"user","message":"x"}',
            '{"type":"user","sessionId":"s1","message":{"content":[{"type":"text","text":null},{"type":"text"},7]}}',
            json.dumps(reply("m2", "r2", inp=float("inf"), out=float("nan"))), json.dumps(reply("m3", "r3", inp=10 ** 30, out=-5)),
            json.dumps(reply("m4", "r4", inp="many", out=True)), reply("m5", "r5", at="yesterday"), reply("m6", "r6", at=None),
            reply("m7", "r7", model="<synthetic>"), reply("\ud83d", "\ud83d", "\ud83d", 1, 1, model="claude-\ud83dopus-4-5"),
            json.dumps(reply("m8", "r8", inp=5, out=5, usage={"cache_creation": 3, "server_tool_use": "x", "iterations": [1, {}]}))])
        self.assertEqual(self.tokens(), 110 + 2 + 10)

    def test_byte_order_mark_and_bad_bytes(self):
        p = self.write("s1.jsonl", [])
        p.write_bytes(b"\xef\xbb\xbf" + json.dumps(reply()).encode() + b"\r\n\xff\xfe\n" + json.dumps(reply("m2", "r2")).encode())
        self.assertEqual(self.tokens(), 220)

    def test_deleted_logs_stay_in_the_history(self):
        p = self.write("s1.jsonl", [typed("Remember me"), reply()])
        self.write("s2.jsonl", [reply("m2", "r2", "s2")])
        self.read()
        p.unlink()
        self.assertEqual(self.tokens(), 220)
        self.assertEqual(self.names["s1"], "Remember me")
        shutil.rmtree(str(self.logs))
        self.assertEqual(self.tokens(), 220)

    @unittest.skipIf(os.name == "nt" or not hasattr(os, "geteuid") or os.geteuid() == 0, "needs a normal user on macOS or Linux")
    def test_unreadable_log_is_tried_again(self):
        p = self.write("s1.jsonl", [reply()])
        os.chmod(str(p), 0)
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(self.tokens(), 0)
        os.chmod(str(p), 0o600)
        self.assertEqual(self.tokens(), 110)

    def test_locked_log_is_tried_again(self):
        p, err = self.write("s1.jsonl", [reply()]), io.StringIO()

        def locked(name, *a, **k):
            if name == str(p):
                raise PermissionError(13, "in use by another program")
            return REAL_OPEN(name, *a, **k)
        with mock.patch.object(tw, "open", locked, create=True), contextlib.redirect_stderr(err):
            self.assertEqual(self.tokens(), 0)
        self.assertIn("in use by another program", err.getvalue())
        self.assertEqual(self.tokens(), 110)

    def test_big_file_is_read_line_by_line(self):
        import tracemalloc
        filler = json.dumps({"type": "user", "message": {"content": [{"type": "tool_result", "content": "x" * 100000}]}})
        p = self.write("s1.jsonl", [filler] * 400 + [reply()])
        self.assertGreater(p.stat().st_size, 4e7)
        tracemalloc.start()
        try:
            self.read()
            peak = tracemalloc.get_traced_memory()[1]
        finally:
            tracemalloc.stop()
        self.assertEqual(len(self.rows), 1)
        self.assertLess(peak, 8e6)

    def test_linked_folders_and_loops(self):
        real = self.tmp / "elsewhere"
        real.mkdir()
        (real / "s9.jsonl").write_text(json.dumps(reply()) + "\n", encoding="utf-8")
        try:
            os.symlink(str(real), str(self.logs / "linked"), target_is_directory=True)
            os.symlink(str(self.logs), str(real / "loop"), target_is_directory=True)
        except (OSError, NotImplementedError):
            self.skipTest("no links here")
        self.assertEqual(self.tokens(), 110)

    @unittest.skipUnless(sys.platform.startswith("linux"), "only Linux allows such names")
    def test_file_name_that_is_not_text(self):
        with open(os.fsencode(str(self.logs)) + b"/bad\xff.jsonl", "w") as f:
            f.write(json.dumps(reply(sid=None)) + "\n")
        self.assertEqual(self.tokens(), 110)
        self.assertEqual(self.read(), (1, 0))


class Times(Base):
    def test_every_iso_form(self):
        base = dt.datetime(2026, 1, 5, 12, 0, 0, tzinfo=dt.timezone.utc).timestamp()
        for s, more in {"2026-01-05T12:00:00Z": 0, "2026-01-05T12:00:00.5Z": .5, "2026-01-05T12:00:00.123456789Z": .123456789,
                        "2026-01-05T12:00:00.123Z": .123, "2026-01-05 12:00:00": 0, "2026-01-05T14:00:00+02:00": 0,
                        "2026-01-05T06:30:00-0530": 0, "2026-01-05t12:00:00z": 0}.items():
            self.assertAlmostEqual(tw.when(s), base + more, places=5, msg=s)
        for s in (None, 5, "", "2026-01-05", "2026-13-05T12:00:00Z", "2026-01-05T25:00:00Z", "0001-01-01T00:00:00Z", {}):
            self.assertIsNone(tw.when(s), s)

    @unittest.skipUnless(hasattr(time, "tzset"), "this system cannot change its time zone per process")
    def test_days_are_local_days_through_daylight_saving(self):
        self.addCleanup(time.tzset)
        self.write("s1.jsonl", [reply(str(i), str(i), at=at) for i, at in enumerate((
            "2026-03-08T04:59:59Z", "2026-03-08T05:00:00Z", "2026-03-09T03:59:59Z", "2026-03-09T04:00:00Z",   # clocks go forward: a 23 hour day
            "2026-11-01T03:59:59Z", "2026-11-01T04:00:00Z", "2026-11-02T04:59:59Z", "2026-11-02T05:00:00Z"))])  # and back: 25 hours
        self.addCleanup(os.environ.pop, "TZ", None)
        os.environ["TZ"] = "EST5EDT,M3.2.0,M11.1.0"
        time.tzset()
        self.read()
        days = {r[0]: r[2] // 110 for r in self.page[0]["rows"]}
        self.assertEqual(days, {"2026-03-07": 1, "2026-03-08": 2, "2026-03-09": 1, "2026-10-31": 1, "2026-11-01": 2, "2026-11-02": 1})
        os.environ["TZ"] = "UTC0"  # after a move, days follow the new time zone
        time.tzset()
        self.read()
        self.assertEqual(len([r for r in self.page[0]["rows"] if r[0] == "2026-03-08"]), 1)

    def test_periods(self):
        data = tw.shape([["2026-03-02", 0, 5, .1], ["2026-07-01", 0, 5, .1]], ["x"], {})
        self.assertEqual({k: start for k, _, start in data["periods"]},
                         {"week": "2026-06-29", "month": "2026-07-01", "year": "2026-03-02", "total": "2026-03-02"})


class Names(Base):
    def test_typed_messages(self):
        self.assertEqual(self.name(typed("fix the login bug"), typed("and the footer")), "Fix the login bug")
        self.assertEqual(self.name(typed([{"type": "text", "text": "fix\n\tit"}])), "Fix it")
        long = self.name(typed("please " + "make the page much better " * 5000))
        self.assertTrue(long.endswith("…") and len(long) <= 49, long)
        self.assertEqual(len(self.name(typed("字" * 500))), 49)

    def test_wrappers_are_not_names(self):
        for junk in ("<command-message>token-world</command-message>\n<command-name>/token-world</command-name>\n<command-args>city</command-args>",
                     "<local-command-stdout>ok</local-command-stdout>", "<bash-input>ls</bash-input>", "<system-reminder>secret</system-reminder>",
                     "<task-notification>done</task-notification> Read the output", "[Request interrupted by user]", "Caveat: The messages below",
                     "This session is being continued from a previous conversation", "", "   \n"):
            self.assertEqual(self.name(typed(junk), typed("the real one")), "The real one", junk)
        self.assertEqual(self.name(typed("robot text", isMeta=True), typed("sum", isCompactSummary=True),
                                   typed("from a tool", origin={"kind": "task-notification"}), typed("mine", origin={"kind": "human"})), "Mine")

    def test_text_behind_a_wrapper(self):
        self.assertEqual(self.name(typed([{"type": "text", "text": "<ide_opened_file>/x/y.py</ide_opened_file>"}, {"type": "text", "text": "explain this"}])), "Explain this")
        self.assertEqual(self.name(typed("<system-reminder>a\nb</system-reminder>\nadd tests <system-reminder>more</system-reminder>")), "Add tests")
        self.assertEqual(self.name(typed("[Image #1] [Pasted text #2 +40 lines] match this design")), "Match this design")

    def test_control_characters(self):
        self.assertEqual(self.name(typed("\x1b[31mred\x1b[0m \x00\x07alert\x1b]0;title\x07 \u202egnp.exe\u2028x")), "Red alert gnp.exe x")
        cut = "Rocket \ud83d"  # half an emoji, which JavaScript leaves when it cuts a text
        self.assertEqual(self.name({"type": "custom-title", "sessionId": "s1", "customTitle": cut}), "Rocket")
        self.assertEqual(self.name(typed("family \U0001F468\u200d\U0001F469\u200d\U0001F467 app")), "Family \U0001F468\u200d\U0001F469\u200d\U0001F467 app")

    def test_titles_win_and_the_latest_counts(self):
        ai, mine = {"type": "ai-title", "sessionId": "s1"}, {"type": "custom-title", "sessionId": "s1"}
        self.assertEqual(self.name(typed("hello"), dict(ai, aiTitle="First"), dict(ai, aiTitle="Second")), "Second")
        self.assertEqual(self.name(dict(mine, customTitle="Mine"), dict(ai, aiTitle="Robot"), typed("hello")), "Mine")
        self.assertEqual(self.name(typed("hello"), dict(mine, customTitle="  "), dict(mine, customTitle=None)), "Hello")
        self.assertLessEqual(len(self.name(dict(mine, customTitle="x" * 10 ** 6))), 120)
        self.write("s1.jsonl", [dict(mine, customTitle="Renamed")], "a")
        self.read()
        self.assertEqual(self.names["s1"], "Renamed")

    def test_summaries_of_other_sessions(self):
        self.assertEqual(self.name({"type": "summary", "summary": "Someone else", "leafUuid": "zz"}, typed("hi there")), "Hi there")
        self.assertEqual(self.name({"type": "summary", "summary": "This one", "leafUuid": "u-m1-10"}, typed("hi there")), "This one")

    def test_folder_name_is_the_last_resort_but_never_the_home_folder(self):
        self.assertEqual(self.name(dict(reply("x", "x"), cwd="/home/me/my-app")), "my-app")
        self.assertEqual(self.name(dict(reply("x", "x"), cwd="C:\\Users\\me\\my-app\\")), "my-app")
        self.assertIsNone(self.name(dict(reply("x", "x"), cwd=str(self.home))))
        self.assertEqual(self.page[0]["names"], ["Untitled session"])


class History(Base):
    def test_damaged_history_is_set_aside(self):
        self.write("s1.jsonl", [reply()])
        self.history.write_bytes(b"this is not a database" * 500)
        Path(str(self.history) + "-journal").write_bytes(b"old")
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            self.assertEqual(self.tokens(), 110)
        self.assertIn("damaged", err.getvalue())
        self.assertEqual(len([p for p in self.tmp.iterdir() if ".broken-" in p.name and not p.name.endswith("-journal")]), 1)

    def test_history_damaged_in_the_middle(self):
        self.write("s1.jsonl", [reply(str(i), str(i)) for i in range(3000)])
        self.read()
        raw = bytearray(self.history.read_bytes())
        raw[4096:] = b"\xff" * (len(raw) - 4096)
        self.history.write_bytes(bytes(raw))
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(self.tokens(), 330000)

    def test_locked_history_is_not_thrown_away(self):
        self.write("s1.jsonl", [reply()])
        self.read()
        self.write("s1.jsonl", [reply("m2", "r2")], "a")
        real = sqlite3.connect
        with contextlib.closing(real(str(self.history), isolation_level=None)) as other:
            other.execute("begin exclusive")
            with mock.patch.object(tw.sqlite3, "connect", lambda p, timeout, **k: real(p, timeout=.1, **k)):
                code, out, err = self.run_main("--history", str(self.history))
            other.execute("rollback")
        self.assertEqual(code, 1)
        self.assertIn("locked", err)
        self.assertFalse([p for p in self.tmp.iterdir() if ".broken-" in p.name])
        self.assertEqual(self.tokens(), 220)

    def test_waits_for_another_run(self):
        self.write("s1.jsonl", [reply()])
        self.read()
        self.write("s1.jsonl", [reply("m2", "r2")], "a")
        other = sqlite3.connect(str(self.history), isolation_level=None, check_same_thread=False)
        other.execute("begin exclusive")
        t = threading.Timer(.5, lambda: (other.execute("rollback"), other.close()))
        t.start()
        self.assertEqual(self.tokens(), 220)
        t.join()

    def test_two_runs_at_the_same_time(self):
        for i in range(40):
            self.write(f"s{i}.jsonl", [reply(f"m{i}-{j}", "r", f"s{i}") for j in range(50)])
        out = self.tmp / "page"
        cmd = [sys.executable, str(SCRIPT), "--no-open", "--history", str(self.history), "--out", str(out)]
        runs = [subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE) for _ in range(4)]
        for r in runs:
            err = r.communicate(timeout=120)[1]
            self.assertEqual(r.returncode, 0, err.decode("utf-8", "replace"))
        self.assertEqual(sum(r[2] for r in self.data(out)["rows"]), 40 * 50 * 110)
        self.assertFalse(list(out.rglob("*.tmp")))

    def test_a_run_that_is_stopped_keeps_nothing_half(self):
        self.write("s1.jsonl", [reply(str(i), str(i)) for i in range(10)])
        real, calls = tw.better, []

        def stop(new, old):
            calls.append(1)
            raise KeyboardInterrupt
        self.read()
        self.write("s1.jsonl", [reply("new", "new"), reply("0", "0", out=99)], "a")
        with mock.patch.object(tw, "better", stop), self.assertRaises(KeyboardInterrupt):
            tw.collect(self.history, tw.log_folders())
        self.assertTrue(calls and real)
        self.assertEqual(self.tokens(), 11 * 110 + 89)

    def test_empty_history_file(self):
        self.history.write_bytes(b"")
        self.write("s1.jsonl", [reply()])
        self.assertEqual(self.tokens(), 110)

    def test_history_that_cannot_be_made(self):
        self.write("s1.jsonl", [reply()])
        (self.tmp / "file").write_text("x")
        code, _, err = self.run_main("--history", str(self.tmp / "file" / "history.db"))
        self.assertEqual(code, 1)
        self.assertIn("--history", err)


class Folders(Base):
    def test_nothing_there(self):
        code, out, _ = self.run_main()
        self.assertEqual(code, 1)
        self.assertIn("--demo", out)
        shutil.rmtree(str(self.home / ".claude"))
        code, out, _ = self.run_main()
        self.assertEqual(code, 1)
        self.assertIn("no log folder", out)

    def test_config_dir(self):
        self.write("s1.jsonl", [reply()])
        a, b = self.tmp / "one, with a comma", self.tmp / "two"
        for n, d in enumerate((a, b)):
            (d / "projects" / "-p").mkdir(parents=True)
            (d / "projects" / "-p" / "x.jsonl").write_text(json.dumps(reply(f"c{n}", "r", inp=n + 1, out=0)) + "\n", encoding="utf-8")
        os.environ["CLAUDE_CONFIG_DIR"] = str(a)
        self.assertEqual(self.run_main()[0], 0)
        self.assertEqual([r[2] for r in self.data(a / "token-world" / "page")["rows"]], [1])
        self.assertFalse((self.home / ".claude" / "token-world").exists())
        os.environ["CLAUDE_CONFIG_DIR"] = f"{b}, {self.home / '.claude'}"
        self.assertEqual(self.tokens(), 2 + 110)
        os.environ["CLAUDE_CONFIG_DIR"] = "  "
        self.assertEqual(tw.log_folders(), [self.logs])

    def test_both_default_folders_and_extra_ones(self):
        other = self.home / ".config" / "claude" / "projects"
        other.mkdir(parents=True)
        self.assertEqual(tw.log_folders([str(self.tmp), str(self.logs), str(self.tmp / "none")]), [self.logs, other, self.tmp])
        self.write("s1.jsonl", [reply()])
        code, _, err = self.run_main("--logs", str(self.tmp / "none"))
        self.assertEqual(code, 0)
        self.assertIn("No such folder", err)

    def test_windows_long_paths(self):
        asked = []
        with mock.patch.object(tw.os, "name", "nt"), mock.patch.object(tw.os, "walk", lambda top, followlinks: asked.append(top) or []):
            tw.find_logs(["C:\\Users\\me\\.claude\\projects", "\\\\server\\share"])
        self.assertEqual(asked, ["\\\\?\\C:\\Users\\me\\.claude\\projects", "\\\\server\\share"])


class Page(Base):
    def setUp(self):
        super().setUp()
        self.site = self.tmp / "skill" / "docs"
        (self.site / "fonts").mkdir(parents=True)
        for name in ("index.html", "core.js", "old.js", "fonts/a.woff2", ".nojekyll"):
            (self.site / name).write_text("<script src=core.js>" + name, encoding="utf-8")
        (self.site / "data.js").write_text("window.DATA={demo}", encoding="utf-8")
        p = mock.patch.object(tw, "SITE", self.site)
        p.start()
        self.addCleanup(p.stop)
        self.out = self.tmp / "my page"
        self.demo = tw.demo_data(sessions=3)

    def files(self):
        return sorted(p.relative_to(self.out).as_posix() for p in self.out.rglob("*") if p.is_file())

    def test_files(self):
        tw.write_page(self.out, self.demo, "tree-week")
        self.assertEqual(self.files(), [".token-world.json", "core.js", "data.js", "fonts/a.woff2", "index.html", "old.js", "open.html"])
        self.assertEqual(self.data(self.out)["names"], self.demo["names"])
        self.assertIn("index.html#tree-week", (self.out / "open.html").read_text(encoding="utf-8"))

    def test_removed_world_goes_and_other_files_stay(self):
        self.out.mkdir()
        (self.out / "mine.txt").write_text("keep")
        (self.tmp / "precious").write_text("keep")
        tw.write_page(self.out, self.demo)
        (self.site / "old.js").unlink()
        (self.site / "core.js").write_text("new version", encoding="utf-8")
        listed = json.loads((self.out / ".token-world.json").read_text())
        (self.out / ".token-world.json").write_text(json.dumps(listed + ["../precious", str(self.tmp / "precious"), 5]))
        tw.write_page(self.out, self.demo)
        self.assertFalse((self.out / "old.js").exists())
        self.assertEqual((self.out / "core.js").read_text(encoding="utf-8"), "new version")
        self.assertTrue((self.out / "mine.txt").exists() and (self.tmp / "precious").exists())

    def test_stopped_halfway_leaves_no_broken_page(self):
        real = shutil.copyfile
        for stop_at in ("core.js", "fonts/a.woff2", "index.html"):
            shutil.rmtree(str(self.out), ignore_errors=True)

            def stop(a, b):
                if a.endswith(stop_at.split("/")[-1]):
                    Path(b).write_text("half")
                    raise KeyboardInterrupt
                return real(a, b)
            with mock.patch.object(tw.shutil, "copyfile", stop), self.assertRaises(KeyboardInterrupt):
                tw.write_page(self.out, self.demo)
            self.assertNotIn("index.html", self.files())
            self.assertFalse([f for f in self.files() if f.endswith(".tmp")])
        tw.write_page(self.out, self.demo)
        before = (self.out / "data.js").read_bytes()
        with mock.patch.object(tw.os, "replace", side_effect=KeyboardInterrupt), self.assertRaises(KeyboardInterrupt):
            tw.write_page(self.out, tw.demo_data(sessions=9))
        self.assertEqual((self.out / "data.js").read_bytes(), before)

    def test_leftovers_of_a_killed_run(self):
        tw.write_page(self.out, self.demo)
        old, new = self.out / "fonts" / ".token-world-1.tmp", self.out / ".token-world-2.tmp"
        old.write_text("half")
        new.write_text("half")
        os.utime(str(old), (1e9, 1e9))
        tw.write_page(self.out, self.demo)
        self.assertEqual((old.exists(), new.exists()), (False, True))

    def test_read_only_skill_folder(self):
        for p in list(self.site.rglob("*")) + [self.site]:
            os.chmod(str(p), 0o555 if p.is_dir() else 0o444)
        self.addCleanup(lambda: [os.chmod(str(p), 0o755) for p in [self.site] + list(self.site.rglob("*"))])
        tw.write_page(self.out, self.demo)
        self.assertTrue(os.stat(str(self.out / "core.js")).st_mode & stat.S_IWUSR)
        self.assertTrue(os.stat(str(self.out / "fonts")).st_mode & stat.S_IWUSR)
        tw.write_page(self.out, self.demo)

    def test_busy_target_on_windows(self):
        tw.write_page(self.out, self.demo)
        real, tries = os.replace, []

        def busy(a, b):
            tries.append(b)
            if len(tries) < 4:
                raise PermissionError(13, "in use")
            real(a, b)
        with mock.patch.object(tw.os, "replace", busy), mock.patch.object(tw.time, "sleep"):
            tw.write_page(self.out, tw.demo_data(sessions=5))
        self.assertEqual(len(self.data(self.out)["names"]), 5)

    def test_names_cannot_break_the_page(self):
        name = "</script><script>alert(1)</script> \u2028 \u2029 \" \\ \U0001F680"
        tw.write_page(self.out, tw.shape([["2026-01-01", 0, 1, 0.0]], [name], {}))
        text = (self.out / "data.js").read_text(encoding="utf-8")
        self.assertNotIn("</", text)
        self.assertNotIn("\u2028", text)
        self.assertEqual(self.data(self.out)["names"], [name])

    def test_places_it_will_not_write(self):
        self.write("s1.jsonl", [reply()])
        with self.assertRaises(SystemExit), contextlib.redirect_stderr(io.StringIO()):
            tw.main(["--no-open", "--out", str(self.site)])
        self.assertIn("{demo}", (self.site / "data.js").read_text(encoding="utf-8"))
        self.assertEqual(self.run_main("--demo", "--out", str(self.site))[0], 0)  # how the public demo is made
        self.assertTrue(self.data(self.site)["demo"])
        self.assertFalse((self.site / "open.html").exists())
        self.out.mkdir()
        (self.out / "index.html").write_text("someone's own site")
        code, _, err = self.run_main("--out", str(self.out))
        self.assertEqual((code, (self.out / "index.html").read_text()), (1, "someone's own site"))
        self.assertIn("another index.html", err)

    def test_missing_site(self):
        shutil.rmtree(str(self.site))
        code, _, err = self.run_main("--demo")
        self.assertEqual(code, 1)
        self.assertIn("files are missing", err)


class Command(Base):
    def cli(self, *args, **env):
        r = subprocess.run([sys.executable, str(SCRIPT)] + list(args), stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=dict(os.environ, **env), timeout=120)
        return r.returncode, r.stdout, r.stderr

    def test_whole_run_on_a_windows_console(self):
        self.write("s1.jsonl", [typed("make a \U0001F680 app"), reply(), reply("m2", "r2", model="gpt-\U0001F680"), reply("m3", "r3", model="claude-opus-6")])
        code, out, err = self.cli("aquarium", "--no-open", "week", PYTHONIOENCODING="cp1252")
        self.assertEqual((code, err), (0, b""))
        text = out.decode("cp1252")
        self.assertIn("Counted as $0, no known price: gpt-", text)
        self.assertIn("not in the price table: claude-opus-6", text)
        link = [l for l in text.splitlines() if l.startswith("Page: ")][0]
        self.assertRegex(link, r"^Page: file:///\S+%20\S+/index\.html#aquarium-week$")
        self.assertNotIn("\U0001F680 app", text)  # session names stay out of the terminal
        self.assertEqual(self.data()["names"], ["Make a \U0001F680 app"])

    def test_folder_name_the_console_cannot_print(self):
        code, out, err = self.cli("--no-open", "--only", "--logs", str(self.tmp / "\U0001F680 none"), PYTHONIOENCODING="cp1252")
        self.assertEqual(code, 1, err)
        self.assertNotIn(b"Traceback", err)

    def test_unknown_words(self):
        code, _, err = self.cli("nowhere")
        self.assertEqual(code, 2)
        self.assertIn(b"nowhere", err)

    def test_every_world_has_its_file(self):
        for w in tw.WORLDS:
            self.assertTrue((SCRIPT.parent.parent / "docs" / f"{w}.js").is_file(), w)

    @unittest.skipIf(os.name == "nt", "Windows has no such permissions")
    def test_private_folder(self):
        self.write("s1.jsonl", [reply()])
        self.assertEqual(self.run_main("--demo")[0], 0)
        self.assertEqual(self.run_main()[0], 0)
        self.assertEqual(os.stat(str(self.home / ".claude" / "token-world")).st_mode & 0o077, 0)

    def test_no_network_code(self):
        text = SCRIPT.read_text(encoding="utf-8")
        for word in ("urllib", "socket", "http.client", "import requests", "subprocess"):
            self.assertFalse(word in text, word)

    def test_opening(self):
        page = self.tmp / "open.html"
        with mock.patch.object(tw.webbrowser, "open", return_value=True) as opened:
            with mock.patch.object(tw.sys, "platform", "linux"):
                if os.name != "nt":
                    self.assertFalse(tw.show(page))  # no screen
                    os.environ["DISPLAY"] = ":0"
                    self.assertTrue(tw.show(page))
            with mock.patch.object(tw.sys, "platform", "darwin"):
                if os.name != "nt":
                    self.assertTrue(tw.show(page))
        if os.name != "nt":
            self.assertEqual(opened.call_args[0][0], page.as_uri())

    def test_demo_leaves_the_history_alone(self):
        self.assertEqual(self.run_main("--demo", "city", "month")[0], 0)
        self.assertEqual([p.name for p in (self.home / ".claude" / "token-world").iterdir()], ["demo"])


if __name__ == "__main__":
    unittest.main()
