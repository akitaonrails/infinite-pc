"""Stacks a machine's layers apart, films them, and records where each labeled part lands in the picture."""

import math

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

import kit

# The wall colors of the four rooms on the timeline, by the last year each one covers.
BACKDROPS = {1989: "#a8653f", 1994: "#3f7a70", 1999: "#9a5064", 2000: "#46659c"}


class Machine:
    """A computer built lying flat, its lid upward. Towers are turned upright at the end."""

    def __init__(self, width, depth, height, tower=False):
        self.width, self.depth, self.height, self.tower = width, depth, height, tower
        self.root = kit.group("machine")
        self.marks = {}
        self.guides = []

    def layer(self, name, lift=0, forward=0, side=0):
        return kit.group(name, self.root, (side, -forward, lift))

    def standing(self, name, left=0, forward=0, up=0):
        """Layer in a tower whose own axes read as seen from the front: X across, Z up."""
        frame = kit.group(name, self.root, (up, -forward, self.height + left))
        frame.rotation_euler[1] = math.pi / 2
        return frame

    def mark(self, key, parent, at):
        self.marks[key] = (parent, Vector(at))

    def adopt(self, layout):
        """Take over the marks of a finished circuit board."""
        for key, place in layout.marks.items():
            self.marks.setdefault(key, place)

    def guide(self, x, y, low, high):
        """Dashed line showing which way the layers slide apart."""
        part = kit.Part("guide", self.root, bevel=0)
        z = low
        while z < high:
            part.tube(x, y, z, .055, min(.9, high - z), kit.material("#8d8470", .8), sides=8)
            z += 1.6
        part.done()

    def upright(self):
        if self.tower:
            self.root.rotation_euler[1] = -math.pi / 2


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit._materials.clear()
    kit.rng.seed(5150)


def _area(name, location, target, size, power, color="#ffffff"):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.size, light.color = power, size, kit.srgb(color)[:3]
    lamp = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(lamp)
    lamp.location = location
    lamp.rotation_euler = (Vector(target) - lamp.location).to_track_quat("-Z", "Y").to_euler()


def _corners():
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    points = []
    for thing in bpy.context.scene.objects:
        if thing.type in ("MESH", "CURVE", "FONT") and not thing.hide_render:
            evaluated = thing.evaluated_get(graph)
            points += [thing.matrix_world @ Vector(corner) for corner in evaluated.bound_box]
    return points


def shoot(machine, year, path, width=1600, height=1200, samples=160, azimuth=None, elevation=30):
    """Frame everything, render with Cycles, and return the marks as fractions of the picture."""
    machine.upright()
    points = _corners()
    low = Vector(min(p[i] for p in points) for i in range(3))
    high = Vector(max(p[i] for p in points) for i in range(3))
    middle, reach = (low + high) / 2, (high - low).length

    scene = bpy.context.scene
    azimuth = math.radians(azimuth if azimuth is not None else (-47 if machine.tower else 34))
    tilt = math.radians(elevation)
    away = Vector((math.sin(azimuth) * math.cos(tilt), -math.cos(azimuth) * math.cos(tilt), math.sin(tilt)))
    lens = bpy.data.cameras.new("camera")
    camera = bpy.data.objects.new("camera", lens)
    scene.collection.objects.link(camera)
    scene.camera = camera
    lens.lens, lens.clip_end = 90, 5000
    camera.rotation_euler = away.to_track_quat("Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = width, height
    turn = camera.rotation_euler.to_matrix()
    right, up = turn @ Vector((1, 0, 0)), turn @ Vector((0, 1, 0))
    half_w = lens.sensor_width / 2 / lens.lens * .95
    half_h = half_w * height / width
    # Perspective framing: find the nearest point on the line of sight from which everything fits, then recenter.
    center = middle.copy()
    for _ in range(12):
        distance, spread = 0, [[], []]
        for point in points:
            offset = point - center
            depth = offset.dot(away)
            distance = max(distance, depth + abs(offset.dot(right)) / half_w, depth + abs(offset.dot(up)) / half_h)
        for point in points:
            offset = point - center
            scale = distance - offset.dot(away)
            spread[0].append(offset.dot(right) / scale)
            spread[1].append(offset.dot(up) / scale)
        center += right * (max(spread[0]) + min(spread[0])) / 2 * distance + up * (max(spread[1]) + min(spread[1])) / 2 * distance
    camera.location = center + away * distance

    floor = kit.Part("floor", bevel=0)
    floor.box(-3000, -3000, low.z - .5, 6000, 6000, .3, kit.material(next(color for last, color in BACKDROPS.items() if year <= last), .9))
    floor.done()
    _area("key", middle + Vector((-reach * .5, -reach * .9, reach * 1.3)), middle, reach * .8, reach * reach * 17, "#fff4e4")
    _area("fill", middle + Vector((reach * 1.3, -reach * .6, reach * .5)), middle, reach * 1.2, reach * reach * 5, "#e6f0ff")
    _area("rim", middle + Vector((reach * .2, reach * 1.2, reach * 1.1)), middle, reach * .8, reach * reach * 12)
    if machine.tower:
        _area("side", middle + Vector((-reach * 1.4, -reach * .3, reach * .4)), middle, reach, reach * reach * 5)
    world = bpy.data.worlds.new("world")
    scene.world = world
    world.use_nodes = True
    sky = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
    sky.inputs[0].default_value, sky.inputs[1].default_value = kit.srgb("#e8e4dc"), .5

    scene.render.engine = "CYCLES"
    devices = bpy.context.preferences.addons["cycles"].preferences
    devices.compute_device_type = "OPTIX"
    devices.get_devices()
    for device in devices.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.cycles.samples, scene.cycles.use_denoising = samples, True
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = "AgX"
    looks = [item.identifier for item in scene.view_settings.bl_rna.properties["look"].enum_items]
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            scene.view_settings.look = look
            break
        except TypeError:
            continue
    scene.view_settings.exposure = 0
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.update()
    places = {}
    for key, (parent, at) in machine.marks.items():
        seen = world_to_camera_view(scene, camera, parent.matrix_world @ at)
        places[key] = [round(seen.x, 4), round(1 - seen.y, 4)]
    return places
