using Microsoft.EntityFrameworkCore;

namespace OpenCaveMap.Api.Data;

/// <summary>
/// Creates a row that requests arriving together would each find missing, as a page's first requests do. They are let
/// create it one at a time. Another instance of the API could still be doing the same, which a unique index or key on
/// the row has to stop.
/// </summary>
public sealed class CreateOnce : IDisposable
{
    private readonly SemaphoreSlim creating = new(1, 1);

    /// <summary>
    /// What find returns, or what create does when it returns null. A create that another instance was ahead of is
    /// dropped, along with everything else the context had yet to save.
    /// </summary>
    public async Task<T> FindOrCreateAsync<T>(
        OpenCaveMapDbContext dbContext,
        Func<Task<T?>> find,
        Func<Task<T>> create,
        CancellationToken cancellationToken)
        where T : struct
    {
        await creating.WaitAsync(cancellationToken);
        try
        {
            return await find() ?? await create();
        }
        catch (DbUpdateException)
        {
            dbContext.ChangeTracker.Clear();

            // If there is still no such row, the save failed for another reason, and that error is what is seen.
            if (await find() is not { } found)
            {
                throw;
            }

            return found;
        }
        finally
        {
            creating.Release();
        }
    }

    public void Dispose()
    {
        creating.Dispose();
    }
}
