/* CMMS - 01: tạo CSDL và bảng (SQL Server 2019 trở lên). Chạy 01 -> 02 -> 03 trên CSDL mới. */
IF DB_ID(N'CMMS') IS NULL CREATE DATABASE CMMS;
GO
USE CMMS;
GO
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE TABLE roles (
  id INT PRIMARY KEY,
  name NVARCHAR(50) NOT NULL UNIQUE
);
CREATE TABLE departments (
  id INT IDENTITY PRIMARY KEY,
  name NVARCHAR(100) NOT NULL UNIQUE,
  is_deleted BIT NOT NULL DEFAULT 0
);
CREATE TABLE employees (
  id INT IDENTITY PRIMARY KEY,
  code AS ('NV' + RIGHT('000000' + CONVERT(VARCHAR(10), id), 6)) PERSISTED,
  full_name NVARCHAR(100) NOT NULL,
  phone VARCHAR(15) NULL,
  email VARCHAR(150) NULL,
  department_id INT NULL REFERENCES departments(id),
  is_technician BIT NOT NULL DEFAULT 0,
  specialty NVARCHAR(100) NULL,
  join_date DATE NULL,
  status NVARCHAR(30) NOT NULL DEFAULT N'Đang làm việc'
    CHECK (status IN (N'Đang làm việc', N'Nghỉ phép', N'Đã nghỉ việc')),
  is_deleted BIT NOT NULL DEFAULT 0
);
CREATE TABLE users (
  id INT IDENTITY PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,          -- BCrypt, không lưu mật khẩu thô
  role_id INT NOT NULL REFERENCES roles(id),
  employee_id INT NOT NULL UNIQUE REFERENCES employees(id),
  is_active BIT NOT NULL DEFAULT 1,
  created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME()
);
CREATE TABLE device_categories (
  id INT IDENTITY PRIMARY KEY,
  name NVARCHAR(100) NOT NULL UNIQUE,
  is_deleted BIT NOT NULL DEFAULT 0
);
CREATE TABLE locations (
  id INT IDENTITY PRIMARY KEY,
  name NVARCHAR(100) NOT NULL UNIQUE,
  is_deleted BIT NOT NULL DEFAULT 0
);
CREATE TABLE suppliers (
  id INT IDENTITY PRIMARY KEY,
  name NVARCHAR(150) NOT NULL,
  phone VARCHAR(15) NULL,
  email VARCHAR(150) NULL,
  address NVARCHAR(250) NULL,
  is_deleted BIT NOT NULL DEFAULT 0
);
CREATE TABLE devices (
  id INT IDENTITY PRIMARY KEY,
  code AS ('TB' + RIGHT('000000' + CONVERT(VARCHAR(10), id), 6)) PERSISTED,
  name NVARCHAR(150) NOT NULL,
  category_id INT NOT NULL REFERENCES device_categories(id),
  department_id INT NULL REFERENCES departments(id),
  location_id INT NOT NULL REFERENCES locations(id),
  brand NVARCHAR(100) NULL,
  model NVARCHAR(100) NULL,
  serial_number VARCHAR(100) NOT NULL UNIQUE,
  purchase_date DATE NOT NULL,
  use_date DATE NULL,
  status NVARCHAR(30) NOT NULL DEFAULT N'Đang hoạt động'
    CHECK (status IN (N'Đang hoạt động', N'Đang bảo trì', N'Đang sửa chữa', N'Ngừng hoạt động')),
  image_url NVARCHAR(400) NULL,
  note NVARCHAR(1000) NULL,
  is_deleted BIT NOT NULL DEFAULT 0,
  CHECK (use_date IS NULL OR use_date >= purchase_date)
);
CREATE TABLE warranties (
  id INT IDENTITY PRIMARY KEY,
  device_id INT NOT NULL REFERENCES devices(id),
  supplier_id INT NOT NULL REFERENCES suppliers(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  terms NVARCHAR(1000) NULL,
  CHECK (end_date >= start_date)
);
CREATE TABLE warranty_claims (
  id INT IDENTITY PRIMARY KEY,
  warranty_id INT NOT NULL REFERENCES warranties(id),
  created_by INT NOT NULL REFERENCES users(id),
  claim_date DATE NOT NULL,
  description NVARCHAR(1000) NOT NULL,
  status NVARCHAR(30) NOT NULL DEFAULT N'Tiếp nhận'
    CHECK (status IN (N'Tiếp nhận', N'Đang xử lý', N'Hoàn thành', N'Từ chối')),
  result NVARCHAR(1000) NULL,
  closed_date DATE NULL
);
CREATE TABLE maintenance_requests (
  id INT IDENTITY PRIMARY KEY,
  code AS ('YC' + RIGHT('000000' + CONVERT(VARCHAR(10), id), 6)) PERSISTED,
  device_id INT NOT NULL REFERENCES devices(id),
  requested_by INT NOT NULL REFERENCES users(id),
  request_date DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
  priority NVARCHAR(20) NOT NULL CHECK (priority IN (N'Thấp', N'Trung bình', N'Cao', N'Khẩn cấp')),
  description NVARCHAR(1000) NOT NULL,
  status NVARCHAR(30) NOT NULL DEFAULT N'Chờ duyệt'
    CHECK (status IN (N'Chờ duyệt', N'Đã duyệt', N'Từ chối', N'Đã phân công', N'Đang xử lý', N'Chờ nghiệm thu', N'Hoàn thành')),
  reviewed_by INT NULL REFERENCES users(id),
  reviewed_at DATETIME2(0) NULL,
  reject_reason NVARCHAR(500) NULL
);
CREATE TABLE maintenance_schedules (
  id INT IDENTITY PRIMARY KEY,
  device_id INT NOT NULL REFERENCES devices(id),
  work_type NVARCHAR(100) NOT NULL,
  cycle_days INT NOT NULL DEFAULT 0 CHECK (cycle_days >= 0),   -- 0 = một lần
  next_date DATE NOT NULL,
  technician_id INT NOT NULL REFERENCES employees(id),
  content NVARCHAR(1000) NOT NULL,
  status NVARCHAR(30) NOT NULL DEFAULT N'Chưa thực hiện'
    CHECK (status IN (N'Chưa thực hiện', N'Đang thực hiện', N'Hoàn thành'))
);
CREATE TABLE repair_orders (
  id INT IDENTITY PRIMARY KEY,
  code AS ('SC' + RIGHT('000000' + CONVERT(VARCHAR(10), id), 6)) PERSISTED,
  device_id INT NOT NULL REFERENCES devices(id),
  request_id INT NULL REFERENCES maintenance_requests(id),
  technician_id INT NOT NULL REFERENCES employees(id),
  assigned_by INT NOT NULL REFERENCES users(id),
  assigned_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
  started_at DATETIME2(0) NULL,
  finished_at DATETIME2(0) NULL,
  progress INT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  cause NVARCHAR(1000) NULL,
  solution NVARCHAR(1000) NULL,
  labor_cost DECIMAL(18,0) NOT NULL DEFAULT 0 CHECK (labor_cost >= 0),
  status NVARCHAR(30) NOT NULL DEFAULT N'Đã phân công'
    CHECK (status IN (N'Đã phân công', N'Đang xử lý', N'Chờ nghiệm thu', N'Hoàn thành', N'Đã hủy')),
  accepted_by INT NULL REFERENCES users(id),
  accepted_at DATETIME2(0) NULL,
  accept_note NVARCHAR(500) NULL
);
CREATE TABLE maintenance_records (      -- lịch sử bảo trì / sửa chữa của thiết bị
  id INT IDENTITY PRIMARY KEY,
  device_id INT NOT NULL REFERENCES devices(id),
  schedule_id INT NULL REFERENCES maintenance_schedules(id),
  repair_order_id INT NULL REFERENCES repair_orders(id),
  technician_id INT NOT NULL REFERENCES employees(id),
  performed_date DATE NOT NULL,
  result NVARCHAR(1000) NOT NULL
);
CREATE TABLE materials (
  id INT IDENTITY PRIMARY KEY,
  code AS ('VT' + RIGHT('000000' + CONVERT(VARCHAR(10), id), 6)) PERSISTED,
  name NVARCHAR(150) NOT NULL,
  unit NVARCHAR(30) NOT NULL,
  supplier_id INT NULL REFERENCES suppliers(id),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_stock INT NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  unit_price DECIMAL(18,0) NOT NULL CHECK (unit_price >= 0),
  is_deleted BIT NOT NULL DEFAULT 0
);
CREATE TABLE inventory_transactions (
  id INT IDENTITY PRIMARY KEY,
  material_id INT NOT NULL REFERENCES materials(id),
  type CHAR(3) NOT NULL CHECK (type IN ('IN', 'OUT')),
  quantity INT NOT NULL CHECK (quantity > 0),
  repair_order_id INT NULL REFERENCES repair_orders(id),
  created_by INT NOT NULL REFERENCES users(id),
  created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
  note NVARCHAR(300) NULL
);
CREATE TABLE repair_materials (
  id INT IDENTITY PRIMARY KEY,
  repair_order_id INT NOT NULL REFERENCES repair_orders(id),
  material_id INT NOT NULL REFERENCES materials(id),
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(18,0) NOT NULL            -- giá tại thời điểm xuất
);
CREATE TABLE maintenance_costs (
  id INT IDENTITY PRIMARY KEY,
  device_id INT NOT NULL REFERENCES devices(id),
  repair_order_id INT NULL REFERENCES repair_orders(id),
  record_id INT NULL REFERENCES maintenance_records(id),
  cost_type NVARCHAR(30) NOT NULL CHECK (cost_type IN (N'Nhân công', N'Linh kiện', N'Khác')),
  amount DECIMAL(18,0) NOT NULL CHECK (amount >= 0),
  cost_date DATE NOT NULL
);
CREATE TABLE attachments (
  id INT IDENTITY PRIMARY KEY,
  entity VARCHAR(30) NOT NULL,                 -- device / request / repair / claim
  entity_id INT NOT NULL,
  file_url NVARCHAR(400) NOT NULL,
  uploaded_by INT NOT NULL REFERENCES users(id),
  uploaded_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME()
);
CREATE TABLE audit_logs (
  id BIGINT IDENTITY PRIMARY KEY,
  user_id INT NULL REFERENCES users(id),
  action NVARCHAR(100) NOT NULL,
  entity VARCHAR(30) NOT NULL,
  entity_id INT NOT NULL,
  detail NVARCHAR(1000) NULL,
  created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME()
);
CREATE TABLE notifications (
  id INT IDENTITY PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  title NVARCHAR(200) NOT NULL,
  link NVARCHAR(200) NULL,
  is_read BIT NOT NULL DEFAULT 0,
  created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME()
);
GO
-- Một yêu cầu chỉ có một phiếu sửa còn hiệu lực
CREATE UNIQUE INDEX ux_repair_request ON repair_orders(request_id) WHERE request_id IS NOT NULL AND status <> N'Đã hủy';
CREATE INDEX ix_devices_filter ON devices(category_id, status);
CREATE INDEX ix_requests_status ON maintenance_requests(status, request_date);
CREATE INDEX ix_repairs_tech ON repair_orders(technician_id, status);
CREATE INDEX ix_schedules_due ON maintenance_schedules(next_date, status);
CREATE INDEX ix_warranties_end ON warranties(end_date);
CREATE INDEX ix_costs_device ON maintenance_costs(device_id, cost_date);
GO
