// ============================================================
//  PAW SEVA — admin.js (v7)  CHANGE: poori nayi file
//  Purana design, sirf asli data. Har 10 second mein refresh.
// ============================================================
const API = 'https://paw-seva-backend.onrender.com/api';
const KEY = 'ps_admin_token';              // website ke user login se alag
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (d) => d ? new Date(d).toLocaleDateString('en-IN') : '—';
const when = (d) => d ? new Date(d).toLocaleString('en-IN') : '';
const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

let section = 'dashboard', perPage = 25, rescueFilter = 'all', timer = null, helpers = [];
const pages = {};

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg; t.style.opacity = '1'; t.style.transform = 'translateY(0)';
  clearTimeout(t.timer);
  t.timer = setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateY(12px)'; }, 3200);
}

async function api(path, method = 'GET', body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem(KEY);
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(API + path, { method, headers, cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if ((res.status === 401 || res.status === 403) && path !== '/auth/login') showLogin('Session khatam. Dobara login karein.');
  if (!res.ok || data.success === false) throw new Error(data.message || 'Server error ' + res.status);
  return data;
}

// ── Login / logout ─────────────────────────────────────
function showLogin(msg) {
  localStorage.removeItem(KEY);
  clearInterval(timer);
  $('loginScreen').style.display = 'flex';
  $('adminLayout').style.display = 'none';
  $('a_error').textContent = msg || '';
  $('a_error').style.display = msg ? 'block' : 'none';
}
async function enterPanel(user) {
  $('loginScreen').style.display = 'none';
  $('adminLayout').style.display = 'flex';
  setAdminName(user.name);
  await loadTheme().catch(() => {});
  showSection(section);
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden) refreshAll(true); }, 10000);
}
function setAdminName(name) {
  $('adminName').textContent = name;
  $('adminAvatar').textContent = $('topbarAvatar').textContent = String(name || 'A').charAt(0).toUpperCase();
}
async function doAdminLogin() {
  const btn = $('a_loginBtn');
  btn.disabled = true;
  try {
    const d = await api('/auth/login', 'POST', { email: $('a_email').value.trim(), password: $('a_pass').value });
    if (d.user.role !== 'admin') throw new Error('Access denied. Admins only.');
    localStorage.setItem(KEY, d.token);
    $('a_pass').value = '';
    await enterPanel(d.user);
  } catch (err) { showLogin(err.message); }
  btn.disabled = false;
}
function doAdminLogout() { showLogin(); }

async function loadTheme() {
  const { settings } = await api('/settings');
  perPage = settings.perPage;
  document.body.classList.toggle('light', settings.adminTheme === 'light');
}

// ── Sections ───────────────────────────────────────────
const TITLES = { dashboard: 'Admin Dashboard', rescues: 'Rescue Requests', donations: 'Donations', volunteers: 'Volunteers', feeding: 'Feeding Spots', ngo: 'NGO Partners', campaigns: 'Campaigns', community: 'Community Posts', activity: 'Activity Log', settings: 'Settings' };

function showSection(name) {
  section = name;
  Object.keys(TITLES).forEach(k => { $('section-' + k).style.display = k === name ? 'block' : 'none'; });
  document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.toggle('active', (a.getAttribute('onclick') || '').includes(`'${name}'`)));
  $('topbarSectionTitle').textContent = TITLES[name];
  load(name);
}
async function load(name) {
  try {
    await LOADERS[name]();
    $('lastUpdated').textContent = 'Updated ' + new Date().toLocaleTimeString('en-IN');
  } catch (err) { $('lastUpdated').textContent = 'Load nahi hua: ' + err.message; }
}
function refreshAll(auto) {
  loadNotifications().catch(() => {});
  if (auto && section === 'settings') return;           // type karte waqt form na badle
  if (auto && document.activeElement?.tagName === 'SELECT') return;
  load(section);
}

// ── Common table (pages ke saath) ──────────────────────
const act = (label, m, p, body, ask, kind = 'view') =>
  `<button type="button" class="btn-sm ${kind}" data-m="${m}" data-p="${esc(p)}" data-b="${esc(body ? JSON.stringify(body) : '')}" data-c="${esc(ask || '')}">${label}</button> `;
const pill = (text, kind) => `<span class="status-pill ${kind}">${esc(text)}</span>`;

function rows(bodyId, list, cells) {
  const body = $(bodyId);
  const cols = body.closest('table').querySelectorAll('th').length;
  const total = Math.max(1, Math.ceil(list.length / perPage));
  const page = pages[bodyId] = Math.min(pages[bodyId] || 1, total);
  body.innerHTML = list.slice((page - 1) * perPage, page * perPage).map(r => `<tr>${cells(r).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${cols}" style="text-align:center;color:var(--text-muted);padding:20px">Abhi koi data nahi hai.</td></tr>`;
  if (total > 1) {
    body.insertAdjacentHTML('beforeend', `<tr><td colspan="${cols}" style="text-align:center">
      <button type="button" class="btn-sm view" data-page="${bodyId}" data-step="-1">‹ Prev</button> Page ${page} / ${total}
      <button type="button" class="btn-sm view" data-page="${bodyId}" data-step="1">Next ›</button></td></tr>`);
  }
}

// ── Loaders ────────────────────────────────────────────
function rescueCells(x, withReporter) {
  const open = !['resolved', 'dismissed'].includes(x.status);
  const cells = [esc(x._id.slice(-6)), `${esc(x.description)}<br><small>${esc(x.animalType)} · ${esc(x.severity)}</small>${/^https:/.test(x.image || '') ? ` <a href="${esc(x.image)}" target="_blank" rel="noopener">📷 Photo</a>` : ''}`, esc(x.location)];
  if (withReporter) cells.push(esc(x.reportedBy?.name || '—'));
  const dispatch = open && helpers.length
    ? `<select class="filter-select" data-assign="${esc(x._id)}"><option value="">🚑 Dispatch…</option>${helpers.map(h => `<option value="${esc(h._id)}">${esc(h.name)} (${esc(h.role)})</option>`).join('')}</select> ` : '';
  cells.push(day(x.createdAt),
    pill(x.status, x.status === 'pending' ? 'pending' : x.status === 'dismissed' ? 'critical' : 'active') + (x.assignedTo?.name ? `<br><small>${esc(x.assignedTo.name)}</small>` : ''),
    (open ? dispatch + act('✓ Resolve', 'PATCH', `/rescues/${x._id}`, { status: 'resolved' }, '', 'approve') + act('Dismiss', 'PATCH', `/rescues/${x._id}`, { status: 'dismissed' }) : '')
    + act('Delete', 'DELETE', `/rescues/${x._id}`, null, 'Rescue delete karein?', 'dismiss'));
  return cells;
}
const loadHelpers = async () => { helpers = (await api('/users?limit=1000')).users.filter(u => u.isActive && ['Volunteer', 'NGO'].includes(u.role)); };

async function userRows(bodyId, list) {
  rows(bodyId, list, u => [esc(u.name), esc(u.role), esc(u.phone || '—'), esc(u.city || '—'), esc(u.email || '—'), day(u.createdAt),
    pill(u.isActive ? 'Active' : 'Disabled', u.isActive ? 'active' : 'critical'),
    `<button type="button" class="btn-sm view" data-user="${esc(JSON.stringify(u))}">View</button> ` + (u.role === 'admin' ? '' :
      act(u.isActive ? 'Disable' : 'Enable', 'PATCH', `/users/${u._id}/toggle`, null, '', u.isActive ? 'dismiss' : 'approve')
      + act('Delete', 'DELETE', `/users/${u._id}`, null, u.name + ' ko hamesha ke liye delete karein?', 'dismiss'))]);
}
async function loadUsersFull(search = '', role = 'all') {
  const q = String(search).trim().toLowerCase();
  const { users } = await api('/users?limit=1000');
  userRows('volunteersBody', users.filter(u => (role === 'all' || u.role === role) && [u.name, u.phone, u.city, u.email].join(' ').toLowerCase().includes(q)));
}

function thumb(url, video) {
  if (!url) return '';
  const src = video ? url.replace('/video/upload/', '/video/upload/so_0,w_300,c_limit/').replace(/\.[a-z0-9]+$/i, '.jpg') : url;
  return `<a href="${/^https:/.test(url) ? esc(url) : '#'}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:10px;margin-bottom:8px"/></a>`;
}
function postCards(title, list, make) {
  return `<h4 style="grid-column:1/-1;color:var(--text)">${title} (${list.length})</h4>` + (list.map(x => `<div class="admin-post-card">${make(x)}</div>`).join('')
    || '<p style="grid-column:1/-1;color:var(--text-muted)">Abhi kuch nahi.</p>');
}
const postInfo = (x, url, who) => `${thumb(url, x.mediaType === 'video')}<div style="font-size:13px;color:var(--text)">${x.mediaType === 'video' ? '🎬 ' : ''}${esc(x.caption)}</div>
  <div style="font-size:11px;color:var(--text-muted);margin:6px 0 10px">👤 ${esc(who)} · 📍 ${esc(x.location || '—')} · ${day(x.createdAt)} · ❤️ ${x.likes || 0}</div>`;

const LOADERS = {
  async dashboard() {
    const [d, r] = await Promise.all([api('/admin/summary'), api('/rescues?limit=10'), loadHelpers()]);
    $('stat_animals').textContent = d.summary.rescues;
    $('stat_rescues').textContent = d.summary.openRescues;
    $('stat_volunteers').textContent = d.volunteers;
    $('stat_donations').textContent = rs(d.summary.donations);
    rows('requestsBodyDash', r.rescues, x => rescueCells(x, false));
    const max = Math.max(1, ...d.weekly.map(w => w.count));
    document.querySelectorAll('.chart-bars .bar').forEach((bar, i) => { bar.style.height = Math.round(d.weekly[i].count / max * 80) + 'px'; bar.title = d.weekly[i].count + ' rescues'; });
    document.querySelectorAll('.bar-label').forEach((el, i) => { el.textContent = new Date(d.weekly[i].date + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' }) + ' ' + d.weekly[i].count; });
    $('feedingStatText').textContent = `${d.feedings} feedings · ${d.summary.animals} animals fed`;
  },
  async rescues() {
    const [d] = await Promise.all([api('/rescues?limit=500'), loadHelpers()]);
    rows('requestsBody', d.rescues.filter(x => rescueFilter === 'all' || x.status === rescueFilter), x => rescueCells(x, true));
  },
  async donations() {
    const d = await api('/donations?limit=1000');
    const month = new Date().toISOString().slice(0, 7);
    $('d_total').textContent = rs(d.totalAmount);
    $('d_month').textContent = rs(d.donations.filter(x => x.status === 'confirmed' && String(x.createdAt).startsWith(month)).reduce((s, x) => s + x.amount, 0));
    $('d_count').textContent = d.donations.length;
    rows('donationsBody', d.donations, x => [esc(x.donor?.name || '—'), rs(x.amount), esc(x.campaign), day(x.createdAt), pill('pledge', 'pending')]);
  },
  async volunteers() { await loadUsersFull($('userSearchInput').value, $('userRoleFilter').value); },
  async feeding() {
    const d = await api('/feeding?limit=1000');
    rows('feedingBody', d.logs, x => [esc(x.feeder?.name || '—'), esc(x.location), `${esc(x.animalCount)} ${esc(x.animalType)}`, esc(x.foodType), day(x.fedAt || x.createdAt),
      act('Delete', 'DELETE', `/feeding/${x._id}`, null, 'Log delete karein?', 'dismiss')]);
  },
  async ngo() { userRows('ngoBody', (await api('/users?role=NGO&limit=500')).users); },
  async campaigns() {
    const { campaigns } = await api('/campaigns');
    $('campaignsList').innerHTML = campaigns.map(c => `<div class="admin-post-card" style="margin-bottom:12px">
      <b style="color:var(--text)">${esc(c.name)}</b> ${pill(c.status, c.status === 'active' ? 'active' : 'pending')}
      <div style="height:8px;background:var(--dark3);border-radius:4px;margin:10px 0"><div style="height:8px;border-radius:4px;background:var(--green-light);width:${Math.min(100, c.raised / c.goal * 100)}%"></div></div>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">Pledged ${rs(c.raised)} / ${rs(c.goal)} · Ends ${day(c.endsAt)}</div>
      ${act(c.status === 'active' ? 'Complete' : 'Reopen', 'PATCH', `/campaigns/${c._id}`, { status: c.status === 'active' ? 'completed' : 'active' })}
      ${act('Delete', 'DELETE', `/campaigns/${c._id}`, null, 'Campaign delete karein?', 'dismiss')}</div>`).join('')
      || '<p style="color:var(--text-muted)">Abhi koi campaign nahi.</p>';
  },
  async community() {
    const [sp, wp, sl, wl] = await Promise.all(['/stories/manage?status=pending', '/activities/manage?status=pending', '/stories/manage?status=approved', '/activities/manage?status=approved'].map(p => api(p)));
    // Story + Wall wali post ek hi baar dikhe: approve dono ko karta hai
    const inStory = new Set(sp.stories.map(s => s.mediaUrl));
    const wallOnly = wp.activities.filter(a => !inStory.has(a.image));
    const story = (live) => (s) => postInfo(s, s.mediaUrl, s.userName) + (live
      ? act(s.pinned ? 'Unpin' : '📌 Pin', 'PATCH', `/stories/${s._id}/pin`) + act('✕ Delete', 'DELETE', `/stories/${s._id}`, null, 'Story delete karein?', 'dismiss')
      : act('✓ Approve', 'PATCH', `/stories/${s._id}/approve`, null, '', 'approve') + act('✕ Reject', 'DELETE', `/stories/${s._id}`, null, 'Reject karke delete karein?', 'dismiss'));
    const post = (live) => (a) => postInfo(a, a.image, a.name) + (live ? '' : act('✓ Approve', 'PATCH', `/activities/${a._id}/approve`, null, '', 'approve'))
      + act(live ? '✕ Delete' : '✕ Reject', 'DELETE', `/activities/${a._id}`, null, 'Post delete karein?', 'dismiss');
    $('communityPostsAdmin').innerHTML = postCards('⏳ Stories — approval pending', sp.stories, story(false)) + postCards('⏳ Wall posts — approval pending', wallOnly, post(false))
      + postCards('🟢 Live stories', sl.stories, story(true)) + postCards('🟢 Live wall posts', wl.activities, post(true));
  },
  async activity() {
    const { logs } = await api('/admin/logs');
    rows('activityBody', logs, l => [esc(when(l.createdAt)), esc(l.actor), esc(l.action)]);
  },
  async settings() {
    const [{ settings: s }, sum, me] = await Promise.all([api('/settings'), api('/admin/summary'), api('/auth/me')]);
    for (const [id, key] of Object.entries(FIELDS)) $(id).value = s[key];
    for (const [id, key] of Object.entries(SWITCHES)) $(id).checked = !!s[key];
    for (const [id, key] of Object.entries(NOTIFY)) $(id).checked = !!s.notify[key];
    for (const [id, key] of Object.entries(CHANNELS)) $(id).checked = !!s.channels[key];
    $('s_adminName').value = me.user.name;
    $('s_system').innerHTML = Object.entries(sum.system).map(([k, v]) => `${esc(k)}: <b>${esc(v)}</b>`).join('<br>');
  },
};

const FIELDS = { s_orgName: 'orgName', s_email: 'email', s_phone: 'phone', s_city: 'city', s_primaryColor: 'primaryColor', s_accentColor: 'accentColor', s_perPage: 'perPage', s_bannerText: 'bannerText', s_adminTheme: 'adminTheme', s_instagramUrl: 'instagramUrl', s_otpProvider: 'otpProvider' };
const CHANNELS = { n_email: 'email', n_sms: 'sms', n_whatsapp: 'whatsapp' };
const SWITCHES = { auth_google: 'google', auth_wa: 'whatsappOtp', auth_insta: 'instagram' };
const NOTIFY = { n_rescue: 'rescue', n_post: 'post', n_donation: 'donation', n_weekly: 'weekly', n_signup: 'signup' };

async function saveSettings(group) {
  const pick = (ids) => Object.fromEntries(ids.map(id => [FIELDS[id], $(id).value]));
  try {
    if (group === 'account') {
      const current = $('s_currPass').value, next = $('s_newPass').value;
      await api('/admin/account', 'PUT', { name: $('s_adminName').value });
      setAdminName($('s_adminName').value);
      if (current || next) {
        if (next !== $('s_confirmPass').value) return showToast('Dono naye password same nahi hain.');
        await api('/admin/password', 'PUT', { current, next });
        $('s_currPass').value = $('s_newPass').value = $('s_confirmPass').value = '';
      }
    } else {
      const body = group === 'general' ? pick(['s_orgName', 's_email', 's_phone', 's_city'])
        : group === 'notifications' ? { notify: Object.fromEntries(Object.entries(NOTIFY).map(([id, k]) => [k, $(id).checked])), channels: Object.fromEntries(Object.entries(CHANNELS).map(([id, k]) => [k, $(id).checked])) }
        : group === 'auth' ? { ...Object.fromEntries(Object.entries(SWITCHES).map(([id, k]) => [k, $(id).checked])), ...pick(['s_instagramUrl', 's_otpProvider']) }
        : pick(['s_primaryColor', 's_accentColor', 's_perPage', 's_bannerText', 's_adminTheme']);
      await api('/settings', 'PUT', body);
      await loadTheme();
      await load('settings');
    }
    showToast('Save ho gaya ✓');
  } catch (err) { showToast(err.message); }
}

// ── Quick actions ──────────────────────────────────────
async function quickAction(type) {
  try {
    if (type === 'campaign') {
      const name = prompt('Campaign ka naam?');
      if (!name) return;
      const goal = Number(prompt('Goal amount (₹)?'));
      if (!(goal >= 1)) return showToast('Sahi goal amount likhein.');
      await api('/campaigns', 'POST', { name, goal });
      showSection('campaigns'); showToast('Campaign ban gaya ✓');
    } else if (type === 'alert') {
      const text = prompt('Website par kya announcement dikhana hai? (hatane ke liye khali chhodein)');
      if (text === null) return;
      await api('/admin/announce', 'POST', { text });
      showToast(text.trim() ? 'Alert bhej diya ✓' : 'Alert hata diya ✓');
    } else if (type === 'ngo') {
      const contact = prompt('NGO ke registered user ka phone ya email:');
      if (!contact) return;
      const d = await api('/admin/ngo', 'PATCH', { contact });
      showSection('ngo'); showToast(d.user.name + ' ab NGO partner hai ✓');
    } else if (type === 'report') await exportData('rescues');
    else if (type === 'dispatch') { showSection('rescues'); showToast('Rescue ke saamne "Dispatch" se volunteer chunein.'); }
  } catch (err) { showToast(err.message); }
}

function filterRescues(value) { rescueFilter = value; pages.requestsBody = 1; load('rescues'); }

// ── CSV export ─────────────────────────────────────────
const EXPORTS = {
  rescues:   ['/rescues?limit=5000', 'rescues', x => ({ Problem: x.description, Location: x.location, Animal: x.animalType, Severity: x.severity, Status: x.status, Date: day(x.createdAt) })],
  donations: ['/donations?limit=5000', 'donations', x => ({ Donor: x.donor?.name, Amount: x.amount, Campaign: x.campaign, Status: x.status, Date: day(x.createdAt) })],
  users:     ['/users?limit=5000', 'users', x => ({ Name: x.name, Role: x.role, Phone: x.phone, Email: x.email, City: x.city, Joined: day(x.createdAt) })],
  feeding:   ['/feeding?limit=5000', 'logs', x => ({ Feeder: x.feeder?.name, Location: x.location, Animals: x.animalCount, Type: x.animalType, Food: x.foodType, Date: day(x.fedAt || x.createdAt) })],
};
async function exportData(type) {
  try {
    const [path, key, map] = EXPORTS[type];
    const list = (await api(path))[key].map(map);
    if (!list.length) return showToast('Export ke liye data nahi hai.');
    // = + - @ se shuru text Excel mein formula na bane
    const cell = v => { const t = String(v ?? ''); return '"' + (/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""') + '"'; };
    const csv = [Object.keys(list[0]), ...list.map(Object.values)].map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    a.download = `paw-seva-${type}.csv`;
    a.click();
  } catch (err) { showToast(err.message); }
}

async function confirmDangerAction() {
  if (prompt('1 saal se purane band rescues aur activity logs hamesha ke liye hatenge. Pakka ho to DELETE likhein.') !== 'DELETE') return;
  try {
    const d = await api('/admin/purge', 'DELETE');
    showToast(`Hataye: ${d.rescues} rescues, ${d.logs} logs`);
  } catch (err) { showToast(err.message); }
}

// ── Notifications (bell) ───────────────────────────────
let latestNote = 0;
async function loadNotifications() {
  const d = await api('/notifications');
  latestNote = Math.max(0, ...d.items.filter(n => n.at).map(n => Date.parse(n.at)));
  document.querySelector('.notif-dot').style.display = latestNote > Number(localStorage.getItem('ps_admin_seen') || 0) ? '' : 'none';
  $('notifList').innerHTML = d.items.map(n => `<div style="padding:8px 0;border-bottom:1px solid var(--border)">${esc(n.text)}<br><small style="color:var(--text-muted)">${esc(when(n.at))}</small></div>`).join('') || 'Abhi koi notification nahi.';
}
function toggleNotifications() {
  const box = $('notifPanel');
  box.style.display = box.style.display === 'block' ? 'none' : 'block';
  localStorage.setItem('ps_admin_seen', latestNote);
  document.querySelector('.notif-dot').style.display = 'none';
}

// ── Clicks ─────────────────────────────────────────────
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.page) { pages[b.dataset.page] = Math.max(1, (pages[b.dataset.page] || 1) + Number(b.dataset.step)); return load(section); }
  if (b.dataset.user) {
    const u = JSON.parse(b.dataset.user);
    return alert([`Name: ${u.name}`, `Role: ${u.role}`, `Phone: ${u.phone || '—'}`, `Email: ${u.email || '—'}`, `City: ${u.city || '—'}`, `Joined: ${day(u.createdAt)}`, `Login: ${u.authProvider || '—'}`, `Donated: ${rs(u.totalDonated)}`, `Rescues: ${u.rescuesDone || 0}`, `Feedings: ${u.feedingsDone || 0}`].join('\n'));
  }
  if (!b.dataset.m) return;
  if (b.dataset.c && !confirm(b.dataset.c)) return;
  b.disabled = true;
  try {
    await api(b.dataset.p, b.dataset.m, b.dataset.b ? JSON.parse(b.dataset.b) : null);
    showToast('Ho gaya ✓');
    await load(section);
  } catch (err) { showToast(err.message); b.disabled = false; }
});
document.addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-assign]');
  if (!sel || !sel.value) return;
  try {
    await api(`/admin/rescues/${sel.dataset.assign}/assign`, 'PATCH', { userId: sel.value });
    showToast('Team dispatch ho gayi 🚑');
    await load(section);
  } catch (err) { showToast(err.message); }
});

document.addEventListener('DOMContentLoaded', async () => {
  localStorage.removeItem('ps_admin_auth');
  $('a_pass').addEventListener('keydown', e => { if (e.key === 'Enter') doAdminLogin(); });
  // Saved admin session, ya OTP se login kiya hua admin
  for (const token of [localStorage.getItem(KEY), localStorage.getItem('ps_token')]) {
    if (!token) continue;
    try {
      const res = await fetch(API + '/auth/me', { headers: { Authorization: 'Bearer ' + token } });
      const d = await res.json();
      if (res.ok && d.user?.role === 'admin') { localStorage.setItem(KEY, token); return enterPanel(d.user); }
    } catch { break; }
  }
  showLogin();
});

// ── CHANGE: Help Room aur Animals ──
TITLES.helproom = 'Help Room & Animals';
LOADERS.helproom = async () => {
  const [c, a] = await Promise.all([api('/community/admin'), api('/animals/admin')]);
  rows('hrRequests', c.requests, u => [esc(u.name), esc(u.role), esc(u.phone || '—'), esc(u.cityRoom),
    act('✓ Verify', 'PATCH', `/community/admin/members/${u._id}`, { action: 'approve' }, '', 'approve') + act('✕ Reject', 'PATCH', `/community/admin/members/${u._id}`, { action: 'reject' }, '', 'dismiss')]);
  rows('hrMembers', c.members, u => [esc(u.pwsId), esc(u.name), esc(u.role), esc(u.cityRoom),
    act('Remove', 'PATCH', `/community/admin/members/${u._id}`, { action: 'remove' }, u.name + ' ko help room se hatayein?', 'dismiss')]);
  rows('hrMessages', c.messages, m => [esc(m.pwsId), esc(m.room), `${esc(m.text)}${/^https:/.test(m.image) ? ` <a href="${esc(m.image)}" target="_blank" rel="noopener">📷</a>` : ''}`,
    `${esc(m.kind)} · ${esc(m.status)}`, esc(m.reports), act('Delete', 'DELETE', `/community/messages/${m._id}`, null, 'Message delete karein?', 'dismiss')]);
  rows('hrAnimals', a.animals, x => [`${esc(x.name)}${/^https:/.test(x.photo) ? ` <a href="${esc(x.photo)}" target="_blank" rel="noopener">📷</a>` : ''}`, `${esc(x.species)} · ${esc(x.city)}`,
    x.interested.map(i => esc(`${i.name} ${i.phone || i.email || ''}`)).join('<br>') || '—', x.approved ? pill('live', 'active') : pill('pending', 'pending'),
    (x.approved ? '' : act('✓ Approve', 'PATCH', `/animals/${x._id}`, { approved: true }, '', 'approve')) + act('Delete', 'DELETE', `/animals/${x._id}`, null, 'Profile delete karein?', 'dismiss')]);
};
