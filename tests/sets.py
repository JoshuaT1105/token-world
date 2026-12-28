"""Writes pages for made-up people with very different histories, for tests/worlds.js. python3 tests/sets.py <folder>"""
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import token_world as t

out = Path(sys.argv[1])
ODD = ["🚀🚀 Ship it 🚀", "データベースの設計を手伝って", '<b>bold</b> & "quotes" </script>', "A" * 110, "", "x", "مرحبا بالعالم",
       "Fix `useEffect` ${T.press} undefined", "Übergrößenträger für Straßenkähne", "constructor", "__proto__"]
odd = t.demo_data(60, "2026-11-01", "2026-12-23", 3, 3e8)
odd["names"] = [ODD[i % len(ODD)] or "Untitled session" for i in range(60)]
free = t.demo_data(30, "2026-12-01", "2026-12-23", 4, 2e8)
for r in free["rows"]:
    r[3] = 0
sets = {
    "demo": t.demo_data(**t.DEMO),
    "first": t.shape([["2026-12-28", 0, 41200, .21]], ["Hello world"], {"2026-12-28": 30000}),
    "two": t.shape([["2026-12-26", 0, 8100000, 6.2], ["2026-12-28", 0, 2400000, 2.0], ["2026-12-28", 1, 350000, .4], ["2026-12-28", 2, 1200, .01]],
                   ["Portfolio site", "Fix the login bug", "Quick question"], {"2026-12-26": 7000000, "2026-12-28": 2000000}),
    "heavy": t.demo_data(3200, "2025-10-02", "2026-12-23", 11, 5.5e9),
    "names": odd, "free": free,
    "newyear": t.demo_data(90, "2026-09-10", "2027-01-02", 5, 8e8),
    "gaps": t.shape([[f"2026-{m:02d}-15", m - 1, 10 ** min(m, 9), m * .1] for m in range(1, 13)], [f"Month {m}" for m in range(1, 13)], {}),
}
for name, data in sets.items():
    data.pop("demo", None)
    t.write_page(out / name, data)
print("wrote", ", ".join(sets), "to", out)
