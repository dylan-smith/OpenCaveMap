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
# A sample project may also have connections, each naming its two stations by their segment's number (the segments
# are numbered from 1 in the order they are listed) and the station's position along it (from 0), as the station's
# label does. The seed can't know the stations' ids, so they are looked up from the segments the API returned when
# they were added, and a station that isn't there stops the seed, naming it.
#
# A sample project belongs to the user API_AUTH_TOKEN signs in as, or to the test user it names as its "user". One does,
# so that the Admin page shows users with different amounts of data.
#
# Every deployment starts the preview over: it deletes every project of the seed's users first, which also removes
# their segments and connections, so whatever reviewers changed as those users is gone and the samples are never
# duplicated. Projects other test users made are left alone. A seed that stops partway is redone in full by the next
# deployment, and a sample the API rejects stops the seed with the API's response.
# Requires API_URL and API_AUTH_TOKEN (the test sign-in most of the projects are created for), and runs from the
# repository root.
set -euo pipefail

seed_file=.github/scripts/preview-seed-data.json
# The jq filter that sums up an added segment for the log.
segment_summary='"\(.number), \(.surveyDate // "no survey date"), \(.stations | length) stations, "
  + "\([.shots[].lineMarkers[]] | length) line markers, \([.shots[].unsurveyedLines[]] | length) unsurveyed lines"'
# The jq filter that finds a connection's two stations among the added segments ($segments, each its number and its
# stations' ids in order): each station's label and its id, or a null id when the seed names a station that isn't
# there.
connection_stations='.[$project].connections[$connection].stations
  | map(. as $station
    | [$segments[] | select(.number == $station.segment) | .stationIds[]] as $ids
    | { label: "\($station.segment).\($station.position)",
        id: (if ($station.position | type) == "number" and $station.position == ($station.position | floor)
               and $station.position >= 0 and $station.position < ($ids | length)
             then $ids[$station.position] else null end) })'

# Sends a request with the given sign-in, and curl's arguments after it.
api() {
  local token="$1"
  shift
  curl --fail-with-body --silent --show-error --max-time 60 -H 'Content-Type: application/json' \
    -H "Authorization: Bearer ${token}" "$@"
}

# Sends the JSON on stdin with the given sign-in, method and URL and prints the response. If the API rejects it,
# prints what was being added and the API's response, and stops.
send() {
  local description="$1" token="$2"
  shift 2
  local response
  if ! response="$(api "${token}" --data @- "$@")"; then
    echo "::error::The API rejected ${description}" >&2
    echo "${response}" >&2
    exit 1
  fi
  echo "${response}"
}

# The sign-in of the user each sample project belongs to, in the order they are listed, and then each of those once.
mapfile -t project_tokens < <(jq -r --arg default "${API_AUTH_TOKEN}" \
  '.[].user | if . then "test:\(.)" else $default end' "${seed_file}")
mapfile -t user_tokens < <(printf '%s\n' "${project_tokens[@]}" | sort -u)

deleted=0
for user_token in "${user_tokens[@]}"; do
  # Only reads are retried: a retried POST or DELETE whose first attempt did go through would fail or duplicate.
  existing="$(api "${user_token}" --retry 3 --retry-all-errors "${API_URL}/api/projects")"
  for id in $(jq -r '.[].id' <<<"${existing}"); do
    api "${user_token}" -X DELETE "${API_URL}/api/projects/${id}" --output /dev/null
    deleted=$((deleted + 1))
  done
done
echo "Deleted the preview's ${deleted} project(s)"

count="$(jq length "${seed_file}")"
segments=0
connections=0
for i in $(seq 0 $((count - 1))); do
  token="${project_tokens[i]}"
  name="$(jq -r ".[${i}].name" "${seed_file}")"
  unit_system="$(jq -r ".[${i}].unitSystem" "${seed_file}")"
  project="$(jq -c ".[${i}] | {name, unitSystem}" "${seed_file}" |
    send "project \"${name}\"" "${token}" -X POST "${API_URL}/api/projects")"
  id="$(jq -r .id <<<"${project}")"
  echo "Added project ${id}, \"${name}\" (${unit_system})"

  # Each added segment's number and its stations' ids in order, for the connections to look up.
  added_segments='[]'
  segment_count="$(jq ".[${i}].segments | length" "${seed_file}")"
  for j in $(seq 0 $((segment_count - 1))); do
    segment="$(jq -c ".[${i}] | .segments[${j}] + {unitSystem}" "${seed_file}" |
      send "segment $((j + 1)) of \"${name}\"" "${token}" -X POST "${API_URL}/api/projects/${id}/segments")"
    echo "  Added segment $(jq -r "${segment_summary}" <<<"${segment}")"
    added_segments="$(jq -c --argjson segment "${segment}" \
      '. + [{ number: $segment.number, stationIds: [$segment.stations[].id] }]' <<<"${added_segments}")"
    segments=$((segments + 1))
  done

  connection_count="$(jq --argjson project "${i}" '.[$project].connections // [] | length' "${seed_file}")"
  for k in $(seq 0 $((connection_count - 1))); do
    stations="$(jq -c --argjson project "${i}" --argjson connection "${k}" --argjson segments "${added_segments}" \
      "${connection_stations}" "${seed_file}")"
    label="$(jq -r 'map(.label) | join(" to ")' <<<"${stations}")"
    missing="$(jq -r 'map(select(.id == null).label) | join(", ")' <<<"${stations}")"
    if [[ -n "${missing}" ]]; then
      echo "::error::Connection ${label} of \"${name}\" names station ${missing}, which isn't in the project" >&2
      exit 1
    fi
    jq -c '{ stationId: .[0].id, otherStationId: .[1].id }' <<<"${stations}" |
      send "connection ${label} of \"${name}\"" "${token}" \
        -X POST "${API_URL}/api/projects/${id}/connections" >/dev/null
    echo "  Connected ${label}"
    connections=$((connections + 1))
  done
done

echo "Seeded the preview with ${count} projects, ${segments} segments and ${connections} connections"
