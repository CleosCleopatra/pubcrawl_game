# Pub Crawl Night: setup

The game runs from your own Google Sheet, so classmates need only a link.
They don't need a Claude account or a Google account. Setup takes about 5 minutes.

## 1. Make the Sheet and paste the code

1. Create a new Google Sheet (for example "Pub crawl game data").
2. In the Sheet, go to **Extensions → Apps Script**.
3. Replace everything in `Code.gs` with the contents of **Code.gs**.
4. Click **+** next to *Files*, choose **HTML** and name it exactly `index`. Replace its contents with all of **index.html**.
5. Save (Ctrl/Cmd + S).

## 2. Publish it

1. Go to **Deploy → New deployment**, then pick **Web app** under the gear icon.
2. Set *Execute as*: **Me**, and *Who has access*: **Anyone**.
3. Click **Deploy** and allow access. Google warns that the app is unverified: choose *Advanced → Go to … (unsafe)*. That warning is about your own script, and only you see it.
4. Copy the **Web app URL** (it ends in `/exec`). That's the link to share.

The tabs **survey** and **par** appear in the Sheet the first time someone finishes.

## 3. Changing something later

- Edit the `index` file or `Code.gs`, then go to **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. The link stays the same.
- All model numbers are in the `CONFIG` block at the top of the script in `index`: pubs, walking times, agent types, `MIN_STAYING_TIME`, `STAYING_RANGE`, `RANDOMNESS_SCORE`, `NUM_AGENTS`, and `PAR_MIN_STAY` (15 min, from the report draft).
- To remove a rude nickname from the leaderboard, delete the row in the **par** tab.
- **Pub photos:** fill in `CONFIG.PHOTOS` with an `https://` image link and a credit for each pub. A photo that's missing or fails to load falls back to the drawn pub. Photos you've uploaded to Google Drive work if they're shared as "Anyone with the link" and you use the link form `https://drive.google.com/thumbnail?id=FILE_ID&sz=w800`.
- **Map:** the official SP2 pub crawl map is built into the file. Pub positions are in `POS` (pixel x, y on that map, then which side the label goes on). Kaos, Häks and Globala Punkten are not on the SP2 map, so their positions are guesses.

## 4. Testing without Google

Open `index.html` directly in a browser. It runs in *test mode*: everything works, but answers are kept only in that browser.

## 5. Analysing the data

In the Sheet: **File → Download → CSV**, once with the *survey* tab open and once with *par*. Then:

    python analyse_game_data.py survey.csv par.csv

This prints pub scores, the choice-model fit, agent types and par strategy shares. It also writes `estimated_parameters.py` in the same format as `pubcrawl_model.py`.

## What each part of the game measures

| Game part | Model value |
|---|---|
| Swipe: "How good is it?" | `popularity` per pub |
| Swipe: "How long would you stay?" | `staying` per pub, and each player's base `stay_average` |
| Story: "When do you show up?" / phone buzz | `arrival_average`, `leaves_average` |
| Story: tapping pubs on the map | `pop`, `own` and `RANDOMNESS_SCORE` (logit on every choice, all open pubs as the choice set) |
| Story: join or skip the queue | `d` (queue patience) |
| Story stay times | `stay_average` |
| Clustering of the above | agent types and their `share` |
| Profile: tried par + how | share of par goers and their stated strategy |
| Par Challenge routes | which strategy people really play (nearest / earliest closing / least popular / most popular / own mix), and par walkers' `d` |

The story's queues are set up on purpose (0 to 90 min estimated wait, using the model's own wait formula) so that everyone sees a range of waits. That's what makes `d` measurable. The Par Challenge queues come from the live crowd simulation instead.
