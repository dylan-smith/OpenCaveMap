using System.Text.Json.Nodes;

namespace OpenCaveMap.Api.Tests;

// Line markers and unsurveyed lines as the requests have them: in a shot of the segment they are saved with, where a new
// one has a null id, or sent on their own with the id of the shot they are on.
internal static class ShotItemBodies
{
    public static JsonObject LineMarker(
        int? id, double position, string type, string? direction, string color, string? note)
    {
        return With("id", id, LineMarkerFields(position, type, direction, color, note));
    }

    public static JsonObject LineMarkerOnShot(
        int shotId, double position, string type, string? direction, string color, string? note)
    {
        return With("shotId", shotId, LineMarkerFields(position, type, direction, color, note));
    }

    public static JsonObject UnsurveyedLine(
        int? id, double position, double offsetDistance, double offsetDirection, double direction, string? note)
    {
        return With("id", id, UnsurveyedLineFields(position, offsetDistance, offsetDirection, direction, note));
    }

    public static JsonObject UnsurveyedLineOnShot(
        int shotId, double position, double offsetDistance, double offsetDirection, double direction, string? note)
    {
        return With("shotId", shotId, UnsurveyedLineFields(position, offsetDistance, offsetDirection, direction, note));
    }

    private static JsonObject With(string field, int? value, JsonObject body)
    {
        body[field] = value;
        return body;
    }

    private static JsonObject LineMarkerFields(
        double position, string type, string? direction, string color, string? note)
    {
        return new JsonObject
        {
            ["position"] = position,
            ["type"] = type,
            ["direction"] = direction,
            ["color"] = color,
            ["note"] = note,
        };
    }

    private static JsonObject UnsurveyedLineFields(
        double position, double offsetDistance, double offsetDirection, double direction, string? note)
    {
        return new JsonObject
        {
            ["position"] = position,
            ["offsetDistance"] = offsetDistance,
            ["offsetDirection"] = offsetDirection,
            ["direction"] = direction,
            ["note"] = note,
        };
    }
}
