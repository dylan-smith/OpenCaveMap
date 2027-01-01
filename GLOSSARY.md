# OpenCaveMap

Recording underwater cave survey data and, eventually, turning it into cave maps.

## Language

**User**:
A person with an account, identified by their sign-in.

**Admin**:
A user allowed to see the Admin page. "Admin" alone always means the person.
_Avoid_: Administrator, superuser

**Admin page**:
The page only admins can reach, labelled "Admin" in the navigation. Later admin views and actions are sections of it.
_Avoid_: Usage page, dashboard

**Active day**:
A UTC day on which a user used the app, meaning the API got at least one signed-in request from them.
_Avoid_: Login, session, visit. The app has no sign-in event and no sessions.

**Project**:
One cave, and all the survey data collected in it over time.
_Avoid_: Cave, system, trip, expedition

**Sample project**:
A project the software adds to a new user's account, filled with example survey data, so they can see how the app works. Once added it is the user's own, like any other project.
_Avoid_: Demo project, example project, seed data

**Segment**:
A continuous sequence of stations joined by shots, surveyed in one go. A project holds many segments, and one day of diving can produce several.
_Avoid_: Survey, section, traverse, line

**Segment number**:
The number the software gives a segment when it is added to a project, counting from 1 in the order segments are added. It never changes and is never reused, and surveyors never choose it.
_Avoid_: Index, sequence, ID

**Survey date**:
The day a segment was surveyed. It may be unknown: a segment can be saved without one and given one later.
_Avoid_: Dive date, recording date

**Recording**:
One run of shots a survey device stored, from when the surveyor started it to when they stopped it. A device's file holds many recordings, and importing a recording makes exactly one segment: recordings are never merged or split.
A recording's shots hold the device's own readings: a length, and a depth and a heading taken at each end of the shot (in and out). A heading is a raw reading of the device, distinct from a shot's azimuth, and a length is distinct from a shot's distance: importing turns the readings into a segment's depths, distances and azimuths.
_Avoid_: Dive, track, log, survey

**Station**:
A fixed point along the cave line where the surveyor stops and records a depth.
_Avoid_: Point, node, waypoint

**Open water**:
A station is in open water when there is no overhead above it, so a diver there can go straight up to the surface. The surveyor marks it. It is independent of the station's depth, and of its station type.
_Avoid_: Cenote, entrance, exit, surface

**Station type**:
Whether a station is an end of line, a T, or neither. Every station has exactly one.
_Avoid_: Station kind, station mark

**End of line**:
A station is an end of line when the permanent line physically stops there, with nothing continuing beyond it. The surveyor marks it. A station where a segment merely stops is not an end of line unless marked. It is one of a station's types, so a station that is an end of line is not a T.
_Avoid_: EOL, dead end, line end

**T**:
A station where another line is tied into the line being surveyed, so the lines meet in a T. The surveyor marks it.
_Avoid_: Junction, tie-in, intersection, branch, tee

**Shot**:
The measurement between two consecutive stations: a distance and an azimuth.
_Avoid_: Leg, vector

**Shot type**:
Whether a shot is a permanent shot or a jump shot. Every shot has exactly one.
_Avoid_: Line type, shot kind

**Permanent shot**:
A shot surveyed along line that is left in the cave. A shot is a permanent shot unless the surveyor marks it as another type.
_Avoid_: Normal shot, ordinary shot, main shot

**Jump shot**:
A shot surveyed along a temporary line, one a diver lays from a jump or gap spool to bridge from one permanent line to another, or across a gap in one, and reels in again afterwards. A shot is not a jump shot unless the surveyor marks it as one.
_Avoid_: Gap shot, temporary shot, jump line

**Azimuth**:
The compass direction of a shot, from one station towards the next.
_Avoid_: Bearing, heading

**Segment map**:
A drawing of one segment seen from above: its stations joined by straight shots, with no walls or passage detail. It shows the segment on its own, not where it lies in the cave.
_Avoid_: Stick map, map view, line plot, visualization

**Project map**:
A drawing of all a project's segments seen from above, each placed where it lies relative to the segments it is connected to. Every project has exactly one, and it always holds every segment of the project.
_Avoid_: System map, cave map, overview

**Connection**:
A statement that a station in one segment and a station in another segment are the same spot in the cave. Both stations stay as they are, with their own labels, depths and notes. Each station keeps its own open water mark and station type, stored with its segment, and a segment map shows only its own. The project map draws connected stations as one spot with one set of marks, combined from every station there, and a mark changed on the project map is changed on every station at the spot.
_Avoid_: Link, junction, tie-in, join

**Spot**:
The one place in the cave where stations connected to each other, directly or through other stations, all are. A station with no connection is at a spot of its own.
_Avoid_: Point, connected point

**Line marker**:
Something a diver has fixed to the line at a point along a shot. It belongs to exactly one shot. A line marker is an arrow, a cookie or a REM.
_Avoid_: Marker (alone), tag

**Line marker type**:
Whether a line marker is an arrow, a cookie or a REM. Every line marker has exactly one.
_Avoid_: Marker kind

**Arrow**:
A line marker that points along the line, one way or the other. It sits between its shot's two stations, never at one. It has a color, and may have a note.
_Avoid_: Line arrow, directional marker

**Cookie**:
A round line marker that points neither way. It sits between its shot's two stations, never at one. It has a color, and may have a note.
_Avoid_: Disc, line cookie

**REM**:
A rectangular line marker (referencing exit marker) that points neither way. It sits between its shot's two stations, never at one. It has a color, and may have a note.
_Avoid_: Rem, referencing marker

**Unsurveyed line**:
A line the surveyor saw off to the side of the line they were surveying, and did not survey. It has a place beside the surveyed line and a direction, both put on the segment map by eye, and may have a note. It is not a line marker, and nothing links it to a segment that surveys it later.
_Avoid_: Lead, side line, future jump, branch

**Direction** (of an unsurveyed line):
The compass direction an unsurveyed line heads from where it starts. It is set by eye and is distinct from a shot's azimuth, which is a reading.
_Avoid_: Azimuth, bearing, heading

**Note**:
Free text the surveyor recorded about a segment, a station, a shot, a line marker or an unsurveyed line. A line marker's note is where text written on an arrow, a cookie or a REM goes.
_Avoid_: Comment, remark, annotation

**Unit system**:
Whether distances and depths are entered and shown in metric (metres) or imperial (feet). It changes how a measurement is presented, never the measurement itself.
_Avoid_: Units, measurement system

**Label**:
The identifier the software gives a station or a shot, made of its segment's number and its position in that segment. Stations count from 0 and shots from 1, so shot `3.2` runs from station `3.1` to station `3.2`. Surveyors never choose labels. Where connections make several stations one spot, the project map labels it with every station's label, lower segment number first, separated by ` / ` (`1.4 / 2.0`).
_Avoid_: Name, ID
