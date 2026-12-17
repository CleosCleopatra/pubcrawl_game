"""
Builds pubemon.html from the main game (index.html) plus the Pubémon add-on files in this folder:
    python build_pubemon.py
Re-run it after changing index.html, so fixes in the main game also reach Pubémon.
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'index.html')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, '..', 'pubemon.html')
s = open(SRC, encoding='utf-8').read()
read = lambda f: open(os.path.join(HERE, f), encoding='utf-8').read()

def rep(a, b, cnt=1):
    global s
    n = s.count(a)
    if n != cnt: raise SystemExit(f'build_pubemon: expected {cnt}x, found {n}x:\n{a[:120]}')
    s = s.replace(a, b)

# ---- page title and version
rep('<title>Pub Crawl Night</title>', '<title>Pubémon</title>')
import re
s, n = re.subn(r'VERSION: "([^"]+)"', r'VERSION: "pubemon-\1"', s, count=1); assert n == 1

# ---- intro screen
a = s.index('<section class="screen on" id="s-intro">'); b = s.index('</section>', a) + len('</section>')
s = s[:a] + '''<section class="screen on" id="s-intro">
  <p class="pmlogo">Pub<span>é</span>mon</p>
  <p class="pmtag">GOTTA CRAWL 'EM ALL</p>
  <div class="pmlineup" id="pmLineup"></div>
  <p id="pmIntroSub" class="mute" style="text-align:center"></p>
  <div id="offlineNote" class="offline" hidden>Test mode: not connected to the Google Sheet. Answers are only kept in this browser.</div>
  <button class="btn wide press" id="bStart">NEW GAME</button>
  <button class="btn ghost wide" id="bPmDex">Pubédex</button>
  <button class="linkbtn" id="bNewGame" hidden>Start a new game</button>
  <button id="bParOnly" hidden></button><button id="bBoard" hidden></button><div id="heroArt" hidden></div>
  <p class="mute" style="font-size:13px;text-align:center">A satire of a certain monster game, made for the Chalmers pub crawl.</p>
</section>''' + s[b:]

# ---- profile, rating and crew screens: Pubémon wording
def section(sid, html):
    global s
    a = s.index(f'<section class="screen" id="{sid}">'); b = s.index('</section>', a) + len('</section>')
    s = s[:a] + html + s[b:]
section('s-profile', '''<section class="screen" id="s-profile">
  <div class="profart" id="profArt"></div>
  <div class="dlg" id="profDlg"></div>
  <p style="text-align:right;margin:0"><button class="linkbtn bskip" id="bSkipTalk">Skip ▶▶</button></p>
  <div class="pq" data-q="nick"><input type="text" id="nick" maxlength="20" placeholder="Your name" autocomplete="off"><button class="btn" id="bNickOk">OK</button></div>
  <div class="pq" data-q="prog"><div class="chips" id="cProg"></div></div>
  <div class="pq" data-q="year"><div class="chips" id="cYear"></div></div>
  <div class="pq" data-q="crawls"><div class="chips" id="cCrawls"></div></div>
  <p class="err" id="profErr" role="alert"></p>
  <button id="bProfile" hidden></button>
</section>''')
section('s-crew', '''<section class="screen" id="s-crew">
  <div class="labart" id="crewArt"></div>
  <div class="dlg" id="labDlg"></div>
  <p style="text-align:right;margin:0"><button class="linkbtn bskip">Skip ▶▶</button></p>
  <button class="btn wide" id="bCrew" hidden>Let's go!</button>
</section>''')
rep("swOrder = shuffle([...Array(NP).keys()]).slice(0, N_RATE); swI = 0;", "swOrder = pmOrder(); swI = 0;")
rep("if (first) $('cmpBox').scrollIntoView({behavior:'smooth', block:'nearest'}); }", "if (first){ $('cmpBox').scrollIntoView({behavior:'smooth', block:'nearest'}); pmRated(j); } }")
rep("show('s-crew'); setStage(3);\n", "if (pmAfterRating()) return true; show('s-crew'); setStage(3);\n")


# ---- levels: the pub list, walking times and clock can change per level
rep("const P = CONFIG.PUBS, NP = P.length, W = CONFIG.WALK;", "const P = CONFIG.PUBS, W = CONFIG.WALK; let NP = P.length;")
rep("const clockOf = t => { const m = ((17*60 + Math.round(t))", "const clockOf = t => { const m = (((typeof BASE_MIN === 'number' ? BASE_MIN : 17*60) + Math.round(t))")

# ---- in a hunt (par style) there's no "how long do you stay" question: one drink and on you go
rep("    const stay = await ask(`${clockOf(ST.t)} · inside ${P[j].name}`,", "    if (HUNT) toast(`One drink at ${P[j].name}`, `${Math.min(CONFIG.MIN_STAY, left)} min, then on to the next pub`, 1800);\n    const stay = HUNT ? Math.min(CONFIG.MIN_STAY, left) : await ask(`${clockOf(ST.t)} · inside ${P[j].name}`,")

# ---- Pubémon flow tweaks
rep("if ((swI + 1) % 2 === 0) await thisOrThat();", "if (!window.PM && (swI + 1) % 2 === 0) await thisOrThat();")
rep("const more = await ask('Nice, thanks!',", "const more = await ask(window.PM ? 'Nice!' : 'Nice, thanks!',")
rep("Every rating makes the model better.", "${window.PM ? 'Each one is another Lättöl.' : 'Every rating makes the model better.'}")
rep("{v: false, l: 'Continue to the pub crawl'}", "{v: false, l: window.PM ? 'Back to the Pub Mart' : 'Continue to the pub crawl'}")
rep("ST.arrival = await ask('Time to head out',", "ST.arrival = HUNT ? 0 : await ask('Time to head out',")
rep("  await ask(`${clockOf(ST.t)} · outside ${P[ST.here].name}`, `<p>Your last lecture ended right by",
    "  if (HUNT) await pickStartPub(); else\n  await ask(`${clockOf(ST.t)} · outside ${P[ST.here].name}`, `<p>Your last lecture ended right by")
rep("if (verdict) QF[key] = {verdict, minutes: mins}; ", "if (verdict){ QF[key] = {verdict, minutes: mins}; if (window.PM) pmQReward(key); } ")
rep("setTimeout(() => { show('s-parend');", "setTimeout(() => { if (window.PM) return showHub(); show('s-parend');")

# ---- the map: pixel overworld, no dark overlay, a little trainer
import base64
png = base64.b64encode(open(os.path.join(HERE, 'pixel_map.png'), 'rb').read()).decode()
a = s.index('window.MAP_IMG="data:image/jpeg;base64,"+['); b = s.index('</script>', a)
s = s[:a] + 'window.MAP_IMG="data:image/png;base64,' + png + '";' + s[b:]
rep('<rect width="${MAP_W}" height="${MAP_H}" fill="#150f33" opacity=".22" pointer-events="none"/>', '')
a = s.index('<circle r="13" fill="#ff5fb0" opacity=".4"/>'); b = s.index('</g></g>', a) + len('</g></g>')
s = s[:a] + '${ART.trainer()}</g>' + s[b:]
rep('family=Lilita+One&family=Rubik:wght@400;500;700', 'family=Lilita+One&family=Rubik:wght@400;500;700&family=VT323&family=Press+Start+2P')

# ---- progress bar stages
a = s.index('const STAGES = ['); b = s.index('];', a) + 2
s = s[:a] + "const STAGES = [['Trainer card', 8], ['Rate pubs, earn drinks', 7], ['Find your partner', 5], ['The hunt', 3]];" + s[b:]

# ---- no main-game achievements in Pubémon
rep("function unlock(ids){   // -> the ones that are new; shown right away\n", "function unlock(ids){   // -> the ones that are new; shown right away\n  if (window.PM) return [];\n")

# ---- map screen: mode bar, walking with encounters, drinks at pubs
rep("$('modeBar').className = 'modebar'; $('modeBar').innerHTML = '<b>Normal night out, not par.</b> Do what you usually would.';",
    "$('modeBar').className = 'modebar' + (HUNT ? ' hunt' : ''); $('modeBar').innerHTML = pmModebar(); renderBagLine();")
rep("    await animateWalk('map', from, j, w, null);\n    ST.t += w; ST.walkMin += w;",
    "    if (HUNT) await huntWalk(from, j, w); else { await animateWalk('map', from, j, w, null); ST.t += w; }\n    ST.walkMin += w;")
rep("ST.route.push(j); drawStory(); focusOn('map', j);\n",
    "ST.route.push(j); drawStory(); focusOn('map', j);\n    if (HUNT && ST.t > P[j].close - CONFIG.MIN_STAY){ toast(`${P[j].name} closed`, 'while you were busy catching Pubémon', 2200); ST.left = {msg: `${P[j].name} closed while you were busy`, go: 'Go here'}; continue; }\n")
rep("    ST.visited.add(j); ST.lastQ = null; drawStory();", "    ST.visited.add(j); ST.lastQ = null; drawStory(); if (HUNT) await huntStock(j);\n    if (HUNT && H.parT !== undefined){ ST.endReason = 'par'; break; }")
rep("    await tickClock(ST.t, ST.t + stay); ST.t += stay; ST.inPub = j; drawStory();",
    "    await tickClock(ST.t, ST.t + stay); ST.t += stay; ST.inPub = j; drawStory(); if (HUNT) huntStayBonus(j, stay);")
rep("    ${note ? `<p class=\"${ok ? '' : 'err'}\">${esc(note)}</p>` : ''}\n    <div class=\"opts\"><button class=\"btn ghost\" data-v=\"null\" ${tour ? 'disabled' : ''}>",
    "    ${HUNT ? huntMenuLine(j) : ''}${note ? `<p class=\"${ok ? '' : 'err'}\">${esc(note)}</p>` : ''}\n    <div class=\"opts\"><button class=\"btn ghost\" data-v=\"null\" ${tour ? 'disabled' : ''}>")
rep("async function finishStory(){\n  show('s-summary');", "async function finishStory(){\n  if (HUNT) return huntEnd();\n  if (PM_STARTER_NIGHT) return starterEnd();\n  show('s-summary');")
rep("leave the pub crawl?', `<p>It's ${clockOf(ST.t)}. Is your crew heading home now?</p>`".replace('leave', 'Leave'),
    "Leave the pub crawl?', `<p>It's ${clockOf(ST.t)}. ${HUNT ? 'End the hunt and go home?' : 'Is your crew heading home now?'}</p>`")

# ---- new screens, battle overlay, styles, game code
screens = read('screens.html')
i = s.index('<!-- ============ PROFILE ============ -->')
s = s[:i] + screens + '\n' + s[i:]
s = s.replace('</body>', '<style>\n' + read('pm.css') + '\n</style>\n</body>', 1)   # last, so it wins over the main game's styles
# the main game lives in one { block }, so the add-on goes inside it (same scope as $, store, ST ...)
last = s.rindex('\n}\n</script>')
s = s[:last] + '\n' + read('art.js') + '\n' + read('levels_head.js') + read('level_tables.js') + read('levels_body.js') + '\n' + read('pm.js') + s[last:]
open(OUT, 'w', encoding='utf-8').write(s)
print('wrote', OUT, len(s)//1024, 'KB')
