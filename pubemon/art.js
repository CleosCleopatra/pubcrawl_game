/* ================= PUBÉMON ART: original cartoon drawings (SVG, viewBox 0 0 120 120) ================= */
const INK = '#241b3a';
const svgWrap = (body, label) => `<svg viewBox="0 0 120 120" role="img" aria-label="${label}">${body}</svg>`;
const ground = (c = '#00000033') => `<ellipse cx="60" cy="112" rx="34" ry="6" fill="${c}"/>`;
const eyes = (x1, x2, y, kind = 'open') => {
  if (kind === 'closed') return `<path d="M${x1-4} ${y} q4 3 8 0M${x2-4} ${y} q4 3 8 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  if (kind === 'sleepy') return `<path d="M${x1-4} ${y} h8M${x2-4} ${y} h8" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><path d="M${x1-4} ${y+2} q4 3 8 0M${x2-4} ${y+2} q4 3 8 0" stroke="${INK}" stroke-width="1.4" fill="none" opacity=".5"/>`;
  if (kind === 'sly') return `<path d="M${x1-5} ${y+1} q5 -5 10 0z M${x2-5} ${y+1} q5 -5 10 0z" fill="${INK}"/>`;
  if (kind === 'wide') return `<circle cx="${x1}" cy="${y}" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${x2}" cy="${y}" r="5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="${x1}" cy="${y}" r="2" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="2" fill="${INK}"/>`;
  return `<circle cx="${x1}" cy="${y}" r="3.2" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="3.2" fill="${INK}"/><circle cx="${x1+1}" cy="${y-1}" r="1" fill="#fff"/><circle cx="${x2+1}" cy="${y-1}" r="1" fill="#fff"/>`;
};
const mouth = (x, y, kind = 'smile') => ({
  smile: `<path d="M${x-6} ${y} q6 6 12 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  grin: `<path d="M${x-8} ${y-1} q8 9 16 0z" fill="#fff" stroke="${INK}" stroke-width="2"/>`,
  o: `<ellipse cx="${x}" cy="${y+1}" rx="3" ry="4" fill="${INK}"/>`,
  flat: `<path d="M${x-5} ${y+1} h10" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,
  wobbly: `<path d="M${x-7} ${y+1} q2 -3 4 0 t4 0 t4 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>`
}[kind]);

/* a cartoon student: body, head, hair, then props on top */
function person(o){
  const skin = o.skin || '#f2c9a0', shirt = o.shirt || '#4a6cd4', pants = o.pants || '#2e2b4a';
  const hair = o.hair || '#4a3326';
  const hairSvg = {
    short: `<path d="M40 36 q2 -20 20 -20 q18 0 20 20 q-6 -8 -20 -9 q-14 1 -20 9z" fill="${hair}" stroke="${INK}" stroke-width="2"/>`,
    messy: `<path d="M39 38 l-3 -10 l7 3 l0 -10 l7 6 l4 -10 l5 8 l6 -9 l3 10 l8 -6 l-1 10 l7 -2 l-4 10 q-8 -9 -19 -9 q-12 0 -20 9z" fill="${hair}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
    long: `<path d="M38 52 q-4 -36 22 -36 q26 0 22 36 l-6 -2 q2 -16 -6 -22 q-10 6 -26 6 q-2 8 -2 16z" fill="${hair}" stroke="${INK}" stroke-width="2"/>`,
    curly: [[44,26],[52,20],[60,18],[68,20],[76,26],[40,34],[80,34],[48,24],[72,24]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="8" fill="${hair}" stroke="${INK}" stroke-width="2"/>`).join('') + `<path d="M40 36 q20 -14 40 0 v-8 h-40z" fill="${hair}"/>`,
    hood: `<path d="M34 50 q-2 -36 26 -36 q28 0 26 36 q-6 8 -8 4 q2 -24 -18 -24 q-20 0 -18 24 q-2 4 -8 -4z" fill="${shirt}" stroke="${INK}" stroke-width="2"/>`,
    none: ''
  }[o.hairStyle || 'short'];
  const legs = o.sitting
    ? `<path d="M44 98 h32 v10 h-32z" fill="${pants}" stroke="${INK}" stroke-width="2"/><ellipse cx="42" cy="110" rx="9" ry="4" fill="${INK}"/><ellipse cx="78" cy="110" rx="9" ry="4" fill="${INK}"/>`
    : `<rect x="47" y="92" width="10" height="18" rx="3" fill="${pants}" stroke="${INK}" stroke-width="2"/><rect x="63" y="92" width="10" height="18" rx="3" fill="${pants}" stroke="${INK}" stroke-width="2"/><ellipse cx="51" cy="111" rx="7" ry="3.5" fill="${INK}"/><ellipse cx="69" cy="111" rx="7" ry="3.5" fill="${INK}"/>`;
  return (o.back || '') + ground() + legs +
    `<rect x="40" y="56" width="40" height="42" rx="14" fill="${shirt}" stroke="${INK}" stroke-width="2"/>` +
    (o.shirtExtra || '') +
    (o.arms ?? `<path d="M41 64 q-12 10 -8 24" stroke="${shirt}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M79 64 q12 10 8 24" stroke="${shirt}" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="33" cy="89" r="4.5" fill="${skin}" stroke="${INK}" stroke-width="1.6"/><circle cx="87" cy="89" r="4.5" fill="${skin}" stroke="${INK}" stroke-width="1.6"/>`) +
    `<circle cx="60" cy="38" r="20" fill="${skin}" stroke="${INK}" stroke-width="2"/>` +
    `<circle cx="47" cy="44" r="3.5" fill="#ff8a8a" opacity=".45"/><circle cx="73" cy="44" r="3.5" fill="#ff8a8a" opacity=".45"/>` +
    hairSvg + eyes(52, 68, 37, o.eyes || 'open') + mouth(60, 47, o.mouth || 'smile') + (o.hat || '') + (o.props || '');
}

const ART = {
  /* ---------- the five starters ---------- */
  loyalisk: () => svgWrap(ground() +
    `<path d="M84 92 q26 -4 22 -26 q-2 -8 -8 -6 q4 16 -16 22z" fill="#5fcf7a" stroke="${INK}" stroke-width="2"/>` +
    `<ellipse cx="60" cy="86" rx="26" ry="22" fill="#5fcf7a" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M38 80 q22 -10 44 0 v18 q-22 10 -44 0z" fill="#7a3fd1" stroke="${INK}" stroke-width="2"/>` +   // the section overall
    `<rect x="44" y="84" width="7" height="7" rx="1.5" fill="#ffd23f" transform="rotate(-10 47 87)"/><circle cx="74" cy="88" r="4" fill="#ff5fa2"/><rect x="58" y="90" width="8" height="5" rx="1" fill="#4fe3c1"/>` +
    `<ellipse cx="60" cy="48" rx="26" ry="22" fill="#6ee08a" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M40 34 l4 -10 l5 8 l4 -11 l5 9 l4 -11 l5 10 l5 -9 l3 10 l5 -6 l-1 10" fill="#ffd23f" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
    eyes(50, 70, 46, 'open') + mouth(60, 56, 'grin') +
    `<ellipse cx="44" cy="108" rx="8" ry="4" fill="#4cb866" stroke="${INK}" stroke-width="2"/><ellipse cx="76" cy="108" rx="8" ry="4" fill="#4cb866" stroke="${INK}" stroke-width="2"/>`, 'Loyalisk'),
  hopplix: () => svgWrap(ground() +
    `<path d="M48 40 q-10 -34 2 -36 q10 2 6 34z" fill="#f4e7d7" stroke="${INK}" stroke-width="2"/><path d="M52 34 q-4 -20 0 -24" stroke="#ff9db8" stroke-width="4" fill="none" stroke-linecap="round"/>` +
    `<path d="M72 40 q14 -32 22 -26 q6 8 -14 30z" fill="#f4e7d7" stroke="${INK}" stroke-width="2"/>` +
    `<ellipse cx="60" cy="84" rx="22" ry="24" fill="#f4e7d7" stroke="${INK}" stroke-width="2"/>` +
    `<circle cx="60" cy="52" r="20" fill="#f4e7d7" stroke="${INK}" stroke-width="2"/>` + eyes(52, 68, 50, 'wide') + mouth(60, 60, 'o') +
    `<path d="M84 76 l14 -2 l-2 22 l-12 0z" fill="#ffd23f" stroke="${INK}" stroke-width="2"/><path d="M84 76 q7 -6 14 -2" fill="#fff" stroke="${INK}" stroke-width="1.6"/>` +
    `<path d="M14 98 h10 M10 90 h12 M16 106 h8" stroke="#4fe3c1" stroke-width="3" stroke-linecap="round"/>` +
    `<ellipse cx="46" cy="108" rx="10" ry="5" fill="#f4e7d7" stroke="${INK}" stroke-width="2" transform="rotate(-15 46 108)"/><ellipse cx="74" cy="104" rx="10" ry="5" fill="#f4e7d7" stroke="${INK}" stroke-width="2" transform="rotate(20 74 104)"/>`, 'Hopplix'),
  smitlo: () => svgWrap(ground() +
    `<path d="M80 92 q34 -8 26 -40 q-6 18 -30 26z" fill="#ff8a3d" stroke="${INK}" stroke-width="2"/><path d="M100 58 q4 6 2 14 q-6 -6 -2 -14z" fill="#fff"/>` +
    `<ellipse cx="58" cy="86" rx="24" ry="20" fill="#ff8a3d" stroke="${INK}" stroke-width="2"/><ellipse cx="58" cy="92" rx="12" ry="10" fill="#fff3e4"/>` +
    `<path d="M34 54 l2 -26 l14 14z M82 54 l-2 -26 l-14 14z" fill="#ff8a3d" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` +
    `<path d="M34 50 q26 -22 48 0 q-4 18 -24 26 q-20 -8 -24 -26z" fill="#ff8a3d" stroke="${INK}" stroke-width="2"/><path d="M46 60 q12 16 24 0 q-6 14 -12 16 q-6 -2 -12 -16z" fill="#fff3e4"/>` +
    eyes(48, 68, 52, 'sly') + `<circle cx="58" cy="68" r="3" fill="${INK}"/>` +
    `<path d="M40 104 q-2 6 6 6 M74 104 q2 6 -6 6" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
    `<text x="96" y="30" font-size="14" font-family="Rubik,sans-serif" fill="#fff" opacity=".8">shh</text>`, 'Smitlo'),
  slappoth: () => svgWrap(
    `<ellipse cx="60" cy="98" rx="46" ry="20" fill="#e0457b" stroke="${INK}" stroke-width="2"/><path d="M22 92 q38 -16 76 0" stroke="#ff7aa6" stroke-width="4" fill="none" opacity=".6"/>` +
    `<ellipse cx="60" cy="76" rx="26" ry="22" fill="#a58a6a" stroke="${INK}" stroke-width="2"/>` +
    `<circle cx="60" cy="48" r="22" fill="#a58a6a" stroke="${INK}" stroke-width="2"/><ellipse cx="60" cy="52" rx="16" ry="13" fill="#e9d6bd"/>` +
    `<ellipse cx="51" cy="48" rx="6" ry="4" fill="#6b5640"/><ellipse cx="69" cy="48" rx="6" ry="4" fill="#6b5640"/>` + eyes(51, 69, 48, 'sleepy') +
    `<path d="M55 58 q5 3 10 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    `<path d="M36 74 q-10 12 4 18 M84 74 q14 6 8 18" stroke="#a58a6a" stroke-width="9" fill="none" stroke-linecap="round"/>` +
    `<path d="M88 86 l10 0 l-1 12 l-8 0z" fill="#ffd23f" stroke="${INK}" stroke-width="1.8"/><path d="M93 86 l3 -10" stroke="#4fe3c1" stroke-width="2"/>` +
    `<text x="78" y="26" font-size="13" font-family="Rubik,sans-serif" fill="#fff" opacity=".8">z z</text>`, 'Slappoth'),
  hypeacock: () => svgWrap(ground() +
    [...Array(7)].map((_, i) => { const a = (-150 + i*20)*Math.PI/180, x = 60 + Math.cos(a)*44, y = 70 + Math.sin(a)*44, c = ['#4fe3c1','#7cc4ff','#ff5fa2','#ffd23f'][i%4];
      return `<path d="M60 70 L${x} ${y}" stroke="#2f8f6b" stroke-width="4"/><circle cx="${x}" cy="${y}" r="9" fill="${c}" stroke="${INK}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="3.5" fill="#3a2a7a"/>`; }).join('') +
    `<ellipse cx="60" cy="86" rx="16" ry="20" fill="#2a6fd6" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M60 70 q-4 -18 0 -30" stroke="#2a6fd6" stroke-width="12" fill="none" stroke-linecap="round"/>` +
    `<circle cx="60" cy="38" r="13" fill="#2a6fd6" stroke="${INK}" stroke-width="2"/><path d="M60 25 l-4 -10 M60 25 l0 -11 M60 25 l4 -10" stroke="${INK}" stroke-width="1.8"/><circle cx="56" cy="14" r="2.4" fill="#ffd23f"/><circle cx="60" cy="13" r="2.4" fill="#ffd23f"/><circle cx="64" cy="14" r="2.4" fill="#ffd23f"/>` +
    `<path d="M48 36 h24 v6 q-6 4 -11 0 h-2 q-5 4 -11 0z" fill="${INK}"/><path d="M68 44 l9 3 l-9 3z" fill="#ffb03b" stroke="${INK}" stroke-width="1.5"/>` +
    `<path d="M52 104 v6 M68 104 v6" stroke="#ffb03b" stroke-width="3"/>`, 'Hypeacock'),

  /* ---------- wild creatures ---------- */
  alliance: () => svgWrap(person({shirt: '#1f3c88', hairStyle: 'messy', hair: '#c49a5a', eyes: 'wide', mouth: 'wobbly',
      shirtExtra: `<circle cx="60" cy="66" r="2" fill="#ffd23f"/><circle cx="60" cy="76" r="2" fill="#ffd23f"/><circle cx="60" cy="86" r="2" fill="#ffd23f"/><path d="M40 60 l-4 -4 M80 60 l4 -4" stroke="#ffd23f" stroke-width="3"/>`,
      props: `<ellipse cx="60" cy="96" rx="22" ry="8" fill="#e8e8f0" stroke="${INK}" stroke-width="2"/><rect x="38" y="96" width="44" height="14" fill="#c23b3b" stroke="${INK}" stroke-width="2"/><ellipse cx="60" cy="110" rx="22" ry="6" fill="#c23b3b" stroke="${INK}" stroke-width="2"/><path d="M40 98 l10 10 l10 -10 l10 10 l10 -10" stroke="#ffd23f" stroke-width="2" fill="none"/>` +
        `<path d="M33 88 l14 6 M87 88 l-20 2" stroke="#d9b37a" stroke-width="3" stroke-linecap="round"/>` +
        `<text x="84" y="30" font-size="16" fill="#ffd23f" font-family="Rubik,sans-serif">?♪</text><text x="2" y="20" font-size="13" fill="#ff5fa2" font-family="Rubik,sans-serif" font-weight="700">BONK</text>`}), 'Hatless Alliancare'),
  phadder: () => svgWrap(
    `<g transform="translate(-14 -4)">${person({shirt: '#ff5fa2', hairStyle: 'short', hair: '#2b1d14', mouth: 'grin',
      props: `<path d="M88 88 v-62" stroke="${INK}" stroke-width="2.4"/><path d="M88 28 h22 l-6 7 l6 7 h-22z" fill="#ffd23f" stroke="${INK}" stroke-width="2"/>`})}</g>` +
    `<g transform="translate(70 46) scale(.55)">${person({shirt: '#4fe3c1', hairStyle: 'none', eyes: 'wide', mouth: 'o',
      hat: `<path d="M40 30 q20 -22 40 0z" fill="#4fe3c1" stroke="${INK}" stroke-width="2"/>`,
      shirtExtra: `<circle cx="60" cy="74" r="8" fill="#fff" stroke="${INK}" stroke-width="2"/><text x="56" y="79" font-size="12" font-weight="700" fill="${INK}" font-family="Rubik,sans-serif">0</text>`})}</g>`, 'Phadder and Nollan'),
  dare: () => svgWrap(
    `<path d="M0 104 q20 -6 40 0 t40 0 t40 0 v16 h-120z" fill="#5fbf5f"/>` + [8,22,36,50,70,88,104].map(x => `<path d="M${x} 104 l3 -9 l3 9 M${x+6} 104 l2 -6" stroke="#3f9f3f" stroke-width="2" fill="none"/>`).join('') +
    `<circle cx="104" cy="16" r="10" fill="#ffd23f"/><path d="M104 0 v4 M104 28 v4 M88 16 h4 M116 16 h4" stroke="#ffd23f" stroke-width="2"/>` +
    person({shirt: '#3a3a4a', skin: '#f3e6d8', hairStyle: 'hood', eyes: 'closed', mouth: 'o', sitting: true,
      arms: `<path d="M42 66 q-10 18 -4 34" stroke="#3a3a4a" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="38" cy="102" r="4.5" fill="#f3e6d8" stroke="${INK}" stroke-width="1.6"/><path d="M78 66 q8 10 6 20" stroke="#3a3a4a" stroke-width="9" fill="none" stroke-linecap="round"/>`,
      props: `<rect x="74" y="84" width="26" height="16" rx="2" fill="#9aa3b8" stroke="${INK}" stroke-width="2"/><rect x="72" y="99" width="30" height="4" rx="1" fill="#6b738a" stroke="${INK}" stroke-width="1.4"/><text x="78" y="95" font-size="7" fill="#4fe3c1" font-family="monospace">&gt;_</text>` +
        `<text x="4" y="14" font-size="11" fill="#fff" font-family="Rubik,sans-serif">it's... soft?</text>`}), 'D:are touching grass'),
  lindholmen: (v = 0) => svgWrap(person({shirt: ['#1d3557','#e9ecef','#264653'][v % 3], hairStyle: 'short', hair: '#6b4b2a', eyes: 'wide', mouth: 'flat',
      hat: [`<path d="M38 24 q22 -14 44 0 l2 6 h-48z" fill="#fff" stroke="${INK}" stroke-width="2"/><rect x="36" y="27" width="48" height="6" rx="2" fill="${INK}"/><circle cx="60" cy="22" r="3" fill="#ffd23f"/>`,
            `<path d="M38 26 q22 -18 44 0z" fill="#ffd23f" stroke="${INK}" stroke-width="2"/><rect x="34" y="25" width="52" height="5" rx="2" fill="#ffd23f" stroke="${INK}" stroke-width="2"/>`,
            `<path d="M40 22 q20 -12 40 0 v8 h-40z" fill="#1d3557" stroke="${INK}" stroke-width="2"/><path d="M40 30 h46 q-4 4 -8 4 h-38z" fill="${INK}"/><path d="M56 24 l4 -4 l4 4" stroke="#ffd23f" stroke-width="2" fill="none"/>`][v % 3],
      props: `<rect x="70" y="70" width="36" height="26" rx="2" fill="#f4e3b5" stroke="${INK}" stroke-width="2" transform="rotate(8 88 83)"/><path d="M76 78 q8 8 16 0 t12 6" stroke="#2a6fd6" stroke-width="2" fill="none" transform="rotate(8 88 83)"/><path d="M84 88 l4 -4 l4 4" stroke="#c23b3b" stroke-width="2" fill="none" transform="rotate(8 88 83)"/>` +
        `<text x="12" y="30" font-size="20" fill="#7cc4ff" font-family="Rubik,sans-serif" font-weight="700">?</text><path d="M10 100 q8 -4 16 0 t16 0" stroke="#7cc4ff" stroke-width="2" fill="none"/>`}), 'Lost Lindholmen student'),
  kajsaq: () => svgWrap(
    `<rect x="84" y="20" width="30" height="40" rx="3" fill="#c9c2d6" stroke="${INK}" stroke-width="2"/><text x="87" y="38" font-size="7.5" fill="${INK}" font-family="Rubik,sans-serif" font-weight="700">KAJSA</text><text x="87" y="50" font-size="7.5" fill="${INK}" font-family="Rubik,sans-serif" font-weight="700">BAREN</text>` +
    person({shirt: '#e0457b', hairStyle: 'long', hair: '#3b2a1e', eyes: 'sleepy', mouth: 'flat', sitting: true,
      props: `<rect x="14" y="58" width="22" height="18" rx="2" fill="#fff" stroke="${INK}" stroke-width="2"/><text x="17" y="71" font-size="10" font-weight="700" fill="#c23b3b" font-family="Rubik,sans-serif">3 h</text><path d="M25 76 v20" stroke="${INK}" stroke-width="2"/>` +
        `<text x="70" y="16" font-size="12" fill="#fff" opacity=".8" font-family="Rubik,sans-serif">z z z</text>`}), 'Kajsabaren queuer'),
  candy: () => svgWrap(person({shirt: '#ffd23f', hairStyle: 'short', hair: '#e07a2b', mouth: 'grin',
      props: `<path d="M76 74 h26 l-4 30 h-18z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M80 74 q9 -10 18 0" fill="none" stroke="${INK}" stroke-width="2"/>` +
        [[84,82,'#ff5fa2'],[94,86,'#4fe3c1'],[86,94,'#7cc4ff'],[96,96,'#ff5fa2']].map(([x,y,c]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${c}" stroke="${INK}" stroke-width="1"/>`).join('') +
        [[18,30,'#ff5fa2'],[28,52,'#4fe3c1'],[100,40,'#ffd23f']].map(([x,y,c]) => `<g transform="translate(${x} ${y}) rotate(20)"><ellipse rx="6" ry="4" fill="${c}" stroke="${INK}" stroke-width="1.4"/><path d="M-6 0 l-5 -4 v8z M6 0 l5 -4 v8z" fill="${c}" stroke="${INK}" stroke-width="1.2"/></g>`).join('')}), 'Candy giver'),
  tofsen: () => svgWrap(person({shirt: '#111', hairStyle: 'short', hair: '#d8d8d8', mouth: 'grin',
      shirtExtra: `<text x="46" y="80" font-size="9" fill="#ffd23f" font-family="Rubik,sans-serif" font-weight="700">TOFSEN</text>`,
      props: `<rect x="80" y="70" width="26" height="18" rx="3" fill="#3a3a4a" stroke="${INK}" stroke-width="2"/><circle cx="93" cy="79" r="6" fill="#7cc4ff" stroke="${INK}" stroke-width="2"/><circle cx="102" cy="72" r="2" fill="#ff3d3d"/>` +
        `<path d="M30 84 l-8 -14" stroke="${INK}" stroke-width="3"/><circle cx="20" cy="66" r="6" fill="#555" stroke="${INK}" stroke-width="2"/>` +
        `<path d="M66 4 h52 v22 h-34 l-8 8 v-8 h-10z" fill="#fff" stroke="${INK}" stroke-width="2"/><text x="70" y="20" font-size="11" fill="${INK}" font-family="Rubik,sans-serif">why tho?</text>`}), 'Tofsen reporter'),
  xp: () => svgWrap(person({shirt: '#f4f4f0', hairStyle: 'curly', hair: '#3a2a1e', eyes: 'wide', mouth: 'grin',
      shirtExtra: `<path d="M60 58 v38" stroke="#c9c9c0" stroke-width="2"/><ellipse cx="50" cy="74" rx="6" ry="4" fill="#3b3b3b" opacity=".55"/><ellipse cx="70" cy="88" rx="7" ry="4" fill="#3b3b3b" opacity=".5"/><circle cx="46" cy="90" r="3" fill="#3b3b3b" opacity=".5"/><circle cx="74" cy="66" r="2.5" fill="#3b3b3b" opacity=".45"/><ellipse cx="52" cy="46" rx="4" ry="2.5" fill="#3b3b3b" opacity=".45"/>`,
      props: `<circle cx="92" cy="84" r="14" fill="#1b1b1b" stroke="${INK}" stroke-width="2"/><circle cx="87" cy="79" r="4" fill="#fff" opacity=".35"/><rect x="88" y="66" width="8" height="5" fill="#555" stroke="${INK}" stroke-width="1.5"/><path d="M92 66 q4 -10 12 -10" stroke="#b08a5a" stroke-width="2" fill="none"/>` +
        `<path d="M104 56 l4 -4 M104 56 l6 1 M104 56 l1 -6 M104 56 l-3 -4" stroke="#ffd23f" stroke-width="2"/>` +
        [[14,20,'#ff5fa2'],[24,34,'#4fe3c1'],[10,46,'#ffd23f'],[30,14,'#7cc4ff']].map(([x,y,c]) => `<rect x="${x}" y="${y}" width="5" height="3" fill="${c}" transform="rotate(30 ${x} ${y})"/>`).join('')}), 'XP:are with a bomb'),
  elektro: () => svgWrap(
    `<rect x="70" y="28" width="34" height="34" rx="4" fill="#ffd23f" stroke="${INK}" stroke-width="2"/><path d="M90 32 l-10 14 h8 l-6 12 l14 -16 h-8 l6 -10z" fill="${INK}"/>` +
    ground() + `<circle cx="56" cy="52" r="18" fill="#f2c9a0" stroke="${INK}" stroke-width="2"/><path d="M38 50 q2 -20 18 -20 q16 0 18 20 q-6 -8 -18 -8 q-12 0 -18 8z" fill="#2b1d14" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M45 52 q4 3 8 0M59 52 q4 3 8 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M52 60 q4 3 8 0" stroke="${INK}" stroke-width="2" fill="none"/>` +
    `<path d="M10 112 q-6 -28 14 -40 q8 -18 28 -10 q18 -14 32 4 q22 0 22 22 q8 14 -2 24z" fill="#3f9f3f" stroke="${INK}" stroke-width="2"/>` +
    `<circle cx="30" cy="88" r="3" fill="#ff5fa2"/><circle cx="74" cy="84" r="3" fill="#ff5fa2"/><circle cx="54" cy="100" r="3" fill="#ffd23f"/>` +
    `<text x="14" y="26" font-size="12" fill="#fff" font-family="Rubik,sans-serif">...just a sec</text>`, 'Elektrostudent by the emblem'),
  kristna: () => svgWrap(person({shirt: '#7fb8e6', hairStyle: 'long', hair: '#a5672f', mouth: 'smile',
      props: `<rect x="82" y="62" width="14" height="30" rx="4" fill="#c23b3b" stroke="${INK}" stroke-width="2"/><rect x="84" y="58" width="10" height="6" rx="2" fill="#555"/>` +
        `<path d="M24 80 h16 l-2 14 h-12z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M40 83 q6 0 4 6 q-1 3 -5 3" fill="none" stroke="${INK}" stroke-width="2"/>` +
        `<path d="M28 74 q-3 -5 0 -10 M34 74 q-3 -5 0 -10" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`}), 'Kristna förening with coffee')
};

/* drinks: the "balls" */
const DRINK_ART = {
  lattol: `<svg viewBox="0 0 40 40"><path d="M10 8 h18 l-2 28 h-14z" fill="#f7e08a" stroke="${INK}" stroke-width="2"/><path d="M10 8 q9 -6 18 0 v4 h-18z" fill="#fff" stroke="${INK}" stroke-width="1.6"/><path d="M28 14 q8 0 6 10 q-1 5 -7 5" fill="none" stroke="${INK}" stroke-width="2"/></svg>`,
  starkol: `<svg viewBox="0 0 40 40"><path d="M10 8 h18 l-2 28 h-14z" fill="#e39a2d" stroke="${INK}" stroke-width="2"/><path d="M10 8 q9 -6 18 0 v4 h-18z" fill="#fff" stroke="${INK}" stroke-width="1.6"/><path d="M28 14 q8 0 6 10 q-1 5 -7 5" fill="none" stroke="${INK}" stroke-width="2"/><path d="M14 16 v14" stroke="#fff" stroke-width="2" opacity=".5"/></svg>`,
  cider: `<svg viewBox="0 0 40 40"><rect x="11" y="6" width="18" height="30" rx="4" fill="#9fd36a" stroke="${INK}" stroke-width="2"/><rect x="11" y="15" width="18" height="10" fill="#ff5fa2"/><ellipse cx="20" cy="7" rx="7" ry="2" fill="#ccc" stroke="${INK}" stroke-width="1.4"/></svg>`,
  shot: `<svg viewBox="0 0 40 40"><path d="M12 12 h16 l-3 22 h-10z" fill="#ffffffcc" stroke="${INK}" stroke-width="2"/><path d="M13.5 20 h13 l-2 13 h-9z" fill="#c23b3b"/></svg>`,
  coffee: `<svg viewBox="0 0 40 40"><path d="M9 14 h20 l-3 20 h-14z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M29 17 q7 0 5 7 q-1 4 -6 4" fill="none" stroke="${INK}" stroke-width="2"/><path d="M15 10 q-2 -4 1 -7 M21 10 q-2 -4 1 -7" stroke="#bbb" stroke-width="2" fill="none"/><rect x="11" y="16" width="16" height="4" fill="#6b4226"/></svg>`,
  candy: `<svg viewBox="0 0 40 40"><g transform="rotate(20 20 20)"><ellipse cx="20" cy="20" rx="8" ry="6" fill="#ff5fa2" stroke="${INK}" stroke-width="2"/><path d="M12 20 l-7 -5 v10z M28 20 l7 -5 v10z" fill="#ff5fa2" stroke="${INK}" stroke-width="1.6"/></g></svg>`,
  hat: `<svg viewBox="0 0 40 40"><path d="M8 24 q12 -16 24 0z" fill="#1f3c88" stroke="${INK}" stroke-width="2"/><rect x="6" y="23" width="28" height="5" rx="2" fill="${INK}"/><circle cx="20" cy="13" r="3" fill="#ffd23f"/></svg>`
};

/* ---------- Prof. Jämvikt, the 80-year-old game theory professor ---------- */
ART.prof = (board = true) => svgWrap(person({shirt: '#f4f4f0', pants: '#6b6458', hairStyle: 'none', skin: '#f0c8a4', eyes: 'happy', mouth: 'smile',
  back: !board ? '' : `<rect x="72" y="20" width="42" height="34" rx="2" fill="#2f5d3a" stroke="${INK}" stroke-width="2"/>` +
        `<path d="M93 23 v28 M75 37 h36" stroke="#e8f0e0" stroke-width="1.2"/>` +
        `<text x="83" y="34" font-size="8" fill="#fff" text-anchor="middle" font-family="monospace">3,3</text><text x="103" y="34" font-size="8" fill="#fff" text-anchor="middle" font-family="monospace">0,5</text>` +
        `<text x="83" y="48" font-size="8" fill="#fff" text-anchor="middle" font-family="monospace">5,0</text><text x="103" y="48" font-size="8" fill="#ffd23f" text-anchor="middle" font-family="monospace">1,1</text>`,
  shirtExtra: `<path d="M60 58 v38" stroke="#c9c9c0" stroke-width="2"/><path d="M52 58 l8 12 l8 -12" fill="#b23a3a" stroke="${INK}" stroke-width="1.5"/><circle cx="72" cy="80" r="1.6" fill="${INK}"/><circle cx="72" cy="88" r="1.6" fill="${INK}"/>`,
  hat: `<path d="M41 40 q-6 -16 6 -22 q-6 10 0 12 M79 40 q6 -16 -6 -22 q6 10 0 12" fill="#eee" stroke="${INK}" stroke-width="1.6"/>` +           // white tufts
       `<path d="M46 48 q14 26 28 0 q-4 8 -14 8 q-10 0 -14 -8z" fill="#f2f2f2" stroke="${INK}" stroke-width="1.6"/>` +                       // beard
       `<circle cx="52" cy="37" r="6" fill="none" stroke="${INK}" stroke-width="1.8"/><circle cx="68" cy="37" r="6" fill="none" stroke="${INK}" stroke-width="1.8"/><path d="M58 37 h4" stroke="${INK}" stroke-width="1.8"/>`,
  props: `<rect x="26" y="78" width="4" height="12" rx="1" fill="#fff" stroke="${INK}" stroke-width="1.2" transform="rotate(-25 28 84)"/>`}), 'Professor Jämvikt');

/* a Pubéball: a ball whose top is a glass of beer */
const pubeball = (x, y, r = 11, top = '#f2a93b') => `<g transform="translate(${x} ${y})">
  <circle r="${r}" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <path d="M${-r} 0 a${r} ${r} 0 0 1 ${2*r} 0z" fill="${top}" stroke="${INK}" stroke-width="2"/>
  <path d="M${-r*.75} ${-r*.66} q${r*.4} ${-r*.35} ${r*.75} 0 q${r*.4} ${-r*.35} ${r*.75} 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M${-r} 0 h${2*r}" stroke="${INK}" stroke-width="2.4"/><circle r="${r*.3}" fill="#fff" stroke="${INK}" stroke-width="2"/></g>`;
ART.ball = (top) => `<svg viewBox="-14 -14 28 28">${pubeball(0, 0, 11, top)}</svg>`;

/* the professor's lab: five Pubéballs on a table */
ART.lab = () => `<svg viewBox="0 0 320 170" role="img" aria-label="Professor Jämvikt's lab with five Pubéballs on a table">
  <rect width="320" height="170" fill="#e8e0c8"/>
  ${[0,1,2,3,4,5,6,7,8,9].map(i => `<rect x="${i*32}" y="0" width="32" height="96" fill="${i % 2 ? '#d8ccaa' : '#e2d7b8'}"/>`).join('')}
  <rect x="0" y="96" width="320" height="74" fill="#b88a58"/>${[0,1,2,3,4,5,6,7].map(i => `<path d="M${i*40} 96 v74" stroke="#9a7046" stroke-width="2"/>`).join('')}
  <rect x="16" y="14" width="70" height="56" fill="#2f5d3a" stroke="${INK}" stroke-width="3"/><path d="M51 18 v48 M20 42 h62" stroke="#e8f0e0" stroke-width="1.5"/>
  <text x="35" y="34" font-size="10" fill="#fff" text-anchor="middle" font-family="monospace">3,3</text><text x="67" y="34" font-size="10" fill="#fff" text-anchor="middle" font-family="monospace">0,5</text>
  <text x="35" y="58" font-size="10" fill="#fff" text-anchor="middle" font-family="monospace">5,0</text><text x="67" y="58" font-size="10" fill="#ffd23f" text-anchor="middle" font-family="monospace">1,1</text>
  <rect x="236" y="10" width="66" height="70" fill="#7a5532" stroke="${INK}" stroke-width="3"/>${[0,1,2].map(i => `<rect x="240" y="${16+i*21}" width="58" height="4" fill="#5c3f24"/>${[0,1,2,3,4].map(k => `<rect x="${243+k*11}" y="${4+i*21}" width="8" height="12" fill="${['#c84a4a','#4a7ac8','#e8b84a','#4aa86a','#9a5ac8'][(k+i)%5]}" stroke="${INK}" stroke-width="1"/>`).join('')}`).join('')}
  <g transform="translate(118 4) scale(.82)">${ART.prof(false).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
  <rect x="40" y="112" width="240" height="26" rx="3" fill="#8f5f34" stroke="${INK}" stroke-width="3"/><rect x="40" y="108" width="240" height="10" rx="3" fill="#a8743f" stroke="${INK}" stroke-width="3"/>
  <rect x="52" y="136" width="10" height="26" fill="#7a5030" stroke="${INK}" stroke-width="2"/><rect x="258" y="136" width="10" height="26" fill="#7a5030" stroke="${INK}" stroke-width="2"/>
  ${[0,1,2,3,4].map(i => pubeball(80 + i*40, 100, 11)).join('')}
</svg>`;

/* the player on the map: a little trainer with a cap (map units) */
ART.trainer = () => {
  const px = 1.7, rows = [
    '..RRRRR..', '.RRRRRRR.', '.RWWRRRRR', '..SSSSS..', '..SKSKS..', '..SSSSS..', '.BBBBBBB.', 'SBBBYBBBS', '..BBBBB..', '..NN.NN..', '..KK.KK..'];
  const pal = {R: '#e04848', W: '#fff', S: '#f2c9a0', K: '#202030', B: '#3a6ad8', Y: '#ffd23f', N: '#404a6a'};
  let o = `<ellipse cx="0" cy="${rows.length*px/2 - 1}" rx="7" ry="2.4" fill="#0004"/>`;
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') o += `<rect x="${(x - 4.5)*px}" y="${(y - rows.length/2)*px - 6}" width="${px+.05}" height="${px+.05}" fill="${pal[c]}"/>`; }));
  return o;
};

/* ---------- rival: "Our model", the bot from the main game ---------- */
ART.rival = () => svgWrap(ground() +
  `<rect x="44" y="92" width="10" height="18" rx="2" fill="#5a6476" stroke="${INK}" stroke-width="2"/><rect x="66" y="92" width="10" height="18" rx="2" fill="#5a6476" stroke="${INK}" stroke-width="2"/>` +
  `<path d="M40 66 q-14 8 -10 22" stroke="#8a9ab0" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M80 66 q14 8 10 22" stroke="#8a9ab0" stroke-width="8" fill="none" stroke-linecap="round"/>` +
  `<rect x="38" y="56" width="44" height="40" rx="6" fill="#4aa8ff" stroke="${INK}" stroke-width="2"/><rect x="46" y="64" width="28" height="16" rx="2" fill="#0b1d33"/>` +
  `<path d="M49 76 l5 -6 l5 3 l5 -7 l6 4" stroke="#3cf08a" stroke-width="2" fill="none"/>` +
  `<rect x="40" y="18" width="40" height="34" rx="8" fill="#b8c4d6" stroke="${INK}" stroke-width="2"/><rect x="46" y="26" width="28" height="14" rx="3" fill="#0b1d33"/>` +
  `<circle cx="54" cy="33" r="3.5" fill="#ff5f5f"/><circle cx="66" cy="33" r="3.5" fill="#ff5f5f"/><path d="M52 46 h16" stroke="${INK}" stroke-width="2"/>` +
  `<path d="M60 18 v-8" stroke="${INK}" stroke-width="2"/><circle cx="60" cy="8" r="4" fill="#ffd23f" stroke="${INK}" stroke-width="2"/>` +
  `<text x="60" y="92" font-size="8" text-anchor="middle" fill="#fff" font-family="monospace" font-weight="700">PAR-BOT</text>`, 'Our model, the rival');

/* ---------- section spirits (Helgon): the gym leaders. Colour and letter per section ---------- */
ART.helgon = (col = '#7a3fd1', letter = '?') => svgWrap(person({shirt: col, hairStyle: 'long', hair: '#f2e6c8', eyes: 'closed', mouth: 'smile', skin: '#f6dcc0',
  back: `<ellipse cx="60" cy="16" rx="22" ry="6" fill="none" stroke="#ffd23f" stroke-width="4"/><path d="M30 104 q30 -14 60 0" fill="${col}" opacity=".35"/>`,
  shirtExtra: `<circle cx="60" cy="76" r="11" fill="#fff" stroke="${INK}" stroke-width="2"/><text x="60" y="${letter.length > 2 ? 79.5 : 81}" font-size="${letter.length > 3 ? 7.5 : letter.length > 2 ? 9 : letter.length > 1 ? 11 : 14}" text-anchor="middle" font-weight="800" fill="${INK}" font-family="sans-serif">${letter}</text>`}), 'Section spirit ' + letter);

/* ---------- items ---------- */
DRINK_ART.water = `<svg viewBox="0 0 40 40"><path d="M13 10 h14 l-1 26 h-12z" fill="#cfeeff" stroke="${INK}" stroke-width="2"/><path d="M14 20 h12 l-.6 15 h-10.8z" fill="#7cc4ff"/><rect x="15" y="5" width="10" height="6" rx="1" fill="#4aa8ff" stroke="${INK}" stroke-width="2"/></svg>`;
DRINK_ART.kebab = `<svg viewBox="0 0 40 40"><path d="M8 14 q12 -10 24 0 l-4 20 q-8 4 -16 0z" fill="#f2d39a" stroke="${INK}" stroke-width="2"/><path d="M12 16 q8 4 16 0" stroke="#8a4a2a" stroke-width="5" stroke-linecap="round"/><path d="M13 20 q7 3 14 0" stroke="#5fb85f" stroke-width="3" stroke-linecap="round"/><path d="M14 24 q6 2 12 0" stroke="#e04848" stroke-width="2.5" stroke-linecap="round"/></svg>`;
DRINK_ART.kr = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#ffd23f" stroke="${INK}" stroke-width="2"/><circle cx="20" cy="20" r="10" fill="none" stroke="#d99a1a" stroke-width="2"/><text x="20" y="24.5" font-size="11" text-anchor="middle" font-weight="800" fill="${INK}" font-family="sans-serif">kr</text></svg>`;
