// CHANGE: nayi file — "Report a rescue" form (login zaroori)
(function () {
  const $ = (id) => document.getElementById(id);
  const field = 'width:100%;box-sizing:border-box;padding:10px;margin:6px 0;border:1px solid #cbd5d1;border-radius:8px;font:inherit';
  const token = () => { const t = localStorage.getItem('ps_token'); return t && !t.startsWith('demo_token_') ? t : null; };
  const auth = () => ({ Authorization: 'Bearer ' + token() });

  async function uploadPhoto(file) {
    const sig = await (await fetch(API + '/stories/upload-signature', { headers: auth() })).json();
    if (!sig.success) throw new Error(sig.message || 'Upload service available nahi hai.');
    const fd = new FormData();
    fd.append('file', file); fd.append('api_key', sig.apiKey); fd.append('timestamp', sig.timestamp);
    fd.append('signature', sig.signature); fd.append('folder', sig.folder); fd.append('allowed_formats', sig.allowedFormats);
    const res = await fetch('https://api.cloudinary.com/v1_1/' + sig.cloudName + '/image/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!data.secure_url) throw new Error((data.error && data.error.message) || 'Photo upload nahi hui.');
    return data.secure_url;
  }

  function open() {
    if (!token()) { showToast('Rescue report ke liye login karein 🐾'); showLogin(); return; }
    const box = document.createElement('div');
    box.id = 'reportBox';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px';
    box.innerHTML = `<form style="background:#fff;color:#1a1a1a;border-radius:14px;padding:18px;width:100%;max-width:440px;max-height:92vh;overflow:auto">
      <h3 style="margin:0 0 6px">🚨 Report a Rescue</h3>
      <textarea name="description" rows="3" minlength="10" required placeholder="Kya hua? (kam se kam 10 akshar)" style="${field}"></textarea>
      <input name="location" required placeholder="Jagah / landmark" style="${field}"/>
      <button type="button" data-gps style="${field};cursor:pointer">📍 Meri location jodein</button>
      <select name="animalType" style="${field}"><option>Dog</option><option>Cat</option><option>Bird</option><option>Cow</option><option>Other</option></select>
      <select name="severity" style="${field}"><option value="moderate">Moderate</option><option value="critical">Critical</option><option value="low">Low</option></select>
      <label style="font-size:13px">Photo (optional)<input type="file" name="photo" accept="image/*" style="${field}"/></label>
      <p data-msg style="color:#b00020;font-size:13px;margin:6px 0"></p>
      <button style="${field};background:#1e4d3f;color:#fff;cursor:pointer">Bhejein</button>
      <button type="button" data-close style="${field};cursor:pointer">Band karein</button></form>`;
    document.body.appendChild(box);
    const form = box.querySelector('form'), msg = box.querySelector('[data-msg]');
    box.querySelector('[data-close]').onclick = () => box.remove();
    box.querySelector('[data-gps]').onclick = () => {
      if (!navigator.geolocation) return (msg.textContent = 'Is phone par location nahi milti.');
      navigator.geolocation.getCurrentPosition(
        (p) => { const el = form.elements.location; el.value = (el.value + ' (' + p.coords.latitude.toFixed(5) + ', ' + p.coords.longitude.toFixed(5) + ')').trim(); },
        () => { msg.textContent = 'Location ki permission nahi mili.'; });
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const send = form.querySelector('button:not([type])');
      send.disabled = true; msg.textContent = 'Bhej rahe hain...';
      try {
        const data = Object.fromEntries(new FormData(form));
        const file = data.photo; delete data.photo;
        if (file && file.size) data.image = await uploadPhoto(file);
        const res = await fetch(API + '/rescues', { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth() }, body: JSON.stringify(data) });
        const out = await res.json();
        if (!res.ok || !out.success) throw new Error(out.message || 'Report nahi gayi.');
        box.remove();
        showToast('Rescue report bhej di gayi 🐾');
      } catch (err) { msg.textContent = err.message; send.disabled = false; }
    };
  }

  const nav = document.querySelector('.nav-links');
  if (nav) {
    const li = document.createElement(nav.tagName === 'UL' ? 'li' : 'span');
    li.innerHTML = '<a href="#" id="reportLink">🚨 Report Rescue</a>';
    nav.appendChild(li);
  }
  const float = document.createElement('button');
  float.type = 'button'; float.id = 'reportBtn'; float.textContent = '🚨 Report Rescue';
  float.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:999;background:#c62828;color:#fff;border:0;border-radius:30px;padding:12px 18px;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)';
  document.body.appendChild(float);
  document.addEventListener('click', (e) => { if (e.target.closest('#reportLink, #reportBtn')) { e.preventDefault(); open(); } });
})();
