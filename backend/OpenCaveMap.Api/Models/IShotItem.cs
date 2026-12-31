namespace OpenCaveMap.Api.Models;

/// <summary>
/// Something a shot has a list of, which belongs to it and can move to another: a line marker or an unsurveyed line.
/// </summary>
public interface IShotItem
{
    int Id { get; }

    int ShotId { get; set; }
}
