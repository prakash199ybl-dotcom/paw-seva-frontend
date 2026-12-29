// CHANGE: nayi file — logo (🐾 ki jagah), chhoti images, app install (PWA)
(function () {
  const LOGO = '/assets/logo.png';
  const SKIP = 'script,style,title,textarea,option,select,#toast';

  const style = document.createElement('style');
  style.textContent = '.paw-logo{height:1.4em;width:1.4em;vertical-align:-0.35em;border-radius:50%;display:inline-block}' +
    '.logo .paw-logo,.footer-logo .paw-logo,.sidebar-logo .paw-logo{height:2.1em;width:2.1em;vertical-align:middle;margin-right:4px}' +
    '.login-logo .paw-logo{height:4em;width:4em}';
  document.head.appendChild(style);

  // Text mein jahan 🐾 hai wahan logo (popup message #toast mein 🐾 hi rahega)
  function paint(root) {
    const walker = document.createTreeWalker(root, 4);
    const found = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeValue.includes('🐾') && n.parentElement && !n.parentElement.closest(SKIP)) found.push(n);
    }
    found.forEach((node) => {
      const box = document.createDocumentFragment();
      node.nodeValue.split('🐾').forEach((text, i) => {
        if (i) { const img = document.createElement('img'); img.src = LOGO; img.alt = 'Paw Seva'; img.className = 'paw-logo'; box.appendChild(img); }
        if (text) box.appendChild(document.createTextNode(text));
      });
      node.replaceWith(box);
    });
  }

  // Cloudinary se chhoti, compressed photo mangwao
  function shrink(root) {
    root.querySelectorAll('img[src*="res.cloudinary.com"][src*="/image/upload/"]').forEach((img) => {
      const src = img.getAttribute('src');
      if (!src.includes('/image/upload/f_auto')) img.setAttribute('src', src.replace('/image/upload/', '/image/upload/f_auto,q_auto,w_900,c_limit/'));
    });
  }

  // CHANGE: Community page ka link
  const menu = document.querySelector('.nav-links');
  if (menu) {
    const a = document.createElement('a');
    a.href = '/HTML/community.html';
    a.textContent = '🤝 Community';
    a.id = 'communityLink';
    menu.appendChild(a);
  }

  function run() { paint(document.body); shrink(document.body); }
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src'] });
  run();

  // ── App install ──
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  let prompt_ = null;
  const button = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt_ = e; });
  if (button) button.onclick = async () => {
    if (prompt_) { prompt_.prompt(); prompt_ = null; return; }
    alert('Install karne ke liye browser menu (⋮) kholein aur "Install app" ya "Add to Home screen" chunein. iPhone par Safari mein Share dabakar "Add to Home Screen" chunein.');
  };
  if (button && new URLSearchParams(location.search).get('install')) button.scrollIntoView();
})();
