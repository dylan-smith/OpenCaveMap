using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Converting depths and distances between metres and a unit system, which never rounds.
public class LengthUnitsTests
{
    [Theory]
    [InlineData(UnitSystem.Metric, "12.3", "12.3")]
    [InlineData(UnitSystem.Imperial, "30", "9.144")]
    [InlineData(UnitSystem.Imperial, "1.234567", "0.3762960216")]
    public void ToMetres_ConvertsFromTheUnitSystem_Unrounded(UnitSystem unitSystem, string value, string metres)
    {
        Assert.Equal(Number(metres), LengthUnits.ToMetres(Number(value), unitSystem));
    }

    // 12.3 metres is as many feet as a decimal holds.
    [Theory]
    [InlineData(UnitSystem.Metric, "12.3", "12.3")]
    [InlineData(UnitSystem.Imperial, "9.144", "30")]
    [InlineData(UnitSystem.Imperial, "0.04572", "0.15")]
    [InlineData(UnitSystem.Imperial, "12.3", "40.354330708661417322834645669")]
    public void FromMetres_ConvertsToTheUnitSystem_Unrounded(UnitSystem unitSystem, string metres, string value)
    {
        Assert.Equal(Number(value), LengthUnits.FromMetres(Number(metres), unitSystem));
    }
}
