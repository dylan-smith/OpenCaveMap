-- Gives every user who already has an account the sample project new users are given when they first sign in
-- (SampleProject.cs in the API). The rows are what the API writes for it: readings in metres (ADR 0001), stations
-- from position 0, shots from 1, and segments numbered in order from 1. This is a snapshot of the sample as it was
-- when this script shipped, and later changes to the sample don't reach it.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @Projects TABLE ([Id] INT NOT NULL);

INSERT INTO [dbo].[Projects] ([Name], [UserId], [UnitSystem], [LastSegmentNumber])
OUTPUT inserted.[Id] INTO @Projects ([Id])
SELECT N'Sample: Crystal Cave', [Id], N'Metric', 3
FROM [dbo].[Users];

DECLARE @Segments TABLE ([Id] INT NOT NULL, [Number] INT NOT NULL);

INSERT INTO [dbo].[Segments] ([ProjectId], [Number], [SurveyDate], [Name], [Note])
OUTPUT inserted.[Id], inserted.[Number] INTO @Segments ([Id], [Number])
SELECT project.[Id], segment.[Number], segment.[SurveyDate], segment.[Name], segment.[Note]
FROM @Projects AS project
CROSS JOIN (VALUES
    (1, CAST('2026-03-14' AS DATE), N'Main line upstream',
        N'Visibility about 12 m, light flow against us. Started at the T where the main line meets the upstream tunnel.'),
    (2, CAST('2026-03-14' AS DATE), NULL, NULL),
    (3, CAST('2026-04-02' AS DATE), N'Downstream to the sump',
        N'Second dive of the resurvey. Silted out on the way back, so the last shot was checked on the next dive.')
) AS segment ([Number], [SurveyDate], [Name], [Note]);

INSERT INTO [dbo].[Stations] ([SegmentId], [Position], [Depth], [Note])
SELECT segment.[Id], station.[Position], station.[Depth], station.[Note]
FROM @Segments AS segment
JOIN (VALUES
    (1, 0, CAST(16 AS DECIMAL(11, 6)), N'Tie-off at the T'),
    (1, 1, 16.5, NULL),
    (1, 2, 17.5, NULL),
    (1, 3, 18.5, N'line arrow'),
    (1, 4, 19, NULL),
    (1, 5, 18.5, N'jump left'),
    (1, 6, 19, NULL),
    (2, 0, 18.5, N'Jump from the main line'),
    (2, 1, 19.5, NULL),
    (2, 2, 20, NULL),
    (2, 3, 20, N'line ends, passage continues'),
    (3, 0, 16, NULL),
    (3, 1, 14.5, NULL),
    (3, 2, 13.5, N'cookie'),
    (3, 3, 12.5, NULL),
    (3, 4, 11.5, N'Sump pool, surface above')
) AS station ([SegmentNumber], [Position], [Depth], [Note])
    ON station.[SegmentNumber] = segment.[Number]
ORDER BY segment.[Id], station.[Position];

INSERT INTO [dbo].[Shots] ([SegmentId], [Position], [Distance], [Azimuth], [Note])
SELECT segment.[Id], shot.[Position], shot.[Distance], shot.[Azimuth], shot.[Note]
FROM @Segments AS segment
JOIN (VALUES
    (1, 1, CAST(12 AS DECIMAL(11, 6)), CAST(45 AS DECIMAL(6, 3)), CAST(NULL AS NVARCHAR(500))),
    (1, 2, 9, 62, NULL),
    (1, 3, 15, 78, NULL),
    (1, 4, 11.5, 110, N'restriction'),
    (1, 5, 12, 95, NULL),
    (1, 6, 6, 70, NULL),
    (2, 1, 6, 350, NULL),
    (2, 2, 9, 5, N'low bedding plane'),
    (2, 3, 7.5, 330, NULL),
    (3, 1, 15, 225, NULL),
    (3, 2, 12, 210, NULL),
    (3, 3, 18, 238, NULL),
    (3, 4, 10, 190, N'restriction')
) AS shot ([SegmentNumber], [Position], [Distance], [Azimuth], [Note])
    ON shot.[SegmentNumber] = segment.[Number]
ORDER BY segment.[Id], shot.[Position];

COMMIT TRANSACTION;
