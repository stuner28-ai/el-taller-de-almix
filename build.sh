#!/bin/sh
cd "$(dirname "$0")" && cat src/1-head.html src/2-core.js src/2b-custom.js src/3-tools.js src/3b-tools2.js src/3c-tools3.js src/3d-tools4.js src/4-ui.js src/5-business.js src/6-extras.js src/7-more.js src/8-custom.js src/8b-ai.js src/8c-medidor.js src/8d-printcfg.js src/8e-presets.js src/8f-batch.js src/8g-extras2.js src/8h-imgedit.js src/8i-inbox.js src/9-end.js > index.html
