function warning(x) {
  if (x.status === 'Hoàn thành') return '';
  if (x.date < dayFromNow(0)) return 'Quá hạn';
  return x.date <= dayFromNow(7) ? 'Sắp đến hạn' : '';
}
// Kiểm tra lịch có nằm trong tuần hoặc tháng của ngày đã chọn
function inPeriod(date) {
  const mode = $('mode').value, chosen = $('day').value;
  if (!mode || !chosen) return true;
  if (mode === 'month') return date.slice(0, 7) === chosen.slice(0, 7);
  const monday = new Date(chosen + 'T00:00');
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const days = (new Date(date + 'T00:00') - monday) / 86400000;
  return days >= 0 && days < 7;
}
start({
  key: 'cmms_maintenance', prefix: 'LB',
  statuses: ['Chưa thực hiện','Đang thực hiện','Hoàn thành'],
  heads: ['Mã','Thiết bị','Ngày','Loại','Nhân viên','Trạng thái','Cảnh báo'],
  row: function (x) { return [x.id, nameOf('cmms_devices', x.deviceId), x.date, x.type || '', nameOf('cmms_employees', x.employeeId), x.status, warning(x)]; },
  toolbar: '<select id="fDevice"><option value="">Tất cả thiết bị</option>' + options(choices('cmms_devices')) + '</select><select id="fStaff"><option value="">Tất cả nhân viên</option>' + options(choices('cmms_employees')) + '</select><select id="mode"><option value="">Mọi thời gian</option><option value="week">Theo tuần</option><option value="month">Theo tháng</option></select><input type="date" id="day" value="' + dayFromNow(0) + '">',
  filter: function (x) {
    return (!$('fDevice').value || x.deviceId === $('fDevice').value) && (!$('fStaff').value || x.employeeId === $('fStaff').value) && inPeriod(x.date);
  },
  fields: function () {
    return [['deviceId','Thiết bị',choices('cmms_devices'),true],['date','Ngày bảo trì','date',true],['type','Loại bảo trì',getSettings().workTypes,true],['cycle','Chu kỳ (ngày, 0 là một lần)','number',true],['employeeId','Nhân viên phụ trách',choices('cmms_employees'),true],['status','Trạng thái',['Chưa thực hiện','Đang thực hiện','Hoàn thành'],true],['content','Nội dung công việc','textarea',true]];
  },
  save: function (item) {
    if (Number(item.cycle) < 0) return 'Chu kỳ không được âm';
  },
  // Hoàn thành lịch có chu kỳ thì tự tạo lịch kế tiếp
  after: function (item, old) {
    if (item.status !== 'Hoàn thành' || old.status === 'Hoàn thành' || !(Number(item.cycle) > 0)) return;
    const next = new Date(item.date + 'T00:00');
    next.setDate(next.getDate() + Number(item.cycle));
    const list = getData(config.key);
    list.push(Object.assign({}, item, { id: newId(config.key, 'LB'), date: next.toLocaleDateString('en-CA'), status: 'Chưa thực hiện' }));
    saveData(config.key, list);
  }
});
