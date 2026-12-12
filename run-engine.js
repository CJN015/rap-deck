// ================= RAP DECK – moteur du Run (règles pures, sans affichage) =================
// Utilisé par le jeu (app.js) et par les simulations d'équilibrage.
import { CARDS } from './cards.js';

export const BY = Object.fromEntries(CARDS.map(c => [c.num, c]));
export const fr = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

// ----- réglages -----
export const T = {
  base: 160,          // objectif de la manche 1
  growth: 1.30,       // +30 % par manche (réglé par simulation)
  dates: 5,           // 5 dates de 3 manches = tournée de 15 manches
  slots: 5,           // emplacements de bonus
  fatigueFrom: 5,     // à partir de cette manche, les cartes jouées se reposent une manche
  price: { bonus: 6, level: 4, remix: 3, reroll: 1 },
  remixPts: 10,
  levelStep: 0.5,
};
export const TOUR_LEN = T.dates * 3;
export const isBossRound = (m) => m % 3 === 0;
export const dateOf = (m) => Math.ceil(m / 3);

// ----- cartes : traits -----
const DEPCOUNT = {}; CARDS.forEach(c => c.dep.split('/').forEach(d => { DEPCOUNT[d] = (DEPCOUNT[d] || 0) + 1; }));
export const deps = (c) => c.dep.split('/');
export const isLone = (c) => deps(c).every(d => DEPCOUNT[d] === 1);
const IDF = ['75', '77', '78', '91', '92', '93', '94', '95'];
export const isProvince = (c) => !deps(c).some(d => IDF.includes(d));

// ----- bonus -----
export const BON = {
  inde: ['Indépendant', '+20 par carte sans département ni label en commun'],
  studio: ['Studio', '+0,5 au multiplicateur des combos label'],
  quartier: ['Le quartier', '+0,5 au multiplicateur des combos département'],
  producteur: ['Producteur', '+10 à la note de chaque Commune'],
  manager: ['Manager', '1 relance de plus par manche'],
  feat: ['Feat surprise', 'Une carte compte pour tous les départements'],
  disque: ["Disque d'or", '+20 % sur le score total du son'],
  tete: ["Tête d'affiche", 'La meilleure carte du son compte double'],
  equipe: ['Grosse équipe', 'Tu joues 4 cartes au lieu de 3'],
};

// ----- contrats de départ (bonus + malus), proposés seulement s'ils sont jouables -----
export const CONTRACTS = {
  dep: { name: 'Tournée du {dep}', desc: 'Les cartes du {dep} comptent ×1,5 · objectif +10 %' },
  major: { name: 'Signature en major', desc: 'Combos label +1 au multiplicateur · les combos département ne comptent pas' },
  inde: { name: '100 % indé', desc: '+15 à la note de chaque Commune · aucune relance' },
  mixtape: { name: 'Mixtape', desc: 'Tu joues 4 cartes · 4 emplacements de bonus au lieu de 5' },
  street: { name: 'Débrouille', desc: '+4 disques au départ, boutique 1 disque moins chère · objectif +5 %' },
};
export const contractName = (c) => c ? CONTRACTS[c.k].name.replace('{dep}', c.dep || '') : '';
export const contractDesc = (c) => c ? CONTRACTS[c.k].desc.replace(/\{dep\}/g, c.dep || '') : '';
export function contractsFor(poolNums, rnd = Math.random) {
  const cs = poolNums.map(n => BY[n]), depC = {}, labC = {};
  cs.forEach(c => { deps(c).forEach(d => { depC[d] = (depC[d] || 0) + 1; }); labC[c.label] = (labC[c.label] || 0) + 1; });
  const opts = [];
  const goodDeps = Object.keys(depC).filter(d => depC[d] >= 2);
  if (goodDeps.length) opts.push({ k: 'dep', dep: goodDeps[Math.floor(rnd() * goodDeps.length)] });
  if (Object.values(labC).some(v => v >= 3)) opts.push({ k: 'major' });
  if (cs.filter(c => c.r === 'C').length >= 4) opts.push({ k: 'inde' });
  opts.push({ k: 'mixtape' }, { k: 'street' });
  return shuffle(opts, rnd).slice(0, 2);
}

// ----- événements des manches normales (à partir de la 2e ; les défavorables à partir de la 4e) -----
export const EVENTS = {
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
// ----- boss (manches 3, 6, 9, 12, 15…) : une règle forte, jamais injouable -----
export const BOSSES = {
  clash: ['Le Clash', 'Ta meilleure carte jouée compte 0'],
  mur: ['Le Mur du son', 'Objectif +25 %'],
  refus: ['Le Label refuse', 'Les cartes {lab} comptent moitié et ne font pas de combo label'],
  silence: ['Black-out', 'Aucune relance · objectif +10 %'],
  difficile: ['Public difficile', 'Les Communes comptent moitié'],
  masque: ['Les Masqués', '2 cartes de ta main sont face cachée'],
  coupure: ['Coupure de courant', 'Seulement 4 cartes en main'],
};
// villes des dates (la tournée), puis tournée mondiale en mode infini
export const CITIES = ['Lille', 'Lyon', 'Bordeaux', 'Marseille', 'Paris'];
export const WORLD = ['Bruxelles', 'Genève', 'Montréal', 'Abidjan', 'Dakar'];
export const cityOf = (m) => { const d = Math.floor((m - 1) / 3); return d < 5 ? CITIES[d] : WORLD[(d - 5) % WORLD.length]; };
export const evName = (ev) => !ev ? '' : (ev.boss ? BOSSES[ev.k][0] : EVENTS[ev.k][0]).replace('{dep}', ev.dep || '').replace('{lab}', ev.lab || '');
export const evDesc = (ev) => !ev ? '' : (ev.boss ? BOSSES[ev.k][1] : EVENTS[ev.k][1]).replace(/\{dep\}/g, ev.dep || '').replace(/\{lab\}/g, ev.lab || '');
export const evGood = (ev) => !!ev && !ev.boss && EVENTS[ev.k][2];

export function pickEvent(m, hand, poolNums, rnd = Math.random, R = null) {
  if (isBossRound(m)) {
    const cs = poolNums.map(n => BY[n]), labC = {};
    cs.forEach(c => { labC[c.label] = (labC[c.label] || 0) + 1; });
    const labs = Object.keys(labC).filter(l => labC[l] >= 2 && labC[l] <= cs.length / 2);
    const commons = cs.filter(c => c.r === 'C').length;
    let keys = Object.keys(BOSSES).filter(k => (k !== 'refus' || labs.length) && (k !== 'difficile' || commons <= cs.length / 2) && (k !== 'coupure' || !R || handSize(R) < 4));
    // pas deux fois le même boss avant d'avoir vu les autres
    const seen = (R && R.bossSeen) || [], fresh = keys.filter(k => !seen.includes(k));
    if (fresh.length) keys = fresh; else if (R) R.bossSeen = [];
    const k = keys[Math.floor(rnd() * keys.length)];
    if (R) R.bossSeen = [...(R.bossSeen || []), k];
    return { boss: true, k, lab: k === 'refus' ? labs[Math.floor(rnd() * labs.length)] : undefined };
  }
  if (m < 2) return null;
  const keys = Object.keys(EVENTS).filter(k => m >= 4 || EVENTS[k][2]);
  const k = keys[Math.floor(rnd() * keys.length)];
  const ds = hand.flatMap(n => BY[n] ? deps(BY[n]) : []);
  return { k, dep: ds.length ? ds[Math.floor(rnd() * ds.length)] : '93' };
}

// ----- état d'un run -----
export function newRunState(poolNums, rnd = Math.random) {
  return { manche: 1, bonuses: [], lv: { dep: 0, lab: 0 }, remix: {}, disques: 0, contract: null, offers: contractsFor(poolNums, rnd), phase: 'contract', rest: [], hand: [], sel: [], rerolls: 1, ev: null, shop: [], last: null, tourWon: false };
}
export const maxSlots = (R) => R.contract && R.contract.k === 'mixtape' ? T.slots - 1 : T.slots;
export const handSize = (R) => (R.bonuses.includes('equipe') || (R.contract && R.contract.k === 'mixtape')) ? 4 : 3;
export function baseRerolls(R) {
  if ((R.contract && R.contract.k === 'inde') || (R.ev && (R.ev.k === 'freestyle' || (R.ev.boss && R.ev.k === 'silence')))) return R.bonuses.includes('manager') ? 1 : 0;
  return 1 + (R.bonuses.includes('manager') ? 1 : 0);
}
export function target(R) {
  const m = R.manche, ev = R.ev, c = R.contract;
  let f = 1;
  if (ev && !ev.boss && ev.k === 'showcase') f *= 0.85;
  if (ev && !ev.boss && ev.k === 'public') f *= 1.15;
  if (ev && ev.boss && ev.k === 'mur') f *= 1.25;
  if (ev && ev.boss && ev.k === 'silence') f *= 1.10;
  if (c && c.k === 'dep') f *= 1.10;
  if (c && c.k === 'street') f *= 1.05;
  return Math.round(T.base * Math.pow(T.growth, m - 1) * f);
}
export const priceOf = (R, kind) => Math.max(1, T.price[kind] - (R.contract && R.contract.k === 'street' ? 1 : 0));
export function disquesFor(score, tgt, boss) {
  return 3 + Math.max(0, Math.min(4, Math.floor((score / tgt - 1) * 10))) + (boss ? 3 : 0);
}
export function shopOffer(R, poolNums, rnd = Math.random) {
  const items = [];
  const free = Object.keys(BON).filter(k => !R.bonuses.includes(k) && !(k === 'equipe' && R.contract && R.contract.k === 'mixtape'));
  const slotsLeft = maxSlots(R) - R.bonuses.length;
  const kinds = shuffle(['bonus', 'level', 'remix', slotsLeft > 0 ? 'bonus' : 'level', 'level'], rnd);
  for (const kind of kinds) {
    if (items.length >= 3) break;
    if (kind === 'bonus') {
      if (slotsLeft <= items.filter(i => i.kind === 'bonus').length) continue;
      const k = free.filter(x => !items.some(i => i.k === x))[Math.floor(rnd() * (free.length - items.filter(i => i.kind === 'bonus').length))];
      if (k) items.push({ kind: 'bonus', k, price: priceOf(R, 'bonus') });
    } else if (kind === 'level') {
      const which = items.some(i => i.kind === 'level' && i.k === 'dep') ? 'lab' : items.some(i => i.kind === 'level' && i.k === 'lab') ? 'dep' : (rnd() < 0.5 ? 'dep' : 'lab');
      if (items.some(i => i.kind === 'level' && i.k === which)) continue;
      items.push({ kind: 'level', k: which, price: priceOf(R, 'level') });
    } else if (!items.some(i => i.kind === 'remix')) {
      // de préférence une carte modeste de la setlist
      const sorted = poolNums.slice().sort((a, b) => BY[a].note - BY[b].note);
      const n = sorted[Math.floor(rnd() * Math.max(1, Math.ceil(sorted.length * 0.6)))];
      if (n) items.push({ kind: 'remix', k: n, price: priceOf(R, 'remix') });
    }
  }
  return items;
}
export function itemName(it) {
  if (it.kind === 'bonus') return BON[it.k][0];
  if (it.kind === 'level') return it.k === 'dep' ? 'Niveau combo département' : 'Niveau combo label';
  return 'Remix · ' + BY[it.k].name;
}
export function itemDesc(it) {
  if (it.kind === 'bonus') return BON[it.k][1];
  if (it.kind === 'level') return '+' + fr(T.levelStep) + ' au multiplicateur des combos ' + (it.k === 'dep' ? 'département' : 'label') + ', cumulable';
  return '+' + T.remixPts + ' à sa note jusqu\'à la fin du run';
}

// ----- calcul du score d'un son -----
const mt = (k) => k >= 4 ? 3 : k === 3 ? 2 : k === 2 ? 1.5 : 1;
export function calc(cards, R) {
  const bonuses = R.bonuses || [], ev = R.ev, c = R.contract, lv = R.lv || { dep: 0, lab: 0 }, remix = R.remix || {};
  const has = (b) => bonuses.includes(b), E = (k) => ev && !ev.boss && ev.k === k, BOSS = (k) => ev && ev.boss && ev.k === k;
  const lines = [], pops = [];
  // tags[i] : ce qui a modifié la carte i (pour l'animation) ; steps : déroulé du calcul, dans l'ordre
  const tags = cards.map(() => []), steps = [], tag = (i, t) => { if (!tags[i].includes(t)) tags[i].push(t); };
  cards.forEach((x, i) => {
    if (remix[x.num]) tag(i, 'remix');
    if (has('producteur') && x.r === 'C') tag(i, 'producteur');
    if ((E('open') && x.r === 'C') || (E('soiree') && deps(x).includes(ev.dep)) || (E('tournee') && isProvince(x))) tag(i, 'event');
    if (c && ((c.k === 'inde' && x.r === 'C') || (c.k === 'dep' && deps(x).includes(c.dep)))) tag(i, 'contract');
    if (isLone(x)) tag(i, 'solo');
    if ((BOSS('refus') && x.label === ev.lab) || (BOSS('difficile') && x.r === 'C')) tag(i, 'boss');
  });
  let notes = cards.map(x => {
    let n = x.note + (remix[x.num] || 0) + (has('producteur') && x.r === 'C' ? 10 : 0) + (E('open') && x.r === 'C' ? 15 : 0) + (c && c.k === 'inde' && x.r === 'C' ? 15 : 0);
    if (E('soiree') && deps(x).includes(ev.dep)) n *= 2;
    if (E('tournee') && isProvince(x)) n *= 1.5;
    if (c && c.k === 'dep' && deps(x).includes(c.dep)) n *= 1.5;
    if (isLone(x)) n *= 1.5;
    if (BOSS('refus') && x.label === ev.lab) n *= 0.5;
    if (BOSS('difficile') && x.r === 'C') n *= 0.5;
    return Math.round(n);
  });
  if (cards.some(x => remix[x.num])) lines.push(['Remix', 'inclus']);
  if ((E('absent') || BOSS('clash')) && notes.length) { const i = notes.indexOf(Math.max(...notes)); lines.push([evName(ev), '−' + notes[i]]); tag(i, ev.boss ? 'boss' : 'event'); tags[i].push('zero'); notes = notes.map((n, j) => j === i ? 0 : n); }
  notes.forEach((n, i) => steps.push({ t: 'card', i, v: n, tags: tags[i] }));
  let base = notes.reduce((s, n) => s + n, 0);
  if (has('producteur') && cards.some(x => x.r === 'C')) lines.push(['Producteur · +10 par Commune', 'inclus']);
  if (E('open') && cards.some(x => x.r === 'C')) lines.push(['Open mic · +15 par Commune', 'inclus']);
  if (c && c.k === 'inde' && cards.some(x => x.r === 'C')) lines.push(['100 % indé · +15 par Commune', 'inclus']);
  if (E('soiree') && cards.some(x => deps(x).includes(ev.dep))) lines.push(['Soirée du ' + ev.dep + ' · ×2', 'inclus']);
  if (E('tournee') && cards.some(isProvince)) lines.push(['Tournée en province · ×1,5', 'inclus']);
  if (c && c.k === 'dep' && cards.some(x => deps(x).includes(c.dep))) lines.push([contractName(c) + ' · ×1,5', 'inclus']);
  cards.filter(isLone).forEach(x => lines.push(['Loup solitaire · ' + x.name + ' ×1,5', 'inclus']));
  if (BOSS('refus') && cards.some(x => x.label === ev.lab)) lines.push(['Le Label refuse · ' + ev.lab + ' moitié', 'inclus']);
  if (BOSS('difficile') && cards.some(x => x.r === 'C')) lines.push(['Public difficile · Communes moitié', 'inclus']);
  if (has('inde')) {
    const solo = cards.filter((x, i) => !cards.some((o, j) => j !== i && (o.label === x.label || deps(o).some(d => deps(x).includes(d))))).length;
    if (solo) { base += solo * 20; lines.push(['Indépendant · ' + solo + ' carte' + (solo > 1 ? 's' : ''), '+' + solo * 20]); steps.push({ t: 'add', v: solo * 20, label: 'INDÉPENDANT +' + solo * 20, src: ['inde'] }); }
  }
  if (has('tete') && cards.length) { const m = Math.max(...notes); base += m; lines.push(["Tête d'affiche · meilleure ×2", '+' + m]); steps.push({ t: 'add', v: m, label: "TÊTE D'AFFICHE +" + m, src: ['tete'] }); }
  const top = (getter) => { const cnt = {}; cards.forEach(x => getter(x).forEach(v => { cnt[v] = (cnt[v] || 0) + 1; })); let best = '', k = 0; Object.keys(cnt).forEach(x => { if (cnt[x] > k) { k = cnt[x]; best = x; } }); return [best, k]; };
  const plus = E('collab') ? 0.5 : 0;
  let [dep, kDep] = top(deps);
  let featUsed = false;
  if (has('feat') && cards.length >= 2 && kDep < cards.length) { kDep += 1; featUsed = kDep >= 2; }
  const [lab, kLab] = top(x => BOSS('refus') && x.label === ev.lab ? [] : [x.label]);
  let mult = 1;
  const depOff = c && c.k === 'major';
  if (kDep >= 2 && !depOff) { const m = mt(kDep) + (has('quartier') ? 0.5 : 0) + plus + lv.dep * T.levelStep; mult *= m; lines.push([kDep + ' cartes du ' + dep + (lv.dep ? ' · niv. ' + (lv.dep + 1) : ''), '×' + fr(m)]); pops.push('COMBO ' + dep + ' ×' + fr(m)); steps.push({ t: 'mult', v: m, label: 'COMBO ' + dep + ' ×' + fr(m), src: [has('quartier') && 'quartier', featUsed && 'feat'].filter(Boolean), kind: 'dep', key: dep }); }
  if (kDep >= 2 && depOff) lines.push(['Signature en major · combo département', '×1']);
  if (kLab >= 2 && !E('greve')) { const m = mt(kLab) + (has('studio') ? 0.5 : 0) + plus + lv.lab * T.levelStep + (c && c.k === 'major' ? 1 : 0); mult *= m; lines.push([kLab + ' cartes ' + lab + (lv.lab ? ' · niv. ' + (lv.lab + 1) : ''), '×' + fr(m)]); pops.push('COMBO ' + lab + ' ×' + fr(m)); steps.push({ t: 'mult', v: m, label: 'COMBO ' + lab + ' ×' + fr(m), src: [has('studio') && 'studio'].filter(Boolean), kind: 'lab', key: lab }); }
  if (kLab >= 2 && E('greve')) lines.push(['Label en grève', '×1']);
  if (has('disque')) { mult *= 1.2; lines.push(["Disque d'or", '×1,2']); pops.push("DISQUE D'OR ×1,2"); steps.push({ t: 'mult', v: 1.2, label: "DISQUE D'OR ×1,2", src: ['disque'] }); }
  return { base, lines, pops, steps, notes, mult, total: Math.round(base * mult) };
}

// ----- utilitaires -----
export function shuffle(a, rnd = Math.random) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export const shareCombo = (a, b) => a.label === b.label || deps(a).some(d => deps(b).includes(d));
// Tire une main de 5 cartes ; la fatigue retire les cartes jouées à la manche précédente ; petite collection = au moins un combo possible.
export function drawHand(R, poolNums, guarantee, rnd = Math.random) {
  let p = poolNums.slice();
  if (R.rest && R.rest.length && p.length - R.rest.length >= 5) p = p.filter(n => !R.rest.includes(n));
  p = shuffle(p, rnd);
  const hand = p.slice(0, 5).map(n => BY[n]);
  if (guarantee && !hand.some((a, i) => hand.some((b, j) => j > i && shareCombo(a, b)))) {
    const extra = p.slice(5).map(n => BY[n]).find(x => hand.some(h => shareCombo(x, h)));
    if (extra) { const keep = hand.find(h => shareCombo(extra, h)); const k = hand.findIndex(h => h !== keep); hand[k] = extra; }
  }
  return hand.map(c => c.num);
}
// Démarre la manche courante : événement (ou boss), main, relances.
export function startRound(R, poolNums, guarantee, rnd = Math.random) {
  R.ev = null;
  R.hand = drawHand(R, poolNums, guarantee, rnd);
  R.sel = [];
  R.ev = pickEvent(R.manche, R.hand, poolNums, rnd, R);
  bossHand(R, rnd);
  R.rerolls = baseRerolls(R);
}
// règles de boss qui touchent la main : 4 cartes seulement, ou 2 cartes face cachée
export function bossHand(R, rnd = Math.random) {
  R.masked = [];
  if (!R.ev || !R.ev.boss) return;
  if (R.ev.k === 'coupure') R.hand = R.hand.slice(0, 4);
  if (R.ev.k === 'masque') R.masked = shuffle(R.hand, rnd).slice(0, 2);
}
