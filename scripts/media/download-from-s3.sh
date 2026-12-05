#!/usr/bin/env bash
# Copy every picture the database links to on Amazon S3 into the server's media folder,
# keeping the same folder layout (paintings/, posters/, ...). Safe to run again:
# files already downloaded are skipped.
#
# Run ON THE SERVER from the project folder:
#   cd ~/app/sqcf-dndlab
#   bash scripts/media/download-from-s3.sh /srv/sqcf-media
#
set -uo pipefail

DEST="${1:-/srv/sqcf-media}"
S3="https://sqcf.s3.ap-southeast-1.amazonaws.com/"
COMPOSE="docker compose -f docker-compose.prod.yaml"

TABLES="arts book_covers posters logos master_heads calligraphies portraits crest_designs textiles illustrations_cards photographs writings_by_qc writings_on_qc tahera_arts writings_by_tc"
SQL=""
for t in $TABLES; do
  [ -n "$SQL" ] && SQL="$SQL UNION "
  SQL="$SQL SELECT \"imageUrl\" FROM $t WHERE \"imageUrl\" LIKE '${S3}%'"
done

mkdir -p "$DEST" || { echo "Cannot create $DEST"; exit 1; }
LIST="$(mktemp)"
if ! $COMPOSE exec -T db psql -U sqcf -d sqcf -At -c "$SQL" | sort -u > "$LIST"; then
  echo "Could not read the database (see the error above). Nothing was downloaded."
  rm -f "$LIST"; exit 1
fi
TOTAL=$(wc -l < "$LIST")
echo "Found $TOTAL linked files. Downloading into $DEST ..."

ok=0; skipped=0; failed=0
FAILED_LIST="$DEST/.s3-missing.txt"
: > "$FAILED_LIST"
while IFS= read -r url; do
  [ -z "$url" ] && continue
  rel="${url#"$S3"}"
  out="$DEST/$rel"
  if [ -s "$out" ]; then skipped=$((skipped+1)); continue; fi
  mkdir -p "$(dirname "$out")"
  if curl -fsS --retry 3 -o "$out.part" "$url"; then
    mv "$out.part" "$out"; ok=$((ok+1)); echo "  ok   $rel"
  else
    rm -f "$out.part"; failed=$((failed+1)); echo "  FAIL $rel"; echo "$rel" >> "$FAILED_LIST"
  fi
done < "$LIST"
rm -f "$LIST"

chmod -R a+rX "$DEST"
echo
echo "Downloaded: $ok   Already there: $skipped   Failed: $failed"
[ "$failed" -gt 0 ] && echo "Missing files are listed in $FAILED_LIST (they are also broken on the live site)."
du -sh "$DEST"
