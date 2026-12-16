#!/usr/bin/env bash
# Only used in an isolated Actions job. Never check out or execute generated branches.
set -euo pipefail
if [[ "${GITHUB_ACTIONS:-}" != true || "${GITHUB_REF:-}" != refs/heads/main ]]; then
  echo "Publication requires an Actions run on main." >&2
  exit 1
fi
case "$1" in
  standards) branch=badges ;;
  dragoscore) branch=dragoscore-results ;;
  *) exit 2 ;;
esac
name=$1
ref="refs/heads/$branch"
report="$RUNNER_TEMP/$name.json"
test -s "$report"

# Track the existing result as a parent if present. Never force a competing update.
set --
existing=$(git ls-remote origin "$ref")
if [[ -n "$existing" ]]; then
  git fetch --depth=1 origin "$ref"
  set -- -p FETCH_HEAD
  if git show "FETCH_HEAD:$name.json" | cmp -s - "$report"; then
    echo "The published result is unchanged."
    exit 0
  fi
fi

# Create a one-file tree without modifying the checkout.
blob=$(git hash-object -w "$report")
tree=$(printf '100644 blob %s\t%s.json\n' "$blob" "$name" | git mktree)
commit=$(git -c user.name='github-actions[bot]' \
  -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit-tree "$tree" "$@" -m "chore(badges): publish main $name")
main=$(git ls-remote --exit-code origin refs/heads/main | cut -f1)
if [[ "$main" != "$AUDITED_SHA" ]]; then
  echo "Main moved during the run. Leaving the previous result in place."
  exit 0
fi
git push origin "$commit:$ref"
