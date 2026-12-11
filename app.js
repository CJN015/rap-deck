// ================= RAP DECK – application =================
import { CARDS } from './cards.js';
import { api, DEMO, niceError, parisDay, prevDay } from './api.js';
import { sfx, isMuted, setMuted, unlock } from './sfx.js';
import { ARTISTS, loadPool, shuffle } from './deezer.js';
import { ACHIEVEMENTS } from './achievements.js';

const $app = document.getElementById('app');
const BY = Object.fromEntries(CARDS.map(c => [c.num, c]));
const RANK = { C: 0, R: 1, E: 2, L: 3, S: 4 };
const RNAME = { S: 'Secrète', L: 'Légendaire', E: 'Épique', R: 'Rare', C: 'Commune' };
const esc = (s) => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// ---------- thèmes de rareté ----------
const dots = (c) => `radial-gradient(${c} 1.2px, transparent 1.5px) 0 0 / 8px 8px, `;
const TH = {
  S: { up: 'SECRÈTE', sym: '✦', accent: '#7AF0FF', line: '2px solid #FF6AD5', line2: '1.5px solid #7AF0FF', glowC: '#FF6AD5', sil: '#2A2A40', bg: 'repeating-linear-gradient(115deg, #FF6AD514 0 10px, #7AF0FF14 10px 20px, transparent 20px 40px), ' + dots('#FFFFFF1A') + 'radial-gradient(circle at 50% 30%, #1B1B2E, #06060A 75%)', mini: 'radial-gradient(circle at 50% 30%, #1B1B2E, #06060A 75%)', silM: '#2A2A40' },
  L: { up: 'LÉGENDAIRE', sym: '★★', accent: '#F5C542', line: '2px solid #F5C542', line2: '1px solid #F5C54266', glowC: '#F5C542', sil: '#6B5320', bg: dots('#F7D7742A') + 'radial-gradient(circle at 50% 30%, #4A3812, #120D06 75%)', mini: 'radial-gradient(circle at 50% 30%, #4A3812, #120D06 75%)', silM: '#6B5320' },
  E: { up: 'ÉPIQUE', sym: '★', accent: '#C9A7FF', line: '1.5px solid #B98CFF', line2: '0 solid transparent', glowC: '#B98CFF', sil: '#5A3A9E', bg: 'repeating-linear-gradient(120deg, #FFFFFF08 0 14px, transparent 14px 28px), ' + dots('#C9A7FF22') + 'radial-gradient(circle at 50% 30%, #3A2470, #140D24 75%)', mini: 'radial-gradient(circle at 50% 30%, #3A2470, #140D24 75%)', silM: '#5A3A9E' },
  R: { up: 'RARE', sym: '◆', accent: '#6FA6FF', line: '1.5px solid #4C8DFF', line2: '0 solid transparent', glowC: '#4C8DFF', sil: '#2E4A7A', bg: dots('#6FA6FF22') + 'radial-gradient(circle at 50% 30%, #1F3358, #0D1424 75%)', mini: 'radial-gradient(circle at 50% 30%, #1F3358, #0D1424 75%)', silM: '#2E4A7A' },
  C: { up: 'COMMUNE', sym: '●', accent: '#B4B4BC', line: '1.5px solid #8C8C94', line2: '0 solid transparent', glowC: '', sil: '#4A4A53', bg: dots('#FFFFFF14') + '#2B2B31', mini: '#2A2A2A', silM: '#4A4A53' },
};
const glowOf = (r, big) => TH[r].glowC ? `0 0 0 2px ${TH[r].glowC}, 0 0 ${big ? 70 : 34}px ${TH[r].glowC}` : '0 14px 40px rgba(0,0,0,.6)';
// Photos : NNN.webp (grande carte) et NNN-mini.webp (miniatures) à la racine du site, ou dans un dossier photos/.
const PHOTO_ALIAS = {};
const PHOTO_MISSING = new Set([]);
const photoSrc = (c, big) => PHOTO_MISSING.has(c.num) ? null : `${PHOTO_ALIAS[c.num] || c.num}${big ? '' : '-mini'}.webp`;
const photo = (c, big, w, color, style) => { const src = photoSrc(c, big); return src ? `<img class="ph" src="${src}" alt="" loading="lazy" decoding="async" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='photos/'+this.src.split('/').pop()}else{this.remove()}">` : sil(w, color, style); };
const sil = (w, color, style) => `<svg class="sil" aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 170 170" style="${style}"><circle cx="85" cy="58" r="38" fill="${color}"/><path d="M8 170c0-46 34-74 77-74s77 28 77 74z" fill="${color}"/></svg>`;

function cardBig(c, cls = '', holo = false) {
  const t = TH[c.r];
  return `<div class="card ${cls}" style="background:${t.bg};box-shadow:${glowOf(c.r, c.r === 'L' || c.r === 'S')}">
${photo(c, true, 330, t.sil, 'left:-33px;top:33px')}
<div class="ln" style="inset:7px;border:${t.line}"></div><div class="ln" style="inset:10px;border-radius:7px;border:${t.line2}"></div>
<div class="note"><b style="color:${t.accent}">${c.note}</b><small>NOTE</small></div>
<span class="rar" style="background:${t.accent}">${t.up} ${t.sym}</span>
<div class="foot"><span class="nm">${esc(c.name)}</span>
<div class="loc"><svg aria-hidden="true" width="10" height="12" viewBox="0 0 10 12"><path d="M5 0.5a4 4 0 0 0-4 4c0 3 4 7 4 7s4-4 4-7a4 4 0 0 0-4-4z" fill="none" stroke="${t.accent}" stroke-width="1.3"/><circle cx="5" cy="4.5" r="1.3" fill="${t.accent}"/></svg><span>${esc(c.ville)} (${esc(c.dep)})</span><span style="color:#C9C9D2">·</span><span style="color:${t.accent}">${esc(c.label)}</span></div>
<div class="stats"><div><b>${c.aud}</b><small>auditeurs</small></div><div><b>${c.dia}</b><small>diamant</small></div><div><b>${c.pla}</b><small>platine</small></div><div><b>${c.or}</b><small>or</small></div></div>
<span class="serial">RAP DECK · SÉRIE 1 · ${c.num}/051</span></div>
${holo ? '<div class="holo"></div>' : ''}</div>`;
}
function cardMini(c, { tag = 'div', badge = '', attrs = '', cls = '', style = '' } = {}) {
  const t = TH[c.r];
  return `<${tag} class="mini ${cls}" ${attrs} style="border-color:${t.accent};background:${t.mini};${style}" aria-label="${esc(c.name)}, ${RNAME[c.r]}, note ${c.note}">
${photo(c, false, 120, t.silM, '')}
<div class="top"><span class="nt" style="color:${t.accent}">${c.note}</span>${badge}</div>
<div class="bt"><b>${esc(c.name)}</b><span>${c.num} · ${esc(c.dep)}</span></div></${tag}>`;
}
const cardBack = (cls = '', glow = '') => `<div class="back ${cls}" style="box-shadow:${glow}"><div><div class="vinyl" aria-hidden="true"><i></i></div><div class="lg"><b>RAP</b><b>DECK</b></div><span class="s1">SÉRIE 1</span></div></div>`;

// ---------- icônes ----------
const IC = {
  home: (on) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 10.5L12 4l8 6.5V20h-5.5v-6h-5v6H4z"/></svg>`,
  run: () => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l5 3.5-5 3.5z" fill="currentColor"/></svg>`,
  coll: (on) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="4" y="4" width="7" height="9" rx="1.5"/><rect x="13" y="4" width="7" height="9" rx="1.5"/><rect x="4" y="15" width="16" height="5" rx="1.5"/></svg>`,
  trophy: () => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8 20h8"/></svg>`,
  check: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  gift: `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#E63322" stroke-width="1.8" stroke-linejoin="round"><rect x="2.5" y="7" width="13" height="8.5" rx="1"/><path d="M1.5 4.5h15V7h-15zM9 4.5v11M9 4.5C7 1 4 2 5.5 4.5M9 4.5C11 1 14 2 12.5 4.5"/></svg>`,
  play: `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M5 3l8 5-8 5z" fill="#fff"/></svg>`,
  tick: `<svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="11" fill="#E63322"/><path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

// ================= état =================
const S = { view: 'boot', profile: null, counts: {}, recent: [], sheet: false, toast: null, authMode: 'login', authErr: '', busy: false };
const col = { mode: 'num', filter: 'Tout', detail: null };
let B = null;   // booster en cours
let RUN = null; // run en cours

async function refresh() {
  const { profile, rows } = await api.load();
  S.profile = profile;
  S.counts = Object.fromEntries(rows.map(r => [r.card_num, r.qty]));
  S.friends = await api.friends().catch(() => S.friends || []);
  S.claimed = await api.achievements().catch(() => S.claimed || []);
  S.recent = rows.slice().sort((a, b) => (b.last_at || '').localeCompare(a.last_at || '')).slice(0, 3).map(r => r.card_num);
}
function toast(msg) { S.toast = { msg, id: Date.now() }; render(); setTimeout(() => { if (S.toast && Date.now() - S.toast.id >= 2100) { S.toast = null; render(); } }, 2200); }
function go(view) { if (!['bt', 'pf', 'ps'].includes(view)) stopGame(); S.view = view; S.sheet = false; col.detail = null; render(); const sc = $app.querySelector('.scroll'); if (sc) sc.scrollTop = 0; }

// ================= écrans =================
function achProgress(a) {
  const p = S.profile || {}, owned = S.counts || {};
  let have = 0, need = 0;
  if (a.type === 'set') { need = a.req.length; have = a.req.filter(n => owned[n]).length; }
  else {
    need = a.req;
    if (a.type === 'cards') have = Object.keys(owned).length;
    else if (a.type === 'friends') have = (S.friends || []).filter(f => f.status === 'accepted').length;
    else if (a.type === 'streak') have = streakInfo().streak;
    else have = p[a.type] || 0;
  }
  return { have: Math.min(have, need), need, done: have >= need, claimed: (S.claimed || []).includes(a.code) };
}
const claimable = () => ACHIEVEMENTS.filter(a => { const r = achProgress(a); return r.done && !r.claimed; });
const pendingIn = () => (S.friends || []).filter(f => f.status === 'pending' && f.incoming).length;
function nav() {
  const v = S.view, t = (id, icon, label) => `<button data-a="nav" data-v="${id}" class="${v === id ? 'on' : ''}" ${v === id ? 'aria-current="page"' : ''}>${icon}${label}</button>`;
  const gv = ['games', 'run', 'bt', 'pf', 'ps', 'setlist'].includes(v);
  const jeux = `<button data-a="nav" data-v="games" class="${gv ? 'on' : ''}" ${gv ? 'aria-current="page"' : ''}>${IC.run()}Jeux</button>`;
  return `<nav class="nav">${t('home', IC.home(v === 'home'), 'Accueil')}${jeux}${t('collection', IC.coll(v === 'collection' || v === 'succes'), 'Collection' + (claimable().length ? ' <i class="ndot"></i>' : ''))}${t('rank', IC.trophy(), 'Classement' + (pendingIn() ? ' <i class="ndot"></i>' : ''))}</nav>`;
}

// ---------- connexion ----------
function viewAuth() {
  const sign = S.authMode === 'signup';
  return `<form class="auth" id="authform" autocomplete="on">
<div class="logo" aria-label="Rap Deck"><span>RAP</span><span>DECK</span></div>
<div class="tabs"><button type="button" class="chip ${!sign ? 'on' : ''}" data-a="authmode" data-v="login">Connexion</button><button type="button" class="chip ${sign ? 'on' : ''}" data-a="authmode" data-v="signup">Créer un compte</button></div>
<div class="field"><label for="pseudo">Pseudo</label><input id="pseudo" name="username" autocomplete="username" required minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" placeholder="3 à 16 lettres, chiffres ou _"></div>
<div class="field"><label for="pw">Mot de passe</label><input id="pw" name="password" type="password" autocomplete="${sign ? 'new-password' : 'current-password'}" required minlength="6" placeholder="6 caractères minimum"></div>
<div class="err" role="alert">${esc(S.authErr)}</div>
<button class="btn btn-red full" type="submit" ${S.busy ? 'disabled' : ''}>${S.busy ? '…' : sign ? 'Créer mon compte' : 'Se connecter'}</button>
${sign ? '<p class="muted small" style="margin:0;text-align:center">Ton pseudo est visible par les autres joueurs. Retiens bien ton mot de passe : il n\'y a pas d\'e-mail pour le récupérer.</p>' : ''}
${DEMO ? '<p class="demo">Mode démo : la base de données n\'est pas encore branchée, la partie est sauvegardée sur cet appareil uniquement.</p>' : ''}
</form>`;
}

// ---------- accueil ----------
function parisSecondsLeft() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t) => +p.find(x => x.type === t).value;
  return 86400 - (g('hour') * 3600 + g('minute') * 60 + g('second'));
}
const fmtLeft = (s) => [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':');
function streakInfo() {
  const p = S.profile, today = parisDay();
  const opened = p.last_daily === today;
  const alive = opened || p.last_daily === prevDay(today);
  const streak = alive ? p.streak : 0;
  let filled = streak % 7; if (opened && streak > 0 && filled === 0) filled = 7;
  return { opened, streak, filled };
}
function viewHome() {
  const p = S.profile, { opened, streak, filled } = streakInfo();
  const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
  const greet = h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir';
  const owned = Object.keys(S.counts).length;
  const days = Array.from({ length: 7 }, (_, i) => {
    const done = i < filled, today = !opened && i === filled, gift = i === 6 && !done;
    return `<div class="day" style="${today ? 'color:#fff' : ''}"><div class="dot ${done ? 'done' : today ? 'today' : ''}">${done ? IC.check : gift ? IC.gift : ''}</div>J${i + 1}</div>`;
  }).join('');
  const left = opened ? 7 - filled : 7 - filled;
  const streakTxt = filled === 7 ? 'Booster bonus gagné' : `Booster bonus dans ${left} j`;
  const hero = opened
    ? `<span class="small" style="color:#FFB3AA;font-weight:600">Prochain booster dans</span><span class="countdown" id="cd">${fmtLeft(parisSecondsLeft())}</span><span class="small" style="color:#D9C2BF">Reviens demain pour garder ta série.</span>`
    : `<span class="small" style="color:#FFB3AA;font-weight:600">Disponible</span><span style="font-size:22px;font-weight:800;line-height:1.1">Booster du jour</span><span class="small" style="color:#D9C2BF">5 cartes, dont 1 Rare ou mieux.</span><button class="btn btn-white btn-sm" style="align-self:flex-start;margin-top:6px;height:40px;font-weight:800;font-size:15px" data-a="open" data-v="daily">Ouvrir</button>`;
  const recent = S.recent.length
    ? `<div class="grid3">${S.recent.map(n => cardMini(BY[n], { tag: 'button', attrs: `data-a="detail" data-v="${n}"` })).join('')}</div>`
    : `<p class="muted small" style="margin:0">Ouvre ton premier booster pour commencer ta collection.</p>`;
  return `<div class="screen"><div class="scroll">
<div class="between"><div class="row" style="gap:10px"><button class="avatar" data-a="sheet" aria-label="Mon compte">${esc(p.pseudo.charAt(0))}</button><span style="font-size:26px;font-weight:800;letter-spacing:-.5px">${greet}</span></div><div class="row" style="gap:8px"><button data-a="mute" aria-label="${isMuted() ? 'Activer le son' : 'Couper le son'}" style="width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.35);color:#fff;display:flex;align-items:center;justify-content:center">${isMuted() ? '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>' : '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'}</button><span class="pill">${p.points} pts</span></div></div>
${p.welcome_done === false ? `<div class="hero" style="background:linear-gradient(135deg,#E63322,#7A1F17 75%)"><div style="flex:1;display:flex;flex-direction:column;gap:6px"><span class="small" style="color:#FFE1DC;font-weight:700">Bienvenue ${esc(p.pseudo)} !</span><span style="font-size:22px;font-weight:800;line-height:1.1">Pack de bienvenue</span><span class="small" style="color:#FFE1DC">5 Communes différentes offertes pour démarrer ta collection et jouer au Run.</span><button class="btn btn-white btn-sm" style="align-self:flex-start;margin-top:6px;height:40px;font-weight:800;font-size:15px" data-a="open" data-v="welcome">Ouvrir</button></div></div>` : ''}
<div class="hero"><div class="minipack" aria-hidden="true"><div class="band"></div><div class="lg"><b>RAP</b><b>DECK</b></div><div class="ft"></div></div><div style="flex:1;display:flex;flex-direction:column;gap:6px">${hero}</div></div>
${p.bonus_boosters > 0 ? `<div class="tile buyrow" style="background:#3A1410"><span class="packicon" aria-hidden="true"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:15px;font-weight:700">Booster bonus${p.bonus_boosters > 1 ? ' ×' + p.bonus_boosters : ''}</span><span class="small muted">Gagné grâce à ta série de 7 jours</span></span><button class="btn btn-red btn-sm" data-a="open" data-v="bonus">Ouvrir</button></div>` : ''}
<div style="display:flex;flex-direction:column;gap:10px"><div class="between" style="align-items:baseline"><span class="h2">Série de ${streak} jour${streak > 1 ? 's' : ''}</span><span class="small muted">${streakTxt}</span></div><div class="days">${days}</div></div>
<div class="grid2">
<button class="tile gtile" data-a="nav" data-v="games"><span class="playc">${IC.play}</span><span style="display:flex;flex-direction:column;gap:2px"><span style="font-size:17px;font-weight:800">Jeux</span><span class="small muted">Record : manche ${p.record}</span><span class="small muted">${runPtsToday()}/100 pts aujourd'hui</span></span></button>
<button class="tile gtile" data-a="nav" data-v="collection"><span style="font-family:Anton,sans-serif;font-size:30px;line-height:40px">${owned}<span style="font-size:18px;color:#6A6A6A">/51</span></span><span style="display:flex;flex-direction:column;gap:6px;width:100%"><span style="font-size:17px;font-weight:800">Collection</span><span class="bar" style="height:4px"><i style="width:${Math.round(owned / 51 * 100)}%"></i></span></span></button>
</div>
<div class="tile buyrow"><span class="packicon" aria-hidden="true"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:15px;font-weight:700">Booster supplémentaire</span><span class="small muted">100 pts · 5 cartes</span></span><button class="btn btn-sm ${p.points >= 100 ? 'btn-red' : 'btn-off'}" data-a="open" data-v="buy" ${p.points >= 100 ? '' : 'disabled'}>Acheter</button></div>
<div style="display:flex;flex-direction:column;gap:12px"><span class="h2">Dernières cartes</span>${recent}</div>
</div>${detailOverlay()}${sheet()}</div>`;
}
function sheet() {
  if (!S.sheet) return '';
  return `<div class="sheet" data-a="closesheet"><div data-stop="1"><span class="h2">${esc(S.profile.pseudo)}</span><span class="small muted">Record : manche ${S.profile.record} · ${Object.keys(S.counts).length}/51 cartes</span><button class="btn btn-ghost full" data-a="nav" data-v="friends">Mes amis${pendingIn() ? ' (' + pendingIn() + ' demande' + (pendingIn() > 1 ? 's' : '') + ')' : ''}</button><button class="btn btn-ghost full" data-a="mute">${isMuted() ? 'Son coupé · activer' : 'Son activé · couper'}</button><button class="btn btn-ghost full" data-a="logout">Se déconnecter</button><button class="btn full" style="background:none;color:var(--t2)" data-a="closesheet">Fermer</button></div></div>`;
}

// ---------- collection ----------
function viewCollection() {
  const p = S.profile, counts = S.counts;
  const all = CARDS.map(c => ({ ...c, n: counts[c.num] || 0 }));
  const mine = all.filter(x => x.n > 0);
  const order = ['S', 'L', 'E', 'R', 'C'];
  const rc = order.map(r => `<span style="color:${TH[r].accent}">${TH[r].sym} ${mine.filter(x => x.r === r).length}/${all.filter(x => x.r === r).length}</span>`).join('');
  const uniq = (a) => a.filter((v, i) => a.indexOf(v) === i);
  const key = (x) => col.mode === 'rar' ? RNAME[x.r] : col.mode === 'dep' ? x.dep : x.label;
  let values = [];
  if (col.mode === 'rar') values = order.map(r => RNAME[r]);
  if (col.mode === 'dep') values = uniq(mine.map(x => x.dep)).sort((a, b) => parseInt(a) - parseInt(b));
  if (col.mode === 'lab') values = uniq(mine.map(x => x.label)).sort();
  const list = col.mode === 'num' ? all : mine.filter(x => col.filter === 'Tout' || key(x) === col.filter);
  const grid = list.map(x => x.n > 0
    ? cardMini(x, { tag: 'button', attrs: `data-a="detail" data-v="${x.num}"`, badge: x.n > 1 ? `<span class="badge">×${x.n}</span>` : '' })
    : `<div class="locked" aria-label="Carte inconnue"><b>?</b><span>${x.num}</span></div>`).join('');
  const dup = mine.reduce((s, x) => s + (x.n - 1) * { C: 5, R: 10, E: 25, L: 60, S: 100 }[x.r], 0);
  const pct = Math.round(mine.length / 51 * 100);
  const modes = [['num', 'Numéro'], ['rar', 'Rareté'], ['dep', 'Départ.'], ['lab', 'Label']].map(m => `<button class="chip ${col.mode === m[0] ? 'on' : ''}" data-a="cmode" data-v="${m[0]}">${m[1]}</button>`).join('');
  const chips = col.mode === 'num' ? '' : `<div class="chips">${['Tout'].concat(values).map(v => `<button class="chip line ${col.filter === v ? 'on' : ''}" data-a="cfilter" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>`;
  return `<div class="screen">
<div style="padding:22px 16px 10px;display:flex;flex-direction:column;gap:14px">
<div class="between"><h1 class="h1">Collection</h1><div class="row" style="gap:8px"><button class="pill" style="border:0;color:#fff;position:relative;${claimable().length ? 'background:var(--red)' : ''}" data-a="nav" data-v="succes">🏅 Succès${claimable().length ? ' · ' + claimable().length : ''}</button><span class="pill">${p.points} pts</span></div></div>
<div style="display:flex;flex-direction:column;gap:6px"><div class="between small"><span class="muted">Série 1 · <b style="color:#fff">${mine.length}</b> / 51 cartes</span><span class="muted">${pct} %</span></div><div class="bar"><i style="width:${pct}%"></i></div><div class="between" style="font-size:12px;font-weight:600">${rc}</div></div>
<div class="chips">${modes}</div>${chips}
</div>
<div class="scroll" style="padding-top:4px;padding-bottom:90px;gap:0"><div class="grid3 wide">${grid}</div>${list.length ? '' : '<p class="muted small" style="text-align:center;margin-top:30px">Aucune carte trouvée pour l\'instant dans ce filtre.</p>'}</div>
<div style="position:absolute;left:0;right:0;bottom:0;padding:14px 16px 12px;background:linear-gradient(to bottom,rgba(18,18,18,0),#121212 40%)"><button class="btn full ${dup ? 'btn-red' : 'btn-off'}" data-a="convert" ${dup ? '' : 'disabled'}>${dup ? 'Convertir mes doublons · +' + dup + ' pts' : 'Aucun doublon à convertir'}</button></div>
${detailOverlay()}</div>`;
}
function detailOverlay() {
  if (!col.detail) return '';
  const c = BY[col.detail], n = S.counts[c.num] || 0;
  return `<div class="overlay" data-a="closedetail">${cardBig(c, 'pop', c.r !== 'C' && c.r !== 'R')}<span class="muted" style="font-size:14px">${n > 1 ? `Tu possèdes cette carte en ${n} exemplaires.` : 'Tu possèdes cette carte en 1 exemplaire.'}</span><button class="btn btn-ghost" style="height:44px;padding:0 32px;font-size:14px;font-weight:600" data-a="closedetail">Fermer</button></div>`;
}

// ---------- classement ----------
const LB = { scope: 'friends', tab: 'run', rows: null, err: '', me: null, player: null, cards: null };
const LBTABS = { run: ['Run', 'Record', r => r.record, r => 'manche ' + r.record], coll: ['Collection', 'Cartes', r => r.cards * 1000 + r.top_cards, r => r.cards + '/51'], streak: ['Série', 'Jours', r => r.streak, r => r.streak + ' j'], bt: ['Blind test', 'Score', r => r.bt_best || 0, r => (r.bt_best || 0) + ' pts'], pf: ['Pochette', 'Score', r => r.pf_best || 0, r => (r.pf_best || 0) + ' pts'], ps: ['Plus streamé', 'Série', r => r.ps_best || 0, r => (r.ps_best || 0) + ' d\'affilée'] };
async function loadLB() {
  LB.err = '';
  try { const [rows, me] = await Promise.all([api.leaderboard(), api.me()]); LB.rows = rows; LB.me = me; }
  catch (e) { LB.err = niceError(e); }
  if (S.view === 'rank') render();
}
function viewRank() {
  const T = LBTABS[LB.tab];
  const tabs = Object.keys(LBTABS).map(k => `<button class="chip ${LB.tab === k ? 'on' : ''}" data-a="lbtab" data-v="${k}">${LBTABS[k][0]}</button>`).join('');
  let body;
  if (LB.err) body = `<p class="muted">${esc(LB.err)}</p><button class="btn btn-ghost btn-sm" data-a="lbreload" style="align-self:flex-start">Réessayer</button>`;
  else if (!LB.rows) body = '<p class="muted">Chargement…</p>';
  else {
    const fr = new Set((S.friends || []).filter(f => f.status === 'accepted').map(f => f.id));
    const base = LB.scope === 'friends' ? LB.rows.filter(r => r.id === LB.me || fr.has(r.id)) : LB.rows;
    let rows = base.slice().sort((a, b) => T[2](b) - T[2](a) || a.pseudo.localeCompare(b.pseudo));
    let rank = 0, prev = null;
    rows.forEach((r, i) => { const v = T[2](r); if (v !== prev) { rank = i + 1; prev = v; } r._rank = rank; });
    const mine = rows.find(r => r.id === LB.me), total = rows.length;
    if (LB.scope === 'all' && rows.length > 100) rows = rows.slice(0, 100).concat(mine && mine._rank > 100 ? [mine] : []);
    const pod = [rows[1], rows[0], rows[2]].map((r, i) => r ? `<button class="${['p2', 'p1', 'p3'][i]}" data-a="lbplayer" data-v="${r.id}" style="border:0;background:none;color:#fff;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;padding:0"><span class="lbav" style="${r.id === LB.me ? 'background:var(--red)' : ''}">${esc(r.pseudo.charAt(0))}</span><span class="nm">${esc(r.pseudo)}${r.id === LB.me ? ' (toi)' : ''}</span><span class="small muted">${T[3](r)}</span><span class="step" style="height:${[56, 78, 40][i]}px">${r._rank}</span></button>` : '<div></div>').join('');
    const list = rows.slice(3).map(r => `<button class="lbrow ${r.id === LB.me ? 'me' : ''}" data-a="lbplayer" data-v="${r.id}"><span class="lbrank">${r._rank}</span><span class="lbav">${esc(r.pseudo.charAt(0))}</span><span style="flex:1;display:flex;flex-direction:column;min-width:0"><span style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.pseudo)}${r.id === LB.me ? ' (toi)' : ''}</span><span class="small muted">${r.cards}/51 cartes · record manche ${r.record}</span></span><span class="lbval">${LB.tab === 'run' ? r.record : LB.tab === 'coll' ? r.cards : LB.tab === 'streak' ? r.streak : (r[LB.tab + '_best'] || 0)}</span></button>`).join('');
    body = `${mine ? `<div class="tile between" style="background:rgba(230,51,34,.16)"><span style="font-weight:700">Ta place</span><span style="font-family:Anton,sans-serif;font-size:24px">${mine._rank}<span style="font-size:15px;color:var(--t2)">${mine._rank === 1 ? 'er' : 'e'} / ${total}</span></span></div>` : ''}
<div class="podium">${pod}</div>
${rows.length > 3 ? `<div style="display:flex;flex-direction:column;gap:2px">${list}</div>` : rows.length < 2 ? (LB.scope === 'friends' ? '<div style="text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center"><p class="muted small" style="margin:0">Ajoute tes potes avec leur pseudo pour vous comparer.</p><button class="btn btn-red btn-sm" data-a="nav" data-v="friends">Ajouter des amis</button></div>' : '<p class="muted small" style="margin:0;text-align:center">Envoie le lien du site à tes potes pour remplir le classement.</p>') : ''}`;
  }
  return `<div class="screen"><div class="scroll">
<div class="between"><h1 class="h1">Classement</h1><span class="pill">${LB.rows ? LB.rows.length + ' joueur' + (LB.rows.length > 1 ? 's' : '') + ' au total' : '…'}</span></div>
<div class="row" style="gap:6px;background:var(--s1);border-radius:999px;padding:4px;align-self:flex-start">${[['friends', 'Amis'], ['all', 'Général']].map(x => `<button class="chip ${LB.scope === x[0] ? 'on' : ''}" style="${LB.scope === x[0] ? '' : 'background:transparent'}" data-a="lbscope" data-v="${x[0]}">${x[1]}</button>`).join('')}<button class="chip" style="background:transparent" data-a="nav" data-v="friends">👥 ${pendingIn() ? '<i class="ndot" style="position:static;display:inline-block;margin-left:2px"></i>' : ''}</button></div>
<div class="chips">${tabs}</div>${body}</div>${viewPlayer()}</div>`;
}
function viewPlayer() {
  if (!LB.player) return '';
  const r = (LB.rows || []).find(x => x.id === LB.player) || { pseudo: '?' };
  const counts = LB.cards ? Object.fromEntries(LB.cards.map(x => [x.card_num, x.qty])) : null;
  const grid = counts ? CARDS.map(c => counts[c.num] ? cardMini(c) : `<div class="locked"><b>?</b><span>${c.num}</span></div>`).join('') : '';
  return `<div class="screen" style="position:absolute;inset:0;z-index:35;animation:fade .2s"><div class="scroll">
<div class="between"><div style="display:flex;align-items:center;gap:12px;min-width:0"><span class="lbav" style="width:48px;height:48px;border-radius:50%;background:var(--red);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;text-transform:uppercase">${esc(r.pseudo.charAt(0))}</span><span style="display:flex;flex-direction:column;min-width:0"><span style="font-size:24px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.pseudo)}</span><span class="small muted">${r.cards != null ? r.cards + '/51 cartes · record manche ' + r.record + ' · série ' + r.streak + ' j' : ''}</span></span></div><button class="btn btn-ghost btn-sm" data-a="lbclose">Fermer</button></div>
${counts ? `<div class="grid3 wide">${grid}</div>` : '<p class="muted">Chargement…</p>'}
</div></div>`;
}

// ---------- succès ----------
function viewSucces() {
  const groups = [['set', 'Sous-collections'], ['rar', 'Raretés'], ['prog', 'Progression']];
  const total = ACHIEVEMENTS.length, got = ACHIEVEMENTS.filter(a => achProgress(a).claimed).length;
  const item = (a) => {
    const r = achProgress(a), pct = Math.round(r.have / r.need * 100);
    const minis = a.type === 'set' && a.req.length <= 10 ? `<div style="display:flex;gap:4px;flex-wrap:wrap">${a.req.map(n => { const c = BY[n], own = S.counts[n]; return own ? `<span style="width:30px;height:42px;border-radius:4px;overflow:hidden;border:1.5px solid ${TH[c.r].accent};position:relative;background:${TH[c.r].mini}">${photo(c, false, 30, TH[c.r].silM, '')}</span>` : '<span style="width:30px;height:42px;border-radius:4px;border:1px dashed var(--s3);display:flex;align-items:center;justify-content:center;color:var(--s3);font-weight:800">?</span>'; }).join('')}</div>` : '';
    const btn = r.claimed ? '<span class="small" style="font-weight:800;color:var(--t2)">✓ Obtenu</span>' : r.done ? `<button class="btn btn-red btn-sm" data-a="claim" data-v="${a.code}">+${a.reward} pts</button>` : `<span class="small muted">+${a.reward} pts</span>`;
    const val = a.type === 'set' || a.type === 'cards' || a.type === 'friends' ? r.have + '/' + r.need : (a.type === 'record' ? 'manche ' + r.have + '/' + r.need : r.have + '/' + r.need);
    return `<div class="tile" style="display:flex;flex-direction:column;gap:8px;${r.claimed ? 'opacity:.6' : r.done ? 'box-shadow:0 0 0 2px var(--red)' : ''}">
<div class="between" style="gap:10px"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><b style="font-size:16px">${r.claimed ? '🏅 ' : ''}${esc(a.name)}</b><span class="small muted">${esc(a.desc)}</span></span>${btn}</div>
${minis}<div class="between small muted" style="gap:10px"><span class="bar" style="flex:1;height:4px"><i style="width:${pct}%"></i></span><span>${val}</span></div></div>`;
  };
  return `<div class="screen"><div class="scroll">
<div class="between"><h1 class="h1">Succès</h1><button class="btn btn-ghost btn-sm" data-a="nav" data-v="collection">Collection</button></div>
<span class="small muted" style="margin-top:-10px">${got}/${total} obtenus · ${claimable().length ? claimable().length + ' à récupérer' : 'complète des sous-collections pour gagner des points'}</span>
${groups.map(g => `<div style="display:flex;flex-direction:column;gap:10px"><span class="h2">${g[1]}</span>${ACHIEVEMENTS.filter(a => a.group === g[0]).map(item).join('')}</div>`).join('')}
</div></div>`;
}

// ---------- amis ----------
function viewFriends() {
  const F = S.friends || [];
  const inc = F.filter(f => f.status === 'pending' && f.incoming), out = F.filter(f => f.status === 'pending' && !f.incoming), acc = F.filter(f => f.status === 'accepted');
  const row = (f, btns) => `<div class="lbrow" style="cursor:default"><span class="lbav">${esc(f.pseudo.charAt(0))}</span><span style="flex:1;font-weight:800;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.pseudo)}</span>${btns}</div>`;
  return `<div class="screen"><div class="scroll">
<div class="between"><h1 class="h1">Amis</h1><button class="btn btn-ghost btn-sm" data-a="nav" data-v="rank">Classement</button></div>
<div style="display:flex;flex-direction:column;gap:8px"><span class="small muted">Ton pseudo : <b style="color:#fff">${esc(S.profile.pseudo)}</b> · donne-le à tes potes</span>
<div class="row" style="gap:8px"><input id="fpseudo" class="finput" placeholder="Pseudo de ton pote" maxlength="16" autocomplete="off" autocapitalize="off"><button class="btn btn-red btn-sm" style="height:44px" data-a="fadd">Ajouter</button></div>
<span class="err" style="min-height:0">${esc(S.ferr || '')}</span></div>
${inc.length ? `<div style="display:flex;flex-direction:column;gap:2px"><span class="h2" style="margin-bottom:6px">Demandes reçues (${inc.length})</span>${inc.map(f => row(f, `<button class="btn btn-red btn-sm" data-a="faccept" data-v="${f.id}">Accepter</button><button class="btn btn-ghost btn-sm" data-a="frefuse" data-v="${f.id}">Refuser</button>`)).join('')}</div>` : ''}
<div style="display:flex;flex-direction:column;gap:2px"><span class="h2" style="margin-bottom:6px">Mes amis (${acc.length})</span>${acc.length ? acc.map(f => row(f, `<button class="btn btn-ghost btn-sm" data-a="fsee" data-v="${f.id}">Collection</button><button class="btn btn-sm" style="background:none;color:var(--t3)" data-a="fremove" data-v="${f.id}" aria-label="Retirer ${esc(f.pseudo)}">✕</button>`)).join('') : '<p class="muted small" style="margin:0">Pas encore d\'amis. Ajoute-les avec leur pseudo.</p>'}</div>
${out.length ? `<div style="display:flex;flex-direction:column;gap:2px"><span class="h2" style="margin-bottom:6px">Demandes envoyées</span>${out.map(f => row(f, `<span class="small muted">En attente</span><button class="btn btn-sm" style="background:none;color:var(--t3)" data-a="fremove" data-v="${f.id}" aria-label="Annuler">✕</button>`)).join('')}</div>` : ''}
</div></div>`;
}
async function friendAction(fn, okMsg) {
  try { await fn(); S.friends = await api.friends(); S.ferr = ''; if (okMsg) toast(okMsg); else render(); }
  catch (e) { S.ferr = niceError(e); render(); }
}

// ---------- mini-jeux (Deezer) ----------
const GAMES = {
  bt: { name: 'Blind test', desc: '15 secondes d\'un son : trouve le rappeur parmi 4.', icon: '🎧' },
  pf: { name: 'Pochette floue', desc: 'La pochette se dévoile : trouve le bon titre parmi 4.', icon: '💿' },
  ps: { name: 'Le plus streamé', desc: 'Deux sons : lequel est le plus populaire ? Enchaîne.', icon: '📈' },
};
let G = null;
const audio = new Audio(); audio.preload = 'auto'; try { audio.setAttribute('playsinline', ''); } catch (e) {}
function stopGame() { if (G) { clearInterval(G.timer); G.timer = null; } try { audio.pause(); } catch (e) {} }
function mgToday() { const p = S.profile || {}; return p.mg_pts_day === parisDay() ? (p.mg_pts || 0) : 0; }
function viewGames() {
  const p = S.profile;
  const tile = (id, title, sub, best) => `<button class="tile gtile" style="flex-direction:row;align-items:center;gap:14px" data-a="${id === 'run' ? 'nav' : 'gopen'}" data-v="${id}"><span class="playc" style="flex:none;width:48px;height:48px;font-size:22px">${id === 'run' ? IC.play : GAMES[id].icon}</span><span style="flex:1;display:flex;flex-direction:column;gap:3px;min-width:0"><span style="font-size:17px;font-weight:800">${title}</span><span class="small muted">${sub}</span></span><span style="text-align:right;display:flex;flex-direction:column"><span class="small muted">Record</span><span style="font-family:Anton,sans-serif;font-size:20px">${best}</span></span></button>`;
  return `<div class="screen"><div class="scroll">
<div class="between"><h1 class="h1">Jeux</h1><span class="pill">${p.points} pts</span></div>
${tile('run', 'Run', 'Le mode infini avec tes cartes · ' + runPtsToday() + '/100 pts aujourd\'hui', 'M' + p.record)}
<div style="display:flex;flex-direction:column;gap:4px;margin-top:6px"><span class="h2">Mini-jeux rap FR</span><span class="small muted">Plus de 100 rappeurs, extraits officiels Deezer · ${mgToday()}/50 pts aujourd'hui</span></div>
${tile('bt', GAMES.bt.name, GAMES.bt.desc, p.bt_best || 0)}
${tile('pf', GAMES.pf.name, GAMES.pf.desc, p.pf_best || 0)}
${tile('ps', GAMES.ps.name, GAMES.ps.desc, p.ps_best || 0)}
<p class="small muted" style="margin:0">Mini-jeux : 5 pts par bonne réponse (2 pts par son au Plus streamé), 50 pts max par jour. Extraits et pochettes fournis par Deezer.</p>
</div></div>`;
}
function openGame(type) {
  stopGame();
  G = { type, phase: 'loading', i: 0, score: 0, correct: 0, rounds: [], err: '', result: null };
  const me = G;
  go(type);
  loadPool(type === 'ps' ? 14 : 18).then(pool => {
    if (G !== me) return;
    me.pool = pool;
    try { buildRounds(me); me.phase = 'ready'; } catch (e) { me.phase = 'error'; me.err = e.message; }
    render();
  }).catch(e => { if (G !== me) return; me.phase = 'error'; me.err = e.message; render(); });
}
function buildRounds(g) {
  const names = Object.keys(g.pool);
  if (g.type === 'bt') {
    if (names.length < 6) throw new Error('Pas assez de sons trouvés, réessaie.');
    g.rounds = shuffle(names).slice(0, 10).map(a => {
      const t = shuffle(g.pool[a])[0];
      return { track: t, answer: a, choices: shuffle([a].concat(shuffle(ARTISTS.filter(x => x !== a)).slice(0, 3))) };
    });
  } else if (g.type === 'pf') {
    const albums = [];
    names.forEach(a => { const seen = new Set(); g.pool[a].forEach(t => { if (t.cover && !seen.has(t.album)) { seen.add(t.album); albums.push(t); } }); });
    if (albums.length < 12) throw new Error('Pas assez de pochettes trouvées, réessaie.');
    g.rounds = shuffle(names).slice(0, 10).map(a => {
      const mine = albums.filter(t => t.artist === a); if (!mine.length) return null;
      const t = shuffle(mine)[0];
      const others = shuffle(albums.filter(x => x.artist !== a && x.album.toLowerCase() !== t.album.toLowerCase())).map(x => x.album).filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3);
      return { track: t, answer: t.album, choices: shuffle([t.album].concat(others)) };
    }).filter(Boolean);
  } else {
    g.tracks = shuffle([].concat(...names.map(a => g.pool[a])).filter(t => t.rank > 0));
    if (g.tracks.length < 20) throw new Error('Pas assez de sons trouvés, réessaie.');
    g.a = g.tracks.pop(); g.b = nextRival(g);
  }
}
function nextRival(g) {
  for (let k = 0; k < g.tracks.length; k++) {
    const t = g.tracks[g.tracks.length - 1 - k];
    const ratio = Math.max(t.rank, g.a.rank) / Math.max(1, Math.min(t.rank, g.a.rank));
    if (t.id !== g.a.id && ratio > 1.15) { g.tracks.splice(g.tracks.length - 1 - k, 1); return t; }
  }
  return g.tracks.pop();
}
const ROUND_S = 15;
function startRound() {
  const g = G; g.phase = 'q'; g.choice = null; g.t0 = Date.now();
  const r = g.rounds[g.i];
  if (g.type === 'bt') { try { audio.src = r.track.preview; audio.currentTime = 0; audio.volume = isMuted() ? 0 : 1; const pl = audio.play(); if (pl) pl.catch(() => {}); } catch (e) {} }
  render();
  clearInterval(g.timer);
  g.timer = setInterval(() => {
    const left = Math.max(0, ROUND_S - (Date.now() - g.t0) / 1000);
    const bar = document.getElementById('gbar'); if (bar) bar.style.width = (left / ROUND_S * 100) + '%';
    const sec = document.getElementById('gsec'); if (sec) sec.textContent = Math.ceil(left) + ' s';
    if (left <= 0) answer(null);
  }, 100);
}
function answer(choice) {
  const g = G; if (!g || g.phase !== 'q') return;
  clearInterval(g.timer); g.timer = null;
  const r = g.rounds[g.i], left = Math.max(0, ROUND_S - (Date.now() - g.t0) / 1000);
  g.choice = choice; g.phase = 'answer';
  if (choice === r.answer) { g.correct++; const pts = 100 + Math.round(100 * left / ROUND_S); g.score += pts; g.last = pts; sfx.bonus(); }
  else { g.last = 0; sfx.error(); }
  render();
}
function nextRound() {
  const g = G; g.i++;
  if (g.i >= g.rounds.length) return endGame();
  startRound();
}
function pickStream(side) {
  const g = G; if (g.phase !== 'q') return;
  const pick = side === 'a' ? g.a : g.b, other = side === 'a' ? g.b : g.a;
  g.phase = 'answer'; g.choice = side;
  g.ok = pick.rank >= other.rank;
  if (g.ok) { g.score++; sfx.bonus(); } else sfx.error();
  render();
}
function nextStream() {
  const g = G;
  if (!g.ok || !g.tracks.length) return endGame();
  g.a = g.b; g.b = nextRival(g); g.phase = 'q'; g.choice = null; render();
}
function endGame() {
  const g = G; stopGame(); g.phase = 'end'; g.result = null; render();
  api.submitGame(g.type, g.score, g.type === 'ps' ? g.score : g.correct)
    .then(async res => { await refresh().catch(() => {}); if (G === g) { g.result = res; if (res.new_best) sfx.win(true); render(); } })
    .catch(e => { if (G === g) { g.result = { error: niceError(e) }; render(); } });
}
const fmtRank = (n) => n.toLocaleString('fr-FR');
function viewGame() {
  const g = G, meta = GAMES[g.type];
  const head = `<div class="between"><button class="btn btn-ghost btn-sm" data-a="gquit">← Jeux</button><span class="pill">${g.type === 'ps' ? 'Série : ' + g.score : (g.rounds.length ? Math.min(g.i + 1, g.rounds.length) + ' / ' + g.rounds.length + ' · ' + g.score + ' pts' : meta.name)}</span></div>`;
  let body = '';
  if (g.phase === 'loading') body = `<div style="margin:auto;text-align:center"><span class="h2">${meta.name}</span><p class="muted pulse">Chargement des sons…</p></div>`;
  else if (g.phase === 'error') body = `<div style="margin:auto;text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center"><span class="h2">Oups</span><p class="muted" style="max-width:280px">${esc(g.err)}</p><button class="btn btn-red" data-a="gopen" data-v="${g.type}">Réessayer</button></div>`;
  else if (g.phase === 'ready') body = `<div style="margin:auto;text-align:center;display:flex;flex-direction:column;gap:14px;align-items:center"><span style="font-size:56px">${meta.icon}</span><span class="h1">${meta.name}</span><p class="muted" style="max-width:290px;margin:0">${meta.desc}${g.type === 'ps' ? '' : ' 10 manches, 15 secondes chacune : plus tu réponds vite, plus tu marques.'}</p>${g.type === 'bt' ? '<p class="small muted" style="margin:0">Monte le son 🔊</p>' : ''}<button class="btn btn-red" style="min-width:200px" data-a="gstart">C'est parti</button></div>`;
  else if (g.phase === 'end') {
    const r = g.result;
    body = `<div style="margin:auto;text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center;width:100%">
<span style="font-size:14px;font-weight:700;color:var(--red2)">Partie terminée</span>
<span class="bigscore">${g.score}</span><span class="muted">${g.type === 'ps' ? 'son' + (g.score > 1 ? 's' : '') + ' d\'affilée' : 'points · ' + g.correct + '/10 bonnes réponses'}</span>
${r && r.new_best ? '<span style="font-size:14px;font-weight:800;background:var(--red);padding:6px 14px;border-radius:999px">Nouveau record !</span>' : ''}
<span style="font-size:18px;font-weight:800;background:var(--s2);padding:8px 16px;border-radius:999px">${!r ? '…' : r.error ? 'Points non enregistrés' : '+' + r.gain + ' pts'}</span>
${r && r.capped ? '<span class="small muted">Plafond de 50 points par jour atteint pour les mini-jeux.</span>' : ''}${r && r.error ? `<span class="small" style="color:var(--red2)">${esc(r.error)}</span>` : ''}
<button class="btn btn-red full" style="margin-top:10px" data-a="gopen" data-v="${g.type}">Rejouer</button><button class="btn btn-ghost full" data-a="gquit">Retour aux jeux</button></div>`;
  } else if (g.type === 'ps') {
    const card = (t, side) => {
      const reveal = g.phase === 'answer', win = reveal && (side === 'a' ? g.a.rank >= g.b.rank : g.b.rank >= g.a.rank);
      return `<button data-a="gstream" data-v="${side}" style="flex:1;min-width:0;border:0;border-radius:10px;overflow:hidden;background:var(--s1);color:#fff;padding:0;text-align:left;display:flex;flex-direction:column;${reveal ? (win ? 'box-shadow:0 0 0 3px #fff' : 'opacity:.55') : ''}">
<img src="${esc(t.cover)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block"><span style="padding:10px;display:flex;flex-direction:column;gap:2px"><b style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.title)}</b><span class="small muted">${esc(t.artist)}</span>${reveal ? `<span style="font-family:Anton,sans-serif;font-size:18px;margin-top:4px">${fmtRank(t.rank)}</span><span style="font-size:10px;color:var(--t3)">score de popularité Deezer</span>` : ''}</span></button>`;
    };
    body = `<span class="h2" style="text-align:center">Lequel est le plus streamé ?</span>
<div style="display:flex;gap:10px;align-items:stretch">${card(g.a, 'a')}<span style="align-self:center;font-family:Anton,sans-serif;color:var(--t3)">VS</span>${card(g.b, 'b')}</div>
${g.phase === 'answer' ? `<span style="text-align:center;font-size:20px;font-weight:800;color:${g.ok ? '#fff' : 'var(--red2)'}">${g.ok ? 'Bien vu !' : 'Raté…'}</span><button class="btn btn-red full" data-a="gnextps">${g.ok ? 'Son suivant' : 'Voir le résultat'}</button>` : ''}`;
  } else {
    const r = g.rounds[g.i], ans = g.phase === 'answer';
    const visual = g.type === 'bt'
      ? `<div style="align-self:center;width:200px;height:200px;border-radius:12px;overflow:hidden;position:relative;background:var(--s1);display:flex;align-items:center;justify-content:center">${ans ? `<img src="${esc(r.track.cover)}" alt="" style="width:100%;height:100%;object-fit:cover">` : '<span class="pulse" style="font-size:64px">🎧</span>'}</div>`
      : `<div style="align-self:center;width:220px;height:220px;border-radius:12px;overflow:hidden;background:var(--s1)"><img src="${esc(r.track.cover)}" alt="" class="${ans ? '' : 'unblur'}" style="width:100%;height:100%;object-fit:cover;${ans ? '' : 'filter:blur(12px);transform:scale(1.06)'}"></div>`;
    const choices = r.choices.map(c => {
      let st = '';
      if (ans) st = c === r.answer ? 'background:#fff;color:#121212' : c === g.choice ? 'background:var(--red);color:#fff' : 'opacity:.5';
      return `<button class="btn full" style="height:52px;font-size:15px;font-weight:700;background:var(--s2);color:#fff;${st}" data-a="gpick" data-v="${esc(c)}">${esc(c)}</button>`;
    }).join('');
    body = `<div class="bar" style="height:4px"><i id="gbar" style="width:${ans ? 0 : 100}%;transition:none"></i></div>
<div class="between small muted"><span>${g.type === 'bt' ? 'Qui rappe ?' : 'Quel est ce titre ?'}</span><span id="gsec">${ans ? '' : ROUND_S + ' s'}</span></div>
${visual}
${ans ? `<div style="text-align:center;display:flex;flex-direction:column;gap:2px"><b style="font-size:17px">${esc(r.track.title)}</b><span class="small muted">${esc(r.track.artist)} · ${esc(r.track.album)}</span><span style="font-weight:800;margin-top:4px;color:${g.choice === r.answer ? '#fff' : 'var(--red2)'}">${g.choice === r.answer ? '+' + g.last + ' pts' : g.choice ? 'Raté' : 'Temps écoulé'}</span></div>` : ''}
<div style="display:flex;flex-direction:column;gap:8px;margin-top:auto">${choices}</div>
${ans ? `<button class="btn btn-red full" data-a="gnext">${g.i + 1 < g.rounds.length ? 'Manche suivante' : 'Voir le résultat'}</button>` : ''}`;
  }
  return `<div class="screen"><div class="scroll" style="gap:14px">${head}${body}</div></div>`;
}

// ---------- booster ----------
function teeth(n, d) { const t = [], b = []; for (let i = 0; i <= n; i++) { const x = (i / n * 100).toFixed(2) + '%'; t.push(x + ' ' + (i % 2 ? d : 0) + 'px'); b.unshift(x + ' calc(100% - ' + (i % 2 ? d : 0) + 'px)'); } return 'polygon(' + t.concat(b).join(', ') + ')'; }
const PACK_CLIP = teeth(30, 6);
const FLAP_CLIP = (() => { const t = []; for (let i = 0; i <= 30; i++) t.push((i / 30 * 100).toFixed(2) + '% ' + (i % 2 ? 6 : 0) + 'px'); return 'polygon(' + t.join(', ') + ', 100% 100%, 0% 100%)'; })();
const MIC = `<svg aria-hidden="true" width="185" height="231" viewBox="0 0 240 300" style="position:absolute;right:-10px;bottom:40px"><defs><pattern id="mic-mesh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#1A1A1A"/><rect width="2" height="7" fill="#3A3A3A"/></pattern></defs><g transform="translate(70 18) rotate(28 60 140)"><path d="M60 262C60 290 10 288 -20 300" fill="none" stroke="#111" stroke-width="8" stroke-linecap="round"/><path d="M24 108L96 108L82 252L38 252Z" fill="#111"/><path d="M34 112L44 112L40 248L36 248Z" fill="#2E2E2E"/><rect x="42" y="250" width="36" height="12" rx="3" fill="#2E2E2E"/><rect x="20" y="90" width="80" height="20" rx="5" fill="#FFD23F" stroke="#111" stroke-width="3"/><circle cx="60" cy="52" r="46" fill="url(#mic-mesh)" stroke="#111" stroke-width="4"/><path d="M30 30A40 40 0 0 1 64 12" fill="none" stroke="#F2EDE4" stroke-width="5" stroke-linecap="round" opacity="0.85"/><rect x="52" y="150" width="16" height="26" rx="3" fill="#E63322"/></g></svg>`;

function startBooster(kind) {
  B = { kind, step: 0, phase: 'back', tearing: false, result: null, error: null, waiting: false };
  const me = B;
  api.openBooster(kind).then(res => {
    const cartes = res.cartes.map(x => ({ ...BY[x.num], nouvelle: x.nouvelle }));
    cartes.sort((a, b) => RANK[a.r] - RANK[b.r]);
    me.result = { cartes, bonus: res.bonus_gagne };
    if (me.waiting) { me.waiting = false; me.step = 1; cardIn(); render(); }
  }).catch(e => { me.error = niceError(e); render(); });
  go('booster');
}
function viewBooster() {
  const label = { welcome: 'Pack de bienvenue', daily: 'Booster du jour', bonus: 'Booster bonus', buy: 'Booster supplémentaire' }[B.kind];
  const head = (right) => `<div class="between" style="padding:22px 16px 0;position:relative;z-index:3"><span style="font-size:24px;font-weight:800;letter-spacing:-.3px">${label}</span><span class="pill">${right}</span></div>`;
  if (B.error) return `<div class="screen">${head('Oups')}<div class="bstage"><p style="font-size:18px;font-weight:700;text-align:center;padding:0 24px">${esc(B.error)}</p><button class="btn btn-red" data-a="bhome">Retour à l'accueil</button></div></div>`;
  if (B.step === 0) {
    return `<div class="screen">${head('5 cartes')}<div class="bstage">
<div class="pack ${B.tearing ? 'drop' : 'bob'}" id="pack">
<div class="body" style="clip-path:${PACK_CLIP}">${MIC}<div class="crimp" aria-hidden="true"></div><div class="sheen" aria-hidden="true"></div>
<div class="lg"><b>RAP</b><b>DECK</b><span>SÉRIE 1</span></div><div class="stk"><b>5</b><small>CARTES</small></div>
<div class="info"><div><span>51 CARTES À COLLECTIONNER</span><span style="color:#FFD23F">1 RARE OU MIEUX PAR BOOSTER</span></div><i aria-hidden="true"></i></div></div>
<div class="flap ${B.tearing ? 'flyoff' : ''}" style="clip-path:${FLAP_CLIP}" aria-hidden="true"><div></div></div>
<div class="cutzone" id="cutzone"><div class="dash"></div><div class="cut" id="cut"></div>${B.tearing ? '' : '<div class="guide"></div>'}</div>
</div>
<span class="pulse muted" style="font-size:15px;font-weight:600">${B.waiting ? 'Ouverture…' : 'Glisse ton doigt sur la ligne pour ouvrir'}</span>
<button class="btn btn-ghost btn-sm" data-a="tear">Ouvrir sans glisser</button>
</div></div>`;
  }
  if (B.step <= 5) {
    const c = B.result.cartes[B.step - 1];
    const big = c.r === 'L' || c.r === 'S', epic = c.r === 'E', face = B.phase === 'face';
    const cols = c.r === 'S' ? ['#FF6AD5', '#7AF0FF', '#B8FF6A', '#FFFFFF'] : c.r === 'L' ? ['#F5C542', '#FFE9A8', '#FFFFFF'] : ['#C9A7FF', '#FFFFFF'];
    let fx = '';
    if ((big || epic) && (face || big)) fx += `<div class="fx vig" style="background:radial-gradient(circle at 50% 46%, ${TH[c.r].glowC}${big ? '66' : '40'}, transparent 62%)"></div>`;
    if (face && big) fx += `<div class="fx rays" style="background:${c.r === 'S' ? 'repeating-conic-gradient(#FF6AD540 0 8deg, transparent 8deg 20deg, #7AF0FF40 20deg 28deg, transparent 28deg 40deg)' : 'repeating-conic-gradient(#F5C54240 0 8deg, transparent 8deg 20deg)'}"></div>`;
    if (!face && big) fx += `<div class="fx sparks">${Array.from({ length: 12 }, (_, i) => `<i style="left:${8 + (i * 37) % 84}%;width:${4 + (i % 3) * 3}px;height:${4 + (i % 3) * 3}px;background:${cols[i % cols.length]};box-shadow:0 0 10px ${cols[i % cols.length]};animation-delay:${((i * 0.13) % 1.6).toFixed(2)}s"></i>`).join('')}</div>`;
    if (face && (big || epic)) { const nB = big ? 18 : 10; fx += `<div class="fx ring" style="border:4px solid ${TH[c.r].accent};box-shadow:0 0 30px ${TH[c.r].accent}"></div><div class="fx burstc">${Array.from({ length: nB }, (_, i) => { const s = 6 + (i % 3) * 4; return `<div style="transform:rotate(${Math.round(i * 360 / nB + (i % 2) * 7)}deg)"><i style="top:-${s / 2}px;width:${s}px;height:${s}px;background:${cols[i % cols.length]};box-shadow:0 0 12px ${cols[i % cols.length]};animation-delay:${((i % 4) * 0.04).toFixed(2)}s"></i></div>`; }).join('')}</div>`; }
    if (face && big) fx += `<div class="fx flash"></div>`;
    const inner = face
      ? `<div class="${big ? 'floaty' : ''}" style="position:relative">${c.nouvelle ? '<span class="newtag">Nouvelle</span>' : ''}${cardBig(c, big ? 'big' : 'in', big || epic)}</div>`
      : cardBack(c.r === 'C' ? 'in' : big ? 'shake-hard' : 'shake', glowOf(c.r, big));
    const hint = !face ? (big ? 'Quelque chose de rare arrive… touche !' : 'Touche pour révéler') : (B.step < 5 ? 'Touche pour la carte suivante' : 'Touche pour voir ton booster');
    return `<div class="screen">${head('Carte ' + B.step + ' / 5')}<div class="bstage">${fx}
<button class="reveal" data-a="bnext" aria-label="${face ? 'Carte suivante' : 'Révéler la carte'}" data-k="${B.step}-${B.phase}">${inner}</button>
<span class="pulse muted" style="position:relative;font-size:15px;font-weight:600">${hint}</span></div></div>`;
  }
  const r = B.result;
  return `<div class="screen">${head('Booster ouvert')}<div class="scroll">
<div style="display:flex;flex-direction:column;gap:4px"><span style="font-size:26px;font-weight:800;letter-spacing:-.3px">Tes 5 cartes</span><span class="muted" style="font-size:14px">${r.cartes.filter(c => c.nouvelle).length} nouvelle(s) dans ta collection.</span></div>
${r.bonus ? '<div class="tile" style="background:#3A1410;font-weight:700">Série de 7 jours ! Tu gagnes un booster bonus, il t\'attend sur l\'accueil.</div>' : ''}
<div class="grid3">${r.cartes.map(c => cardMini(c, { badge: c.nouvelle ? '<span class="badge new">Nouvelle</span>' : '' })).join('')}</div>
<div style="margin-top:auto;display:flex;flex-direction:column;gap:10px"><button class="btn btn-red full" data-a="nav" data-v="collection">Voir ma collection</button><button class="btn btn-ghost full" data-a="nav" data-v="home">Retour à l'accueil</button></div>
</div></div>`;
}
function cardIn() { const c = B.result.cartes[B.step - 1]; sfx.flip(); if (c.r === 'L' || c.r === 'S') sfx.rumble(c.r); }
function tear() {
  if (!B || B.tearing) return;
  B.tearing = true; sfx.tear(); render();
  setTimeout(() => {
    if (!B) return;
    B.tearing = false;
    if (B.result) { B.step = 1; B.phase = 'back'; cardIn(); } else B.waiting = true;
    render();
  }, 1150);
}
function bindPack() {
  const z = document.getElementById('cutzone'), bar = document.getElementById('cut');
  if (!z) return;
  let drag = false, start = 0, cut = 0;
  const ratio = (e) => { const r = z.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
  z.addEventListener('pointerdown', (e) => { if (B.tearing) return; drag = true; start = ratio(e); try { z.setPointerCapture(e.pointerId); } catch (er) {} });
  z.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = Math.max(0, ratio(e) - start) / Math.max(0.2, 1 - start);
    if (p > cut + 0.04) sfx.cutGrain(p);
    if (p > cut) { cut = p; bar.style.width = `calc((100% - 28px) * ${Math.min(1, p).toFixed(3)})`; }
    if (p >= 0.88) { drag = false; bar.style.width = 'calc(100% - 28px)'; tear(); }
  });
  const up = () => { drag = false; if (!B.tearing) { cut = 0; bar.style.width = '0'; } };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
}

// ---------- run ----------
const BON = { inde: ['Indépendant', '+20 par carte sans département ni label en commun'], studio: ['Studio', '+0,5 au multiplicateur des combos label'], quartier: ['Le quartier', '+0,5 au multiplicateur des combos département'], producteur: ['Producteur', '+10 à la note de chaque Commune'], manager: ['Manager', '1 relance de plus par manche'], feat: ['Feat surprise', 'Une carte compte pour tous les départements'], disque: ["Disque d'or", '+20 % sur le score total du son'], tete: ["Tête d'affiche", 'La meilleure carte du son compte double'], equipe: ['Grosse équipe', 'Tu joues 4 cartes au lieu de 3'] };
const fr = (n) => String(n).replace('.', ',');
const target = (m, ev) => Math.round(160 * Math.pow(1.20, m - 1) * (ev && ev.k === 'showcase' ? 0.85 : ev && ev.k === 'public' ? 1.15 : 1));
// Événements de manche (à partir de la manche 2) : 4 favorables, 4 défavorables
const EVENTS = {
  soiree: ['Soirée du {dep}', 'Les cartes du {dep} comptent double', true],
  tournee: ['Tournée en province', 'Les cartes hors Île-de-France comptent ×1,5', true],
  open: ['Open mic', '+15 à la note de chaque Commune', true],
  showcase: ['Petite salle', 'Objectif −15 %', true],
  collab: ['Studio partagé', '+0,5 à tous les multiplicateurs de combo', true],
  greve: ['Label en grève', 'Les combos label ne comptent pas', false],
  absent: ["Tête d'affiche absente", 'Ta meilleure carte jouée compte 0', false],
  freestyle: ['Freestyle', 'Pas de relance cette manche', false],
  public: ['Gros public', 'Objectif +15 %', false],
};
const evName = (ev) => ev ? EVENTS[ev.k][0].replace('{dep}', ev.dep) : '';
const evDesc = (ev) => ev ? EVENTS[ev.k][1].replace('{dep}', ev.dep) : '';
function pickEvent(manche, hand) {
  if (manche < 2) return null;
  // manches 2-3 : seulement des événements favorables, ensuite tout peut tomber
  const keys = Object.keys(EVENTS).filter(k => manche >= 4 || EVENTS[k][2]);
  const k = keys[Math.floor(Math.random() * keys.length)];
  const deps = hand.flatMap(n => BY[n] ? BY[n].dep.split('/') : []);
  return { k, dep: deps.length ? deps[Math.floor(Math.random() * deps.length)] : '93' };
}
// Loups solitaires : seuls de leur département dans la série
const DEPCOUNT = {}; CARDS.forEach(c => c.dep.split('/').forEach(d => { DEPCOUNT[d] = (DEPCOUNT[d] || 0) + 1; }));
const isLone = (c) => c.dep.split('/').every(d => DEPCOUNT[d] === 1);
const IDF = ['75', '77', '78', '91', '92', '93', '94', '95'];
const isProvince = (c) => !c.dep.split('/').some(d => IDF.includes(d));
const FATIGUE_FROM = 5; // à partir de cette manche, les cartes jouées se reposent une manche
function calc(cards, bonuses, ev) {
  const has = (b) => bonuses.includes(b), E = (k) => ev && ev.k === k;
  let notes = cards.map(c => {
    let n = c.note + (has('producteur') && c.r === 'C' ? 10 : 0) + (E('open') && c.r === 'C' ? 15 : 0);
    if (E('soiree') && c.dep.split('/').includes(ev.dep)) n *= 2;
    if (E('tournee') && isProvince(c)) n *= 1.5;
    if (isLone(c)) n *= 1.5;
    return Math.round(n);
  });
  const lines = [], pops = [];
  if (E('absent') && notes.length) { const i = notes.indexOf(Math.max(...notes)); lines.push(["Tête d'affiche absente", '−' + notes[i]]); notes = notes.map((n, j) => j === i ? 0 : n); }
  let base = notes.reduce((s, n) => s + n, 0);
  if (has('producteur') && cards.some(c => c.r === 'C')) lines.push(['Producteur · +10 par Commune', 'inclus']);
  if (E('open') && cards.some(c => c.r === 'C')) lines.push(['Open mic · +15 par Commune', 'inclus']);
  if (E('soiree') && cards.some(c => c.dep.split('/').includes(ev.dep))) lines.push(['Soirée du ' + ev.dep + ' · ×2', 'inclus']);
  if (E('tournee') && cards.some(isProvince)) lines.push(['Tournée en province · ×1,5', 'inclus']);
  cards.filter(isLone).forEach(c => lines.push(['Loup solitaire · ' + c.name + ' ×1,5', 'inclus']));
  if (has('inde')) {
    const solo = cards.filter((c, i) => !cards.some((o, j) => j !== i && (o.label === c.label || o.dep.split('/').some(d => c.dep.split('/').includes(d))))).length;
    if (solo) { base += solo * 20; lines.push(['Indépendant · ' + solo + ' carte' + (solo > 1 ? 's' : ''), '+' + solo * 20]); }
  }
  if (has('tete') && cards.length) { const m = Math.max(...notes); base += m; lines.push(["Tête d'affiche · meilleure ×2", '+' + m]); }
  const top = (getter) => { const cnt = {}; cards.forEach(c => getter(c).forEach(v => { cnt[v] = (cnt[v] || 0) + 1; })); let best = '', k = 0; Object.keys(cnt).forEach(x => { if (cnt[x] > k) { k = cnt[x]; best = x; } }); return [best, k]; };
  const mt = (k) => k >= 4 ? 3 : k === 3 ? 2 : k === 2 ? 1.5 : 1;
  const plus = E('collab') ? 0.5 : 0;
  let [dep, kDep] = top(c => c.dep.split('/'));
  if (has('feat') && cards.length >= 2 && kDep < cards.length) kDep += 1;
  const [lab, kLab] = top(c => [c.label]);
  let mult = 1;
  if (kDep >= 2) { const m = mt(kDep) + (has('quartier') ? 0.5 : 0) + plus; mult *= m; lines.push([kDep + ' cartes du ' + dep, '×' + fr(m)]); pops.push('COMBO ' + dep + ' ×' + fr(m)); }
  if (kLab >= 2 && !E('greve')) { const m = mt(kLab) + (has('studio') ? 0.5 : 0) + plus; mult *= m; lines.push([kLab + ' cartes ' + lab, '×' + fr(m)]); pops.push('COMBO LABEL ×' + fr(m)); }
  if (kLab >= 2 && E('greve')) lines.push(['Label en grève', '×1']);
  if (has('disque')) { mult *= 1.2; lines.push(["Disque d'or", '×1,2']); pops.push("DISQUE D'OR ×1,2"); }
  return { base, lines, pops, total: Math.round(base * mult) };
}
function runPtsToday() { const p = S.profile || {}; return p.run_pts_day === parisDay() ? (p.run_pts || 0) : 0; }
// ----- Setlist : au-delà de 15 cartes, le Run pioche dans 15 cartes choisies (budget 750) -----
const SET_MAX = 15, BUDGET = 750;
const ownedNums = () => Object.keys(S.counts);
const needsSetlist = () => ownedNums().length > SET_MAX;
const validSetlist = () => ((S.profile && S.profile.setlist) || []).filter(n => S.counts[n]);
const setCost = (arr) => arr.reduce((a, n) => a + BY[n].note, 0);
const pool = () => (needsSetlist() ? validSetlist() : ownedNums()).map(n => BY[n]);
const shareCombo = (a, b) => a.label === b.label || a.dep.split('/').some(d => b.dep.split('/').includes(d));
function setProxy(set) {
  const cs = set.map(n => BY[n]); let v = cs.reduce((a, c) => a + c.note, 0);
  const dep = {}, lab = {}; cs.forEach(c => { c.dep.split('/').forEach(d => { dep[d] = (dep[d] || 0) + 1; }); lab[c.label] = (lab[c.label] || 0) + 1; });
  Object.values(dep).forEach(k => { v += k * (k - 1) * 9; }); Object.values(lab).forEach(k => { v += k * (k - 1) * 9; });
  cs.forEach(c => { if (isLone(c)) v += c.note * 0.5; });
  return v;
}
function autoSetlist() {
  const owned = ownedNums(), size = Math.min(SET_MAX, owned.length);
  let best = null, bp = -1;
  for (let t = 0; t < 30; t++) {
    let set = shuffle(owned).slice(0, size), g = 0;
    while (setCost(set) > BUDGET && g++ < 200) { set.sort((a, b) => BY[b].note - BY[a].note); const out = set[0], cand = owned.filter(n => !set.includes(n) && BY[n].note < BY[out].note); if (!cand.length) break; set[0] = cand[Math.floor(Math.random() * cand.length)]; }
    for (let it = 0; it < 500; it++) {
      const cand = owned.filter(n => !set.includes(n)); if (!cand.length) break;
      const ns = set.slice(); ns[Math.floor(Math.random() * size)] = cand[Math.floor(Math.random() * cand.length)];
      if (setCost(ns) <= BUDGET && setProxy(ns) >= setProxy(set)) set = ns;
    }
    if (setCost(set) <= BUDGET && setProxy(set) > bp) { bp = setProxy(set); best = set; }
  }
  return best || [];
}
const SE = { sel: null, mode: 'note', filter: 'Tout' };
function comboSummary(arr) {
  const dep = {}; arr.forEach(n => BY[n].dep.split('/').forEach(d => { dep[d] = (dep[d] || 0) + 1; }));
  return Object.entries(dep).filter(e => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => e[0] + ' ×' + e[1]).join(' · ') || 'aucun combo département';
}
const budgetBar = (arr) => { const c = setCost(arr), r = c / BUDGET; return `<div style="display:flex;flex-direction:column;gap:6px"><div class="between small"><span class="muted">Budget <b style="color:${c > BUDGET ? 'var(--red2)' : '#fff'}">${c}</b> / ${BUDGET}</span><span class="muted"><b style="color:#fff">${arr.length}</b> / ${SET_MAX} cartes</span></div><div class="bar"><i style="width:${Math.min(100, r * 100)}%;background:${r > 1 ? 'var(--red2)' : r > 0.9 ? '#FF9F43' : '#fff'}"></i></div></div>`; };
function viewSetlistIntro() {
  const sl = validSetlist(), ok = sl.length >= 5;
  return `<div class="screen"><div class="scroll">
<div class="between"><div style="display:flex;flex-direction:column;gap:2px"><span class="h1">Run</span><span class="small muted">Record : manche ${S.profile.record} · ${runPtsToday()}/100 pts aujourd'hui</span></div></div>
<div style="display:flex;flex-direction:column;gap:4px"><span class="h2">Ma setlist</span><span class="small muted">Le Run pioche uniquement dans ces cartes. ${ok ? 'Combos : ' + comboSummary(sl) : 'Choisis jusqu\'à 15 cartes, pour un budget de 750 points de note.'}</span></div>
${budgetBar(sl)}
${ok ? `<div class="grid3 wide">${sl.slice().sort((a, b) => BY[a].dep.localeCompare(BY[b].dep) || BY[b].note - BY[a].note).map(n => cardMini(BY[n])).join('')}</div>` : '<p class="muted small" style="margin:0">Tu as plus de 15 cartes : compose ta setlist pour jouer. Le bouton « Setlist auto » la fait pour toi.</p>'}
<div style="margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-top:6px">${ok ? '<button class="btn btn-red full" data-a="runstart">Lancer le run</button>' : ''}<button class="btn ${ok ? 'btn-ghost' : 'btn-red'} full" data-a="setedit">${ok ? 'Modifier ma setlist' : 'Composer ma setlist'}</button></div>
</div></div>`;
}
function viewSetlist() {
  if (!SE.sel) SE.sel = validSetlist().slice();
  const sel = SE.sel, all = ownedNums().map(n => BY[n]);
  const key = (c) => SE.mode === 'rar' ? RNAME[c.r] : SE.mode === 'dep' ? c.dep : c.label;
  const uniq = (a) => a.filter((v, i) => a.indexOf(v) === i);
  let values = [];
  if (SE.mode === 'rar') values = ['S', 'L', 'E', 'R', 'C'].filter(r => all.some(c => c.r === r)).map(r => RNAME[r]);
  if (SE.mode === 'dep') values = uniq(all.flatMap(c => c.dep.split('/'))).sort((a, b) => parseInt(a) - parseInt(b));
  if (SE.mode === 'lab') values = uniq(all.map(c => c.label)).sort();
  let owned = all.filter(c => SE.filter === 'Tout' ? true : SE.filter === 'Choisies' ? sel.includes(c.num) : SE.mode === 'dep' ? c.dep.split('/').includes(SE.filter) : key(c) === SE.filter);
  const cmp = { note: (a, b) => b.note - a.note, rar: (a, b) => RANK[b.r] - RANK[a.r] || b.note - a.note, dep: (a, b) => a.dep.localeCompare(b.dep, 'fr', { numeric: true }) || b.note - a.note, lab: (a, b) => a.label.localeCompare(b.label) || b.note - a.note }[SE.mode];
  owned = owned.sort(cmp);
  const modes = [['note', 'Note'], ['rar', 'Rareté'], ['dep', 'Départ.'], ['lab', 'Label']].map(m => `<button class="chip ${SE.mode === m[0] ? 'on' : ''}" data-a="semode" data-v="${m[0]}">${m[1]}</button>`).join('');
  const chips = ['Tout', 'Choisies'].concat(values).map(v => `<button class="chip line ${SE.filter === v ? 'on' : ''}" data-a="sefilter" data-v="${esc(v)}">${esc(v)}</button>`).join('');
  const grid = owned.map(c => { const on = sel.includes(c.num); return cardMini(c, { tag: 'button', attrs: `data-a="settoggle" data-v="${c.num}" aria-pressed="${on}"`, badge: on ? IC.tick : '', style: on ? 'box-shadow:0 0 0 3px #E63322' : 'opacity:.55' }); }).join('');
  return `<div class="screen"><div style="padding:22px 16px 10px;display:flex;flex-direction:column;gap:12px">
<div class="between"><h1 class="h1">Ma setlist</h1><button class="btn btn-ghost btn-sm" data-a="setcancel">Annuler</button></div>
${budgetBar(sel)}<span class="small muted">Combos : ${comboSummary(sel)}</span>
<div class="row" style="gap:8px"><button class="chip" data-a="setauto">✨ Setlist auto</button><button class="chip" data-a="setclear">Vider</button></div>
<div class="chips">${modes}</div><div class="chips">${chips}</div></div>
<div class="scroll" style="padding-top:4px;padding-bottom:90px;gap:0"><div class="grid3 wide">${grid}</div>${owned.length ? '' : '<p class="muted small" style="text-align:center;margin-top:30px">Aucune carte dans ce filtre.</p>'}</div>
<div style="position:absolute;left:0;right:0;bottom:0;padding:14px 16px 12px;background:linear-gradient(to bottom,rgba(18,18,18,0),#121212 40%)"><button class="btn full ${sel.length >= 5 ? 'btn-red' : 'btn-off'}" data-a="setsave" ${sel.length >= 5 ? '' : 'disabled'}>${sel.length >= 5 ? 'Enregistrer (' + sel.length + ' cartes)' : 'Choisis au moins 5 cartes'}</button></div>
</div>`;
}
function drawHand() {
  let p = pool();
  const rest = RUN.rest || [];
  if (rest.length && p.length - rest.length >= 5) p = p.filter(c => !rest.includes(c.num));
  p.sort(() => Math.random() - 0.5);
  const hand = p.slice(0, 5);
  // Petite collection : au moins 2 cartes de la main ont un département ou un label en commun
  if (!needsSetlist() && !hand.some((a, i) => hand.some((b, j) => j > i && shareCombo(a, b)))) {
    const extra = p.slice(5).find(x => hand.some(h => shareCombo(x, h)));
    if (extra) { const keep = hand.find(h => shareCombo(extra, h)); const k = hand.findIndex(h => h !== keep); hand[k] = extra; }
  }
  RUN.hand = hand.map(c => c.num); RUN.sel = [];
}
function deal() { drawHand(); RUN.ev = pickEvent(RUN.manche, RUN.hand); RUN.rerolls = RUN.ev && RUN.ev.k === 'freestyle' ? 0 : 1 + (RUN.bonuses.includes('manager') ? 1 : 0); }
function newRun() {
  RUN = { rest: [], manche: 1, bonuses: [], phase: 'play', hand: [], sel: [], rerolls: 1, rid: null, last: null, offer: [], over: null };
  deal();
  const me = RUN; api.startRun().then(id => { me.rid = id; }).catch(() => {});
}
function viewRun() {
  if (!RUN && needsSetlist()) return viewSetlistIntro();
  if (pool().length < 5) return `<div class="screen"><div class="scroll" style="justify-content:center;text-align:center;align-items:center"><h1 class="h1">Run</h1><p class="muted" style="max-width:280px">Il te faut au moins 5 cartes différentes pour jouer. Ouvre des boosters pour compléter ta main.</p><button class="btn btn-red" data-a="nav" data-v="home">Aller à l'accueil</button></div></div>`;
  if (!RUN && needsSetlist()) return viewSetlistIntro();
  if (!RUN) newRun();
  const R = RUN, maxSel = R.bonuses.includes('equipe') ? 4 : 3, tgt = target(R.manche, R.ev);
  const selC = R.sel.map(n => BY[n]), live = calc(selC, R.bonuses, R.ev);
  const ratio = R.sel.length ? live.total / tgt : 0;
  const head = `<div style="padding:22px 16px 0" class="between" ><div style="display:flex;flex-direction:column;gap:2px"><span class="h1">Run</span><span class="small muted">Record : manche ${S.profile.record} · ${runPtsToday()}/100 pts aujourd'hui</span></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span class="pill">Manche ${R.manche}</span>${R.phase === 'play' || R.phase === 'bonus' ? '<button data-a="quit" style="border:0;background:none;color:var(--t3);font-size:12px;font-weight:600;text-decoration:underline;padding:0">Abandonner</button>' : ''}</div></div>
<div style="margin:16px 16px 0;display:flex;flex-direction:column;gap:8px">
<div class="between" style="align-items:baseline"><span class="small muted">Objectif <b style="color:#fff">${tgt}</b></span><span id="livescore" style="font-size:26px;font-weight:800;color:${!R.sel.length ? '#6A6A6A' : ratio >= 1 ? '#fff' : '#B3B3B3'}">${R.sel.length && R.phase !== 'over' ? live.total : '–'}</span></div>
<div class="bar"><i style="width:${Math.min(100, Math.round(ratio * 100))}%;background:${ratio >= 1 ? '#E63322' : ratio >= .8 ? '#FF9F43' : '#fff'}"></i></div>
<div style="display:flex;gap:6px;flex-wrap:wrap;min-height:28px">${R.bonuses.length ? R.bonuses.map(k => `<span style="font-size:12px;font-weight:600;background:var(--s2);padding:6px 11px;border-radius:999px">${BON[k][0]}</span>`).join('') : '<span class="muted" style="font-size:12px;padding:6px 0">Aucun bonus pour l\'instant</span>'}</div>${R.ev && R.phase !== 'over' ? `<div style="display:flex;align-items:center;gap:10px;border-radius:8px;padding:9px 12px;background:${EVENTS[R.ev.k][2] ? 'rgba(255,255,255,.08)' : 'rgba(230,51,34,.18)'}"><span style="font-size:11px;font-weight:800;letter-spacing:.5px;color:${EVENTS[R.ev.k][2] ? '#fff' : 'var(--red2)'}">ÉVÉNEMENT</span><span style="display:flex;flex-direction:column"><span style="font-size:14px;font-weight:800">${esc(evName(R.ev))}</span><span class="small muted">${esc(evDesc(R.ev))}</span></span></div>` : ''}</div>${S.quit ? `<div class="sheet" data-a="quitno"><div data-stop="1"><span class="h2">Abandonner le run ?</span><span class="small muted">Tu gardes les points des manches déjà gagnées (${(R.manche - 1) * 10} pts, dans la limite de 100 par jour).</span><button class="btn btn-red full" data-a="quityes">Abandonner</button><button class="btn btn-ghost full" data-a="quitno">Continuer le run</button></div></div>` : ''}`;
  let body = '';
  if (R.phase === 'play') {
    const hand = R.hand.map(n => { const c = BY[n], t = TH[c.r], on = R.sel.includes(n); return `<button class="hcard ${on ? 'on' : ''}" data-a="pick" data-v="${n}" aria-pressed="${on}" style="background:${t.mini}" aria-label="${esc(c.name)}, note ${c.note}, ${esc(c.dep)}">${photo(c, false, 116, t.silM, 'left:-6px;top:22px')}<div style="position:relative" class="between"><span style="display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span style="font-family:Anton,sans-serif;font-size:20px;line-height:1;color:${t.accent}">${c.note}</span>${isLone(c) ? '<span style="font-size:9px;font-weight:800;letter-spacing:.5px;background:#fff;color:#121212;padding:2px 5px;border-radius:999px">SOLO ×1,5</span>' : ''}</span>${on ? IC.tick : ''}</div><div style="position:relative;display:flex;flex-direction:column;gap:1px;background:linear-gradient(to bottom,rgba(18,18,18,0),rgba(18,18,18,.92) 28%);margin:0 -8px -8px;padding:14px 8px 7px"><span style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span><span style="font-size:11px;color:#B3B3B3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.dep)} · ${esc(c.label)}</span></div></button>`; }).join('');
    const ready = R.sel.length === maxSel;
    body = `<div class="scroll" style="padding-top:6px;gap:12px">
${R.rest && R.rest.length && R.manche >= FATIGUE_FROM ? `<p class="small muted" style="margin:0">Fatigue : ${R.rest.map(n => esc(BY[n].name)).join(', ')} se repose${R.rest.length > 1 ? 'nt' : ''} cette manche.</p>` : R.manche === FATIGUE_FROM - 1 ? '<p class="small muted" style="margin:0">À partir de la manche ' + FATIGUE_FROM + ', les cartes jouées se reposent une manche.</p>' : ''}
<div class="between" style="align-items:baseline"><span style="font-size:18px;font-weight:700">Ta main</span><span class="small muted">${R.sel.length} / ${maxSel} choisies</span></div>
<div class="hand">${hand}</div>
<div><div class="line"><span class="muted">Notes des cartes</span><span style="font-weight:700">${live.base}</span></div>${live.lines.map(l => `<div class="line pop"><span>${esc(l[0])}</span><b>${l[1]}</b></div>`).join('')}${live.lines.length ? '' : '<p class="muted small" style="margin:8px 0 0">Même département ou même label : multiplicateur.</p>'}</div>
<div style="margin-top:auto;display:flex;gap:10px"><button class="btn" style="flex:1;font-size:15px;font-weight:700;background:transparent;${R.rerolls > 0 ? 'border:1px solid #727272;color:#fff' : 'border:1px solid #333;color:#5A5A5A'}" data-a="reroll">Relancer · ${R.rerolls}</button><button class="btn ${ready ? 'btn-red' : 'btn-off'}" style="flex:1.5;font-size:15px" data-a="play" ${ready ? '' : 'disabled'}>Jouer le son</button></div></div>`;
  } else if (R.phase === 'result') {
    const L = R.last;
    body = `<div class="scroll" style="align-items:center;gap:14px;padding-top:14px" id="resarea">
<div class="played">${L.cards.map((n, i) => { const c = BY[n], t = TH[c.r]; return `<div class="flyin" style="width:98px;height:136px;border-radius:8px;position:relative;overflow:hidden;padding:7px;background:${t.mini};display:flex;flex-direction:column;justify-content:space-between;animation-delay:${i * .12}s">${photo(c, false, 108, t.silM, 'left:-6px;top:20px')}<span style="position:relative;font-family:Anton,sans-serif;font-size:18px;line-height:1;color:${t.accent}">${c.note}</span><span style="position:relative;font-size:12px;font-weight:800;background:linear-gradient(to bottom,rgba(18,18,18,0),rgba(18,18,18,.92) 30%);margin:0 -7px -7px;padding:12px 7px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span></div>`; }).join('')}</div>
<div style="display:flex;flex-direction:column;align-items:center;gap:8px;min-height:92px">${L.pops.map((t, i) => `<span class="combo" style="animation-delay:${.6 + i * .35}s">${esc(t)}</span>`).join('')}</div>
<div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:2px"><span class="bigscore" id="bigscore">0</span><span class="muted" style="font-size:14px">objectif ${tgt}</span><div id="burstbox" class="fx burstc" style="top:36px;margin:0"></div></div>
<div id="verdict" class="hidden" style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center"><span style="font-size:24px;font-weight:800">${L.won ? 'Objectif battu' : 'Pas assez'}</span><span class="muted" style="font-size:14px;max-width:300px">${L.won ? (R.bonuses.length >= 5 ? 'Tu as déjà 5 bonus : direct à la manche suivante.' : 'Choisis un bonus pour la manche ' + (R.manche + 1) + '.') : 'Il te manquait ' + Math.max(0, tgt - L.score) + ' points.'}</span></div>
<button id="vbtn" class="btn btn-red full hidden" style="margin-top:auto" data-a="after">${L.won ? (R.bonuses.length >= 5 ? 'Manche suivante' : 'Choisir un bonus') : 'Voir le bilan'}</button></div>`;
  } else if (R.phase === 'bonus') {
    body = `<div class="scroll" style="gap:10px;padding-top:8px"><span style="font-size:24px;font-weight:800">Choisis un bonus</span><span class="muted" style="font-size:14px;margin-bottom:6px">Actif jusqu'à la fin du run · ${R.bonuses.length} / 5 bonus</span>${R.offer.map((k, i) => `<button class="bonus pop" style="animation-delay:${i * .08}s" data-a="bonus" data-v="${k}"><span class="ini">${BON[k][0].replace(/^(Le |La )/, '').charAt(0)}</span><span style="display:flex;flex-direction:column;gap:3px"><span style="font-size:16px;font-weight:700">${BON[k][0]}</span><span class="muted small">${BON[k][1]}</span></span></button>`).join('')}</div>`;
  } else {
    const o = R.over;
    body = `<div class="scroll" style="align-items:center;justify-content:center;text-align:center;gap:12px"><span style="font-size:14px;font-weight:700;color:var(--red2)">Fin du run</span><span style="font-size:40px;font-weight:900;letter-spacing:-1px;line-height:1.05">${R.abandoned ? 'Run abandonné' : 'Manche ' + R.manche + ' atteinte'}</span>${o && o.record_bonus ? '<span style="font-size:14px;font-weight:800;background:var(--red);padding:6px 14px;border-radius:999px">Nouveau record ! +' + o.record_bonus + ' pts</span>' : ''}<span class="muted" style="font-size:14px;max-width:290px">Ton record : manche ${S.profile.record}. 10 points par manche, jusqu'à 100 points par jour. Battre ton record rapporte toujours 50 points en plus.</span><span style="font-size:18px;font-weight:800;background:var(--s2);padding:8px 16px;border-radius:999px;margin-top:4px">${o ? (o.error ? 'Points non enregistrés' : '+' + (o.gain + (o.record_bonus || 0)) + ' pts') : '…'}</span>${o && !o.error && o.capped ? '<span class="small muted">Plafond de 100 points du jour atteint : reviens demain pour en regagner.</span>' : ''}${o && o.error ? `<span class="small" style="color:var(--red2)">${esc(o.error)}</span>` : ''}<button class="btn btn-red full" style="margin-top:14px" data-a="newrun" ${o ? '' : 'disabled'}>Nouveau run</button></div>`;
  }
  return `<div class="screen" id="runscreen">${head}${body}</div>`;
}
// Animation du résultat. Elle repart d'elle-même si l'écran est redessiné entre-temps
// (notification, retour dans l'appli…), et un minuteur de secours affiche toujours le verdict.
function animateResult() {
  const R = RUN, L = R && R.last;
  if (!L || R.phase !== 'result') return;
  const delay = 700 + L.pops.length * 350, dur = 900;
  if (!R.resStart) R.resStart = Date.now();
  const id = (R.animId = (R.animId || 0) + 1);
  let ticks = 0;
  const finish = () => {
    if (RUN !== R || R.phase !== 'result') return;
    const el = document.getElementById('bigscore'); if (!el) return;
    el.textContent = L.score; el.style.color = L.won ? '#fff' : '#FF5A4A';
    const v = document.getElementById('verdict'), btn = document.getElementById('vbtn');
    if (v) v.classList.remove('hidden'); if (btn) btn.classList.remove('hidden');
    if (R.resFx) return; // effets et sons une seule fois
    R.resFx = true;
    try { if (L.won) sfx.win(L.big); else sfx.lose(); } catch (e) {}
    const sc = document.getElementById('runscreen');
    if (!sc) return;
    if (L.big || !L.won) { sc.classList.remove('shakeit'); void sc.offsetWidth; sc.classList.add('shakeit'); }
    if (L.won) {
      const cols = ['#E63322', '#FFFFFF', '#FF8A7A'], box = document.getElementById('burstbox');
      if (box) box.innerHTML = Array.from({ length: 14 }, (_, i) => { const z = 6 + (i % 3) * 3; return `<div style="transform:rotate(${Math.round(i * 360 / 14)}deg)"><i style="top:-${z / 2}px;width:${z}px;height:${z}px;background:${cols[i % 3]};animation-duration:.9s"></i></div>`; }).join('');
    } else { const f = document.createElement('div'); f.className = 'redflash'; sc.appendChild(f); }
  };
  const step = () => {
    if (RUN !== R || R.animId !== id || R.phase !== 'result') return;
    const el = document.getElementById('bigscore'); if (!el) return;
    const k = Math.min(1, Math.max(0, (Date.now() - R.resStart - delay) / dur));
    if (k >= 1) return finish();
    el.textContent = Math.round(L.score * (1 - Math.pow(1 - k, 3)));
    if (k > 0 && ++ticks % 3 === 0) { try { sfx.tick(k); } catch (e) {} }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  setTimeout(() => { if (R.animId === id) finish(); }, Math.max(0, R.resStart + delay + dur + 300 - Date.now()));
}
function finishRun(abandoned = false) {
  const R = RUN; R.phase = 'over'; R.over = null; R.abandoned = abandoned; S.quit = false; render();
  const done = (o) => { if (RUN !== R) return; R.over = o; render(); };
  const send = () => api.finishRun(R.rid, R.manche, abandoned).then(async (res) => { await refresh().catch(() => {}); done(res); }).catch(e => done({ error: niceError(e) }));
  if (R.rid == null) setTimeout(() => R.rid == null ? done({ error: 'Partie non démarrée côté serveur (connexion ?)' }) : send(), 1500); else send();
}

// ================= rendu =================
let lastView = null;
function render() {
  let html = '';
  if (S.view === 'boot') html = '<div class="boot">Chargement…</div>';
  else if (S.view === 'auth') html = viewAuth();
  else if (S.view === 'home') html = viewHome() + nav();
  else if (S.view === 'collection') html = viewCollection() + nav();
  else if (S.view === 'run') html = viewRun() + nav();
  else if (S.view === 'rank') html = viewRank() + nav();
  else if (S.view === 'games') html = viewGames() + nav();
  else if (S.view === 'friends') html = viewFriends() + nav();
  else if (S.view === 'succes') html = viewSucces() + nav();
  else if (S.view === 'setlist') html = viewSetlist() + nav();
  else if (['bt', 'pf', 'ps'].includes(S.view)) html = (G ? viewGame() : viewGames()) + nav();
  else if (S.view === 'booster') html = viewBooster();
  if (S.toast) html += `<div class="toast" data-id="${S.toast.id}">${esc(S.toast.msg)}</div>`;
  // garde la position de défilement sur un même écran
  const sc = $app.querySelector('.scroll'), top = sc && lastView === S.view ? sc.scrollTop : 0;
  const keepInput = S.view === 'auth' ? { p: (document.getElementById('pseudo') || {}).value, w: (document.getElementById('pw') || {}).value } : null;
  const chipScroll = lastView === S.view ? [...$app.querySelectorAll('.chips')].map(r => r.scrollLeft) : [];
  $app.innerHTML = html;
  $app.querySelectorAll('.chips').forEach((r, i) => { if (chipScroll[i]) r.scrollLeft = chipScroll[i]; });
  lastView = S.view;
  const sc2 = $app.querySelector('.scroll'); if (sc2 && top) sc2.scrollTop = top;
  if (keepInput) { if (keepInput.p) document.getElementById('pseudo').value = keepInput.p; if (keepInput.w) document.getElementById('pw').value = keepInput.w; }
  if (S.view === 'booster' && B && B.step === 0 && !B.error) bindPack();
  if (S.view === 'run' && RUN && RUN.phase === 'result') animateResult();
}

// ================= actions =================
const A = {
  nav: (v) => { if (v === 'rank') { LB.player = null; loadLB(); } if (v === 'friends' || v === 'rank') { S.ferr = ''; api.friends().then(f => { S.friends = f; render(); }).catch(() => {}); } go(v); },
  lbtab: (v) => { LB.tab = v; render(); },
  lbscope: (v) => { LB.scope = v; render(); },
  claim: async (code) => { if (S.busy) return; S.busy = true; try { const g = await api.claim(code); await refresh(); sfx.coins(); S.busy = false; toast('Succès débloqué · +' + g + ' pts'); } catch (e) { S.busy = false; toast(niceError(e)); } },
  fadd: () => { const v = (document.getElementById('fpseudo') || {}).value || ''; if (!v.trim()) return; friendAction(async () => { const r = await api.friendRequest(v.trim()); S.fmsg = r; }, 'Demande envoyée'); },
  faccept: (id) => friendAction(() => api.friendRespond(id, true), 'Ami ajouté'),
  frefuse: (id) => friendAction(() => api.friendRespond(id, false)),
  fremove: (id) => friendAction(() => api.friendRemove(id)),
  fsee: (id) => { go('rank'); loadLB().then(() => A.lbplayer(id)); },
  gopen: (v) => openGame(v),
  gstart: () => { const g = G; if (g.type === 'ps') { g.phase = 'q'; render(); } else startRound(); },
  gpick: (v) => answer(v),
  gnext: () => nextRound(),
  gstream: (v) => pickStream(v),
  gnextps: () => nextStream(),
  gquit: () => { stopGame(); G = null; go('games'); },
  lbreload: () => { LB.rows = null; render(); loadLB(); },
  lbplayer: (id) => { LB.player = id; LB.cards = null; render(); api.playerCards(id).then(c => { if (LB.player === id) { LB.cards = c; render(); } }).catch(e => { LB.player = null; toast(niceError(e)); }); },
  lbclose: () => { LB.player = null; render(); },
  authmode: (v) => { S.authMode = v; S.authErr = ''; render(); },
  sheet: () => { S.sheet = true; render(); },
  closesheet: () => { S.sheet = false; render(); },
  logout: async () => { await api.signOut(); RUN = null; B = null; LB.rows = null; LB.player = null; S.profile = null; S.authMode = 'login'; go('auth'); },
  open: (kind) => startBooster(kind),
  tear: () => tear(),
  bnext: () => {
    if (B.phase === 'back') { B.phase = 'face'; sfx.reveal(B.result.cartes[B.step - 1].r); }
    else if (B.step < 5) { B.step++; B.phase = 'back'; cardIn(); }
    else { B.step = 6; sfx.summary(); refresh().then(render).catch(() => {}); }
    render();
  },
  bhome: () => { refresh().catch(() => {}).then(() => go('home')); },
  detail: (n) => { col.detail = n; render(); },
  closedetail: () => { col.detail = null; render(); },
  cmode: (v) => { col.mode = v; col.filter = 'Tout'; render(); },
  cfilter: (v) => { col.filter = v; render(); },
  convert: async () => {
    if (S.busy) return; S.busy = true;
    try { const g = await api.convert(); await refresh(); S.busy = false; sfx.coins(); toast('+' + g + ' pts'); }
    catch (e) { S.busy = false; toast(niceError(e)); }
  },
  pick: (n) => { const R = RUN, max = R.bonuses.includes('equipe') ? 4 : 3, i = R.sel.indexOf(n); if (i >= 0) { R.sel.splice(i, 1); sfx.deselect(); } else if (R.sel.length < max) { R.sel.push(n); sfx.select(); } render(); },
  reroll: () => { if (RUN.rerolls <= 0) return; RUN.rerolls--; drawHand(); render(); },
  play: () => {
    const R = RUN, res = calc(R.sel.map(n => BY[n]), R.bonuses, R.ev), tgt = target(R.manche, R.ev);
    R.last = { score: res.total, won: res.total >= tgt, pops: res.pops, cards: R.sel.slice(), big: res.total >= tgt * 1.5 };
    R.resStart = 0; R.resFx = false; R.phase = 'result'; render();
    sfx.whoosh(); R.last.cards.forEach((_, i) => setTimeout(() => sfx.land(i), 380 + i * 120)); R.last.pops.forEach((_, i) => setTimeout(() => sfx.combo(i), 650 + i * 350));
  },
  after: () => {
    const R = RUN;
    if (!R.last.won) return finishRun();
    if (R.bonuses.length >= 5) { R.manche++; R.rest = R.manche >= FATIGUE_FROM ? R.last.cards.slice() : []; R.phase = 'play'; deal(); return render(); }
    R.offer = Object.keys(BON).filter(k => !R.bonuses.includes(k)).sort(() => Math.random() - 0.5).slice(0, 3);
    R.phase = 'bonus'; render();
  },
  bonus: (k) => { sfx.bonus(); const R = RUN; R.bonuses.push(k); R.manche++; R.rest = R.manche >= FATIGUE_FROM ? R.last.cards.slice() : []; R.phase = 'play'; deal(); render(); },
  newrun: () => { if (needsSetlist()) { RUN = null; render(); } else { newRun(); render(); } },
  runstart: () => { newRun(); render(); },
  setedit: () => { SE.sel = null; go('setlist'); },
  setcancel: () => { SE.sel = null; go('run'); },
  settoggle: (n) => {
    const sel = SE.sel, i = sel.indexOf(n);
    if (i >= 0) { sel.splice(i, 1); sfx.deselect(); }
    else if (sel.length >= SET_MAX) return toast('15 cartes maximum');
    else if (setCost(sel) + BY[n].note > BUDGET) return toast('Budget de 750 dépassé');
    else { sel.push(n); sfx.select(); }
    render();
  },
  semode: (v) => { SE.mode = v; SE.filter = 'Tout'; render(); },
  sefilter: (v) => { SE.filter = v; render(); },
  setauto: () => { SE.sel = autoSetlist(); sfx.bonus(); render(); },
  setclear: () => { SE.sel = []; render(); },
  setsave: async () => {
    if (S.busy) return; S.busy = true;
    try { await api.saveSetlist(SE.sel); await refresh(); S.busy = false; SE.sel = null; RUN = null; go('run'); toast('Setlist enregistrée'); }
    catch (e) { S.busy = false; toast(niceError(e)); }
  },
  quit: () => { S.quit = true; render(); },
  mute: () => { setMuted(!isMuted()); if (!isMuted()) sfx.select(); render(); },
  quitno: () => { S.quit = false; render(); },
  quityes: () => finishRun(true),
};
$app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-a]');
  if (!t || t.disabled) return;
  if (t.classList.contains('sheet') && e.target.closest('[data-stop]')) return; // clic dans la feuille : ne ferme pas
  unlock(); if (!['pick','bnext','tear','bonus','convert'].includes(t.dataset.a)) sfx.tap();
  e.preventDefault();
  A[t.dataset.a] && A[t.dataset.a](t.dataset.v);
});
// PC : la molette fait défiler les rangées de pastilles horizontalement, et on peut les glisser à la souris
$app.addEventListener('wheel', (e) => {
  const row = e.target.closest('.chips');
  if (!row || row.scrollWidth <= row.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault(); row.scrollLeft += e.deltaY;
}, { passive: false });
let chipDrag = null;
$app.addEventListener('pointerdown', (e) => { const row = e.target.closest('.chips'); if (row && e.pointerType === 'mouse') chipDrag = { row, x: e.clientX, left: row.scrollLeft, moved: false }; });
window.addEventListener('pointermove', (e) => { if (!chipDrag) return; const dx = e.clientX - chipDrag.x; if (Math.abs(dx) > 4) chipDrag.moved = true; chipDrag.row.scrollLeft = chipDrag.left - dx; });
window.addEventListener('pointerup', () => { if (chipDrag && chipDrag.moved) { const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 50); } chipDrag = null; });
$app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'fpseudo') { e.preventDefault(); A.fadd(); } });
$app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pseudo = document.getElementById('pseudo').value.trim(), pw = document.getElementById('pw').value;
  if (!/^[A-Za-z0-9_]{3,16}$/.test(pseudo)) { S.authErr = 'Pseudo : 3 à 16 lettres, chiffres ou _ (sans espace ni accent).'; return render(); }
  if (pw.length < 6) { S.authErr = 'Le mot de passe doit faire au moins 6 caractères.'; return render(); }
  S.busy = true; S.authErr = ''; render();
  try {
    if (S.authMode === 'signup') await api.signUp(pseudo, pw); else await api.signIn(pseudo, pw);
    await refresh(); S.busy = false; go('home');
  } catch (err) { S.busy = false; S.authErr = niceError(err); render(); }
});
setInterval(() => { const el = document.getElementById('cd'); if (el) { const s = parisSecondsLeft(); el.textContent = fmtLeft(s); if (s <= 1) setTimeout(render, 1500); } }, 1000);

// ================= démarrage =================
(async () => {
  try {
    const uid = await api.session();
    if (uid) { await refresh(); go('home'); } else go('auth');
  } catch (e) { S.authErr = niceError(e); go('auth'); }
})();
