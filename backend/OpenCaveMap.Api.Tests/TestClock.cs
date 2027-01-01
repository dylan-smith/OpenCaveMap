namespace OpenCaveMap.Api.Tests;

// The API's clock for a test that sets the time: it stands still until the test moves it.
internal sealed class TestClock(DateTimeOffset now) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = now;

    public override DateTimeOffset GetUtcNow()
    {
        return Now;
    }
}
