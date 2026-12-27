# Guest performance and configuration audit

Profile the default installed or floppy-boot exhibit for each of the 27 systems in `src/catalog.json`, one at a time. Start with Netlify's reviewed catalog. Repeat outliers on a loopback server using the identical image and runtime to distinguish delivery latency from guest or emulator limits. Keep test writes in a fresh browser session.

See the [December 24 Netlify baseline](research/netlify-guest-baseline.md) for per-exhibit results.

## Collect a baseline

Use the dependencies from the [compatibility audit](compatibility-audit.md#reproduce). Record the app revision, effective media index hash, host processor, Chromium version, viewport, and site origin for each run. Profile mode uses one browser job and a clean context per exhibit.

```sh
AUDIT_PROFILE=1 AUDIT_OUTPUT=/tmp/infinite-pc-profile-default \
  PLAYWRIGHT_MODULE=/tmp/infinite-pc-audit-tools/node_modules/playwright-core \
  node scripts/audit-catalog.mjs https://infinitepc.org
```

Pass exhibit IDs after the URL for a subset or to resume a run. Set `AUDIT_COLD_BOOT=1` and a separate output directory to skip startup snapshots on selected guests. Use default and cold timings separately. Record power-to-emulator, power-to-first guest screen, and power-to-usable desktop or prompt. The runner also records boot-asset responses, byte ranges, guest raster, mount and eject results, and session behavior. `diskRangeWaitMs` sums each range request's wait for its first response byte. Overlapping requests can make this sum larger than the elapsed boot time. Screen recognition samples periodically, so the timings are approximate. A timed-out boot gets an outlier entry with its last screen.

## Inspect guests in order

| Exhibits | In-guest evidence |
| --- | --- |
| PC DOS, DOS beta, and MS-DOS | Read the startup guide. Verify the commands and drive letters in the guide, a writable destination, and CD, mouse, and audio drivers where supported. Check the packet driver and mTCP on network-enabled disks. |
| GEM, GeoWorks, Windows 1.x–3.x, and Chicago | Open the supplied README in its documented location. Verify keyboard, mouse, display mode, and any DOS-side drivers. Compare the Windows setup or configuration to the selected virtual hardware. |
| OS/2 Debugger, 1.30, Warp 3, and Warp 4 | Verify the console or Workplace Shell, guide location, and storage drivers in `CONFIG.SYS`. Check the network adapter and IP tools where configured. Confirm a guest can read the mounted CD. |
| Windows 95, 98 SE, Me, NT 3.1, NT 4.0, and 2000 | Open the README and follow its storage and resume instructions. Inspect display, mouse, audio, and the actual IDE controller and transfer mode. Check `WINIPCFG` or `IPCONFIG /ALL` where applicable and verify a guest network action. |
| Red Hat, Mandrake, Solaris, and BSD | Check the console or graphical login, README location, and driver attachment in boot logs. Inspect `ifconfig` and the route table. On graphical guests check the active X server, resolution, and color depth. |

Record **pass**, **fail**, **not supported**, or **not checked** for each manual check. A DHCP acknowledgment is evidence of browser-side lease assignment. Confirm the guest's address and a reachable second guest or supported bridge before marking networking as working. Compare the guest's display resolution and color depth with the canvas and screenshot. Increase resolution only after checking readability, input alignment, and host performance.

## Investigate outliers

Repeat slow boots with the same image and settings. Compare CDN and local transfer, first boot and resume, and the stock guest driver against a single compatible change on a disposable disk. Start with media cache coverage, device fallback, and avoidable startup waits. Use vendor or emulator documentation when checking driver compatibility. Validate the winning change with a cold boot, guest disk reads and writes, driver checks, and any affected resume or network flow.

Set `AUDIT_DISK_TRACE=1` in profile mode to record successful disk ranges by image filename. For a supported v86 guest, run `node scripts/capture-v86-state.mjs RELEASE TRACE.json GUEST INDEX.json` to capture a startup trace on loopback. Require `ready: true` before building a cache from the trace. Test on the public site with the same guest disk and a fresh browser context, then verify that the new index preserves the full software library.

For PCem, capture a loopback profile with `AUDIT_DISK_TRACE=1` through a usable guest screen. Build the cache from the report in a staged release.

```sh
python3 scripts/pcem-boot-cache.py RELEASE/media CURRENT-INDEX.json GUEST-PROFILE.json NEXT-INDEX.json
python3 scripts/pcem.py --runtime RELEASE/runtime --cache-launcher-only
```

Windows Me keeps reading its disk for about a minute after the desktop appears. List those reads too, so the browser can fetch them in parallel once the startup cache has arrived. Capture a second profile with the new index and `AUDIT_SETTLE_MS=60000`, then add the list. It holds block positions in read order and adds no disk data.

```sh
python3 scripts/pcem-boot-cache.py --later RELEASE/media NEXT-INDEX.json SETTLED-PROFILE.json FINAL-INDEX.json
```

Publish the two content-addressed cache files under `media/objects/` and the versioned launcher and its modules under `runtime/pcem/` before publishing the new index. The cache loader bounds each archive to 96 MiB of disk data. If a guest reads more than that, the script keeps the earliest reads and leaves the rest for the later list. The loader serves reads while the archive is still downloading. It cancels the download after 20 seconds without data, and discards the cache after 90 seconds without a cached read. Regular range requests handle misses, failed downloads, and reads whose data would take more than 1.5 seconds to arrive. Published launcher names are immutable, so raise the version suffix in `scripts/pcem.py` and `src/main.js` when the loader changes. Rebuild the trace and cache after changing the default disk or emulator hardware.

## Reads after startup

The startup caches only hold what a guest reads while it boots. Opening an application afterwards reads its files from the asset host, and the guest waits for each read before it asks for the next. The browser reads v86 hard disks and CDs in 128 KiB blocks and fetches the rest of the surrounding MiB in parallel. At most 14 of those extra reads run at once, so a slow connection stays free for the read the guest needs. The extra reads use `cache: 'no-store'`. Chromium otherwise queues simultaneous requests for one URL behind its HTTP cache entry and answers them one at a time. Playwright turns that cache off when a test intercepts requests, so time disk reads without `page.route`.

On December 25, 2026, Windows 98 SE was timed on the public CDN from São Paulo, one run each, from pressing Enter in **Run** to the taskbar button.

| Command | 256 KiB reads | With read-ahead |
| --- | --- | --- |
| `notepad` | 4.3 s | 1.5 s |
| `mspaint` | 6.6 s | 2.5 s |
| `explorer c:\windows` | 14.6 s | 8.3 s |

At the time, every CDN request missed the edge cache and took about 450 ms to reach the first byte, while the TLS handshake with the edge took about 10 ms. See the [cache policy](netlify.md) before tuning reads further.

PCem guests don't get this read-ahead. The PCem core already requests up to 512 KiB at a time, and fetching the surrounding MiB made Windows Me and Solaris no faster because their reads are scattered. The later read list covers them instead, since two Windows Me starts shared 292 of about 300 blocks.

Keep the fastest stable era-correct profile as the default. Consider a higher clock only after those checks. On PCem, compare the configured CPU clocks and verify that the guest stays responsive on a representative host. Disclose the original and configured clocks in **Machine details** before release. The period-reference label on a v86 exhibit does not set an emulated clock.
