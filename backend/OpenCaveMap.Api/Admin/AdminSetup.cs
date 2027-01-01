namespace OpenCaveMap.Api.Admin;

public static class AdminSetup
{
    /// <summary>
    /// The policy of every endpoint only an admin may use. Any other signed-in user gets a 403.
    /// </summary>
    public const string AdminPolicy = "Admin";

    public static IServiceCollection AddAdmins(this IServiceCollection services, IConfiguration configuration)
    {
        var admins = new Admins(configuration["Authentication:Admins"]);
        Console.WriteLine($"[Startup] Admins listed: {admins.Count}.");

        services.AddSingleton(admins);
        services.AddSingleton<ActivityRecorder>();
        services.AddAuthorizationBuilder()
            .AddPolicy(AdminPolicy, policy => policy
                .RequireAuthenticatedUser()
                .RequireAssertion(context => admins.Includes(context.User)));

        return services;
    }
}
