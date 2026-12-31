#!/bin/sh
# Signs an archive of the app and writes Emberline.ipa next to it, on a Mac that has the certificate:
#
#     EMBERLINE_TEAM=… EMBERLINE_PROFILES='bundle.id=Profile name,…' app/release.sh FOLDER
#
# FOLDER holds Emberline.xcarchive. Nothing about anybody's account is kept here.
set -e
folder=$1
[ -d "$folder/Emberline.xcarchive" ] && [ -n "$EMBERLINE_TEAM" ] && [ -n "$EMBERLINE_PROFILES" ] || { sed -n '2,6p' "$0"; exit 2; }
options=$folder/export.plist
rm -f "$options"
put() { /usr/libexec/PlistBuddy -c "$1" "$options" > /dev/null; }
put "Add :method string app-store-connect"
put "Add :destination string export"
put "Add :signingStyle string manual"
put "Add :signingCertificate string iPhone Distribution"
put "Add :teamID string $EMBERLINE_TEAM"
put "Add :manageAppVersionAndBuildNumber bool false"
put "Add :provisioningProfiles dict"
echo "$EMBERLINE_PROFILES" | tr ',' '\n' | while IFS== read -r id name; do put "Add :provisioningProfiles:$id string $name"; done
rm -rf "$folder/export"
xcodebuild -exportArchive -archivePath "$folder/Emberline.xcarchive" -exportPath "$folder/export" -exportOptionsPlist "$options"
ls -la "$folder/export"
