// CHANGE: nayi file — role card fix, numbers ki detail, feeding form (home aur dashboard)
(function () {
  const BASE = 'https://paw-seva-backend.onrender.com/api';
  const $ = (id) => document.getElementById(id);
  const token = () => { const t = localStorage.getItem('ps_token'); return t && !t.startsWith('demo_token_') ? t : null; };
  const me = () => { try { return JSON.parse(localStorage.getItem('ps_current')); } catch { return null; } };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const field = 'width:100%;box-sizing:border-box;padding:10px;margin:6px 0;border:1px solid #cbd5d1;border-radius:8px;font:inherit';

  function popup(html) {
    const box = document.createElement('div');
    box.className = 'ps-popup';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:10001;display:flex;align-items:center;justify-content:center;padding:16px';
    box.innerHTML = `<div style="background:#fff;color:#1a1a1a;border-radius:14px;padding:18px;width:100%;max-width:440px;max-height:90vh;overflow:auto">${html}<button type="button" data-close style="${field};cursor:pointer">Band karein</button></div>`;
    box.onclick = (e) => { if (e.target === box || e.target.closest('[data-close]')) box.remove(); };
    document.body.appendChild(box);
    return box;
  }

  // 1) Login user ko dobara signup box nahi
  document.addEventListener('click', (e) => {
    const card = e.target.closest('.role-card');
    const user = me();
    if (!card || !token() || !user) return;
    e.preventDefault(); e.stopPropagation();
    const wanted = ['Donor', 'Volunteer', 'Feeder', 'NGO'].find(r => (card.querySelector('h2')?.textContent || card.textContent).includes(r));
    if (!wanted || wanted === user.role || user.role === 'admin') { location.href = user.role === 'admin' ? '/HTML/admin.html' : '/HTML/dashboard.html'; return; }
    const box = popup(`<p>Aap <b>${esc(user.role)}</b> ke roop mein registered hain.</p><a href="/HTML/dashboard.html" style="${field};display:block;text-align:center">Mera dashboard kholein</a>`);
    box.dataset.role = wanted;
  }, true);

  // 3) Home ke numbers par click
  document.querySelectorAll('[data-stat]').forEach((el) => {
    const item = el.closest('.stat-item');
    item.style.cursor = 'pointer';
    item.title = 'Detail dekhein';
    item.addEventListener('click', async () => {
      const box = popup(`<h3>${esc(item.querySelector('p').textContent)}</h3><div data-lines>Loading...</div>`);
      try {
        const data = await (await fetch(`${BASE}/activities/stats/${el.dataset.stat}`, { cache: 'no-store' })).json();
        box.querySelector('[data-lines]').innerHTML = data.lines.map(l => `<p style="margin:6px 0">• ${esc(l)}</p>`).join('') || 'Abhi koi data nahi.';
      } catch { box.querySelector('[data-lines]').textContent = 'Load nahi hua.'; }
    });
  });

  // Photo Cloudinary par (signed)
  async function upload(file) {
    const sig = await (await fetch(BASE + '/stories/upload-signature', { headers: { Authorization: 'Bearer ' + token() } })).json();
    if (!sig.success) throw new Error(sig.message || 'Upload available nahi hai.');
    const fd = new FormData();
    fd.append('file', file); fd.append('api_key', sig.apiKey); fd.append('timestamp', sig.timestamp);
    fd.append('signature', sig.signature); fd.append('folder', sig.folder); fd.append('allowed_formats', sig.allowedFormats);
    const data = await (await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: fd })).json();
    if (!data.secure_url) throw new Error(data.error?.message || 'Photo upload nahi hui.');
    return data.secure_url;
  }
  const locate = () => new Promise((ok, fail) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => fail(new Error('Location ki permission nahi mili.')))
    : fail(new Error('Is device par location nahi milti.')));
  window.PawExtras = { upload, locate };

  // 2) Feeding log form
  function feedingForm() {
    if (!token()) return;
    const box = popup(`<h3>🍲 Feeding log</h3><form>
      <input name="location" required placeholder="Jagah" style="${field}"/>
      <input name="animalCount" type="number" min="1" max="500" required placeholder="Kitne animals?" style="${field}"/>
      <select name="animalType" style="${field}"><option>Dogs</option><option>Cats</option><option>Mixed</option><option>Birds</option><option>Other</option></select>
      <input name="foodType" placeholder="Kya khilaya?" style="${field}"/>
      <button type="button" data-gps style="${field};cursor:pointer">📍 Map ke liye location jodein</button>
      <label style="font-size:13px">Photo (optional)<input type="file" name="photo" accept="image/*" style="${field}"/></label>
      <p data-msg style="color:#b00020;font-size:13px"></p>
      <button style="${field};background:#1e4d3f;color:#fff;cursor:pointer">Save</button></form>`);
    const form = box.querySelector('form'), msg = box.querySelector('[data-msg]');
    let pos = {};
    box.querySelector('[data-gps]').onclick = async (e) => {
      try { pos = await locate(); e.target.textContent = '📍 Location jud gayi ✓'; } catch (err) { msg.textContent = err.message; }
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const send = form.querySelector('button:not([type])');
      send.disabled = true; msg.textContent = 'Save ho raha hai...';
      try {
        const data = { ...pos };
        for (const el of form.elements) if (el.name && el.type !== 'file') data[el.name] = el.value;
        const file = form.elements.photo.files?.[0];
        if (file) data.image = await upload(file);
        const res = await fetch(BASE + '/feeding', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() }, body: JSON.stringify(data) });
        const out = await res.json();
        if (!res.ok || !out.success) throw new Error(out.message || 'Save nahi hua.');
        box.remove();
        if (window.showToast) window.showToast('Feeding logged! 🍲');
        if (window.renderDashboard) window.renderDashboard('Feeder');
      } catch (err) { msg.textContent = err.message; send.disabled = false; }
    };
  }

  // 4) Dashboard apne role ka
  const user = me();
  if ($('statsGrid') && user) {
    window.openFeedingModal = feedingForm;
    if (user.role !== 'admin') {
      localStorage.setItem('ps_role', user.role);
      if ($('roleSelect')) $('roleSelect').style.display = 'none';
    }
    const actions = {
      Donor: [['📢 Campaigns aur donation', '#roleList'], ['🐶 Adoption', '/HTML/community.html#adoption']],
      Volunteer: [['🚨 Help Room', '/HTML/community.html#help'], ['📋 Open rescues', '#roleList']],
      Feeder: [['🍲 Feeding log karein', 'feed'], ['🗺️ Feeding map', '/HTML/community.html#map'], ['🚨 Help Room', '/HTML/community.html#help']],
      NGO: [['🚨 Help Room', '/HTML/community.html#help'], ['📋 Cases', '#roleList'], ['🐶 Animals', '/HTML/community.html#animals']],
    };
    const bar = document.createElement('div');
    bar.id = 'roleActions';
    bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-bottom:18px';
    bar.innerHTML = [...(actions[user.role] || []), ['👤 My Seva', '/HTML/community.html#profile']]
      .map(([label, to]) => `<button type="button" data-to="${to}" style="padding:11px 18px;border-radius:24px;border:0;background:#1e4d3f;color:#fff;font-weight:700;cursor:pointer">${label}</button>`).join('');
    bar.onclick = (e) => {
      const to = e.target.closest('button')?.dataset.to;
      if (!to) return;
      if (to === 'feed') feedingForm(); else if (to[0] === '#') $(to.slice(1)).scrollIntoView(); else location.href = to;
    };
    $('statsGrid').before(bar);
  }
})();
