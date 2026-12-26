"""Render exploded views: blender -b --python-exit-code 1 -P render.py -- OUTPUT_DIR [--draft] [exhibit ...]"""

import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import scene
from machines import MACHINES

GAP = .043  # Smallest distance between two label centers, as a fraction of the picture's width.
ASPECT = .75
# Marks the pictures can do without: they would crowd the main board.
UNLABELED = {"power-in", "riser-slot", "disk-plug", "ram-slot", "cpu-slot", "scsi", "front", "chassis", "graphics-port"}


def spread_labels(places):
    """Move labels apart until none overlap, keeping each as near its part as it can be."""
    points = {key: (x, y * ASPECT) for key, (x, y) in places.items()}
    labels = {key: list(point) for key, point in points.items()}
    for step in range(600):
        for key, label in labels.items():
            for axis in (0, 1):
                label[axis] += (points[key][axis] - label[axis]) * .04 * (1 - step / 600)
        for a, first in labels.items():
            for b, second in labels.items():
                if a >= b:
                    continue
                across, down = second[0] - first[0], second[1] - first[1]
                distance = math.hypot(across, down) or 1e-6
                if distance < GAP:
                    push = (GAP - distance) / 2 / distance
                    for axis, change in ((0, across * push), (1, down * push)):
                        first[axis] -= change
                        second[axis] += change
        for label in labels.values():
            label[0] = min(max(label[0], .03), .97)
            label[1] = min(max(label[1], .03), ASPECT - .03)
    return {key: {"point": places[key], "label": [round(x, 4), round(y / ASPECT, 4)]} for key, (x, y) in labels.items()}


arguments = sys.argv[sys.argv.index("--") + 1:]
draft = "--draft" in arguments
output, *wanted = [argument for argument in arguments if argument != "--draft"]
output = pathlib.Path(output)
output.mkdir(parents=True, exist_ok=True)
catalog = json.loads((pathlib.Path(__file__).parents[2] / "src/catalog.json").read_text())
years = {exhibit["id"]: exhibit["year"] for exhibit in catalog}
for exhibit in wanted or MACHINES:
    scene.reset()
    machine = MACHINES[exhibit]()
    size = (1000, 750, 32) if draft else (2400, 1800, 256)
    places = scene.shoot(machine, years[exhibit], str(output / f"{exhibit}.png"), *size)
    (output / f"{exhibit}.json").write_text(json.dumps(spread_labels({key: place for key, place in places.items() if key not in UNLABELED})))
    print("DONE", exhibit, len(places))
