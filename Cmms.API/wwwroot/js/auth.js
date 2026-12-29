// Chặn trang khi chưa đăng nhập. Không dùng $ để tránh đụng code cũ.
(function () {
  const loginUrl = new URL('../login.html', document.currentScript.src).href;
  const auth = JSON.parse(sessionStorage.getItem('cmms_auth') || 'null');
  if (!auth) { location.replace(loginUrl); return; }
  document.addEventListener('DOMContentLoaded', function () {
    const b = document.createElement('button');
    b.textContent = auth.fullName + ' (' + auth.role + ') - Đăng xuất';
    b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:999;padding:8px 12px;cursor:pointer';
    b.onclick = function () { sessionStorage.removeItem('cmms_auth'); location.replace(loginUrl); };
    document.body.appendChild(b);
  });
})();
