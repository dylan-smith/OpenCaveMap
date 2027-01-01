using Microsoft.AspNetCore.Mvc;
using OpenCaveMap.Api.Admin;
using OpenCaveMap.Api.Authentication;
using OpenCaveMap.Api.Contracts;

namespace OpenCaveMap.Api.Controllers;

/// <summary>
/// The signed-in user, so the frontend can check a saved sign-in is still good and knows whether they are an admin.
/// </summary>
[ApiController]
[Route("api/me")]
public class MeController(Admins admins) : ControllerBase
{
    [HttpGet]
    public ActionResult<MeResponse> Get()
    {
        return Ok(new MeResponse(
            User.FindFirst(AuthenticationSetup.NameClaim)?.Value,
            User.FindFirst(AuthenticationSetup.EmailClaim)?.Value,
            admins.Includes(User)));
    }
}
