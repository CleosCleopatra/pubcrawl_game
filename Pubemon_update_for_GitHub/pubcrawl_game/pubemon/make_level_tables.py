"""
Runs YOUR pub crawl model once per Pubémon level and writes the queue numbers each level uses.

Put this file in the Game_theory_Model_of_chalmers_Pub_crawl folder and run:
    python make_level_tables.py            (200 nights per level)
    python make_level_tables.py 20         (quicker test: 20 nights per level)
It writes level_tables.js. Paste it over the block between "// >>> LEVEL QUEUES" and
"// <<< LEVEL QUEUES" in pubemon/levels.js (or send it to Claude).

Level 1 is today's crawl and uses the normal queue table (make_queue_table.py).
Levels 2-4 are the crawls from the old pub lists. They start at 15:00, because some
pubs (Café C, 11:an/12:an, J.A. Pripps, Wijkanders) open then.
Nothing in the model files is changed: this script swaps the pubs, walking times
and crowd settings in from the outside, the same way the graphing file runs the model.
"""
import contextlib, io, json, sys, os, random, warnings, copy, importlib.util
import numpy as np
import matplotlib
matplotlib.use("Agg")

N_RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 200
here = os.path.dirname(os.path.abspath(__file__)); os.chdir(here); sys.path.insert(0, here)
import pubcrawl_model as pm
import model_class as mc
import rules_class as rc
spec = importlib.util.spec_from_file_location("graphing", os.path.join(here, "Graphing, dont run.py"))
g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)

BASE = {p["name"]: p for p in pm.pubs.values()}
NAMES = list(BASE)
W0 = np.array(pm.walktimes)
idx = {n: i for i, n in enumerate(NAMES)}
def walk(a, b):   # walking minutes between two pubs, by name (Café C and the Ölhall are new)
    if a == b: return 0
    alias = {"Café C": ("12:an", 2), "J.A. Pripps Ölhall": ("JA Pripps", 1)}
    if a in alias and b in alias: return walk(alias[a][0], alias[b][0]) + alias[a][1] + alias[b][1]
    if a in alias: return 2 if alias[a][0] == b and a == "Café C" else (1 if alias[a][0] == b else walk(alias[a][0], b) + alias[a][1])
    if b in alias: return walk(b, a)
    return int(W0[idx[a], idx[b]])
NEW = {"Café C": {"program": None, "capacity": BASE["12:an"]["capacity"], "popularity": 0.3, "staying": 0.3},
       "J.A. Pripps Ölhall": {"program": None, "capacity": np.floor(250/5), "popularity": BASE["JA Pripps"]["popularity"], "staying": 0.3}}
h = lambda hh, mm=0: (hh - 15)*60 + mm if hh >= 15 else (hh + 24 - 15)*60 + mm   # clock -> minutes after 15:00
LIST_2023 = {"Café Bulten": (h(18), h(1)), "Gasquen": (h(20), h(1)), "Röda rummet": (h(19), h(3)), "Golden-I": (h(19), h(3)),
  "Häks": (h(19), h(1)), "Järnvägsvagnen": (h(18), h(1)), "JA Pripps": (h(15), h(1)), "Café C": (h(15), h(19, 30)),
  "Sigurd": (h(19), h(3)), "Focus": (h(19), h(3)), "Kaos": (h(19), h(1)), "Zaloonen": (h(19), h(1)), "Wijkanders": (h(15), h(22)),
  "Kajsabaren": (h(17), h(1)), "Basen": (h(19), h(1)), "Hubben 2.2": (h(17), h(2)), "GD Foajén": (h(19), h(3)), "12:an": (h(15), h(19, 30))}
LIST_2020 = dict(LIST_2023, **{"Café C": (h(15), h(19)), "12:an": (h(15), h(20)), "GD Foajén": (h(19), h(1))})
LIST_2025 = dict(LIST_2023, **{"Café C": (h(15), h(18, 30)), "12:an": (h(15), h(19)), "J.A. Pripps Ölhall": (h(15), h(1)),
  "Globala Punkten": (h(19), h(1)), "Rotary": (h(18), h(0))})
LEVELS = {
  2: {"name": "2023 LP1 (Covid)", "pubs": LIST_2023, "agents": 200, "par": 0.08, "cap": 0.6, "shares": None},
  3: {"name": "2020", "pubs": LIST_2020, "agents": 300, "par": 0.08, "cap": 1.0, "shares": None},
  4: {"name": "2025 LP1 (Nollan)", "pubs": LIST_2025, "agents": 400, "par": 0.04, "cap": 1.0,
      "shares": {"First timers": 0.33, "Popular": 0.22, "Loyalists": 0.20, "Balanced": 0.25}},
}
FINISH = 12*60   # 15:00 -> 03:00

def setup(L):
    names = list(L["pubs"])
    pubs = {}
    for i, n in enumerate(names):
        base = copy.deepcopy(BASE.get(n) or NEW[n]); base["name"] = n
        base["open"], base["close"] = L["pubs"][n]
        base["capacity"] = max(1, np.floor(base["capacity"]*L["cap"]))
        pubs[i] = base
    wt = np.array([[walk(a, b) for b in names] for a in names], dtype=int)
    types = copy.deepcopy(pm.agent_types)
    for t in types.values():          # same clock times as today's crawl: people still arrive around 17-18:30
        t["arrival_average"] += 120; t["leaves_average"] += 120
    if L["shares"]:
        for k, v in L["shares"].items(): types[k]["share"] = v
    # par agents: their hand-made routes are for today's 19 pubs, so here they take the pubs in closing-time order
    order = sorted(range(len(names)), key=lambda i: (pubs[i]["close"], pubs[i]["open"]))
    def route(self, agent, pubs_list):
        done = set(agent.get_pubs_so_far())
        if agent.get_state()[0] != 1: return False
        for i in order:
            if i not in done: return [pubs_list[i], self.rule_always_enter_queue]
        return False
    rc.Rules.rule_level_order = route
    rc.Rules.randomize_rules = lambda self: [self.rule_level_order]
    mc.NUM_AGENTS = L["agents"]; pm.NUM_AGENTS = L["agents"]; mc.FRACTION_PAR_GOERS = L["par"]
    mc.walktimes = wt   # the model builds its pubs from this module-level table
    return names, pubs, wt, types

out = {}
for lv, L in LEVELS.items():
    names, pubs, wt, types = setup(L)
    pm.pubs = pubs; g.pm.pubs = pubs
    n = len(names); F = FINISH; g.FINISH_TIME = F
    waits = np.full((N_RUNS, n, F), np.nan); queues = np.full((N_RUNS, n, F), np.nan)
    for rep in range(N_RUNS):
        random.seed(1000*lv + rep); rng = np.random.default_rng(seed=1000*lv + rep)
        with contextlib.redirect_stdout(io.StringIO()):
            model = mc.Model(1, F, L["agents"], pm.sections, types, wt, pubs, rng)
            data, _, _, state_log, pub_log, wait_log = model.run(rng)
        for pid, pub in pubs.items():
            waits[rep, pid] = g.wait_if_joining(pid, pub, data, wait_log)
            q = np.array(data[pub["name"]]["queueing"], float); q[:pub["open"]] = np.nan; q[min(int(pub["close"]), F):] = np.nan
            queues[rep, pid] = q
        print(f"level {lv}: night {rep + 1}/{N_RUNS}", end="\r", flush=True)
    def table(arr, width):
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            t = np.nanmean(arr.reshape(N_RUNS, n, F // width, width), axis=(0, 3))
        return [[None if np.isnan(v) else round(float(v), 1) for v in row] for row in t]
    out[lv] = {"runs": N_RUNS, "name": L["name"], "start": 15*60, "pubs": names,
               "hours": [[pubs[i]["open"], pubs[i]["close"]] for i in range(n)],
               "capacity": [int(pubs[i]["capacity"]) for i in range(n)], "popularity": [float(pubs[i]["popularity"]) for i in range(n)],
               "walk": wt.tolist(), "wait15": table(waits, 15), "queue15": table(queues, 15), "wait60": table(waits, 60)}
    print(f"\nlevel {lv} done")
with open("level_tables.js", "w", encoding="utf-8") as f:
    f.write("// >>> LEVEL QUEUES (made by make_level_tables.py from the model, %d nights per level)\n" % N_RUNS)
    f.write("const LEVEL_QUEUES = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    f.write("// <<< LEVEL QUEUES\n")
print("Wrote level_tables.js")
