#!/usr/bin/env bash
# Tests check.sh by running a copy of it with stand-ins for dotnet, npm and npx, which record how they were
# called and fail on request.
#
#   bash .github/scripts/check-test.sh
set -uo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# check.sh finds the repository from its own location, so the copy sees this folder as the repository.
mkdir -p "$work/repo/frontend" "$work/bin"
cp "$repo/check.sh" "$work/repo/check.sh"

cat >"$work/bin/dotnet" <<'STUB'
#!/usr/bin/env bash
call="$(basename "$0") $*"
echo "$call" >>"$STUB_CALLS"
echo "output of $call"
if [[ -n "${STUB_FAIL:-}" && "$call" == *"$STUB_FAIL"* ]]; then exit 3; fi
STUB
cp "$work/bin/dotnet" "$work/bin/npm"
cp "$work/bin/dotnet" "$work/bin/npx"
chmod +x "$work/bin/"*

# A stand-in the shell doesn't find would let the real tool run, so stop unless every one is found.
PATH="$work/bin:$PATH"
for tool in dotnet npm npx; do
  if [[ "$(command -v "$tool")" != "$work/bin/$tool" ]]; then
    echo "The stand-in for $tool is not first on PATH"
    exit 1
  fi
done

export STUB_CALLS="$work/calls"
failures=0

# Runs check.sh with the given arguments, leaving its output in $output, exit code in $status and the tools
# it called in $calls. Variables for the run (CI, STUB_FAIL) are set by the caller.
check() {
  : >"$STUB_CALLS"
  output=$(bash "$work/repo/check.sh" "$@" 2>&1)
  status=$?
  calls=$(cat "$STUB_CALLS")
}

expect() {
  local description=$1
  shift
  if "$@"; then
    echo "ok    $description"
  else
    echo "FAIL  $description"
    echo "      exit code: $status"
    echo "      output:    ${output//$'\n'/$'\n'                 }"
    echo "      calls:     ${calls//$'\n'/$'\n'                 }"
    failures=$((failures + 1))
  fi
}

contains() { [[ "$1" == *"$2"* ]]; }
lacks() { [[ "$1" != *"$2"* ]]; }
line_count() { [[ $(wc -l <<<"$1") -eq $2 ]]; }

unset CI STUB_FAIL

check backend
expect "backend: exits zero when every step passes" test "$status" -eq 0
expect "backend: runs restore, build, format and test" test "$calls" = "dotnet restore
dotnet build --no-restore
dotnet format OpenCaveMap.slnx --verify-no-changes --no-restore
dotnet test --no-build"
expect "backend: prints one line for each passing step" line_count "$output" 4
expect "backend: hides a passing step's output" lacks "$output" "output of"

STUB_FAIL="dotnet format" check backend
expect "a failing step: exits non-zero" test "$status" -ne 0
expect "a failing step: shows that step's output" contains "$output" "output of dotnet format"
expect "a failing step: hides the passing steps' output" lacks "$output" "output of dotnet build"
expect "a failing step: stops before the next step" lacks "$calls" "dotnet test"

check frontend
expect "frontend: exits zero when every step passes" test "$status" -eq 0
expect "frontend: installs, type checks, builds, lints, checks formatting and tests" test "$calls" = "npm ci
npx tsc -b
npx vite build
npx eslint . --max-warnings 0
npx prettier --check .
npm test"

# With packages installed after the lock file last changed, there is nothing to install.
mkdir -p "$work/repo/frontend/node_modules"
touch "$work/repo/frontend/package-lock.json"
sleep 1
touch "$work/repo/frontend/node_modules/.package-lock.json"
check frontend
expect "frontend: skips the install when the packages are up to date" lacks "$calls" "npm ci"
CI=true check frontend
expect "frontend on CI: always installs" contains "$calls" "npm ci"
expect "frontend on CI: collects coverage" contains "$calls" "npm test -- --coverage"

check e2e
expect "e2e: exits zero when every step passes" test "$status" -eq 0
expect "e2e: builds both sides, installs the browser and runs Playwright" test "$calls" = "dotnet restore
dotnet build --no-restore
npx playwright install chromium
npm run build
npx playwright test"
CI=true check e2e
expect "e2e on CI: installs the browser's system packages" contains "$calls" "npx playwright install chromium --with-deps"

CI=true check backend
expect "backend on CI: writes a test report" contains "$calls" \
  'dotnet test --no-build --verbosity normal --logger trx;LogFileName=test-results.trx --results-directory TestResults'
expect "backend on CI: shows every step's output" contains "$output" "output of dotnet build"
CI=true STUB_FAIL="dotnet build" check backend
expect "backend on CI: exits non-zero when a step fails" test "$status" -ne 0

check all
expect "all: runs the backend, frontend and E2E checks" contains "$calls" "dotnet test --no-build
npx tsc -b"
expect "all: ends with the E2E tests" contains "$calls" "npx playwright test"

check backend frontend
expect "two areas: runs both" contains "$calls" "npx prettier --check ."

check
expect "no area: exits with a usage error" test "$status" -eq 2
expect "no area: runs nothing" test -z "$calls"
check backnd
expect "an unknown area: exits with a usage error" test "$status" -eq 2
expect "an unknown area: runs nothing" test -z "$calls"

if ((failures > 0)); then
  echo "$failures failed"
  exit 1
fi
