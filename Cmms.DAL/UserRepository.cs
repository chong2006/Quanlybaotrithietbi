using System.Data;
using Cmms.Model;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace Cmms.DAL;

public interface IUserRepository
{
    Task<UserAccount?> GetByUsernameAsync(string username);
}

public class UserRepository(IConfiguration config) : IUserRepository
{
    public async Task<UserAccount?> GetByUsernameAsync(string username)
    {
        await using var cn = new SqlConnection(config.GetConnectionString("Default"));
        await using var cmd = new SqlCommand("sp_user_login", cn) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@username", SqlDbType.VarChar, 50).Value = username;
        await cn.OpenAsync();
        await using var r = await cmd.ExecuteReaderAsync();
        if (!await r.ReadAsync()) return null;
        return new UserAccount(r.GetInt32(0), r.GetString(1), r.GetString(2),
                               r.GetString(3), r.GetString(4), r.GetBoolean(5));
    }
}
