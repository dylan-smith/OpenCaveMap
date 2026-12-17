-- Whether a station is in open water: no overhead above it, so a diver there can go straight up to the surface. The
-- surveyor marks it, and it is independent of the station's depth. Existing stations are not in open water.
ALTER TABLE [dbo].[Stations]
    ADD [OpenWater] BIT NOT NULL
        CONSTRAINT [DF_Stations_OpenWater] DEFAULT 0;
