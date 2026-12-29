// CHANGE: nayi file — help room, profile, leaderboard, animals, adoption, map
const API = 'https://paw-seva-backend.onrender.com/api';
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const token = () => { const t = localStorage.getItem('ps_token'); return t && !t.startsWith('demo_token_') ? t : null; };
const safe = (u) => (/^https:\/\//.test(u || '') ? esc(u) : '');
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
let info = null, socket = null, messages = [], myPos = null, tab = 'help', map = null;

function showToast(msg) { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(t.timer); t.timer = setTimeout(() => (t.style.display = 'none'), 3000); }
async function api(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token()) headers.Authorization = 'Bearer ' + token();
  const res = await fetch(API + path, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.message || 'Server error');
  return data;
}
const options = (list, chosen) => list.map(c => `<option ${c === chosen ? 'selected' : ''}>${esc(c)}</option>`).join('');
const loginBox = '<div class="card">Iske liye <a href="/">home page</a> par login karein.</div>';
const canPost = () => info && info.me.status === 'approved';

// ── Help room ──
const km = (m) => {
  if (!myPos || m.lat == null) return null;
  const r = Math.PI / 180, a = Math.sin((m.lat - myPos.lat) * r / 2) ** 2 + Math.cos(myPos.lat * r) * Math.cos(m.lat * r) * Math.sin((m.lng - myPos.lng) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};
function messageCard(m) {
  const mine = m.pwsId === info.me.pwsId, help = m.kind === 'help', d = km(m);
  const b = (label, act) => `<button type="button" data-act="${act}" data-id="${esc(m._id)}" data-pws="${esc(m.pwsId)}">${label}</button>`;
  return `<div class="card ${help ? (m.status === 'solved' ? 'done' : 'help') : ''}">
    <b>${esc(m.pwsId)} · ${esc(m.role)}</b> <span class="muted">${when(m.createdAt)}</span>
    ${help ? `<div class="muted">${m.status === 'solved' ? '✅ Solved' : m.status === 'taken' ? '🙋 ' + esc(m.helperPws) + ' aa raha hai' : '🚨 Help chahiye'}${d != null ? ` · aap se ${d.toFixed(1)} km door` : ''}</div>` : ''}
    <div>${esc(m.text)}</div>${m.image && safe(m.image) ? `<img src="${safe(m.image)}" alt="photo" />` : ''}
    ${m.landmark ? `<div>📍 ${esc(m.landmark)}</div>` : ''}
    <div class="row">${m.lat != null ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${Number(m.lat)},${Number(m.lng)}" target="_blank" rel="noopener">🧭 Directions</a>` : ''}
    ${help && m.status === 'open' && !mine ? b('🙋 Main aa raha hoon', 'claim') : ''}
    ${help && m.status !== 'solved' && (mine || m.helperPws === info.me.pwsId) ? b('✅ Solved', 'solve') : ''}
    ${!mine && info.me.role !== 'admin' ? b('Report', 'report') + (m.pwsId !== 'ADMIN' ? b('Block', 'block') : '') : ''}
    ${info.me.role === 'admin' ? b('Delete', 'delete') : ''}</div></div>`;
}
function drawFeed(scroll) {
  const box = $('feed');
  if (!box) return;
  const list = messages.filter(m => !info.me.blocked.includes(m.pwsId));
  // khuli help upar, paas wali pehle
  const open = list.filter(m => m.kind === 'help' && m.status !== 'solved').sort((a, b) => (km(a) ?? 1e9) - (km(b) ?? 1e9) || new Date(b.createdAt) - new Date(a.createdAt));
  const rest = list.filter(m => !open.includes(m));
  box.innerHTML = [...open, ...rest.reverse()].map(messageCard).join('') || '<p class="muted">Abhi koi message nahi.</p>';
  if (scroll) box.scrollTop = 0;
}
async function loadMessages() {
  const data = await api('/community/messages?room=' + encodeURIComponent(info.me.cityRoom));
  messages = data.messages; drawFeed();
}
function upsert(m) {
  const i = messages.findIndex(x => x._id === m._id);
  if (i < 0) messages.push(m); else messages[i] = m;
  drawFeed();
}
function connect() {
  if (socket) socket.disconnect();
  if (!window.io) return;
  socket = io(API.replace(/\/api$/, ''), { auth: { token: token(), room: info.me.cityRoom } });
  socket.on('message', upsert);
  socket.on('update', upsert);
  socket.on('delete', ({ _id }) => { messages = messages.filter(m => m._id !== _id); drawFeed(); });
  socket.on('connect', () => loadMessages().catch(() => {}));
}

async function help(view) {
  if (!token()) return (view.innerHTML = loginBox);
  info = await api('/community/me');
  const { me, cities } = info;
  if (me.role === 'Donor') return (view.innerHTML = '<div class="card">Help Room sirf Volunteer, Feeder aur NGO ke liye hai.</div>');
  if (me.role !== 'admin' && me.status !== 'approved') {
    const note = { pending: '⏳ Aapki request admin ke paas hai.', removed: 'Admin ne aapko help room se hataya hai.', rejected: 'Request manzoor nahi hui. Dobara bhej sakte hain.' }[me.status] || 'Judne ke liye apna shehar chunein. Admin verify karega.';
    view.innerHTML = `<div class="card"><p>${note}</p>${['none', 'rejected'].includes(me.status) ? `<div class="row"><select id="city">${options(cities, me.cityRoom)}</select><button type="button" class="main" id="join">Request bhejein</button></div>` : ''}</div>`;
    if ($('join')) $('join').onclick = () => run(async () => { await api('/community/join', 'POST', { city: $('city').value }); await show('help'); });
    return;
  }
  me.cityRoom = me.cityRoom || cities[0];
  view.innerHTML = `<div class="row"><b>Aap: ${esc(me.pwsId || 'ADMIN')}</b><select id="room">${options(cities, me.cityRoom)}</select>
    <button type="button" id="near">📏 Doori dikhayein</button><button type="button" id="notify">🔔 Alert chalu karein</button>
    ${me.blocked.length ? '<button type="button" id="unblock">Block hatayein</button>' : ''}</div>
    <form class="card stack" id="send"><textarea name="text" rows="2" maxlength="500" placeholder="Message ya dikkat likhein"></textarea>
    <label class="row"><input type="checkbox" name="help" /> 🚨 Ye help request hai</label>
    <input name="landmark" maxlength="120" placeholder="Landmark (help ke liye)" />
    <div class="row"><button type="button" id="gps">📍 Meri location bhejein</button><input type="file" name="photo" accept="image/*" /></div>
    <span class="muted">Photo mein kisi ka chehra ya ghar ka number na ho. Ye emergency service nahi hai.</span>
    <button class="main">Bhejein</button></form><div id="feed"></div>`;
  let pos = {};
  $('gps').onclick = () => run(async () => { pos = await PawExtras.locate(); $('gps').textContent = '📍 Location jud gayi ✓'; });
  $('near').onclick = () => run(async () => { myPos = await PawExtras.locate(); drawFeed(true); });
  $('notify').onclick = () => run(subscribe);
  if ($('unblock')) $('unblock').onclick = () => run(async () => { for (const p of me.blocked) await api('/community/block', 'POST', { pwsId: p, unblock: true }); await show('help'); });
  $('room').onchange = () => run(async () => {
    me.cityRoom = $('room').value;
    if (me.role !== 'admin') await api('/community/join', 'POST', { city: me.cityRoom });
    connect(); await loadMessages();
  });
  $('send').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target, button = f.querySelector('button.main');
    button.disabled = true;
    run(async () => {
      const file = f.elements.photo.files?.[0];
      const isHelp = f.elements.help.checked;
      const body = { room: me.cityRoom, text: f.elements.text.value, kind: isHelp ? 'help' : 'chat', ...(isHelp ? { landmark: f.elements.landmark.value, ...pos } : {}) };
      if (file) body.image = await PawExtras.upload(file);
      const data = await api('/community/messages', 'POST', body);
      upsert(data.message); f.reset(); pos = {}; $('gps').textContent = '📍 Meri location bhejein';
    }).finally(() => { button.disabled = false; });
  };
  if (me.role !== 'admin' && !info.me.pwsId) return;
  await loadMessages();
  connect();
}

async function subscribe() {
  if (!info.vapid) throw new Error('Push abhi set nahi hai.');
  if (!('serviceWorker' in navigator) || !window.PushManager) throw new Error('Is browser mein push nahi chalta. iPhone par pehle app install karein.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Permission nahi mili.');
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const raw = atob((info.vapid + '='.repeat((4 - info.vapid.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) });
  await api('/community/push', 'POST', sub.toJSON());
  showToast('Alert chalu ho gaye ✓');
}

// ── Profile, leaderboard, animals, map ──
async function profile(view) {
  if (!token()) return (view.innerHTML = loginBox);
  const { profile: p } = await api('/me');
  view.innerHTML = `<div class="card">${p.photo && safe(p.photo) ? `<img src="${safe(p.photo)}" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:50%" />` : ''}
    <h2>${esc(p.name)}</h2><div class="muted">${esc(p.role)} · ${esc(p.city)} ${p.pwsId ? '· ' + esc(p.pwsId) : ''}</div>
    <h3>⭐ ${p.points} Seva points</h3><p>Animals fed: ${p.animalsFed} · Feeding logs: ${p.feedings} · Rescue reports: ${p.rescues} · Help solved: ${p.helps}</p>
    <p>${p.badges.map(b => `<span class="card" style="display:inline-block;padding:6px 10px;margin:4px">🏅 ${esc(b)}</span>`).join('') || 'Abhi koi badge nahi.'}</p>
    <label class="muted">Photo badlein <input type="file" id="pic" accept="image/*" /></label>
    <p class="muted">Points: approved post 10, feeding log 5 (din mein 2), solved help 20.</p></div>
    <h3>Meri posts</h3>${p.posts.map(x => `<div class="card">${esc(x.caption)} <span class="muted">· ${x.approved ? 'Live' : 'Approval pending'} · ${when(x.createdAt)}</span></div>`).join('') || '<p class="muted">Abhi koi post nahi.</p>'}`;
  $('pic').onchange = () => run(async () => { await api('/me/photo', 'PUT', { photo: await PawExtras.upload($('pic').files[0]) }); await show('profile'); });
}

async function leaders(view, city = '') {
  if (!token()) return (view.innerHTML = loginBox);
  const data = await api('/me/leaderboard?city=' + encodeURIComponent(city));
  view.innerHTML = `<div class="row"><select id="lcity"><option value="">Sab shehar</option>${options(data.cities, city)}</select><span class="muted">Is mahine ke top helpers</span></div>` +
    (data.top.map((t, i) => `<div class="card">${i + 1}. <b>${esc(t.name)}</b> <span class="muted">${esc(t.role)}</span> — ⭐ ${t.points}</div>`).join('') || '<p class="muted">Is mahine abhi koi points nahi.</p>');
  $('lcity').onchange = () => run(() => leaders(view, $('lcity').value));
}

async function animals(view, adoption) {
  const { animals: list } = await api('/animals' + (adoption ? '?adoption=1' : ''));
  info = token() ? await api('/community/me') : null;
  const form = canPost() ? `<form class="card stack" id="add"><b>Naya animal profile</b>
    <input name="name" required maxlength="40" placeholder="Naam" />
    <select name="species"><option>Dog</option><option>Cat</option><option>Cow</option><option>Bird</option><option>Other</option></select>
    <select name="city">${options(info.cities, info.me.cityRoom)}</select>
    <input name="area" maxlength="80" placeholder="Ilaka (exact address nahi)" />
    <textarea name="description" maxlength="400" placeholder="Iske baare mein"></textarea>
    <label class="row"><input type="checkbox" name="vaccinated" /> Vaccinated</label>
    <label class="row"><input type="checkbox" name="adoption" ${adoption ? 'checked' : ''} /> Adoption ke liye</label>
    <input type="file" name="photo" accept="image/*" /><button class="main">Bhejein (admin approve karega)</button></form>` : '';
  view.innerHTML = form + (list.map(a => `<div class="card">${a.photo && safe(a.photo) ? `<img src="${safe(a.photo)}" alt="" />` : ''}<h3>${esc(a.name)}</h3>
    <div class="muted">${esc(a.species)} · ${esc(a.area)} ${esc(a.city)} · ${a.vaccinated ? '💉 Vaccinated' : 'Vaccine pata nahi'}</div><p>${esc(a.description)}</p>
    <div class="muted">🍲 Aakhri khana: ${a.lastFed ? when(a.lastFed) : '—'}</div><div class="row">
    ${canPost() ? `<button type="button" data-act="fed" data-id="${esc(a._id)}">Aaj khana diya</button>` : ''}
    ${a.adoption ? `<button type="button" class="main" data-act="interested" data-id="${esc(a._id)}">🏠 Interested</button>` : ''}</div></div>`).join('') || '<p class="muted">Abhi koi profile nahi.</p>');
  if ($('add')) $('add').onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    run(async () => {
      const body = {};
      for (const el of f.elements) if (el.name && el.type !== 'file') body[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      const file = f.elements.photo.files?.[0];
      if (file) body.photo = await PawExtras.upload(file);
      await api('/animals', 'POST', body);
      showToast('Bhej diya ✓'); await show(tab);
    });
  };
}

async function feedingMap(view) {
  if (!token()) return (view.innerHTML = loginBox);
  info = await api('/community/me');
  if (!canPost()) return (view.innerHTML = '<div class="card">Map sirf verified members ke liye hai.</div>');
  const { points } = await api('/community/map?room=' + encodeURIComponent(info.me.cityRoom || ''));
  view.innerHTML = '<p class="muted">🟢 pichhle 7 din ki feeding · 🔴 khuli help</p><div id="map"></div>';
  if (!window.L) return ($('map').textContent = 'Map load nahi hua.');
  if (map) map.remove();
  map = L.map('map').setView(points.length ? [points[0].lat, points[0].lng] : [22.72, 75.86], 12);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
  points.forEach(p => L.circleMarker([p.lat, p.lng], { color: p.type === 'help' ? '#c62828' : '#2f8f5b', radius: 9 }).addTo(map).bindPopup(esc(p.label)));
}

const TABS = { help: ['🚨 Help Room', help], profile: ['👤 My Seva', profile], leaders: ['🏆 Leaderboard', leaders],
  animals: ['🐶 Animals', (v) => animals(v, false)], adoption: ['🏠 Adoption', (v) => animals(v, true)], map: ['🗺️ Map', feedingMap] };

async function run(fn) { try { await fn(); } catch (err) { showToast(err.message); } }
async function show(name) {
  tab = TABS[name] ? name : 'help';
  if (socket && tab !== 'help') { socket.disconnect(); socket = null; }
  $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const view = document.createElement('div');
  view.innerHTML = '<p class="muted">Loading...</p>';
  $('view').replaceChildren(view);
  try { await TABS[tab][1](view); } catch (err) { view.innerHTML = `<div class="card">${esc(err.message)}</div>`; }
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab]');
  if (t) { history.replaceState(null, '', '#' + t.dataset.tab); return void show(t.dataset.tab); }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, id, pws } = b.dataset;
  run(async () => {
    if (act === 'claim' || act === 'solve') upsert((await api(`/community/messages/${id}/${act}`, 'POST', {})).message);
    else if (act === 'report') { await api(`/community/messages/${id}/report`, 'POST', {}); showToast('Admin ko report bhej di ✓'); }
    else if (act === 'block') { await api('/community/block', 'POST', { pwsId: pws }); info.me.blocked.push(pws); drawFeed(); }
    else if (act === 'delete') { await api('/community/messages/' + id, 'DELETE'); messages = messages.filter(m => m._id !== id); drawFeed(); }
    else if (act === 'fed') { await api(`/animals/${id}/fed`, 'POST', {}); await show(tab); }
    else if (act === 'interested') { await api(`/animals/${id}/interested`, 'POST', {}); showToast('Admin aapse sampark karega ✓'); }
  });
});
document.addEventListener('DOMContentLoaded', () => {
  $('tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button type="button" data-tab="${k}">${v[0]}</button>`).join('');
  show(location.hash.slice(1));
});
