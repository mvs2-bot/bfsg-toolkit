#!/bin/bash
# Wandelt fertige Bilder aus modell/aus in die Webgrößen unter website/bild um
set -e
cd "$(dirname "$0")/aus"; Z=../../../website/bild
cd o
for f in o[0-9][0-9].png; do
  i=${f:1:2}
  cwebp -quiet -q 70 -m 6 -sharp_yuv "$f" -o $Z/rampe/gross-$i.webp
  convert "$f" -gravity NorthWest -crop 932x709+202+0 +repage -resize 840x klein.png
  cwebp -quiet -q 66 -m 6 -sharp_yuv klein.png -o $Z/rampe/klein-$i.webp
done
n=0
for i in 00 29 53; do
  cwebp -quiet -q 76 -m 6 -sharp_yuv s$i.png -o $Z/rampe/stand-$n.webp
  convert s$i.png -gravity NorthWest -crop 1598x1215+346+0 +repage -resize 960x klein.png
  cwebp -quiet -q 72 -m 6 -sharp_yuv klein.png -o $Z/rampe/stand-$n-klein.webp
  n=$((n+1))
done
rm -f klein.png
cd ../h
for f in breit-*.png hoch-*.png; do cwebp -quiet -q 78 -m 6 -sharp_yuv "$f" -o $Z/etage/${f%.png}.webp; done
[ -f kabine.png ] && convert kabine.png -crop 308x520+56+0 +repage k.png && cwebp -quiet -q 84 k.png -o $Z/etage/kabine.webp && rm k.png
for t in platte lade klingel0 klingel1 knauf; do [ -f $t.png ] && cwebp -quiet -q 86 -alpha_q 90 $t.png -o $Z/teile/$t.webp; done
