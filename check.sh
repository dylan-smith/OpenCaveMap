#!/usr/bin/env bash
# Runs the checks for one or more areas. CI runs them through this script too (.github/workflows/ci.yml), so
# a check that passes here passes there.
#
#   bash check.sh backend             build, formatting and tests of the API
#   bash check.sh frontend            type check, build, lint, formatting and unit tests of the frontend
#   bash check.sh e2e                 Playwright E2E tests (they start the API and the frontend themselves)
#   bash check.sh all                 all three
#   bash check.sh backend frontend    more than one area
#
# Each step prints one line, and its output only if it fails. The first failing step ends the run, and the exit
# code is then non-zero. So there is no reason to pipe the output through tail or grep, which would replace the
# exit code with the pipe's.
#
# On CI (the CI variable is set) every step's output is shown, in a group of its own, and the steps differ as
# the `on_ci` lines below say: packages and the browser's system packages are always installed, and the tests
# write the reports and coverage the workflow publishes.

# No -e: step reads each command's exit code itself.
set -uo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

on_ci() { [[ -n "${CI:-}" ]]; }

# The optional arguments further down are written ${args[@]+"${args[@]}"} because bash before 4.4 (as on macOS)
# treats an empty array as unset.

# step <name> <folder> <command>...: runs the command in the folder, which is relative to the repository.
step() {
  local name=$1 folder=$2 status=0 start=$SECONDS
  shift 2
  if on_ci; then
    echo "::group::${name}"
    (cd "${root}/${folder}" && "$@") || status=$?
    echo "::endgroup::"
  else
    (cd "${root}/${folder}" && "$@") >"${log}" 2>&1 </dev/null || status=$?
  fi
  if ((status == 0)); then
    echo "ok    ${name} ($((SECONDS - start))s)"
    return
  fi
  echo "FAIL  ${name} (exit code ${status})"
  on_ci || cat "${log}"
  exit 1
}

# `npm ci` reinstalls every package, so away from CI it only runs when the lock file has changed since the last
# install (or nothing is installed).
install_packages() {
  local installed=frontend/node_modules/.package-lock.json
  if on_ci || [[ ! -e "${installed}" || frontend/package-lock.json -nt "${installed}" ]]; then
    step "$1: install packages" frontend npm ci
  fi
}

backend() {
  local report=()
  on_ci && report=(--verbosity normal --logger "trx;LogFileName=test-results.trx" --results-directory TestResults)
  step "backend: restore" . dotnet restore
  step "backend: build" . dotnet build --no-restore
  step "backend: formatting" . dotnet format OpenCaveMap.slnx --verify-no-changes --no-restore
  step "backend: tests" . dotnet test --no-build ${report[@]+"${report[@]}"}
}

frontend() {
  local coverage=()
  on_ci && coverage=(-- --coverage)
  install_packages frontend
  step "frontend: type check" frontend npx tsc -b
  step "frontend: build" frontend npx vite build
  step "frontend: lint" frontend npx eslint . --max-warnings 0
  step "frontend: formatting" frontend npx prettier --check .
  step "frontend: tests" frontend npm test ${coverage[@]+"${coverage[@]}"}
}

e2e() {
  local system_packages=()
  on_ci && system_packages=(--with-deps)
  step "e2e: restore backend" . dotnet restore
  step "e2e: build backend" . dotnet build --no-restore
  install_packages e2e
  step "e2e: install browser" frontend npx playwright install chromium ${system_packages[@]+"${system_packages[@]}"}
  step "e2e: build frontend" frontend env VITE_ENABLE_TEST_SIGN_IN=true npm run build
  step "e2e: tests" frontend npx playwright test
}

areas=()
for area in "$@"; do
  case "${area}" in
    backend | frontend | e2e) areas+=("${area}") ;;
    all) areas+=(backend frontend e2e) ;;
    *)
      echo "Unknown area: ${area}" >&2
      areas=()
      break
      ;;
  esac
done
if ((${#areas[@]} == 0)); then
  echo "Usage: bash check.sh [backend|frontend|e2e|all]..." >&2
  exit 2
fi

cd "${root}" || exit 1
log=$(mktemp)
trap 'rm -f "${log}"' EXIT

for area in "${areas[@]}"; do
  "${area}"
done
