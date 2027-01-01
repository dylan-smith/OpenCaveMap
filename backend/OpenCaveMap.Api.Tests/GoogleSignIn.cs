using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace OpenCaveMap.Api.Tests;

// Google sign-in with tokens the tests sign themselves. The API checks them as it checks Google's, except that it's
// given the signing key here in place of fetching Google's.
internal static class GoogleSignIn
{
    private const string ClientId = "client-id-for-tests";

    private static readonly SymmetricSecurityKey SigningKey = new(RandomNumberGenerator.GetBytes(32));

    public static WebApplicationFactory<Program> Enable(WebApplicationFactory<Program> webFactory)
    {
        return webFactory.WithWebHostBuilder(builder => builder
            .UseSetting("Authentication:Google:ClientId", ClientId)
            .ConfigureTestServices(services => services.Configure<JwtBearerOptions>("Google", options =>
            {
                options.Configuration = new OpenIdConnectConfiguration();
                options.TokenValidationParameters.IssuerSigningKey = SigningKey;
            })));
    }

    // emailVerified is left out of the token when it's null.
    public static string CreateToken(string email, bool? emailVerified)
    {
        var claims = new Dictionary<string, object>
        {
            ["sub"] = Guid.NewGuid().ToString(),
            ["name"] = "Google User",
            ["email"] = email,
        };

        if (emailVerified is { } verified)
        {
            claims["email_verified"] = verified;
        }

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = "https://accounts.google.com",
            Audience = ClientId,
            Claims = claims,
            SigningCredentials = new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256),
        });
    }
}
