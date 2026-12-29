const STATUSES = ['Đang hoạt động','Đang bảo trì','Đang sửa chữa','Ngừng hoạt động'];
const TYPES = getSettings().deviceTypes;
// Mỗi dòng: [tên thuộc tính, nhãn, kiểu ô nhập, bắt buộc]
const FIELDS = [['name','Tên thiết bị','text',true],['type','Loại thiết bị',TYPES,true],['brand','Thương hiệu','text'],['model','Model','text'],['serial','Số serial','text',true],['buyDate','Ngày mua','date',true],['useDate','Ngày đưa vào sử dụng','date'],['warranty','Ngày hết hạn bảo hành','date'],['location','Vị trí lắp đặt','text',true],['department','Bộ phận sử dụng','text'],['status','Trạng thái',STATUSES,true],['note','Mô tả','textarea']];
const PAGE_SIZE = 8;
let currentPage = 1;
function $(id) { return document.getElementById(id); }

function options(list, selected) {
  return list.map(function (x) { return '<option' + (x === selected ? ' selected' : '') + '>' + x + '</option>'; }).join('');
}
function findDevice(id) { return getData('cmms_devices').find(function (d) { return d.id === id; }); }

// Lọc, phân trang và hiển thị bảng
function renderTable() {
  const key = $('search').value.trim().toLowerCase();
  const list = getData('cmms_devices').filter(function (d) {
    return (d.id + ' ' + d.name + ' ' + d.serial).toLowerCase().includes(key)
      && (!$('fType').value || d.type === $('fType').value)
      && (!$('fStatus').value || d.status === $('fStatus').value);
  });
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (currentPage > pages) currentPage = pages;
  const start = (currentPage - 1) * PAGE_SIZE;
  $('rows').innerHTML = list.slice(start, start + PAGE_SIZE).map(function (d) {
    const color = ['green','orange','redt',''][STATUSES.indexOf(d.status)];
    return '<tr><td>' + d.id + '</td><td>' + safe(d.name) + '</td><td>' + safe(d.type) + '</td><td>' + safe(d.location) + '</td><td><span class="badge ' + color + '">' + d.status + '</span></td><td>' +
      [['view','eye','Xem'],['edit','pen','Sửa'],['del','trash','Xóa']].map(function (a) {
        return '<button class="btn light" data-act="' + a[0] + '" data-id="' + d.id + '" title="' + a[2] + '"><i class="fa-solid fa-' + a[1] + '"></i></button> ';
      }).join('') + '</td></tr>';
  }).join('') || '<tr><td colspan="6">Không tìm thấy thiết bị phù hợp.</td></tr>';
  let pager = '';
  for (let i = 1; i <= pages; i++) pager += '<button class="btn ' + (i === currentPage ? '' : 'light') + '" data-page="' + i + '">' + i + '</button>';
  $('pager').innerHTML = pager;
}
function openModal(html) {
  document.body.insertAdjacentHTML('beforeend', '<div class="modal" id="modal"><div class="box">' + html + '</div></div>');
  $('close').addEventListener('click', closeModal);
}
function closeModal() { $('modal').remove(); }

function viewDevice(id) {
  const d = findDevice(id);
  openModal('<h3>' + d.id + '</h3><div class="form">' + FIELDS.map(function (f) { return '<div><b>' + f[1] + '</b><br>' + (safe(d[f[0]]) || 'Chưa có') + '</div>'; }).join('') + '</div><button class="btn light" id="close">Đóng</button>');
}
// id rỗng nghĩa là thêm mới
function openForm(id) {
  const d = id ? findDevice(id) : {};
  const inputs = FIELDS.map(function (f) {
    const attr = ' name="' + f[0] + '"' + (f[3] ? ' required' : '');
    let input = '<input type="' + f[2] + '"' + attr + ' value="' + safe(d[f[0]]) + '">';
    if (Array.isArray(f[2])) input = '<select' + attr + '>' + options(f[2], d[f[0]]) + '</select>';
    if (f[2] === 'textarea') input = '<textarea' + attr + '>' + safe(d[f[0]]) + '</textarea>';
    return '<label class="' + (f[2] === 'textarea' ? 'full' : '') + '">' + f[1] + (f[3] ? ' *' : '') + input + '</label>';
  }).join('');
  openModal('<h3>' + (id ? 'Sửa thiết bị ' + id : 'Thêm thiết bị') + '</h3><form id="form"><div class="form">' + inputs + '</div><button class="btn">Lưu thiết bị</button> <button type="button" class="btn light" id="close">Hủy</button></form>');
  $('form').addEventListener('submit', function (e) { e.preventDefault(); saveDevice(id); });
}
// Mã mới = số lớn nhất đã từng dùng + 1, không dùng lại mã đã xóa
function lastNumber() {
  let max = Number(localStorage.getItem('cmms_last_device')) || 0;
  getData('cmms_devices').forEach(function (d) { max = Math.max(max, Number(d.id.slice(2))); });
  return max;
}
function saveDevice(id) {
  const list = getData('cmms_devices');
  const data = {};
  FIELDS.forEach(function (f) { data[f[0]] = $('form').elements[f[0]].value.trim(); });
  // Kiểm tra dữ liệu đầu vào
  if (FIELDS.some(function (f) { return f[3] && !data[f[0]]; })) return showToast('Vui lòng nhập đủ các ô có dấu *', true);
  if (list.some(function (d) { return d.id !== id && d.serial.toLowerCase() === data.serial.toLowerCase(); })) return showToast('Số serial đã tồn tại', true);
  if (data.useDate && data.useDate < data.buyDate) return showToast('Ngày sử dụng không được trước ngày mua', true);
  if (data.warranty && data.warranty < data.buyDate) return showToast('Hạn bảo hành không được trước ngày mua', true);
  if (id) {
    const i = list.findIndex(function (d) { return d.id === id; });
    data.id = id; list[i] = data;
  } else {
    data.id = 'TB' + String(lastNumber() + 1).padStart(3, '0'); list.push(data);
  }
  saveData('cmms_devices', list);
  addActivity((id ? 'Sửa thiết bị ' : 'Thêm thiết bị ') + data.id);
  closeModal(); renderTable(); showToast('Đã lưu thiết bị');
}
function deleteDevice(id) {
  // Ràng buộc: không xóa thiết bị đã có yêu cầu, lịch hoặc phiếu sửa chữa
  const used = ['cmms_requests','cmms_maintenance','cmms_repairs'].some(function (key) {
    return getData(key).some(function (x) { return x.deviceId === id; });
  });
  if (used) return showToast('Không thể xóa: thiết bị đang có dữ liệu liên quan', true);
  if (!confirm('Xóa thiết bị ' + id + '?')) return;
  localStorage.setItem('cmms_last_device', lastNumber()); // ghi nhớ mã lớn nhất
  saveData('cmms_devices', getData('cmms_devices').filter(function (d) { return d.id !== id; }));
  addActivity('Xóa thiết bị ' + id);
  renderTable(); showToast('Đã xóa thiết bị');
}

$('content').innerHTML = '<div class="box"><div class="toolbar"><input id="search" placeholder="Tìm mã, tên, serial"><select id="fType"><option value="">Tất cả loại</option>' + options(TYPES) + '</select><select id="fStatus"><option value="">Tất cả trạng thái</option>' + options(STATUSES) + '</select><button class="btn" id="add">Thêm thiết bị</button></div><div class="scroll"><table><thead><tr><th>Mã</th><th>Tên thiết bị</th><th>Loại</th><th>Vị trí</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody id="rows"></tbody></table></div><div class="pager" id="pager"></div></div>';
['search','fType','fStatus'].forEach(function (id) {
  $(id).addEventListener('input', function () { currentPage = 1; renderTable(); });
});
$('add').addEventListener('click', function () { openForm(); });
$('rows').addEventListener('click', function (e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act === 'view') viewDevice(b.dataset.id);
  if (b.dataset.act === 'edit') openForm(b.dataset.id);
  if (b.dataset.act === 'del') deleteDevice(b.dataset.id);
});
$('pager').addEventListener('click', function (e) {
  if (e.target.dataset.page) { currentPage = Number(e.target.dataset.page); renderTable(); }
});
renderTable();
