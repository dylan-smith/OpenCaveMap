# An unsurveyed line is placed relative to a point on a shot, with compass directions

An unsurveyed line is stored against the point on the surveyed line nearest where it was placed: a shot, and a fraction along it as ADR 0004 gives a line marker's position, here with the stations themselves allowed. From that point it keeps how far off its start lies and the compass direction it lies in, and the compass direction the line heads. The surveyor's notes say which shot a line was beside, roughly how far off and roughly which way it went, so these are the values worth keeping. When a shot's distance or azimuth is corrected the point moves along with the shot, and the line slides with it, keeping its distance and both directions, so it never turns. The distance is in metres, as ADR 0001 has every length, and where the line is drawn is worked out in the frontend from the readings, as ADR 0003 has the rest of the segment map.

## Considered Options

- **Map coordinates, a point and a direction where the segment map drew them.** Simplest to store, but the segment map is drawn from the readings, so correcting a reading moves the shots and leaves the line behind, beside nothing or beside the wrong shot.
- **Angles relative to the shot, its side and heading measured from the shot's direction.** Keeps the line beside its shot, but correcting an azimuth swings the line round with the shot, though what the surveyor saw in the cave hasn't turned.
