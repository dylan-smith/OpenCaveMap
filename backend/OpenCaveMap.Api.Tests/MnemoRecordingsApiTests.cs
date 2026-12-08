using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Listing the recordings in a Mnemo file, over HTTP. How the file is read is in MnemoFileTests: these use its excerpt
// only to show that the reading is wired in.
public class MnemoRecordingsApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly byte[] Excerpt = File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "MnemoExcerpt.dmp"));

    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // B01's clock was unset, and B52's depths are all just above the surface.
    [Fact]
    public async Task List_ReturnsEachRecordingInFileOrder_WithItsShotCountTotalLengthAndMaximumDepth()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ListAsync(client, projectId, Excerpt);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        AssertJson(
            """
            [
              { "position": 0, "name": "B01", "date": null, "shotCount": 1, "totalLength": 2.98, "maxDepth": 0.02, "unitSystem": "metric" },
              { "position": 1, "name": "B03", "date": "2026-03-06", "shotCount": 2, "totalLength": 15.84, "maxDepth": 6.99, "unitSystem": "metric" },
              { "position": 2, "name": "B52", "date": "2026-11-09", "shotCount": 1, "totalLength": 2.29, "maxDepth": 0, "unitSystem": "metric" }
            ]
            """,
            await response.Content.ReadFromJsonAsync<JsonNode>());
    }

    [Fact]
    public async Task List_GivesLengthsAndDepthsInFeet_ForAnImperialProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await SetUnitSystemAsync(client, projectId, "imperial");

        var response = await ListAsync(client, projectId, Excerpt);

        var b03 = (await response.Content.ReadFromJsonAsync<JsonNode>())![1]!;
        Assert.Equal(51.9685039370m, Math.Round((decimal)b03["totalLength"]!, 10));
        Assert.Equal(22.9330708661m, Math.Round((decimal)b03["maxDepth"]!, 10));
        Assert.Equal("imperial", (string?)b03["unitSystem"]);
    }

    [Fact]
    public async Task List_IsNotFound_ForAnotherUsersProject()
    {
        using var owner = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(owner);
        using var other = TestApi.SignInAsNewUser(webFactory);

        var response = await ListAsync(other, projectId, Excerpt);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    public static TheoryData<string, byte[]?, string> RefusedFiles => new()
    {
        { "No file", null, "Choose a Mnemo file." },
        { "Not a Mnemo file", Encoding.ASCII.GetBytes("Not a Mnemo file"), "This file can't be read. It isn't a complete Mnemo version 5 file." },
        // The excerpt, padded with spaces to one byte over 1 MB, so only its size is wrong.
        { "Over 1 MB", [.. Excerpt, .. Enumerable.Repeat((byte)' ', (1024 * 1024) - Excerpt.Length + 1)], "This file is too large. A Mnemo file can be at most 1 MB." },
    };

    [Theory]
    [MemberData(nameof(RefusedFiles))]
    public async Task List_RefusesTheFile_WithAMessageKeyedToIt(string refusal, byte[]? file, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ListAsync(client, projectId, file);

        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, refusal);
        await AssertValidationErrorsAsync(response, new() { ["file"] = [message] });
    }

    // The file as a browser sends a picked file: one part of a multipart form, named file. Null sends the form
    // without it.
    private static async Task<HttpResponseMessage> ListAsync(HttpClient client, int projectId, byte[]? file)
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

        return await client.PostAsync($"/api/projects/{projectId}/segments/mnemo/recordings", form);
    }
}
