-- Whether a station is an end of line, a T (where another line is tied into this one), or neither. It replaces the
-- end-of-line flag, so a station is never both. Existing ends of line keep their mark, and every other station is
-- neither. The default only fills the existing rows: every station the API saves is given its type.
ALTER TABLE [dbo].[Stations]
    ADD [StationType] NVARCHAR(10) NOT NULL
        CONSTRAINT [DF_Stations_StationType] DEFAULT N'None'
        CONSTRAINT [CK_Stations_StationType] CHECK ([StationType] IN (N'None', N'EndOfLine', N'T'));
GO

UPDATE [dbo].[Stations] SET [StationType] = N'EndOfLine' WHERE [EndOfLine] = 1;

ALTER TABLE [dbo].[Stations] DROP CONSTRAINT [DF_Stations_StationType];

ALTER TABLE [dbo].[Stations] DROP CONSTRAINT [DF_Stations_EndOfLine];

ALTER TABLE [dbo].[Stations] DROP COLUMN [EndOfLine];
