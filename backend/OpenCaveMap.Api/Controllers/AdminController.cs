using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OpenCaveMap.Api.Admin;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;

namespace OpenCaveMap.Api.Controllers;

/// <summary>
/// The Admin page's data, for admins only.
/// </summary>
[ApiController]
[Authorize(AdminSetup.AdminPolicy)]
[Route("api/admin")]
public class AdminController(OpenCaveMapDbContext dbContext, TimeProvider timeProvider) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AdminResponse>> Get(CancellationToken cancellationToken)
    {
        return Ok(await dbContext.GetAdminResponseAsync(timeProvider.GetUtcNow(), cancellationToken));
    }
}
