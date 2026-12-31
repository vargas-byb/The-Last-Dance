#!/bin/sh
# Escreve gradle.properties com as versões atuais do Fabric para a 26.4.1.
set -e
cd "$(dirname "$0")"
MC=26.4.1
maven() { curl -sf "https://maven.fabricmc.net/$1/maven-metadata.xml" | grep -o '<version>[^<]*' | cut -d'>' -f2; }
LOADER=$(curl -sf https://meta.fabricmc.net/v2/versions/loader | python3 -c 'import json,sys;print(next(v["version"] for v in json.load(sys.stdin) if v["stable"]))')
LOOM=$(maven net/fabricmc/fabric-loom | grep -v -E 'SNAPSHOT|alpha|beta' | sort -V | tail -1)
API=$(maven net/fabricmc/fabric-api/fabric-api | grep "+$MC\$" | sort -V | tail -1)
printf 'mc_version=%s\nloader_version=%s\nloom_version=%s\napi_version=%s\norg.gradle.jvmargs=-Xmx3G\n' $MC $LOADER $LOOM $API | tee gradle.properties
