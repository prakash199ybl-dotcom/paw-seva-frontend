// CHANGE: nayi file — admin settings website par, live refresh, share link, notifications
(function () {
  const $ = (id) => document.getElementById(id);
  const token = () => { const t = localStorage.getItem('ps_token'); return t && !t.startsWith('demo_token_') ? t : null; };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function get(path, auth) {
    const res = await fetch(API + path, { cache: 'no-store', headers: auth ? { Authorization: 'Bearer ' + token() } : {} });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message || 'error');
    return data;
  }

  // ── Admin ki settings ──
  async function applySettings() {
    const { settings: s } = await get('/settings');
    const root = document.documentElement.style;
    root.setProperty('--green-dark', s.primaryColor);
    root.setProperty('--accent', s.accentColor);
    document.querySelectorAll('.logo span, .footer-logo span').forEach(e => { e.textContent = s.orgName; });
    const banner = document.querySelector('.community-strip-text');
    if (banner) banner.textContent = s.bannerText;
    const contact = $('footerContact');
    if (contact) {
      const lines = contact.querySelectorAll('p');
      [['📍', s.city], ['📧', s.email], ['📞', s.phone]].forEach(([icon, text], i) => { if (lines[i]) lines[i].textContent = `${icon} ${text}`; });
    }
    document.querySelectorAll('.fa-instagram').forEach(i => {
      const a = i.closest('a');
      if (!a) return;
      a.style.display = s.instagram ? '' : 'none';
      if (s.instagramUrl) { a.href = s.instagramUrl; a.target = '_blank'; a.rel = 'noopener'; }
    });
    let bar = $('announceBar');
    if (!bar && s.announcement) {
      bar = document.createElement('div');
      bar.id = 'announceBar';
      bar.style.cssText = 'background:var(--accent);color:#1a1a1a;text-align:center;padding:10px 16px;font-weight:600';
      document.body.prepend(bar);
    }
    if (bar) { bar.textContent = '📣 ' + s.announcement; bar.style.display = s.announcement ? '' : 'none'; }
  }

  // ── Dashboard notifications (on/off ke saath) ──
  async function notifications() {
    const anchor = $('statsGrid');
    if (!anchor || !token()) return;
    const data = await get('/notifications', true);
    let box = $('notifBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'notifBox';
      box.style.cssText = 'border:1px solid rgba(79,140,116,.35);border-radius:12px;padding:14px 16px;margin-bottom:18px';
      anchor.before(box);
    }
    box.innerHTML = `<label style="display:flex;justify-content:space-between;cursor:pointer;font-weight:700">
        <span>🔔 Notifications</span><span><input type="checkbox" ${data.on ? 'checked' : ''}/> On</span></label>
      <div style="max-height:180px;overflow:auto;margin-top:8px;font-size:13px">${
        data.on ? (data.items.map(n => `<div style="padding:5px 0">• ${esc(n.text)}</div>`).join('') || 'Abhi koi notification nahi.') : 'Notifications band hain.'}</div>`;
    box.querySelector('input').onchange = async (e) => {
      await fetch(API + '/notifications/toggle', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() }, body: JSON.stringify({ on: e.target.checked }) });
      notifications().catch(() => {});
    };
  }

  // ── Share link: ?post=id ya ?story=id ──
  async function openShared() {
    const q = new URLSearchParams(location.search);
    const kind = q.get('post') ? 'activities' : q.get('story') ? 'stories' : null;
    const id = q.get('post') || q.get('story');
    if (!kind || !/^[a-f0-9]{24}$/i.test(id)) return;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px';
    box.onclick = (e) => { if (e.target === box) box.remove(); };
    let html;
    try {
      const data = await get(`/${kind}/item/${id}`);
      const p = data.activity || data.story;
      const url = p.image || p.mediaUrl || '';
      html = (url ? (p.mediaType === 'video' ? `<video src="${esc(url)}" controls playsinline style="width:100%;max-height:65vh"></video>` : `<img src="${esc(url)}" style="width:100%;max-height:65vh;object-fit:contain"/>`) : '')
        + `<p style="margin:10px 0;font-weight:600">${esc(p.caption)}</p><p>👤 ${esc(p.name || p.userName)} · 📍 ${esc(p.location)}</p>`;
    } catch { html = '<p>Ye post ab available nahi hai.</p>'; }
    box.innerHTML = `<div style="background:#fff;color:#1a1a1a;border-radius:14px;padding:16px;max-width:520px;width:100%">${html}<button type="button" class="like-btn">Band karein</button></div>`;
    box.querySelector('button').onclick = () => box.remove();
    document.body.appendChild(box);
  }

  // ── Har 10 second mein naya data ──
  function tick() {
    if (document.hidden) return;
    applySettings().catch(() => {});
    notifications().catch(() => {});
    if (window.refreshLive) window.refreshLive();
  }
  document.addEventListener('DOMContentLoaded', () => { openShared(); tick(); setInterval(tick, 30000); });
})();
