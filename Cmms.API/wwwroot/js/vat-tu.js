function addLog(materialId, type, quantity) {
  const logs = getData('cmms_material_logs');
  logs.push({ materialId: materialId, type: type, quantity: quantity, date: dayFromNow(0) });
  saveData('cmms_material_logs', logs);
}
start({
  key: 'cmms_materials', prefix: 'VT', statuses: [],
  heads: ['Mã','Tên vật tư','Đơn vị','Tồn','Tối thiểu','Đơn giá','Cảnh báo'],
  row: function (x) { return [x.id, x.name, x.unit, x.stock, x.min, Number(x.price).toLocaleString('vi-VN') + ' đ', x.stock <= x.min ? 'Sắp hết' : '']; },
  fields: function () {
    return [['name','Tên vật tư','text',true],['category','Loại vật tư','text',true],['unit','Đơn vị tính','text',true],['stock','Tồn ban đầu','number',true],['min','Số lượng tối thiểu','number',true],['price','Đơn giá (đ)','number',true],['supplier','Nhà cung cấp','text']];
  },
  save: function (x, old) {
    x.stock = old.id ? old.stock : Number(x.stock); // đã có thì chỉ đổi tồn bằng Nhập/Xuất
    x.min = Number(x.min); x.price = Number(x.price);
    if (!Number.isInteger(x.stock) || !Number.isInteger(x.min) || x.stock < 0 || x.min < 0 || x.price < 0) return 'Số lượng và giá không hợp lệ';
  },
  actions: function () { return [['in','Nhập'],['out','Xuất']]; },
  run: function (act, x) {
    const text = prompt('Số lượng ' + (act === 'in' ? 'nhập' : 'xuất') + ' cho ' + x.name);
    if (text === null) return;
    const qty = Number(text);
    if (!Number.isInteger(qty) || qty <= 0) return showToast('Số lượng phải là số nguyên dương', true);
    if (act === 'out' && qty > x.stock) return showToast('Không đủ tồn kho', true);
    update(config.key, x.id, { stock: x.stock + (act === 'in' ? qty : -qty) });
    addLog(x.id, act === 'in' ? 'Nhập' : 'Xuất', qty);
    showToast('Đã cập nhật tồn kho');
  },
  detail: function (x) {
    const logs = getData('cmms_material_logs').filter(function (l) { return l.materialId === x.id; });
    return '<p><b>Lịch sử kho</b></p>' + (logs.map(function (l) { return '<p>' + safe(l.date + ': ' + (l.type || 'Xuất') + ' ' + l.quantity + (l.repairId ? ' cho phiếu ' + l.repairId : '')) + '</p>'; }).join('') || '<p>Chưa có</p>') + '<br>';
  },
  canDelete: function (x) {
    if (getData('cmms_material_logs').some(function (l) { return l.materialId === x.id; })) return 'Không thể xóa: vật tư đã có lịch sử kho';
  }
});
document.getElementById('fStatus').hidden = true;
