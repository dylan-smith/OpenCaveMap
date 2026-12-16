# A line marker's position is a fraction along its shot

A line marker is fixed to the line somewhere along a shot, and its position is stored as a fraction of that shot: 0 at the station the shot runs from, 1 at the one it runs to. Surveyors place arrows by eye, on the segment map, and don't measure to them, so a distance would claim a precision no one recorded. A fraction also keeps a marker in its place along the shot when the shot's distance is corrected, where a distance would leave it short of the end or past it. It isn't a measurement, so ADR 0001's metres don't apply: it has no unit and is never converted between unit systems.

## Considered Options

- **A distance from the station the shot runs from, in metres.** Reads like a survey measurement and would suit a marker measured to, but it needs a rule for a corrected distance that makes it overrun the shot, and nothing a surveyor enters today gives it. It can be added beside the fraction if surveyors start measuring to markers.
