-- When each project and segment was added, recorded from now on. Those already there have no time, since nothing says
-- when they were added.
ALTER TABLE [dbo].[Projects]
    ADD [CreatedAt] DATETIMEOFFSET NULL;

ALTER TABLE [dbo].[Segments]
    ADD [CreatedAt] DATETIMEOFFSET NULL;
