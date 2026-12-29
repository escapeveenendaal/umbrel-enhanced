# Umbrel Enhanced • trial for umbrelOS 2.1.1

Unofficial, reversible **web dashboard** experiment. Not an App Store package. This affects the dashboard served to **all users** while mounted. It does not replace the native iPhone Apps tab. No association with Umbrel.

## Use

Select **Organize**. Enter matching folder names on different rows, drag rows or use the arrows, and optionally hide individual apps. Press Save. Select a folder to expand or collapse its apps. Hidden apps still run and can be restored in Organize. Reset clears this profile’s preferences on this browser. Hiding is not security. Settings are per origin, profile and browser; no cloud sync. Clearing browser data clears your preferences.

## Reversible trial only

Only use a successful [build](https://github.com/escapeveenendaal/umbrel-enhanced/actions) from a commit you trust. Check the build log hashes of both files independently. Modified dashboard code runs with your web session privileges. Keep an independent SSH session open for rollback. Have current backups. Do not start during updates. Test in isolation first. The Linux runner tests a simulated file layout, not a physical Umbrel or a signed-in iPhone.

Extract the Actions ZIP in a fresh directory outside the web root on your host, not inside an app. From that directory on the Umbrel host:

```sh
sha256sum -c SHA256SUMS
sudo bash trial.sh check
```

Stop if either fails. Install for this boot only, replacing SHA256_FROM_BUILD_LOG with the verified dashboard.tar.gz hash:

```sh
sudo bash trial.sh start "$PWD/dashboard.tar.gz" SHA256_FROM_BUILD_LOG
```

Reload in a new tab. If the interface is blank or unexpected, **undo immediately** from SSH:

```sh
sudo bash trial.sh undo
```

Reload after undo. A normal reboot also removes the overlay. Always undo before OS upgrades. No persistent startup changes. The script requires Linux overlayfs, Node, root, and room in /run. The original dashboard remains underneath a read-only mount. No database or app changes.

## Development

Node 24+: `node --test layout.test.mjs`. See `.github/workflows/build.yml` for pinned upstream checkout, patching, TypeScript checks, build and packaging. `verify.sh` is for disposable CI machines only. Never run it on a server.

Noncommercial use under [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/). Includes context from [Umbrel 2.1.1](https://github.com/getumbrel/umbrel/blob/2.1.1/LICENSE.md). Third-party components retain their licenses. Source available, not an unrestricted open-source release.
