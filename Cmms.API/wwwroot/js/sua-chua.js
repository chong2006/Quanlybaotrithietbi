const REPAIR_STATUS = ['Đang xử lý','Hoàn thành'];
// Trả thiết bị về hoạt động nếu không còn phiếu nào đang xử lý
function freeDevice(deviceId) {
  const busy = getData('cmms_repairs').some(function (r) { return r.deviceId === deviceId && r.status !== 'Hoàn thành'; });
  if (!busy) update('cmms_devices', deviceId, { status: 'Đang hoạt động' });
}
start({
  key: 'cmms_repairs', prefix: 'SC', statuses: REPAIR_STATUS,
  heads: ['Mã','Thiết bị','Nhân viên','Bắt đầu','Tiến độ','Tổng chi phí','Trạng thái'],
  row: function (x) { return [x.id, nameOf('cmms_devices', x.deviceId), nameOf('cmms_employees', x.employeeId), x.startDate, (x.status === 'Hoàn thành' ? 100 : x.progress || 0) + '%', Number(x.total || 0).toLocaleString('vi-VN') + ' đ', x.status]; },
  fields: function () {
    const requests = getData('cmms_requests').filter(function (r) { return r.status === 'Đã duyệt' || r.status === 'Đang xử lý' || r.status === 'Hoàn thành'; })
      .map(function (r) { return [r.id, r.id + ' - ' + nameOf('cmms_devices', r.deviceId)]; });
    return [['deviceId','Thiết bị',choices('cmms_devices'),true],['requestId','Yêu cầu liên quan',[['','Không có']].concat(requests)],['employeeId','Nhân viên phụ trách',choices('cmms_employees'),true],['startDate','Ngày bắt đầu','date',true],['endDate','Ngày hoàn thành','date'],['progress','Tiến độ (%)','number'],['cause','Nguyên nhân hỏng','textarea'],['solution','Phương án xử lý','textarea'],['labor','Chi phí nhân công (đ)','number'],['materialId','Xuất thêm vật tư',[['','Không xuất']].concat(getData('cmms_materials').map(function (m) { return [m.id, m.name + ' (còn ' + m.stock + ')']; }))],['quantity','Số lượng xuất','number'],['status','Trạng thái',REPAIR_STATUS,true]];
  },
  save: function (item, old) {
    if (old.status === 'Hoàn thành') return 'Phiếu đã hoàn thành, không thể sửa';
    if (item.requestId) {
      if (item.deviceId !== find('cmms_requests', item.requestId).deviceId) return 'Thiết bị không khớp với yêu cầu';
      if (getData(config.key).some(function (r) { return r.id !== old.id && r.requestId === item.requestId; })) return 'Yêu cầu này đã có phiếu khác';
    }
    if (item.progress < 0 || item.progress > 100 || item.labor < 0) return 'Tiến độ từ 0 đến 100, chi phí không âm';
    if (item.status === 'Hoàn thành') {
      if (!item.cause || !item.solution) return 'Cần ghi nguyên nhân và phương án trước khi hoàn thành';
      item.endDate = item.endDate || dayFromNow(0);
      item.progress = 100;
    }
    if (item.endDate && item.endDate < item.startDate) return 'Ngày hoàn thành phải từ ngày bắt đầu trở đi';
    // Phiếu mẫu cũ chỉ có tổng tiền: coi là tiền công
    if (old.id && old.labor === undefined && !item.labor) item.labor = old.total;
    item.used = (old.used || []).slice();
    // Xuất kho: kiểm tra tồn, trừ kho, lưu lịch sử
    if (item.materialId) {
      const m = find('cmms_materials', item.materialId), qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) return 'Số lượng xuất phải là số nguyên dương';
      if (qty > m.stock) return 'Không đủ tồn kho, chỉ còn ' + m.stock;
      update('cmms_materials', m.id, { stock: m.stock - qty });
      item.used.push({ materialId: m.id, name: m.name, quantity: qty, price: m.price });
    }
    item.total = item.used.reduce(function (sum, u) { return sum + u.quantity * u.price; }, Number(item.labor) || 0);
  },
  // Đồng bộ yêu cầu, thiết bị và lịch sử kho sau khi lưu
  after: function (item, old) {
    if (item.materialId) {
      const logs = getData('cmms_material_logs');
      logs.push({ repairId: item.id, materialId: item.materialId, quantity: Number(item.quantity), date: dayFromNow(0) });
      saveData('cmms_material_logs', logs);
      update(config.key, item.id, { materialId: '', quantity: '' });
    }
    if (old.requestId && old.requestId !== item.requestId) update('cmms_requests', old.requestId, { status: 'Đã duyệt' });
    if (item.requestId) update('cmms_requests', item.requestId, { status: item.status });
    if (item.status !== 'Hoàn thành') update('cmms_devices', item.deviceId, { status: 'Đang sửa chữa' });
    else freeDevice(item.deviceId);
    if (old.deviceId && old.deviceId !== item.deviceId) freeDevice(old.deviceId);
  },
  detail: function (x) {
    return '<p><b>Vật tư đã dùng:</b> ' + ((x.used || []).map(function (u) { return safe(u.name) + ' x ' + u.quantity; }).join(', ') || 'Không có') + '</p><p><b>Tổng chi phí:</b> ' + Number(x.total || 0).toLocaleString('vi-VN') + ' đ</p><br>';
  },
  canDelete: function (x) { if ((x.used || []).length) return 'Không thể xóa: phiếu đã xuất vật tư'; },
  removed: function (x) {
    if (x.requestId) update('cmms_requests', x.requestId, { status: 'Đã duyệt' });
    if (x.status !== 'Hoàn thành') freeDevice(x.deviceId);
  }
});
