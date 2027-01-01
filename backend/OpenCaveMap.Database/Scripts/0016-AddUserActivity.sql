-- When each user uses the app, recorded from now on: nothing is filled in for the time before.
-- LastActiveAt is when a user last sent a signed-in request, kept to about the hour.
ALTER TABLE [dbo].[Users]
    ADD [LastActiveAt] DATETIMEOFFSET NULL;

-- A UTC day on which a user sent at least one signed-in request. Kept for as long as the user is, and goes with them.
CREATE TABLE [dbo].[ActiveDays] (
    [UserId] INT NOT NULL,
    [Date] DATE NOT NULL,
    CONSTRAINT [PK_ActiveDays] PRIMARY KEY CLUSTERED ([UserId] ASC, [Date] ASC),
    CONSTRAINT [FK_ActiveDays_Users_UserId] FOREIGN KEY ([UserId])
        REFERENCES [dbo].[Users] ([Id]) ON DELETE CASCADE
);
