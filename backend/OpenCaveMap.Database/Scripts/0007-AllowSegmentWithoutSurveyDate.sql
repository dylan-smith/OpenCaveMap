-- A segment's survey date may be unknown: a surveyor can save a segment without one and give it one later. Existing
-- segments keep their dates.
ALTER TABLE [dbo].[Segments]
    ALTER COLUMN [SurveyDate] DATE NULL;
