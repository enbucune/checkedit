#!/bin/bash
# Build app Motion Studio (WKWebView, không cần Chrome) vào /Applications.
set -e
cd "$(dirname "$0")"
APP="/Applications/Motion Studio.app"
swiftc -O main.swift -o MotionStudio -framework Cocoa -framework WebKit
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
rm -f "$APP/Contents/MacOS/"*
cp MotionStudio "$APP/Contents/MacOS/MotionStudio" && rm MotionStudio
[ -f AppIcon.icns ] && cp AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"
cat > "$APP/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Motion Studio</string>
<key>CFBundleDisplayName</key><string>Motion Studio</string>
<key>CFBundleIdentifier</key><string>local.meo.motionstudio</string>
<key>CFBundleExecutable</key><string>MotionStudio</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>2.0</string>
<key>CFBundleVersion</key><string>2</string>
<key>LSMinimumSystemVersion</key><string>12.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.graphics-design</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
EOF
codesign --force --deep -s - "$APP"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
touch "$APP"
echo "Đã build: $APP"
