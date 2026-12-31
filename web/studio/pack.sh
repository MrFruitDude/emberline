#!/bin/bash
# Packs the studio's PNG pictures into page/things as small AVIF files.
#     web/studio/pack.sh FOLDER
set -e
out=$(dirname "$0")/../../page/things
mkdir -p "$out"
for f in "$1"/*.png; do
  n=$(basename "$f" .png)
  case $n in
    turn-*glow*) q=46 a=46;;   # Seen while it moves
    turn-*) q=54 a=70;;
    *glow*|*light*) q=58 a=58;;
    *) q=66 a=80;;
  esac
  avifenc --jobs 4 --speed 3 --depth 10 --yuv 444 --cicp 1/13/1 --qcolor $q --qalpha $a --ignore-exif --ignore-xmp "$f" "$out/$n.avif" > /dev/null
done
du -cb "$out"/*.avif | tail -1
