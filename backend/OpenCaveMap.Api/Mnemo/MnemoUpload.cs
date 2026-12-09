using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace OpenCaveMap.Api.Mnemo;

/// <summary>
/// Reads a Mnemo file uploaded to the API. A file that is too large or can't be read gets a message keyed by
/// <see cref="Field"/>. That the file is sent is the contract's rule, with <see cref="Missing"/> as its message.
/// </summary>
public static class MnemoUpload
{
    public const string Field = "file";

    public const string Missing = "Choose a Mnemo file.";

    // The largest file read. A device's file of 67 recordings is under 100 KB.
    public const int MaxBytes = 1024 * 1024;

    /// <summary>
    /// The file's recordings, or null after adding a message to <paramref name="modelState"/>.
    /// </summary>
    public static async Task<IReadOnlyList<Recording>?> ReadAsync(IFormFile file, ModelStateDictionary modelState)
    {
        if (file.Length > MaxBytes)
        {
            modelState.AddModelError(Field, "This file is too large. A Mnemo file can be at most 1 MB.");
            return null;
        }

        using var content = new MemoryStream((int)file.Length);
        await file.CopyToAsync(content);

        if (!MnemoFile.TryRead(content.ToArray(), out var recordings, out var refusal))
        {
            modelState.AddModelError(Field, refusal);
            return null;
        }

        return recordings;
    }
}
