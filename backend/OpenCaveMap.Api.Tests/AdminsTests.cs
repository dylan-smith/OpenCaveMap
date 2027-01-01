using System.Security.Claims;
using OpenCaveMap.Api.Admin;
using OpenCaveMap.Api.Authentication;

namespace OpenCaveMap.Api.Tests;

// Which signed-in users a setting makes admins. The claims are those AuthenticationSetup gives each kind of sign-in.
public class AdminsTests
{
    [Theory]
    [InlineData("test:admin", "test:admin", true)]
    [InlineData("Test:Admin", "test:admin", true)]
    [InlineData("someone@example.com , test:admin,", "test:admin", true)]
    [InlineData("test:admin", "test:administrator", false)]
    [InlineData("admin", "test:admin", false)]
    [InlineData("", "test:admin", false)]
    [InlineData(null, "test:admin", false)]
    public void Includes_ATestUserTheSettingNames(string? setting, string subject, bool included)
    {
        Assert.Equal(included, new Admins(setting).Includes(User(subject)));
    }

    [Theory]
    [InlineData("admin@example.com", "admin@example.com", true, true)]
    [InlineData("Admin@example.com", "admin@EXAMPLE.com", true, true)]
    [InlineData("test:admin, admin@example.com", "admin@example.com", true, true)]
    [InlineData("admin@example.com", "admin@example.com", false, false)]
    [InlineData("admin@example.com", "other@example.com", true, false)]
    [InlineData("admin@example.com", null, true, false)]
    [InlineData("google:123", "admin@example.com", true, false)]
    public void Includes_AGoogleUserWithAListedEmail_OnlyWhenItIsVerified(
        string setting, string? email, bool emailVerified, bool included)
    {
        Assert.Equal(included, new Admins(setting).Includes(User("google:123", email, emailVerified)));
    }

    private static ClaimsPrincipal User(string subject, string? email = null, bool emailVerified = false)
    {
        return new ClaimsPrincipal(
            AuthenticationSetup.CreateIdentity("Test", subject, name: null, email, emailVerified));
    }
}
