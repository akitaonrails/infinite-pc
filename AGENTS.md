# Repository Guidelines

## Project Structure

Infinite PC is a feasibility study for running era-specific IBM PC configurations in a browser. Start with [docs/README.md](docs/README.md) for the reading order. [docs/feasibility.md](docs/feasibility.md) summarizes engine options, benchmark results, and open decisions. Keep detailed source references and comparisons in `docs/research/`. The runnable code lives in `docs/benchmarks/`, alongside the benchmark methodology and the NASM boot sector. The project has no application build or automated test suite yet.

## Build and Run the Benchmarks

Follow the [benchmark reproduction steps](docs/benchmarks/README.md) to build the external 86Box fork with CMake, Ninja, and `-DAUTOMATION=ON`. Install NASM and make the required machine ROMs available to 86Box. From `docs/benchmarks/`, run:

- `nasm -f bin loop.asm -o boot.bin` assembles the boot sector. Follow the README to pad it into both floppy image sizes.
- `python3 bench.py /path/to/86Box /tmp/bench-vms ibmpc82` runs a smoke benchmark for the IBM PC. Omit the machine ID to run the full matrix.
- `python3 probe.py /path/to/86Box /path/to/vm 30` advances a configured VM by 30 emulated seconds and captures its text screen and a screenshot.

## Style and Validation

Use four-space indents in Python and for NASM instructions. Follow the harness's `snake_case` naming and use the existing 86Box machine IDs in configuration and command examples. The Python scripts use the standard library, and no formatter or linter is configured.

For benchmark changes, run the affected machines and confirm `loop_running=True` before recording timing results. Record the host, 86Box revision, and build options when updating measurements. For research changes, cite upstream URLs and source paths, date measurements, and label estimates as such.

## Commits and Pull Requests

This workspace has no Git history to establish a commit convention. Use a short, imperative subject. In the pull request, summarize the change, link any related issue, and list the checks you ran. Include benchmark output when changing the harness or results, and attach screenshots when they help verify guest behavior.

## Media Updates and S3

Whenever you add software or rebuild a hard drive image, update the NAS catalog and wait for image writers to finish. Load the private deployment configuration, then run `scripts/upload-s3.sh archive` and `scripts/upload-s3.sh verify`. Rerun interrupted uploads and report verification failures before calling the update complete. Publish an updated index and approved media through the separate website release process. See the [Netlify and S3 guide](docs/netlify.md).

Keep homelab hostnames, IP addresses, NAS mounts, AWS credentials, and tunnel settings in ignored local configuration. Review staged files and run a secret scan before pushing deployment changes.
