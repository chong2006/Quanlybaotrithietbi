namespace Cmms.Model;

public record LoginRequest(string Username, string Password);

public record UserAccount(int Id, string Username, string PasswordHash, string Role, string FullName, bool IsActive);
