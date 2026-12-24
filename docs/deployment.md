# Docker and homelab deployment

The site runs as one Compose project named `infinite-pc`. Nginx serves the frontend and can read a prepared collection from read-only mounts or use an HTTPS asset release. Disk fetches use HTTP ranges and the origin sends COOP, COEP, and CORP headers. See [asset hosting](asset-hosting.md#docker) for Compose settings and S3-backed examples.

Deploy Netlify and the production homelab from the same Git revision and reviewed media release. Push `main` and verify Netlify first. Then pass the Netlify origin and a local copy of that release to the homelab deployer. It compares the effective media catalog, checks the mounted catalog on the Docker host, and verifies the application bundle before replacing the web container.

```sh
INFINITE_PC_NETLIFY_ORIGIN=https://production.example.com \
  INFINITE_PC_LOCAL_RELEASE=/path/to/reviewed-release \
  scripts/deploy-homelab.sh docker-host.example /path/to/mounted-reviewed-release
```

If the homelab uses Cloudflare Access, pass its HTTPS origin as the third argument.

## Deploy to your Docker host

Prepare the collection under `/mnt/infinite-pc-storage/infinite-pc/web` on the workstation using [the media runbook](media.md). Use your own SSH alias and mounted asset path in place of the examples below. The Docker host reads it via `/var/mnt/infinite-pc-storage`. Deploy a committed revision using:

```sh
scripts/deploy-homelab.sh admin@docker-host.example /var/mnt/infinite-pc-storage/infinite-pc/web/public
```

The script sends a revision-tagged image to the Docker host and installs Compose files under `/var/opt/docker/infinite-pc`. It updates only this stack's web service. Port 3128 binds to loopback. On the Docker host, `curl -fsS http://127.0.0.1:3128/healthz` should return `ok`.

## Cloudflare Tunnel

The optional tunnel service provides HTTPS inside the same isolated Compose project. Create a locally managed tunnel for this application and add `infinitepc.example.com` as a DNS route to it. Place its tunnel credential JSON outside Git in `/var/opt/docker/infinite-pc/tunnel/`, readable by UID 65532, plus a `config.yaml`:

```yaml
tunnel: <tunnel-uuid>
credentials-file: /etc/cloudflared/<tunnel-uuid>.json
ingress:
  - hostname: infinitepc.example.com
    service: http://web:8080
  - service: http_status:404
```

Start it on the Docker host with:

```sh
cd /var/opt/docker/infinite-pc
docker compose -f compose.yaml -f compose.tunnel.yaml up -d --no-build tunnel
```

Check `https://infinitepc.example.com/healthz` and verify the browser reports `crossOriginIsolated === true`. Verify that the Cloudflare edge forwards Range requests using a prepared media object from `/media/index.json`; a request for `Range: bytes=0-511` should return HTTP 206 and the matching `Content-Range`.

Configure Cloudflare Access for the entire hostname before switching to the private collection. The deploy script checks that anonymous requests to the page, media index, disk objects, and ROM directory are intercepted by Access before replacing the origin mount.

```sh
scripts/deploy-homelab.sh admin@docker-host.example \
  /var/mnt/infinite-pc-storage/infinite-pc/web/private https://infinitepc.example.com
```

Keep the domain and its browser origin unchanged to preserve personal disk state.

For rollback, set `INFINITE_PC_IMAGE` in the stack's `.env` to a previous local revision tag and run `docker compose up -d --no-build --wait web`. To stop this deployment, use Compose `stop` with the same Compose files. The other homelab services and the existing shared tunnel run separately.

[Cloudflare documentation for published applications](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/).

For the S3 archive and Netlify-hosted app, see [Netlify and S3](netlify.md).
