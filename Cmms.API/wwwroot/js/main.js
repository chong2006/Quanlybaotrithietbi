// Chống chèn mã HTML khi hiển thị dữ liệu người dùng nhập
function safe(v) {
  return String(v || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function showToast(text, isError) {
  const t = document.createElement('div');
  t.className = 'toast' + (isError ? ' error' : ''); t.textContent = text;
  document.body.appendChild(t);
  setTimeout(function () { t.remove(); }, 2500);
}
// Tạo Sidebar và Header dùng chung. Mục chưa làm thì không có link.
function buildLayout() {
  const root = document.body.dataset.root;
  const menu = [['dashboard','gauge','Tổng quan','index.html'],['devices','gears','Thiết bị','pages/thiet-bi.html'],['requests','clipboard-list','Yêu cầu bảo trì','pages/yeu-cau-bao-tri.html'],['schedule','calendar-days','Lịch bảo trì','pages/lich-bao-tri.html'],['repairs','screwdriver-wrench','Sửa chữa','pages/sua-chua.html'],['staff','users','Nhân viên','pages/nhan-vien.html'],['materials','boxes-stacked','Vật tư','pages/vat-tu.html'],['reports','chart-column','Báo cáo','pages/bao-cao.html'],['settings','sliders','Cài đặt','pages/cai-dat.html']];
  const links = menu.map(function (m) {
    const icon = '<i class="fa-solid fa-' + m[1] + '"></i>' + m[2];
    if (!m[3]) return '<span title="Sẽ làm ở bước sau">' + icon + '</span>';
    const active = m[0] === document.body.dataset.page ? 'active' : '';
    return '<a class="' + active + '" href="' + root + m[3] + '">' + icon + '</a>';
  }).join('');
  document.body.insertAdjacentHTML('afterbegin', '<nav class="sidebar"><h2>' + safe(getSettings().company) + '</h2>' + links + '</nav><header><button class="btn light" id="menuBtn" aria-label="Mở menu"><i class="fa-solid fa-bars"></i></button><h1>' + document.body.dataset.title + '</h1></header>');
  document.getElementById('menuBtn').addEventListener('click', function () {
    document.querySelector('.sidebar').classList.toggle('open');
  });
}
initData();
buildLayout();
