-- Whether a line marker is an arrow, a cookie or a REM. Existing line markers are arrows. Only an arrow points a way,
-- so a line marker has a direction exactly when it is an arrow. The default only fills the existing rows: every line
-- marker the API saves is given its type.
ALTER TABLE [dbo].[LineMarkers]
    ADD [Type] NVARCHAR(10) NOT NULL
        CONSTRAINT [DF_LineMarkers_Type] DEFAULT N'Arrow'
        CONSTRAINT [CK_LineMarkers_Type] CHECK ([Type] IN (N'Arrow', N'Cookie', N'REM'));
GO

ALTER TABLE [dbo].[LineMarkers] DROP CONSTRAINT [DF_LineMarkers_Type];

-- The direction's check is dropped while the column changes, since a column can't be altered while a check uses it.
ALTER TABLE [dbo].[LineMarkers] DROP CONSTRAINT [CK_LineMarkers_Direction];

ALTER TABLE [dbo].[LineMarkers] ALTER COLUMN [Direction] NVARCHAR(20) NULL;
GO

ALTER TABLE [dbo].[LineMarkers]
    ADD CONSTRAINT [CK_LineMarkers_Direction] CHECK ([Direction] IN (N'TowardsFrom', N'TowardsTo')),
        CONSTRAINT [CK_LineMarkers_TypeDirection] CHECK (
            ([Type] = N'Arrow' AND [Direction] IS NOT NULL) OR ([Type] <> N'Arrow' AND [Direction] IS NULL));
