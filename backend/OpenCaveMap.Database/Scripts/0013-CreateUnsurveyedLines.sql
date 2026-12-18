-- A line the surveyor saw off to the side of a shot and did not survey (ADR 0005). Position is a fraction along the
-- shot, 0 at the station it runs from and 1 at the one it runs to (ADR 0004), and the line starts OffsetDistance
-- metres (ADR 0001) from that point, in the compass direction OffsetDirection, and heads in the compass direction
-- Direction. All are set by eye on the segment map, so they're floats kept as sent, and the distance has no upper
-- limit. Each belongs to one shot and goes with it.
CREATE TABLE [dbo].[UnsurveyedLines] (
    [Id] INT IDENTITY(1,1) NOT NULL,
    [ShotId] INT NOT NULL,
    [Position] FLOAT NOT NULL,
    [OffsetDistance] FLOAT NOT NULL,
    [OffsetDirection] FLOAT NOT NULL,
    [Direction] FLOAT NOT NULL,
    [Note] NVARCHAR(500) NULL,
    CONSTRAINT [PK_UnsurveyedLines] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_UnsurveyedLines_Shots_ShotId] FOREIGN KEY ([ShotId])
        REFERENCES [dbo].[Shots] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [CK_UnsurveyedLines_Position] CHECK ([Position] >= 0 AND [Position] <= 1),
    CONSTRAINT [CK_UnsurveyedLines_OffsetDistance] CHECK ([OffsetDistance] >= 0),
    CONSTRAINT [CK_UnsurveyedLines_OffsetDirection] CHECK ([OffsetDirection] >= 0 AND [OffsetDirection] <= 360),
    CONSTRAINT [CK_UnsurveyedLines_Direction] CHECK ([Direction] >= 0 AND [Direction] <= 360)
);

CREATE NONCLUSTERED INDEX [IX_UnsurveyedLines_ShotId]
    ON [dbo].[UnsurveyedLines] ([ShotId] ASC);
