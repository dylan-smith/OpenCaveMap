using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using static OpenCaveMap.Api.Activity.UtcDays;

namespace OpenCaveMap.Api.Activity;

/// <summary>
/// Records when users are active, for the Admin page: each UTC day they send a request on, and when they last sent
/// one, to about the hour.
/// </summary>
public sealed class ActivityRecorder : IDisposable
{
    private static readonly TimeSpan LastActivePrecision = TimeSpan.FromHours(1);

    private readonly CreateOnce addingDay = new();

    /// <summary>
    /// Records the request that is creating the user. It is saved with them.
    /// </summary>
    public static void RecordFirstRequest(User newUser, DateTimeOffset now)
    {
        newUser.LastActiveAt = now;
        newUser.ActiveDays.Add(new ActiveDay { Date = UtcDay(now) });
    }

    /// <summary>
    /// Records a request from a user who was already there. dayRecorded says whether today was already one of their
    /// active days when they were looked up. Most requests have nothing to record, and don't touch the database.
    /// </summary>
    public async Task RecordRequestAsync(
        OpenCaveMapDbContext dbContext,
        User user,
        bool dayRecorded,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (user.LastActiveAt is not { } lastActiveAt || now - lastActiveAt > LastActivePrecision)
        {
            user.LastActiveAt = now;
        }

        if (!dayRecorded)
        {
            await AddDayAsync(dbContext, user.Id, UtcDay(now), cancellationToken);
        }

        // What saving the day didn't save with it.
        if (dbContext.ChangeTracker.HasChanges())
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public void Dispose()
    {
        addingDay.Dispose();
    }

    // Saves the last active time with the day. If another instance adds the day first, it has saved that time too.
    private Task<DateOnly> AddDayAsync(
        OpenCaveMapDbContext dbContext,
        int userId,
        DateOnly date,
        CancellationToken cancellationToken)
    {
        return addingDay.FindOrCreateAsync(
            dbContext,
            find: () => dbContext.ActiveDays
                .Where(day => day.UserId == userId && day.Date == date)
                .Select(day => (DateOnly?)day.Date)
                .FirstOrDefaultAsync(cancellationToken),
            create: async () =>
            {
                dbContext.ActiveDays.Add(new ActiveDay { UserId = userId, Date = date });
                await dbContext.SaveChangesAsync(cancellationToken);
                return date;
            },
            cancellationToken);
    }
}

