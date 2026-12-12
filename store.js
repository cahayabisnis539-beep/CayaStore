// CAYA STORE - navigasi halaman (Beranda, Tentang, Kontak, Profil) dan menu seluler.
// Katalog, keranjang, tools, dan islami sudah dihapus; Devloy dibuka sebagai halaman terpisah (devloy.html).
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var icons = function () { try { if (window.lucide) lucide.createIcons(); } catch (e) {} };
  var PAGES = { '': ['page-home', 'home'], tentang: ['page-tentang', 'tentang'], kontak: ['page-kontak', 'kontak'], profil: ['page-profile', 'profil'] };

  function route(keepScroll) {
    var a = location.hash.replace(/^#\/?/, '').split('/')[0] || '';
    var p = PAGES[a] || PAGES[''];
    if (typeof window.switchTab === 'function') window.switchTab(p[0], null);
    $$('[data-nav]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-nav') === p[1]); });
    $$('.top-nav a').forEach(function (l) { l.classList.toggle('active', l.getAttribute('data-k') === p[1]); });
    var mm = $('#mobile-menu'); if (mm) mm.classList.remove('open');
    if (!keepScroll) window.scrollTo(0, 0);
    icons();
  }

  document.addEventListener('click', function (e) {
    var t = e.target, el;
    if ((el = t.closest('[data-go]'))) { if (!el.disabled) location.hash = el.getAttribute('data-go'); return; }
    if (t.closest('#menu-btn')) { var mm = $('#mobile-menu'); if (mm) mm.classList.toggle('open'); return; }
    if (t.closest('#promo-go')) {
      e.preventDefault();
      var tgt = $('#katalog-section'); if (tgt) tgt.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  window.addEventListener('hashchange', function () { route(false); });

  function reveal() {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    $$('.feature-card, .section-title, .promo, .info-card, .contact-grid a, .profile-card').forEach(function (el, i) {
      el.classList.add('rv'); el.style.transitionDelay = (i % 3) * 90 + 'ms'; io.observe(el);
    });
  }
  function init() {
    reveal();
    if (window.DEVLOY_URL) $$('[data-devloy]').forEach(function (a) { a.href = window.DEVLOY_URL; });
    var a = $('#kontak-wa'); if (a && typeof nomorWA !== 'undefined') a.href = 'https://wa.me/' + nomorWA;
    route(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
