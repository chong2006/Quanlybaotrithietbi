using Cmms.DAL;
using Cmms.Model;

namespace Cmms.BLL;

public interface IAuthService
{
    Task<UserAccount?> CheckLoginAsync(string username, string password);
}

public class AuthService(IUserRepository users) : IAuthService
{
    public async Task<UserAccount?> CheckLoginAsync(string username, string password)
    {
        var user = await users.GetByUsernameAsync(username.Trim());
        if (user is null || !user.IsActive) return null;
        return BCrypt.Net.BCrypt.Verify(password, user.PasswordHash) ? user : null;
    }
}
