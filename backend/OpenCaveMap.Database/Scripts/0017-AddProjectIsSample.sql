-- Whether a project started as the sample project every new user is given, so the Admin page can leave it out of its
-- counts. The API sets it on the one it gives a new user, and it never changes, whatever the user does to the project.
-- Nothing but its name tells an existing sample apart, so one renamed before this script counts as the user's own.
ALTER TABLE [dbo].[Projects]
    ADD [IsSample] BIT NOT NULL
        CONSTRAINT [DF_Projects_IsSample] DEFAULT 0;
GO

UPDATE [dbo].[Projects] SET [IsSample] = 1 WHERE [Name] = N'Sample: Crystal Cave';
