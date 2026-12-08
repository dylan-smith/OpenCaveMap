# Imports keep only a segment's readings

A survey device measures more than a segment holds: each shot has a heading and a depth at both ends, a pitch, a temperature, a time of day and a marker number, and its file holds every recording the device has kept. When a recording is imported we turn it into a segment's readings (one depth for each station, one distance and azimuth for each shot) and store only those. The raw recording, the file and the readings the conversion drops are not kept, so an imported segment is stored exactly like one typed in, and the existing entry screen, validation and storage serve both.

We expect to revisit this: a later feature may want the dropped readings (pitch for a better station position, both headings to flag a bad shot) or to redo a conversion with a better rule. Recordings made before then can only be recovered from the surveyor's own copy of the file.

## Considered Options

- **Store the raw recording with its segment.** Lets a conversion be redone and dropped readings be used later, but adds a second copy of the data that edits to the segment don't update, and storage and schema for readings nothing uses yet.
- **Store the uploaded file.** Keeps everything, but files repeat every recording the device holds, so most of what is stored would be duplicates, and the file would be personal data to keep and delete.
