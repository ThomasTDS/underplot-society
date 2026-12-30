#!/usr/bin/env bash
# Deploy one published image tag to this server. Run on the server as root:
#   sudo bash /opt/underplot/<environment>/deploy.sh <commit SHA>
# The environment (staging or production) is the name of the folder this script is
# in; its settings are in /etc/underplot/<environment>.env.
#
# 0. Refuses a commit that is not part of main. GitHub serves any commit of the
#    repository's network by SHA, a fork's included, so without this check whoever can
#    call this script could run a compose.yaml written by anyone.
# 1. Fetches compose.yaml as it was in that commit, so the server always runs the
#    stack the commit was tested with (no hand-copied files).
# 2. Pulls the images, runs the database migrations, restarts what changed and waits
#    until every service is healthy.
# To roll back, run it again with the previous SHA, which it prints at the start and
# keeps in deployed-tag.
set -euo pipefail

tag="${1:?Usage: deploy.sh <commit SHA>}"
[[ "$tag" =~ ^[0-9a-f]{40}$ ]] || { echo "Not a full commit SHA: $tag"; exit 1; }

dir="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
env_name="$(basename "$dir")"
env_file="/etc/underplot/$env_name.env"
state="$dir/deployed-tag"
repo=https://raw.githubusercontent.com/ThomasTDS/underplot-society
api=https://api.github.com/repos/ThomasTDS/underplot-society

[ -f "$env_file" ] || { echo "Missing $env_file (see app.env.example)"; exit 1; }
cd "$dir"

# Part of main: comparing main with the commit, main is ahead of it or equal to it.
# A commit only on a branch or a fork is "diverged" (or unknown, 404).
relation="$(
  curl -fsSL --retry 3 -H "Accept: application/vnd.github+json" "$api/compare/main...$tag" |
    python3 -c 'import json, sys; print(json.load(sys.stdin)["status"])'
)" || { echo "Refused: could not check $tag against main on GitHub"; exit 1; }
if [[ "$relation" != "behind" && "$relation" != "identical" ]]; then
  echo "Refused: $tag is not part of main ($relation)"
  exit 1
fi

previous="$(cat "$state" 2>/dev/null || echo none)"
echo "== deploying $tag to $env_name (previous: $previous)"

# The stack definition of that exact commit.
curl -fsSL --retry 3 "$repo/$tag/deploy/app/compose.yaml" -o compose.yaml.new   || { echo "Could not fetch compose.yaml for $tag"; rm -f compose.yaml.new; exit 1; }

export IMAGE_TAG="$tag"
compose=(docker compose --file compose.yaml.new --env-file "$env_file")
"${compose[@]}" config --quiet
mv compose.yaml.new compose.yaml
compose=(docker compose --env-file "$env_file")

"${compose[@]}" pull --quiet
"${compose[@]}" up --detach --wait --wait-timeout 180 --remove-orphans

echo "$tag" > "$state"
# Every image the running containers do not use, older than two days. Without --all,
# prune only drops untagged images, and each deploy's images are tagged with their
# commit: they piled up until the disk filled (249 images, 48 GB on staging). A
# rollback pulls its images again.
docker image prune --all --force --filter "until=48h" >/dev/null

echo "== deployed $tag to $env_name"
"${compose[@]}" ps --format '{{.Service}}\t{{.Status}}'
curl -fsS http://127.0.0.1:8000/api/health && echo
