"""
Makes the queue numbers the game uses, by running YOUR model (pubcrawl_model.py and friends).

Put this file in the Game_theory_Model_of_chalmers_Pub_crawl folder and run:
    python make_queue_table.py
It writes queue_table.js. Open it, copy everything, and paste it over the block
between "// >>> MODEL QUEUES" and "// <<< MODEL QUEUES" in the game's index.html.

What it computes (same method as "Graphing, dont run.py"):
  wait  = how many minutes someone joining the queue at that minute would wait
  queue = how many groups (of 5) are standing in the queue
averaged over N_RUNS nights, per pub, per 15-minute slot and per hour.
Closed = null.
"""
import contextlib, io, json, warnings, importlib.util, os, sys

import numpy as np
import matplotlib
matplotlib.use("Agg")   # the graphing file imports pyplot; no windows needed

N_RUNS = 200

here = os.path.dirname(os.path.abspath(__file__))
os.chdir(here); sys.path.insert(0, here)
spec = importlib.util.spec_from_file_location("graphing", os.path.join(here, "Graphing, dont run.py"))
g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
pm = g.pm
F = g.FINISH_TIME
n_pubs = len(pm.pubs)

waits = np.full((N_RUNS, n_pubs, F), np.nan)
queues = np.full((N_RUNS, n_pubs, F), np.nan)
for rep in range(N_RUNS):
    with contextlib.redirect_stdout(io.StringIO()):          # the model prints a lot
        model, data, state_log, pub_log, wait_log = g.run_once(rep)
    for pid, pub in pm.pubs.items():
        waits[rep, pid] = g.wait_if_joining(pid, pub, data, wait_log)
        q = np.array(data[pub["name"]]["queueing"], float)
        q[:pub["open"]] = np.nan
        q[min(int(pub["close"]), F):] = np.nan
        queues[rep, pid] = q
    print(f"night {rep + 1}/{N_RUNS}", end="\r")

def table(arr, width):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        t = np.nanmean(arr.reshape(N_RUNS, n_pubs, F // width, width), axis=(0, 3))
    return [[None if np.isnan(v) else round(float(v), 1) for v in row] for row in t]

out = {
    "runs": N_RUNS,
    "pubs": [p["name"] for p in pm.pubs.values()],
    "wait15": table(waits, 15),     # minutes, per 15-min slot (40 slots from 17:00)
    "queue15": table(queues, 15),   # groups of 5 in the queue, per 15-min slot
    "wait60": table(waits, 60),     # minutes, per hour (10 hours from 17:00), shown in the end table
}
with open("queue_table.js", "w", encoding="utf-8") as f:
    f.write("// >>> MODEL QUEUES (made by make_queue_table.py from the model, %d nights)\n" % N_RUNS)
    f.write("const MODEL_QUEUES = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    f.write("// <<< MODEL QUEUES\n")
print("\nWrote queue_table.js")
