# Pub Crawl Night: setup

The game is one file, `index.html`, hosted on **GitHub Pages**. Each finished game is saved to **your Google Sheet** through a small Apps Script (`Code.gs`). Classmates need only the GitHub link, and they don't need any account.

## 1. Google Sheet (saves the answers)

1. In your Google Sheet, open **Extensions → Apps Script**.
2. Replace everything in `Code.gs` with the new **Code.gs**. If an HTML file called `index` is there from before, you can delete it; it's no longer used.
3. Save, then **Deploy → Manage deployments → ✏️ (edit) → Version: New version → Deploy**. This keeps the same `/exec` link, which is already filled in in the game.
   (For a brand-new deployment instead, use **Deploy → New deployment → Web app**, *Execute as: Me*, *Who has access: Anyone*. Then put the new `/exec` link in `CONFIG.SHEET_URL` at the top of `index.html`.)
4. Check: opening the `/exec` link should now show `{"ok":true,"info":"Pub Crawl Night backend is running."}`.

## 2. GitHub Pages (hosts the game)

1. Create a new repository on GitHub, for example `pubcrawl-game` (Public, since free GitHub Pages needs that).
2. **Add file → Upload files**, drag in `index.html` (plus `Code.gs`, `analyse_game_data.py` and this file as `README.md` if you like), then **Commit changes**.
3. Go to **Settings → Pages**, and under *Branch* pick **main** and **/ (root)**, then **Save**.
4. After a minute the game is at `https://<your-username>.github.io/pubcrawl-game/`. That's the link to share.
5. Play through it once yourself and check that a row appears in the **survey** and **par** tabs of the Sheet, then delete your test rows.

To change the game later, upload the new `index.html` to the repository again. It goes live within a minute or two.

Don't upload the downloaded `survey.csv` / `par.csv` to a public repository: they contain classmates' nicknames and answers.

## Changing the model values

Everything is in the `CONFIG` block at the top of the script in `index.html`: the Sheet link, pubs, walking times, agent types, `NUM_AGENTS`, `MIN_STAYING_TIME`, `STAYING_RANGE`, `RANDOMNESS_SCORE`, the minimum stays (`MIN_STAY` 15 min in the story, `PAR_MIN_STAY` 20 min in the Par Challenge), and `PHOTOS`.

- **Pub photos:** fill in `CONFIG.PHOTOS` with an `https://` image link and a credit for each pub. A photo that's missing or fails to load falls back to the drawn pub. You can also upload photos to the GitHub repository and use their address, for example `https://<user>.github.io/pubcrawl-game/photos/basen.jpg`.
- **Map positions** are in `POS` (pixel x, y on the official SP2 map, then which side the label goes on). Kaos, Häks and Globala Punkten aren't on the SP2 map, so their positions are guesses.
- **Rude nicknames:** delete the row in the **par** tab.

## Testing on your own computer

Opening `index.html` straight from your computer also works, and the answers still go to the Sheet. To test without sending anything, set `SHEET_URL: ""`. Answers then stay in that browser only.

## Analysing the data

You need Python 3 with numpy, pandas and scipy (`pip install numpy pandas scipy`).

In the Sheet: **File → Download → CSV**, once with the *survey* tab open and once with *par*. Then run:

    python analyse_game_data.py survey.csv par.csv

It prints pub scores, the choice-model fit, agent types and par strategy shares. It also writes `estimated_parameters.py` in the same format as `pubcrawl_model.py`. Wait until about 50 people have played; with fewer, the numbers are mostly noise.

## What each part of the game measures

| Game part | Model value |
|---|---|
| Swipe: 5 random pubs, "How good is it?" | `popularity` per pub |
| Swipe: "How long would you stay?" (15 min minimum) | `staying` per pub, and each player's base `stay_average` |
| Story: "When do you show up?" / the Leave button | `arrival_average`, `leaves_average` (`end_reason` says if they pressed Leave or played until close) |
| Story: choosing pubs on the map | `pop`, `own` and `RANDOMNESS_SCORE` (logit; every open pub is in the choice set) |
| Story: join or skip the queue | `d` (queue patience) |
| Story stay times | `stay_average` |
| Clustering of the above | agent types and their `share` |
| Profile: tried par, and how | share of par goers and their stated strategy |
| Par Challenge routes | which strategy people really play, and par walkers' `d` |

The story's queues are the calibrated crowd's typical real wait at that pub at that time, varied by up to ±25% and never more than 70 minutes. The Par Challenge's queues come from the live crowd simulation, where nobody joins a queue they estimate at over 70 minutes (`CONFIG.MAX_QUEUE`).

## Update from 9 December

**Redeploy `Code.gs` after pasting it:** Deploy → Manage deployments → pencil icon → Version: *New version* → Deploy. The URL stays the same. Until you do this, the "how everyone else rated" bar on each pub card says nobody has rated it yet.

New columns in the survey tab (they are added automatically):
- `been_<pub>` 1/0 — has been to the pub
- `group`, `group_probs` — which agent type the player's night fit best
- `end_reason` (`left`, `end` or `closed`), `pub_visits`, `n_rated`

## Changing the agent types

All types are in `CONFIG.AGENT_TYPES` near the top of `index.html`: one line of numbers per type, plus an `about` text that players see. Edit, add or delete lines; the shares don't need to add up to 1. The crowd, the story queues and "which group are you?" all follow the list.
If you change the types, also set `N_TYPES` in `analyse_game_data.py` to the new number. A different crowd also changes the queues, so check that "Our agent" still makes par.

## Removing test rows from the Sheet

Delete whole rows (right-click the row number → Delete row), not just their contents, and never row 1 (the headers). The leaderboard and the rating averages are read from the Sheet each time, so deleted rows disappear from the game straight away.

## Adding pub photos

1. In your repo folder (next to `index.html`), make a folder called `photos`.
2. Put one JPG per pub in it, named exactly like this (lower case, no å/ä/ö):
   `roda-rummet.jpg`, `sigurd.jpg`, `focus.jpg`, `12-an.jpg`, `golden-i.jpg`, `kaos.jpg`, `kajsabaren.jpg`, `hubben-2-2.jpg`, `haks.jpg`, `gd-foajen.jpg`, `basen.jpg`, `zaloonen.jpg`, `jarnvagsvagnen.jpg`, `globala-punkten.jpg`, `wijkanders.jpg`, `gasquen.jpg`, `ja-pripps.jpg`, `rotary.jpg`, `cafe-bulten.jpg`
3. Commit and push. Pubs without a photo keep their drawing.

Wide photos work best (about 800 × 460 px, under 300 KB each). Only use photos you took yourself or are allowed to use; to show a credit, fill in `credit` for that pub under `CONFIG.PHOTOS`. Photos don't show when you open `index.html` straight from your computer, only on the GitHub Pages site.

## New columns from 12 December

`par_times` (how many times they've gone par, 5 = 5 or more) and `par_strategy_text` (their own description, optional) in the survey tab.

## New columns (rating games)

- `crowd_guess_json`: each "Guess the crowd" guess with its points; `crowd_points`: the total
- `this_or_that_json`: every This-or-that round as {a, b, pick} (pick is empty for "Can't decide"). These are pairwise choices you can use as extra popularity data.

## Queue numbers from the model (14 December)

The story's queues and the queue table at the end come from your Python model (`Game_theory_Model_of_chalmers_Pub_crawl`), stored in the `MODEL_QUEUES` block right after `CONFIG` in `index.html`. The Par Challenge crowd follows the same rules as `model_class.py` / `agent_class.py` / `rules_class.py`.

When the model changes:
1. Copy `make_queue_table.py` into the model folder and run `python make_queue_table.py` (about a minute for 200 nights).
2. Open the `queue_table.js` it writes, and paste it over everything from `// >>> MODEL QUEUES` to `// <<< MODEL QUEUES` in `index.html`.
3. If you changed pub values, agent types or constants, change them in `CONFIG` too (that drives the Par Challenge crowd).

**Redeploy `Code.gs`** (Deploy → Manage deployments → pencil → New version): it now accepts the new `queues` tab.

New tab `queues` (one row per player who sends the queue check): `feedback_json` lists every cell they answered as {pub, hour, model_min, verdict (shorter/right/longer), their_min}, plus counts and their free-text `comment`.

## Changes 14 December (shorter, less cluttered)

- Removed from the survey tab: `par_before`, `par_strategy`, `par_times`, `par_strategy_text`, `crowd_guess_json`, `crowd_points`.
- New: `achievements` (survey and par tabs, the ones earned in that run), `rival_pubs` and `rival_finish_min` (par tab: how far "our agent" got).
- Achievements are also remembered on the player's device, so the list grows across games.

## Pubémon (pubemon.html)

A second game in the same repository, at `https://<user>.github.io/pubcrawl_game/pubemon.html`. It reuses the main game's map logic, pubs, queue numbers and backend.

- **Files to put in the repo:**
  - `pubemon.html` in the root.
  - The whole `pubemon/art/` folder with the drawings. The page loads them from there, so it needs the folder next to it.
- **How it's built:** `pubemon.html` is generated. Don't edit it by hand. Edit the files in `pubemon/` and run `python pubemon/build_pubemon.py`. The script copies `index.html`, applies small patches and adds the Pubémon code. If a patch no longer fits (you changed one of the lines it looks for), the build stops and shows which line.
  - `pm.js`: the game. At the top: `ECON` (prices), `STRONG` (the six types), `MOVES` (power, PP, effects), `STARTERS`/`ABIL` (starters and their level 5 / 15 abilities), `WILD` (species, spawn rules and tricks), then `GYM_TEAM`/`GYM_LINE` (gym teams and lines) and `RIVAL_LINES`/`RIVAL_TEAM` (CrawlBot per level).
  - The design (story, types, every Pubémon's moves and lines) is written down in the Claude doc "Pubémon: creatures, moves and story".
  - `levels_body.js`: the four levels (names, texts, twists) and where the extra pubs (Café C, J.A. Pripps Ölhall) sit on the map.
  - `level_tables.js`: the queue numbers for levels 2–4.
  - `pm.css` and `screens.html`: the look and the extra screens.
  - `art.js`: my old drawings, now only used as fallbacks.
- **Drawings:** to change one, replace its PNG in `pubemon/art/`, keeping the same name.
  - `prepare_art.py` turns originals (in `pubemon/art_src/`) into these PNGs: it cuts out the background, crops and makes them square. `python prepare_art.py ghost ta` redoes only those two.
  - Four ways to cut the background: `alpha` (already transparent), `black`, `white`, and `checker` (a grey checkerboard painted into the picture, like the ghost and the TA).
  - Gym leaders are `helgon_<section>.png`. E and KfKb are still my placeholders. 12:an's gym is shown as Sjö (the model calls that section H).
- **Levels and the model:** level 1 uses the normal queue table (`make_queue_table.py`). Levels 2–4 come from `make_level_tables.py`.
  - Put that script in your model folder and run `python make_level_tables.py`. It runs your model 200 nights per level with that crawl's pubs, hours and crowd, then writes `level_tables.js`, which you copy into `pubemon/` before building.
  - The crowd settings are in its `LEVELS` dict: Covid 200 groups and 60% capacity, Nollan 400 groups, 4% par, more first-timers and loyalists.
  - The par agents' hand-made routes only fit today's 19 pubs, so in levels 2–4 they visit pubs in closing-time order.
- **Backend:** `Code.gs` now has the per-level par leaderboard (`?action=pmboard&level=N`). Paste it into Apps Script and redeploy (**Deploy → Manage deployments → edit → New version**).
- **What gets saved:**
  - `survey` tab: the starter crawl (`source = pubemon-starter`), ratings and this-or-that answers from the Pub Mart, the TA's pop quiz ratings (`pubemon-popquiz`) and Tofsen's this-or-that interviews (`pubemon-tot`).
  - `queues` tab: queue checks.
  - `pubemon` tab: one row per level played, with level, par, `par_min` (minutes after midnight; above 1440 means after midnight), route, queues, stays, choices, team, encounters and trainer battles.
