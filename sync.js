/* CAYA STORE - sinkronisasi produk antar perangkat lewat Google Apps Script.
   Isi SYNC_URL dengan URL Web App (berakhiran /exec). Kosong = sinkronisasi nonaktif. */
(function () {
  'use strict';
  var SYNC_URL = window.CAYA_SYNC_URL || '';
  if (!SYNC_URL) return;

  var KEY = 'cayaProduk', mute = false, timer = null;
  var asli = Storage.prototype.setItem;

  function terapkan(list) {
    mute = true;
    try {
      daftarProduk = list;
      asli.call(localStorage, KEY, JSON.stringify(list));
    } finally { mute = false; }
    if (typeof window.renderProduk === 'function') window.renderProduk();
  }

  function tarik() {
    return fetch(SYNC_URL, { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok && Array.isArray(d.produk) && d.produk.length) terapkan(d.produk);
      })
      .catch(function () { /* offline: pakai data lokal */ });
  }

  function dorong() {
    var kunci = '';
    try { kunci = sessionStorage.getItem('cayaSyncKey') || ''; } catch (e) {}
    var lanjut = function (k) {
      return fetch(SYNC_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // tanpa preflight
        body: JSON.stringify({ kunci: k, produk: daftarProduk })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) { Swal.fire({ icon: 'success', title: 'Tersinkron', text: 'Perubahan tampil di semua perangkat.', timer: 1500, showConfirmButton: false }); return; }
        try { sessionStorage.removeItem('cayaSyncKey'); } catch (e) {}
        Swal.fire('Sinkron gagal', (d && d.error) || 'Coba lagi.', 'error');
      }).catch(function () { Swal.fire('Sinkron gagal', 'Tidak bisa menghubungi server.', 'error'); });
    };
    if (kunci) return lanjut(kunci);
    return Swal.fire({ title: 'Kunci sinkronisasi', input: 'password', inputLabel: 'ADMIN_KEY dari Apps Script', showCancelButton: true })
      .then(function (r) {
        if (!r.isConfirmed || !r.value) return;
        try { sessionStorage.setItem('cayaSyncKey', r.value); } catch (e) {}
        return lanjut(r.value);
      });
  }

  // Setiap admin menyimpan/menghapus produk -> kirim ke server
  Storage.prototype.setItem = function (k, v) {
    asli.apply(this, arguments);
    if (this === localStorage && k === KEY && !mute) {
      clearTimeout(timer);
      timer = setTimeout(dorong, 600);
    }
  };

  tarik();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tarik(); });
})();
