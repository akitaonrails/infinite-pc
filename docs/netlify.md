# Netlify and S3

The Hugo site in `~/Projects/akitaonrails-hugo` uses a Git-connected Netlify site with the build and publish directory in `netlify.toml`. Its older images are loaded directly from S3, including a bucket in `us-east-2`. Infinite PC uses the same division. Netlify serves the Vite app and its routes. CloudFront can stream disk byte ranges from an approved release in S3.

## Back up the NAS

Keep `infinitepc` in `us-east-2` with S3 Block Public Access enabled. In AWS IAM, open **Users → YOUR_IAM_USER → Permissions → Add permissions → Create inline policy**. Paste [the scoped policy](../deploy/infinitepc-s3-iam.json) into the JSON tab and save it as `InfinitePCStorage`. Use the existing AWS credentials in the workspace or set `AWS_PROFILE` to the intended profile. [AWS IAM instructions](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_manage-attach-detach.html)

Use the AWS CLI and rclone. Set `INFINITE_PC_NAS` to the local NAS project root. Set `INFINITE_PC_BUCKET` and `INFINITE_PC_REGION` if your bucket differs from the examples below. Keep the real NAS path, SSH host, tunnel credentials, and any deployment environment files in local configuration outside Git. Configure AWS authentication via an AWS CLI profile or another supported credential provider. From the repository run:

```sh
scripts/upload-s3.sh plan
scripts/upload-s3.sh archive
scripts/upload-s3.sh verify
```

The archive stores every file under `INFINITE_PC_NAS` at the same relative path under `s3://infinitepc/nas/`. S3 receives raw file bytes. NAS sparse files and hard links come to about 350 GiB when expanded to individual objects. The copy only creates or updates objects, checks their contents, and keeps extra remote objects. Pause any writers creating or changing disk images before taking a consistent backup.

For a media update, use `scripts/upload-s3.sh archive --files-from changed-media.txt` to upload and verify just the changed files. List one NAS-relative file per line, including the new media index, its new disk objects, and any new archives or manifests. Run `scripts/upload-s3.sh verify --files-from changed-media.txt` to recheck those files.

For a long run, start the same command in an existing terminal multiplexer or detach it:

```sh
nohup scripts/upload-s3.sh archive > /tmp/infinitepc-s3-upload.out 2>&1 </dev/null &
tail -f "${XDG_STATE_HOME:-$HOME/.local/state}/infinite-pc-s3/infinitepc.log"
```

Rerun the command after a disconnect or restart. The local lock prevents simultaneous runs on this machine. Checksums skip completed objects. A process crash can leave the current object's multipart upload unfinished. The next run retries that object. Configure a bucket lifecycle rule to abort incomplete multipart uploads after seven days, without an object-expiration action. [AWS multipart cleanup](https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpu-abort-incomplete-mpu-lifecycle-config.html)

## Prepare a website release

The archive contains private masters, installer images, and ROMs. Use a separate reviewed directory with `media/index.json`, `media/objects/`, and `runtime/` for each browser release. Include only files approved for the release audience. For a public release, include only media you can distribute publicly. A site login alone does not protect assets served by an open CDN.

Keep the production homelab on the same reviewed release as Netlify. After Netlify is live, use the [paired deployment check](deployment.md) to validate the homelab mount before updating its container.

```sh
scripts/upload-s3.sh release /path/to/reviewed-release 2026-12-24-demo
```

For an additive update, use `release DIRECTORY RELEASE_ID --files-from FILE` to upload new content-addressed objects and a new versioned index. List paths relative to the release directory. Upload and verify the objects before uploading the index. The uploader refuses to replace an existing object with different bytes.

Configure CloudFront with an S3 REST origin and Origin Access Control. Grant `s3:GetObject` to the CloudFront service principal only for `arn:aws:s3:::infinitepc/site/*`, conditioned on the specific distribution ARN. Block all viewer paths outside `/site/`. Keep the NAS prefix private. Use a unique release ID for each release so its paths are immutable. [CloudFront origin access control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)

The distribution must serve disk requests as normal `206 Partial Content` responses and serve the index from the same release. Apply [the S3 CORS example](../deploy/infinitepc-s3-cors.example.json) after replacing the Netlify hostname. Allow `GET`, `HEAD`, and `OPTIONS` on the CloudFront behavior. Forward `Origin`, `Access-Control-Request-Method`, and `Access-Control-Request-Headers` to S3. Keep `OPTIONS` uncached unless the cache key includes those three headers. v86 sends `X-Accept-Encoding` with its range requests, which requires a CORS preflight. Keep binary responses uncompressed. Supply `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Resource-Policy: same-origin` on runtime responses so Netlify’s same-origin proxy can serve the PCem iframe and keep it cross-origin isolated. Preserve MIME types for JavaScript and WebAssembly. [CloudFront byte ranges](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/RangeGETs.html) · [Netlify proxy rewrites](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/)

Attach a cache policy that keeps `/site/*` objects at the edge, with a long default TTL and `Origin` in the cache key. S3 objects from the uploader carry no `Cache-Control` header, so the policy's default TTL decides how long they stay. Request the same range twice and look for `X-Cache: Hit from cloudfront` on the second response. On December 25, 2026, this policy cut a repeated 128 KiB read from São Paulo from about 750 ms to 20 ms.

Check the CDN using a real object from the release index:

```sh
curl -fsS -D - -o /dev/null -H 'Origin: https://infinitepc.io' \
  -H 'Range: bytes=0-511' \
  'https://YOUR-DISTRIBUTION.cloudfront.net/site/YOUR-RELEASE/media/objects/OBJECT.img'
```

Expect status `206`, a 512-byte response, and the appropriate CORS header. Test the preflight on the same URL with `curl -X OPTIONS` and the headers `Origin: https://infinitepc.io`, `Access-Control-Request-Method: GET`, and `Access-Control-Request-Headers: range,x-accept-encoding`.

## Connect Netlify and Cloudflare

1. In Netlify, choose **Import an existing project → GitHub** and select [akitaonrails/infinite-pc](https://github.com/akitaonrails/infinite-pc). If GitHub omits it from the list, grant the Netlify GitHub app access to that repository. Use `main` and leave the base directory blank. The checked-in [Netlify configuration](../netlify.toml) sets the build command and publish directory. A locally built `dist/` also works for a manual deploy. [Netlify deployment setup](https://docs.netlify.com/start/overview/)
2. Set `INFINITE_PC_ASSET_BASE_URL` on Netlify to the reviewed release base, for example `https://YOUR-DISTRIBUTION.cloudfront.net/site/2026-12-24-demo/`. Use the [asset hosting settings](asset-hosting.md#settings) to split media and runtime across origins if needed. Netlify needs no AWS credentials for the build. With the URL settings unset, the build uses only the open FreeDOS and MS-DOS beta demo and their browser firmware. Its publish directory excludes private media and sparse blank disks.
3. Add `infinitepc.io` as the primary domain in Netlify and keep DNS at Cloudflare. Use the apex target Netlify shows under **Pending DNS verification**. To redirect `www` at Cloudflare, create a proxied A record named `www` with value `192.0.2.1`. Add a Single Redirect from the wildcard pattern `http*://www.infinitepc.io/*` to `https://infinitepc.io/${2}`, with status 301 and query-string preservation enabled. [Netlify external DNS](https://docs.netlify.com/manage/domains/configure-domains/configure-external-dns/) · [Cloudflare redirect setup](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/create-dashboard/)
4. On the Netlify URL and custom domain, check HTTPS, `crossOriginIsolated`, a deep exhibit URL, the media request’s `206` response, and at least one v86 and one PCem guest for releases that include both backends. Check the signed-in asset path separately if the collection requires access control.

Build locally with `npm ci` and `python3 scripts/build-netlify.py`. With a configured release, the generated Netlify rules proxy `/runtime/*` on the site origin so the PCem iframe is accessible to the page. The browser retrieves `/media/*` directly from the release origin, which bypasses Netlify for hard-drive and CD ranges.

## Search engines and automated traffic

The build writes a static page for every route, with its own title, description, canonical address, and social card, plus `sitemap.xml` and `robots.txt`. `src/site-pages.js` generates them from the catalog. Unknown addresses return status `404`.

`robots.txt` lets search engines and social previews read the pages and keeps every crawler out of `/media/`, `/runtime/`, and the FrogFind proxy. It also turns away crawlers that collect text for AI training. Well-behaved crawlers follow it. The FrogFind proxy also refuses requests that do not come from the site.

These optional settings cover the rest:

- In Cloudflare, turn on **Security → Bots → Bot Fight Mode** and block AI crawlers under **AI Crawl Control**. Test one v86 and one PCem guest afterward, since a challenge on a proxied runtime file stops a guest from starting.
- In CloudFront, attach a response headers policy with `X-Robots-Tag: noindex` to the `/site/*` behavior. It keeps disk images out of search results. Keep the existing CORS and cross-origin headers in the same policy.
- In Google Search Console and Bing Webmaster Tools, submit `https://YOUR-DOMAIN/sitemap.xml`.

## Enable Google Analytics

In **Project configuration → Environment variables**, set `GOOGLE_ANALYTICS_ID` to the GA4 web stream’s measurement ID (for example, `G-XXXXXXXXXX`). Make it available to **Builds** for **Production** and redeploy. The build adds the Google tag for page views on the catalog, machine pages, and other site routes. Leave the variable unset to omit the tag. Visit the deployed site and open **Reports → Realtime** in Google Analytics to confirm your visit appears. [Google’s GA4 web setup](https://developers.google.com/analytics/devguides/collection/ga4)
