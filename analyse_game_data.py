"""
Turn the Pub Crawl Night game data into parameters for pubcrawl_model.py.

Usage
-----
In the Google Sheet: File > Download > Comma-separated values (.csv), once
for the "survey" tab and once for the "par" tab. Then run

    python analyse_game_data.py survey.csv par.csv

It prints a summary and writes estimated_parameters.py, which has
`pubs`, `agent_types`, `RANDOMNESS_SCORE` and the par strategy shares in the
same format as pubcrawl_model.py, so you can paste or import them.

What is estimated, and how
--------------------------
pubs[j]["popularity"]  mean rating of pub j (0 = avoid ... 1 = legendary). Each
                       player rates 5 random pubs, so expect about 5/19 of the
                       players behind each pub's number.
pubs[j]["staying"]     how long people would stay at pub j, with each player's
                       general tendency to stay long or short removed. The model multiplies the stay time by
                       (0.5 + staying), so staying is solved from that,
                       keeping the model's current average staying score.
pop / own / RANDOMNESS_SCORE
                       conditional logit on the story's pub choices.
                       utility = b_pop*rating + b_own*ownPub - b_walk*walk.
                       In the model, score = pop*popularity + own*ownPub - walk
                       and choice = softmax(score / RANDOMNESS_SCORE), so
                       pop = b_pop/b_walk, own = b_own/b_walk,
                       RANDOMNESS_SCORE = 1/b_walk. The rating is the player's
                       own rating of that pub (what they believe about it), or
                       the crowd's mean rating if they didn't rate it.
d                      from queue decisions. A player who joined a queue with
                       estimated wait w has d > w; one who walked away has
                       d <= w. Fitted as an interval-censored normal.
arrival / leaves / stay
                       straight from the story answers (minutes after 17:00).
                       stay is the player's base stay, i.e. stay/(0.5+staying).
agent types            k-means on each player's arrival, leave time, base stay,
                       d, own-pub loyalty and popularity seeking. Each cluster
                       becomes one agent type with its own share and values.
par strategies         from what people say they did, and from the routes
                       they actually play in the Par Challenge.
"""
import json
import math
import sys

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.stats import norm

# ---- same values as the game / pubcrawl_model.py (Dec 8; keep in sync) ----
# capacities here are in people; the model divides them by 5 (groups)
PUBS = {
    0:  {"name": "Röda rummet",     "program": "A",    "capacity": 40,  "open": 120, "close": 600, "popularity": 0.7, "staying": 0.1},
    1:  {"name": "Sigurd",          "program": "V",    "capacity": 50,  "open": 120, "close": 600, "popularity": 0.7, "staying": 0.5},
    2:  {"name": "Focus",           "program": "F",    "capacity": 110, "open": 0,   "close": 360, "popularity": 0.4, "staying": 0.5},
    3:  {"name": "12:an",           "program": "H",    "capacity": 90,  "open": 0,   "close": 360, "popularity": 0.65, "staying": 0.6},
    4:  {"name": "Golden-I",        "program": "I",    "capacity": 80,  "open": 120, "close": 600, "popularity": 0.65, "staying": 0.5},
    5:  {"name": "Kaos",            "program": "KfKb", "capacity": 50,  "open": 120, "close": 480, "popularity": 0.65, "staying": 0.4},
    6:  {"name": "Kajsabaren",      "program": "E",    "capacity": 85,  "open": 13,  "close": 480, "popularity": 0.6, "staying": 0.7},
    7:  {"name": "Hubben 2.2",      "program": "IT",   "capacity": 75,  "open": 31,  "close": 540, "popularity": 0.5, "staying": 0.7},
    8:  {"name": "Häks",            "program": "K",    "capacity": 50,  "open": 120, "close": 480, "popularity": 0.7, "staying": 0.3},
    9:  {"name": "GD Foajén",       "program": "M",    "capacity": 60,  "open": 120, "close": 600, "popularity": 0.1, "staying": 0.6},
    10: {"name": "Basen",           "program": "D",    "capacity": 70,  "open": 120, "close": 480, "popularity": 0.7, "staying": 0.9},
    11: {"name": "Zaloonen",        "program": "Z",    "capacity": 70,  "open": 120, "close": 480, "popularity": 0.85, "staying": 0.7},
    12: {"name": "Järnvägsvagnen",  "program": "TD",   "capacity": 75,  "open": 60,  "close": 480, "popularity": 0.85, "staying": 0.1},
    13: {"name": "Globala Punkten", "program": "GS",   "capacity": 70,  "open": 120, "close": 480, "popularity": 0.8, "staying": 0.5},
    14: {"name": "Wijkanders",      "program": None,   "capacity": 150, "open": 0,   "close": 300, "popularity": 0.3, "staying": 0.4},
    15: {"name": "Gasquen",         "program": None,   "capacity": 350, "open": 180, "close": 480, "popularity": 0.5, "staying": 0.6},
    16: {"name": "JA Pripps",       "program": None,   "capacity": 150, "open": 0,   "close": 480, "popularity": 0.3, "staying": 0.7},
    17: {"name": "Rotary",          "program": None,   "capacity": 50,  "open": 0,   "close": 420, "popularity": 0.1, "staying": 0.5},
    18: {"name": "Café Bulten",     "program": None,   "capacity": 90,  "open": 60,  "close": 480, "popularity": 0.9, "staying": 0.5},
}
WALK = np.array([
    [0,0,7,27,9,9,8,8,9,5,7,8,1,8,9,3,3,12,7], [0,0,7,27,9,9,8,8,9,5,7,8,1,8,9,3,3,12,7],
    [7,7,0,26,4,2,6,5,2,3,6,6,5,4,3,6,5,9,4], [27,27,26,0,27,27,29,30,27,27,30,30,26,26,27,26,25,34,29],
    [9,9,4,27,0,2,9,9,2,7,10,9,8,8,1,8,8,10,8], [9,9,2,27,2,0,7,7,0,5,8,8,7,6,1,7,7,10,6],
    [8,8,6,29,9,7,0,0,7,4,2,1,6,7,9,6,5,9,1], [8,8,5,30,9,7,0,0,7,4,2,1,6,8,8,6,6,9,1],
    [9,9,2,27,2,0,7,7,0,5,8,7,7,6,1,7,7,9,6], [5,5,3,27,7,5,4,4,5,0,4,4,3,4,6,3,3,8,3],
    [7,7,6,30,10,8,2,2,8,4,0,4,6,8,9,6,6,11,3], [8,8,6,30,9,8,1,1,7,4,4,0,7,8,9,7,6,7,2],
    [1,1,5,26,8,7,6,6,7,3,6,7,0,7,8,1,1,10,5], [8,8,4,26,8,6,7,8,6,4,8,8,7,0,7,7,6,12,7],
    [9,9,3,27,1,1,9,8,1,6,9,9,8,7,0,8,7,10,7], [3,3,6,26,8,7,6,6,7,3,6,7,1,7,8,0,2,10,5],
    [3,3,5,25,8,7,5,6,7,3,6,6,1,6,7,2,0,10,5], [12,12,9,34,10,10,9,9,9,8,11,7,10,12,10,10,10,0,8],
    [7,7,4,29,8,6,1,1,6,3,3,2,5,7,7,5,5,8,0]])
PAR_MIN_STAY = 15
N_TYPES = 4          # number of agent types to find; the calibrated model has 4
NP = len(PUBS)
NAMES = [PUBS[j]["name"] for j in range(NP)]


def own_pub(programme):
    for j in range(NP):
        if PUBS[j]["program"] == programme:
            return j
    return -1


def as_bool(x):
    return str(x).strip().lower() in ("true", "1", "yes")


# ---- pubs ---------------------------------------------------------------------
def pub_scores(sv):
    pop = sv[[f"pop_{n}" for n in NAMES]].astype(float).to_numpy()
    stay = sv[[f"stay_{n}" for n in NAMES]].astype(float).to_numpy()
    been = sv[[f"been_{n}" for n in NAMES]].fillna(0).astype(float).to_numpy()
    popularity = np.nanmean(pop, axis=0)
    pop_been = np.array([np.nanmean(pop[been[:, j] == 1, j]) if (been[:, j] == 1).any() else np.nan for j in range(NP)])
    # Each player rates only 5 random pubs, so separate "this player stays long
    # everywhere" from "this pub keeps people long": log(stay_ij) = u_i + v_j
    # (two-way fixed effects, fitted by alternating means on the rated cells).
    L = np.log(np.where(stay > 0, stay, np.nan))
    u = np.nanmean(L, axis=1); v = np.zeros(NP)
    for _ in range(200):
        v = np.nanmean(L - u[:, None], axis=0); v = np.where(np.isnan(v), 0, v); v -= v.mean()
        u = np.nanmean(L - v[None, :], axis=1)
    r = np.exp(v) / np.exp(v).mean()
    s_bar = np.mean([PUBS[j]["staying"] for j in range(NP)])
    staying = np.clip(r * (0.5 + s_bar) - 0.5, 0, 1)
    return popularity, pop_been, staying, stay, pop


# ---- choices: conditional logit ----------------------------------------------
def choice_rows(sv, ratings):
    """One entry per decision: (player index, X matrix of options, chosen position)."""
    out = []
    for i, row in enumerate(sv.itertuples(index=False)):
        own = own_pub(getattr(row, "programme"))
        for c in json.loads(getattr(row, "choices_json") or "[]"):
            opts = c["options"]
            if len(opts) < 2 or c["chosen"] not in opts:
                continue
            X = np.array([[ratings[i, j] if not np.isnan(ratings[i, j]) else 0.5,
                           1.0 if j == own else 0.0,
                           float(WALK[c["from"], j])] for j in opts])
            out.append((i, X, opts.index(c["chosen"])))
    return out


def fit_logit(rows):
    """Returns pop, own, RANDOMNESS_SCORE and standard errors (delta method)."""
    if len(rows) < 5:
        return None

    def nll(b):
        bp, bo, bw = b
        s = 0.0
        for _, X, k in rows:
            v = bp * X[:, 0] + bo * X[:, 1] - bw * X[:, 2]
            v = v - v.max()
            s -= v[k] - math.log(np.exp(v).sum())
        return s + 1e-4 * (b @ b)   # tiny ridge keeps it finite if someone never walks far

    res = minimize(nll, np.array([1.0, 1.0, 0.3]), method="BFGS")
    bp, bo, bw = res.x
    cov = res.hess_inv if hasattr(res, "hess_inv") else np.eye(3)
    se = np.sqrt(np.clip(np.diag(cov), 0, None))
    bw_safe = max(bw, 1e-3)
    return {"pop": bp / bw_safe, "own": bo / bw_safe, "tau": 1 / bw_safe,
            "b": res.x, "se_b": se, "n": len(rows), "loglik": -res.fun}


# ---- queue patience d -------------------------------------------------------
def d_interval(row):
    """(lo, hi): d > lo (largest wait accepted) and d <= hi (smallest wait refused)."""
    lo, hi = -np.inf, np.inf
    for q in json.loads(row or "[]"):
        if q.get("est", 0) <= 0:
            continue
        if q["joined"]:
            lo = max(lo, q["est"])
        else:
            hi = min(hi, q["est"])
    if lo >= hi:             # inconsistent answers: keep the range they span
        lo, hi = hi, lo
    return lo, hi


def fit_censored_normal(intervals):
    iv = [(lo, hi) for lo, hi in intervals if not (np.isinf(lo) and np.isinf(hi))]
    if len(iv) < 3:
        return float("nan"), float("nan")
    lo = np.array([a for a, _ in iv]); hi = np.array([b for _, b in iv])

    def nll(p):
        mu, ls = p; sd = math.exp(ls)
        pr = norm.cdf((hi - mu) / sd) - norm.cdf((lo - mu) / sd)
        return -np.sum(np.log(np.clip(pr, 1e-12, None)))

    mids = [((a if np.isfinite(a) else b / 2) + (b if np.isfinite(b) else a * 1.5)) / 2 for a, b in iv]
    res = minimize(nll, [np.mean(mids), math.log(max(np.std(mids), 5))], method="Nelder-Mead")
    return float(res.x[0]), float(math.exp(res.x[1]))


def d_point(lo, hi):
    if np.isfinite(lo) and np.isfinite(hi):
        return (lo + hi) / 2
    if np.isfinite(lo):
        return lo * 1.5          # never refused: patient, at least lo
    if np.isfinite(hi):
        return hi / 2            # never joined: impatient, below hi
    return np.nan


# ---- agent types ----------------------------------------------------------------
def kmeans(X, k, seed=0, iters=100):
    rng = np.random.default_rng(seed)
    best = None
    for _ in range(20):
        C = X[rng.choice(len(X), k, replace=False)]
        for _ in range(iters):
            lab = np.argmin(((X[:, None, :] - C[None]) ** 2).sum(-1), axis=1)
            C2 = np.array([X[lab == c].mean(0) if (lab == c).any() else C[c] for c in range(k)])
            if np.allclose(C, C2):
                break
            C = C2
        sse = ((X - C[lab]) ** 2).sum()
        if best is None or sse < best[0]:
            best = (sse, lab)
    return best[1]


def player_features(sv, ratings, staying):
    feats = []
    for i, row in enumerate(sv.itertuples(index=False)):
        own = own_pub(row.programme)
        ch = json.loads(row.choices_json or "[]")
        own_avail = [c for c in ch if own in c["options"]]
        loyalty = np.mean([c["chosen"] == own for c in own_avail]) if own_avail else np.nan
        pop_seek = np.mean([ratings[i, c["chosen"]] - np.nanmean([ratings[i, j] for j in c["options"]]) for c in ch]) if ch else np.nan
        stays = json.loads(row.stays_json or "[]")
        base = [s["min"] / (0.5 + staying[s["pub"]]) for s in stays if not s.get("until_close")]
        feats.append({"base_stay_story": np.mean(base) if base else np.nan, "loyalty": loyalty, "pop_seek": pop_seek})
    return pd.DataFrame(feats)


def main(survey_csv, par_csv=None):
    sv = pd.read_csv(survey_csv)
    sv = sv[sv["choices_json"].notna()].reset_index(drop=True)
    print(f"Survey rows: {len(sv)}")
    popularity, pop_been, staying, stay_mat, ratings = pub_scores(sv)
    n_rated = np.sum(~np.isnan(ratings), axis=0)
    # unrated pubs: use the crowd's mean rating of that pub as the player's belief
    ratings = np.where(np.isnan(ratings), popularity[None, :], ratings)

    print("\n== Pubs ==")
    print(f"{'pub':18s} {'ratings':>7s} {'popularity':>10s} {'(been)':>7s} {'model':>6s} {'staying':>8s} {'model':>6s}")
    for j in range(NP):
        print(f"{NAMES[j]:18s} {n_rated[j]:7d} {popularity[j]:10.2f} {pop_been[j]:7.2f} {PUBS[j]['popularity']:6.2f} {staying[j]:8.2f} {PUBS[j]['staying']:6.1f}")

    # per-player quantities
    base_swipe = np.nanmean(stay_mat / (0.5 + staying[None, :]), axis=1)
    f = player_features(sv, ratings, staying)
    sv["base_stay"] = np.where(f["base_stay_story"].notna(), (f["base_stay_story"] + base_swipe) / 2, base_swipe)
    sv["loyalty"] = f["loyalty"]; sv["pop_seek"] = f["pop_seek"]
    iv = [d_interval(q) for q in sv["queues_json"]]
    sv["d_lo"] = [a for a, _ in iv]; sv["d_hi"] = [b for _, b in iv]
    sv["d_point"] = [d_point(a, b) for a, b in iv]

    rows_all = choice_rows(sv, ratings)
    pooled = fit_logit(rows_all)
    print("\n== Choice model (all players) ==")
    if pooled:
        print(f"decisions: {pooled['n']}   pop = {pooled['pop']:.2f}   own = {pooled['own']:.2f}   RANDOMNESS_SCORE = {pooled['tau']:.2f}")
        print(f"raw logit betas (pop, own, walk): {np.round(pooled['b'], 3)}")
        if pooled["b"][2] <= 0 or pooled["n"] < 50:
            print("WARNING: too few decisions for a reliable fit (aim for 50+ players). Treat these numbers as noise for now.")
    else:
        print("Not enough decisions yet (need 5+). Using NaN for pop/own.")
        pooled = {"pop": float("nan"), "own": float("nan"), "tau": float("nan"), "n": 0}

    # agent types
    cols = ["arrival_min", "leave_min", "base_stay", "d_point", "loyalty", "pop_seek"]
    X = sv[cols].astype(float).to_numpy()
    X = np.where(np.isnan(X), np.nanmean(X, axis=0), X)
    sdv = X.std(0); sdv[sdv == 0] = 1
    Z = (X - X.mean(0)) / sdv
    k = min(N_TYPES, max(1, len(sv) // 5))
    lab = kmeans(Z, k) if k > 1 else np.zeros(len(sv), int)
    sv["type"] = lab

    agent_types = {}
    print(f"\n== Agent types (k = {k}) ==")
    for c in range(k):
        g = sv[sv["type"] == c]
        fit = fit_logit([r for r in rows_all if lab[r[0]] == c]) or pooled
        d_mu, d_sd = fit_censored_normal(list(zip(g["d_lo"], g["d_hi"])))
        if np.isnan(d_mu):
            d_mu, d_sd = np.nanmean(g["d_point"]), np.nanstd(g["d_point"])
        name = f"type {c + 1}"
        agent_types[name] = {
            "pop_average": round(fit["pop"], 2), "pop_std": round(abs(fit["pop"]) * 0.2, 2),
            "own_average": round(fit["own"], 2), "own_std": round(abs(fit["own"]) * 0.2, 2),
            "d_average": round(d_mu, 1), "d_std": round(d_sd, 1),
            "arrival_average": round(g["arrival_min"].mean(), 1), "arrival_std": round(g["arrival_min"].std(ddof=0), 1),
            "leaves_average": round(g["leave_min"].mean(), 1), "leaves_std": round(g["leave_min"].std(ddof=0), 1),
            "stay_average": round(g["base_stay"].mean(), 1), "stay_std": round(g["base_stay"].std(ddof=0), 1),
            "share": round(len(g) / len(sv), 3),
        }
        crawls = pd.to_numeric(g["crawls"], errors="coerce").mean()
        print(f"{name}: {len(g)} players, {len(g)/len(sv):.0%}, mean crawls attended {crawls:.1f}, "
              f"arrive {g['arrival_min'].mean():.0f}, leave {g['leave_min'].mean():.0f}, base stay {g['base_stay'].mean():.0f}, "
              f"d {d_mu:.0f}, loyalty {g['loyalty'].mean():.2f}, pop {fit['pop']:.1f}, own {fit['own']:.1f}")
    print("(pop_std and own_std are set to 20% of the mean: 6 choices per person cannot tell them apart)")

    # par
    par_out = {}
    tried = sv[sv["par_before"].isin(["failed", "done"])]
    print("\n== Par: what people say ==")
    print(f"tried par: {len(tried)}/{len(sv)} ({len(tried)/len(sv):.0%}), made it: {(sv['par_before'] == 'done').sum()}")
    said = tried["par_strategy"].value_counts(normalize=True)
    print(said.round(2).to_string())
    par_out["said_share_tried_par"] = round(len(tried) / len(sv), 3)
    par_out["said_strategy_shares"] = {k: round(v, 3) for k, v in said.items()}
    if par_csv:
        par_out.update(analyse_par(pd.read_csv(par_csv)))

    write_params(popularity, staying, agent_types, pooled, par_out)


def strategy_picks(t, here, visited):
    """Which pubs each rule-based par strategy would choose here (ties count)."""
    cand = [j for j in range(NP) if j not in visited and t + WALK[here, j] + PAR_MIN_STAY <= PUBS[j]["close"]]
    if not cand:
        return {}, cand
    w = {j: WALK[here, j] for j in cand}
    open_c = [j for j in cand if PUBS[j]["open"] <= t + w[j]]
    pool = open_c or cand
    best = lambda key, xs: [j for j in xs if key(j) == min(key(x) for x in xs)]
    closing = best(lambda j: (PUBS[j]["close"], PUBS[j]["popularity"]), open_c) if open_c else best(lambda j: PUBS[j]["open"], cand)
    return {"nearest": best(lambda j: w[j], cand),
            "closing": closing,
            "leastpop": best(lambda j: PUBS[j]["popularity"], pool),
            "mostpop": best(lambda j: -PUBS[j]["popularity"], pool)}, cand


def analyse_par(pr):
    print(f"\n== Par Challenge: {len(pr)} runs by {pr['nickname'].nunique()} players ==")
    res = []
    for row in pr.itertuples(index=False):
        log = json.loads(row.log_json or "[]")
        visited, here, hits, n, joins = set(), None, {}, 0, []
        for e in log:
            if e["e"] == "start":
                here = e["pub"]
            elif e["e"] == "go":
                picks, cand = strategy_picks(e["t"], e["from"], visited)
                if len(cand) > 1:
                    n += 1
                    for s, ps in picks.items():
                        hits[s] = hits.get(s, 0) + (e["to"] in ps)
                    hits["random (chance)"] = hits.get("random (chance)", 0) + 1 / len(cand)
                here = e["to"]
            elif e["e"] == "arrive" and e.get("est", 0) > 0:
                joins.append((e["est"], e["joined"]))
            elif e["e"] == "out":
                visited.add(e["pub"])
        rates = {s: h / n for s, h in hits.items()} if n else {}
        rule = {s: r for s, r in rates.items() if s != "random (chance)"}
        best = max(rule, key=rule.get) if rule else "none"
        label = best if rule and rule[best] >= 0.5 and rule[best] > rates.get("random (chance)", 0) * 1.5 else "own mix"
        lo = max([w for w, j in joins if j], default=-np.inf); hi = min([w for w, j in joins if not j], default=np.inf)
        res.append({"nick": row.nickname, "label": label, "finished": as_bool(row.finished), "visited": row.visited,
                    "finish": row.finish_min, "d_lo": lo, "d_hi": hi, **{f"match_{s}": r for s, r in rates.items()}})
    df = pd.DataFrame(res)
    if df.empty:
        return {}
    shares = df["label"].value_counts(normalize=True)
    print("Strategy that best matches each run (>= 50% of decisions):")
    for s, v in shares.items():
        g = df[df["label"] == s]
        print(f"  {s:10s} {v:5.0%}  runs {len(g):3d}  finished {g['finished'].mean():.0%}  "
              f"mean pubs {g['visited'].mean():.1f}  best finish {pd.to_numeric(g['finish'], errors='coerce').min()}")
    print("Mean match rates:", {c[6:]: round(float(df[c].mean()), 2) for c in df.columns if c.startswith("match_")})
    d_mu, d_sd = fit_censored_normal(list(zip(df["d_lo"], df["d_hi"])))
    print(f"Par walkers' queue patience d: {d_mu:.0f} ± {d_sd:.0f} min")
    return {"played_strategy_shares": {k: round(v, 3) for k, v in shares.items()},
            "par_d_average": round(d_mu, 1) if not np.isnan(d_mu) else None,
            "par_d_std": round(d_sd, 1) if not np.isnan(d_sd) else None,
            "finish_rate": round(df["finished"].mean(), 3)}


def write_params(popularity, staying, agent_types, pooled, par_out):
    pubs = {j: {**PUBS[j], "popularity": round(float(popularity[j]), 2), "staying": round(float(staying[j]), 2)} for j in range(NP)}
    with open("estimated_parameters.py", "w", encoding="utf-8") as fh:
        fh.write("# Generated by analyse_game_data.py from the Pub Crawl Night game\n\n")
        fh.write(f"RANDOMNESS_SCORE = {round(pooled['tau'], 2) if pooled['n'] else 'None'}\n\n")
        fh.write("agent_types = " + json.dumps(agent_types, indent=4, ensure_ascii=False).replace("NaN", "None") + "\n\n")
        fh.write("pubs = {\n" + "".join(f"    {j}: {json.dumps(p, ensure_ascii=False).replace('null', 'None')},\n" for j, p in pubs.items()) + "}\n\n")
        fh.write("par = " + json.dumps(par_out, indent=4, ensure_ascii=False).replace("null", "None").replace("NaN", "None") + "\n")
    print("\nWrote estimated_parameters.py")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
