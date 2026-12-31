// CHANGE: nayi file — mobile ka ☰ menu
(function () {
  const make = () => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ps-menu';
    b.textContent = '☰';
    b.setAttribute('aria-label', 'Menu');
    return b;
  };
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    const b = make();
    navbar.appendChild(b);
    b.onclick = (e) => { e.stopPropagation(); navbar.classList.toggle('ps-open'); };
    document.addEventListener('click', (e) => { if (!e.target.closest('.ps-menu')) navbar.classList.remove('ps-open'); });
  }
  const topbar = document.querySelector('.topbar');
  if (topbar && document.querySelector('.sidebar')) {
    document.body.classList.add('ps-drawer');
    const b = make();
    topbar.prepend(b);
    b.onclick = (e) => { e.stopPropagation(); document.body.classList.toggle('ps-open'); };
    // bahar ya kisi menu item par tap karo to band
    document.addEventListener('click', (e) => { if (!e.target.closest('.sidebar') || e.target.closest('.sidebar a')) document.body.classList.remove('ps-open'); });
  }
})();
