using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Authentication;
using OpenCaveMap.Api.Mnemo;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Data;

/// <remarks>
/// Projects belong to a user. A query filter only shows the current user's, and new ones are given the current user
/// when they're saved, so the controllers never handle the owner themselves. Segments, their shots' line markers and
/// unsurveyed lines, and connections are filtered to the current user's projects in the same way.
/// </remarks>
public class OpenCaveMapDbContext(DbContextOptions<OpenCaveMapDbContext> options, CurrentUser currentUser) : DbContext(options)
{
    // Read by the query filters each time a query runs, so it's this request's user.
    private int? CurrentUserId => currentUser.UserId;

    public DbSet<User> Users => Set<User>();

    public DbSet<ActiveDay> ActiveDays => Set<ActiveDay>();

    public DbSet<Project> Projects => Set<Project>();

    public DbSet<Segment> Segments => Set<Segment>();

    public DbSet<Connection> Connections => Set<Connection>();

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        AssignOwner();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        AssignOwner();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    private void AssignOwner()
    {
        foreach (var entry in ChangeTracker.Entries().Where(entry => entry.State == EntityState.Added))
        {
            if (entry.Entity is not Project project)
            {
                continue;
            }

            // A new user's sample project is saved with the user, who is not the current user yet, so it keeps the
            // owner it was given. No other project may be given one.
            if (project.User is { } owner)
            {
                if (Entry(owner).State != EntityState.Added)
                {
                    throw new InvalidOperationException("Only a user saved with a project can be given it.");
                }

                continue;
            }

            project.UserId = CurrentUserId ?? throw NoCurrentUser();
        }

        static InvalidOperationException NoCurrentUser()
        {
            return new("Projects can only be saved for a signed-in user.");
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>()
            .HasIndex(user => user.Subject)
            .IsUnique();

        modelBuilder.Entity<User>()
            .Property(user => user.Subject)
            .HasMaxLength(255)
            .IsRequired();

        modelBuilder.Entity<User>()
            .Property(user => user.Email)
            .HasMaxLength(320);

        modelBuilder.Entity<User>()
            .Property(user => user.DisplayName)
            .HasMaxLength(200);

        modelBuilder.Entity<User>()
            .HasMany(user => user.ActiveDays)
            .WithOne()
            .HasForeignKey(day => day.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ActiveDay>()
            .HasKey(day => new { day.UserId, day.Date });

        modelBuilder.Entity<Project>()
            .HasQueryFilter(project => project.UserId == CurrentUserId);

        modelBuilder.Entity<Project>()
            .HasOne(project => project.User)
            .WithMany()
            .HasForeignKey(project => project.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Names only have to be unique among one user's projects.
        modelBuilder.Entity<Project>()
            .HasIndex(project => new { project.UserId, project.Name })
            .IsUnique();

        modelBuilder.Entity<Project>()
            .Property(project => project.Name)
            .HasMaxLength(200)
            .IsRequired();

        // Stored by name, so the database reads the same as the JSON.
        modelBuilder.Entity<Project>()
            .Property(project => project.UnitSystem)
            .HasConversion<string>()
            .HasMaxLength(10);

        modelBuilder.Entity<Segment>(segment =>
        {
            // Every action looks the project up first. This is the guard behind that: a query for segments only
            // finds those in the current user's projects, even if it's made without looking the project up.
            segment.HasQueryFilter(item => item.Project.UserId == CurrentUserId);

            segment.HasOne(item => item.Project)
                .WithMany()
                .HasForeignKey(item => item.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            segment.HasIndex(item => new { item.ProjectId, item.Number })
                .IsUnique();

            segment.Property(item => item.Name)
                .HasMaxLength(200);

            segment.Property(item => item.Note)
                .HasMaxLength(2000);

            segment.Property(item => item.RecordingFingerprint)
                .HasMaxLength(RecordingFingerprints.Length)
                .IsUnicode(false)
                .IsFixedLength();

            // Imported segments are looked up by fingerprint within their project.
            segment.HasIndex(item => new { item.ProjectId, item.RecordingFingerprint })
                .HasFilter("[RecordingFingerprint] IS NOT NULL");

            segment.HasMany(item => item.Stations)
                .WithOne()
                .HasForeignKey(station => station.SegmentId)
                .OnDelete(DeleteBehavior.Cascade);

            segment.HasMany(item => item.Shots)
                .WithOne(shot => shot.Segment)
                .HasForeignKey(shot => shot.SegmentId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Positions aren't unique, because one save renumbers several rows together.
        modelBuilder.Entity<Station>(station =>
        {
            station.ToTable("Stations");

            station.HasIndex(item => new { item.SegmentId, item.Position });

            station.Property(item => item.Depth)
                .HasPrecision(11, 6);

            // Stored by name, as a shot's type is.
            station.Property(item => item.StationType)
                .HasConversion<string>()
                .HasMaxLength(10);

            station.Property(item => item.Note)
                .HasMaxLength(500);
        });

        modelBuilder.Entity<Shot>(shot =>
        {
            shot.ToTable("Shots");

            shot.HasIndex(item => new { item.SegmentId, item.Position });

            shot.Property(item => item.Distance)
                .HasPrecision(11, 6);

            shot.Property(item => item.Azimuth)
                .HasPrecision(6, 3);

            // Stored by name, as a project's unit system is.
            shot.Property(item => item.Type)
                .HasConversion<string>()
                .HasMaxLength(10);

            shot.Property(item => item.Note)
                .HasMaxLength(500);

            shot.HasMany(item => item.LineMarkers)
                .WithOne(lineMarker => lineMarker.Shot)
                .HasForeignKey(lineMarker => lineMarker.ShotId)
                .OnDelete(DeleteBehavior.Cascade);

            shot.HasMany(item => item.UnsurveyedLines)
                .WithOne(unsurveyedLine => unsurveyedLine.Shot)
                .HasForeignKey(unsurveyedLine => unsurveyedLine.ShotId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<UnsurveyedLine>(unsurveyedLine =>
        {
            unsurveyedLine.ToTable("UnsurveyedLines");

            // Reached only through its segment, as a line marker is.
            unsurveyedLine.HasQueryFilter(item => item.Shot.Segment.Project.UserId == CurrentUserId);

            unsurveyedLine.Property(item => item.Note)
                .HasMaxLength(500);
        });

        modelBuilder.Entity<LineMarker>(lineMarker =>
        {
            lineMarker.ToTable("LineMarkers");

            // Reached only through its segment, so the guard is the segments' own: only line markers in the current
            // user's projects are found.
            lineMarker.HasQueryFilter(item => item.Shot.Segment.Project.UserId == CurrentUserId);

            // Stored by name, as a shot's type is, with a REM's in capitals.
            lineMarker.Property(item => item.Type)
                .HasConversion(
                    type => type == LineMarkerType.Rem ? "REM" : type.ToString(),
                    name => name == "REM" ? LineMarkerType.Rem : Enum.Parse<LineMarkerType>(name))
                .HasMaxLength(10);

            lineMarker.Property(item => item.Direction)
                .HasConversion<string>()
                .HasMaxLength(20);

            lineMarker.Property(item => item.Color)
                .HasConversion<string>()
                .HasMaxLength(10);

            lineMarker.Property(item => item.Note)
                .HasMaxLength(500);
        });

        modelBuilder.Entity<Connection>(connection =>
        {
            // Reached only through its project, as a segment is.
            connection.HasQueryFilter(item => item.Project.UserId == CurrentUserId);

            connection.HasOne(item => item.Project)
                .WithMany()
                .HasForeignKey(item => item.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);

            // Neither station's key cascades, since SQL Server refuses a second cascade path to the table: whatever
            // removes a station removes its connections first, in the same save (see StationConnections).
            connection.HasOne<Station>()
                .WithMany()
                .HasForeignKey(item => item.StationId)
                .OnDelete(DeleteBehavior.Restrict);

            connection.HasOne<Station>()
                .WithMany()
                .HasForeignKey(item => item.OtherStationId)
                .OnDelete(DeleteBehavior.Restrict);

            connection.HasIndex(item => new { item.StationId, item.OtherStationId })
                .IsUnique();

            connection.ToTable(table => table.HasCheckConstraint(
                "CK_Connections_StationOrder", "[StationId] < [OtherStationId]"));
        });
    }
}
