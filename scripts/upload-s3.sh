#!/usr/bin/env bash
# Upload the NAS archive or a reviewed website release without deleting S3 objects.
set -euo pipefail

usage() {
    cat <<'HELP'
Usage:
  scripts/upload-s3.sh [archive|verify|plan] [--files-from FILE]
  scripts/upload-s3.sh release DIRECTORY RELEASE_ID [--files-from FILE]

Environment:
  INFINITE_PC_BUCKET     Private S3 bucket (default: infinitepc)
  INFINITE_PC_REGION     AWS region (default: us-east-2)
  INFINITE_PC_NAS        Local NAS project root (required for archive, verify and plan)
  INFINITE_PC_STATE      Local log and lock directory (default: ~/.local/state/infinite-pc-s3)
  AWS_PROFILE            AWS profile to use, if required

The bucket must already exist in your AWS account and block all public access.
A restart skips completed objects verified by rclone's checksum comparison.
FILE contains one regular file path per line, relative to the NAS or release root.
HELP
}

mode=${1:-archive}
bucket=${INFINITE_PC_BUCKET:-infinitepc}
region=${INFINITE_PC_REGION:-us-east-2}
source_dir=${INFINITE_PC_NAS:-}
prefix=nas
file_list=
case "$mode" in
    -h|--help) usage; exit 0 ;;
    archive|verify|plan)
        if [[ $# -eq 3 && $2 == --files-from ]]; then
            file_list=$(realpath -- "$3")
            [[ -s $file_list ]] || { echo 'Select a nonempty list of NAS files.' >&2; exit 2; }
        elif [[ $# -gt 1 ]]; then
            usage >&2
            exit 2
        fi
        [[ -n "$source_dir" ]] || { echo 'Set INFINITE_PC_NAS to the local NAS project root.' >&2; exit 2; }
        [[ -f "$source_dir/wizard-catalog.json" && -d "$source_dir/web/private" ]] ||
            { echo "The NAS project tree is unavailable at $source_dir" >&2; exit 1; }
        ;;
    release)
        [[ ( $# -eq 3 || ( $# -eq 5 && $4 == --files-from ) ) && $3 =~ ^[a-z0-9][a-z0-9-]*$ ]] ||
            { usage >&2; exit 2; }
        source_dir=$2
        prefix="site/$3"
        if [[ $# -eq 5 ]]; then
            file_list=$(realpath -- "$5")
            [[ -s $file_list ]] || { echo 'Select a nonempty list of release files.' >&2; exit 2; }
        fi
        [[ -f "$source_dir/media/index.json" && -d "$source_dir/media/objects" &&
            -f "$source_dir/runtime/seabios.bin" && -f "$source_dir/runtime/vgabios.bin" ]] ||
            { echo 'Select a reviewed release containing media/ and runtime/.' >&2; exit 1; }
        entries=$(find "$source_dir" -mindepth 1 -maxdepth 1 ! -name media ! -name runtime -print -quit)
        [[ -z "$entries" ]] || { echo 'A website release may contain only media/ and runtime/.' >&2; exit 1; }
        ;;
    *) usage >&2; exit 2 ;;
esac

if [[ -n $file_list ]]; then
    source_dir=$(realpath -e -- "$source_dir")
    while IFS= read -r item || [[ -n $item ]]; do
        [[ -n $item && $item != /* && $item != */ && /$item/ != */../* &&
            -f "$source_dir/$item" ]] || {
            echo 'The list must contain only existing files relative to the source root.' >&2
            exit 2
        }
        if [[ $mode == release && $item != media/* && $item != runtime/* ]]; then
            echo 'A selected release file must be under media/ or runtime/.' >&2
            exit 2
        fi
        expected=$(realpath -es -- "$source_dir/$item")
        [[ $(realpath -e -- "$source_dir/$item") == "$expected" ]] || {
            echo 'A selected file or one of its parent paths is a symlink.' >&2
            exit 2
        }
    done < "$file_list"
fi

[[ $bucket =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ && $region =~ ^[a-z0-9-]+$ ]] ||
    { echo 'Invalid bucket or AWS region.' >&2; exit 2; }
[[ -n $file_list || -z $(find "$source_dir" ! -type f ! -type d -print -quit) ]] ||
    { echo 'Source contains a symlink or special file. Resolve it before copying.' >&2; exit 1; }

for tool in aws rclone flock; do
    command -v "$tool" >/dev/null || { echo "Install $tool before running the uploader." >&2; exit 1; }
done

state=${INFINITE_PC_STATE:-${XDG_STATE_HOME:-$HOME/.local/state}/infinite-pc-s3}
umask 077
mkdir -p "$state"
exec 9>"$state/$bucket.lock"
flock -n 9 || { echo "An upload or verification is already running for $bucket." >&2; exit 1; }
export AWS_PAGER=""

owner=$(aws sts get-caller-identity --query Account --output text)
aws s3api head-bucket --bucket "$bucket" --region "$region" --expected-bucket-owner "$owner"
block=$(aws s3api get-public-access-block --bucket "$bucket" --region "$region" \
    --expected-bucket-owner "$owner" \
    --query 'PublicAccessBlockConfiguration.[BlockPublicAcls,IgnorePublicAcls,BlockPublicPolicy,RestrictPublicBuckets]' \
    --output text)
read -r block_acl ignore_acl block_policy restrict_buckets <<< "$block"
[[ $block_acl == True && $ignore_acl == True && $block_policy == True && $restrict_buckets == True ]] ||
    { echo 'Enable all four S3 Block Public Access settings before continuing.' >&2; exit 1; }

log="$state/$bucket.log"
remote=":s3:$bucket/$prefix"
flags=(
    --config /dev/null --s3-provider AWS --s3-env-auth --s3-region "$region"
    --s3-no-check-bucket --s3-chunk-size 64MiB --s3-upload-concurrency 2
    --transfers 3 --checkers 8 --retries 5 --retries-sleep 15s --low-level-retries 10
    --stats 30s --log-level INFO --log-file "$log"
)
if [[ -n $file_list ]]; then
    flags+=(--files-from-raw "$file_list")
fi
printf '%s %s -> s3://%s/%s\nLog: %s\n' "$mode" "$source_dir" "$bucket" "$prefix" "$log"
if [[ $mode == verify ]]; then
    rclone check "$source_dir" "$remote" --one-way "${flags[@]}"
else
    copy_flags=(--checksum --create-empty-src-dirs --s3-directory-markers)
    [[ $mode != plan ]] || copy_flags+=(--dry-run)
    [[ $mode != release ]] || copy_flags+=(--immutable)
    rclone copy "$source_dir" "$remote" "${flags[@]}" "${copy_flags[@]}"
    if [[ $mode != plan ]]; then
        rclone check "$source_dir" "$remote" --one-way "${flags[@]}"
    fi
fi
echo "$mode finished successfully."
