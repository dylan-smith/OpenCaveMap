namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A connection of the project: two stations, in different segments, that are the same point in the cave. It has no
/// direction: StationId is the lower of the two ids.
/// </summary>
public record ConnectionResponse(int Id, int StationId, int OtherStationId);
