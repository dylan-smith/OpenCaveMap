-- Whether a shot was surveyed along line left in the cave or along a temporary jump line. Existing shots are
-- permanent.
ALTER TABLE [dbo].[Shots]
    ADD [Type] NVARCHAR(10) NOT NULL
        CONSTRAINT [DF_Shots_Type] DEFAULT N'Permanent'
        CONSTRAINT [CK_Shots_Type] CHECK ([Type] IN (N'Permanent', N'Jump'));
