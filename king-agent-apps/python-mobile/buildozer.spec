[app]
title = KING AGENT
package.name = kingagent
package.domain = com.kingagent
source.dir = .
source.include_exts = py,png,jpg,kv,atlas,svg,json
version = 1.0.0
requirements = python3,kivy,requests
orientation = portrait
fullscreen = 0
android.permissions = INTERNET,ACCESS_NETWORK_STATE
android.api = 34
android.minapi = 24
android.ndk = 25b
android.archs = arm64-v8a,armeabi-v7a
android.allow_backup = True

[buildozer]
log_level = 2
warn_on_root = 0
