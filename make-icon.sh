set -eu
mkdir -p dist/icon.iconset
swift icon.swift
for n in 16 32 128 256 512; do
 sips -z "$n" "$n" dist/icon.png --out "dist/icon.iconset/icon_${n}x${n}.png" >/dev/null
 sips -z "$((n*2))" "$((n*2))" dist/icon.png --out "dist/icon.iconset/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns dist/icon.iconset -o dist/icon.icns
