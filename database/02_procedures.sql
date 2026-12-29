/* CMMS - 02: view cảnh báo và thủ tục cho quy trình chính */
USE CMMS;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER VIEW v_alerts AS
  SELECT N'Bảo trì' AS alert_type, d.id AS ref_id, d.code, d.name, s.next_date AS due_date
  FROM maintenance_schedules s JOIN devices d ON d.id = s.device_id
  WHERE s.status <> N'Hoàn thành' AND d.is_deleted = 0 AND s.next_date <= DATEADD(DAY, 7, CAST(GETDATE() AS DATE))
  UNION ALL
  SELECT N'Bảo hành', d.id, d.code, d.name, w.end_date
  FROM warranties w JOIN devices d ON d.id = w.device_id
  WHERE d.is_deleted = 0 AND w.end_date BETWEEN CAST(GETDATE() AS DATE) AND DATEADD(DAY, 30, CAST(GETDATE() AS DATE))
  UNION ALL
  SELECT N'Tồn kho thấp', m.id, m.code, m.name, NULL
  FROM materials m WHERE m.is_deleted = 0 AND m.stock <= m.min_stock;
GO
-- Tìm kiếm, lọc, sắp xếp, phân trang (mẫu cho các danh sách khác)
CREATE OR ALTER PROCEDURE sp_device_search
  @keyword NVARCHAR(100) = NULL, @category_id INT = NULL, @status NVARCHAR(30) = NULL,
  @sort VARCHAR(20) = 'id', @desc BIT = 0, @page INT = 1, @page_size INT = 10
AS BEGIN
  SET NOCOUNT ON;
  IF @page < 1 SET @page = 1;
  IF @page_size NOT BETWEEN 1 AND 100 SET @page_size = 10;
  SELECT d.id, d.code, d.name, d.serial_number, c.name AS category_name, l.name AS location_name,
         d.status, d.image_url, COUNT(*) OVER() AS total_records
  FROM devices d
  JOIN device_categories c ON c.id = d.category_id
  JOIN locations l ON l.id = d.location_id
  WHERE d.is_deleted = 0
    AND (@category_id IS NULL OR d.category_id = @category_id)
    AND (@status IS NULL OR d.status = @status)
    AND (@keyword IS NULL OR d.name LIKE N'%' + @keyword + N'%' OR d.code LIKE N'%' + @keyword + N'%'
         OR d.serial_number LIKE N'%' + @keyword + N'%')
  ORDER BY
    CASE WHEN @sort = 'name' AND @desc = 0 THEN d.name END ASC,
    CASE WHEN @sort = 'name' AND @desc = 1 THEN d.name END DESC,
    CASE WHEN @sort = 'status' AND @desc = 0 THEN d.status END ASC,
    CASE WHEN @sort = 'status' AND @desc = 1 THEN d.status END DESC,
    CASE WHEN @desc = 0 THEN d.id END ASC,
    CASE WHEN @desc = 1 THEN d.id END DESC
  OFFSET (@page - 1) * @page_size ROWS FETCH NEXT @page_size ROWS ONLY;
END
GO
CREATE OR ALTER PROCEDURE sp_request_create
  @device_id INT, @user_id INT, @priority NVARCHAR(20), @description NVARCHAR(1000)
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF NOT EXISTS (SELECT 1 FROM devices WHERE id = @device_id AND is_deleted = 0)
    THROW 50001, N'Thiết bị không tồn tại', 1;
  BEGIN TRAN;
  INSERT maintenance_requests(device_id, requested_by, priority, description)
  VALUES (@device_id, @user_id, @priority, @description);
  DECLARE @id INT = SCOPE_IDENTITY();
  INSERT audit_logs(user_id, action, entity, entity_id) VALUES (@user_id, N'Gửi yêu cầu', 'request', @id);
  COMMIT;
  SELECT @id AS id;
END
GO
CREATE OR ALTER PROCEDURE sp_request_review
  @request_id INT, @user_id INT, @approve BIT, @reason NVARCHAR(500) = NULL
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRAN;
  UPDATE maintenance_requests
  SET status = CASE WHEN @approve = 1 THEN N'Đã duyệt' ELSE N'Từ chối' END,
      reviewed_by = @user_id, reviewed_at = SYSDATETIME(), reject_reason = @reason
  WHERE id = @request_id AND status = N'Chờ duyệt';
  IF @@ROWCOUNT = 0 THROW 50002, N'Yêu cầu không ở trạng thái chờ duyệt', 1;
  INSERT audit_logs(user_id, action, entity, entity_id, detail)
  VALUES (@user_id, CASE WHEN @approve = 1 THEN N'Duyệt' ELSE N'Từ chối' END, 'request', @request_id, @reason);
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_repair_assign
  @request_id INT, @technician_id INT, @user_id INT
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF NOT EXISTS (SELECT 1 FROM employees WHERE id = @technician_id AND is_technician = 1
                 AND is_deleted = 0 AND status = N'Đang làm việc')
    THROW 50003, N'Kỹ thuật viên không hợp lệ', 1;
  BEGIN TRAN;
  DECLARE @device_id INT;
  UPDATE maintenance_requests SET @device_id = device_id, status = N'Đã phân công'
  WHERE id = @request_id AND status = N'Đã duyệt';
  IF @device_id IS NULL THROW 50004, N'Yêu cầu chưa được duyệt hoặc đã phân công', 1;
  INSERT repair_orders(device_id, request_id, technician_id, assigned_by)
  VALUES (@device_id, @request_id, @technician_id, @user_id);
  DECLARE @id INT = SCOPE_IDENTITY();
  INSERT audit_logs(user_id, action, entity, entity_id) VALUES (@user_id, N'Phân công', 'repair', @id);
  INSERT notifications(user_id, title, link)
  SELECT id, N'Bạn được phân công một phiếu sửa chữa', N'/repairs/' + CONVERT(NVARCHAR(10), @id)
  FROM users WHERE employee_id = @technician_id;
  COMMIT;
  SELECT @id AS id;
END
GO
CREATE OR ALTER PROCEDURE sp_repair_start @repair_id INT, @user_id INT
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRAN;
  UPDATE repair_orders SET status = N'Đang xử lý', started_at = SYSDATETIME()
  WHERE id = @repair_id AND status = N'Đã phân công';
  IF @@ROWCOUNT = 0 THROW 50005, N'Phiếu không ở trạng thái đã phân công', 1;
  UPDATE r SET status = N'Đang xử lý' FROM maintenance_requests r
  JOIN repair_orders o ON o.request_id = r.id WHERE o.id = @repair_id;
  UPDATE d SET status = N'Đang sửa chữa' FROM devices d
  JOIN repair_orders o ON o.device_id = d.id WHERE o.id = @repair_id;
  INSERT audit_logs(user_id, action, entity, entity_id) VALUES (@user_id, N'Bắt đầu sửa', 'repair', @repair_id);
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_material_receive
  @material_id INT, @quantity INT, @user_id INT, @note NVARCHAR(300) = NULL
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF @quantity IS NULL OR @quantity <= 0 THROW 50006, N'Số lượng phải lớn hơn 0', 1;
  BEGIN TRAN;
  UPDATE materials SET stock = stock + @quantity WHERE id = @material_id AND is_deleted = 0;
  IF @@ROWCOUNT = 0 THROW 50007, N'Vật tư không tồn tại', 1;
  INSERT inventory_transactions(material_id, type, quantity, created_by, note)
  VALUES (@material_id, 'IN', @quantity, @user_id, @note);
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_material_issue
  @repair_id INT, @material_id INT, @quantity INT, @user_id INT
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF @quantity IS NULL OR @quantity <= 0 THROW 50006, N'Số lượng phải lớn hơn 0', 1;
  BEGIN TRAN;
  DECLARE @device_id INT, @price DECIMAL(18,0);
  SELECT @device_id = device_id FROM repair_orders WITH (UPDLOCK) WHERE id = @repair_id AND status = N'Đang xử lý';
  IF @device_id IS NULL THROW 50008, N'Phiếu không ở trạng thái đang xử lý', 1;
  -- trừ kho và kiểm tra tồn trong cùng một câu lệnh để tránh xuất quá
  UPDATE materials SET stock = stock - @quantity, @price = unit_price
  WHERE id = @material_id AND is_deleted = 0 AND stock >= @quantity;
  IF @@ROWCOUNT = 0 THROW 50009, N'Không đủ tồn kho', 1;
  INSERT inventory_transactions(material_id, type, quantity, repair_order_id, created_by)
  VALUES (@material_id, 'OUT', @quantity, @repair_id, @user_id);
  INSERT repair_materials(repair_order_id, material_id, quantity, unit_price)
  VALUES (@repair_id, @material_id, @quantity, @price);
  INSERT maintenance_costs(device_id, repair_order_id, cost_type, amount, cost_date)
  VALUES (@device_id, @repair_id, N'Linh kiện', @quantity * @price, GETDATE());
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_repair_submit
  @repair_id INT, @user_id INT, @cause NVARCHAR(1000), @solution NVARCHAR(1000), @labor_cost DECIMAL(18,0)
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF ISNULL(@cause, N'') = N'' OR ISNULL(@solution, N'') = N'' THROW 50010, N'Cần nhập nguyên nhân và phương án', 1;
  BEGIN TRAN;
  UPDATE repair_orders SET status = N'Chờ nghiệm thu', progress = 100, finished_at = SYSDATETIME(),
         cause = @cause, solution = @solution, labor_cost = @labor_cost
  WHERE id = @repair_id AND status = N'Đang xử lý';
  IF @@ROWCOUNT = 0 THROW 50008, N'Phiếu không ở trạng thái đang xử lý', 1;
  UPDATE r SET status = N'Chờ nghiệm thu' FROM maintenance_requests r
  JOIN repair_orders o ON o.request_id = r.id WHERE o.id = @repair_id;
  INSERT audit_logs(user_id, action, entity, entity_id) VALUES (@user_id, N'Gửi nghiệm thu', 'repair', @repair_id);
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_repair_accept
  @repair_id INT, @user_id INT, @passed BIT, @note NVARCHAR(500) = NULL
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRAN;
  UPDATE repair_orders
  SET status = CASE WHEN @passed = 1 THEN N'Hoàn thành' ELSE N'Đang xử lý' END,
      accepted_by = @user_id, accepted_at = SYSDATETIME(), accept_note = @note
  WHERE id = @repair_id AND status = N'Chờ nghiệm thu';
  IF @@ROWCOUNT = 0 THROW 50011, N'Phiếu không chờ nghiệm thu', 1;
  UPDATE r SET status = CASE WHEN @passed = 1 THEN N'Hoàn thành' ELSE N'Đang xử lý' END
  FROM maintenance_requests r JOIN repair_orders o ON o.request_id = r.id WHERE o.id = @repair_id;
  IF @passed = 1
  BEGIN
    INSERT maintenance_records(device_id, repair_order_id, technician_id, performed_date, result)
    SELECT device_id, id, technician_id, finished_at, solution FROM repair_orders WHERE id = @repair_id;
    INSERT maintenance_costs(device_id, repair_order_id, cost_type, amount, cost_date)
    SELECT device_id, id, N'Nhân công', labor_cost, GETDATE() FROM repair_orders WHERE id = @repair_id AND labor_cost > 0;
    UPDATE d SET status = N'Đang hoạt động'
    FROM devices d JOIN repair_orders o ON o.device_id = d.id
    WHERE o.id = @repair_id AND NOT EXISTS (SELECT 1 FROM repair_orders x
          WHERE x.device_id = d.id AND x.status IN (N'Đang xử lý', N'Chờ nghiệm thu'));
  END
  INSERT audit_logs(user_id, action, entity, entity_id, detail)
  VALUES (@user_id, CASE WHEN @passed = 1 THEN N'Nghiệm thu đạt' ELSE N'Nghiệm thu không đạt' END, 'repair', @repair_id, @note);
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_schedule_complete
  @schedule_id INT, @user_id INT, @result NVARCHAR(1000), @cost DECIMAL(18,0) = 0
AS BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRAN;
  DECLARE @device INT, @tech INT, @cycle INT;
  SELECT @device = device_id, @tech = technician_id, @cycle = cycle_days
  FROM maintenance_schedules WITH (UPDLOCK) WHERE id = @schedule_id AND status <> N'Hoàn thành';
  IF @device IS NULL THROW 50012, N'Lịch không tồn tại hoặc đã hoàn thành', 1;
  INSERT maintenance_records(device_id, schedule_id, technician_id, performed_date, result)
  VALUES (@device, @schedule_id, @tech, GETDATE(), @result);
  IF @cost > 0
    INSERT maintenance_costs(device_id, record_id, cost_type, amount, cost_date)
    VALUES (@device, SCOPE_IDENTITY(), N'Khác', @cost, GETDATE());
  -- lịch định kỳ: dời sang kỳ sau; lịch một lần: đóng
  UPDATE maintenance_schedules
  SET next_date = CASE WHEN @cycle > 0 THEN DATEADD(DAY, @cycle, CAST(GETDATE() AS DATE)) ELSE next_date END,
      status = CASE WHEN @cycle > 0 THEN N'Chưa thực hiện' ELSE N'Hoàn thành' END
  WHERE id = @schedule_id;
  INSERT audit_logs(user_id, action, entity, entity_id) VALUES (@user_id, N'Hoàn thành bảo trì', 'schedule', @schedule_id);
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE sp_dashboard
AS BEGIN
  SET NOCOUNT ON;
  SELECT status, COUNT(*) AS total FROM devices WHERE is_deleted = 0 GROUP BY status;
  SELECT CONVERT(CHAR(7), cost_date, 126) AS month, cost_type, SUM(amount) AS total
  FROM maintenance_costs WHERE cost_date >= DATEADD(MONTH, -6, GETDATE())
  GROUP BY CONVERT(CHAR(7), cost_date, 126), cost_type ORDER BY month;
  SELECT e.id, e.full_name, COUNT(o.id) AS assigned,
         SUM(CASE WHEN o.status = N'Hoàn thành' THEN 1 ELSE 0 END) AS completed
  FROM employees e LEFT JOIN repair_orders o ON o.technician_id = e.id AND o.status <> N'Đã hủy'
  WHERE e.is_technician = 1 GROUP BY e.id, e.full_name;
  SELECT * FROM v_alerts ORDER BY due_date;
END
GO
