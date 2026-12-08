-- The fingerprint of the recording an import made a segment from: the SHA-256 hash, in hexadecimal, of the
-- recording's name, start time and shot readings as read from the file. A later file's copy of the recording is
-- listed as already imported while a segment in the same project has it. Segments typed in by hand have none.
ALTER TABLE [dbo].[Segments]
    ADD [RecordingFingerprint] CHAR(64) NULL;
GO

CREATE NONCLUSTERED INDEX [IX_Segments_ProjectId_RecordingFingerprint]
    ON [dbo].[Segments] ([ProjectId] ASC, [RecordingFingerprint] ASC)
    WHERE [RecordingFingerprint] IS NOT NULL;
