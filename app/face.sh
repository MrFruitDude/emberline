#!/bin/sh
# Builds `face` for the app, on a Mac with Xcode: app/face.sh
set -e
cd "$(dirname "$0")/.."
blood=${BLOOD:-blood}
out=app/build/face
mkdir -p $out/ios $out/simulator
$blood build face.door --emit staticlib --opt s --target ios-arm64 --emit-header $out/face.h -o $out/ios/libface.a
$blood build face.door --emit staticlib --opt s --target ios-sim-arm64 --emit-header $out/face.h -o $out/simulator/libface.a
(cd app && xcodegen --quiet)
