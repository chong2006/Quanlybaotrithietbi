/* CMMS - 03: dữ liệu mẫu (chạy một lần, ngay sau 01 và 02 trên CSDL trống)
   Tài khoản: admin, quanly, kythuat, nhanvien - mật khẩu chung: Cmms@123 (chỉ để thử) */
USE CMMS;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF EXISTS (SELECT 1 FROM roles) BEGIN RAISERROR(N'Đã có dữ liệu, dừng lại.', 16, 1); SET NOEXEC ON; END
GO
BEGIN TRAN;
SELECT TOP (1000) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n INTO #n FROM sys.all_objects a CROSS JOIN sys.all_objects b;

INSERT roles VALUES (1, N'Admin'), (2, N'Quản lý'), (3, N'Kỹ thuật'), (4, N'Người sử dụng');
INSERT departments(name) VALUES (N'Sản xuất'), (N'Kỹ thuật'), (N'Hành chính'), (N'Kho vận'), (N'CNTT');
INSERT device_categories(name) VALUES (N'Cơ khí'), (N'Điện'), (N'Điện lạnh'), (N'CNTT'), (N'Văn phòng');
INSERT locations(name) VALUES (N'Xưởng A'), (N'Xưởng B'), (N'Kho'), (N'Văn phòng tầng 1'), (N'Phòng máy chủ');
INSERT suppliers(name) VALUES (N'Nhà cung cấp Minh Phát'), (N'Nhà cung cấp Đại Việt'), (N'Nhà cung cấp Hòa Bình');

-- nhân viên 1: admin, 2: quản lý, 3-12: kỹ thuật, 13-30: người sử dụng
INSERT employees(full_name, department_id, is_technician, specialty)
SELECT CONCAT(N'Nhân viên ', n), (n % 5) + 1, CASE WHEN n BETWEEN 3 AND 12 THEN 1 ELSE 0 END,
       CASE WHEN n BETWEEN 3 AND 12 THEN CHOOSE((n % 3) + 1, N'Cơ khí', N'Điện', N'Điện lạnh') END
FROM #n WHERE n <= 30 ORDER BY n;
INSERT users(username, password_hash, role_id, employee_id) VALUES
 ('admin', '$2b$11$Uy6ifLjWWo.4o6E3laHedu1nZw8NzsMBTBRHrnzrTA87CvCFCKYDS', 1, 1), ('quanly', '$2b$11$Uy6ifLjWWo.4o6E3laHedu1nZw8NzsMBTBRHrnzrTA87CvCFCKYDS', 2, 2), ('kythuat', '$2b$11$Uy6ifLjWWo.4o6E3laHedu1nZw8NzsMBTBRHrnzrTA87CvCFCKYDS', 3, 3), ('nhanvien', '$2b$11$Uy6ifLjWWo.4o6E3laHedu1nZw8NzsMBTBRHrnzrTA87CvCFCKYDS', 4, 13);

INSERT devices(name, category_id, department_id, location_id, serial_number, purchase_date, use_date)
SELECT CONCAT(CHOOSE((n % 5) + 1, N'Máy nén khí ', N'Tủ điện ', N'Điều hòa ', N'Máy chủ ', N'Máy in '), n),
       (n % 5) + 1, (n % 5) + 1, (n % 5) + 1, CONCAT('SN', 100000 + n),
       DATEADD(DAY, -400 - n, GETDATE()), DATEADD(DAY, -390 - n, GETDATE())
FROM #n WHERE n <= 200 ORDER BY n;
INSERT warranties(device_id, supplier_id, start_date, end_date)
SELECT id, (id % 3) + 1, purchase_date, DATEADD(DAY, (id % 300) - 60, GETDATE()) FROM devices;
INSERT maintenance_schedules(device_id, work_type, cycle_days, next_date, technician_id, content)
SELECT id, N'Kiểm tra định kỳ', CHOOSE((id % 3) + 1, 30, 90, 180),
       DATEADD(DAY, (id % 90) - 10, GETDATE()), (id % 10) + 3, N'Kiểm tra, vệ sinh, bôi trơn' FROM devices;

INSERT maintenance_requests(device_id, requested_by, request_date, priority, description, status)
SELECT (n % 200) + 1, 4, DATEADD(DAY, -(n % 180), SYSDATETIME()),
       CHOOSE((n % 4) + 1, N'Thấp', N'Trung bình', N'Cao', N'Khẩn cấp'), N'Thiết bị có tiếng ồn bất thường',
       CHOOSE((n % 8) + 1, N'Chờ duyệt', N'Đã duyệt', N'Từ chối', N'Đã phân công', N'Đang xử lý',
              N'Chờ nghiệm thu', N'Hoàn thành', N'Hoàn thành')
FROM #n WHERE n <= 500 ORDER BY n;
UPDATE maintenance_requests SET reviewed_by = 2, reviewed_at = request_date WHERE status <> N'Chờ duyệt';

INSERT repair_orders(device_id, request_id, technician_id, assigned_by, assigned_at, started_at, finished_at,
                     progress, cause, solution, labor_cost, status, accepted_by, accepted_at)
SELECT device_id, id, (id % 10) + 3, 2, request_date,
       CASE WHEN status <> N'Đã phân công' THEN request_date END,
       CASE WHEN status IN (N'Chờ nghiệm thu', N'Hoàn thành') THEN DATEADD(HOUR, 5, request_date) END,
       CASE status WHEN N'Đã phân công' THEN 0 WHEN N'Đang xử lý' THEN 50 ELSE 100 END,
       CASE WHEN status IN (N'Chờ nghiệm thu', N'Hoàn thành') THEN N'Hao mòn linh kiện' END,
       CASE WHEN status IN (N'Chờ nghiệm thu', N'Hoàn thành') THEN N'Thay linh kiện và chạy thử' END,
       CASE WHEN status IN (N'Chờ nghiệm thu', N'Hoàn thành') THEN 200000 ELSE 0 END, status,
       CASE WHEN status = N'Hoàn thành' THEN 2 END,
       CASE WHEN status = N'Hoàn thành' THEN DATEADD(HOUR, 8, request_date) END
FROM maintenance_requests WHERE status IN (N'Đã phân công', N'Đang xử lý', N'Chờ nghiệm thu', N'Hoàn thành');
UPDATE devices SET status = N'Đang sửa chữa'
WHERE id IN (SELECT device_id FROM repair_orders WHERE status IN (N'Đang xử lý', N'Chờ nghiệm thu'));

INSERT materials(name, unit, supplier_id, min_stock, unit_price)
SELECT CONCAT(N'Linh kiện ', n), N'cái', (n % 3) + 1, 10, 10000 * ((n % 20) + 1) FROM #n WHERE n <= 50 ORDER BY n;
INSERT inventory_transactions(material_id, type, quantity, created_by, created_at, note)
SELECT id, 'IN', 100, 1, DATEADD(DAY, -200, SYSDATETIME()), N'Nhập đầu kỳ' FROM materials;
INSERT repair_materials(repair_order_id, material_id, quantity, unit_price)
SELECT o.id, m.id, 1, m.unit_price FROM repair_orders o JOIN materials m ON m.id = (o.id % 50) + 1
WHERE o.status IN (N'Chờ nghiệm thu', N'Hoàn thành');
INSERT inventory_transactions(material_id, type, quantity, repair_order_id, created_by, created_at)
SELECT r.material_id, 'OUT', r.quantity, r.repair_order_id, 1, o.started_at
FROM repair_materials r JOIN repair_orders o ON o.id = r.repair_order_id;
UPDATE m SET stock = (SELECT SUM(CASE type WHEN 'IN' THEN quantity ELSE -quantity END)
                      FROM inventory_transactions t WHERE t.material_id = m.id) FROM materials m;

INSERT maintenance_records(device_id, repair_order_id, technician_id, performed_date, result)
SELECT device_id, id, technician_id, finished_at, solution FROM repair_orders WHERE status = N'Hoàn thành';
INSERT maintenance_costs(device_id, repair_order_id, cost_type, amount, cost_date)
SELECT o.device_id, o.id, N'Linh kiện', r.quantity * r.unit_price, o.started_at
FROM repair_materials r JOIN repair_orders o ON o.id = r.repair_order_id
UNION ALL
SELECT device_id, id, N'Nhân công', labor_cost, finished_at FROM repair_orders WHERE status = N'Hoàn thành';
COMMIT;
DROP TABLE #n;
SELECT SUM(p.rows) AS tong_so_ban_ghi FROM sys.tables t
JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1);
GO
SET NOEXEC OFF;
