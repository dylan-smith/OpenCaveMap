using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Connections;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// Segments are only reached through their project. Every action looks the project up first, and answers 404 when it
/// isn't the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current user,
/// and every query for segments to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/segments")]
public class SegmentsController(OpenCaveMapDbContext dbContext, ILogger<SegmentsController> logger) : ControllerBase
{
    /// <summary>
    /// The project's segments, highest number first, with total lengths and readings in the project's unit system.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<SegmentSummary>>> GetAll(int projectId)
    {
        if (await dbContext.Projects.FindUnitSystemAsync(projectId) is not UnitSystem unitSystem)
        {
            logger.LogWarning("Project {ProjectId} not found for listing segments", projectId);
            return NotFound();
        }

        // Only the readings, not the notes, and split, so the stations and shots of every segment come in one query
        // each, not one per segment.
        var segments = await dbContext.Segments
            .AsNoTracking()
            .Where(segment => segment.ProjectId == projectId)
            .OrderByDescending(segment => segment.Number)
            .Select(segment => new SegmentInMetres(
                segment.Id,
                segment.Number,
                segment.Name,
                segment.SurveyDate,
                segment.Stations
                    .OrderBy(station => station.Position)
                    .Select(station => new StationInMetres(station.Depth, station.OpenWater, station.StationType))
                    .ToList(),
                segment.Shots
                    .OrderBy(shot => shot.Position)
                    .Select(shot => new ShotInMetres(shot.Distance, shot.Azimuth, shot.Type))
                    .ToList()))
            .AsSplitQuery()
            .ToListAsync();

        logger.LogInformation("Retrieved {Count} segments in project {ProjectId}", segments.Count, projectId);

        return Ok(segments.Select(segment => SegmentSummaryMapping.Of(segment, unitSystem)));
    }

    /// <summary>
    /// The segment the entry screen starts from: the number it will get, no survey date (the entry screen fills in
    /// the date on the surveyor's device), the project's unit system, two blank stations and one blank shot.
    /// </summary>
    [HttpGet("new")]
    public async Task<ActionResult<SegmentResponse>> GetNew(int projectId)
    {
        var project = await dbContext.Projects
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == projectId);

        if (project is null)
        {
            logger.LogWarning("Project {ProjectId} not found for a new segment", projectId);
            return NotFound();
        }

        var number = project.LastSegmentNumber + 1;

        return Ok(new SegmentResponse(
            Id: null,
            number,
            SurveyDate: null,
            Name: null,
            Note: null,
            project.UnitSystem,
            [BlankStation(), BlankStation()],
            [new ShotResponse(
                Id: null, Distance: null, Azimuth: null, ShotType.Permanent, Note: null, LineMarkers: [], UnsurveyedLines: [])]));

        static StationResponse BlankStation()
        {
            return new StationResponse(
                Id: null, Depth: null, Note: null, OpenWater: false, StationType: StationType.None, Connections: []);
        }
    }

    [HttpPost]
    public async Task<ActionResult<SegmentResponse>> Create(int projectId, [FromBody] SegmentRequest request)
    {
        var project = await dbContext.Projects.FirstOrDefaultAsync(item => item.Id == projectId);

        if (project is null)
        {
            logger.LogWarning("Project {ProjectId} not found for segment creation", projectId);
            return NotFound();
        }

        var input = SegmentValidator.Validate(request, ModelState);

        if (input is null)
        {
            logger.LogWarning("Segment creation in project {ProjectId} failed validation", projectId);
            return ValidationProblem(ModelState);
        }

        var segment = SegmentFactory.Create(input);
        segment.ProjectId = projectId;

        dbContext.Segments.Add(segment);
        await SegmentNumbering.SaveWithNextNumbersAsync(dbContext, project, [segment], logger);

        logger.LogInformation(
            "Created segment {SegmentId} with number {SegmentNumber} in project {ProjectId}",
            segment.Id, segment.Number, projectId);

        // A new segment starts unconnected.
        return CreatedAtAction(
            nameof(GetById), new { projectId, segmentId = segment.Id }, ToResponse(segment, project.UnitSystem, NoConnections));
    }

    /// <summary>
    /// The segment, with its readings in the project's unit system.
    /// </summary>
    [HttpGet("{segmentId:int}")]
    public async Task<ActionResult<SegmentResponse>> GetById(int projectId, int segmentId)
    {
        if (await FindSegmentAsync(projectId, segmentId, tracking: false) is not var (segment, unitSystem))
        {
            logger.LogWarning("Segment {SegmentId} not found in project {ProjectId}", segmentId, projectId);
            return NotFound();
        }

        return Ok(ToResponse(segment, unitSystem, await ConnectionsOfAsync(segment)));
    }

    /// <summary>
    /// Replaces the whole segment. Stations, shots, line markers and unsurveyed lines sent with an identity keep it,
    /// ones without are new, and saved ones left out are removed, a station with its connections. A line marker or
    /// unsurveyed line sent under a different shot of the segment moves to it.
    /// The response is in the project's unit system, whichever one the request was in.
    /// </summary>
    [HttpPut("{segmentId:int}")]
    public async Task<ActionResult<SegmentResponse>> Replace(int projectId, int segmentId, [FromBody] SegmentRequest request)
    {
        if (await FindSegmentAsync(projectId, segmentId, tracking: true) is not var (segment, unitSystem))
        {
            logger.LogWarning("Segment {SegmentId} not found in project {ProjectId} for replacement", segmentId, projectId);
            return NotFound();
        }

        var input = SegmentValidator.Validate(request, ModelState, replacing: segment);

        if (input is null)
        {
            logger.LogWarning("Replacement of segment {SegmentId} in project {ProjectId} failed validation", segmentId, projectId);
            return ValidationProblem(ModelState);
        }

        // One save, so the replacement either wholly happens or changes nothing. A station left out takes its
        // connections with it, and one kept keeps them.
        var keptStations = input.Stations.Select(station => station.Id).OfType<int>().ToHashSet();
        await StationConnections.RemoveAsync(
            dbContext, [.. segment.Stations.Select(station => station.Id).Where(id => !keptStations.Contains(id))]);
        SegmentReplacement.Apply(segment, input);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Replaced segment {SegmentId} in project {ProjectId}", segmentId, projectId);

        return Ok(ToResponse(segment, unitSystem, await ConnectionsOfAsync(segment)));
    }

    /// <summary>
    /// Deletes the segment with its stations and shots, and its stations' connections. Its number isn't reused, since
    /// the project's counter only goes up.
    /// </summary>
    [HttpDelete("{segmentId:int}")]
    public async Task<IActionResult> Delete(int projectId, int segmentId)
    {
        // Loaded with its stations, shots, line markers and unsurveyed lines, so they're removed with it even where the
        // database doesn't cascade.
        if (await FindSegmentAsync(projectId, segmentId, tracking: true) is not var (segment, _))
        {
            logger.LogWarning("Segment {SegmentId} not found in project {ProjectId} for deletion", segmentId, projectId);
            return NotFound();
        }

        await StationConnections.RemoveAsync(dbContext, [.. segment.Stations.Select(station => station.Id)]);
        dbContext.Segments.Remove(segment);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Deleted segment {SegmentId} in project {ProjectId}", segmentId, projectId);

        return NoContent();
    }

    // The segment with its stations, shots, line markers and unsurveyed lines, and its project's unit system, or null
    // unless both the project is the current user's and the segment belongs to it.
    private async Task<(Segment Segment, UnitSystem UnitSystem)?> FindSegmentAsync(int projectId, int segmentId, bool tracking)
    {
        if (await dbContext.Projects.FindUnitSystemAsync(projectId) is not UnitSystem unitSystem)
        {
            return null;
        }

        var segments = tracking ? dbContext.Segments : dbContext.Segments.AsNoTracking();

        var segment = await segments
            .Include(item => item.Stations)
            .Include(item => item.Shots)
            .ThenInclude(shot => shot.LineMarkers)
            .Include(item => item.Shots)
            .ThenInclude(shot => shot.UnsurveyedLines)
            .AsSplitQuery()
            .FirstOrDefaultAsync(item => item.Id == segmentId && item.ProjectId == projectId);

        return segment is null ? null : (segment, unitSystem);
    }

    // No station's connections, for a segment that has none yet.
    private static readonly ILookup<int, StationConnectionResponse> NoConnections =
        Array.Empty<StationConnectionResponse>().ToLookup(connection => connection.StationId);

    // The segment's stations' connections, keyed by station.
    private Task<ILookup<int, StationConnectionResponse>> ConnectionsOfAsync(Segment segment)
    {
        return ConnectedStations.OfStationsAsync(
            dbContext, segment.ProjectId, [.. segment.Stations.Select(station => station.Id)]);
    }

    // Depths and distances, and unsurveyed lines' offset distances, are converted to the project's unit system. Each
    // station has its connections from the lookup.
    private static SegmentResponse ToResponse(
        Segment segment, UnitSystem unitSystem, ILookup<int, StationConnectionResponse> connections)
    {
        return new SegmentResponse(
            segment.Id,
            segment.Number,
            segment.SurveyDate,
            segment.Name,
            segment.Note,
            unitSystem,
            [.. segment.Stations
                .OrderBy(station => station.Position)
                .Select(station => new StationResponse(
                    station.Id,
                    LengthUnits.FromMetres(station.Depth, unitSystem),
                    station.Note,
                    station.OpenWater,
                    station.StationType,
                    [.. connections[station.Id]]))],
            [.. segment.Shots
                .OrderBy(shot => shot.Position)
                .Select(shot => new ShotResponse(
                    shot.Id,
                    LengthUnits.FromMetres(shot.Distance, unitSystem),
                    shot.Azimuth,
                    shot.Type,
                    shot.Note,
                    [.. shot.LineMarkers
                        .OrderBy(lineMarker => lineMarker.Id)
                        .Select(lineMarker => new LineMarkerResponse(
                            lineMarker.Id,
                            lineMarker.Position,
                            lineMarker.Type,
                            lineMarker.Direction,
                            lineMarker.Color,
                            lineMarker.Note))],
                    [.. shot.UnsurveyedLines
                        .OrderBy(unsurveyedLine => unsurveyedLine.Id)
                        .Select(unsurveyedLine => new UnsurveyedLineResponse(
                            unsurveyedLine.Id,
                            unsurveyedLine.Position,
                            LengthUnits.FromMetres(unsurveyedLine.OffsetDistance, unitSystem),
                            unsurveyedLine.OffsetDirection,
                            unsurveyedLine.Direction,
                            unsurveyedLine.Note))]))]);
    }
}
