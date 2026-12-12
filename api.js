// Accès aux données : Supabase en ligne, ou mode démo (sauvegarde locale) si config.js est vide.
import { CARDS } from './cards.js';

const cfg = window.RAPDECK_CONFIG || {};
export const DEMO = !cfg.supabaseUrl || !cfg.supabaseKey;

const ERR = {
  deja_ouvert: "Tu as déjà ouvert ton booster du jour.",
  pseudo_introuvable: "Aucun joueur avec ce pseudo.",
  soi_meme: "Tu ne peux pas t'ajouter toi-même.",
  deja_demande: "Demande déjà envoyée.",
  deja_obtenu: "Succès déjà récupéré.",
  pas_encore: "Ce succès n'est pas encore débloqué.",
  setlist_invalide: "Setlist invalide.",
  message_court: "Décris le problème en quelques mots.",
  trop_de_signalements: "Tu as déjà envoyé beaucoup de signalements aujourd'hui, merci !",
  quete_inconnue: "Cette quête n'est plus disponible : recharge la page.",
  carte_non_possedee: "Tu ne possèdes pas cette carte.",
  vitrine_trop: "3 cartes maximum dans la vitrine.",
  bio_trop_longue: "40 caractères maximum pour la bio.",
  budget_depasse: "Budget de 750 dépassé.",
  deja_recu: "Tu as déjà reçu ton pack de bienvenue.",
  pas_de_bonus: "Tu n'as pas de booster bonus.",
  pas_assez_de_points: "Il te faut 100 points.",
  non_connecte: "Tu n'es plus connecté.",
  run_introuvable: "Cette partie n'existe plus.",
  'Invalid login credentials': "Pseudo ou mot de passe incorrect.",
  'User already registered': "Ce pseudo est déjà pris.",
  'Database error saving new user': "Ce pseudo est déjà pris.",
};
export function niceError(e) {
  const m = (e && (e.message || e.error_description || e)) + '';
  for (const k of Object.keys(ERR)) if (m.includes(k)) return ERR[k];
  if (/fetch|network/i.test(m)) return "Pas de connexion. Réessaie.";
  if (/password/i.test(m)) return "Le mot de passe doit faire au moins 6 caractères.";
  return "Oups, une erreur : " + m;
}
export const parisDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d);
export function prevDay(day) { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
const toEmail = (p) => p.trim().toLowerCase() + '@joueurs.rapdeck.app';

// ---------------- Supabase ----------------
function realApi() {
  let sb;
  const ready = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm').then(m => {
    sb = m.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
    return sb;
  });
  const rpc = async (fn, args) => { await ready; const { data, error } = await sb.rpc(fn, args || {}); if (error) throw error; return data; };
  return {
    async session() { await ready; const { data } = await sb.auth.getSession(); return data.session ? data.session.user.id : null; },
    async signUp(pseudo, pw) {
      await ready;
      const { data, error } = await sb.auth.signUp({ email: toEmail(pseudo), password: pw, options: { data: { pseudo: pseudo.trim() } } });
      if (error) throw error;
      if (!data.session) throw new Error("Compte créé, mais la confirmation par e-mail est activée dans Supabase : désactive-la (voir le guide).");
    },
    async signIn(pseudo, pw) { await ready; const { error } = await sb.auth.signInWithPassword({ email: toEmail(pseudo), password: pw }); if (error) throw error; },
    async signOut() { await ready; await sb.auth.signOut(); },
    async load() {
      await ready;
      const { data: u } = await sb.auth.getUser();
      if (!u.user) throw new Error('non_connecte');
      const [p, c] = await Promise.all([
        sb.from('profiles').select('*').eq('id', u.user.id).single(),
        sb.from('collection').select('card_num,qty,last_at').eq('user_id', u.user.id),
      ]);
      if (p.error) throw p.error; if (c.error) throw c.error;
      return { profile: p.data, rows: c.data };
    },
    openBooster: (kind) => rpc('open_booster', { kind }),
    convert: () => rpc('convert_duplicates'),
    startRun: () => rpc('start_run'),
    async me() { await ready; const { data } = await sb.auth.getSession(); return data.session ? data.session.user.id : null; },
    leaderboard: () => rpc('leaderboard'),
    async achievements() { await ready; const { data: u } = await sb.auth.getUser(); const { data, error } = await sb.from('achievements_claimed').select('code').eq('user_id', u.user.id); if (error) throw error; return data.map(x => x.code); },
    claim: (code) => rpc('claim_achievement', { code }),
    saveSetlist: (cards) => rpc('save_setlist', { cards }),
    reportBug: (message, page, device) => rpc('report_bug', { p_message: message, p_page: page, p_device: device }),
    quests: () => rpc('my_quests'),
    claimQuest: (code) => rpc('claim_quest', { p_code: code }),
    claimChest: () => rpc('claim_quest_chest'),
    saveProfile: (avatar, showcase, bio) => rpc('save_profile', { p_avatar: avatar || null, p_showcase: showcase || [], p_bio: bio || null }),
    friends: () => rpc('my_friends'),
    friendRequest: (target) => rpc('friend_request', { target }),
    friendRespond: (other, accept) => rpc('friend_respond', { other, accept }),
    friendRemove: (other) => rpc('friend_remove', { other }),
    submitGame: (game, score, correct) => rpc('submit_minigame', { game, score, correct }),
    async playerCards(id) { await ready; const { data, error } = await sb.from('collection').select('card_num,qty').eq('user_id', id); if (error) throw error; return data; },
    finishRun: (rid, reached, abandoned) => rpc('finish_run', { rid, reached, abandoned: !!abandoned }),
  };
}

// ---------------- Démo locale ----------------
function demoApi() {
  const KEY = 'rapdeck-demo';
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const put = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  let mem = get();
  const save = () => put(mem);
  const VAL = { C: 5, R: 10, E: 25, L: 60, S: 100 };
  // quêtes du jour (démo) : mêmes règles que le serveur, tirage simplifié
  const QPOOL = [[1, 'booster', 'Ouvre ton booster du jour', 'boosters', 1, 10], [1, 'game1', 'Joue une partie de mini-jeu', 'games', 1, 10],
    [2, 'rounds5', 'Gagne 5 manches en tournée', 'rounds', 5, 25], [2, 'rounds8', 'Gagne 8 manches en tournée', 'rounds', 8, 30], [2, 'boss1', 'Bats un boss', 'bosses', 1, 25], [2, 'boss2', 'Bats 2 boss', 'bosses', 2, 35],
    [3, 'bt5', 'Trouve 5 bonnes réponses au Blind test', 'bt_correct', 5, 20], [3, 'pf5', 'Trouve 5 bonnes réponses à Pochette floue', 'pf_correct', 5, 20], [3, 'ps5', 'Fais une série de 5 au Plus streamé', 'ps_best', 5, 20], [3, 'games3', 'Joue 3 parties de mini-jeux', 'games', 3, 20]];
  const hsh = (t) => { let h = 7; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const qToday = () => [1, 2, 3].map(sl => QPOOL.filter(q => q[0] === sl).sort((a, b) => hsh(parisDay() + a[1]) - hsh(parisDay() + b[1]))[0]);
  const daily = () => { const d = parisDay(); if (!mem.daily || mem.daily.day !== d) mem.daily = { day: d, boosters: 0, rounds: 0, bosses: 0, games: 0, bt_correct: 0, pf_correct: 0, ps_best: 0, claimed: [], chest: false }; return mem.daily; };
  const draw = (g) => {
    const r = Math.random() * 100;
    const rar = g ? (r < 75 ? 'R' : r < 96 ? 'E' : r < 99.3 ? 'L' : 'S') : (r < 64 ? 'C' : r < 91 ? 'R' : r < 99 ? 'E' : r < 99.8 ? 'L' : 'S');
    const pool = CARDS.filter(c => c.r === rar); return pool[Math.floor(Math.random() * pool.length)].num;
  };
  const wait = (v) => new Promise(r => setTimeout(() => r(v), 250));
  return {
    async session() { return mem && mem.logged ? 'demo' : null; },
    async me() { return 'demo'; },
    async leaderboard() {
      const p = mem.profile, today = parisDay(), n = Object.keys(mem.coll);
      const top = n.filter(k => ['E', 'L', 'S'].includes(CARDS.find(c => c.num === k).r)).length;
      return wait([{ id: 'demo', pseudo: p.pseudo, record: p.record, streak: (p.last_daily === today || p.last_daily === prevDay(today)) ? p.streak : 0, cards: n.length, top_cards: top, bt_best: p.bt_best || 0, pf_best: p.pf_best || 0, ps_best: p.ps_best || 0, avatar: p.avatar || null, bio: p.bio || null, showcase: p.showcase || [], ach: (mem.claimed || []).length }, { id: 'a', pseudo: 'Nassim94', record: 9, streak: 3, cards: 31, top_cards: 6, bt_best: 1200, pf_best: 900, ps_best: 7, avatar: '003', bio: 'Le 94 avant tout', showcase: ['003', '001', '002'], ach: 9 }]);
    },
    async submitGame(game, score, correct) {
      const p = mem.profile, today = parisDay();
      if (game === 'ps') correct = score;
      const pts = game === 'ps' ? score * 2 : correct * 5, used = p.mg_pts_day === today ? (p.mg_pts || 0) : 0;
      const gain = Math.min(pts, Math.max(0, 50 - used)), key = game + '_best', old = p[key] || 0;
      p.points += gain; p.mg_pts = used + gain; p.mg_pts_day = today; p[key] = Math.max(old, score); { const D = daily(); D.games++; if (game === 'bt') D.bt_correct += correct; if (game === 'pf') D.pf_correct += correct; if (game === 'ps') D.ps_best = Math.max(D.ps_best, score); } save();
      return wait({ gain, capped: gain < pts, best: p[key], new_best: score > old });
    },
    async achievements() { return wait(mem.claimed || []); },
    async saveSetlist(cards) { mem.profile.setlist = cards; save(); return wait(null); },
    async reportBug(m) { if ((m || '').trim().length < 5) throw new Error('message_court'); (mem.bugs = mem.bugs || []).push(m); save(); return wait(null); },
    async quests() { const D = daily(); return wait({ quests: qToday().map(q => ({ code: q[1], label: q[2], target: q[4], reward: q[5], have: Math.min(q[4], D[q[3]]), claimed: D.claimed.includes(q[1]) })), chest: D.chest }); },
    async claimQuest(code) { const D = daily(), q = qToday().find(x => x[1] === code); if (!q) throw new Error('quete_inconnue'); if (D.claimed.includes(code)) throw new Error('deja_obtenu'); if (D[q[3]] < q[4]) throw new Error('pas_encore'); D.claimed.push(code); mem.profile.points += q[5]; save(); return wait(q[5]); },
    async claimChest() { const D = daily(); if (D.claimed.length < 3) throw new Error('pas_encore'); if (D.chest) throw new Error('deja_obtenu'); D.chest = true; mem.profile.bonus_boosters++; save(); return wait(null); },
    async saveProfile(avatar, showcase, bio) { const b = (bio || '').trim(); if (b.length > 40) throw new Error('bio_trop_longue'); if ((showcase || []).length > 3) throw new Error('vitrine_trop'); Object.assign(mem.profile, { avatar: avatar || null, showcase: showcase || [], bio: b || null }); save(); return wait(null); },
    async claim(code) { const { ACHIEVEMENTS } = await import('./achievements.js'); const A = ACHIEVEMENTS.find(x => x.code === code); mem.claimed = (mem.claimed || []).concat([code]); mem.profile.points += A.reward; save(); return wait(A.reward); },
    async friends() { return wait([{ id: 'a', pseudo: 'Nassim94', status: 'accepted', incoming: false, avatar: '003' }, { id: 'b', pseudo: 'Yanis', status: 'pending', incoming: true }]); },
    async friendRequest(t) { if (t.toLowerCase() === mem.profile.pseudo.toLowerCase()) throw new Error('soi_meme'); throw new Error('pseudo_introuvable'); },
    async friendRespond() { return wait(null); },
    async friendRemove() { return wait(null); },
    async playerCards() { return wait(Object.entries(mem.coll).map(([k, v]) => ({ card_num: k, qty: v.qty }))); },
    async signUp(pseudo) { mem = { logged: true, profile: { pseudo: pseudo.trim(), welcome_done: false, points: 100, streak: 0, last_daily: null, bonus_boosters: 0, record: 1 }, coll: {}, run: null }; save(); },
    async signIn(pseudo) { if (!mem) return this.signUp(pseudo); mem.logged = true; save(); },
    async signOut() { if (mem) { mem.logged = false; save(); } },
    async load() { return wait({ profile: { ...mem.profile }, rows: Object.entries(mem.coll).map(([k, v]) => ({ card_num: k, qty: v.qty, last_at: v.last })) }); },
    async openBooster(kind) {
      const p = mem.profile, today = parisDay(); let won = false;
      let picks = null;
      if (kind === 'welcome') {
        if (p.welcome_done) throw new Error('deja_recu');
        p.welcome_done = true;
        picks = CARDS.filter(c => c.r === 'C').sort((x, y) => (mem.coll[x.num] ? 1 : 0) - (mem.coll[y.num] ? 1 : 0) || Math.random() - 0.5).slice(0, 5).map(c => c.num);
      } else if (kind === 'daily') {
        if (p.last_daily === today) throw new Error('deja_ouvert');
        p.streak = p.last_daily === prevDay(today) ? p.streak + 1 : 1;
        if (p.streak % 7 === 0) { p.bonus_boosters++; won = true; }
        p.last_daily = today; daily().boosters++;
      } else if (kind === 'bonus') { if (p.bonus_boosters < 1) throw new Error('pas_de_bonus'); p.bonus_boosters--; }
      else { if (p.points < 100) throw new Error('pas_assez_de_points'); p.points -= 100; }
      const cartes = [];
      for (let i = 1; i <= 5; i++) {
        const n = picks ? picks[i - 1] : draw(i === 5); const e = mem.coll[n] || { qty: 0 };
        e.qty++; e.last = new Date().toISOString(); mem.coll[n] = e;
        cartes.push({ num: n, nouvelle: e.qty === 1 });
      }
      save(); return wait({ cartes, bonus_gagne: won });
    },
    async convert() {
      let g = 0; const byNum = Object.fromEntries(CARDS.map(c => [c.num, c]));
      for (const [k, v] of Object.entries(mem.coll)) if (v.qty > 1) { g += (v.qty - 1) * VAL[byNum[k].r]; v.qty = 1; }
      mem.profile.points += g; save(); return wait(g);
    },
    async startRun() { mem.run = Date.now(); save(); return 1; },
    async finishRun(rid, reached, abandoned) {
      const p = mem.profile, today = parisDay();
      const m = Math.max(1, Math.min(reached, 60, Math.floor((Date.now() - (mem.run || Date.now())) / 4000) + 1));
      const pts = abandoned ? (m - 1) * 10 : m * 10, rec = abandoned ? m - 1 : m;
      const used = p.run_pts_day === today ? (p.run_pts || 0) : 0;
      const gain = Math.min(pts, Math.max(0, 100 - used)), bonus = rec > p.record ? 50 : 0;
      p.points += gain + bonus; p.record = Math.max(p.record, rec); p.run_pts = used + gain; p.run_pts_day = today; mem.run = null; { const D = daily(), w = Math.max(0, m - 1); D.rounds += w; D.bosses += Math.floor(w / 3); } save();
      return wait({ gain, record_bonus: bonus, capped: gain < pts, manche: m, record: p.record });
    },
  };
}

export const api = DEMO ? demoApi() : realApi();
