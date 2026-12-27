// CHANGE: nayi file — app install ke liye. Kuch cache nahi karta, isliye purani file nahi dikhegi.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
