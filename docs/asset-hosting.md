# Configure media and runtime hosting

The app reads one media index at `/media/index.json`. Its entries keep relative paths such as `/media/objects/<hash>.img`, so the same index works from an Nginx volume or an S3-backed HTTPS release. The browser fetches disk ranges directly from the selected media origin. Firmware and the PCem iframe stay on the site's `/runtime/` path, including when a proxy fetches that path from a separate origin. Run `scripts/pcem.py` again when updating an installed PCem runtime. Its `index-fast.html` launcher uses the supplied ROM set and fetches it in parallel before starting the core. The site also supports releases with the original launcher.

## Settings

Use these environment variables in Docker Compose or in the Netlify build. Each URL is the base of a release. The app adds `media/` or `runtime/` to it.

| Variable | Purpose |
| --- | --- |
| `INFINITE_PC_ASSET_BASE_URL` | Shared HTTPS release base for media and runtime. |
| `INFINITE_PC_MEDIA_BASE_URL` | HTTPS base for the media index and disk objects. Overrides the shared base for media. |
| `INFINITE_PC_RUNTIME_BASE_URL` | HTTPS base for firmware, PCem files, and previews. Overrides the shared base for runtime. |

Set the shared base when both directories sit under the same release URL. Set the two component variables when the directories live at different origins or paths. To keep one component local, leave the shared base and that component's variable unset. Base URLs are public configuration and accept HTTPS URLs with directory paths. Keep credentials and signed URL query strings out of them.

An index and its disk objects must come from the same media base. Reuse the same object names across deployments so moving the release to a different CDN path preserves personal disks within the same browser origin.

## Docker

With the URL variables unset, Compose reads the two mounted directories. Prepare the standard collection with `python3 scripts/media.py` and then run:

```sh
docker compose up -d --build --wait
```

Set `INFINITE_PC_MEDIA` and `INFINITE_PC_RUNTIME` to mount a different collection. For example, serve only the disk images and index from S3 and keep emulator runtime files on the Docker host:

```dotenv
INFINITE_PC_MEDIA_BASE_URL=https://example.cloudfront.net/site/release-1/
INFINITE_PC_RUNTIME=/srv/infinite-pc/runtime
```

Put these settings in an ignored `.env` alongside `compose.yaml`, then run `docker compose up -d --wait`. Docker reads the URL settings at container startup. After changing them, run Compose again to recreate the service with the new environment. A URL setting does not require rebuilding the image. If a runtime URL is set, Nginx proxies it over verified HTTPS on the local `/runtime/` path. Docker never needs AWS credentials to serve the frontend.

## Netlify

With the URL variables unset, the build publishes the open demo and its firmware. Set `INFINITE_PC_ASSET_BASE_URL` in **Project configuration → Environment variables** to use an approved S3-backed release for both components. A media-only setting can use Netlify's bundled firmware for v86 exhibits. A full PCem catalog also needs a runtime release containing its matching profiles, ROMs, and emulator files.

Netlify applies these settings at build time. Trigger a new deploy after changing a URL. Netlify's generated rewrite serves remote runtime files on the site's own origin. The remote runtime must supply its COEP and CORP headers because Netlify's custom static-file headers do not apply to proxy responses. [Netlify custom header limitations](https://docs.netlify.com/manage/routing/headers/#limitations)

## Check a deployment

Visit `/site-config.json` to confirm the selected media and runtime bases. An empty value uses the local mount on Docker or bundled assets on Netlify. In the browser, confirm `crossOriginIsolated` is true. Then boot a guest and verify a disk range returns `206 Partial Content` and the expected `Content-Range`.

When media uses a cross-origin release, permit the frontend's origin through CORS. Include the Docker site's public origin if it uses the same release. The [Netlify and S3 guide](netlify.md#prepare-a-website-release) describes private bucket access, CloudFront configuration, and the CORS preflight. Keep public release data under the approved release prefix.

## FrogFind in guest browsers

Open `http://frogfind.com/` in a TCP/IP-enabled guest on v86 or PCem. The browser LAN advertises a local DNS server at `192.168.77.1` when the bridge is available. It resolves FrogFind and has no public default gateway. Existing LAN communication still uses the same Ethernet segment. If a guest restored from a snapshot keeps its previous lease, renew DHCP in the guest. You can also open `http://192.168.77.1/` directly. For manually configured guests, set DNS to that address.

The browser bridge serves FrogFind over HTTP to the guest. It uses a same-origin HTTPS endpoint to retrieve pages from the fixed upstream `frogfind.com`. Netlify serves the endpoint with an Edge Function. Docker uses Nginx and verifies the upstream TLS certificate. The endpoint forwards GET requests to FrogFind without guest cookies or credentials. Search result pages rendered by FrogFind stay reachable through the bridge. External links still require separate access. [FrogFind documentation](https://frogfind.com/about)

The virtual TCP service uses the BSD-licensed v86 networking implementation pinned in the source. The AT rocker sound is generated Foley. It plays when the switch powers the machine on or when you confirm power off.
