"""
Queue waiting-time table: for each pub and each hour of the night, how long
an agent who joined the queue at that point would have had to wait.

Self-contained: it runs the model from the outside and does not change
pubcrawl_model.py. Delete this file to remove the graph entirely.

Run:   python "Graphing, dont run.py"

How the waiting time is found (for one run, one pub, one minute t):
  - The pub is closed               -> no value (grey).
  - Nobody queues and there is room -> 0 minutes (white).
  - Otherwise the newcomer stands behind the q people already queueing, so they
    get in at the (q+1)-th admission from the queue after minute t (the queue
    is first come, first served), or earlier if the queue empties and a spot
    is free. If neither happens before the pub closes, the wait is counted as
    the time left until closing.
Each cell is the average over the open minutes of that hour and over N_RUNS runs.


It also prints the fraction of Par agents that visited every pub before the
pubs closed, and, for every pub a Par agent missed, why it was missed.
"""
import contextlib
import io
import random
import warnings

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

import sys
from pathlib import Path

# pubcrawl_model.py lives in a sibling repo; add that folder to the import path
MODEL_DIR = Path(__file__).resolve().parent.parent / "Game_theory_Model_of_chalmers_Pub_crawl"
sys.path.insert(0, str(MODEL_DIR))
# model_class.py loads "./walktimes.csv", so import from inside the model folder
with contextlib.chdir(MODEL_DIR):
    import pubcrawl_model as pm

N_RUNS = 10
FINISH_TIME = 10 * 60          # minutes after 17:00, same as pubcrawl_model.py
START_HOUR = 17


def run_once(rep):
    """One night of the model. Returns the model, the per-pub data, the
    per-minute state and pub logs of every agent, and the wait log."""
    random.seed(42 + rep)
    rng = np.random.default_rng(seed=42 + rep)
    model = pm.Model(1, FINISH_TIME, pm.NUM_AGENTS, pm.sections, pm.agent_types,
                     pm.walktimes, pm.pubs, rng)
    data, _, _, state_log, pub_log, waits = model.run(rng)
    return model, data, state_log, pub_log, waits


def clock(minute):
    """Minutes after 17:00 -> 'HH:MM'."""
    minute = int(minute)
    return f"{(START_HOUR + minute // 60) % 24:02d}:{minute % 60:02d}"


def route_name(agent):
    """Name of the last rule in the agent's rule list (its pub order)."""
    return getattr(agent.rules[-1], "__name__", "unknown route")


def why_missed(agent, i, pub_id, state_log, pub_log):
    """Why Par agent number i never got into pub pub_id.
    Uses the per-minute logs (state 2 walking, 3 queueing, 4 inside)."""
    states = state_log[:, i]
    at_pub = pub_log[:, i] == pub_id
    pub = pm.pubs[pub_id]
    close = pub["close"]

    queued = np.where(at_pub & (states == 3))[0]
    if queued.size:
        if queued[-1] >= close - 1:
            return f"was in the queue at {pub['name']} when it closed at {clock(close)}"
        return f"left the queue at {pub['name']} at {clock(queued[-1] + 1)} without getting in"

    walked = np.where(at_pub & (states == 2))[0]
    if walked.size:
        last = walked[-1]
        if last + 1 >= close:
            return f"walked to {pub['name']} but it had closed at {clock(close)}"
        return f"walked to {pub['name']} but did not queue (pub not open yet?)"

    # Never logged at this pub. agent.position is the last pub the agent set
    # out for (update_state(2, pub) sets it), so that is where it ended up stuck.
    # Retrying a closed pub takes 0 minutes and ends in state 1 within the same
    # step, so such retries never show up in the logs: use position instead.
    stuck_id = agent.position.get_index()
    stuck = pm.pubs[stuck_id]
    stuck_closed = stuck["close"] <= FINISH_TIME - 1
    if stuck_id == pub_id:
        if stuck_closed:
            return f"{pub['name']} had closed at {clock(close)} before the agent got there"
        return f"night ended while the agent was on its way to {pub['name']}"
    if agent.visited_pubs[stuck_id]:
        return (f"never got there: the route stopped giving new pubs, so the agent "
                f"kept going back to {stuck['name']} (already visited)")
    if stuck_closed:
        return (f"never got there: stuck before it on {stuck['name']}, "
                f"which closed at {clock(stuck['close'])}")
    return f"never got there: night ended while the agent was still before it in the route"


def first_visit_times(i, state_log, pub_log):
    """Sorted minutes at which agent i first got inside each pub it visited.
    Element k is when it reached its (k+1)-th pub."""
    inside = np.where(state_log[:, i] == 4)[0]
    first = {}
    for t in inside:
        first.setdefault(int(pub_log[t, i]), int(t))
    return np.sort(list(first.values()))


def par_progress(model, state_log, pub_log):
    """For one run: list of (route, first-visit times) for every Par agent."""
    return [(route_name(agent), first_visit_times(i, state_log, pub_log))
            for i, agent in enumerate(model.agents)
            if isinstance(agent, pm.Par_agents)]


def plot_par_progress(progress):
    """How quickly Par agents get through the pubs, one line per route."""
    n_pubs = len(pm.pubs)
    minutes = np.arange(FINISH_TIME)
    routes = sorted({route for route, _ in progress})

    fig, (ax_pubs, ax_done) = plt.subplots(1, 2, figsize=(15, 6), sharex=True)
    for k, route in enumerate(routes):
        times = [t for r, t in progress if r == route]
        color = plt.cm.tab10(k)
        # Pubs visited so far, at each minute, for every agent on this route
        counts = np.array([np.searchsorted(t, minutes, side="right") for t in times])
        ax_pubs.plot(minutes, counts.mean(axis=0), color=color,
                     label=f"{route} ({len(times)} agents)")
        ax_pubs.fill_between(minutes, counts.min(axis=0), counts.max(axis=0),
                             color=color, alpha=0.12, linewidth=0)
        # Share of agents on this route that have been to every pub
        ax_done.plot(minutes, 100 * (counts >= n_pubs).mean(axis=0), color=color,
                     label=route)

        finished = [t[-1] for t in times if len(t) >= n_pubs]
        if finished:
            print(f"  [{route}] {len(finished)}/{len(times)} finished, median at "
                  f"{clock(np.median(finished))}, fastest at {clock(min(finished))}")
        else:
            print(f"  [{route}] 0/{len(times)} finished")

    ax_pubs.axhline(n_pubs, color="grey", linestyle="--", linewidth=1)
    ax_pubs.set_ylabel("pubs visited so far")
    ax_pubs.set_title("Average pubs visited (band: fewest to most)")
    ax_pubs.legend(loc="upper left", fontsize=8)
    ax_done.set_ylabel("% of agents that have visited all pubs")
    ax_done.set_ylim(0, 100)
    ax_done.set_title("Par agents finished")
    ax_done.legend(loc="upper left", fontsize=8)

    hour_ticks = np.arange(0, FINISH_TIME + 1, 60)
    for ax in (ax_pubs, ax_done):
        ax.set_xticks(hour_ticks, [clock(t) for t in hour_ticks])
        ax.set_xlabel("time of night")
        ax.grid(alpha=0.3)
    fig.suptitle(f"How quickly Par agents finish their route ({N_RUNS} runs)")
    fig.tight_layout()


def par_agent_report(model, state_log, pub_log):
    """For one run: (number of Par agents, number that visited every pub,
    list of (route, reason) for every pub a Par agent missed)."""
    n_pubs = len(pm.pubs)
    n_par, n_all, missed = 0, 0, []
    for i, agent in enumerate(model.agents):
        if not isinstance(agent, pm.Par_agents):
            continue
        n_par += 1
        not_visited = [p for p in range(n_pubs) if not agent.visited_pubs[p]]
        if not not_visited:
            n_all += 1
            continue
        for p in not_visited:
            missed.append((route_name(agent),
                           why_missed(agent, i, p, state_log, pub_log)))
    return n_par, n_all, missed


def print_par_summary(reports):
    total_par = sum(r[0] for r in reports)
    total_all = sum(r[1] for r in reports)
    print("\n=== Par agents that visited all pubs before they closed ===")
    for rep, (n_par, n_all, _) in enumerate(reports):
        print(f"  Run {rep + 1:2d}: {n_all}/{n_par}")
    frac = total_all / total_par if total_par else float("nan")
    print(f"  All runs: {total_all}/{total_par} = {frac:.1%}")

    counts = {}
    for _, _, missed in reports:
        for key in missed:
            counts[key] = counts.get(key, 0) + 1
    if not counts:
        return
    print("\n=== Why pubs were missed (route, reason: number of missed visits) ===")
    for (route, reason), n in sorted(counts.items(), key=lambda kv: (kv[0][0], -kv[1])):
        print(f"  [{route}] {reason}: {n}")


def wait_if_joining(pub_id, pub, data, waits):
    """Waiting time (minutes) for an agent joining the queue at each minute.
    NaN while the pub is closed."""
    stats = data[pub["name"]]
    queue = np.array(stats["queueing"])
    inside = np.array(stats["inside"])
    # Times at which someone was let in from the queue (wait > 0), in order
    admissions = np.sort([t for p, t, w in waits if p == pub_id and w > 0])

    end = min(pub["close"], FINISH_TIME)
    # next_free[t]: first minute >= t with nobody queueing and a free spot.
    # By then everyone ahead of the newcomer is gone, so they are let in too.
    # (Without this, a pub where nobody else queues would look like a long wait.)
    free = (queue == 0) & (inside < pub["capacity"])
    next_free = np.full(FINISH_TIME + 1, end)
    for t in range(end - 1, -1, -1):
        next_free[t] = t if free[t] else next_free[t + 1]

    result = np.full(FINISH_TIME, np.nan)
    for t in range(pub["open"], end):
        q = queue[t]
        if q == 0 and inside[t] < pub["capacity"]:
            result[t] = 0
            continue
        nth = np.searchsorted(admissions, t, side="right") + q
        by_queue = admissions[nth] if nth < len(admissions) else end
        result[t] = min(by_queue, next_free[t + 1], end) - t   # end = never got in
    return result


def main():
    n_pubs = len(pm.pubs)
    n_hours = FINISH_TIME // 60
    per_run = np.full((N_RUNS, n_pubs, FINISH_TIME), np.nan)

    reports, progress = [], []
    for rep in range(N_RUNS):
        print(f"Run {rep + 1}/{N_RUNS}")
        with contextlib.redirect_stdout(io.StringIO()):   # the model prints a lot
            model, data, state_log, pub_log, waits = run_once(rep)
        for pub_id, pub in pm.pubs.items():
            per_run[rep, pub_id] = wait_if_joining(pub_id, pub, data, waits)
        reports.append(par_agent_report(model, state_log, pub_log))
        progress.extend(par_progress(model, state_log, pub_log))

    print_par_summary(reports)
    print("\n=== When Par agents finished, per route ===")
    plot_par_progress(progress)

    # Average over runs and over the open minutes of each hour.
    # A cell stays NaN (grey) if the pub was closed for the whole hour
    # (numpy warns about that empty mean, which is expected here).
    by_hour = per_run.reshape(N_RUNS, n_pubs, n_hours, 60)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        table = np.nanmean(by_hour, axis=(0, 3))

    # White for no queue, light blue for short waits, darker for longer ones
    cmap = LinearSegmentedColormap.from_list(
        "queue", ["#ffffff", "#c6dbef", "#6baed6", "#2171b5", "#08306b"])
    cmap.set_bad("#b0b0b0")   # closed
    vmax = max(np.nanmax(table), 1)

    fig, ax = plt.subplots(figsize=(13, 9))
    im = ax.imshow(np.ma.masked_invalid(table), cmap=cmap, vmin=0, vmax=vmax,
                   aspect="auto")

    for i in range(n_pubs):
        for j in range(n_hours):
            v = table[i, j]
            if np.isnan(v):
                label, color = "closed", "#606060"
            else:
                label = f"{v:.0f}"
                color = "white" if v > 0.55 * vmax else "black"
            ax.text(j, i, label, ha="center", va="center", fontsize=8, color=color)

    ax.set_xticks(range(n_hours),
                  [f"{(START_HOUR + h) % 24:02d}:00" for h in range(n_hours)])
    ax.set_yticks(range(n_pubs), [p["name"] for p in pm.pubs.values()])
    ax.set_xticks(np.arange(-0.5, n_hours), minor=True)
    ax.set_yticks(np.arange(-0.5, n_pubs), minor=True)
    ax.grid(which="minor", color="white", linewidth=1.5)
    ax.tick_params(which="minor", length=0)
    ax.xaxis.tick_top()

    fig.colorbar(im, ax=ax, label="waiting time if joining the queue (minutes)")
    ax.set_title(f"Queue waiting time per pub and hour (average of {N_RUNS} runs)",
                 pad=30)
    fig.tight_layout()
    plt.show()


if __name__ == "__main__":
    main()
