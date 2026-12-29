function hasRepair(id) { return getData('cmms_repairs').some(function (r) { return r.requestId === id; }); }
start({
  key: 'cmms_requests', prefix: 'YC',
  statuses: ['Chờ duyệt','Đã duyệt','Đang xử lý','Hoàn thành','Từ chối'],
  heads: ['Mã','Thiết bị','Người yêu cầu','Ngày gửi','Ưu tiên','Trạng thái'],
  row: function (x) { return [x.id, nameOf('cmms_devices', x.deviceId), x.sender, x.date, x.priority, x.status]; },
  fields: function () {
    return [['deviceId','Thiết bị',choices('cmms_devices'),true],['sender','Người yêu cầu','text',true],['date','Ngày gửi','date',true],['priority','Mức độ ưu tiên',['Thấp','Trung bình','Cao','Khẩn cấp'],true],['note','Mô tả sự cố','textarea',true]];
  },
  save: function (item, old) {
    if (item.date > dayFromNow(0)) return 'Ngày gửi không được ở tương lai';
    if (old.id && hasRepair(old.id) && item.deviceId !== old.deviceId) return 'Yêu cầu đã có phiếu sửa chữa, không đổi được thiết bị';
    item.status = old.status || 'Chờ duyệt';
  },
  canDelete: function (x) { if (hasRepair(x.id)) return 'Không thể xóa: yêu cầu đã có phiếu sửa chữa'; },
  actions: function (x) {
    if (x.status === 'Chờ duyệt') return [['approve','Duyệt'],['reject','Từ chối']];
    if (x.status === 'Đã duyệt' && !hasRepair(x.id)) return [['convert','Lập phiếu sửa']];
    return [];
  },
  run: function (act, x) {
    if (act === 'approve') update(config.key, x.id, { status: 'Đã duyệt' });
    if (act === 'reject') update(config.key, x.id, { status: 'Từ chối' });
    if (act === 'convert') {
      const list = getData('cmms_repairs');
      const id = newId('cmms_repairs', 'SC');
      list.push({ id: id, deviceId: x.deviceId, requestId: x.id, startDate: dayFromNow(0), labor: 0, total: 0, progress: 0, status: 'Đang xử lý', used: [] });
      saveData('cmms_repairs', list);
      update(config.key, x.id, { status: 'Đang xử lý' });
      update('cmms_devices', x.deviceId, { status: 'Đang sửa chữa' });
      addActivity('Lập phiếu ' + id + ' từ ' + x.id);
    }
    showToast('Đã cập nhật yêu cầu ' + x.id);
  }
});
