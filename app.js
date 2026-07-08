/**
 * Sistem Informasi Cuci Motor Wirotama.
 * Data disimpan lewat localStorage browser milikmu sendiri (per-browser).
 * File ini SATU FILE (HTML+CSS+JS digabung) supaya tidak ada masalah
 * path folder css/ atau js/ saat dibuka lewat Live Server ataupun
 * langsung double-click.
 *
 * Sesuai LKM 1 & LKM 2 Cuci Motor Wirotama:
 * - Usaha: Cuci Motor Wirotama, owner Putu Edy, 3 karyawan (merangkap kasir).
 * - Layanan: Cuci Salju, Cuci Biasa, Semir Ban.
 * - Komisi karyawan: Rp5.000/motor.
 * - Role sistem: hanya Karyawan & Owner (tanpa Admin terpisah).
 * - Fitur Karyawan: input transaksi, riwayat transaksi.
 * - Fitur Owner: laporan keuangan, riwayat transaksi, master data (layanan & karyawan).
 *
 * CATATAN: data karyawan & owner sengaja KOSONG di awal (bukan data contoh).
 * Siapa pun yang membuka web ini untuk pertama kali WAJIB mendaftar (Daftar)
 * dulu lewat halaman Login, baru bisa Masuk.
 */

const STORAGE_KEY = 'wirotama-db-v2';
const SESSION_KEY = 'wirotama-session-v2';
const KOMISI_PER_MOTOR = 5000;

let DB = null;
let session = null;          // { id, nama, role: 'owner' | 'karyawan' }
let selectedLayanan = null;
let authMode = 'masuk';      // 'masuk' | 'daftar'
let authRole = 'karyawan';   // 'karyawan' | 'owner'
let isSubmittingTrx = false;

const defaultDB = () => ({
  layanan: [
    { id: 'l1', nama: 'Cuci Salju', harga: 20000 },
    { id: 'l2', nama: 'Cuci Biasa', harga: 15000 },
    { id: 'l3', nama: 'Semir Ban',  harga: 5000 }
  ],
  users: [],
  transaksi: []
});

/* ---------------- util ---------------- */
function uid(){ return Math.random().toString(36).slice(2, 9); }
function rupiah(n){ return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
function todayStr(){ return new Date().toISOString().slice(0, 10); }
function timeStr(){ return new Date().toTimeString().slice(0, 5); }
function el(html){ const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

function toast(msg, isError){
  const host = document.getElementById('toastHost');
  const t = el('<div class="toast">' + msg + '</div>');
  if(isError) t.style.background = '#B4432C';
  host.appendChild(t);
  setTimeout(() => t.remove(), isError ? 5000 : 2400);
}

window.addEventListener('error', (e) => {
  toast('Terjadi kesalahan teknis: ' + (e.message || 'unknown error'), true);
});

function setContent(node){
  const c = document.getElementById('content');
  c.classList.remove('fade-in');
  c.innerHTML = '';
  c.appendChild(node);
  void c.offsetWidth;
  c.classList.add('fade-in');
}

/* ---------------- persistence ---------------- */
function loadDB(){
  const base = defaultDB();
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    DB = {
      layanan:   (parsed && Array.isArray(parsed.layanan))   ? parsed.layanan   : base.layanan,
      users:     (parsed && Array.isArray(parsed.users))     ? parsed.users     : base.users,
      transaksi: (parsed && Array.isArray(parsed.transaksi)) ? parsed.transaksi : base.transaksi,
    };
    if(!raw || !parsed){ saveDB(); }
  }catch(e){
    toast('Data tersimpan sebelumnya tidak terbaca, sistem direset ke kondisi awal.');
    DB = base;
    saveDB();
  }
}
function saveDB(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
  }catch(e){
    toast('Gagal menyimpan data (localStorage penuh/diblokir).', true);
  }
}
function restoreSession(){
  try{
    const raw = sessionStorage.getItem(SESSION_KEY);
    if(!raw) return null;
    const s = JSON.parse(raw);
    const stillExists = DB.users.find(u => u.id === s.id);
    return stillExists ? s : null;
  }catch(e){ return null; }
}
function persistSession(s){
  try{ sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); }catch(e){}
}
function clearSession(){
  try{ sessionStorage.removeItem(SESSION_KEY); }catch(e){}
}

/* =========================================================
   HALAMAN LOGIN / DAFTAR
   ========================================================= */
function renderAuthPage(){
  document.getElementById('whoBox').classList.add('hidden');
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('tabBar').innerHTML = '';

  const bg = el('<div class="auth-bg"></div>');
  const bubbleSpecs = [
    {left:'8%',  size:70, delay:'0s',  dur:'9s'},
    {left:'22%', size:34, delay:'2s',  dur:'7s'},
    {left:'40%', size:50, delay:'4s',  dur:'10s'},
    {left:'62%', size:26, delay:'1s',  dur:'6.5s'},
    {left:'78%', size:60, delay:'3s',  dur:'11s'},
    {left:'90%', size:38, delay:'5s',  dur:'8s'},
  ];
  bubbleSpecs.forEach(b=>{
    const bub = el('<div class="bubble"></div>');
    bub.style.left = b.left;
    bub.style.bottom = '-80px';
    bub.style.width = b.size + 'px';
    bub.style.height = b.size + 'px';
    bub.style.animationDelay = b.delay;
    bub.style.animationDuration = b.dur;
    bg.appendChild(bub);
  });

  const card = el(
    '<div class="auth-card">' +
      '<div class="auth-logo">' +
        '<svg class="drop-big" viewBox="0 0 24 24" fill="none"><path d="M12 2C12 2 5 11.5 5 15.5C5 19.6 8.4 23 12 23C15.6 23 19 19.6 19 15.5C19 11.5 12 2 12 2Z" fill="#0E6E68" stroke="#7FD1C9" stroke-width="0.6"/></svg>' +
      '</div>' +
      '<h2>Cuci Motor Wirotama</h2>' +
      '<p class="sub">Sistem Pencatatan &amp; Laporan Usaha</p>' +
      '<div class="seg">' +
        '<button type="button" id="segMasuk" class="active">Masuk</button>' +
        '<button type="button" id="segDaftar">Daftar Akun</button>' +
      '</div>' +
      '<div class="role-chip-row">' +
        '<div class="role-chip active" id="chipKaryawan"><span class="ico">&#129502;</span>Karyawan</div>' +
        '<div class="role-chip" id="chipOwner"><span class="ico">&#129534;</span>Owner</div>' +
      '</div>' +
      '<div id="quickLoginZone"></div>' +
      '<div id="authFields"></div>' +
      '<div class="field-msg" id="authMsg"></div>' +
      '<button class="auth-submit" id="authSubmit">Masuk</button>' +
      '<div class="auth-switch" id="authSwitch">Belum punya akun? <a id="goDaftar">Daftar di sini</a></div>' +
    '</div>'
  );
  bg.appendChild(card);
  setContent(bg);

  document.getElementById('segMasuk').onclick = () => { authMode = 'masuk'; renderAuthPage(); };
  document.getElementById('segDaftar').onclick = () => { authMode = 'daftar'; renderAuthPage(); };
  document.getElementById('goDaftar').onclick = () => { authMode = authMode === 'masuk' ? 'daftar' : 'masuk'; renderAuthPage(); };
  document.getElementById('chipKaryawan').onclick = () => { authRole = 'karyawan'; renderAuthPage(); };
  document.getElementById('chipOwner').onclick = () => { authRole = 'owner'; renderAuthPage(); };

  if(authMode === 'daftar'){
    document.getElementById('segDaftar').classList.add('active');
    document.getElementById('segMasuk').classList.remove('active');
    document.getElementById('authSubmit').textContent = 'Daftar Sekarang';
    document.getElementById('authSwitch').innerHTML = 'Sudah punya akun? <a id="goDaftar2">Masuk di sini</a>';
    document.getElementById('goDaftar2').onclick = () => { authMode = 'masuk'; renderAuthPage(); };
  }
  if(authRole === 'owner'){
    document.getElementById('chipOwner').classList.add('active');
    document.getElementById('chipKaryawan').classList.remove('active');
  }

  // ----- Login Cepat (khusus Karyawan) -----
  // Karyawan yang sudah pernah daftar bisa masuk sekali klik tanpa
  // mengetik ulang username & password.
  const quickZone = document.getElementById('quickLoginZone');
  quickZone.innerHTML = '';
  if(authMode === 'masuk' && authRole === 'karyawan'){
    const karyawanList = DB.users.filter(u => u.role === 'karyawan');
    if(karyawanList.length > 0){
      const btns = karyawanList.map(k =>
        '<button type="button" class="quick-login-btn" data-id="' + k.id + '">&#129502; ' + k.nama + '</button>'
      ).join('');
      quickZone.innerHTML =
        '<div class="quick-login-box">' +
          '<div class="quick-login-title">&#9889; Login Cepat</div>' +
          '<div class="quick-login-list">' + btns + '</div>' +
          '<div class="quick-login-divider">atau masuk manual dengan username &amp; password</div>' +
        '</div>';
      quickZone.querySelectorAll('.quick-login-btn').forEach(btn => {
        btn.onclick = () => quickLoginKaryawan(btn.dataset.id);
      });
    }
  }

  const fieldsWrap = document.getElementById('authFields');
  if(authMode === 'daftar'){
    fieldsWrap.innerHTML =
      '<label>Nama Lengkap</label>' +
      '<input type="text" id="fNamaLengkap" placeholder="mis. Ocep Sina">' +
      '<label>Username</label>' +
      '<input type="text" id="fUsername" placeholder="mis. ocep01">' +
      '<label>Password</label>' +
      '<input type="password" id="fPassword" placeholder="minimal 4 karakter">' +
      '<label>Konfirmasi Password</label>' +
      '<input type="password" id="fPassword2" placeholder="ulangi password">';
  }else{
    fieldsWrap.innerHTML =
      '<label>Username</label>' +
      '<input type="text" id="fUsername" placeholder="username kamu">' +
      '<label>Password</label>' +
      '<input type="password" id="fPassword" placeholder="password kamu">';
  }

  document.getElementById('authSubmit').onclick = () => {
    authMode === 'daftar' ? doRegister() : doLogin();
  };
  fieldsWrap.querySelectorAll('input').forEach(inp=>{
    inp.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') document.getElementById('authSubmit').click(); });
  });
}

function showAuthMsg(msg, ok){
  const box = document.getElementById('authMsg');
  box.textContent = msg;
  box.className = 'field-msg ' + (ok ? 'ok' : 'error');
}

function doRegister(){
  const nama = document.getElementById('fNamaLengkap').value.trim();
  const username = document.getElementById('fUsername').value.trim().toLowerCase();
  const pass = document.getElementById('fPassword').value;
  const pass2 = document.getElementById('fPassword2').value;

  if(!nama || !username || !pass || !pass2){ showAuthMsg('Semua kolom wajib diisi.', false); return; }
  if(pass.length < 4){ showAuthMsg('Password minimal 4 karakter.', false); return; }
  if(pass !== pass2){ showAuthMsg('Konfirmasi password tidak sama.', false); return; }
  if(DB.users.some(u => u.username === username)){ showAuthMsg('Username sudah dipakai, coba username lain.', false); return; }

  const newUser = { id: uid(), nama, username, password: pass, role: authRole };
  DB.users.push(newUser);
  saveDB();

  session = { id: newUser.id, nama: newUser.nama, role: newUser.role };
  persistSession(session);
  toast('Pendaftaran berhasil! Selamat datang, ' + newUser.nama);
  renderApp();
}

function doLogin(){
  const username = document.getElementById('fUsername').value.trim().toLowerCase();
  const pass = document.getElementById('fPassword').value;

  if(!username || !pass){ showAuthMsg('Username dan password wajib diisi.', false); return; }
  const found = DB.users.find(u => u.username === username && u.password === pass && u.role === authRole);
  if(!found){
    const existsOtherRole = DB.users.find(u => u.username === username && u.password === pass);
    if(existsOtherRole){
      showAuthMsg('Akun ini terdaftar sebagai ' + (existsOtherRole.role === 'owner' ? 'Owner' : 'Karyawan') + '. Pilih peran yang sesuai.', false);
    }else{
      showAuthMsg('Username atau password salah.', false);
    }
    return;
  }
  session = { id: found.id, nama: found.nama, role: found.role };
  persistSession(session);
  renderApp();
}

// Login sekali klik untuk karyawan yang sudah terdaftar.
function quickLoginKaryawan(userId){
  const found = DB.users.find(u => u.id === userId && u.role === 'karyawan');
  if(!found){ toast('Akun tidak ditemukan, coba muat ulang halaman.', true); return; }
  session = { id: found.id, nama: found.nama, role: found.role };
  persistSession(session);
  toast('Masuk sebagai ' + found.nama);
  renderApp();
}

function logout(){
  session = null;
  selectedLayanan = null;
  clearSession();
  authMode = 'masuk';
  authRole = 'karyawan';
  renderAuthPage();
}

/* =========================================================
   APP SHELL
   ========================================================= */
function renderApp(){
  document.getElementById('whoBox').classList.remove('hidden');
  document.getElementById('whoName').textContent = session.nama;
  document.getElementById('whoRole').textContent = session.role === 'owner' ? 'Owner' : 'Karyawan';

  const tabBar = document.getElementById('tabBar');
  tabBar.classList.remove('hidden');
  tabBar.innerHTML = '';
  const tabs = session.role === 'owner'
    ? [['laporan', 'Laporan Keuangan'], ['riwayat', 'Riwayat Transaksi'], ['master', 'Master Data']]
    : [['input', 'Input Transaksi'], ['riwayat', 'Riwayat Transaksi']];
  const active = tabs[0][0];
  tabs.forEach(([key, label]) => {
    const b = el('<button class="tab ' + (key === active ? 'active' : '') + '" data-key="' + key + '">' + label + '</button>');
    b.onclick = () => {
      [...tabBar.children].forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      renderTab(key);
    };
    tabBar.appendChild(b);
  });
  renderTab(active);
}

function renderTab(key){
  selectedLayanan = null;
  if(key === 'input') return renderInputTransaksi();
  if(key === 'riwayat') return renderRiwayat();
  if(key === 'laporan') return renderLaporan();
  if(key === 'master') return renderMaster();
}

/* =========================================================
   INPUT TRANSAKSI (Karyawan)
   ========================================================= */
function renderInputTransaksi(){
  isSubmittingTrx = false;
  const wrap = el(
    '<div>' +
    '<div class="card">' +
      '<h3><span class="n">1</span>Data Pelanggan</h3>' +
      '<div class="row2">' +
        '<div><label>Nama Pelanggan</label><input type="text" id="fNama" placeholder="mis. Budi" list="platList"></div>' +
        '<div><label>Plat Motor</label><input type="text" id="fPlat" placeholder="mis. DR 1234 AB" list="platList" style="text-transform:uppercase"></div>' +
      '</div>' +
      '<datalist id="platList"></datalist>' +
      '<div class="datalist-hint">Ketik plat yang sudah pernah tercatat untuk mengisi otomatis nama pelanggan.</div>' +
      '<h3><span class="n">2</span>Pilih Layanan</h3>' +
      '<div class="svc-grid" id="svcGrid"></div>' +
      '<h3><span class="n">3</span>Ringkasan</h3>' +
      '<div class="total-box" id="totalBox"><span class="lbl">Total Bayar</span><span class="val" id="totalVal">Rp 0</span></div>' +
      '<button class="btn-primary" id="btnSave" disabled>Simpan &amp; Buat Struk</button>' +
    '</div>' +
    '<div class="hidden" id="successZone"></div>' +
    '<div class="card hidden" id="receiptCard">' +
      '<h3><span class="n">&#129534;</span>Struk Transaksi</h3>' +
      '<div class="receipt" id="receiptBody"></div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;">' +
        '<button class="btn-sec" id="btnPrint">&#128424; Cetak Struk</button>' +
        '<button class="btn-sec" id="btnNew">+ Transaksi Baru</button>' +
      '</div>' +
    '</div>' +
    '</div>'
  );
  setContent(wrap);

  const platList = document.getElementById('platList');
  const seenPlat = new Map();
  DB.transaksi.forEach(t => seenPlat.set(t.plat, t.pelanggan));
  seenPlat.forEach((nama, plat) => platList.appendChild(el('<option value="' + plat + '">')));

  document.getElementById('fPlat').addEventListener('input', (e) => {
    const v = e.target.value.trim().toUpperCase();
    if(seenPlat.has(v) && !document.getElementById('fNama').value){
      document.getElementById('fNama').value = seenPlat.get(v);
    }
    checkReady();
  });
  document.getElementById('fNama').addEventListener('input', checkReady);

  const grid = document.getElementById('svcGrid');
  grid.innerHTML = '';
  if(!DB.layanan || DB.layanan.length === 0){
    grid.appendChild(el('<div class="svc-empty">Belum ada jenis layanan. Minta Owner menambahkannya di menu Master Data.</div>'));
  }else{
    DB.layanan.forEach(l => {
      const b = el('<div class="svc" data-id="' + l.id + '"><div class="nm">' + l.nama + '</div><div class="pr">' + rupiah(l.harga) + '</div></div>');
      b.onclick = () => {
        selectedLayanan = l;
        [...grid.children].forEach(x => x.classList.remove('sel'));
        b.classList.add('sel');
        document.getElementById('totalVal').textContent = rupiah(l.harga);
        document.getElementById('totalBox').classList.add('has-value');
        checkReady();
      };
      grid.appendChild(b);
    });
  }

  function checkReady(){
    const plat = document.getElementById('fPlat').value.trim();
    const ready = !!selectedLayanan && plat !== '';
    document.getElementById('btnSave').disabled = !ready;
  }

  document.getElementById('btnSave').onclick = handleSaveTransaksi;
}

function handleSaveTransaksi(){
  if(isSubmittingTrx) return;
  if(!selectedLayanan) return;

  const btn = document.getElementById('btnSave');
  const platInput = document.getElementById('fPlat');
  const plat = platInput.value.trim().toUpperCase();
  if(!plat){ return; }

  isSubmittingTrx = true;
  btn.disabled = true;
  const originalLabel = btn.innerHTML;
  btn.innerHTML = '<span class="spinner"></span> Menyimpan...';

  const nama = document.getElementById('fNama').value.trim() || 'Pelanggan';
  const trx = {
    id: uid(),
    tanggal: todayStr(),
    jam: timeStr(),
    pelanggan: nama,
    plat: plat,
    layananId: selectedLayanan.id,
    layananNama: selectedLayanan.nama,
    harga: selectedLayanan.harga,
    komisi: KOMISI_PER_MOTOR,
    userId: session.id,
    userNama: session.nama,
    status: 'Lunas'
  };

  DB.transaksi.unshift(trx);
  saveDB();

  const successZone = document.getElementById('successZone');
  successZone.classList.remove('hidden');
  successZone.innerHTML =
    '<div class="success-banner">' +
      '<div class="success-check">&#10003;</div>' +
      '<div class="txt"><b>Transaksi berhasil disimpan!</b><span>' + trx.layananNama + ' &bull; ' + trx.plat + ' &bull; ' + rupiah(trx.harga) + '</span></div>' +
    '</div>';

  const receiptCard = document.getElementById('receiptCard');
  receiptCard.classList.remove('hidden');
  document.getElementById('receiptBody').innerHTML =
    '<div class="rh"><b>Cuci Motor Wirotama</b><br><span>' + trx.tanggal + ' ' + trx.jam + ' WITA</span></div>' +
    '<div class="rline"><span>Pelanggan</span><span>' + trx.pelanggan + '</span></div>' +
    '<div class="rline"><span>Plat Motor</span><span>' + trx.plat + '</span></div>' +
    '<div class="rline"><span>Layanan</span><span>' + trx.layananNama + '</span></div>' +
    '<div class="rline"><span>Kasir</span><span>' + trx.userNama + '</span></div>' +
    '<div class="rline total"><span>Total</span><span>' + rupiah(trx.harga) + '</span></div>';

  btn.innerHTML = originalLabel;
  document.getElementById('btnPrint').onclick = () => window.print();
  document.getElementById('btnNew').onclick = () => { isSubmittingTrx = false; renderInputTransaksi(); };
  receiptCard.scrollIntoView({ behavior: 'smooth' });
  toast('Transaksi tersimpan');
}

/* =========================================================
   RIWAYAT TRANSAKSI (Karyawan & Owner)
   ========================================================= */
function renderRiwayat(){
  const wrap = el(
    '<div class="card">' +
      '<h3><span class="n">&#8801;</span>Riwayat Transaksi</h3>' +
      '<div class="filter-bar">' +
        '<div><label>Dari Tanggal</label><input type="date" id="fFrom"></div>' +
        '<div><label>Sampai Tanggal</label><input type="date" id="fTo"></div>' +
        '<div><label>Cari Plat/Nama</label><input type="text" id="fSearch" placeholder="cari..."></div>' +
      '</div>' +
      '<div id="tblWrap"></div>' +
    '</div>'
  );
  setContent(wrap);

  const canDelete = session.role === 'owner';
  const tblWrap = document.getElementById('tblWrap');

  function draw(){
    const from = document.getElementById('fFrom').value;
    const toV = document.getElementById('fTo').value;
    const q = document.getElementById('fSearch').value.trim().toLowerCase();
    let rows = DB.transaksi.slice();
    if(session.role === 'karyawan') rows = rows.filter(t => t.userId === session.id);
    if(from) rows = rows.filter(t => t.tanggal >= from);
    if(toV) rows = rows.filter(t => t.tanggal <= toV);
    if(q) rows = rows.filter(t => t.plat.toLowerCase().includes(q) || t.pelanggan.toLowerCase().includes(q));

    if(rows.length === 0){
      tblWrap.innerHTML = '<div class="empty">Belum ada transaksi yang cocok.</div>';
      return;
    }
    tblWrap.innerHTML =
      '<table><thead><tr><th>Tanggal</th><th>Pelanggan</th><th>Plat</th><th>Layanan</th><th>Total</th><th>Kasir</th><th>Status</th>' + (canDelete ? '<th></th>' : '') + '</tr></thead><tbody>' +
      rows.map(t =>
        '<tr data-row-id="' + t.id + '"><td>' + t.tanggal + ' ' + t.jam + '</td><td>' + t.pelanggan + '</td><td>' + t.plat + '</td><td>' + t.layananNama + '</td><td>' + rupiah(t.harga) + '</td><td>' + t.userNama + '</td><td><span class="pill ok">' + t.status + '</span></td>' +
        (canDelete ? '<td><button type="button" class="del-x" data-id="' + t.id + '" title="Hapus transaksi ini">&#10005;</button></td>' : '') +
        '</tr>'
      ).join('') +
      '</tbody></table>';
  }

  // Event delegation: satu listener terpasang sekali di tblWrap, jadi tombol
  // hapus tetap berfungsi walau tabelnya berkali-kali di-render ulang
  // (misal setelah filter tanggal/pencarian diubah).
  if(canDelete){
    tblWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.del-x');
      if(!btn) return;
      const id = btn.dataset.id;
      const t = DB.transaksi.find(x => x.id === id);
      const ok = confirm('Hapus riwayat transaksi ' + (t ? t.plat + ' - ' + t.layananNama : '') + '?\nTindakan ini tidak bisa dibatalkan.');
      if(!ok) return;
      DB.transaksi = DB.transaksi.filter(x => x.id !== id);
      saveDB();
      toast('Riwayat transaksi dihapus');
      draw();
    });
  }

  ['fFrom', 'fTo', 'fSearch'].forEach(id => document.getElementById(id).addEventListener('input', draw));
  draw();
}

/* =========================================================
   LAPORAN KEUANGAN (Owner)
   ========================================================= */
function renderLaporan(){
  const wrap = el(
    '<div>' +
      '<div class="filter-bar">' +
        '<div><label>Dari Tanggal</label><input type="date" id="lFrom"></div>' +
        '<div><label>Sampai Tanggal</label><input type="date" id="lTo"></div>' +
      '</div>' +
      '<button class="btn-sec" id="btnResetTrx" style="margin-bottom:12px;width:100%;">&#128260; Reset Data Transaksi (Mulai dari 0)</button>' +
      '<div class="stat-grid" id="statGrid"></div>' +
      '<div class="card"><h3><span class="n">&#128200;</span>Pemasukan 7 Hari Terakhir</h3><div id="barChart"></div></div>' +
      '<div class="card"><h3><span class="n">&#128176;</span>Rekap Gaji Karyawan</h3><div id="gajiTbl"></div></div>' +
    '</div>'
  );
  setContent(wrap);

  const to = todayStr();
  const fromD = new Date(); fromD.setDate(fromD.getDate() - 6);
  document.getElementById('lFrom').value = fromD.toISOString().slice(0, 10);
  document.getElementById('lTo').value = to;

  // Reset data transaksi: supaya Total Pemasukan & Motor Dicuci kembali
  // ke 0 sebelum demo/pemakaian sesungguhnya. Data layanan & akun
  // karyawan/owner TIDAK ikut terhapus.
  document.getElementById('btnResetTrx').onclick = () => {
    const ok = confirm('Hapus SEMUA riwayat transaksi?\n\nTotal Pemasukan dan Motor Dicuci akan kembali ke 0. Data layanan dan akun karyawan/owner TIDAK akan terhapus.\n\nTindakan ini tidak bisa dibatalkan.');
    if(!ok) return;
    DB.transaksi = [];
    saveDB();
    toast('Data transaksi berhasil direset ke 0');
    draw();
  };

  function draw(){
    const from = document.getElementById('lFrom').value;
    const toV = document.getElementById('lTo').value;
    const rows = DB.transaksi.filter(t => t.tanggal >= from && t.tanggal <= toV);
    const totalMasuk = rows.reduce((s, t) => s + t.harga, 0);
    const totalMotor = rows.length;

    document.getElementById('statGrid').innerHTML =
      '<div class="stat"><div class="lbl">Total Pemasukan</div><div class="val">' + rupiah(totalMasuk) + '</div></div>' +
      '<div class="stat"><div class="lbl">Motor Dicuci</div><div class="val">' + totalMotor + '</div></div>';

    const days = [];
    for(let i = 6; i >= 0; i--){ const d = new Date(); d.setDate(d.getDate() - i); days.push(d.toISOString().slice(0, 10)); }
    const dayTotals = days.map(d => DB.transaksi.filter(t => t.tanggal === d).reduce((s, t) => s + t.harga, 0));
    const max = Math.max(...dayTotals, 1);
    document.getElementById('barChart').innerHTML = days.map((d, i) => {
      const label = d.slice(5).split('-').reverse().join('/');
      const pct = Math.round((dayTotals[i] / max) * 100);
      return '<div class="barrow"><span class="day">' + label + '</span><div class="track"><div class="fill" style="width:' + pct + '%"></div></div><span class="amt">' + rupiah(dayTotals[i]) + '</span></div>';
    }).join('');

    const karyawanList = DB.users.filter(u => u.role === 'karyawan');
    const gajiTbl = document.getElementById('gajiTbl');
    if(karyawanList.length === 0){
      gajiTbl.innerHTML = '<div class="empty">Belum ada karyawan yang terdaftar.</div>';
    }else{
      const summary = karyawanList.map(k => {
        const trxKaryawan = rows.filter(t => t.userId === k.id);
        const motor = trxKaryawan.length;
        const gaji = trxKaryawan.reduce((s, t) => s + t.komisi, 0);
        return { nama: k.nama, motor, gaji };
      }).sort((a, b) => b.gaji - a.gaji);

      gajiTbl.innerHTML =
        '<table><thead><tr><th>Nama Karyawan</th><th>Motor Dicuci</th><th>Total Gaji</th></tr></thead><tbody>' +
        summary.map(s => '<tr><td>' + s.nama + '</td><td>' + s.motor + '</td><td>' + rupiah(s.gaji) + '</td></tr>').join('') +
        '</tbody><tfoot><tr style="font-weight:700;"><td>Total</td><td>' + summary.reduce((s, x) => s + x.motor, 0) + '</td><td>' + rupiah(summary.reduce((s, x) => s + x.gaji, 0)) + '</td></tr></tfoot></table>';
    }
  }
  document.getElementById('lFrom').addEventListener('input', draw);
  document.getElementById('lTo').addEventListener('input', draw);
  draw();
}

/* =========================================================
   MASTER DATA (Owner)
   ========================================================= */
function renderMaster(){
  const wrap = el(
    '<div>' +
      '<div class="card">' +
        '<h3><span class="n">&#129522;</span>Jenis Layanan &amp; Harga</h3>' +
        '<div id="layananList"></div>' +
        '<div class="add-inline" style="margin-top:10px;">' +
          '<input type="text" id="newLayananNama" placeholder="Nama layanan">' +
          '<input type="text" id="newLayananHarga" placeholder="Harga" style="max-width:110px">' +
          '<button class="btn-sec" id="addLayanan">+ Tambah</button>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<h3><span class="n">&#129502;</span>Karyawan Terdaftar</h3>' +
        '<p style="font-size:11.5px;color:#5b6b6a;margin-top:-6px;">Karyawan baru mendaftar sendiri lewat halaman Login &gt; Daftar Akun. Daftar di bawah ini otomatis terisi begitu ada karyawan yang mendaftar.</p>' +
        '<div id="karyawanMgmt"></div>' +
      '</div>' +
    '</div>'
  );
  setContent(wrap);

  function drawLayanan(){
    const list = document.getElementById('layananList');
    list.innerHTML = DB.layanan.map(l =>
      '<div class="acc-list-item"><span>' + l.nama + ' &middot; ' + rupiah(l.harga) + '</span><button class="del-x" data-id="' + l.id + '">&#10005;</button></div>'
    ).join('') || '<div class="empty">Belum ada layanan.</div>';
    list.querySelectorAll('.del-x').forEach(b => {
      b.onclick = () => {
        DB.layanan = DB.layanan.filter(x => x.id !== b.dataset.id);
        saveDB(); drawLayanan(); toast('Layanan dihapus');
      };
    });
  }

  function drawKaryawan(){
    const box = document.getElementById('karyawanMgmt');
    const karyawanList = DB.users.filter(u => u.role === 'karyawan');
    if(karyawanList.length === 0){
      box.innerHTML = '<div class="empty">Belum ada karyawan yang mendaftar.</div>';
      return;
    }
    box.innerHTML = karyawanList.map(k =>
      '<div class="acc-list-item"><span>' + k.nama + ' <span class="un">@' + k.username + '</span></span><button class="del-x" data-id="' + k.id + '" title="Hapus akun karyawan ini">&#10005;</button></div>'
    ).join('');
    box.querySelectorAll('.del-x').forEach(b => {
      b.onclick = () => {
        const u = DB.users.find(x => x.id === b.dataset.id);
        const ok = confirm('Hapus akun karyawan "' + (u ? u.nama : '') + '"? Riwayat transaksinya tetap tersimpan, tapi karyawan ini tidak bisa login lagi.');
        if(!ok) return;
        DB.users = DB.users.filter(x => x.id !== b.dataset.id);
        saveDB(); drawKaryawan(); toast('Akun karyawan dihapus');
      };
    });
  }

  drawLayanan();
  drawKaryawan();

  document.getElementById('addLayanan').onclick = () => {
    const nama = document.getElementById('newLayananNama').value.trim();
    const harga = parseInt(document.getElementById('newLayananHarga').value, 10);
    if(!nama || !harga){ toast('Isi nama dan harga layanan.', true); return; }
    DB.layanan.push({ id: uid(), nama, harga });
    saveDB();
    document.getElementById('newLayananNama').value = '';
    document.getElementById('newLayananHarga').value = '';
    drawLayanan();
    toast('Layanan ditambahkan');
  };
}

/* =========================================================
   BOOT
   ========================================================= */
(function init(){
  document.getElementById('content').innerHTML = '<div class="loading-note">Memuat data...</div>';
  loadDB();
  const restored = restoreSession();
  if(restored){
    session = restored;
    renderApp();
  }else{
    renderAuthPage();
  }
})();
