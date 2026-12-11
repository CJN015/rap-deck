// Accès à l'API publique de Deezer (extraits officiels de 30 s, pochettes, popularité).
// Appels en JSONP depuis le navigateur : rien n'est stocké sur notre site.
// Pool des mini-jeux : bien plus large que les 51 cartes, pour ne rien spoiler.
const EXTRA = ['Kaaris', 'SCH', 'PNL', 'Vald', 'Laylow', 'Freeze Corleone', 'Youssoupha', 'Dinos', 'Nekfeu', 'Orelsan', 'Damso', 'Hamza',
  'Lomepal', 'Naps', 'Luther', 'Soolking', 'PLK', 'Gims', 'MHD', 'Rohff', 'IAM', 'Suprême NTM', 'Oxmo Puccino', 'Lefa', "Sexion d'Assaut",
  'Bigflo & Oli', 'Hatik', 'Alpha Wann', 'Georgio', 'Dosseh', 'Lartiste', "Rim'K", '113', "Diam's", 'La Fouine', 'Soprano', 'Black M',
  'Moha La Squale', 'Ashe 22', 'Green Montana', 'Disiz', 'Gambino La MG', 'Djadja & Dinaz', '4Keus', 'Zuukou Mayzie', "Jok'Air", 'Mac Tyer',
  'Kofs', 'Benash', 'Lino', 'Larry', 'Bosh', 'Landy'];
const SERIE1 = ["Jul", "Booba", "Ninho", "Niska", "Lacrim", "Werenoi", "Gazo", "Alonzo", "Kalash", "Tiakola", "Maes", "SDM", "Niro", "Leto", "Josman", "Gradur", "Koba LaD", "Kery James", "Heuss L'enfoiré", "Sofiane", "Mister You", "Kalash Criminel", "Sinik", "RK", "Hornet La Frappe", "Zola", "Guy2Bezbar", "Soso Maness", "Ziak", "Kerchak", "Favé", "Sadek", "ZKR", "La Fève", "Rsko", "Zamdane", "Bekar", "Bolémvn", "Médine", "Sneazzy", "Timar", "1PLIKÉ140", "Uzi", "Seth Gueko", "Kekra", "Jolagreen23", "Danyl", "Lesram", "Houdi", "Kanoé"];
export const ARTISTS = [...new Set(SERIE1.concat(EXTRA))];

// Si Deezer se trompe d'artiste (homonyme), on force son identifiant ici : { 'Larry': 123456 }
const DEEZER_ID = {};

let n = 0;
function jsonp(path) {
  return new Promise((resolve, reject) => {
    const name = 'dz_' + Date.now() + '_' + (++n);
    const s = document.createElement('script');
    const done = () => { clearTimeout(t); delete window[name]; s.remove(); };
    const t = setTimeout(() => { done(); reject(new Error('Deezer ne répond pas')); }, 9000);
    window[name] = (d) => { done(); if (d && d.error) reject(new Error(d.error.message || 'Erreur Deezer')); else resolve(d); };
    s.onerror = () => { done(); reject(new Error('Deezer inaccessible')); };
    s.src = 'https://api.deezer.com/' + path + (path.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + name;
    document.head.appendChild(s);
  });
}
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

let idCache = {};
try { idCache = JSON.parse(localStorage.getItem('rapdeck-dz-ids') || '{}'); } catch (e) {}
async function artistId(name) {
  if (DEEZER_ID[name]) return DEEZER_ID[name];
  if (idCache[name]) return idCache[name];
  const r = await jsonp('search/artist?q=' + encodeURIComponent(name) + '&limit=10');
  const list = (r.data || []).filter(a => norm(a.name) === norm(name));
  if (!list.length) return null;
  list.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
  idCache[name] = list[0].id;
  try { localStorage.setItem('rapdeck-dz-ids', JSON.stringify(idCache)); } catch (e) {}
  return list[0].id;
}
const topCache = {};
export async function artistTracks(name) {
  if (topCache[name]) return topCache[name];
  const id = await artistId(name);
  if (!id) return (topCache[name] = []);
  const r = await jsonp('artist/' + id + '/top?limit=30');
  const tracks = (r.data || []).filter(t => t.preview && t.readable !== false && t.artist && t.artist.id === id).map(t => ({
    id: t.id, title: t.title_short || t.title, artist: name, preview: t.preview, rank: t.rank || 0,
    album: t.album ? t.album.title : '', albumId: t.album ? t.album.id : null,
    cover: t.album ? (t.album.cover_big || t.album.cover_medium) : '',
  }));
  return (topCache[name] = tracks);
}
export const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
// Charge les titres de `count` artistes au hasard (en parallèle), en ignorant ceux introuvables.
export async function loadPool(count, exclude = []) {
  const names = shuffle(ARTISTS.filter(a => !exclude.includes(a))).slice(0, count);
  const res = await Promise.allSettled(names.map(artistTracks));
  const out = {};
  res.forEach((r, i) => { if (r.status === 'fulfilled' && r.value.length) out[names[i]] = r.value; });
  if (!Object.keys(out).length) throw new Error('Impossible de charger les sons depuis Deezer. Vérifie ta connexion et réessaie.');
  return out;
}
