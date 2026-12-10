#!/usr/bin/env bash
# Uploads images for a pull request's description, with the gh CLI alone, and prints a Markdown image line for each.
# The images are committed to the repository's `screenshots` branch, in a folder for the pull request, through the
# Git Data API, so nothing touches `main` or the local checkout. Each link names the commit, so it keeps showing the
# image it was made for. See docs/agents/screenshots.md.
#
# Usage: upload-screenshot.sh <pr-number> <image>...
# Each image's file name may hold only letters, digits, '.', '_' and '-', so that it goes in a URL as it is, and no two
# images may share a file name. The script refuses anything else before it uploads.
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <pr-number> <image>..." >&2
  exit 2
fi
pr="$1"
shift

names=()
for image in "$@"; do
  name=$(basename "$image")
  if ! [[ "$name" =~ ^[A-Za-z0-9._-]+$ ]]; then
    echo "Rename $image: a file name may hold only letters, digits, '.', '_' and '-'." >&2
    exit 2
  fi
  for seen in "${names[@]}"; do
    if [ "$seen" = "$name" ]; then
      echo "Two images are named $name; give each its own file name." >&2
      exit 2
    fi
  done
  names+=("$name")
done

repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
branch=screenshots
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT

# One blob for each image. The request is written to a file, since an image's base64 is too long for a command line.
tree_args=()
paths=()
for image in "$@"; do
  name=$(basename "$image")
  { printf '{"encoding":"base64","content":"'; base64 -w0 "$image"; printf '"}'; } > "$scratch/blob.json"
  blob=$(gh api "repos/$repo/git/blobs" --input "$scratch/blob.json" --jq .sha)
  path="pr-$pr/$name"
  paths+=("$path")
  tree_args+=(-f "tree[][path]=$path" -f "tree[][mode]=100644" -f "tree[][type]=blob" -f "tree[][sha]=$blob")
done

# Commit them on top of the branch, and move the branch only if no one else moved it meanwhile; else try again.
for attempt in 1 2 3; do
  # A 404 means the branch doesn't exist yet. Any other failure stops the script with gh's own message.
  if head=$(gh api "repos/$repo/git/ref/heads/$branch" --jq .object.sha 2> "$scratch/ref-error"); then
    :
  elif grep -q "HTTP 404" "$scratch/ref-error"; then
    head=""
  else
    cat "$scratch/ref-error" >&2
    exit 1
  fi
  if [ -n "$head" ]; then
    base_tree=$(gh api "repos/$repo/git/commits/$head" --jq .tree.sha)
    tree=$(gh api "repos/$repo/git/trees" -f "base_tree=$base_tree" "${tree_args[@]}" --jq .sha)
    commit=$(gh api "repos/$repo/git/commits" -f "message=Screenshots for #$pr" -f "tree=$tree" \
      -f "parents[]=$head" --jq .sha)
    gh api -X PATCH "repos/$repo/git/refs/heads/$branch" -f "sha=$commit" -F force=false > /dev/null && break
  else
    tree=$(gh api "repos/$repo/git/trees" "${tree_args[@]}" --jq .sha)
    commit=$(gh api "repos/$repo/git/commits" -f "message=Screenshots for #$pr" -f "tree=$tree" --jq .sha)
    gh api "repos/$repo/git/refs" -f "ref=refs/heads/$branch" -f "sha=$commit" > /dev/null && break
  fi
  if [ "$attempt" = 3 ]; then
    echo "Could not update the $branch branch." >&2
    exit 1
  fi
done

for path in "${paths[@]}"; do
  echo "![$(basename "$path")](https://github.com/$repo/blob/$commit/$path?raw=true)"
done
