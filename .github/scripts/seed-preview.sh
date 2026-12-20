#!/usr/bin/env bash
# Seeds a preview environment with the sample projects in preview-seed-data.json, through the API so the data
# goes through the same validation as real use. Runs after the smoke tests, which have already waited for the API
# to be ready.
#
# Each sample project has a unit system and a list of segments, so reviewers can see survey data straight away. A
# segment has its survey date (one has none), name, note, and stations and shots with their readings and notes, and
# each shot its type (one is a jump shot), its line markers (a few shots have arrows, cookies or REMs, some with a
# note) and its unsurveyed lines (a few, each beside an arrow, some with a note).
# Readings are numbers in the project's unit system (feet for imperial, metres for metric), and each segment is sent
# with it.
#
# A sample project may also have connections, each naming its two stations by their segment's place in the list
# (from 1, which is also its number) and the station's position along it (from 0), as the station's label does. The
# seed can't know the stations' ids, so they are looked up from the segments the API returned when they were added.
#
# Every deployment starts the preview over: it deletes every project of the seed's user first, which also removes
# their segments, so whatever reviewers changed as that user is gone and the samples are never duplicated. Projects
# other test users made are left alone. A seed that stops partway is redone in full by the next deployment, and a
# sample the API rejects stops the seed with the API's response.
# Requires API_URL and API_AUTH_TOKEN (the test sign-in the projects are created for), and runs from the
# repository root.
set -euo pipefail

seed_file=.github/scripts/preview-seed-data.json
# The jq filter that sums up an added segment for the log.
segment_summary='"\(.number), \(.surveyDate // "no survey date"), \(.stations | length) stations, "
  + "\([.shots[].lineMarkers[]] | length) line markers, \([.shots[].unsurveyedLines[]] | length) unsurveyed lines"'

api() {
  curl --fail-with-body --silent --show-error --max-time 60 -H 'Content-Type: application/json' \
    -H "Authorization: Bearer ${API_AUTH_TOKEN}" "$@"
}

# Sends the JSON on stdin with the given method and URL and prints the response. If the API rejects it, prints what
# was being added and the API's response, and stops.
send() {
  local description="$1"
  shift
  local response
  if ! response="$(api --data @- "$@")"; then
    echo "::error::The API rejected ${description}" >&2
    echo "${response}" >&2
    exit 1
  fi
  echo "${response}"
}

# Only reads are retried: a retried POST or DELETE whose first attempt did go through would fail or duplicate.
existing="$(api --retry 3 --retry-all-errors "${API_URL}/api/projects")"
deleted=0
for id in $(jq -r '.[].id' <<<"${existing}"); do
  api -X DELETE "${API_URL}/api/projects/${id}" --output /dev/null
  deleted=$((deleted + 1))
done
echo "Deleted the preview's ${deleted} project(s)"

count="$(jq length "${seed_file}")"
segments=0
connections=0
for i in $(seq 0 $((count - 1))); do
  name="$(jq -r ".[${i}].name" "${seed_file}")"
  unit_system="$(jq -r ".[${i}].unitSystem" "${seed_file}")"
  project="$(jq -c ".[${i}] | {name, unitSystem}" "${seed_file}" |
    send "project \"${name}\"" -X POST "${API_URL}/api/projects")"
  id="$(jq -r .id <<<"${project}")"
  echo "Added project ${id}, \"${name}\" (${unit_system})"

  # The ids of each added segment's stations, in order, for the connections to look up.
  station_ids='[]'
  segment_count="$(jq ".[${i}].segments | length" "${seed_file}")"
  for j in $(seq 0 $((segment_count - 1))); do
    segment="$(jq -c ".[${i}] | .segments[${j}] + {unitSystem}" "${seed_file}" |
      send "segment $((j + 1)) of \"${name}\"" -X POST "${API_URL}/api/projects/${id}/segments")"
    echo "  Added segment $(jq -r "${segment_summary}" <<<"${segment}")"
    station_ids="$(jq -c --argjson segment "${segment}" '. + [[$segment.stations[].id]]' <<<"${station_ids}")"
    segments=$((segments + 1))
  done

  connection_count="$(jq ".[${i}].connections // [] | length" "${seed_file}")"
  for k in $(seq 0 $((connection_count - 1))); do
    label="$(jq -r ".[${i}].connections[${k}].stations | map(\"\(.segment).\(.position)\") | join(\" to \")" \
      "${seed_file}")"
    jq -c --argjson ids "${station_ids}" ".[${i}].connections[${k}].stations
      | map(\$ids[.segment - 1][.position]) | {stationId: .[0], otherStationId: .[1]}" "${seed_file}" |
      send "connection ${label} of \"${name}\"" -X POST "${API_URL}/api/projects/${id}/connections" >/dev/null
    echo "  Connected ${label}"
    connections=$((connections + 1))
  done
done

echo "Seeded the preview with ${count} projects, ${segments} segments and ${connections} connections"
