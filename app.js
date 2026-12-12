// ================= RAP DECK – application =================
import { CARDS } from './cards.js';
import { api, DEMO, niceError, parisDay, prevDay } from './api.js';
import { sfx, isMuted, setMuted, unlock } from './sfx.js';
import { ARTISTS, loadPool, shuffle } from './deezer.js';
import { ACHIEVEMENTS } from './achievements.js';
import * as RE from './run-engine.js';
const { isLone, calc, target, BON, T: RT, TOUR_LEN, isBossRound, dateOf } = RE;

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
  S.quests = await api.quests().catch(() => S.quests || null);
  S.recent = rows.slice().sort((a, b) => (b.last_at || '').localeCompare(a.last_at || '')).slice(0, 3).map(r => r.card_num);
}
function toast(msg) { S.toast = { msg, id: Date.now() }; render(); setTimeout(() => { if (S.toast && Date.now() - S.toast.id >= 2100) { S.toast = null; render(); } }, 2200); }
function readBio() { const el = document.getElementById('pbio'); if (el && S.pedit) S.pedit.bio = el.value.slice(0, 40); }
function go(view) { if (!['bt', 'pf', 'ps'].includes(view)) stopGame(); if (view !== 'profile') S.pedit = null; S.view = view; S.sheet = false; col.detail = null; render(); const sc = $app.querySelector('.scroll'); if (sc) sc.scrollTop = 0; }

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
const questsReady = () => { const Q = S.quests; if (!Q || !Q.quests) return 0; const n = Q.quests.filter(q => q.have >= q.target && !q.claimed).length; return n + (Q.quests.every(q => q.claimed) && !Q.chest ? 1 : 0); };
const Q_IC = { booster: '📦', game1: '🎮', games3: '🎮', rounds5: '🚌', rounds8: '🚌', boss1: '👹', boss2: '👹', bt5: '🎧', pf5: '💿', ps5: '📈' };
const Q_GO = { booster: 'home', game1: 'games', games3: 'games', rounds5: 'run', rounds8: 'run', boss1: 'run', boss2: 'run', bt5: 'games', pf5: 'games', ps5: 'games' };
function questsBlock() {
  const Q = S.quests; if (!Q || !Q.quests) return '';
  const done = Q.quests.filter(q => q.claimed).length, all = done === Q.quests.length;
  const rows = Q.quests.map(q => {
    const ok = q.have >= q.target, pct = Math.round(q.have / q.target * 100);
    const right = q.claimed ? '<span class="qok">✓</span>' : ok ? `<button class="btn btn-red btn-sm qclaim" data-a="qclaim" data-v="${q.code}">+${q.reward} pts</button>` : `<span class="small muted">+${q.reward} pts</span>`;
    return `<div class="qrow ${q.claimed ? 'claimed' : ok ? 'ready' : ''}" ${!ok && !q.claimed && Q_GO[q.code] !== 'home' ? `data-a="nav" data-v="${Q_GO[q.code]}" role="button"` : ''}><span class="qic">${Q_IC[q.code] || '⭐'}</span><span style="flex:1;display:flex;flex-direction:column;gap:5px;min-width:0"><span style="font-size:14px;font-weight:700">${esc(q.label)}</span><span class="between small muted" style="gap:8px"><span class="bar" style="flex:1;height:4px"><i style="width:${pct}%;${ok ? 'background:var(--red)' : ''}"></i></span><span>${q.have}/${q.target}</span></span></span>${right}</div>`;
  }).join('');
  const chest = Q.chest ? '<div class="qchest got"><span class="qic">🎁</span><span style="flex:1;font-size:14px;font-weight:700">Booster bonus récupéré · reviens demain</span><span class="qok">✓</span></div>'
    : `<div class="qchest ${all ? 'ready' : ''}"><span class="qic">🎁</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:14px;font-weight:700">Les 3 quêtes : 1 booster bonus</span><span class="small muted">${done}/3 récupérées</span></span>${all ? '<button class="btn btn-red btn-sm" data-a="qchest">Récupérer</button>' : ''}</div>`;
  return `<div style="display:flex;flex-direction:column;gap:10px"><div class="between" style="align-items:baseline"><span class="h2">Quêtes du jour</span><span class="small muted">nouvelles à minuit</span></div><div class="quests">${rows}${chest}</div></div>`;
}
const pendingIn = () => (S.friends || []).filter(f => f.status === 'pending' && f.incoming).length;
function nav() {
  const v = S.view, t = (id, icon, label) => `<button data-a="nav" data-v="${id}" class="${v === id ? 'on' : ''}" ${v === id ? 'aria-current="page"' : ''}>${icon}${label}</button>`;
  const gv = ['games', 'run', 'bt', 'pf', 'ps', 'setlist'].includes(v);
  const jeux = `<button data-a="nav" data-v="games" class="${gv ? 'on' : ''}" ${gv ? 'aria-current="page"' : ''}>${IC.run()}Jeux</button>`;
  return `<nav class="nav">${t('home', IC.home(v === 'home'), 'Accueil' + (questsReady() ? ' <i class="ndot"></i>' : ''))}${jeux}${t('collection', IC.coll(v === 'collection' || v === 'succes'), 'Collection' + (claimable().length ? ' <i class="ndot"></i>' : ''))}${t('rank', IC.trophy(), 'Classement' + (pendingIn() ? ' <i class="ndot"></i>' : ''))}</nav>`;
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
    : `<span class="small" style="color:#FFB3AA;font-weight:600">Disponible</span><span style="font-size:22px;font-weight:800;line-height:1.1">Booster du jour</span><span class="small" style="color:#D9C2BF">5 cartes, dont 1 Rare ou mieux. <button class="oddlink" data-a="odds">Voir les taux</button></span><button class="btn btn-white btn-sm" style="align-self:flex-start;margin-top:6px;height:40px;font-weight:800;font-size:15px" data-a="open" data-v="daily">Ouvrir</button>`;
  const recent = S.recent.length
    ? `<div class="grid3">${S.recent.map(n => cardMini(BY[n], { tag: 'button', attrs: `data-a="detail" data-v="${n}"` })).join('')}</div>`
    : `<p class="muted small" style="margin:0">Ouvre ton premier booster pour commencer ta collection.</p>`;
  return `<div class="screen"><div class="scroll">
<div class="between"><div class="row" style="gap:10px"><button class="avbtn" data-a="sheet" aria-label="Mon compte">${av(p.pseudo, p.avatar, { cls: 'avatar', me: true })}</button><span style="font-size:26px;font-weight:800;letter-spacing:-.5px">${greet}</span></div><div class="row" style="gap:8px"><button data-a="mute" aria-label="${isMuted() ? 'Activer le son' : 'Couper le son'}" style="width:34px;height:34px;border-radius:50%;border:0;background:rgba(0,0,0,.35);color:#fff;display:flex;align-items:center;justify-content:center">${isMuted() ? '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>' : '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'}</button><span class="pill">${p.points} pts</span></div></div>
${p.welcome_done === false ? `<div class="hero" style="background:linear-gradient(135deg,#E63322,#7A1F17 75%)"><div style="flex:1;display:flex;flex-direction:column;gap:6px"><span class="small" style="color:#FFE1DC;font-weight:700">Bienvenue ${esc(p.pseudo)} !</span><span style="font-size:22px;font-weight:800;line-height:1.1">Pack de bienvenue</span><span class="small" style="color:#FFE1DC">5 Communes différentes offertes pour démarrer ta collection et jouer au Run.</span><button class="btn btn-white btn-sm" style="align-self:flex-start;margin-top:6px;height:40px;font-weight:800;font-size:15px" data-a="open" data-v="welcome">Ouvrir</button></div></div>` : ''}
<div class="hero"><div class="minipack" aria-hidden="true"><div class="band"></div><div class="lg"><b>RAP</b><b>DECK</b></div><div class="ft"></div></div><div style="flex:1;display:flex;flex-direction:column;gap:6px">${hero}</div></div>
${p.bonus_boosters > 0 ? `<div class="tile buyrow" style="background:#3A1410"><span class="packicon" aria-hidden="true"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:15px;font-weight:700">Booster bonus${p.bonus_boosters > 1 ? ' ×' + p.bonus_boosters : ''}</span><span class="small muted">Gagné grâce à ta série de 7 jours</span></span><button class="btn btn-red btn-sm" data-a="open" data-v="bonus">Ouvrir</button></div>` : ''}
${questsBlock()}
<div style="display:flex;flex-direction:column;gap:10px"><div class="between" style="align-items:baseline"><span class="h2">Série de ${streak} jour${streak > 1 ? 's' : ''}</span><span class="small muted">${streakTxt}</span></div><div class="days">${days}</div></div>
<div class="grid2">
<button class="tile gtile" data-a="nav" data-v="games"><span class="playc">${IC.play}</span><span style="display:flex;flex-direction:column;gap:2px"><span style="font-size:17px;font-weight:800">Jeux</span><span class="small muted">Record : manche ${p.record}</span><span class="small muted">${runPtsToday()}/100 pts aujourd'hui</span></span></button>
<button class="tile gtile" data-a="nav" data-v="collection"><span style="font-family:Anton,sans-serif;font-size:30px;line-height:40px">${owned}<span style="font-size:18px;color:#6A6A6A">/51</span></span><span style="display:flex;flex-direction:column;gap:6px;width:100%"><span style="font-size:17px;font-weight:800">Collection</span><span class="bar" style="height:4px"><i style="width:${Math.round(owned / 51 * 100)}%"></i></span></span></button>
</div>
<div class="tile buyrow"><span class="packicon" aria-hidden="true"></span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-size:15px;font-weight:700">Booster supplémentaire</span><span class="small muted">100 pts · 5 cartes · <button class="oddlink" data-a="odds">taux</button></span></span><button class="btn btn-sm ${p.points >= 100 ? 'btn-red' : 'btn-off'}" data-a="open" data-v="buy" ${p.points >= 100 ? '' : 'disabled'}>Acheter</button></div>
<div style="display:flex;flex-direction:column;gap:12px"><span class="h2">Dernières cartes</span>${recent}</div>
</div>${detailOverlay()}${sheet()}</div>`;
}
function sheet() {
  if (!S.sheet) return '';
  return `<div class="sheet" data-a="closesheet"><div data-stop="1"><span class="h2">${esc(S.profile.pseudo)}</span><span class="small muted">Record : manche ${S.profile.record} · ${Object.keys(S.counts).length}/51 cartes</span><button class="btn btn-red full" data-a="nav" data-v="profile">Mon profil</button><button class="btn btn-ghost full" data-a="nav" data-v="friends">Mes amis${pendingIn() ? ' (' + pendingIn() + ' demande' + (pendingIn() > 1 ? 's' : '') + ')' : ''}</button><button class="btn btn-ghost full" data-a="bugopen">🐞 Signaler un bug</button><button class="btn btn-ghost full" data-a="tourstart">Revoir la présentation</button><button class="btn btn-ghost full" data-a="mute">${isMuted() ? 'Son coupé · activer' : 'Son activé · couper'}</button><button class="btn btn-ghost full" data-a="logout">Se déconnecter</button><button class="btn full" style="background:none;color:var(--t2)" data-a="closesheet">Fermer</button></div></div>`;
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
<div style="position:absolute;left:0;right:0;bottom:0;z-index:5;padding:14px 16px 12px;background:linear-gradient(to bottom,rgba(18,18,18,0),#121212 40%)"><button class="btn full ${dup ? 'btn-red' : 'btn-off'}" data-a="convert" ${dup ? '' : 'disabled'}>${dup ? 'Convertir mes doublons · +' + dup + ' pts' : 'Aucun doublon à convertir'}</button></div>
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
    const pod = [rows[1], rows[0], rows[2]].map((r, i) => r ? `<button class="${['p2', 'p1', 'p3'][i]}" data-a="lbplayer" data-v="${r.id}" style="border:0;background:none;color:#fff;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;padding:0">${av(r.pseudo, r.avatar, { me: r.id === LB.me, ring: false, style: !r.avatar && r.id === LB.me ? 'background:var(--red)' : '' })}<span class="nm">${esc(r.pseudo)}${r.id === LB.me ? ' (toi)' : ''}</span><span class="small muted">${T[3](r)}</span><span class="step" style="height:${[56, 78, 40][i]}px">${r._rank}</span></button>` : '<div></div>').join('');
    const list = rows.slice(3).map(r => `<button class="lbrow ${r.id === LB.me ? 'me' : ''}" data-a="lbplayer" data-v="${r.id}"><span class="lbrank">${r._rank}</span>${av(r.pseudo, r.avatar, { me: r.id === LB.me })}<span style="flex:1;display:flex;flex-direction:column;min-width:0"><span style="font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.pseudo)}${r.id === LB.me ? ' (toi)' : ''}</span><span class="small muted">${r.cards}/51 cartes · record manche ${r.record}</span></span><span class="lbval">${LB.tab === 'run' ? r.record : LB.tab === 'coll' ? r.cards : LB.tab === 'streak' ? r.streak : (r[LB.tab + '_best'] || 0)}</span></button>`).join('');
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
  const r = (LB.rows || []).find(x => x.id === LB.player) || { pseudo: '?' }, isMe = r.id === LB.me;
  const counts = LB.cards ? Object.fromEntries(LB.cards.map(x => [x.card_num, x.qty])) : null;
  // Cartes qu'il a et que tu n'as pas : on ne montre que la rareté (ni nom ni photo, même dans le code de la page)
  const mine = S.counts || {}, hidden = counts && !isMe ? CARDS.filter(c => counts[c.num] && !mine[c.num]).length : 0;
  const grid = counts ? CARDS.map(c => !counts[c.num] ? `<div class="locked" style="opacity:.45"><b>?</b><span>${c.num}</span></div>` : mine[c.num] ? cardMini(c) : censorTile(c)).join('') : '';
  return `<div class="screen" style="position:absolute;inset:0;z-index:35;animation:fade .2s"><div class="scroll">
<div class="between"><span class="small muted">${isMe ? 'Ton profil' : 'Profil'}</span><button class="btn btn-ghost btn-sm" data-a="lbclose">Fermer</button></div>
${profileCard(isMe ? myStats() : r, isMe)}
<span class="h2">Collection</span>
${counts ? `${hidden ? `<p class="small muted" style="margin:0">🔒 ${hidden} carte${hidden > 1 ? 's' : ''} que tu n'as pas encore : trouve-les en booster pour les découvrir.</p>` : ''}<div class="grid3 wide">${grid}</div>` : '<p class="muted">Chargement…</p>'}
</div></div>`;
}

// ---------- taux des boosters (identiques à ceux du serveur) ----------
const ODDS = { normal: { C: 64, R: 27, E: 8, L: 0.8, S: 0.2 }, last: { C: 0, R: 75, E: 21, L: 3.3, S: 0.7 } };
const CONVERT = { C: 5, R: 10, E: 25, L: 60, S: 100 };
function oddsSheet() {
  if (!S.odds) return '';
  const pct = (v) => v ? String(v).replace('.', ',') + ' %' : '—';
  const atLeast = (r) => 1 - Math.pow(1 - ODDS.normal[r] / 100, 4) * (1 - ODDS.last[r] / 100);
  const oneIn = (r) => { const p = atLeast(r); return p >= 0.3 ? Math.round(p * 100) + ' %' : '1 sur ' + Math.round(1 / p); };
  const nb = (r) => CARDS.filter(c => c.r === r).length;
  const rows = ['S', 'L', 'E', 'R', 'C'].map(r => `<tr><td><span class="odot" style="background:${TH[r].accent}"></span>${RNAME[r]} <span class="muted">(${nb(r)})</span></td><td>${pct(ODDS.normal[r])}</td><td>${pct(ODDS.last[r])}</td><td>${r === 'C' ? '—' : oneIn(r)}</td></tr>`).join('');
  return `<div class="sheet" data-a="oddsclose" style="z-index:60"><div data-stop="1" style="gap:12px">
<span class="h2">Taux des boosters</span>
<span class="small muted">Chaque booster contient 5 cartes. La 5ᵉ est toujours une Rare ou mieux. Mêmes taux pour le booster du jour, les boosters bonus et ceux achetés.</span>
<table class="odds"><thead><tr><th>Rareté</th><th>Cartes 1 à 4</th><th>5ᵉ carte</th><th>Par booster*</th></tr></thead><tbody>${rows}</tbody></table>
<span class="small muted">* Chance d'en avoir au moins une dans un booster. Entre parenthèses : le nombre de cartes de cette rareté dans la Série 1. Une carte est tirée au hasard parmi celles de la rareté obtenue.</span>
<span class="small muted">Doublons convertis : Commune ${CONVERT.C} · Rare ${CONVERT.R} · Épique ${CONVERT.E} · Légendaire ${CONVERT.L} · Secrète ${CONVERT.S} pts. Le pack de bienvenue contient 5 Communes différentes.</span>
<button class="btn btn-ghost full" data-a="oddsclose">Fermer</button></div></div>`;
}

// ---------- signaler un bug ----------
function bugSheet() {
  if (!S.bug) return '';
  return `<div class="sheet" data-a="bugclose" style="z-index:60"><div data-stop="1">
<span class="h2">🐞 Signaler un bug</span>
<span class="small muted">Explique ce qui ne va pas : ce que tu faisais, ce qui s'est passé, ce que tu attendais. L'écran et ton téléphone sont envoyés automatiquement.</span>
<textarea id="bugtxt" class="finput" maxlength="1000" rows="5" placeholder="Ex. : en tournée, le bouton Jouer ne répond plus après une relance" style="height:auto;padding:12px;resize:none;line-height:1.4">${esc(S.bugText || '')}</textarea>
<button class="btn btn-red full" data-a="bugsend" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Envoi…' : 'Envoyer'}</button>
<button class="btn full" style="background:none;color:var(--t2)" data-a="bugclose">Annuler</button></div></div>`;
}
const bugPage = () => S.view + (S.view === 'run' && RUN ? ' · ' + RUN.phase + ' · manche ' + RUN.manche : '') + (S.view === 'booster' ? ' · booster' : '');

// ---------- présentation pour les nouveaux (bulles sur l'accueil) ----------
const TOUR = [
  ['.hero', '📦', 'Ton booster du jour', 'Chaque jour, 5 cartes gratuites. Ouvre-le 7 jours d\'affilée pour gagner un booster bonus.'],
  ['.quests', '✅', 'Les quêtes du jour', '3 petites missions chaque jour. Termine les 3 pour un booster bonus en plus.'],
  ['.nav [data-v=games]', '🎮', 'Les jeux', 'La Tournée et les mini-jeux te rapportent des points pour acheter d\'autres boosters.'],
  ['.nav [data-v=collection]', '🃏', 'Ta collection', 'Toutes tes cartes, et les succès à débloquer en complétant des sous-collections.'],
  ['.nav [data-v=rank]', '🏆', 'Le classement', 'Ajoute tes potes avec leur pseudo et comparez vos collections et vos records.'],
  ['.avbtn', '👤', 'Ton profil', 'Choisis ta photo de profil parmi tes cartes et expose tes 3 plus belles dans ta vitrine.'],
];
const tourSeen = () => { try { return localStorage.getItem('rd-tour') === '1'; } catch (e) { return true; } };
function tourOverlay() {
  if (S.tour == null || S.view !== 'home') return '';
  const [, ic, title, txt] = TOUR[S.tour], last = S.tour === TOUR.length - 1;
  return `<div id="tour" class="tour"><div class="thole" id="thole"></div><div class="tbub" id="tbub"><div class="between"><span style="font-size:24px">${ic}</span><span class="small muted">${S.tour + 1} / ${TOUR.length}</span></div><b style="font-size:17px">${title}</b><span style="font-size:14px;line-height:1.45;color:#D9D9D9">${txt}</span><div style="display:flex;gap:8px;margin-top:4px">${last ? '' : '<button class="btn btn-ghost btn-sm" data-a="tourskip">Passer</button>'}<button class="btn btn-red btn-sm" style="flex:1" data-a="tournext">${last ? 'C\'est parti !' : 'Suivant'}</button></div></div></div>`;
}
function placeTour() {
  const ov = document.getElementById('tour'); if (!ov) return;
  const el = document.querySelector(TOUR[S.tour][0]), hole = document.getElementById('thole'), bub = document.getElementById('tbub');
  if (!el) { hole.style.display = 'none'; bub.style.top = '40%'; return; }
  if (!el.closest('.nav')) el.scrollIntoView({ block: 'center', behavior: 'instant' });
  requestAnimationFrame(() => {
    const r = el.getBoundingClientRect(), pad = 6, vh = window.innerHeight, vw = Math.min(window.innerWidth, document.documentElement.clientWidth);
    Object.assign(hole.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px', borderRadius: el.closest('.nav') || el.classList.contains('avbtn') ? '14px' : '16px' });
    const bh = bub.offsetHeight, below = r.bottom + 14 + bh < vh - 8;
    bub.style.top = (below ? r.bottom + 14 : Math.max(10, r.top - 14 - bh)) + 'px';
    const bw = bub.offsetWidth, cx = r.left + r.width / 2;
    bub.style.left = Math.max(10, Math.min(vw - bw - 10, cx - bw / 2)) + 'px';
    bub.style.setProperty('--ax', Math.max(18, Math.min(bw - 18, cx - parseFloat(bub.style.left))) + 'px');
    bub.classList.toggle('up', !below);
  });
}

// ---------- profil joueur ----------
// Photo de profil = une carte. Si c'est une carte que tu n'as pas, on ne montre que sa rareté.
function av(pseudo, num, { cls = 'lbav', style = '', me = false, ring = true, big = false } = {}) {
  const c = num && BY[num], own = c && (me || (S.counts || {})[num]);
  if (!c) return `<span class="${cls}" style="${style}">${esc((pseudo || '?').charAt(0))}</span>`;
  const t = TH[c.r], rg = ring ? `box-shadow:0 0 0 2px ${t.accent};` : '';
  if (!own) return `<span class="${cls}" style="background:${t.mini};color:${t.accent};${rg}${style}" aria-label="Carte ${RNAME[c.r]}">?</span>`;
  const src = photoSrc(c, big);
  return `<span class="${cls} avimg" style="background:${t.mini};${rg}${style}">${src ? `<img src="${src}" alt="" loading="lazy" onerror="if(!this.dataset.f){this.dataset.f=1;this.src='photos/'+this.src.split('/').pop()}else{this.remove()}">` : esc(pseudo.charAt(0))}</span>`;
}
const censorTile = (c) => `<div class="locked censor r${c.r}" style="background:${TH[c.r].mini};border-color:${TH[c.r].accent}" aria-label="Carte ${RNAME[c.r]} que tu n'as pas"><b style="color:${TH[c.r].accent}">?</b><span style="color:${TH[c.r].accent};font-weight:800">${RNAME[c.r]}</span></div>`;
function myStats() {
  const p = S.profile || {};
  return { pseudo: p.pseudo, avatar: p.avatar, bio: p.bio, showcase: p.showcase || [], record: p.record || 1, streak: streakInfo().streak, cards: Object.keys(S.counts || {}).length,
    bt_best: p.bt_best || 0, pf_best: p.pf_best || 0, ps_best: p.ps_best || 0, ach: ACHIEVEMENTS.filter(a => achProgress(a).claimed).length };
}
function profileCard(p, me) {
  const st = (ic, v, l) => `<div class="pstat"><span class="psi">${ic}</span><b>${v}</b><span>${l}</span></div>`;
  const sc = (p.showcase || []).filter(n => BY[n]);
  // Vitrine : 3 socles sous des projecteurs, la carte du milieu en avant ; reflets selon la rareté, cartes qui flottent et s'inclinent au doigt
  const order = [1, 0, 2];
  const slots = [0, 1, 2].map(i => {
    const n = sc[order[i]], pos = ['left', 'center', 'right'][i], d = 'animation-delay:' + (0.12 * order[i]) + 's';
    if (!n) return `<div class="vslot ${pos} empty" style="${d}">${me ? `<button class="locked pslot" data-a="pedit" data-v="vitrine"><b>+</b><span>Ajouter</span></button>` : '<div class="locked pslot" style="opacity:.35"><b>·</b></div>'}<i class="vbase"></i></div>`;
    const c = BY[n], seen = me || (S.counts || {})[n];
    return `<div class="vslot ${pos} r${seen ? c.r : 'X'}" style="--ac:${TH[c.r].accent};${d}"><i class="vbeam"></i><div class="vcard" style="animation-delay:${-0.9 * i}s">${seen ? cardMini(c, { cls: 'showc' }) : censorTile(c)}${seen && 'SLE'.includes(c.r) ? '<i class="vholo"></i>' : ''}</div><i class="vshadow" style="animation-delay:${-0.9 * i}s"></i><i class="vbase"></i></div>`;
  }).join('');
  return `<div class="phead">${av(p.pseudo, p.avatar, { cls: 'pav', me, big: true })}<div style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1"><span class="pps">${esc(p.pseudo)}</span>${p.bio ? `<span class="pbio">« ${esc(p.bio)} »</span>` : me ? '<button data-a="pedit" data-v="avatar" class="pbio" style="border:0;background:none;padding:0;text-align:left;color:var(--t3)">Ajoute une bio…</button>' : ''}<span class="small muted">🏅 ${p.ach || 0} succès${p.record >= 16 ? ' · 🏆 Tournée gagnée' : ''}</span></div></div>
<div class="pgrid">${st('🃏', (p.cards || 0) + '<small>/51</small>', 'cartes')}${st('🚌', p.record || 1, 'record manche')}${st('🔥', (p.streak || 0) + '<small> j</small>', 'série')}${st('🎧', p.bt_best || 0, 'blind test')}${st('💿', p.pf_best || 0, 'pochette')}${st('📈', p.ps_best || 0, 'plus streamé')}</div>
<div style="display:flex;flex-direction:column;gap:10px"><span class="h2">Vitrine</span><div class="vitrine"><i class="vspot l"></i><i class="vspot r"></i>${slots}<i class="vfloor"></i></div></div>`;
}
function viewProfile() {
  if (S.pedit) return viewProfileEdit();
  return `<div class="screen"><div class="scroll">
<div class="between"><h1 class="h1">Mon profil</h1><button class="btn btn-ghost btn-sm" data-a="pedit" data-v="avatar">Modifier</button></div>
${profileCard(myStats(), true)}
<div style="display:flex;flex-direction:column;gap:8px;margin-top:6px"><button class="btn btn-ghost full" data-a="nav" data-v="succes">Mes succès</button><button class="btn btn-ghost full" data-a="nav" data-v="friends">Mes amis</button></div>
</div></div>`;
}
function viewProfileEdit() {
  const E = S.pedit, owned = CARDS.filter(c => (S.counts || {})[c.num]).sort((a, b) => 'SLERC'.indexOf(a.r) - 'SLERC'.indexOf(b.r) || b.note - a.note);
  const grid = owned.map(c => {
    const on = E.tab === 'avatar' ? E.avatar === c.num : E.showcase.includes(c.num);
    const badge = on ? `<span class="pebadge">${E.tab === 'avatar' ? '✓' : E.showcase.indexOf(c.num) + 1}</span>` : '';
    return cardMini(c, { tag: 'button', cls: on ? 'pesel' : '', attrs: `data-a="pepick" data-v="${c.num}"`, badge });
  }).join('');
  return `<div class="screen"><div class="scroll">
<div class="between"><h1 class="h1">Modifier</h1><button class="btn btn-ghost btn-sm" data-a="pecancel">Annuler</button></div>
<div class="phead">${av(S.profile.pseudo, E.avatar, { cls: 'pav', me: true, big: true })}<div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0"><span class="pps">${esc(S.profile.pseudo)}</span>
<input id="pbio" class="finput" maxlength="40" placeholder="Ta bio (40 caractères)" value="${esc(E.bio || '')}" autocomplete="off"><span class="small muted" id="pbioc">${(E.bio || '').length}/40</span></div></div>
<div class="row" style="gap:6px;background:var(--s1);border-radius:999px;padding:4px;align-self:flex-start">${[['avatar', 'Photo de profil'], ['vitrine', 'Vitrine · ' + E.showcase.length + '/3']].map(x => `<button class="chip ${E.tab === x[0] ? 'on' : ''}" style="${E.tab === x[0] ? '' : 'background:transparent'}" data-a="petab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
<span class="small muted" style="margin-top:-4px">${E.tab === 'avatar' ? 'Choisis la carte qui sera ta photo de profil.' : 'Choisis jusqu\'à 3 cartes à exposer, dans l\'ordre.'}</span>
${owned.length ? `<div class="grid3 wide">${grid}</div>` : '<p class="muted">Ouvre des boosters pour avoir des cartes à montrer.</p>'}
<button class="btn btn-red full" style="position:sticky;bottom:0;margin-top:auto;z-index:5" data-a="pesave" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Enregistrement…' : 'Enregistrer'}</button>
</div></div>`;
}

// ---------- succès ----------
function viewSucces() {
  const groups = [['set', 'Sous-collections'], ['rar', 'Raretés'], ['prog', 'Progression']];
  const total = ACHIEVEMENTS.length, got = ACHIEVEMENTS.filter(a => achProgress(a).claimed).length;
  const item = (a) => {
    const r = achProgress(a), pct = Math.round(r.have / r.need * 100);
    if (a.hidden && !r.done) return `<div class="tile secretach" style="display:flex;align-items:center;gap:12px"><span style="font-size:26px">🔒</span><span style="display:flex;flex-direction:column;gap:2px;flex:1"><b style="font-size:16px">Succès secret</b><span class="small muted">Continue à jouer pour le découvrir</span></span><span class="small muted">+? pts</span></div>`;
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
  const row = (f, btns) => `<div class="lbrow" style="cursor:default">${av(f.pseudo, f.avatar)}<span style="flex:1;font-weight:800;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.pseudo)}</span>${btns}</div>`;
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
${tile('run', 'Tournée', '5 dates, 5 boss, avec tes cartes · ' + runPtsToday() + '/100 pts aujourd\'hui', 'M' + p.record)}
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
const fr = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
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
// Setlist auto : à chaque appui, un thème différent (un département ou un label que tu as en nombre),
// ou une setlist « équilibrée » sans thème. On garde ensuite une des meilleures, pas toujours la même.
function autoThemes() {
  const owned = ownedNums(), dep = {}, lab = {};
  owned.forEach(n => { const c = BY[n]; c.dep.split('/').forEach(d => { dep[d] = (dep[d] || 0) + 1; }); lab[c.label] = (lab[c.label] || 0) + 1; });
  return [...Object.entries(dep).filter(e => e[1] >= 3).map(e => ({ t: 'dep', v: e[0] })), ...Object.entries(lab).filter(e => e[1] >= 3).map(e => ({ t: 'lab', v: e[0] }))];
}
function autoSetlist() {
  const owned = ownedNums(), size = Math.min(SET_MAX, owned.length);
  const themes = autoThemes().filter(x => !SE.theme || x.v !== SE.theme.v);
  const theme = themes.length && Math.random() < 0.8 ? themes[Math.floor(Math.random() * themes.length)] : null;
  const fits = (n) => theme && (theme.t === 'dep' ? BY[n].dep.split('/').includes(theme.v) : BY[n].label === theme.v);
  const score = (set) => setProxy(set) + (theme ? set.filter(fits).length * 30 : 0);
  const found = [];
  for (let t = 0; t < 30; t++) {
    let set = shuffle(owned).slice(0, size), g = 0;
    while (setCost(set) > BUDGET && g++ < 200) { set.sort((a, b) => BY[b].note - BY[a].note); const out = set[0], cand = owned.filter(n => !set.includes(n) && BY[n].note < BY[out].note); if (!cand.length) break; set[0] = cand[Math.floor(Math.random() * cand.length)]; }
    for (let it = 0; it < 500; it++) {
      const cand = owned.filter(n => !set.includes(n)); if (!cand.length) break;
      const ns = set.slice(); ns[Math.floor(Math.random() * size)] = cand[Math.floor(Math.random() * cand.length)];
      if (setCost(ns) <= BUDGET && score(ns) >= score(set)) set = ns;
    }
    if (setCost(set) <= BUDGET) found.push({ set, v: score(set) });
  }
  if (!found.length) return [];
  const top = Math.max(...found.map(f => f.v)), good = found.filter(f => f.v >= top * 0.93);
  SE.theme = theme || { t: 'mix', v: '' };
  return good[Math.floor(Math.random() * good.length)].set;
}
const SE = { sel: null, mode: 'note', filter: 'Tout', theme: null };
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
<div class="row" style="gap:8px"><button class="chip" data-a="setauto">✨ Setlist auto</button><button class="chip" data-a="setclear">Vider</button>${SE.theme ? `<span class="small muted" style="align-self:center">${SE.theme.t === 'mix' ? 'Setlist équilibrée' : 'Thème : ' + esc(SE.theme.t === 'dep' ? (/^\d/.test(SE.theme.v) ? 'le ' + SE.theme.v : SE.theme.v) : SE.theme.v)} · réappuie pour une autre</span>` : ''}</div>
<div class="chips">${modes}</div><div class="chips">${chips}</div></div>
<div class="scroll" style="padding-top:4px;padding-bottom:90px;gap:0"><div class="grid3 wide">${grid}</div>${owned.length ? '' : '<p class="muted small" style="text-align:center;margin-top:30px">Aucune carte dans ce filtre.</p>'}</div>
<div style="position:absolute;left:0;right:0;bottom:0;z-index:5;padding:14px 16px 12px;background:linear-gradient(to bottom,rgba(18,18,18,0),#121212 40%)"><button class="btn full ${sel.length >= 5 ? 'btn-red' : 'btn-off'}" data-a="setsave" ${sel.length >= 5 ? '' : 'disabled'}>${sel.length >= 5 ? 'Enregistrer (' + sel.length + ' cartes)' : 'Choisis au moins 5 cartes'}</button></div>
</div>`;
}
// ---------- Règles de la tournée (s'ouvrent seules la 1re fois, puis via le bouton « ? ») ----------
const HELP = [
  ['🎤', 'Le but', [
    'À chaque manche, tu reçois une main de cartes et tu en choisis <b>3</b> pour faire un son.',
    'Le son marque des points. Si ton score atteint <b>l\'objectif</b>, tu passes à la manche suivante.',
    'L\'objectif monte à chaque manche. Si tu rates une seule manche, le run s\'arrête.',
    'Pas content de ta main ? Le bouton <b>Relancer</b> te redonne d\'autres cartes (1 fois par manche, de base).']],
  ['🔥', 'Les combos', [
    'Ton score part de la somme des notes de tes cartes, puis il est multiplié par les combos.',
    '<b>Même département</b> ou <b>même label</b> : 2 cartes ×1,5 · 3 cartes ×2 · 4 cartes ×3.',
    'Un combo département et un combo label se cumulent : vise les cartes qui partagent les deux.',
    'Une carte <b>SOLO</b> (seule de son département dans la série) compte ×1,5 même sans combo.',
    'À partir de la manche 5, les cartes que tu viens de jouer sont <b>fatiguées</b> et se reposent une manche.']],
  ['🚌', 'La tournée', [
    'Une tournée, c\'est <b>5 dates de 3 manches</b>, donc 15 manches.',
    'La 3e manche de chaque date est un <b>boss</b> avec une règle spéciale (ta meilleure carte compte 0, objectif plus haut…). Son affiche te présente sa règle juste avant la manche.',
    'Certaines manches ont aussi un <b>événement</b>, bon ou mauvais.',
    'Au départ, tu choisis un <b>contrat</b> parmi 2 : un avantage et un inconvénient pour toute la tournée.',
    'Bats les 5 boss pour gagner la tournée, puis continue en <b>mode infini</b> si tu veux battre ton record.']],
  ['💿', 'La boutique', [
    'Chaque manche gagnée te rapporte des <b>disques</b> 💿 : plus tu dépasses l\'objectif, plus tu en gagnes (+3 sur un boss).',
    '<b>Bonus</b> : un effet permanent pour le run (ex. Grosse équipe : tu joues 4 cartes). 5 emplacements maximum.',
    '<b>Niveau de combo</b> : +0,5 aux multiplicateurs département ou label. Ça se cumule.',
    '<b>Remix</b> : +10 à la note d\'une de tes cartes jusqu\'à la fin du run.',
    'Les disques ne servent que pendant le run : dépense-les !']],
  ['🏆', 'Points et setlist', [
    'Chaque manche gagnée rapporte <b>10 points</b> pour acheter des boosters, jusqu\'à 100 points par jour.',
    'Battre ton record de manche donne <b>+50 points</b>, même au-delà de la limite du jour.',
    'Si tu as plus de 15 cartes, tu joues avec une <b>setlist</b> : 15 cartes dont le total des notes ne dépasse pas 750. Le bouton « Setlist auto » en fait une pour toi.',
    'Tu peux abandonner à tout moment : tu gardes les points déjà gagnés.']],
];
function viewHelp() {
  const i = S.help, [ic, title, lines] = HELP[i], last = i === HELP.length - 1;
  return `<div class="sheet" data-a="helpclose" style="align-items:center;padding:16px"><div data-stop="1" style="border-radius:14px;max-height:100%;overflow:auto;gap:14px">
<div class="between"><span class="small muted">${i + 1} / ${HELP.length}</span><button data-a="helpclose" aria-label="Fermer" style="border:0;background:none;color:var(--t2);font-size:22px;line-height:1;padding:0 4px">×</button></div>
<span style="font-size:40px;line-height:1">${ic}</span><span class="h2">${title}</span>
<ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:9px;font-size:14px;line-height:1.45;color:#D9D9D9">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
<div style="display:flex;justify-content:center;gap:6px;margin-top:2px">${HELP.map((_, k) => `<i style="width:${k === i ? 18 : 6}px;height:6px;border-radius:3px;background:${k === i ? 'var(--red)' : '#4A4A4A'};display:block"></i>`).join('')}</div>
<div style="display:flex;gap:10px">${i ? '<button class="btn btn-ghost" style="flex:1" data-a="helpprev">Retour</button>' : ''}<button class="btn btn-red" style="flex:2" data-a="${last ? 'helpclose' : 'helpnext'}">${last ? 'C\'est parti' : 'Suivant'}</button></div></div></div>`;
}
const helpSeen = () => { try { return localStorage.getItem('rd-help-run') === '1'; } catch (e) { return true; } };
// ---------- Run : tournée de 5 dates (3 manches, la 3e = boss), contrat, boutique, mode infini ----------
const poolNums = () => pool().map(c => c.num);
function newRun() {
  RUN = RE.newRunState(poolNums());
  RUN.rid = null; RUN.over = null;
  const me = RUN; api.startRun().then(id => { me.rid = id; }).catch(() => {});
}
const startManche = () => { RE.startRound(RUN, poolNums(), !needsSetlist()); RUN.dealKey = (RUN.dealKey || 0) + 1; };
const BON_UI = { inde: ['🦅', '#3D5A80'], studio: ['🎚️', '#6A4C93'], quartier: ['🏘️', '#B5522B'], producteur: ['🎛️', '#2A7F62'], manager: ['💼', '#4A4E69'], feat: ['🤝', '#C08A1E'], disque: ['🥇', '#A67C00'], tete: ['⭐', '#9D2B4B'], equipe: ['👥', '#1F6F8B'] };
const BOSS_UI = {
  clash: ['⚔️', '#7A1F1F', "Le rappeur d'en face est venu pour te clasher."],
  mur: ['🧱', '#5C3B2E', 'Salle pleine à craquer… et très exigeante.'],
  refus: ['🚫', '#3B2E5C', 'Ton label te lâche ce soir.'],
  silence: ['🔌', '#1E2A38', 'Le courant saute : pas de deuxième chance.'],
  difficile: ['🙄', '#5A4712', "Le public n'est pas venu pour les petits."],
  masque: ['🎭', '#2E2E2E', 'Des inconnus sont montés sur scène avec toi.'],
  coupure: ['⚡', '#12324A', 'La moitié de la sono est en panne.'],
};
const bossUI = (ev) => BOSS_UI[ev && ev.k] || ['👹', '#5A1A1A', ''];
const TAG_UI = { solo: 'SOLO ×1,5', remix: 'REMIX', producteur: 'PRODUCTEUR', event: 'ÉVÉNEMENT', contract: 'CONTRAT', boss: 'BOSS', zero: '0' };
function bonusTiles(R) {
  const slots = RE.maxSlots(R), tiles = [];
  for (let i = 0; i < slots; i++) {
    const k = R.bonuses[i];
    if (!k) { tiles.push('<span class="btile empty"></span>'); continue; }
    const [ic, col] = BON_UI[k] || ['✨', '#444'];
    tiles.push(`<button class="btile ${R.newTile === k ? 'land' : ''}" data-a="bontip" data-v="${k}" data-bon="${k}" style="background:${col}" aria-label="${esc(BON[k][0])}"><span class="bi">${ic}</span><span class="bn">${esc(BON[k][0].replace(/^(Le |La )/, ''))}</span></button>`);
  }
  const tip = R.tip && BON[R.tip] ? `<span class="small" style="color:#D9D9D9"><b>${esc(BON[R.tip][0])}</b> · ${esc(BON[R.tip][1])}</span>` : '';
  return `<div class="tiles">${tiles.join('')}</div>${tip}`;
}
const chip = (txt, style = '') => `<span style="font-size:12px;font-weight:600;background:var(--s2);padding:6px 11px;border-radius:999px;${style}">${txt}</span>`;
function runHeader(R, tgt, live) {
  const ratio = R.sel.length && live ? live.total / tgt : 0;
  const inTour = R.manche <= TOUR_LEN;
  const stage = inTour ? `Date ${dateOf(R.manche)}/${RT.dates} · ${RE.cityOf(R.manche)} · Manche ${R.manche}` : `${RE.cityOf(R.manche)} · Manche ${R.manche}`;
  const boss = R.ev && R.ev.boss;
  const chips = [];
  if (R.contract) chips.push(chip('📜 ' + esc(RE.contractName(R.contract)), 'background:rgba(255,255,255,.12)'));
  if (R.lv.dep) chips.push(chip('Dép. niv. ' + (R.lv.dep + 1), 'background:#3A1410'));
  if (R.lv.lab) chips.push(chip('Label niv. ' + (R.lv.lab + 1), 'background:#3A1410'));
  const evBox = R.ev && ['play', 'result'].includes(R.phase) ? `<div style="display:flex;align-items:center;gap:10px;border-radius:8px;padding:9px 12px;background:${boss ? 'rgba(230,51,34,.35)' : RE.evGood(R.ev) ? 'rgba(255,255,255,.08)' : 'rgba(230,51,34,.18)'}"><span style="font-size:11px;font-weight:800;letter-spacing:.5px;color:${boss || !RE.evGood(R.ev) ? 'var(--red2)' : '#fff'}">${boss ? bossUI(R.ev)[0] + ' BOSS' : 'ÉVÉNEMENT'}</span><span style="display:flex;flex-direction:column"><span style="font-size:14px;font-weight:800">${esc(RE.evName(R.ev))}</span><span class="small muted">${esc(RE.evDesc(R.ev))}</span></span></div>` : '';
  const showScore = R.phase === 'play';
  return `<div style="padding:22px 16px 0" class="between"><div style="display:flex;flex-direction:column;gap:2px"><span class="h1">${inTour ? 'Tournée' : 'Mode infini'}</span><span class="small muted">${stage} · record ${S.profile.record}</span></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><span style="display:flex;gap:6px;align-items:center"><button data-a="help" aria-label="Règles" style="width:30px;height:30px;border-radius:50%;border:1px solid #555;background:none;color:#fff;font-weight:800;font-size:14px">?</button><span class="pill">💿 ${R.disques}</span></span>${['play', 'shop', 'contract'].includes(R.phase) ? '<button data-a="quit" style="border:0;background:none;color:var(--t3);font-size:12px;font-weight:600;text-decoration:underline;padding:0">Abandonner</button>' : ''}</div></div>
<div style="margin:14px 16px 0;display:flex;flex-direction:column;gap:8px">
${showScore ? `<div class="between" style="align-items:baseline"><span class="small muted">Objectif ${R.ev && R.ev.boss && R.ev.k === 'mur' ? '🧱 ' : ''}<b style="color:#fff">${tgt}</b></span><span id="livescore" style="font-size:26px;font-weight:800;color:${!R.sel.length ? '#6A6A6A' : ratio >= 1 ? '#fff' : '#B3B3B3'}">${R.sel.length && live ? (R.sel.some(n => (R.masked || []).includes(n)) ? '?' : live.total) : '–'}</span></div>
<div class="bar"><i style="width:${Math.min(100, Math.round(ratio * 100))}%;background:${ratio >= 1 ? '#E63322' : ratio >= .8 ? '#FF9F43' : '#fff'}"></i></div>` : ''}
${R.phase !== 'contract' ? bonusTiles(R) : ''}${chips.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${chips.join('')}</div>` : ''}${evBox}</div>
${S.quit ? `<div class="sheet" data-a="quitno"><div data-stop="1"><span class="h2">Abandonner le run ?</span><span class="small muted">Tu gardes les points des manches déjà gagnées (${(R.manche - 1) * 10} pts, dans la limite de 100 par jour).</span><button class="btn btn-red full" data-a="quityes">Abandonner</button><button class="btn btn-ghost full" data-a="quitno">Continuer le run</button></div></div>` : ''}`;
}
function viewRun() {
  if (!RUN && needsSetlist()) return viewSetlistIntro();
  if (pool().length < 5) return `<div class="screen"><div class="scroll" style="justify-content:center;text-align:center;align-items:center"><h1 class="h1">Tournée</h1><p class="muted" style="max-width:280px">Il te faut au moins 5 cartes différentes pour jouer. Ouvre des boosters pour compléter ta main.</p><button class="btn btn-red" data-a="nav" data-v="home">Aller à l'accueil</button></div></div>`;
  if (!RUN) newRun();
  const R = RUN, tgt = target(R), maxSel = RE.handSize(R);
  const live = R.phase === 'play' ? calc(R.sel.map(n => BY[n]), R) : null;
  let body = '';
  if (R.phase === 'contract') {
    body = `<div class="scroll" style="gap:12px;padding-top:8px"><span style="font-size:24px;font-weight:800">Choisis ton contrat</span><span class="muted small" style="margin-bottom:4px">Il s'applique à toute la tournée : un avantage, un inconvénient. 5 dates de 3 manches, la 3e est toujours un boss.</span>
<button data-a="help" style="align-self:flex-start;border:0;background:none;color:var(--red2);font-size:13px;font-weight:700;padding:0;margin-top:-4px">Comment ça marche ?</button>
${R.offers.map((c, i) => `<button class="bonus pop" style="animation-delay:${i * .08}s;padding:18px" data-a="contract" data-v="${i}"><span class="ini">📜</span><span style="display:flex;flex-direction:column;gap:4px"><span style="font-size:17px;font-weight:800">${esc(RE.contractName(c))}</span><span class="muted small">${esc(RE.contractDesc(c))}</span></span></button>`).join('')}</div>`;
  } else if (R.phase === 'bossintro') {
    const [ic, col, tag] = bossUI(R.ev);
    body = `<div class="scroll" style="align-items:center;justify-content:center;padding-top:6px">
<div class="poster" style="--bc:${col}"><div class="prays"></div>
<span class="pk">BOSS · DATE ${dateOf(R.manche) <= RT.dates ? dateOf(R.manche) : '∞'} · ${esc(RE.cityOf(R.manche).toUpperCase())}</span>
<span class="pic">${ic}</span>
<span class="pname">${esc(RE.evName(R.ev))}</span>
<span class="ptag">${esc(tag)}</span>
<span class="prule">${esc(RE.evDesc(R.ev))}</span>
<span class="pfoot">Objectif <b>${tgt}</b> · victoire : +3 💿 en plus</span></div>
<button class="btn btn-red full" style="margin-top:18px" data-a="bossgo">Monter sur scène</button></div>`;
  } else if (R.phase === 'play') {
    const fresh = R.dealSeen !== R.dealKey; R.dealSeen = R.dealKey;
    const selC = R.sel.map(n => BY[n]);
    const masked = R.masked || [], bossK = R.ev && R.ev.boss ? R.ev.k : '';
    const zeroN = live && live.steps ? live.steps.filter(x => x.t === 'card' && x.tags.includes('zero')).map(x => R.sel[x.i]) : [];
    const stampOf = (c) => zeroN.includes(c.num) ? '⚔️ 0' : (bossK === 'refus' && c.label === R.ev.lab) || (bossK === 'difficile' && c.r === 'C') ? '−50 %' : '';
    const shared = (c) => { for (const o of selC) { const d = c.dep.split('/').find(x => o.dep.split('/').includes(x)); if (d) return d; if (o.label === c.label) return c.label; } return ''; };
    const hand = R.hand.map((n, i) => { const c = BY[n], t = TH[c.r], on = R.sel.includes(n), rx = R.remix[n] || 0, mk = !on && R.sel.length && !masked.includes(n) ? shared(c) : '', st = stampOf(c);
      if (masked.includes(n)) return `<button class="hcard masked ${on ? 'on' : ''} ${fresh ? 'deal' : ''}" data-a="pick" data-v="${n}" aria-pressed="${on}" style="${fresh ? 'animation-delay:' + (i * 0.08) + 's' : ''}" aria-label="Carte masquée"><span class="mq">🎭</span><span class="mqt">?</span>${on ? '<span style="position:absolute;top:8px;right:8px">' + IC.tick + '</span>' : ''}</button>`;
      return `<button class="hcard ${on ? 'on' : ''} ${mk ? 'match' : ''} ${fresh ? 'deal' : ''}" data-a="pick" data-v="${n}" aria-pressed="${on}" style="background:${t.mini};${fresh ? 'animation-delay:' + (i * 0.08) + 's' : ''}" aria-label="${esc(c.name)}, note ${c.note + rx}, ${esc(c.dep)}">${photo(c, false, 116, t.silM, 'left:-6px;top:22px')}${mk ? `<span class="mtag">🔗 ${esc(mk)}</span>` : ''}${st ? `<span class="bstamp">${st}</span>` : ''}<div style="position:relative" class="between"><span style="display:flex;flex-direction:column;gap:3px;align-items:flex-start"><span style="font-family:Anton,sans-serif;font-size:20px;line-height:1;color:${t.accent}">${c.note + rx}</span>${rx ? '<span style="font-size:9px;font-weight:800;background:var(--red);color:#fff;padding:2px 5px;border-radius:999px">REMIX +' + rx + '</span>' : ''}${isLone(c) ? '<span style="font-size:9px;font-weight:800;letter-spacing:.5px;background:#fff;color:#121212;padding:2px 5px;border-radius:999px">SOLO ×1,5</span>' : ''}</span>${on ? IC.tick : ''}</div><div style="position:relative;display:flex;flex-direction:column;gap:1px;background:linear-gradient(to bottom,rgba(18,18,18,0),rgba(18,18,18,.92) 28%);margin:0 -8px -8px;padding:14px 8px 7px"><span style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span><span style="font-size:11px;color:#B3B3B3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.dep)} · ${esc(c.label)}</span></div></button>`; }).join('');
    const ready = R.sel.length === maxSel;
    body = `<div class="scroll" style="padding-top:6px;gap:12px">
${R.rest && R.rest.length && R.manche >= RT.fatigueFrom ? `<p class="small muted" style="margin:0">Fatigue : ${R.rest.map(n => esc(BY[n].name)).join(', ')} se repose${R.rest.length > 1 ? 'nt' : ''} cette manche.</p>` : ''}
<div class="between" style="align-items:baseline"><span style="font-size:18px;font-weight:700">Ta main</span><span class="small muted">${R.sel.length} / ${maxSel} choisies</span></div>
<div class="hand">${hand}</div>
${R.sel.length && R.sel.some(n => (R.masked || []).includes(n)) ? `<div class="pm small-pm"><div class="pmbox pts"><span>POINTS</span><b>?</b></div><span class="pmx">×</span><div class="pmbox mul"><span>MULTI</span><b>?</b></div><span class="pmx">=</span><div class="pmbox tot"><span>SCORE</span><b>?</b></div></div><p class="muted small" style="margin:0">Une carte masquée est dans ton son : surprise au moment de jouer.</p>` : R.sel.length ? `<div class="pm small-pm"><div class="pmbox pts"><span>POINTS</span><b>${live.base}</b></div><span class="pmx">×</span><div class="pmbox mul"><span>MULTI</span><b>${fr(live.mult)}</b></div><span class="pmx">=</span><div class="pmbox tot"><span>SCORE</span><b>${live.total}</b></div></div>
<div>${live.lines.map(l => `<div class="line"><span>${esc(l[0])}</span><b>${l[1]}</b></div>`).join('')}</div>` : '<p class="muted small" style="margin:0">Choisis tes cartes. Même département ou même label = multiplicateur : les cartes compatibles s\'allument quand tu en sélectionnes une.</p>'}
<div style="margin-top:auto;display:flex;gap:10px"><button class="btn" style="flex:1;font-size:15px;font-weight:700;background:transparent;${R.rerolls > 0 ? 'border:1px solid #727272;color:#fff' : 'border:1px solid #333;color:#5A5A5A'}" data-a="reroll">${bossK === 'silence' && R.rerolls <= 0 ? '🔌 Coupé' : 'Relancer · ' + R.rerolls}</button><button class="btn ${ready ? 'btn-red' : 'btn-off'}" style="flex:1.5;font-size:15px" data-a="play" ${ready ? '' : 'disabled'}>Jouer le son</button></div></div>`;
  } else if (R.phase === 'result') {
    const L = R.last, last15 = L.won && R.manche === TOUR_LEN && !R.tourWon, settled = R.anim && R.anim.vt > 900, big = L.cards.length > 3;
    body = `<div class="scroll" style="align-items:center;gap:14px;padding-top:14px" id="resarea" data-a="resfast">
<div class="played">${L.cards.map((n, i) => { const c = BY[n], t = TH[c.r]; return `<div id="rc${i}" class="rcard ${settled ? '' : 'flyin'}" style="width:${big ? 78 : 98}px;height:${big ? 112 : 136}px;border-radius:8px;position:relative;padding:7px;background:${t.mini};display:flex;flex-direction:column;justify-content:space-between;animation-delay:${i * .12}s"><div style="position:absolute;inset:0;overflow:hidden;border-radius:8px">${photo(c, false, 108, t.silM, 'left:-6px;top:20px')}</div><span style="position:relative;font-family:Anton,sans-serif;font-size:18px;line-height:1;color:${t.accent}">${c.note + (R.remix[n] || 0)}</span><span style="position:relative;font-size:12px;font-weight:800;background:linear-gradient(to bottom,rgba(18,18,18,0),rgba(18,18,18,.92) 30%);margin:0 -7px -7px;padding:12px 7px 6px;border-radius:0 0 8px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span></div>`; }).join('')}</div>
<div id="pops" class="pops"></div>
<div class="pm" id="pm"><div class="pmbox pts"><span>POINTS</span><b id="pmpts">0</b></div><span class="pmx">×</span><div class="pmbox mul"><span>MULTI</span><b id="pmmul">1</b></div></div>
<div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:2px"><div id="flames" class="flames"></div><span class="bigscore" id="bigscore" style="visibility:hidden">0</span><span class="muted" style="font-size:14px">objectif ${L.tgt}</span><div id="burstbox" class="fx burstc" style="top:36px;margin:0"></div></div>
<div id="verdict" class="hidden" style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">${L.boss ? `<span class="rstamp ${L.won ? '' : 'lost'}">${L.won ? bossUI(R.ev)[0] + ' BOSS BATTU' : 'LE BOSS T\'A EU'}</span>` : ''}<span style="font-size:24px;font-weight:800">${L.won ? (L.boss ? 'Boss battu !' : 'Objectif battu') : 'Pas assez'}</span><span class="muted" style="font-size:14px;max-width:300px">${L.won ? '+' + L.gain + ' disques pour la boutique' + (L.boss ? ' (dont +3 pour le boss)' : '') : 'Il te manquait ' + Math.max(0, L.tgt - L.score) + ' points.'}</span></div>
<span id="skiphint" class="small muted" style="margin-top:auto">Touche l'écran pour accélérer</span>
<button id="vbtn" class="btn btn-red full hidden" style="margin-top:auto" data-a="after">${!L.won ? 'Voir le bilan' : last15 ? 'Fin de la tournée' : 'Aller à la boutique'}</button></div>`;
  } else if (R.phase === 'shop') {
    const items = R.shop.map((it, i) => {
      const full = it.kind === 'bonus' && R.bonuses.length >= RE.maxSlots(R), can = !it.bought && !full && R.disques >= it.price;
      return `<div class="bonus" style="cursor:default;${it.bought ? 'opacity:.45' : ''}"><span class="ini" style="font-size:20px;${it.kind === 'bonus' && BON_UI[it.k] ? 'background:' + BON_UI[it.k][1] : ''}">${it.kind === 'bonus' ? (BON_UI[it.k] || ['✨'])[0] : it.kind === 'level' ? '⬆️' : '🎧'}</span><span style="flex:1;display:flex;flex-direction:column;gap:3px;min-width:0"><span style="font-size:15px;font-weight:700">${esc(RE.itemName(it))}</span><span class="muted small">${esc(RE.itemDesc(it))}</span></span><button class="btn btn-sm ${can ? 'btn-red' : 'btn-off'}" data-a="buy" data-v="${i}" ${can ? '' : 'disabled'}>${it.bought ? 'Acheté' : full ? 'Plein' : '💿 ' + it.price}</button></div>`;
    }).join('');
    const nextBoss = isBossRound(R.manche + 1);
    body = `<div class="scroll" style="gap:10px;padding-top:8px">
<div class="between"><span style="font-size:24px;font-weight:800">Boutique</span><span class="small muted">${R.bonuses.length}/${RE.maxSlots(R)} bonus</span></div>
<span class="muted small" style="margin-top:-4px">Dépense tes disques : ils ne servent que pendant ce run.</span>
${items}
<button class="btn btn-ghost btn-sm" style="align-self:flex-start" data-a="shopreroll" ${R.disques >= RE.priceOf(R, 'reroll') ? '' : 'disabled'}>Nouvelle boutique · 💿 ${RE.priceOf(R, 'reroll')}</button>
<button class="btn btn-red full" style="margin-top:auto" data-a="nextround">${nextBoss ? 'Affronter le boss · manche ' + (R.manche + 1) : 'Manche ' + (R.manche + 1)}</button></div>`;
  } else if (R.phase === 'won') {
    body = `<div class="scroll" style="align-items:center;justify-content:center;text-align:center;gap:14px"><span style="font-size:64px">🏆</span><span style="font-size:40px;font-weight:900;letter-spacing:-1px;line-height:1.05">Tournée gagnée !</span><span class="muted" style="font-size:14px;max-width:290px">Tu as battu les 5 boss. Continue en mode infini pour battre ton record, ou encaisse maintenant.</span><button class="btn btn-red full" style="margin-top:10px" data-a="woninf">Continuer en mode infini</button><button class="btn btn-ghost full" data-a="wonend">Terminer et encaisser</button></div>`;
  } else {
    const o = R.over, reached = R.manche;
    body = `<div class="scroll" style="align-items:center;justify-content:center;text-align:center;gap:12px"><span style="font-size:14px;font-weight:700;color:var(--red2)">Fin du run</span><span style="font-size:40px;font-weight:900;letter-spacing:-1px;line-height:1.05">${R.abandoned ? 'Run abandonné' : R.tourWon && reached > TOUR_LEN ? 'Manche ' + reached + ' 🏆' : 'Manche ' + reached + ' atteinte'}</span><span class="small muted">${reached <= TOUR_LEN ? 'Date ' + dateOf(reached) + ' sur ' + RT.dates : 'Tournée gagnée, puis mode infini'}</span>${o && o.record_bonus ? '<span style="font-size:14px;font-weight:800;background:var(--red);padding:6px 14px;border-radius:999px">Nouveau record ! +' + o.record_bonus + ' pts</span>' : ''}<span class="muted" style="font-size:14px;max-width:290px">Ton record : manche ${S.profile.record}. 10 points par manche, jusqu'à 100 points par jour. Battre ton record rapporte toujours 50 points en plus.</span><span style="font-size:18px;font-weight:800;background:var(--s2);padding:8px 16px;border-radius:999px;margin-top:4px">${o ? (o.error ? 'Points non enregistrés' : '+' + (o.gain + (o.record_bonus || 0)) + ' pts') : '…'}</span>${o && !o.error && o.capped ? '<span class="small muted">Plafond de 100 points du jour atteint : reviens demain pour en regagner.</span>' : ''}${o && o.error ? `<span class="small" style="color:var(--red2)">${esc(o.error)}</span>` : ''}<button class="btn btn-red full" style="margin-top:14px" data-a="newrun" ${o ? '' : 'disabled'}>Nouveau run</button></div>`;
  }
  if (S.help == null && R.phase === 'contract' && !helpSeen()) S.help = 0;
  const bm = R.ev && R.ev.boss && ['bossintro', 'play', 'result'].includes(R.phase);
  return `<div class="screen ${bm ? 'bossmode' : ''}" id="runscreen" ${bm ? `style="--bc:${bossUI(R.ev)[1]}"` : ''}>${runHeader(R, tgt, live)}${body}${S.help != null ? viewHelp() : ''}</div>`;
}
// Animation du résultat : cartes une par une → Points, combos → Multi, puis les deux se percutent.
// Horloge virtuelle (R.anim.vt) : un appui accélère, et l'état est restauré si l'écran est redessiné.
const RES_T = { start: 750, card: 430, add: 520, mult: 620, gap: 250, merge: 850 };
function resSchedule(L) {
  let t = RES_T.start; const out = [];
  L.steps.forEach(st => { out.push({ at: t, st }); t += st.t === 'card' ? RES_T.card : st.t === 'add' ? RES_T.add : RES_T.mult; });
  return { list: out, merge: t + RES_T.gap, end: t + RES_T.gap + RES_T.merge };
}
const ease3 = (k) => 1 - Math.pow(1 - k, 3);
function trigTile(src) { (src || []).forEach(k => { const el = document.querySelector(`.btile[data-bon="${k}"]`); if (!el) return; el.classList.remove('trig'); void el.offsetWidth; el.classList.add('trig'); const b = document.createElement('span'); b.className = 'bub'; b.textContent = BON[k][0]; el.appendChild(b); setTimeout(() => b.remove(), 1000); }); }
function bump(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
function animateResult() {
  const R = RUN, L = R && R.last;
  if (!L || R.phase !== 'result') return;
  const S2 = resSchedule(L);
  if (!R.anim) R.anim = { vt: 0, speed: matchMedia('(prefers-reduced-motion: reduce)').matches ? 30 : 1, done: 0, fin: false };
  const A = R.anim, id = (A.id = (A.id || 0) + 1);
  let last = performance.now(), tickN = 0;
  // remet l'écran dans l'état correspondant aux étapes déjà jouées (après un redessin)
  const restore = () => {
    let pts = 0, mul = 1; const bubs = [];
    S2.list.slice(0, A.done).forEach(({ st }) => {
      if (st.t === 'card') { pts += st.v; const el = document.getElementById('rc' + st.i); if (el) { el.classList.remove('flyin'); el.classList.add('done'); if (st.tags.includes('zero')) el.classList.add('zero'); } }
      else if (st.t === 'add') { pts += st.v; bubs.push(st.label); } else { mul *= st.v; bubs.push(st.label); }
    });
    const pe = document.getElementById('pmpts'), me = document.getElementById('pmmul'), po = document.getElementById('pops');
    if (pe) pe.textContent = pts; if (me) me.textContent = fr(Math.round(mul * 100) / 100);
    if (po && po.children.length !== bubs.length) po.innerHTML = bubs.map(b => `<span class="combo" style="animation:none">${esc(b)}</span>`).join('');
    return { pts, mul };
  };
  let st0 = restore(), pts = st0.pts, mul = st0.mul;
  const fire = (st, j) => {
    if (st.t === 'card') {
      pts += st.v;
      const el = document.getElementById('rc' + st.i);
      if (el) {
        el.classList.remove('flyin', 'lit'); void el.offsetWidth; el.classList.add('lit', 'done');
        if (st.tags.includes('zero')) el.classList.add('zero');
        const f = document.createElement('span'); f.className = 'fnum'; f.textContent = st.tags.includes('zero') ? '0' : '+' + st.v; el.appendChild(f); setTimeout(() => f.remove(), 900);
        const shown = st.tags.filter(t => t !== 'zero' && TAG_UI[t]);
        if (shown.length) { const b = document.createElement('span'); b.className = 'bub'; b.textContent = TAG_UI[shown[0]] + (shown.length > 1 ? ' +' + (shown.length - 1) : ''); el.appendChild(b); setTimeout(() => b.remove(), 1000); }
      }
      if (st.tags.includes('producteur')) trigTile(['producteur']);
      try { sfx.land(st.i); } catch (e) {}
      const pe = document.getElementById('pmpts'); if (pe) { pe.textContent = pts; bump(pe.parentNode); }
    } else {
      if (st.t === 'add') { pts += st.v; const pe = document.getElementById('pmpts'); if (pe) { pe.textContent = pts; bump(pe.parentNode); } }
      else { mul *= st.v; const me = document.getElementById('pmmul'); if (me) { me.textContent = fr(Math.round(mul * 100) / 100); bump(me.parentNode); } }
      const po = document.getElementById('pops'); if (po) { const c = document.createElement('span'); c.className = 'combo'; c.textContent = st.label; po.appendChild(c); }
      trigTile(st.src);
      try { sfx.combo(j); } catch (e) {}
    }
  };
  const finish = () => {
    if (RUN !== R || R.phase !== 'result') return;
    A.fin = true; A.vt = Math.max(A.vt, S2.end);
    const el = document.getElementById('bigscore'); if (!el) return;
    restore();
    const pm = document.getElementById('pm'); if (pm) pm.classList.add('merged');
    el.style.visibility = 'visible'; el.textContent = L.score; el.style.color = L.won ? '#fff' : '#FF5A4A';
    if (L.big) { el.classList.add('fire'); const fl = document.getElementById('flames'); if (fl && !fl.children.length) fl.innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="flame" style="left:${8 + i * 10.5}%;animation-delay:${(i * 0.13) % 0.9}s;animation-duration:${0.8 + (i % 3) * 0.2}s"></i>`).join(''); }
    const v = document.getElementById('verdict'), btn = document.getElementById('vbtn'), hint = document.getElementById('skiphint');
    if (v) v.classList.remove('hidden'); if (btn) btn.classList.remove('hidden'); if (hint) hint.remove();
    if (R.resFx) return;
    R.resFx = true;
    try { if (L.won) sfx.win(L.big || L.boss); else sfx.lose(); if (L.boss) setTimeout(() => sfx.stamp(), 250); } catch (e) {}
    const sc = document.getElementById('runscreen');
    if (!sc) return;
    if (L.big || !L.won) { sc.classList.remove('shakeit'); void sc.offsetWidth; sc.classList.add('shakeit'); }
    if (L.won) {
      const cols = ['#E63322', '#FFFFFF', '#FF8A7A'], box = document.getElementById('burstbox');
      if (box) box.innerHTML = Array.from({ length: 14 }, (_, i) => { const z = 6 + (i % 3) * 3; return `<div style="transform:rotate(${Math.round(i * 360 / 14)}deg)"><i style="top:-${z / 2}px;width:${z}px;height:${z}px;background:${cols[i % 3]};animation-duration:.9s"></i></div>`; }).join('');
    } else { const f = document.createElement('div'); f.className = 'redflash'; sc.appendChild(f); }
  };
  if (A.fin) return finish();
  let merging = false;
  const step = () => {
    if (RUN !== R || A.id !== id || R.phase !== 'result') return;
    const now = performance.now(); A.vt += (now - last) * A.speed; last = now;
    while (A.done < S2.list.length && S2.list[A.done].at <= A.vt) { fire(S2.list[A.done].st, A.done); A.done++; }
    if (A.vt >= S2.merge) {
      const el = document.getElementById('bigscore'), pm = document.getElementById('pm');
      if (!merging) { merging = true; if (pm) pm.classList.add('merged'); try { sfx.whoosh(); } catch (e) {} }
      const k = Math.min(1, (A.vt - S2.merge) / RES_T.merge);
      if (el) { el.style.visibility = 'visible'; el.textContent = Math.round(L.score * ease3(k)); if (++tickN % 3 === 0) { try { sfx.tick(k); } catch (e) {} } }
      if (k >= 1) return finish();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // secours : si l'animation est bloquée (onglet en arrière-plan…), on affiche quand même le verdict
  const guard = () => { if (RUN !== R || A.id !== id || A.fin || R.phase !== 'result') return; if (performance.now() - last > 700) { A.vt += performance.now() - last; last = performance.now(); while (A.done < S2.list.length && S2.list[A.done].at <= A.vt) { pts += 0; A.done++; } if (A.vt >= S2.end) return finish(); } setTimeout(guard, 400); };
  setTimeout(guard, 400);
}
function finishRun(abandoned = false) {
  const R = RUN; R.phase = 'over'; R.over = null; R.abandoned = abandoned; S.quit = false; render();
  const done = (o) => { if (RUN !== R) return; R.over = o; render(); };
  const send = () => api.finishRun(R.rid, R.manche, abandoned).then(async (res) => { await refresh().catch(() => {}); done(res); }).catch(e => done({ error: niceError(e) }));
  if (R.rid == null) setTimeout(() => R.rid == null ? done({ error: 'Partie non démarrée côté serveur (connexion ?)' }) : send(), 1500); else send();
}
function goShop() { const R = RUN; R.shop = RE.shopOffer(R, poolNums()); R.phase = 'shop'; render(); }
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
  else if (S.view === 'profile') html = viewProfile() + nav();
  else if (S.view === 'setlist') html = viewSetlist() + nav();
  else if (['bt', 'pf', 'ps'].includes(S.view)) html = (G ? viewGame() : viewGames()) + nav();
  else if (S.view === 'booster') html = viewBooster();
  html += tourOverlay() + bugSheet() + oddsSheet();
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
  if (S.tour != null && S.view === 'home') placeTour();
  if (S.view === 'home' && S.tour == null && !S.tourAsked && S.profile && S.profile.welcome_done && !tourSeen()) { S.tourAsked = true; setTimeout(() => { if (S.view === 'home' && S.tour == null && !S.sheet) { S.tour = 0; render(); } }, 700); }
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
  qclaim: async (code) => { if (S.busy) return; S.busy = true; try { const g = await api.claimQuest(code); await refresh(); sfx.coins(); S.busy = false; toast('Quête terminée : +' + g + ' pts'); } catch (e) { S.busy = false; toast(niceError(e)); } },
  qchest: async () => { if (S.busy) return; S.busy = true; try { await api.claimChest(); await refresh(); sfx.bonus(); S.busy = false; toast('Booster bonus gagné !'); } catch (e) { S.busy = false; toast(niceError(e)); } },
  odds: () => { S.odds = true; render(); },
  oddsclose: () => { S.odds = false; render(); },
  bugopen: () => { S.sheet = false; S.bug = true; render(); setTimeout(() => { const t = document.getElementById('bugtxt'); if (t) t.focus(); }, 50); },
  bugclose: () => { S.bug = false; render(); },
  bugsend: async () => {
    if (S.busy) return; const t = document.getElementById('bugtxt'); S.bugText = t ? t.value : S.bugText || '';
    S.busy = true; render();
    try { await api.reportBug(S.bugText.trim(), bugPage(), navigator.userAgent.slice(0, 240) + ' · ' + window.innerWidth + 'x' + window.innerHeight); S.busy = false; S.bug = false; S.bugText = ''; sfx.bonus(); toast('Merci ! Signalement envoyé.'); }
    catch (e) { S.busy = false; toast(niceError(e)); }
  },
  tourstart: () => { S.sheet = false; if (S.view !== 'home') go('home'); S.tour = 0; render(); },
  tournext: () => { if (S.tour >= TOUR.length - 1) return A.tourskip(); S.tour++; render(); },
  tourskip: () => { S.tour = null; try { localStorage.setItem('rd-tour', '1'); } catch (e) {} const sc = $app.querySelector('.scroll'); if (sc) sc.scrollTop = 0; render(); },
  sheet: () => { S.sheet = true; render(); },
  pedit: (tab) => { const p = S.profile; S.pedit = { avatar: p.avatar && S.counts[p.avatar] ? p.avatar : null, showcase: (p.showcase || []).filter(n => S.counts[n]), bio: p.bio || '', tab: tab || 'avatar' }; if (S.view !== 'profile') go('profile'); else render(); },
  pecancel: () => { S.pedit = null; render(); },
  petab: (t) => { readBio(); S.pedit.tab = t; render(); },
  pepick: (n) => {
    readBio(); const E = S.pedit;
    if (E.tab === 'avatar') E.avatar = E.avatar === n ? null : n;
    else { const i = E.showcase.indexOf(n); if (i >= 0) E.showcase.splice(i, 1); else if (E.showcase.length < 3) E.showcase.push(n); else { toast('3 cartes maximum : retire-en une d\'abord.'); return; } }
    sfx.select(); render();
  },
  pesave: async () => {
    if (S.busy) return; readBio(); const E = S.pedit; S.busy = true; render();
    try { await api.saveProfile(E.avatar, E.showcase, E.bio.trim()); await refresh(); S.pedit = null; S.busy = false; sfx.bonus(); toast('Profil enregistré'); }
    catch (e) { S.busy = false; toast(niceError(e)); }
  },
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
  help: () => { S.help = 0; render(); },
  helpnext: () => { S.help = Math.min(HELP.length - 1, S.help + 1); render(); },
  helpprev: () => { S.help = Math.max(0, S.help - 1); render(); },
  helpclose: () => { S.help = null; try { localStorage.setItem('rd-help-run', '1'); } catch (e) {} render(); },
  resfast: () => { const A = RUN && RUN.anim; if (A && !A.fin) A.speed = A.speed < 4 ? 4 : 30; },
  bontip: (k) => { const R = RUN; R.tip = R.tip === k ? null : k; render(); },
  contract: (i) => { const R = RUN; R.contract = R.offers[+i]; if (R.contract.k === 'street') R.disques += 4; sfx.bonus(); R.phase = 'play'; startManche(); render(); },
  pick: (n) => { const R = RUN, max = RE.handSize(R), i = R.sel.indexOf(n); if (i >= 0) { R.sel.splice(i, 1); sfx.deselect(); } else if (R.sel.length < max) { R.sel.push(n); sfx.select(); } render(); },
  reroll: () => { const R = RUN; if (R.rerolls <= 0) return; R.rerolls--; R.hand = RE.drawHand(R, poolNums(), !needsSetlist()); RE.bossHand(R); R.sel = []; R.dealKey = (R.dealKey || 0) + 1; sfx.flip(); render(); },
  play: () => {
    const R = RUN, res = calc(R.sel.map(n => BY[n]), R), tgt = target(R), boss = isBossRound(R.manche), won = res.total >= tgt;
    R.last = { score: res.total, tgt, won, boss, steps: res.steps, cards: R.sel.slice(), big: res.total >= tgt * 1.5, gain: won ? RE.disquesFor(res.total, tgt, boss) : 0 };
    if (won) R.disques += R.last.gain;
    R.anim = null; R.resFx = false; R.tip = null; R.phase = 'result'; render();
    sfx.whoosh();
  },
  after: () => {
    const R = RUN;
    if (!R.last.won) return finishRun();
    if (R.manche === TOUR_LEN && !R.tourWon) { R.tourWon = true; R.phase = 'won'; sfx.win(true); return render(); }
    goShop();
  },
  buy: (i) => {
    const R = RUN, it = R.shop[+i];
    if (!it || it.bought || R.disques < it.price || (it.kind === 'bonus' && R.bonuses.length >= RE.maxSlots(R))) return;
    R.disques -= it.price; it.bought = true;
    if (it.kind === 'bonus') { R.bonuses.push(it.k); R.newTile = it.k; setTimeout(() => { if (R.newTile === it.k) R.newTile = null; }, 900); } else if (it.kind === 'level') R.lv[it.k]++; else R.remix[it.k] = (R.remix[it.k] || 0) + RT.remixPts;
    sfx.coins(); render();
  },
  shopreroll: () => { const R = RUN, p = RE.priceOf(R, 'reroll'); if (R.disques < p) return; R.disques -= p; sfx.flip(); goShop(); },
  nextround: () => { const R = RUN; R.rest = R.manche + 1 >= RT.fatigueFrom ? R.last.cards.slice() : []; R.manche++; startManche(); R.phase = R.ev && R.ev.boss ? 'bossintro' : 'play'; render(); if (R.phase === 'bossintro') { try { sfx.boss(); } catch (e) {} } },
  bossgo: () => { const R = RUN; R.phase = 'play'; render(); if (R.ev && R.ev.k === 'silence') { const sc = document.getElementById('runscreen'); if (sc) sc.classList.add('blackout'); } },
  woninf: () => goShop(),
  wonend: () => { RUN.manche++; finishRun(); },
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
  setclear: () => { SE.sel = []; SE.theme = null; render(); },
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
const tilt = (e) => { const v = e.target.closest && e.target.closest('.vcard'); document.querySelectorAll('.vcard.tilt').forEach(x => { if (x !== v) { x.classList.remove('tilt'); x.style.removeProperty('--rx'); x.style.removeProperty('--ry'); } }); if (!v) return; const r = v.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5; v.classList.add('tilt'); v.style.setProperty('--ry', (px * 24).toFixed(1) + 'deg'); v.style.setProperty('--rx', (-py * 24).toFixed(1) + 'deg'); v.style.setProperty('--hx', ((px + 0.5) * 100).toFixed(0) + '%'); };
$app.addEventListener('pointermove', tilt); $app.addEventListener('pointerdown', tilt);
$app.addEventListener('pointerleave', () => document.querySelectorAll('.vcard.tilt').forEach(x => x.classList.remove('tilt')));
$app.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(() => document.querySelectorAll('.vcard.tilt').forEach(x => x.classList.remove('tilt')), 600); });
$app.addEventListener('input', (e) => { if (e.target.id === 'bugtxt') S.bugText = e.target.value; if (e.target.id === 'pbio') { const c = document.getElementById('pbioc'); if (c) c.textContent = e.target.value.length + '/40'; } });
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
