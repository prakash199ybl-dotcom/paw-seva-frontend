// CHANGE: nayi file. Home page ke numbers backend se (main.js ke baad load hoti hai)
(async function loadHomeStats() {
  try {
    const res = await fetch(API + '/activities/stats', { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || !data.success) return;
    document.querySelectorAll('[data-stat]').forEach((el) => {
      const n = data.stats[el.dataset.stat];
      if (typeof n === 'number') el.textContent = n.toLocaleString('en-IN');
    });
  } catch (e) { /* server na mile to "—" hi rahega */ }
})();