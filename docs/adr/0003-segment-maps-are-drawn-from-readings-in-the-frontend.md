# Segment maps are drawn from readings in the frontend

A segment map needs each station's position, worked out from the readings: a shot's azimuth gives its direction, and its distance, shortened by the depth change between its stations, gives its horizontal length. Logic normally belongs in the API, but the frontend works these positions out itself, from the readings the API already returns. The entry screen redraws the segment map on every keystroke, from readings that are typed but not saved, and a request for each edit would make the drawing lag and need an endpoint that takes unsaved readings. The positions are not stored and no rule depends on them: they are one way of showing a segment's readings, as rounding a length is.

This holds for a segment map only. Placing segments where they lie in the cave (joining them, closing loops, correcting for declination) decides what the survey says, and belongs in the API when it is built.

## Considered Options

- **The API works out the positions.** One home for the maths, which a later map of the whole project could share, but the entry screen would call it as the surveyor types, and the drawing would trail the typing.
