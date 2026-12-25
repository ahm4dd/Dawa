#!/usr/bin/env bash
# Creates or updates the labels in .github/labels.tsv. Never deletes a label.
set -euo pipefail
file="$(cd "$(dirname "$0")/.." && pwd)/labels.tsv"
while IFS=$'\t' read -r name color description; do
  gh label create "${name}" --color "${color}" --description "${description}" --force
done <"${file}"
