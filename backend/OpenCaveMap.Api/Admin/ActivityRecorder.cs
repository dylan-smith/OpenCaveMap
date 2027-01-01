using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Admin;

/// <summary>
/// Records when users are active, for the Admin page: each UTC day they send a request on, and when they last sent
/// one, to about the hour.
/// </summary>
public sealed class ActivityRecorder : IDisposable
{
    private static readonly TimeSpan LastActivePrecision = TimeSpan.FromHours(1);

    // A page's first requests arrive together, so the day's first are let record it one at a time. Another instance of
    // the API could still be doing the same, which the ActiveDays primary key stops.
    private readonly SemaphoreSlim addingDay = new(1, 1);

    /// <summary>
    /// Records the request that is creating the user. It is saved with them.
    /// </summary>
    public static void RecordFirstRequest(User newUser, DateTimeOffset now)
    {
        newUser.LastActiveAt = now;
        newUser.ActiveDays.Add(new ActiveDay { Date = RecentDays.UtcDay(now) });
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
            await AddDayAsync(dbContext, user.Id, RecentDays.UtcDay(now), cancellationToken);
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

    private async Task AddDayAsync(
        OpenCaveMapDbContext dbContext,
        int userId,
        DateOnly date,
        CancellationToken cancellationToken)
    {
        await addingDay.WaitAsync(cancellationToken);
        try
        {
            if (await IsRecordedAsync(dbContext, userId, date, cancellationToken))
            {
                return;
            }

            var day = new ActiveDay { UserId = userId, Date = date };
            dbContext.ActiveDays.Add(day);
            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException)
            {
                // If another instance recorded the day first, there is nothing left to add. If it didn't, the save
                // failed for another reason, and that error is what is seen.
                dbContext.Entry(day).State = EntityState.Detached;

                if (!await IsRecordedAsync(dbContext, userId, date, cancellationToken))
                {
                    throw;
                }
            }
        }
        finally
        {
            addingDay.Release();
        }
    }

    private static Task<bool> IsRecordedAsync(
        OpenCaveMapDbContext dbContext,
        int userId,
        DateOnly date,
        CancellationToken cancellationToken)
    {
        return dbContext.ActiveDays.AnyAsync(day => day.UserId == userId && day.Date == date, cancellationToken);
    }
}
