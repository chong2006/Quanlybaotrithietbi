// Các công việc (sửa chữa, lịch bảo trì) được giao cho một nhân viên
function jobs(id) {
  return getData('cmms_repairs').concat(getData('cmms_maintenance')).filter(function (j) { return j.employeeId === id; });
}
const STAFF_STATUS = ['Đang làm việc','Nghỉ phép','Đã nghỉ việc'];
start({
  key: 'cmms_employees', prefix: 'NV', statuses: STAFF_STATUS,
  heads: ['Mã','Họ tên','Điện thoại','Chuyên môn','Trạng thái','Việc hoàn thành'],
  row: function (x) {
    const list = jobs(x.id);
    const done = list.filter(function (j) { return j.status === 'Hoàn thành'; }).length;
    return [x.id, x.name, x.phone || '', x.skill || '', x.status || 'Đang làm việc', done + '/' + list.length];
  },
  fields: function () {
    return [['name','Họ tên','text',true],['phone','Số điện thoại','tel',true],['email','Email','email',true],['skill','Chuyên môn','text',true],['department','Bộ phận','text'],['joinDate','Ngày vào làm','date'],['status','Trạng thái làm việc',STAFF_STATUS,true]];
  },
  save: function (x) {
    if (!/^0\d{9}$/.test(x.phone)) return 'Số điện thoại gồm 10 số, bắt đầu bằng 0';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email)) return 'Email không hợp lệ';
    if (x.joinDate > dayFromNow(0)) return 'Ngày vào làm không được ở tương lai';
  },
  detail: function (x) {
    return '<p><b>Công việc được giao</b></p>' + (jobs(x.id).map(function (j) {
      const progress = j.progress === undefined ? '' : ', tiến độ ' + j.progress + '%';
      return '<p>' + safe(j.id + ' - ' + nameOf('cmms_devices', j.deviceId) + ': ' + j.status + progress) + '</p>';
    }).join('') || '<p>Chưa có</p>') + '<br>';
  },
  canDelete: function (x) { if (jobs(x.id).length) return 'Không thể xóa: nhân viên đang có công việc'; }
});
