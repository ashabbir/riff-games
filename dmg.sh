set -eu
app="dist/mac-arm64/Riff Launcher.app"
codesign --force --deep --sign - "$app"
codesign --verify --deep --strict "$app"
volume=$(mktemp -d dist/launcher-volume.XXXXXX)
ditto "$app" "$volume/Riff Launcher.app"
ln -s /Applications "$volume/Applications"
hdiutil create -ov -volname 'Riff Launcher' -srcfolder "$volume" -format UDZO dist/Riff-Launcher-arm64.dmg
hdiutil verify dist/Riff-Launcher-arm64.dmg
