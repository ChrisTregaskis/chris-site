#!/usr/bin/env bash
# Create a verify run folder outside the working tree and print its absolute path.
# Usage: run-folder.sh <label>
#   VERIFY_RUN_ROOT  where run folders go (default /tmp/chris-site-verify); point it at
#                    the session's scratchpad when the session has one.
set -euo pipefail

label="${1:?usage: run-folder.sh <label>}"
root="${VERIFY_RUN_ROOT:-/tmp/chris-site-verify}"
dir="$root/$(date +%Y%m%d-%H%M)-${label}"

mkdir -p "$dir"
(cd "$dir" && pwd)
