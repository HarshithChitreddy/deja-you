#!/bin/sh
# Rebuilds lens/a/app.js. Run npm install first.
cd "$(dirname "$0")" && NODE_PATH="${NODE_PATH:-./node_modules}" "${ESBUILD:-./node_modules/.bin/esbuild}" src/main.js --bundle --minify --target=es2022 --outfile=lens/a/app.js
