-- Something a diver has fixed to the line at a point along a shot. For now every line marker is an arrow, so there is
-- no type column, and direction and colour are required. Position is a fraction along the shot, 0 at the station it
-- runs from and 1 at the one it runs to (ADR 0004), kept as sent. Each belongs to one shot and goes with it.
-- Ordinal counts from 0 among its shot's line markers, in the order they were last sent, so the one added or moved
-- last stays last. It isn't unique, because one save renumbers several rows together.
CREATE TABLE [dbo].[LineMarkers] (
    [Id] INT IDENTITY(1,1) NOT NULL,
    [ShotId] INT NOT NULL,
    [Ordinal] INT NOT NULL,
    [Position] FLOAT NOT NULL,
    [Direction] NVARCHAR(20) NOT NULL,
    [Colour] NVARCHAR(10) NOT NULL,
    [Note] NVARCHAR(500) NULL,
    CONSTRAINT [PK_LineMarkers] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_LineMarkers_Shots_ShotId] FOREIGN KEY ([ShotId])
        REFERENCES [dbo].[Shots] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [CK_LineMarkers_Position] CHECK ([Position] >= 0 AND [Position] <= 1),
    CONSTRAINT [CK_LineMarkers_Direction] CHECK ([Direction] IN (N'TowardsFrom', N'TowardsTo')),
    CONSTRAINT [CK_LineMarkers_Colour] CHECK (
        [Colour] IN (N'White', N'Yellow', N'Orange', N'Red', N'Pink', N'Green', N'Blue', N'Black'))
);

CREATE NONCLUSTERED INDEX [IX_LineMarkers_ShotId_Ordinal]
    ON [dbo].[LineMarkers] ([ShotId] ASC, [Ordinal] ASC);
