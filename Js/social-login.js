// ============================================================
//   PAW SEVA — social-login.js (v5.2)
//   index.html mein main.js aur auth-otp.js ke BAAD load karna hai.
//
//   - Google: "Continue with Google" (Google ka official button)
//   - WhatsApp: WhatsApp par OTP (pehle mobile number daalna padta hai)
//   - Instagram: personal accounts ke liye login available nahi (neeche note)
//   - Jo option backend par configure nahi, uska button chhup jata hai
//
//   main.js ke loginWithGoogle / loginWithInstagram / loginWithWhatsApp
//   yahan override hote hain.
// ============================================================
(function () {
  'use strict';

  // Instagram: Meta ne Basic Display API (Dec 2024) band kar di; naya Instagram Login
  // Business/Creator accounts ke liye hai. Aam users ke liye login nahi ban sakta,
  // isliye button chhupa rahe hain. Wapas dikhana ho to false kar do.
  const HIDE_INSTAGRAM_LOGIN = true;

  const $ = (id) => document.getElementById(id);
  let cfg = { googleClientId: null, instagramUrl: null, whatsappOtp: false };

  async function loadConfig() {
    try {
      const { ok, data } = await apiFetch('/auth/public-config');
      if (ok && data.success) cfg = data;
    } catch (e) { /* config na mile to koi social button nahi dikhega */ }
  }

  // ── Google ────────────────────────────────────────────────
  function loadGoogleScript() {
    return new Promise((resolve, reject) => {
      if (window.google && window.google.accounts && window.google.accounts.id) return resolve();
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      const t = setTimeout(() => reject(new Error('Google script timeout')), 8000);   // atak jaye to baaki page na ruke
      s.onload  = () => { clearTimeout(t); resolve(); };
      s.onerror = () => { clearTimeout(t); reject(new Error('Google script did not load')); };
      document.head.appendChild(s);
    });
  }

  function finishLogin(data) {
    setToken(data.token);                             // REAL token
    setCurrentUser(data.user);
    closeModal();
    updateNavForUser(data.user);
    showToast('Welcome, ' + String(data.user.name || '').split(' ')[0] + '! 🐾');
  }

  // CHANGE: Google user ka profile form (mobile + OTP, role, city)
  function profileForm(credential, info, chosen) {
    closeModal();
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const field = 'width:100%;box-sizing:border-box;padding:11px;margin:6px 0;border:1px solid #cbd5d1;border-radius:8px;font:inherit;background:#fff;color:#1a1a1a';
    const p = info.profile, role = p.role && !info.canChooseRole ? p.role : chosen.role || '';
    const options = (list, sel) => '<option value="">Select</option>' + list.map(x => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const box = document.createElement('div');
    box.id = 'profileBox';
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:10002;display:flex;align-items:center;justify-content:center;padding:16px';
    box.innerHTML = `<form style="background:#fff;color:#1a1a1a;border-radius:14px;padding:18px;width:100%;max-width:420px;max-height:92vh;overflow:auto">
      <h3 style="margin:0 0 8px">Complete your profile</h3>
      <label>Full name<input name="fullName" required maxlength="60" value="${esc(p.name)}" style="${field}"/></label>
      <label>Mobile number<input name="phone" inputmode="numeric" maxlength="10" required value="${esc(p.phone)}" ${info.needPhone ? '' : 'readonly'} style="${field}"/></label>
      ${info.canChooseRole ? `<label>I am a<select name="role" required style="${field}">${options(['Donor', 'Volunteer', 'Feeder', 'NGO'], role)}</select></label>
      <label>City<select name="city" required style="${field}">${options(info.cities, p.city)}</select></label>` : ''}
      <div data-otp style="display:none"><p data-hint style="font-weight:700;margin:6px 0"></p><label>OTP<input name="otp" inputmode="numeric" maxlength="6" style="${field}"/></label></div>
      <p data-msg style="color:#b00020;font-size:13px;margin:6px 0"></p>
      <button data-go style="${field};background:#1e4d3f;color:#fff;cursor:pointer">${info.needPhone ? 'Get OTP' : 'Save'}</button>
      <button type="button" data-close style="${field};cursor:pointer">Cancel</button></form>`;
    document.body.appendChild(box);
    const form = box.querySelector('form'), msg = box.querySelector('[data-msg]'), go = box.querySelector('[data-go]');
    const val = (n) => form.elements[n] ? form.elements[n].value.trim() : '';
    let sentTo = '';
    box.querySelector('[data-close]').onclick = () => box.remove();
    form.onsubmit = async (e) => {
      e.preventDefault();
      msg.textContent = '';
      go.disabled = true;
      try {
        const phone = val('phone');
        if (info.needPhone && sentTo !== phone) {
          const { ok, data } = await apiFetch('/auth/signup-otp', { method: 'POST', body: JSON.stringify({ phone }) });
          if (!ok) throw new Error(data.message);
          sentTo = phone;
          box.querySelector('[data-otp]').style.display = 'block';
          box.querySelector('[data-hint]').textContent = data.dev_otp ? 'Demo OTP: ' + data.dev_otp : 'OTP sent to your mobile.';
          go.textContent = 'Verify and continue';
          return;
        }
        const { data } = await apiFetch('/auth/google', { method: 'POST', body: JSON.stringify({
          credential, complete: true, name: val('fullName'), phone, role: val('role'), city: val('city'), otp: val('otp') }) });
        if (!data.success) throw new Error(data.message);
        box.remove();
        finishLogin(data);
      } catch (err) { msg.textContent = err.message || 'Something went wrong. Try again.'; }
      finally { go.disabled = false; }
    };
  }

  async function onGoogleCredential(resp) {
    if (!resp || !resp.credential) return;
    const onSignup = !$('signupForm').classList.contains('hidden');
    const errId = onSignup ? 'su_error' : 'li_error';
    const body = { credential: resp.credential };
    if (onSignup) {                                   // signup form mein role/city bhari ho to bhejo
      const roleEl = document.querySelector('input[name="su_role"]:checked');
      if (roleEl) body.role = roleEl.value;
      const city = $('su_city') ? $('su_city').value.trim() : '';
      if (city) body.city = city;
    }
    try {
      const { ok, data } = await apiFetch('/auth/google', { method: 'POST', body: JSON.stringify(body) });
      if (data.needProfile) { profileForm(resp.credential, data, body); return; } // CHANGE
      if (!ok) { showError(errId, data.message || 'Google login failed.'); return; }
      finishLogin(data);
    } catch (e) {
      showError(errId, 'Cannot connect to the server. Please try again in a minute.');
    }
  }

  async function setupGoogle() {
    const customBtns = document.querySelectorAll('.google-btn');
    if (!cfg.googleClientId) { customBtns.forEach((b) => { b.style.display = 'none'; }); return; }
    try {
      await loadGoogleScript();
      window.google.accounts.id.initialize({ client_id: cfg.googleClientId, callback: onGoogleCredential });
      document.querySelectorAll('.social-login-row').forEach((row) => {
        const old = row.querySelector('.google-btn');
        if (!old) return;
        const wrap = document.createElement('div');
        wrap.className = 'g-btn-wrap';
        wrap.style.cssText = 'flex:1 1 100%;display:flex;justify-content:center;min-height:44px';
        old.replaceWith(wrap);
        row.style.flexWrap = 'wrap';
        window.google.accounts.id.renderButton(wrap, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: 300 });
      });
    } catch (e) {
      window.loginWithGoogle = () => showToast('Google login has not loaded. Refresh the page and try again.');
    }
  }

  // ── WhatsApp (OTP) ────────────────────────────────────────
  function setupWhatsapp() {
    document.querySelectorAll('.wa-btn').forEach((b) => { b.style.display = cfg.whatsappOtp ? '' : 'none'; });
    window.loginWithWhatsApp = function () {
      if (!cfg.whatsappOtp) { showToast('WhatsApp OTP is not available right now.'); return; }
      const su = $('su_phone') ? $('su_phone').value.trim() : '';
      if ($('li_phone') && !$('li_phone').value.trim() && /^\d{10}$/.test(su)) $('li_phone').value = su;
      showLogin();                                    // WhatsApp OTP sirf registered number ke liye
      if (!/^\d{10}$/.test($('li_phone').value.trim())) {
        showError('li_error', 'Enter your 10-digit mobile number first, then tap WhatsApp.');
        $('li_phone').focus();
        return;
      }
      window.PawOtp.sendVia('whatsapp');
    };
  }

  // ── Instagram ─────────────────────────────────────────────
  function setupInstagram() {
    if (HIDE_INSTAGRAM_LOGIN) document.querySelectorAll('.insta-btn').forEach((b) => { b.style.display = 'none'; });
    window.loginWithInstagram = function () {
      if (cfg.instagramUrl) window.open(cfg.instagramUrl, '_blank', 'noopener');
      else showToast('Instagram login is not available.');
    };
    if (cfg.instagramUrl) {                           // footer ka Instagram icon apne page par le jaye
      document.querySelectorAll('.social-links a').forEach((a) => {
        if (a.querySelector('.fa-instagram')) { a.href = cfg.instagramUrl; a.target = '_blank'; a.rel = 'noopener'; }
      });
    }
  }

  // Koi button visible nahi to "or sign up with" wali line bhi hata do
  function tidyRows() {
    document.querySelectorAll('.social-login-row').forEach((row) => {
      const visible = Array.from(row.children).some((c) => c.style.display !== 'none');
      row.style.display = visible ? 'flex' : 'none';
      const prev = row.previousElementSibling;
      if (prev && prev.classList.contains('divider-or')) prev.style.display = visible ? '' : 'none';
    });
  }

  async function init() {
    await loadConfig();
    setupInstagram();
    setupWhatsapp();
    await setupGoogle();
    tidyRows();
  }

  window.loginWithGoogle = () => showToast('Google login is not available right now.');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();