#!/bin/bash
# Run only in a fresh disposable CI runner, never on a server.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} = true && ! -e /opt/umbreld ]]
mkdir -p /opt/umbreld/ui/{assets,app-auth}
cp upstream/packages/umbreld/package.json /opt/umbreld/
printf 'original' > /opt/umbreld/ui/index.html
printf 'original auth' > /opt/umbreld/ui/app-auth/index.html
bash trial.sh check
if bash trial.sh start "$PWD/dashboard.tar.gz" "$(printf '%064d' 0)"; then exit 1; fi
bash trial.sh start "$PWD/dashboard.tar.gz" "$(sha256sum dashboard.tar.gz | cut -d' ' -f1)"
cmp upstream/packages/ui/dist/index.html /opt/umbreld/ui/index.html
[[ $(cat /opt/umbreld/ui/app-auth/index.html) = 'original auth' ]]
[[ $(findmnt -M /opt/umbreld/ui -no OPTIONS) = ro,* ]]
bash trial.sh undo
[[ $(cat /opt/umbreld/ui/index.html) = original && ! -e /run/umbrel-enhanced-211 ]]
