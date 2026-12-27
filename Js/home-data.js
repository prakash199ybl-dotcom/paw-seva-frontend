// CHANGE: home page ka saara data backend se (main.js ke baad load hoti hai)
(async function loadHomeData() {
  const getJson = async (path) => {
    const res = await fetch(API + path, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error('API error');
    return data;
  };

  // 1) Upar ke numbers (CHANGE: har 10 sec mein)
  const loadStats = () => getJson('/activities/stats').then(({ stats }) => {
    document.querySelectorAll('[data-stat]').forEach((el) => {
      const n = stats[el.dataset.stat];
      if (typeof n === 'number') el.textContent = n.toLocaleString('en-IN');
    });
  }).catch(() => { /* "—" hi rahega */ });
  loadStats();
  setInterval(() => { if (!document.hidden) loadStats(); }, 10000);

  // 2) City strip aur compassion photos ke liye community posts
  const strip = document.getElementById('cityStrip');
  let posts = [];
  try {
    let page = 1, totalPages = 1;
    do {
      const data = await getJson('/activities?limit=50&page=' + page);
      posts = posts.concat(data.activities);
      totalPages = data.totalPages || 1;
    } while (++page <= totalPages && page <= 10);
  } catch (e) {
    if (strip) strip.style.display = 'none';
    return;
  }

  // City-wise asli post count (top 5)
  if (strip) {
    const cities = new Map();
    posts.forEach((p) => {
      const name = String(p.location || '').split(',')[0].trim();
      if (!/\p{L}/u.test(name)) return;
      const key = name.toLowerCase();
      const c = cities.get(key) || { name, count: 0 };
      c.count++;
      cities.set(key, c);
    });
    const top = [...cities.values()].sort((a, b) => b.count - a.count).slice(0, 5);
    strip.style.display = top.length ? '' : 'none';
    strip.innerHTML = '';
    top.forEach((c) => {
      const item = document.createElement('div');
      item.className = 'impact-strip-item';
      item.innerHTML = '<i class="fas fa-map-marker-alt"></i><div><strong></strong><span></span></div>';
      item.querySelector('strong').textContent = c.name;
      item.querySelector('span').textContent = c.count + (c.count === 1 ? ' post' : ' posts');
      strip.appendChild(item);
    });
  }

  // 3) Compassion section: har 5 second mein nayi photos
  const slots = [...document.querySelectorAll('.gallery-item img[data-slide]')];
  const photos = posts.filter((p) => p.image && p.mediaType !== 'video').map((p) => p.image);
  if (!slots.length || !photos.length) return;
  let start = 0;
  const show = () => {
    slots.forEach((img, i) => {
      if (i >= photos.length) return;
      const url = photos[(start + i) % photos.length];
      const next = new Image();          // pehle load, phir badlo (flash na ho)
      next.onload = () => { img.src = url; img.style.visibility = 'visible'; };
      next.src = url;
    });
  };
  show();
  if (photos.length > 1) {
    setInterval(() => {
      // 4 se zyada photos ho to agla set, warna ek aage khisko
      start = (start + (photos.length > slots.length ? slots.length : 1)) % photos.length;
      show();
    }, 5000);
  }
})();
