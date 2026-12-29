// Phần dùng chung cho 3 trang: bảng, tìm kiếm, lọc, phân trang, biểu mẫu
function $(id) { return document.getElementById(id); }
let page = 1, config;

// Bổ sung nhân viên, vật tư mẫu nếu chưa có
if (!getData('cmms_employees').length) saveData('cmms_employees', [{id:'NV001',name:'Nguyễn Văn An'},{id:'NV002',name:'Trần Thị Bình'},{id:'NV003',name:'Lê Văn Cường'}]);
if (!getData('cmms_materials').length) saveData('cmms_materials', [{id:'VT001',name:'Vòng bi',unit:'cái',stock:20,min:5,price:80000},{id:'VT002',name:'Dây curoa',unit:'sợi',stock:10,min:3,price:120000},{id:'VT003',name:'Cầu chì',unit:'cái',stock:50,min:10,price:15000}]);

function find(key, id) { return getData(key).find(function (x) { return x.id === id; }); }
function nameOf(key, id) { const x = find(key, id); return x ? x.name : 'Chưa phân công'; }
// Danh sách [giá trị, nhãn] cho ô chọn
function choices(key) { return getData(key).map(function (x) { return [x.id, x.id + ' - ' + x.name]; }); }
function options(list, selected) {
  return list.map(function (x) {
    const p = Array.isArray(x) ? x : [x, x];
    return '<option value="' + safe(p[0]) + '"' + (p[0] === selected ? ' selected' : '') + '>' + safe(p[1]) + '</option>';
  }).join('');
}
// Cập nhật một vài thuộc tính của một bản ghi
function update(key, id, changes) {
  const list = getData(key);
  list.forEach(function (x) { if (x.id === id) Object.assign(x, changes); });
  saveData(key, list);
}
// Mã tự tăng, không dùng lại mã đã xóa
function newId(key, prefix) {
  let max = Number(localStorage.getItem('cmms_last_' + prefix)) || 0;
  getData(key).forEach(function (x) { max = Math.max(max, Number(x.id.slice(2))); });
  localStorage.setItem('cmms_last_' + prefix, max + 1);
  return prefix + String(max + 1).padStart(3, '0');
}
function openModal(html) {
  document.body.insertAdjacentHTML('beforeend', '<div class="modal" id="modal"><div class="box">' + html + '</div></div>');
  $('close').addEventListener('click', closeModal);
}
function closeModal() { $('modal').remove(); }

function openForm(id) {
  const item = id ? find(config.key, id) : {};
  const inputs = config.fields().map(function (f) {
    const name = f[0], type = f[2], value = item[name] === undefined ? '' : String(item[name]);
    const attr = ' name="' + name + '"' + (f[3] ? ' required' : '');
    let input = '<input type="' + type + '" min="0"' + attr + ' value="' + safe(value) + '">';
    if (Array.isArray(type)) input = '<select' + attr + '>' + options(type, value) + '</select>';
    if (type === 'textarea') input = '<textarea' + attr + '>' + safe(value) + '</textarea>';
    return '<label>' + f[1] + (f[3] ? ' *' : '') + input + '</label>';
  }).join('');
  openModal('<h3>' + (id ? 'Sửa ' + id : 'Thêm mới') + '</h3><form id="form"><div class="form">' + inputs + '</div><button class="btn">Lưu</button> <button type="button" class="btn light" id="close">Hủy</button></form>');
  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    const data = {};
    new FormData($('form')).forEach(function (v, k) { data[k] = v.trim(); });
    if (config.fields().some(function (f) { return f[3] && !data[f[0]]; })) return showToast('Vui lòng nhập đủ các ô có dấu *', true);
    const newItem = Object.assign({}, item, data);
    // save trả về chuỗi lỗi nếu dữ liệu không hợp lệ
    const error = config.save(newItem, item);
    if (error) return showToast(error, true);
    const list = getData(config.key);
    if (id) list[list.findIndex(function (x) { return x.id === id; })] = newItem;
    else { newItem.id = newId(config.key, config.prefix); list.push(newItem); }
    saveData(config.key, list);
    if (config.after) config.after(newItem, item);
    addActivity((id ? 'Cập nhật ' : 'Thêm ') + newItem.id);
    closeModal(); renderTable(); showToast('Đã lưu ' + newItem.id);
  });
}
function viewItem(id) {
  const item = find(config.key, id);
  const rows = config.fields().filter(function (f) { return f[0] !== 'materialId' && f[0] !== 'quantity'; }).map(function (f) {
    let v = item[f[0]] || 'Chưa có';
    if (Array.isArray(f[2])) f[2].forEach(function (o) { if (o[0] === v) v = o[1]; });
    return '<div><b>' + f[1] + '</b><br>' + safe(v) + '</div>';
  }).join('');
  openModal('<h3>' + id + '</h3><div class="form">' + rows + '</div>' + (config.detail ? config.detail(item) : '') + '<button class="btn light" id="close">Đóng</button>');
}
function removeItem(id) {
  const item = find(config.key, id);
  const error = config.canDelete ? config.canDelete(item) : '';
  if (error) return showToast(error, true);
  if (!confirm('Xóa ' + id + '?')) return;
  newId(config.key, config.prefix); // ghi nhớ mã lớn nhất
  saveData(config.key, getData(config.key).filter(function (x) { return x.id !== id; }));
  if (config.removed) config.removed(item);
  addActivity('Xóa ' + id);
  renderTable(); showToast('Đã xóa ' + id);
}
function renderTable() {
  const key = $('search').value.trim().toLowerCase();
  const list = getData(config.key).filter(function (x) {
    const text = (JSON.stringify(x) + nameOf('cmms_devices', x.deviceId)).toLowerCase();
    return text.includes(key) && (!$('fStatus').value || x.status === $('fStatus').value) && (!config.filter || config.filter(x));
  });
  const pages = Math.max(1, Math.ceil(list.length / 8));
  page = Math.min(page, pages);
  $('rows').innerHTML = list.slice((page - 1) * 8, page * 8).map(function (x) {
    const actions = [['view','Xem'],['edit','Sửa'],['del','Xóa']].concat(config.actions ? config.actions(x) : []);
    return '<tr>' + config.row(x).map(function (c) { return '<td>' + safe(c) + '</td>'; }).join('') + '<td>' + actions.map(function (a) {
      return '<button class="btn light" data-act="' + a[0] + '" data-id="' + x.id + '">' + a[1] + '</button> ';
    }).join('') + '</td></tr>';
  }).join('') || '<tr><td colspan="9">Không có dữ liệu phù hợp.</td></tr>';
  let pager = '';
  for (let i = 1; i <= pages; i++) pager += '<button class="btn ' + (i === page ? '' : 'light') + '" data-page="' + i + '">' + i + '</button>';
  $('pager').innerHTML = pager;
}
function start(c) {
  config = c;
  $('content').innerHTML = '<div class="box"><div class="toolbar"><input id="search" placeholder="Tìm kiếm"><select id="fStatus"><option value="">Tất cả trạng thái</option>' + options(c.statuses) + '</select>' + (c.toolbar || '') + '<button class="btn" id="add">Thêm mới</button></div><div class="scroll"><table><thead><tr>' + c.heads.concat('Thao tác').map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody id="rows"></tbody></table></div><div class="pager" id="pager"></div></div>';
  document.querySelector('.toolbar').addEventListener('input', function () { page = 1; renderTable(); });
  $('add').addEventListener('click', function () { openForm(); });
  $('rows').addEventListener('click', function (e) {
    const b = e.target.closest('button'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    if (act === 'view') viewItem(id);
    else if (act === 'edit') openForm(id);
    else if (act === 'del') removeItem(id);
    else { config.run(act, find(config.key, id)); renderTable(); }
  });
  $('pager').addEventListener('click', function (e) {
    if (e.target.dataset.page) { page = Number(e.target.dataset.page); renderTable(); }
  });
  renderTable();
}
