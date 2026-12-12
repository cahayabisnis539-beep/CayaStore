// ==========================================
// 1. KONFIGURASI & DATABASE
// ==========================================
const nomorWA = "6285137585128"; // Nomor WhatsApp admin toko
// Password tidak disimpan sebagai teks biasa, hanya hash PBKDF2-SHA256 (bukan kata sandinya).
// Untuk mengganti password: hitung ulang hash dengan SALT dan ITERASI yang sama, lalu tempel di HASH_ADMIN.
const SALT_ADMIN = "caya-store-v1";
const ITER_ADMIN = 150000;
const HASH_ADMIN = "2b8f1a07fa253e8eae936efb59c3fae5c862b49bddcf6929b75b028a5da8b9aa";

// --- PBKDF2-SHA256 cadangan (JavaScript murni) untuk halaman http:// yang tidak punya crypto.subtle ---
function pbkdf2Fallback(pw, saltStr, iter) {
    const enc = new TextEncoder();
    const primes = []; for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
    const frac = x => ((x - Math.floor(x)) * 4294967296) >>> 0;
    const K = primes.map(p => frac(Math.cbrt(p)));
    const H0 = new Uint32Array(primes.slice(0, 8).map(p => frac(Math.sqrt(p))));
    const w = new Uint32Array(64);
    function compress(st, blk) {
        w.set(blk);
        for (let i = 16; i < 64; i++) {
            const a = w[i - 15], b = w[i - 2];
            const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
            const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        let a = st[0], b = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], h = st[7];
        for (let i = 0; i < 64; i++) {
            const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
            const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
            const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
            const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
            h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
        }
        return new Uint32Array([st[0] + a, st[1] + b, st[2] + c, st[3] + d, st[4] + e, st[5] + f, st[6] + g, st[7] + h]);
    }
    const toBlock = (bytes, totalLen) => { // satu blok 64 byte dengan padding SHA-256
        const buf = new Uint8Array(64); buf.set(bytes); buf[bytes.length] = 0x80;
        const bits = totalLen * 8, dv = new DataView(buf.buffer);
        dv.setUint32(60, bits >>> 0); dv.setUint32(56, Math.floor(bits / 4294967296));
        const out = new Uint32Array(16); for (let i = 0; i < 16; i++) out[i] = dv.getUint32(i * 4);
        return out;
    };
    const wordsToBytes = ws => { const o = new Uint8Array(32), dv = new DataView(o.buffer); ws.forEach((x, i) => dv.setUint32(i * 4, x)); return o; };
    let key = enc.encode(pw);
    const sha = bytes => { // SHA-256 untuk panjang bebas (dipakai bila password > 64 byte)
        const len = bytes.length, total = ((len + 9 + 63) >> 6) << 6, buf = new Uint8Array(total);
        buf.set(bytes); buf[len] = 0x80;
        const dv = new DataView(buf.buffer), bits = len * 8;
        dv.setUint32(total - 4, bits >>> 0); dv.setUint32(total - 8, Math.floor(bits / 4294967296));
        let st = H0;
        for (let o = 0; o < total; o += 64) { const blk = new Uint32Array(16); for (let i = 0; i < 16; i++) blk[i] = dv.getUint32(o + i * 4); st = compress(st, blk); }
        return wordsToBytes(st);
    };
    if (key.length > 64) key = sha(key);
    const ip = new Uint8Array(64).fill(0x36), op = new Uint8Array(64).fill(0x5c);
    key.forEach((x, i) => { ip[i] ^= x; op[i] ^= x; });
    const toWords = b => { const o = new Uint32Array(16), dv = new DataView(b.buffer); for (let i = 0; i < 16; i++) o[i] = dv.getUint32(i * 4); return o; };
    const inner = compress(H0, toWords(ip)), outer = compress(H0, toWords(op));
    const hmac = msg => compress(outer, toBlock(wordsToBytes(compress(inner, toBlock(msg, 64 + msg.length))), 64 + 32));
    const saltBytes = enc.encode(saltStr), first = new Uint8Array(saltBytes.length + 4);
    first.set(saltBytes); first[first.length - 1] = 1;
    let u = hmac(first); const t = Uint32Array.from(u);
    for (let n = 1; n < iter; n++) {
        const inW = compress(inner, (() => { const blk = new Uint32Array(16); blk.set(u); blk[8] = 0x80000000; blk[15] = (64 + 32) * 8; return blk; })());
        const outW = (() => { const blk = new Uint32Array(16); blk.set(inW); blk[8] = 0x80000000; blk[15] = (64 + 32) * 8; return compress(outer, blk); })();
        u = outW; for (let i = 0; i < 8; i++) t[i] ^= u[i];
    }
    return Array.from(wordsToBytes(t)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(pw) {
    if (window.crypto && crypto.subtle) {
        try {
            const enc = new TextEncoder();
            const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
            const bits = await crypto.subtle.deriveBits(
                { name: 'PBKDF2', salt: enc.encode(SALT_ADMIN), iterations: ITER_ADMIN, hash: 'SHA-256' },
                key, 256
            );
            return Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (e) { /* lanjut ke cadangan */ }
    }
    return pbkdf2Fallback(pw, SALT_ADMIN, ITER_ADMIN);
}

const produkDefault = [
    { nama: "16656131131", harga: 2000, katalog: "INDO 2K" },
    { nama: "16657777478", harga: 2000, katalog: "INDO 2K" },
    { nama: "16654101111", harga: 3000, katalog: "INDO 3K" },
    { nama: "16815933333", harga: 3000, katalog: "INDO 3K" }
];

let daftarProduk = JSON.parse(localStorage.getItem('cayaProduk')) || produkDefault;
let isAdminLoggedIn = false;

// ==========================================
// 2. INISIALISASI LIBRARY (GSAP, LENIS, LUCIDE, 3D)
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    // A. Lucide Icons
    lucide.createIcons();

    // B. Lenis Smooth Scroll
    const lenis = new Lenis({ duration: 1.2, smooth: true });
    function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);

    // C. GSAP Animasi Teks Hero
    gsap.from(".gsap-title", { y: 50, opacity: 0, duration: 1, delay: 0.2 });
    gsap.from(".gsap-text", { y: 30, opacity: 0, duration: 1, delay: 0.5 });

    // D. Three.js Logo 3D Berputar
    initThreeJS();
});

// ==========================================
// 3. THREE.JS LOGO
// ==========================================
function initThreeJS() {
    const canvas = document.getElementById('logo-3d');
    if(!canvas) return;
    
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setSize(40, 40);

    const geometry = new THREE.IcosahedronGeometry(1.5, 0);
    const material = new THREE.MeshStandardMaterial({ 
        color: 0x1677FF, // Biru
        wireframe: true, 
        transparent: true,
        opacity: 0.8
    });
    const crystal = new THREE.Mesh(geometry, material);
    scene.add(crystal);
    
    scene.add(new THREE.AmbientLight(0xffffff, 1));
    camera.position.z = 3;

    function animate3D() {
        requestAnimationFrame(animate3D);
        crystal.rotation.x += 0.01;
        crystal.rotation.y += 0.015;
        renderer.render(scene, camera);
    }
    animate3D();
}

// ==========================================
// 4. NAVIGASI TAB
// ==========================================
window.switchTab = function(pageId, btnElement) {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');
    
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
    if(btnElement) btnElement.classList.add('active');
}

// ==========================================
// 5. RENDER PRODUK (SWIPER)
// ==========================================
const productList = document.getElementById('product-list');

function escHtml(t) {
    return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderProduk() {
    productList.innerHTML = ''; 
    
    const searchEl = document.getElementById('search-input');
    const searchQuery = searchEl ? searchEl.value.toLowerCase() : '';

    let produkTampil = daftarProduk.filter(produk => {
        return produk.nama.toLowerCase().includes(searchQuery);
    });

    if (produkTampil.length === 0) {
        productList.innerHTML = `<p class="uid-empty">UID Kosong</p>`;
        return;
    }

    produkTampil.forEach((produk) => {
        const hargaAngka = new Intl.NumberFormat('id-ID').format(produk.harga);
        const labelKategori = produk.katalog.split(' ')[0] || "INDO";
        const badgeHarga = produk.katalog.split(' ')[1] || (produk.harga / 1000) + "K";

        const tombolHapus = isAdminLoggedIn 
            ? `<button onclick="hapusProdukAdmin('${produk.nama}')" style="background:#FF4D4D; color:white; border:2px solid #000; padding:8px 10px; border-radius:8px; font-size:0.7rem; margin-top:8px;">Hapus</button>` 
            : '';

        // Kotak UID (grid 2 kolom)
        const slide = document.createElement('div');
        slide.className = 'uid-item';
        slide.innerHTML = `
            <div class="card-pidz motion-card">
                <div class="card-top">
                    <span class="badge-kategori">${labelKategori}</span>
                    <span class="badge-harga">${badgeHarga}</span>
                </div>
                <div class="uid-box">
                    <span class="uid-label">NOMOR UID</span>
                    <h3 class="uid-number">${produk.nama}</h3>
                </div>
                <div class="price-box">
                    <span class="price-label">Harga</span>
                    <span class="price-value">RP ${hargaAngka}</span>
                </div>
                ${produk.deskripsi ? `<p class="uid-desc">${escHtml(produk.deskripsi)}</p>` : ''}
                <div class="card-bottom">
                    <button class="btn-buy-pidz" onclick="beliLangsungWA('${produk.nama}', ${produk.harga})">BELI</button>
                    ${tombolHapus}
                </div>
            </div>
        `;
        productList.appendChild(slide);
    });

}

// ==========================================
// 6. BELI LANGSUNG WHATSAPP (SWEETALERT)
// ==========================================
window.beliLangsungWA = function(namaProduk, hargaProduk) {
    Swal.fire({
        title: 'Konfirmasi Pembelian',
        text: `Beli UID ${namaProduk} seharga Rp ${hargaProduk}?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#1677FF',
        cancelButtonColor: '#d33',
        confirmButtonText: 'Ya, Beli!',
        cancelButtonText: 'Batal'
    }).then((result) => {
        if (result.isConfirmed) {
            const formatHarga = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(hargaProduk);
            const pesan = `Halo Admin CAYA Store,%0A%0ASaya ingin membeli UID ini:%0A*Nama:* ${namaProduk}%0A*Harga:* ${formatHarga}`;
            window.open(`https://wa.me/${nomorWA}?text=${pesan}`, '_blank');
            Swal.fire('Berhasil!', 'Anda sedang diarahkan ke WhatsApp.', 'success');
        }
    });
}

// 7. Admin dipindah ke halaman terpisah (admin.html).

// ==========================================
// 8. INISIALISASI AWAL
// ==========================================
renderProduk();