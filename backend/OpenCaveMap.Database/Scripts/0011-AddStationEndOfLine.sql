-- Whether a station is an end of line: the permanent line physically stops there, with nothing continuing beyond it.
-- The surveyor marks it, and it is independent of open water. Existing stations are not an end of line.
ALTER TABLE [dbo].[Stations]
    ADD [EndOfLine] BIT NOT NULL
        CONSTRAINT [DF_Stations_EndOfLine] DEFAULT 0;
