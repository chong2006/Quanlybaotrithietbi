// Đọc, ghi dữ liệu LocalStorage
function getData(key) { return JSON.parse(localStorage.getItem(key)) || []; }
function saveData(key, list) { localStorage.setItem(key, JSON.stringify(list)); }

// Ngày cách hôm nay n ngày, dạng yyyy-mm-dd
function dayFromNow(n) {
  const d = new Date(); d.setDate(d.getDate() + n);
  return d.toLocaleDateString('en-CA');
}
function addActivity(text) {
  const list = getData('cmms_activities');
  list.unshift({ text: text, date: dayFromNow(0) });
  saveData('cmms_activities', list.slice(0, 20));
}
// Tạo dữ liệu mẫu ở lần truy cập đầu tiên
function initData() {
  if (localStorage.getItem('cmms_devices')) return;
  const names = [['Máy nén khí','Cơ khí'],['Điều hòa trung tâm','Điện lạnh'],['Máy phát điện','Điện'],['Máy in văn phòng','Văn phòng'],['Băng tải số 1','Cơ khí'],['Tủ điện tổng','Điện'],['Máy chủ dữ liệu','CNTT'],['Kho lạnh','Điện lạnh'],['Máy CNC','Cơ khí'],['Máy chiếu','Văn phòng'],['Bơm nước','Cơ khí'],['Bộ lưu điện','Điện']];
  const states = ['Đang hoạt động','Đang hoạt động','Đang bảo trì','Đang sửa chữa','Đang hoạt động','Ngừng hoạt động'];
  saveData('cmms_devices', names.map(function (x, i) {
    return { id: 'TB' + String(i + 1).padStart(3, '0'), name: x[0], type: x[1], brand: 'Hãng mẫu', model: 'M-' + (100 + i), serial: 'SN' + (5000 + i), buyDate: '2024-03-10', useDate: '2024-04-01', warranty: dayFromNow(i * 40 - 60), location: 'Xưởng A', department: 'Sản xuất', status: states[i % 6], note: '' };
  }));
  const req = ['Chờ duyệt','Đang xử lý','Hoàn thành','Đã duyệt','Chờ duyệt','Hoàn thành'];
  saveData('cmms_requests', req.map(function (s, i) {
    return { id: 'YC00' + (i + 1), deviceId: 'TB00' + (i + 1), sender: 'Nhân viên vận hành', date: dayFromNow(-i * 25), note: 'Thiết bị có tiếng ồn bất thường', priority: 'Trung bình', status: s };
  }));
  saveData('cmms_maintenance', [-3, 2, 6, 20].map(function (n, i) {
    return { id: 'LB00' + (i + 1), deviceId: 'TB00' + (i + 5), date: dayFromNow(n), content: 'Kiểm tra định kỳ', status: 'Chưa thực hiện' };
  }));
  saveData('cmms_repairs', ['Hoàn thành','Đang xử lý','Hoàn thành','Đang xử lý','Hoàn thành'].map(function (s, i) {
    return { id: 'SC00' + (i + 1), deviceId: 'TB00' + (i + 2), startDate: dayFromNow(-i * 30), total: 500000 + i * 350000, status: s };
  }));
  ['cmms_employees','cmms_materials','cmms_activities'].forEach(function (k) { saveData(k, []); });
  addActivity('Khởi tạo dữ liệu mẫu');
}
// Cấu hình hệ thống (có giá trị mặc định)
function getSettings() {
  const base = { company: 'CMMS', address: '', phone: '', deviceTypes: ['Cơ khí','Điện','Điện lạnh','CNTT','Văn phòng'], workTypes: ['Kiểm tra','Vệ sinh','Bôi trơn','Thay thế'] };
  return Object.assign(base, JSON.parse(localStorage.getItem('cmms_settings')) || {});
}
