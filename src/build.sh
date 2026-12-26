#!/usr/bin/env bash
# Rebuilds everything the site serves. The built files are committed, so you
# only need this after changing something under src/.
# Needs: clang, rustc, go, node, dart, dotnet 9, python3 with markdown.
set -e
cd "$(dirname "$0")"
npm install --silent
npx sass --no-source-map --style=expanded styles/main.scss ../css/style.css
npx esbuild react/explorer.tsx --bundle --minify --jsx=automatic \
  --define:process.env.NODE_ENV='"production"' --outfile=../js/explorer.js
npx vite build --mode quote && npx vite build --mode heat && cp dist/quote.js dist/heat.js ../js/
dart compile js -O2 --no-source-maps dart/carbon.dart -o ../js/carbon.js
dotnet publish csharp -c Release -o /tmp/cost && rm -rf ../wasm/cost && cp -r /tmp/cost/wwwroot/_framework ../wasm/cost
clang++ --target=wasm32 -O3 -ffast-math -msimd128 -ffreestanding -fno-builtin -fno-exceptions -fno-rtti \
  -nostdlib -fvisibility=hidden -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all cpp/plate.cpp -o ../wasm/plate.wasm
rustc --target wasm32-unknown-unknown -O -C panic=abort --crate-type cdylib rust/weld.rs -o ../wasm/weld.wasm
(cd go && GOOS=js GOARCH=wasm go build -ldflags="-s -w" -o ../../wasm/forecast.wasm .)
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" ../js/wasm_exec.js
python3 build.py
