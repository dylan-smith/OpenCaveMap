-- A connection: a station in one segment and a station in another segment of the same project are the same point in
-- the cave. It has no direction, so a pair is stored once, with the lower station id first. It belongs to its project
-- and goes with it by the cascade. SQL Server refuses a second cascade path to this table, so the two stations' keys
-- don't cascade: the API removes a station's connections in the same save that removes the station, when its segment
-- is deleted or saved without it.
CREATE TABLE [dbo].[Connections] (
    [Id] INT IDENTITY(1,1) NOT NULL,
    [ProjectId] INT NOT NULL,
    [StationId] INT NOT NULL,
    [OtherStationId] INT NOT NULL,
    CONSTRAINT [PK_Connections] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_Connections_Projects_ProjectId] FOREIGN KEY ([ProjectId])
        REFERENCES [dbo].[Projects] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_Connections_Stations_StationId] FOREIGN KEY ([StationId])
        REFERENCES [dbo].[Stations] ([Id]),
    CONSTRAINT [FK_Connections_Stations_OtherStationId] FOREIGN KEY ([OtherStationId])
        REFERENCES [dbo].[Stations] ([Id]),
    CONSTRAINT [CK_Connections_StationOrder] CHECK ([StationId] < [OtherStationId])
);

CREATE NONCLUSTERED INDEX [IX_Connections_ProjectId]
    ON [dbo].[Connections] ([ProjectId] ASC);

CREATE UNIQUE NONCLUSTERED INDEX [IX_Connections_StationId_OtherStationId]
    ON [dbo].[Connections] ([StationId] ASC, [OtherStationId] ASC);

CREATE NONCLUSTERED INDEX [IX_Connections_OtherStationId]
    ON [dbo].[Connections] ([OtherStationId] ASC);
