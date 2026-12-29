function $(id) { return document.getElementById(id); }
const charts = {};
let csvRows = [];
function count(list, getKey) {
  const result = {};
  list.forEach(function (x) { const k = getKey(x); result[k] = (result[k] || 0) + 1; });
  return result;
}
function draw(id, data) {
  if (typeof Chart === 'undefined') return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart($(id), { type: 'bar', data: { labels: Object.keys(data), datasets: [{ data: Object.values(data), backgroundColor: '#1d6fdc' }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
}
function nameOf(key, id) { const x = getData(key).find(function (i) { return i.id === id; }); return x ? x.name : 'Chưa phân công'; }
function table(title, heads, rows) {
  const line = function (r, tag) { return '<tr>' + r.map(function (c) { return '<' + tag + '>' + safe(c) + '</' + tag + '>'; }).join('') + '</tr>'; };
  csvRows.push([], [title], heads, ...rows);
  return '<div class="box scroll"><h3>' + title + '</h3><table>' + line(heads, 'th') + rows.map(function (r) { return line(r, 'td'); }).join('') + '</table></div>';
}
function render() {
  const from = $('from').value, to = $('to').value, device = $('device').value, status = $('status').value;
  function match(x, date) { return (!from || date >= from) && (!to || date <= to) && (!device || x.deviceId === device); }
  const repairs = getData('cmms_repairs').filter(function (r) { return match(r, r.startDate) && (!status || r.status === status); });
  const requests = getData('cmms_requests').filter(function (r) { return match(r, r.date) && (!status || r.status === status); });
  const done = repairs.filter(function (r) { return r.status === 'Hoàn thành'; });
  const cost = repairs.reduce(function (s, r) { return s + Number(r.total || 0); }, 0);
  const devices = getData('cmms_devices').filter(function (d) { return !device || d.id === device; });
  csvRows = [];
  const summary = [[repairs.length, done.length, (repairs.length ? Math.round(done.length * 100 / repairs.length) : 0) + '%', cost]];
  const failing = Object.entries(count(repairs, function (r) { return nameOf('cmms_devices', r.deviceId); })).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
  const staff = getData('cmms_employees').map(function (e) {
    const mine = repairs.filter(function (r) { return r.employeeId === e.id; });
    return [e.name, mine.length, mine.filter(function (r) { return r.status === 'Hoàn thành'; }).length];
  });
  $('result').innerHTML = table('Tổng hợp sửa chữa', ['Số công việc','Hoàn thành','Tỷ lệ','Chi phí (đ)'], summary) +
    table('Thiết bị hỏng thường xuyên', ['Thiết bị','Số lần sửa'], failing) + table('Hiệu suất nhân viên', ['Nhân viên','Được giao','Hoàn thành'], staff);
  const byStatus = count(devices, function (d) { return d.status; });
  const byMonth = count(requests.slice().sort(function (a, b) { return a.date.localeCompare(b.date); }), function (r) { return r.date.slice(0, 7); });
  csvRows.push([], ['Thiết bị theo trạng thái'], ...Object.entries(byStatus), [], ['Yêu cầu theo tháng'], ...Object.entries(byMonth));
  draw('c1', byStatus); draw('c2', byMonth);
}
function exportCsv() {
  const text = csvRows.map(function (row) {
    return row.map(function (v) {
      let s = String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // chặn công thức Excel
      return '"' + s.replace(/"/g, '""') + '"';
    }).join(',');
  }).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' }));
  a.download = 'bao-cao-cmms.csv'; a.click();
}
$('content').innerHTML = '<div class="toolbar">Từ <input type="date" id="from"> đến <input type="date" id="to"><select id="device"><option value="">Tất cả thiết bị</option>' + getData('cmms_devices').map(function (d) { return '<option value="' + safe(d.id) + '">' + safe(d.name) + '</option>'; }).join('') + '</select><select id="status"><option value="">Tất cả trạng thái công việc</option><option>Đang xử lý</option><option>Hoàn thành</option></select><button class="btn" id="csv">Xuất CSV</button><button class="btn light" id="print">In báo cáo</button></div><div class="grid2"><div class="box"><h3>Thiết bị theo trạng thái</h3><div class="chart"><canvas id="c1"></canvas></div></div><div class="box"><h3>Yêu cầu theo tháng</h3><div class="chart"><canvas id="c2"></canvas></div></div></div><div class="grid2" id="result"></div>';
document.querySelector('.toolbar').addEventListener('input', render);
$('csv').addEventListener('click', exportCsv);
$('print').addEventListener('click', function () { window.print(); });
render();
