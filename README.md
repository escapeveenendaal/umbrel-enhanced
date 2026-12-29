# Umbrel Enhanced

An unofficial, experimental home-screen patch for **umbrelOS 2.1.1**. Not an installable app or a tested OS build. No affiliation with Umbrel.

## First milestone: one expandable folder

The web desktop groups installed Sonarr, Radarr, Prowlarr, Bazarr and Transmission tiles under **Background** before pagination. Tap the count to expand or collapse. Expanded apps use the stock app controls. Only tiles already supplied by the desktop can appear. No app is stopped, and hiding an icon is not access control.

Edit the `organize` call in the patched source to change the groups. First matching group wins. An empty mapping restores the original order. Expansion is temporary. Drag and drop, saved layouts, sync and native iOS changes are not implemented.

## Developer checks

Use Node 24+ and Git. From this repository, target a fresh, disposable upstream checkout only:

```sh
node --test layout.test.mjs
git clone --depth 1 --branch 2.1.1 https://github.com/getumbrel/umbrel.git ../umbreldemo
patchfile="$PWD/desktop.patch"
target=../umbreldemo/packages/ui/src/modules/desktop
# Confirm the upstream base before patching.
test "$(git -C ../umbreldemo rev-parse HEAD)" = c5b9bffdeccebb0bdce6d3bf13310aa55738e585 &&
  git -C ../umbreldemo apply --check "$patchfile" &&
  cp -n layout.ts "$target/layout.ts" &&
  git -C ../umbreldemo apply "$patchfile"
```

Discard the disposable checkout to revert. Unit tests cover layout only. Before deployment, build the full UI and test keyboard, touch, pagination, app menus, search and the in-app web view. Do not patch a live system.

## Licence

Noncommercial use under [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/). The patch includes context from [Umbrel 2.1.1](https://github.com/getumbrel/umbrel/blob/2.1.1/LICENSE.md), under those terms. This is source-available, not an unrestricted open-source release.
