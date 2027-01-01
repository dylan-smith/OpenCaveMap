using System.Security.Claims;
using OpenCaveMap.Api.Authentication;

namespace OpenCaveMap.Api.Admin;

/// <summary>
/// Who is an admin: the users the Authentication:Admins setting lists, separated by commas. An entry is either the
/// email of a Google account or a test user's token, such as "test:admin". Decided on each request from the setting
/// and the token, and never stored.
/// </summary>
public class Admins(string? setting)
{
    private readonly HashSet<string> entries = (setting ?? string.Empty)
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .ToHashSet(StringComparer.OrdinalIgnoreCase);

    public int Count => entries.Count;

    /// <summary>
    /// A test user is matched by name, and anyone else only by an email their sign-in says is verified, which the
    /// service user never has.
    /// </summary>
    public bool Includes(ClaimsPrincipal user)
    {
        var subject = user.FindFirstValue(AuthenticationSetup.SubjectClaim);

        return subject?.StartsWith(LocalTokenHandler.TestTokenPrefix, StringComparison.Ordinal) == true
            ? entries.Contains(subject)
            : user.HasClaim(claim => claim.Type == AuthenticationSetup.EmailVerifiedClaim)
                && user.FindFirstValue(AuthenticationSetup.EmailClaim) is { } email
                && entries.Contains(email);
    }
}
