function countBy(list, status) {
  return list.filter(function (x) { return x.status === status; }).length;
}
function deviceName(id) {
  const d = getData('cmms_devices').find(function (x) { return x.id === id; });
  return d ? d.name : id;
}
function listBox(title, rows) {
  return '<div class="box"><h3>' + title + '</h3><ul>' + (rows.map(function (r) { return '<li>' + safe(r) + '</li>'; }).join('') || '<li>Chưa có dữ liệu</li>') + '</ul></div>';
}
function drawChart(id, type, labels, data) {
  new Chart(document.getElementById(id), {
    type: type,
    data: { labels: labels, datasets: [{ data: data, backgroundColor: ['#1d6fdc','#17864b','#c96a00','#c93434','#102a4c','#7aa7e8'] }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: type === 'doughnut' } } }
  });
}
function renderDashboard() {
  const devices = getData('cmms_devices'), requests = getData('cmms_requests'), repairs = getData('cmms_repairs');
  const stats = [['Tổng thiết bị', devices.length, ''], ['Đang hoạt động', countBy(devices,'Đang hoạt động'), 'green'], ['Đang bảo trì', countBy(devices,'Đang bảo trì'), 'orange'], ['Hỏng / đang sửa', countBy(devices,'Đang sửa chữa'), 'redt'], ['Yêu cầu chờ duyệt', countBy(requests,'Chờ duyệt'), 'orange'], ['Việc đã hoàn thành', countBy(repairs,'Hoàn thành'), 'green']];
  const charts = [['c1','Yêu cầu theo tháng'],['c2','Trạng thái thiết bị'],['c3','Công việc sửa chữa'],['c4','Chi phí sửa chữa (đồng)']];
  // Lịch quá hạn hoặc đến hạn trong 7 ngày tới
  const due = getData('cmms_maintenance').filter(function (m) { return m.status !== 'Hoàn thành' && m.date <= dayFromNow(7); })
    .map(function (m) { return deviceName(m.deviceId) + ': ' + m.date + (m.date < dayFromNow(0) ? ' (quá hạn)' : ' (sắp đến hạn)'); });
  const latest = requests.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 5)
    .map(function (r) { return r.id + ' - ' + deviceName(r.deviceId) + ' - ' + r.status; });
  const doing = repairs.filter(function (r) { return r.status === 'Đang xử lý'; }).map(function (r) { return r.id + ' - ' + deviceName(r.deviceId); });
  const acts = getData('cmms_activities').slice(0, 5).map(function (a) { return a.date + ': ' + a.text; });

  document.getElementById('content').innerHTML =
    '<div class="stats">' + stats.map(function (s) { return '<div class="box">' + s[0] + '<b class="' + s[2] + '">' + s[1] + '</b></div>'; }).join('') + '</div>' +
    '<div class="grid2">' + charts.map(function (c) { return '<div class="box"><h3>' + c[1] + '</h3><div class="chart"><canvas id="' + c[0] + '"></canvas></div></div>'; }).join('') + '</div>' +
    '<div class="grid2">' + listBox('Thiết bị đến hạn bảo trì', due) + listBox('Yêu cầu mới nhất', latest) + listBox('Công việc đang xử lý', doing) + listBox('Hoạt động gần đây', acts) + '</div>';
  if (typeof Chart === 'undefined') { showToast('Không tải được Chart.js, hãy kiểm tra mạng', true); return; }

  // 6 tháng gần nhất, dạng yyyy-mm
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    months.push(d.toLocaleDateString('en-CA').slice(0, 7));
  }
  drawChart('c1', 'bar', months, months.map(function (m) { return requests.filter(function (r) { return r.date.startsWith(m); }).length; }));
  const st = ['Đang hoạt động','Đang bảo trì','Đang sửa chữa','Ngừng hoạt động'];
  drawChart('c2', 'doughnut', st, st.map(function (s) { return countBy(devices, s); }));
  drawChart('c3', 'bar', ['Đang xử lý','Hoàn thành'], [countBy(repairs,'Đang xử lý'), countBy(repairs,'Hoàn thành')]);
  drawChart('c4', 'line', months, months.map(function (m) {
    return repairs.filter(function (r) { return r.startDate.startsWith(m); }).reduce(function (sum, r) { return sum + r.total; }, 0);
  }));
}
renderDashboard();
