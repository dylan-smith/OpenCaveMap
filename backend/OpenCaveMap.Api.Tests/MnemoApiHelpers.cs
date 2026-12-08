using System.Globalization;
using System.Net.Http.Headers;

namespace OpenCaveMap.Api.Tests;

// What the Mnemo tests that go over HTTP share: the excerpt, and sending it as a browser sends a picked file.
internal static class MnemoApiHelpers
{
    public static readonly byte[] Excerpt = File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "MnemoExcerpt.dmp"));

    // The file as one part of a multipart form, named file, with the fields as the form's other parts. Null sends the
    // form without the file.
    public static async Task<HttpResponseMessage> PostFileAsync(
        HttpClient client, string url, byte[]? file, IEnumerable<KeyValuePair<string, string>>? fields = null)
    {
        using var form = new MultipartFormDataContent();
        if (file is not null)
        {
            var part = new ByteArrayContent(file);
            part.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
            form.Add(part, "file", "MNEMO.DMP");
        }
        else
        {
            form.Add(new StringContent(""), "other");
        }

        foreach (var (name, value) in fields ?? [])
        {
            form.Add(new StringContent(value), name);
        }

        return await client.PostAsync(url, form);
    }

    // Each choice as the screen sends it: the form fields recordings[i].position and recordings[i].surveyDate. A null
    // date is left out.
    public static Task<HttpResponseMessage> ImportAsync(
        HttpClient client, int projectId, byte[] file, params (int Position, string? SurveyDate)[] choices)
    {
        var fields = choices.SelectMany((choice, index) =>
        {
            var key = string.Create(CultureInfo.InvariantCulture, $"recordings[{index}]");
            KeyValuePair<string, string>[] position =
                [new($"{key}.position", choice.Position.ToString(CultureInfo.InvariantCulture))];
            return choice.SurveyDate is null ? position : [.. position, new($"{key}.surveyDate", choice.SurveyDate)];
        });

        return PostFileAsync(client, $"/api/projects/{projectId}/segments/mnemo/import", file, fields);
    }

    public static Task<HttpResponseMessage> ListAsync(HttpClient client, int projectId, byte[]? file)
    {
        return PostFileAsync(client, $"/api/projects/{projectId}/segments/mnemo/recordings", file);
    }
}
