USE CMMS;
GO
CREATE OR ALTER PROCEDURE sp_user_login @username VARCHAR(50)
AS BEGIN
  SET NOCOUNT ON;
  SELECT u.id, u.username, u.password_hash, r.name, e.full_name, u.is_active
  FROM users u JOIN roles r ON r.id = u.role_id JOIN employees e ON e.id = u.employee_id
  WHERE u.username = @username;
END
GO
