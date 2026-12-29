function $(id) { return document.getElementById(id); }
const s = getSettings();
function cmmsKeys() { return Object.keys(localStorage).filter(function (k) { return k.startsWith('cmms_'); }); }
// Tách mỗi dòng thành một loại, bỏ ký tự đặc biệt và dòng trùng
function lines(id) {
  return $(id).value.split('\n').map(function (x) { return x.replace(/[<>"&]/g, '').trim(); })
    .filter(function (x, i, all) { return x && all.indexOf(x) === i; });
}
$('content').innerHTML = '<div class="box"><p>Hệ thống quản lý bảo trì CMMS. Dữ liệu lưu trên trình duyệt này.</p><div class="form"><label>Tên doanh nghiệp<input id="company"></label><label>Điện thoại<input id="phone"></label><label>Địa chỉ<input id="address"></label><span></span><label>Loại thiết bị (mỗi dòng một loại)<textarea id="deviceTypes" rows="6"></textarea></label><label>Loại bảo trì (mỗi dòng một loại)<textarea id="workTypes" rows="6"></textarea></label></div><button class="btn" id="save">Lưu cấu hình</button></div><br><div class="box"><h3>Dữ liệu</h3><div class="toolbar"><button class="btn" id="backup">Sao lưu JSON</button><label>Khôi phục từ file <input type="file" id="restore" accept=".json"></label><button class="btn light" id="reset">Khởi tạo lại dữ liệu mẫu</button></div></div>';
['company','phone','address'].forEach(function (k) { $(k).value = s[k]; });
['deviceTypes','workTypes'].forEach(function (k) { $(k).value = s[k].join('\n'); });
$('save').addEventListener('click', function () {
  const data = { company: $('company').value.trim(), phone: $('phone').value.trim(), address: $('address').value.trim(), deviceTypes: lines('deviceTypes'), workTypes: lines('workTypes') };
  if (!data.company || !data.deviceTypes.length || !data.workTypes.length) return showToast('Không được để trống tên và danh sách loại', true);
  // Không cho bỏ loại đang được sử dụng
  if (getData('cmms_devices').some(function (d) { return !data.deviceTypes.includes(d.type); })) return showToast('Có loại thiết bị đang dùng bị xóa', true);
  if (getData('cmms_maintenance').some(function (m) { return m.type && !data.workTypes.includes(m.type); })) return showToast('Có loại bảo trì đang dùng bị xóa', true);
  localStorage.setItem('cmms_settings', JSON.stringify(data));
  showToast('Đã lưu cấu hình');
});
$('backup').addEventListener('click', function () {
  const data = {};
  cmmsKeys().forEach(function (k) { data[k] = localStorage.getItem(k); });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = 'cmms-backup.json'; a.click();
});
$('restore').addEventListener('change', function () {
  const file = this.files[0]; if (!file) return;
  file.text().then(function (text) {
    try {
      // Kiểm tra toàn bộ file trước khi ghi đè
      if (text.includes('<')) throw new Error();
      const data = JSON.parse(text);
      if (!Array.isArray(JSON.parse(data.cmms_devices))) throw new Error();
      Object.keys(data).forEach(function (k) { if (!k.startsWith('cmms_')) throw new Error(); JSON.parse(data[k]); });
      if (!confirm('Ghi đè toàn bộ dữ liệu hiện tại?')) return;
      cmmsKeys().forEach(function (k) { localStorage.removeItem(k); });
      Object.keys(data).forEach(function (k) { localStorage.setItem(k, data[k]); });
      location.reload();
    } catch (e) { showToast('File sao lưu không hợp lệ', true); }
  });
});
$('reset').addEventListener('click', function () {
  if (!confirm('Xóa toàn bộ dữ liệu và tạo lại dữ liệu mẫu?')) return;
  cmmsKeys().forEach(function (k) { localStorage.removeItem(k); });
  location.reload();
});
