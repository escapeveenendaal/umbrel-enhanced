#!/bin/bash
# Temporary overlay, never edits the OS partition or service configuration.
set -euo pipefail
export PATH=/usr/local/bin:/usr/bin:/bin
unset NODE_OPTIONS NODE_PATH
cd /
base=/opt/umbreld/ui
stage=/run/umbrel-enhanced-211
fail(){ printf '%s\n' "$1" >&2; exit 1; }
[[ $EUID = 0 ]] || fail 'Run as root on the host.'
case ${1:-} in
  undo)
    [[ -d $stage && ! -L $stage ]] || fail 'No trial staged.'
    if mountpoint -q "$base"; then
      [[ $(findmnt -rn -M "$base" -o SOURCE) = umbrel-enhanced ]] || fail 'Unrelated mount; refusing.'
      umount "$base"
    fi
    rm -rf --one-file-system -- "$stage"
    echo 'Stock UI restored. Reload your browser.'; exit 0;;
  start|check) ;;
  *) fail 'Usage: trial.sh check | start /absolute/path/dashboard.tar.gz SHA256 | undo';;
esac
[[ -f $base/index.html && -d $base/assets && -f $base/app-auth/index.html && $(realpath "$base") = "$base" ]] || fail 'Unknown UI layout.'
node -e 'const p=JSON.parse(require("fs").readFileSync("/opt/umbreld/package.json","utf8")); if(p.name!=="umbreld"||p.version!=="2.1.1")process.exit(1)' || fail 'Requires umbrelOS 2.1.1.'
if mountpoint -q "$base" || [[ -e $stage ]]; then fail 'Already mounted or staged. Inspect before continuing.'; fi
[[ $1 = start ]] || { echo 'Layout and version OK. No changes.'; exit 0; }
[[ ${2:-} = /* && -f $2 && ${3:-} =~ ^[0-9a-f]{64}$ ]] || fail 'Provide archive and trusted SHA256.'
mkdir -m 755 "$stage"
cleanup(){ if ! mountpoint -q "$base"; then rm -rf --one-file-system -- "$stage"; fi; }
trap cleanup EXIT
cp -- "$2" "$stage/input.gz"
cd "$stage"
printf '%s  input.gz\n' "$3" | sha256sum -c -
mkdir layer
tar --no-same-owner --no-same-permissions -xzf input.gz -C layer
rm input.gz
[[ -f layer/index.html && -d layer/assets && ! -e layer/app-auth && -z $(find layer ! -type d ! -type f -print -quit) ]] || fail 'Unexpected archive.'
chmod -R u=rwX,go=rX layer
mount -t overlay umbrel-enhanced -o "ro,nodev,nosuid,noexec,lowerdir=$stage/layer:$base" "$base"
if ! cmp -s layer/index.html "$base/index.html"; then umount "$base"; fail 'Mount verification failed.'; fi
echo 'Trial active. Reload to see Organize. Undo before OS updates. Reboot also removes this mount.'
