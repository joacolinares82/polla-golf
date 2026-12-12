// Actualiza la polla leyendo el leaderboard de ESPN y el ranking OWGR.
// Lo corre GitHub Actions (ver .github/workflows/sync.yml).
// Necesita SUPABASE_URL y SUPABASE_SERVICE_KEY como secretos del repositorio.

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_KEY || '';
const UA = 'Mozilla/5.0 (polla-golf sync)';
// Las claves nuevas de Supabase (sb_secret_...) van solo en "apikey"; las viejas (JWT, empiezan con eyJ) también en Authorization.
const H = { apikey: KEY, 'Content-Type': 'application/json', ...(KEY.startsWith('eyJ') ? { Authorization: 'Bearer ' + KEY } : {}) };

export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/\(a\)/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const key2 = n => { const w = norm(n).split(' '); return (w[0] || '')[0] + '|' + w[w.length - 1]; };
export const toPar = v => {
  if (v == null) return null;
  if (typeof v === 'object') v = v.displayValue ?? v.value;
  const s = String(v).trim().toUpperCase();
  if (s === 'E' || s === 'EVEN') return 0;
  if (!/^[+-]?\d+$/.test(s)) return null;
  return parseInt(s, 10);
};
const clean = n => String(n || '').replace(/\s*\(a\)\s*$/i, '').trim();
// ESPN deja el campo 'score' con las rondas terminadas; el total en vivo es la suma de las rondas (incluida la que se está jugando).
export const totPar = (c, nR = 4) => {
  const v = (c.linescores || []).slice(0, nR).map(l => toPar(l?.displayValue)).filter(x => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) : toPar(c.score);
};

async function getJSON(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} en ${new URL(url).host}`);
  return r.json();
}

export function matcherFor(players) {
  const full = new Map(), k = new Map();
  for (const p of players) { full.set(norm(p.n), p); const kk = key2(p.n); k.set(kk, k.has(kk) ? null : p); }
  return n => full.get(norm(n)) || k.get(key2(n)) || null;
}

// Pasa el leaderboard de ESPN a scores de la polla
export function processLeaderboard(cfg, ev) {
  const comp = ev.competitions[0];
  const cs = comp.competitors || [];
  const t = ev.tournament || {};
  const cutRound = t.cutRound || 0;
  const nRounds = t.numberOfRounds || 4;
  const res = { scores: {}, winner: '', winScore: null, cutLine: null, cutDone: false, final: false, ...(cfg.results || {}) };
  const scores = { ...(res.scores || {}) };
  const m = matcherFor(cfg.players || []);
  let anyCut = false;
  const madeR = [];
  for (const c of cs) {
    const name = clean(c.athlete?.displayName);
    if (!name) continue;
    const p = m(name);
    const k = norm(p ? p.n : name);
    const sd = String(c.status?.type?.shortDetail || c.status?.displayValue || '').toUpperCase();
    const out = c.status?.type?.name === 'STATUS_CUT' || /^(CUT|MC|WD|DQ|MDF|DNS)$/.test(sd);
    const ls = (c.linescores || []).filter(l => l && l.value != null && Number(l.value) > 0);
    let st = 'in';
    if (out) {
      if (/^(CUT|MC)$/.test(sd)) { st = 'cut'; anyCut = true; }
      else st = (cutRound > 0 && ls.length > cutRound) ? 'wd' : 'cut';
    }
    if (st !== 'cut' && cutRound > 0) {
      const first = (c.linescores || []).slice(0, cutRound).map(l => toPar(l?.displayValue));
      if (first.length === cutRound && first.every(v => v !== null)) madeR.push(first.reduce((a, b) => a + b, 0));
    }
    if (scores[k]?.m) continue;
    scores[k] = { s: st === 'in' ? totPar(c, nRounds) : null, st };
  }
  res.scores = scores;
  if (anyCut) res.cutDone = true;
  if (res.cutDone && (res.cutLine === null || res.cutLine === undefined)) {
    if (madeR.length) res.cutLine = Math.max(...madeR);
    else if (cutRound > 0 && Number.isFinite(t.cutScore) && t.cutScore !== 0) res.cutLine = t.cutScore;
  }
  const done = ev.status?.type?.name === 'STATUS_FINAL' || ev.status?.type?.completed === true;
  if (done && !res.winner) {
    const w = cs.find(c => c.status?.position?.id === '1' && !c.status?.position?.isTied) ||
      cs.find(c => c.sortOrder === 1) || cs.find(c => c.order === 1);
    if (w) {
      const name = clean(w.athlete?.displayName);
      const p = m(name);
      res.winner = p ? p.n : name;
      const rounds = (w.linescores || []).slice(0, nRounds).map(l => toPar(l?.displayValue));
      res.winScore = rounds.length === nRounds && rounds.every(v => v !== null) ? rounds.reduce((a, b) => a + b, 0) : toPar(w.score);
      res.final = true;
    }
  }
  return res;
}

// Tabla completa del torneo para la pestaña Leaderboard
export function buildBoard(ev) {
  const cs = ev.competitions[0].competitors || [];
  return cs.map(c => {
    const st = c.status || {};
    const sd = String(st.type?.shortDetail || st.displayValue || '').toUpperCase();
    const out = st.type?.name === 'STATUS_CUT' || /^(CUT|MC|WD|DQ|MDF|DNS)$/.test(sd);
    const ls = c.linescores || [];
    const per = st.period || 0;
    const cur = ls.find(l => l && l.period === per) || ls[per - 1];
    const thru = Number(st.thru) || 0;
    return {
      i: c.athlete?.headshot?.href ? String(c.athlete.id || '') : '',
      p: out ? '-' : (st.position?.displayName || '-'),
      n: clean(c.athlete?.displayName),
      s: out ? null : totPar(c, ev.tournament?.numberOfRounds || 4),
      t: !out && thru > 0 && cur ? toPar(cur.displayValue) : null,
      h: out ? (/^(CUT|MC)$/.test(sd) ? 'CUT' : (sd || 'OUT')) : thru >= 18 ? 'F' : thru > 0 ? String(thru) : (st.teeTime || ''),
      r: ls.slice(0, 4).map((l, i) => (l && Number(l.value) > 0 && !(i === per - 1 && thru > 0 && thru < 18) ? Number(l.value) : null)),
      o: c.sortOrder || 999,
      x: out ? 1 : 0
    };
  }).sort((a, b) => a.x - b.x || a.o - b.o);
}

// Agrega jugadores del field y aplica ranking
export function processField(cfg, ev, ranks) {
  const players = (cfg.players || []).map(p => ({ ...p }));
  const have = new Set(players.map(p => norm(p.n)));
  if (ev) for (const c of ev.competitions[0].competitors || []) {
    const n = clean(c.athlete?.displayName);
    const pid = c.athlete?.headshot?.href ? String(c.athlete.id || '') : '';
    if (n && !have.has(norm(n))) { const np = { n, r: 0 }; if (pid) np.i = pid; players.push(np); have.add(norm(n)); }
    else if (n && pid) { const ex = players.find(p => norm(p.n) === norm(n)); if (ex) ex.i = pid; }
  }
  if (ranks) {
    const k = new Map();
    for (const [n, r] of ranks) { const kk = key2(n); k.set(kk, k.has(kk) ? null : r); }
    for (const p of players) p.r = ranks.get(norm(p.n)) ?? k.get(key2(p.n)) ?? 0;
  }
  return players;
}

async function main() {
  if (!URL_ || !KEY) throw new Error('Faltan los secretos SUPABASE_URL y/o SUPABASE_SERVICE_KEY en GitHub (Settings > Secrets and variables > Actions)');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(URL_)) throw new Error('SUPABASE_URL tiene que ser del estilo https://xxxx.supabase.co (sin nada después)');
  if (KEY.startsWith('sb_publishable_')) throw new Error('SUPABASE_SERVICE_KEY tiene la clave publishable; tiene que ser la secret / service_role');
  const r = await fetch(`${URL_}/rest/v1/config?id=eq.1&select=*`, { headers: H });
  if (!r.ok) throw new Error('Supabase: ' + r.status + ' ' + await r.text());
  const cfg = (await r.json())[0];
  if (!cfg) throw new Error('No existe la fila de config. ¿Corriste supabase.sql?');
  if (!cfg.auto) { console.log('Actualización automática apagada.'); return; }

  const locked = cfg.locked || cfg.revealed;
  const sync = { ...(cfg.sync || {}) };
  const notes = [];
  const upd = {};

  let ranks = null;
  if (!locked) {
    try {
      const j = await getJSON('https://apiweb.owgr.com/api/owgr/rankings/getRankings?regionId=0&pageSize=300&pageNumber=1&countryId=0&sortString=Rank+ASC');
      ranks = new Map((j.rankingsList || []).map(x => [norm(x.player?.fullName), x.rank]));
      if (!ranks.size) throw new Error('lista vacía');
      sync.owgrAt = Date.now();
      sync.owgrWeek = `Top ${ranks.size} · 1° ${j.rankingsList[0].player.fullName}`;
    } catch (e) { notes.push('OWGR no respondió (' + e.message + ')'); }
  }

  let ev = null;
  try {
    const f = norm(cfg.espn_filter);
    const sb = await getJSON('https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard');
    const evs = sb.events || [];
    const hit = f ? evs.find(e => norm(e.name).includes(f)) : null;
    if (!f) notes.push('Falta el nombre del torneo en ESPN');
    else if (!hit) notes.push('ESPN muestra ' + (evs.map(e => e.name).join(', ') || 'nada') + ', no coincide');
    else {
      const lb = await getJSON('https://site.web.api.espn.com/apis/site/v2/sports/golf/leaderboard?event=' + hit.id);
      ev = (lb.events || [])[0] || null;
      if (ev) {
        sync.espnAt = Date.now();
        sync.espnEvent = ev.name;
        sync.espnStatus = ev.status?.type?.detail || ev.status?.type?.description || '';
        sync.board = buildBoard(ev);
      }
    }
  } catch (e) { notes.push('ESPN no respondió (' + e.message + ')'); }

  if (!locked) {
    const players = processField(cfg, ev, ranks);
    if (JSON.stringify(players) !== JSON.stringify(cfg.players)) upd.players = players;
  } else if (ev) {
    const res = processLeaderboard(cfg, ev);
    if (JSON.stringify(res) !== JSON.stringify(cfg.results)) upd.results = res;
  }
  sync.note = notes.join(' · ');
  upd.sync = sync;

  const w = await fetch(`${URL_}/rest/v1/config?id=eq.1`, { method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(upd) });
  if (!w.ok) throw new Error('No se pudo guardar: ' + w.status + ' ' + await w.text());
  console.log('OK', Object.keys(upd).join(', '), sync.note || '');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => { console.error(e.message); process.exit(1); });
}
