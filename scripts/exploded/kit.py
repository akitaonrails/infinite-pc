"""PC parts for the exploded views. Units are centimeters, X right, Y toward the rear, Z up."""

import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

FONT = "/usr/share/fonts/liberation/LiberationSans-Bold.ttf"
rng = random.Random(5150)
_materials = {}


def _noise_bump(nodes, links, shader, scale, strength):
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    coords = nodes.new("ShaderNodeTexCoord")
    links.new(coords.outputs["Object"], noise.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = .02
    links.new(noise.outputs[0], bump.inputs["Height"])
    links.new(bump.outputs[0], shader.inputs["Normal"])


def srgb(value):
    channels = [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels], 1)


def material(color, rough=.5, metal=0, grain=0, scale=40, glow=0, glass=0):
    key = (color, rough, metal, grain, scale, glow, glass)
    if key in _materials:
        return _materials[key]
    mat = bpy.data.materials.new(f"{color}-{len(_materials)}")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = srgb(color)
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    if glow:
        shader.inputs["Emission Color"].default_value = srgb(color)
        shader.inputs["Emission Strength"].default_value = glow
    if glass:
        shader.inputs["Coat Weight"].default_value = 1
    if grain:
        _noise_bump(nodes, links, shader, scale, grain)
    _materials[key] = mat
    return mat


class M:
    """Shared finishes."""
    steel = lambda: material("#b9bcbd", .34, .95, .12, 9)
    zinc = lambda: material("#c3c0b4", .4, .9, .25, 5)
    dark_steel = lambda: material("#55585a", .4, .9, .15, 12)
    tin = lambda: material("#d6d8d9", .25, 1)
    gold = lambda: material("#d8a93f", .25, 1)
    copper = lambda: material("#b8693a", .3, 1)
    epoxy = lambda: material("#1b1b1d", .5, 0, .25, 60)
    ceramic = lambda: material("#8b7d86", .45, 0, .1, 40)
    black = lambda: material("#151516", .45, 0, .2, 50)
    matte_black = lambda: material("#1d1e20", .7, 0, .3, 40)
    white = lambda: material("#e9e6dc", .45)
    ink = lambda: material("#cfcfca", .6)
    dark_ink = lambda: material("#30302e", .6)
    sticker = lambda: material("#f1efe6", .5)
    aluminium = lambda: material("#cfd2d4", .38, .95, .35, 25)
    cast = lambda: material("#8f9498", .5, .85, .6, 18)


class Part:
    """Collects boxes and cylinders in one mesh with one slot per material."""

    def __init__(self, name, parent=None, bevel=.03, segments=2):
        self.mesh = bpy.data.meshes.new(name)
        self.object = bpy.data.objects.new(name, self.mesh)
        bpy.context.scene.collection.objects.link(self.object)
        self.object.parent = parent
        self.bm = bmesh.new()
        self.slots = {}
        self.bevel, self.segments = bevel, segments

    def _slot(self, mat):
        if mat.name not in self.slots:
            self.slots[mat.name] = len(self.slots)
            self.mesh.materials.append(mat)
        return self.slots[mat.name]

    def _paint(self, verts, mat, smooth=False):
        slot = self._slot(mat)
        for face in {face for vert in verts for face in vert.link_faces}:
            face.material_index = slot
            face.smooth = smooth

    def box(self, x, y, z, w, d, h, mat, turn=0):
        """Box from its minimum corner."""
        matrix = Matrix.Translation((x + w / 2, y + d / 2, z + h / 2)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Diagonal((w, d, h, 1))
        self._paint(bmesh.ops.create_cube(self.bm, size=1, matrix=matrix)["verts"], mat)
        return self

    def tube(self, x, y, z, radius, length, mat, axis="Z", sides=28, top=None):
        """Cylinder or cone centered on (x, y), rising from z along its axis."""
        turn = {"Z": Matrix(), "X": Matrix.Rotation(math.pi / 2, 4, "Y"), "Y": Matrix.Rotation(-math.pi / 2, 4, "X")}[axis]
        matrix = Matrix.Translation((x, y, z)) @ turn @ Matrix.Translation((0, 0, length / 2))
        verts = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=sides, radius1=radius,
                                      radius2=radius if top is None else top, depth=length, matrix=matrix)["verts"]
        slot = self._slot(mat)
        for face in {face for vert in verts for face in vert.link_faces}:
            face.material_index = slot
            face.smooth = len(face.verts) == 4
        return self

    def poly(self, points, mat):
        """One face from a list of corners."""
        face = self.bm.faces.new([self.bm.verts.new(point) for point in points])
        face.material_index = self._slot(mat)
        return self

    def done(self):
        self.bm.to_mesh(self.mesh)
        self.bm.free()
        if self.bevel:
            bevel = self.object.modifiers.new("bevel", "BEVEL")
            bevel.width, bevel.segments = self.bevel, self.segments
            bevel.limit_method, bevel.angle_limit = "ANGLE", math.radians(50)
            bevel.harden_normals = True
        return self.object


def group(name, parent=None, at=(0, 0, 0)):
    empty = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(empty)
    empty.parent, empty.location = parent, at
    return empty


def text(body, x, y, z, size, mat, parent=None, face="up", align="CENTER", turn=0, depth=.004):
    """Lettering that lies on a surface. `face` names the direction it reads from."""
    curve = bpy.data.curves.new(body[:20], "FONT")
    curve.body, curve.size, curve.extrude = body, size, depth
    curve.align_x, curve.align_y = align, "CENTER"
    curve.font = bpy.data.fonts.load(FONT, check_existing=True)
    curve.materials.append(mat)
    letters = bpy.data.objects.new(body[:20], curve)
    bpy.context.scene.collection.objects.link(letters)
    letters.parent, letters.location = parent, (x, y, z)
    letters.rotation_euler = {
        "up": (0, 0, turn), "front": (math.pi / 2, 0, 0), "right": (math.pi / 2, 0, math.pi / 2),
        "left": (math.pi / 2, 0, -math.pi / 2), "back": (math.pi / 2, 0, math.pi),
    }[face]
    return letters


def wire(points, radius, mat, parent=None):
    curve = bpy.data.curves.new("wire", "CURVE")
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.resolution_u = "3D", radius, 3, 16
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for knot, point in zip(spline.bezier_points, points):
        knot.co = point
        knot.handle_left_type = knot.handle_right_type = "AUTO"
    curve.materials.append(mat)
    cable = bpy.data.objects.new("wire", curve)
    bpy.context.scene.collection.objects.link(cable)
    cable.parent = parent
    return cable


# Circuit boards -------------------------------------------------------------------------------------------------------

def board_image(name, width, depth, base, trace, seed, density=1.0):
    """Solder mask with buses of parallel copper traces, vias, and a ground plane tint."""
    scale = 48
    w, h = int(width * scale), int(depth * scale)
    pick = np.random.default_rng(seed)
    height = np.zeros((h, w), dtype=np.float32)

    def segment(x0, y0, x1, y1, half):
        steps = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        xs = np.linspace(x0, x1, steps).astype(int)
        ys = np.linspace(y0, y1, steps).astype(int)
        for dx in range(-half, half + 1):
            for dy in range(-half, half + 1):
                height[np.clip(ys + dy, 0, h - 1), np.clip(xs + dx, 0, w - 1)] = 1

    for _ in range(int(width * depth * .32 * density)):
        x, y = pick.uniform(0, w), pick.uniform(0, h)
        lines, pitch = int(pick.integers(2, 13)), 5
        along_x = pick.random() < .5
        first, jog, last = pick.uniform(30, 260), pick.uniform(-90, 90), pick.uniform(30, 260)
        for i in range(lines):
            offset = i * pitch
            if along_x:
                points = [(x, y + offset), (x + first, y + offset), (x + first + abs(jog), y + offset + jog), (x + first + abs(jog) + last, y + offset + jog)]
            else:
                points = [(x + offset, y), (x + offset, y + first), (x + offset + jog, y + first + abs(jog)), (x + offset + jog, y + first + abs(jog) + last)]
            for (x0, y0), (x1, y1) in zip(points, points[1:]):
                segment(x0, y0, x1, y1, 0 if lines > 6 else 1)
    vias = np.zeros_like(height)
    yy, xx = np.mgrid[-4:5, -4:5]
    ring = (xx * xx + yy * yy <= 14) & (xx * xx + yy * yy >= 3)
    for _ in range(int(width * depth * 5 * density)):
        x, y = int(pick.uniform(5, w - 6)), int(pick.uniform(5, h - 6))
        vias[y - 4:y + 5, x - 4:x + 5][ring] = 1
    base_rgb, trace_rgb, metal = (np.array(srgb_byte(c)) for c in (base, trace, "#b9b69a"))
    pixels = base_rgb + (trace_rgb - base_rgb) * height[..., None]
    pixels = pixels + (metal - pixels) * vias[..., None]
    image = bpy.data.images.new(name, w, h)
    image.pixels.foreach_set(np.dstack([pixels, np.ones((h, w))]).astype(np.float32).ravel())
    image.pack()
    return image


def srgb_byte(value):
    return [int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]


MASKS = {
    "green": ("#0f4a2c", "#1d6b40"), "dark": ("#123a2a", "#1f5a40"), "bright": ("#0d6138", "#1f8450"),
    "brown": ("#6b5a2c", "#8a763a"), "blue": ("#12406e", "#1e5c94"), "olive": ("#2f4a22", "#476a30"),
}


def pcb(name, width, depth, parent, mask="green", thickness=.16, seed=1, density=1.0):
    """Printed circuit board lying flat, its top at z=0."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new()
    matrix = Matrix.Translation((width / 2, depth / 2, -thickness / 2)) @ Matrix.Diagonal((width, depth, thickness, 1))
    bmesh.ops.create_cube(bm, size=1, matrix=matrix)
    for face in bm.faces:
        for loop in face.loops:
            loop[layer].uv = (loop.vert.co.x / width, loop.vert.co.y / depth)
        face.material_index = 0 if abs(face.normal.z) > .5 else 1
    bm.to_mesh(mesh)
    bm.free()
    base, trace = MASKS[mask]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    picture = nodes.new("ShaderNodeTexImage")
    picture.image = board_image(name, width, depth, base, trace, seed, density)
    links.new(picture.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = .32
    shader.inputs["Coat Weight"].default_value = .4
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = .3, .01
    links.new(picture.outputs["Color"], bump.inputs["Height"])
    links.new(bump.outputs[0], shader.inputs["Normal"])
    mesh.materials.append(mat)
    mesh.materials.append(material("#a79a5c", .6))
    board = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(board)
    board.parent = parent
    return board


class Layout:
    """Places components on a flat board and remembers which areas are taken."""

    def __init__(self, name, width, depth, parent, **look):
        self.root = group(name, parent)
        self.width, self.depth = width, depth
        self.board = pcb(name + "-pcb", width, depth, self.root, **look)
        self.part = Part(name + "-parts", self.root, bevel=.02, segments=1)
        self.taken = []
        self.marks = {}

    def mark(self, key, x, y, z):
        self.marks.setdefault(key, (self.root, Vector((x, y, z))))

    def claim(self, x, y, w, d, gap=.18):
        self.taken.append((x - gap, y - gap, x + w + gap, y + d + gap))

    def free(self, x, y, w, d):
        if x < .4 or y < .4 or x + w > self.width - .4 or y + d > self.depth - .4:
            return False
        return all(x + w <= a or x >= c or y + d <= b or y >= e for a, b, c, e in self.taken)

    def dip(self, x, y, pins=16, label="", wide=False, along="x", socket=False, mat=None, key=None):
        """Dual in-line package with formed legs."""
        length, body = pins / 2 * .254, 1.35 if wide else .64
        w, d = (length, body) if along == "x" else (body, length)
        part, lift = self.part, .5 if socket else .08
        self.claim(x, y, w, d)
        if socket:
            part.box(x - .05, y - .05, 0, w + .1, d + .1, .42, M.black())
        part.box(x, y, lift, w, d, .34, mat or M.epoxy())
        for i in range(pins // 2):
            at = (i + .5) * .254
            for side in (0, 1):
                if along == "x":
                    part.box(x + at - .06, y + (d if side else -.1), 0, .12, .1, lift + .2, M.tin())
                else:
                    part.box(x + (w if side else -.1), y + at - .06, 0, .1, .12, lift + .2, M.tin())
        if along == "x":
            part.tube(x + .12, y + d / 2, lift + .335, .1, .01, M.black(), sides=12)
        else:
            part.tube(x + w / 2, y + d - .12, lift + .335, .1, .01, M.black(), sides=12)
        if label:
            size = min(.34 if wide else .2, max(w, d) / max(len(label), 4) * 1.35)
            text(label, x + w / 2, y + d / 2, lift + .345, size, M.ink(), self.root, turn=0 if along == "x" else math.pi / 2)
        if key:
            self.mark(key, x + w / 2, y + d / 2, lift + .4)

    def qfp(self, x, y, size, label="", maker="", key=None, mat=None):
        """Square surface-mount chip with a fringe of leads."""
        part = self.part
        self.claim(x - .2, y - .2, size + .4, size + .4)
        part.box(x, y, .06, size, size, .3, mat or M.epoxy())
        count = max(8, int(size / .13))
        for i in range(count):
            at = .1 + i * (size - .2) / (count - 1)
            for box in ((x + at - .03, y - .18, .06, .2), (x + at - .03, y + size - .02, .06, .2),
                        (x - .18, y + at - .03, .2, .06), (x + size - .02, y + at - .03, .2, .06)):
                part.box(box[0], box[1], .02, box[2], box[3], .06, M.tin())
        part.tube(x + .25, y + .25, .355, .08, .01, M.matte_black(), sides=14)
        if maker:
            text(maker, x + size / 2, y + size * .66, .365, size * .2, M.ink(), self.root)
        if label:
            text(label, x + size / 2, y + size * .36, .365, min(size * .15, size / len(label) * 1.4), M.ink(), self.root)
        if key:
            self.mark(key, x + size / 2, y + size / 2, .4)

    def pga(self, x, y, size, label, maker="intel", key="cpu", mat=None, socket="#1c1c1e", lever=False, gold_lid=False, lift=.35):
        """Ceramic pin-grid processor in its socket."""
        part = self.part
        self.claim(x, y, size + (.5 if lever else 0), size)
        part.box(x - .1, y - .1, 0, size + .2, size + (.7 if lever else .2), lift, material(socket, .5))
        if lever:
            part.tube(x + size + .22, y + size, lift - .05, .06, size + .2, M.tin(), axis="Y")
            self.part.box(x + size + .15, y - .35, lift - .12, .14, .35, .14, M.tin())
        part.box(x, y, lift + .05, size, size, .28, mat or M.ceramic())
        if gold_lid:
            part.box(x + size * .27, y + size * .27, lift + .33, size * .46, size * .46, .04, M.gold())
        ink = M.white() if not gold_lid else M.gold()
        text(maker, x + size / 2, y + size * (.86 if gold_lid else .72), lift + .335, size * .13, ink, self.root)
        text(label, x + size / 2, y + size * (.14 if gold_lid else .4), lift + .335, min(size * .15, size / len(label) * 1.3), ink, self.root)
        self.mark(key, x + size / 2, y + size / 2, lift + .5)

    def heatsink(self, x, y, size, height=1.6, fan=False, key="cpu", lift=.7, finish=None):
        part, finish = self.part, finish or M.aluminium()
        part.box(x, y, lift, size, size, .25, finish)
        fins = int(size / .32)
        for i in range(fins):
            part.box(x + i * (size - .1) / (fins - 1), y, lift + .25, .1, size, height, finish)
        if fan:
            fan_unit(self.root, x + size / 2, y + size / 2, lift + .25 + height, size, 1.0)
        self.mark(key, x + size / 2, y + size / 2, lift + height + (1.3 if fan else .3))

    def slot(self, x, kind, y=None, key=None):
        """Expansion slot whose rear end sits near the back edge. Returns the slot's center line."""
        finishes = {"isa8": "#1a1a1c", "isa": "#1a1a1c", "vlb": "#1a1a1c", "eisa": "#4a2c1c", "mca": "#53321f", "mca32": "#53321f",
                    "pci": "#efece0", "agp": "#6b3d22", "sbus": "#1a1a1c"}
        mat = material(finishes[kind], .45, 0, .15, 50)
        rear = self.depth - 1.5 if y is None else y
        pieces = {"isa8": [(8.5, 0)], "isa": [(8.5, 0), (5.2, 8.75)], "eisa": [(13.9, 0)], "mca": [(5.4, 0), (3.4, 5.7)],
                  "mca32": [(5.4, 0), (8.0, 5.7)], "pci": [(6.6, 1.6), (1.7, 8.35)], "agp": [(2.4, 3.4), (4.6, 5.95)], "sbus": [(6.6, 0)],
                  "vlb": [(8.5, 0), (5.2, 8.75)]}[kind]
        wide = {"isa8": .9, "isa": .9, "vlb": .9, "eisa": 1.0}.get(kind, .72)
        for length, start in pieces:
            self._connector(x, rear - start - length, wide, length, mat)
        reach = max(length + start for length, start in pieces)
        if kind == "vlb":
            self._connector(x, rear - 14.2 - 5.6, wide, 5.6, material("#7a4a26", .45, 0, .15, 50))
            reach = 19.8
        self.claim(x - wide / 2, rear - reach, wide, reach)
        self.mark(key or "slots", x, rear - reach / 2, 1.1)
        return x

    def _connector(self, x, y, wide, length, mat):
        self.part.box(x - wide / 2, y, 0, wide, length, 1.1, mat)
        self.part.box(x - .1, y + .15, 1.08, .2, length - .3, .04, material("#070708", .8))
        count = int((length - .4) / .254)
        for i in range(count):
            for side in (-1, 1):
                self.part.box(x + side * .16 - .05, y + .25 + i * .254, 1.09, .1, .1, .03, M.gold())

    def simm(self, x, y, count, kind="simm30", key="ram", pitch=None, fitted=None, along="x"):
        """A row of memory sockets with modules standing in the first `fitted`."""
        length = {"simm30": 8.9, "simm72": 10.8, "dimm": 13.4}[kind]
        tall = {"simm30": 1.7, "simm72": 2.3, "dimm": 3.0}[kind]
        pitch = pitch or {"simm30": .95, "simm72": 1.1, "dimm": 1.2}[kind]
        chips = {"simm30": 9, "simm72": 8, "dimm": 8}[kind]
        fitted = count if fitted is None else fitted
        plastic = M.white() if kind != "dimm" else M.black()
        row = group("memory", self.root, (x, y, 0))
        row.rotation_euler[2] = 0 if along == "x" else math.pi / 2
        part = Part("memory", row, bevel=.015, segments=1)
        for i in range(count):
            at = i * pitch
            part.box(0, at, 0, length, .6, .75, plastic)
            for end in (0, length - .35):
                part.box(end, at + .05, .7, .35, .5, .7, M.tin() if kind != "dimm" else M.white())
            if i >= fitted:
                part.box(.4, at + .25, .74, length - .8, .1, .03, M.gold())
                continue
            part.box(.4, at + .22, .5, length - .8, .13, tall, material("#17623a", .35))
            part.box(.5, at + .2, .55, length - 1, .17, .3, M.gold())
            step = (length - 1.2) / chips
            for chip in range(chips):
                for side in (-.02, .35):
                    part.box(.6 + chip * step + .08, at + side, .5 + tall * .34, step - .16, .2, tall * .52, M.epoxy())
        part.done()
        w, d = (length, count * pitch) if along == "x" else (count * pitch, length)
        x0 = x if along == "x" else x - count * pitch
        self.claim(x0, y, w, d)
        self.mark(key, x0 + w / 2, y + d / 2, tall + .6)

    def cap(self, x, y, radius=.32, height=1.0, color="#24324a"):
        self.claim(x - radius, y - radius, 2 * radius, 2 * radius, .06)
        self.part.tube(x, y, .02, radius, height, material(color, .35), sides=24)
        self.part.tube(x, y, height + .015, radius * .86, .02, M.aluminium(), sides=24)

    def tantalum(self, x, y, color="#c77a2a"):
        self.claim(x - .2, y - .15, .4, .3, .05)
        self.part.tube(x, y, .1, .17, .3, material(color, .4), sides=16, top=.1)

    def crystal(self, x, y, label="", key=None):
        self.claim(x, y, 1.1, .45)
        self.part.box(x, y, .05, 1.1, .45, .36, M.tin())
        if label:
            text(label, x + .55, y + .22, .42, .17, M.dark_ink(), self.root)
        if key:
            self.mark(key, x + .55, y + .22, .5)

    def battery(self, x, y, kind="coin", key="battery"):
        if kind == "coin":
            self.claim(x, y, 2.3, 2.3)
            self.part.tube(x + 1.15, y + 1.15, 0, 1.15, .3, M.black(), sides=36)
            self.part.tube(x + 1.15, y + 1.15, .3, 1.0, .14, M.steel(), sides=36)
            text("CR2032", x + 1.15, y + 1.15, .45, .28, M.dark_ink(), self.root)
            self.mark(key, x + 1.15, y + 1.15, .5)
        else:
            self.claim(x, y, 3, 1.1)
            for i in range(3):
                self.part.tube(x + i * 1.02, y + .55, .55, .5, 1.0, material("#2d59b0" if kind == "barrel" else "#d9d6cc", .35), axis="X")
            self.mark(key, x + 1.5, y + .55, 1.1)

    def jack(self, x, kind, key=None):
        """Socket on the rear edge."""
        y = self.depth
        if kind == "din":
            self.claim(x, y - 1.6, 1.8, 1.6)
            self.part.box(x, y - 1.5, 0, 1.8, 1.7, 1.8, M.black())
            self.part.tube(x + .9, y + .2, .9, .68, .03, M.tin(), axis="Y")
            self.part.tube(x + .9, y + .21, .9, .55, .03, M.black(), axis="Y")
        elif kind == "ps2":
            for i, color in enumerate(("#6f5aa8", "#4f9d6b")):
                self.part.box(x, y - 1.3, i * 1.35, 1.4, 1.5, 1.3, material(color, .4))
                self.part.tube(x + .7, y + .2, .65 + i * 1.35, .42, .03, M.tin(), axis="Y")
            self.claim(x, y - 1.4, 1.4, 1.4)
        else:
            width, color = {"serial": (3.1, "#2a7f86"), "parallel": (5.3, "#a8325a"), "usb": (1.4, "#d6d8d9"), "vga": (3.1, "#2c4fa3"),
                            "lan": (1.7, "#d6d8d9"), "scsi": (5.0, "#d6d8d9"), "audio": (3.8, "#1c1c1e")}[kind]
            self.claim(x, y - 1.4, width, 1.4)
            self.part.box(x, y - 1.2, 0, width, 1.3, 1.1, material(color, .4))
            self.part.box(x + .1, y + .1, .1, width - .2, .25, .9, M.tin())
        self.mark(key or "ports", x + .9, y, 1.6)

    def power_header(self, x, y, kind="at", key="power-in"):
        w, d = (5.0, .9) if kind == "at" else (4.4, 1.0)
        self.claim(x, y, w, d)
        self.part.box(x, y, 0, w, d, .9, M.white())
        columns = 12 if kind == "at" else 10
        for i in range(columns):
            for row in range(1 if kind == "at" else 2):
                self.part.box(x + .16 + i * (w - .2) / columns, y + .2 + row * .42, .86, .2, .25, .06, M.black())
        self.mark(key, x + w / 2, y + d / 2, 1)

    def header(self, x, y, pins=40, key=None, color="#1c1c1e", along="x"):
        length = pins / 2 * .254 + .6
        w, d = (length, .85) if along == "x" else (.85, length)
        self.claim(x, y, w, d)
        self.part.box(x, y, 0, w, d, .85, material(color, .45))
        self.part.box(x + .15, y + .15, .84, w - .3, d - .3, .03, material("#070708", .8))
        if key:
            self.mark(key, x + w / 2, y + d / 2, .9)

    def fill(self, style="ttl", amount=1.0):
        """Scatter period support parts over the free area."""
        names = ["SN74LS245N", "SN74LS373N", "SN74LS00N", "SN74S08N", "SN74LS158N", "SN74LS138N", "SN74LS04N", "SN74LS74N"]
        area = self.width * self.depth
        if style == "ttl":
            for row in np.arange(.8, self.depth - 1, 1.35):
                for column in np.arange(.8, self.width - 2, 2.75):
                    pins = rng.choice((14, 14, 16, 16, 20))
                    if rng.random() < .82 * amount and self.free(column, row, pins / 2 * .254, .64):
                        self.dip(column, row, pins, rng.choice(names))
            small = int(area * .22 * amount)
        else:
            for _ in range(int(area * .035 * amount)):
                size = rng.choice((1.0, 1.3, 1.6))
                x, y = rng.uniform(.6, self.width - 2), rng.uniform(.6, self.depth - 2)
                if self.free(x - .2, y - .2, size + .4, size + .4):
                    self.qfp(x, y, size)
            for _ in range(int(area * .09 * amount)):
                x, y = rng.uniform(.6, self.width - 2), rng.uniform(.6, self.depth - 1.4)
                if self.free(x, y, 1.0, .6):
                    self.claim(x, y, 1.0, .6, .1)
                    self.part.box(x, y + .1, .03, 1.0, .4, .16, M.epoxy())
                    for i in range(7):
                        self.part.box(x + .06 + i * .14, y, .01, .06, .6, .05, M.tin())
            small = int(area * 1.1 * amount)
        for _ in range(small):
            x, y = rng.uniform(.5, self.width - .8), rng.uniform(.5, self.depth - .8)
            if not self.free(x, y, .3, .3):
                continue
            if style == "ttl":
                if rng.random() < .7:
                    self.claim(x, y, .55, .2, .05)
                    self.part.box(x, y, .05, .5, .16, .35, material(rng.choice(("#c89a3c", "#b5652c", "#cfae62")), .5))
                else:
                    self.tantalum(x, y)
            else:
                self.claim(x, y, .22, .12, .04)
                self.part.box(x, y, .005, .2, .1, .07, material(rng.choice(("#1c1c1e", "#a98f63", "#8f7a55")), .5))
                self.part.box(x - .03, y, .005, .05, .1, .075, M.tin())
                self.part.box(x + .18, y, .005, .05, .1, .075, M.tin())
        for _ in range(int(area * .02 * amount) if style != "ttl" else 0):
            x, y = rng.uniform(.8, self.width - 1), rng.uniform(.8, self.depth - 1)
            if self.free(x - .32, y - .32, .64, .64):
                self.cap(x, y, .3, .95, rng.choice(("#1c1c22", "#24324a", "#2d2433")))

    def finish(self):
        self.part.done()
        return self


# Cards ----------------------------------------------------------------------------------------------------------------

def card(name, parent, length=20, height=10.6, bus="isa", mask="green", chips=(), style="ttl", amount=.9, port=None, side=1, seed=3, sink=None, extra=None):
    """Expansion card standing in the YZ plane at x=0, its bracket at y=0 and its edge connector below z=0.

    `side` is 1 when parts face right, as on ISA cards, and -1 when they face left, as on PCI cards.
    """
    root = group(name, parent)
    flat = group(name + "-flat", root)
    # Board X runs from the bracket toward the front, board Y runs up.
    if side > 0:
        flat.matrix_basis = Matrix(((0, 0, 1, .08), (-1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    else:
        flat.matrix_basis = Matrix(((0, 0, -1, -.08), (1, 0, 0, -length), (0, 1, 0, 0), (0, 0, 0, 1)))
    board = Layout(name, length, height, flat, mask=mask, seed=seed)
    place = (lambda at, w: at) if side > 0 else (lambda at, w: length - at - w)
    for chip in chips:
        kind, x, y, *rest = chip
        if kind == "dip":
            pins, label, *more = rest
            board.dip(place(x, pins / 2 * .254), y, pins, label, wide=pins >= 24, **(more[0] if more else {}))
        elif kind == "qfp":
            size, label, *more = rest
            board.qfp(place(x, size), y, size, label, *more)
        elif kind == "ram":
            columns, rows, label = rest
            for column in range(columns):
                for row in range(rows):
                    board.dip(place(x + column * 2.4, 2.03), y + row * 1.15, 16, label)
        elif kind == "sink":
            size, = rest
            board.claim(place(x, size), y, size, size)
            board.heatsink(place(x, size), y, size, .9, lift=.3)
        elif kind == "fan":
            size, = rest
            board.claim(place(x, size), y, size, size)
            fan_unit(board.root, place(x, size) + size / 2, y + size / 2, .3, size, 1)
        elif kind == "header":
            pins, = rest
            board.header(place(x, pins / 2 * .254 + .6), y, pins)
    board.fill(style, amount)
    board.finish()
    edge = Part(name + "-edge", root, bevel=.01, segments=1)
    spans = {"isa8": [(8.2, .6)], "isa": [(8.2, .6), (4.9, 9.4)], "vlb": [(8.2, .6), (4.9, 9.4), (5.3, 14.9)], "mca": [(5.0, .6), (3.0, 6.2)], "mca32": [(5.0, .6), (7.6, 6.2)],
             "pci": [(6.3, 2.2), (1.4, 8.8)], "agp": [(2.0, 4.0), (4.2, 6.6)], "eisa": [(13.4, .6)]}[bus]
    for span, start in spans:
        edge.box(-.08, -start - span, -.95, .16, span, .97, material(MASKS[mask][0], .4))
        for i in range(int(span / .254)):
            for face in (-.1, .08):
                edge.box(face, -start - i * .254 - .22, -.9, .02, .16, .75, M.gold())
    edge.box(-1.5, .02, -1.3, 1.9, .1, height + 2.2, M.steel())
    edge.box(-1.5, .02, height + .8, 1.9, 1.1, .1, M.steel())
    for kind, z in ([port] if isinstance(port, tuple) else port or []):
        width, color = {"db9": (3.0, "#d6d8d9"), "db25": (5.2, "#d6d8d9"), "db37": (6.6, "#d6d8d9"), "vga": (3.0, "#2c4fa3"), "rca": (.9, "#d8a93f"),
                        "bnc": (1.2, "#d6d8d9"), "rj": (1.4, "#efece0"), "jack": (.7, "#1c1c1e"), "scsi": (5.0, "#d6d8d9")}[kind]
        if kind in ("rca", "bnc", "jack"):
            edge.tube(-.5, .1, z, width / 2, .9, material(color, .3, 1 if kind != "jack" else 0), axis="Y")
        else:
            edge.box(-1.0, .1, z, 1.0, .55, width, material(color, .3, .8 if color == "#d6d8d9" else 0))
            edge.box(-.85, .5, z + .2, .7, .2, width - .4, M.black())
    edge.done()
    return root


# Drives and power -----------------------------------------------------------------------------------------------------

def fan_unit(parent, x, y, z, size, thick, axis="Z"):
    root = group("fan", parent, (x, y, z))
    if axis == "Y":
        root.rotation_euler[0] = -math.pi / 2
    part = Part("fan", root, bevel=.02, segments=1)
    rim, half = .12, size / 2
    for at in ((-half, -half, size, rim), (-half, half - rim, size, rim), (-half, -half, rim, size), (half - rim, -half, rim, size)):
        part.box(at[0], at[1], 0, at[2], at[3], thick, M.black())
    for sx in (-1, 1):
        for sy in (-1, 1):
            part.box(sx * half - (half * .3 if sx > 0 else 0), sy * half - (half * .3 if sy > 0 else 0), 0, half * .3, half * .3, thick, M.black())
    part.tube(0, 0, .1, half * .36, thick - .1, M.matte_black())
    part.tube(0, 0, thick, half * .3, .02, M.sticker())
    for i in range(7):
        angle = i * math.tau / 7
        a, b = angle, angle + .62
        r0, r1 = half * .34, half * .9
        part.poly([(r0 * math.cos(a), r0 * math.sin(a), thick * .85), (r1 * math.cos(a), r1 * math.sin(a), thick * .85),
                   (r1 * math.cos(b), r1 * math.sin(b), thick * .3), (r0 * math.cos(b), r0 * math.sin(b), thick * .3)], M.matte_black())
    part.done()
    return root


def power_supply(parent, w=15, d=14, h=8.6, label="130 W", kind="at", finish=None):
    """Metal box with its fan at the rear and a harness at the front. Origin at the minimum corner."""
    root = group("power-supply", parent)
    part = Part("psu", root, bevel=.06)
    part.box(0, 0, 0, w, d, h, finish or M.zinc())
    for i in range(12):
        part.box(w * .12 + i * w * .065, d * .12, h - .005, w * .025, d * .22, .02, M.black())
    part.box(w * .2, d * .48, h + .002, w * .6, d * .36, .02, M.sticker())
    for i in range(5):
        part.box(w * .25, d * .52 + i * .55, h + .022, w * (.32 if i % 2 else .45), .12, .01, M.dark_ink())
    part.box(w - .02, d * .7, h * .42, .5, 1.6, 1.3, material("#a8281f", .4))
    part.done()
    text(label, w * .5, d * .79, h + .03, min(.85, w * .85 / len(label)), material("#a8281f", .5), root)
    fan_unit(root, w * .45, d - .4, h / 2, min(h, w) * .86, .5, "Y")
    colors = {"at": ["#d8641c", "#b3231c", "#d8c020", "#1f3f9a", "#141414", "#141414", "#e6e3d8", "#b3231c"],
              "atx": ["#d8641c", "#d8641c", "#141414", "#b3231c", "#141414", "#1f8a3c", "#d8c020", "#6b3aa0"]}[kind]
    for i, color in enumerate(colors):
        x = w * .2 + i * .42
        wire([(x, .2, h * .45), (x - .3, -2.0, h * .42), (x - 1.2, -3.6, h * .2 - .1 * (i % 3)), (x - 1.0, -5.2, h * .16)], .13, material(color, .4), root)
    plug = Part("plug", root, bevel=.04)
    plug.box(w * .2 - 1.25, -6.1, h * .16 - .45, 3.5, .95, .9, M.white())
    for k in range(2):
        plug.box(w * .72 + k * 1.6 - .8, -4.6, h * .3, 2.0 / 1.4, .9, .7, M.white())
    plug.done()
    for k in range(2):
        for i, color in enumerate(("#b3231c", "#141414", "#141414", "#d8c020")):
            x = w * .72 + k * 1.6 - .6 + i * .3
            wire([(x, .2, h * .5), (x, -1.8, h * .55), (x, -3.8, h * .35)], .11, material(color, .4), root)
    return root


def floppy_525(parent, height=8.2, face="#1d1d1f", brand="", led="#ff3b22"):
    """5.25-inch drive with its front at y=0. Full height is 8.2 cm, half height 4.1 cm."""
    root = group("floppy", parent)
    part, w, d = Part("floppy", root, bevel=.05), 14.6, 20.0
    front = material(face, .5, 0, .2, 50)
    part.box(0, .9, .2, .25, d - 1, height - .5, M.aluminium())
    part.box(w - .25, .9, .2, .25, d - 1, height - .5, M.aluminium())
    part.box(0, .9, .2, w, d - 1, height * .42, M.cast())
    part.box(-.1, 0, 0, w + .2, .9, height, front)
    slot = height * (.52 if height > 5 else .5)
    part.box(.5, -.02, slot, w - 1, .1, .32, material("#050506", .8))
    if height > 5:
        part.box(w * .38, -.55, slot + .15, 3.2, .6, 1.3, front)
        part.box(w * .38, -.6, slot + 1.35, 3.2, .3, .25, front)
    else:
        part.tube(w * .5, -.7, slot + .7, .3, .8, front, axis="Y")
        part.box(w * .5 - .35, -.95, slot - .9, .7, .35, 1.9, front)
    part.tube(1.4, -.05, slot - (1.9 if height > 5 else 1.0), .2, .08, material(led, .3, 0, 0, 40, 2), axis="Y")
    top = .2 + height * .42
    part.tube(w * .5, d * .42, top, 3.4, .5, M.steel(), sides=48)
    part.tube(w * .5, d * .42, top + .5, 1.5, .35, M.dark_steel(), sides=36)
    part.box(w * .42, d * .62, top, 2.4, 3.6, .9, M.black())
    for x in (w * .4, w * .6):
        part.tube(x, d * .58, top + .5, .16, 7, M.tin(), axis="Y")
    part.done()
    logic = group("floppy-logic", root, (.8, d * .58, height - .5))
    board = Layout("floppy-board", w - 1.6, d * .38, logic, mask="green", seed=11)
    board.header(4, d * .38 - 1.4, 34)
    board.fill("ttl", .9)
    board.finish()
    if brand:
        text(brand, w * .82, -.01, height * .2, .55, M.ink(), root, face="front")
    return root


def floppy_35(parent, face="#d8d2bf", led="#5fe04a"):
    root = group("floppy", parent)
    part, w, d, h = Part("floppy35", root, bevel=.04), 10.2, 14.6, 2.6
    front = material(face, .5, 0, .15, 50)
    part.box(0, .5, 0, w, d, h - .2, M.zinc())
    part.box(.6, 3, h - .21, w - 1.2, d - 5, .04, M.steel())
    part.tube(w / 2, d * .62, h - .19, 1.7, .05, M.dark_steel(), sides=36)
    part.box(-.1, 0, -.05, w + .2, .5, h + .1, front)
    part.box(.4, -.02, h * .58, w - .8, .1, .34, material("#0a0a0b", .8))
    part.box(w * .36, -.03, h * .44, w * .28, .12, .7, front)
    part.box(w * .76, -.25, h * .16, 1.2, .3, .55, front)
    part.box(w * .12, -.04, h * .2, .5, .1, .2, material(led, .3, 0, 0, 40, 2))
    part.done()
    return root


def hard_disk(parent, form="3.5", label="", face=None, size=""):
    """Sealed disk with its controller board underneath. `form` is 5.25 (full height) or 3.5."""
    root = group("hard-disk", parent)
    w, d, h = {"5.25": (14.6, 20.3, 8.2), "5.25h": (14.6, 20.3, 4.1), "3.5": (10.2, 14.7, 2.6), "3.5t": (10.2, 14.7, 4.1)}[form]
    part = Part("hard-disk", root, bevel=.1, segments=3)
    big = form.startswith("5.25")
    body = M.matte_black() if big else M.cast()
    part.box(0, .8, .6, w, d, h - 1.0, body)
    part.box(.5, 1.4, h - .5, w - 1, d - 1.3, .3, M.aluminium() if not big else M.matte_black())
    if big:
        part.tube(w * .5, d * .45, h - .25, 5.2, .25, M.dark_steel(), sides=60)
        part.tube(w * .5, d * .45, h, 1.3, .2, M.steel(), sides=36)
        part.box(-.1, 0, 0, w + .2, .8, h, material(face or "#1d1d1f", .5, 0, .2, 50))
        part.tube(1.4, -.05, h * .2, .2, .08, material("#ff3b22", .3, 0, 0, 40, 2), axis="Y")
    else:
        part.tube(w * .42, d * .56, h - .22, 3.4, .08, M.steel(), sides=60)
        part.tube(w * .42, d * .56, h - .15, .7, .06, M.dark_steel(), sides=30)
    for x in (.9, w - .9):
        for y in (1.8, d * .5, d - .2):
            part.tube(x, y, h - .22, .2, .1, M.dark_steel(), sides=6)
    top = h - .2 + (.45 if big else .09)
    part.box(w * .22, d * .56, top - (.02 if not big else .2), w * .56, d * .32, .02, M.sticker())
    part.done()
    if label:
        text(label, w * .5, d * .77, top + (.02 if not big else -.17), min(1.0, 7.4 / len(label)), M.dark_ink(), root)
    if size:
        text(size, w * .5, d * .66, top + (.02 if not big else -.17), .8, material("#a8281f", .5), root)
    logic = group("hard-disk-logic", root, (.4, 2, .5))
    board = Layout("hard-disk-board", w - .8, d - 2.4, logic, mask="green", seed=21)
    board.finish()
    return root


def cd_drive(parent, face="#d8d2bf", speed="4x"):
    root = group("cd-drive", parent)
    part, w, d, h = Part("cd-drive", root, bevel=.05), 14.6, 19.5, 4.1
    front = material(face, .5, 0, .15, 50)
    part.box(0, .7, 0, w, d, h - .1, M.zinc())
    part.box(2, 4, h - .11, w - 4, d - 8, .05, M.steel())
    part.box(-.1, 0, 0, w + .2, .7, h, front)
    part.box(.8, -.12, h * .5, w - 1.6, .2, 1.5, front)
    part.box(.8, -.02, h * .49, w - 1.6, .1, .06, material("#0a0a0b", .8))
    part.box(w - 2.4, -.2, h * .18, 1.5, .3, .6, front)
    part.tube(1.3, -.06, h * .26, .25, .1, material("#0a0a0b", .6), axis="Y")
    part.tube(2.7, -.25, h * .26, .4, .3, front, axis="Y")
    part.box(w - 4.4, -.04, h * .22, .5, .1, .25, material("#ffb02e", .3, 0, 0, 40, 2))
    part.box(w * .25, d * .3, h - .05, w * .5, d * .3, .02, M.sticker())
    part.done()
    text("COMPACT DISC", w * .5, -.13, h * .72, .5, material("#7a7566", .6), root, face="front")
    text(speed, w * .5, d * .45, h - .02, 1.5, M.dark_ink(), root)
    return root


def picture_tube(parent, w=20, h=15.5, d=20, glow="#17211c", lines=(), ink="#7dffa8"):
    """Cathode-ray tube facing -Y, centered on its axis."""
    root = group("picture-tube", parent)
    part = Part("tube", root, bevel=.5, segments=4)
    part.box(-w / 2, 0, -h / 2, w, 2.4, h, material("#3d4a47", .12, 0, 0, 40, 0, 1))
    part.done()
    glass = Part("tube-face", root, bevel=.35, segments=4)
    glass.box(-w / 2 + .7, -.25, -h / 2 + .7, w - 1.4, .5, h - 1.4, material(glow, .06, 0, 0, 40, 0, 1))
    glass.done()
    for i, line in enumerate(lines):
        text(line, -w / 2 + 2, -.27, h / 2 - 2.6 - i * h * .1, h * .075, material(ink, .4, 0, 0, 40, 3), root, face="front", align="LEFT")
    band = Part("tube-band", root, bevel=.1)
    for z in (-h / 2 - .12, h / 2 - .08):
        band.box(-w / 2, 1.2, z, w, 1.1, .2, M.steel())
    for x in (-w / 2 - .12, w / 2 - .08):
        band.box(x, 1.2, -h / 2, .2, 1.1, h, M.steel())
    band.done()
    funnel = bpy.data.meshes.new("funnel")
    bm = bmesh.new()
    rings = []
    for step in range(9):
        at = step / 8
        blend = at ** .8
        rx, rz = (w / 2 - .3) * (1 - blend) + 1.6 * blend, (h / 2 - .3) * (1 - blend) + 1.6 * blend
        power = 6 * (1 - at) + 2 * at
        ring = []
        for i in range(48):
            angle = i * math.tau / 48
            c, s = math.cos(angle), math.sin(angle)
            reach = (abs(c) ** power + abs(s) ** power) ** (-1 / power)
            ring.append(bm.verts.new((rx * c * reach, 2.4 + at * (d * .5), rz * s * reach)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(48):
            bm.faces.new((a[i], a[(i + 1) % 48], b[(i + 1) % 48], b[i])).smooth = True
    bm.normal_update()
    bm.to_mesh(funnel)
    bm.free()
    funnel.materials.append(material("#2a2c2e", .35, 0, .2, 20))
    shell = bpy.data.objects.new("funnel", funnel)
    bpy.context.scene.collection.objects.link(shell)
    shell.parent = root
    neck, rear = Part("neck", root, bevel=.05), 2.4 + d * .5
    neck.tube(0, rear - .5, 0, 1.45, d * .3, material("#aeb7b8", .1, 0, 0, 40, 0, 1), axis="Y")
    for i in range(3):
        neck.tube(0, rear - 1.6 + i * .9, 0, 4.2 - i * .75, .8, M.copper(), axis="Y", sides=40)
    neck.tube(0, rear + 1.4, 0, 2.3, 1.0, M.white(), axis="Y", sides=32)
    neck.box(-2.6, rear + d * .27, -2.6, 5.2, .2, 5.2, material(MASKS["brown"][0], .4))
    neck.done()
    wire([(w * .2, 5, h * .32), (w * .3, 9, h * .5), (w * .25, rear + 3, h * .3)], .22, material("#a8281f", .35), root)
    return root


# Cases ----------------------------------------------------------------------------------------------------------------

def sheet(parent, name, w, d, h, t, mat, holes=(), bevel=.06, at=(0, 0, 0)):
    """Slab with rectangular or round openings cut through it. A hole is (x, y, z, w, d, h) or (x, y, z, radius, axis)."""
    slab = Part(name, parent, bevel=0)
    slab.box(0, 0, 0, w, d, h, mat)
    body = slab.done()
    body.location = at
    if holes:
        cutter = Part(name + "-holes", parent, bevel=0)
        for hole in holes:
            if len(hole) == 6:
                cutter.box(*hole, mat)
            else:
                x, y, z, radius, axis = hole
                cutter.tube(x, y, z, radius, 4, mat, axis=axis)
        tool = cutter.done()
        tool.location = at
        tool.hide_render = True
        tool.hide_set(True)
        cut = body.modifiers.new("holes", "BOOLEAN")
        cut.object, cut.operation, cut.solver = tool, "DIFFERENCE", "EXACT"
    soften = body.modifiers.new("bevel", "BEVEL")
    soften.width, soften.segments = bevel, 3
    soften.limit_method, soften.angle_limit = "ANGLE", math.radians(50)
    return body


def tray(parent, w, d, h, slots=(), slot_z=1.6, finish=None, psu=None, posts=True, ports=None, lip=2.2):
    """Chassis: floor, rear wall with card openings, and folded sides."""
    root, finish, t = group("chassis", parent), finish or M.zinc(), .12
    sheet(root, "floor", w, d, t, t, finish, [(w * .12 + i * 1.1, 1.6, -1, .5, 3.4, 3) for i in range(int(w * .3))])
    holes = [(x - .7, -1, slot_z, 1.45, 3, min(h - slot_z - 1.4, 10.4)) for x in slots]
    if psu:
        px, pw, ph = psu
        holes.append((px + pw * .45, -1, ph * .5 + .3, ph * .4, "Y"))
        holes.append((px + pw * .82, -1, ph * .3, 2.2, 3, 2.6))
    for x, z, pw, ph in ports or ():
        holes.append((x, -1, z, pw, 3, ph))
    sheet(root, "rear", w, t, h, t, finish, holes, at=(0, d - t, 0))
    sheet(root, "left", t, d, lip, t, finish)
    sheet(root, "right", t, d, lip, t, finish, at=(w - t, 0, 0))
    sheet(root, "front", w, t, h * .55, t, finish, [(w * .08 + i * 1.0, -1, 1.2, .45, 3, h * .28) for i in range(int(w * .35))])
    if posts:
        studs = Part("posts", root, bevel=.02)
        for x in (1.6, w * .3, w * .58):
            for y in (d * .24, d * .55, d - 2.6):
                studs.tube(x, y, t, .3, .7, M.white(), sides=16)
        studs.done()
    return root


def cover(parent, w, d, h, mat, vents=True, rear=False, name="cover"):
    """Painted steel lid: top and two sides."""
    root, t = group(name, parent), .14
    holes = [(w * .1 + i * .9, d * .72, -2, .35, 3.0, 5) for i in range(int(w * .25))] if vents else []
    sheet(root, "lid-top", w, d, t, t, mat, holes, at=(0, 0, h - t), bevel=.08)
    sheet(root, "lid-left", t, d, h - .02, t, mat, bevel=.06)
    sheet(root, "lid-right", t, d, h - .02, t, mat, bevel=.06, at=(w - t, 0, 0))
    if rear:
        sheet(root, "lid-rear", w, t, h - .02, t, mat, bevel=.06, at=(0, d - t, 0))
    return root


def bezel(parent, w, h, mat, bays=(), t=2.0, grille=None, name="bezel"):
    """Front panel at y=0 facing -Y. A bay is (x, z, w, h)."""
    root = group(name, parent)
    sheet(root, "bezel", w, t, h, t, mat, [(x, -1, z, bw, t + 2, bh) for x, z, bw, bh in bays], bevel=.18)
    if grille:
        gx, gz, gw, gh, pitch, upright = grille
        lines = Part("grille", root, bevel=0)
        dark = material("#101010", .8)
        if upright:
            for i in range(int(gw / pitch)):
                lines.box(gx + i * pitch, -.012, gz, pitch * .5, .03, gh, dark)
        else:
            for i in range(int(gh / pitch)):
                lines.box(gx, -.012, gz + i * pitch, gw, .03, pitch * .5, dark)
        lines.done()
    return root


def badge(parent, label, x, z, size, color="#e8e6de", plate=None, y=-.02, wide=None):
    if plate:
        wide = wide or len(label) * size * .72
        back = Part("badge", parent, bevel=.03)
        back.box(x - wide / 2, y - .06, z - size * .75, wide, .08, size * 1.5, material(plate, .35, .3))
        back.done()
        y -= .07
    return text(label, x, y, z, size, material(color, .4), parent, face="front")


def ribbon(parent, points, width=5, color="#a9adb0"):
    """Flat cable that follows points in the YZ plane, with its red first wire."""
    curve = [Vector(point) for point in points]
    path = []
    for i in range(len(curve) - 1):
        p0, p1, p2, p3 = curve[max(i - 1, 0)], curve[i], curve[i + 1], curve[min(i + 2, len(curve) - 1)]
        for step in range(12):
            t = step / 12
            path.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    path.append(curve[-1])
    part = Part("ribbon", parent, bevel=0)
    strands = int(width / .127)
    for a, b in zip(path, path[1:]):
        for i in range(0, strands, 2):
            mat = material("#a8281f", .5) if i == 0 else material(color if i % 4 else "#969a9d", .5)
            x0, x1 = i * .127, min(i + 2, strands) * .127
            part.poly([(a.x + x0, a.y, a.z), (a.x + x1, a.y, a.z), (b.x + x1, b.y, b.z), (b.x + x0, b.y, b.z)], mat)
    end = curve[-1]
    part.box(end.x - .2, end.y - .4, end.z - .3, width + .4, .8, .6, M.black())
    part.done()
    return part.object


# Later processors, risers, and server parts ------------------------------------------------------------------------------

def cartridge(layout, x, y, label="Pentium II", length=13.4, key="cpu", fan=True, maker="intel"):
    """Slot 1 processor standing on the board, its long side along X, heat sink toward the front."""
    part = layout.part
    layout.claim(x - .4, y - 3.6, length + .8, 5.6)
    part.box(x - .3, y, 0, length + .6, .9, 1.2, material("#5a3622", .45, 0, .15, 50))
    for side in (-.9, length + .1):
        part.box(x + side, y - .1, 0, .8, 1.1, 6.4, M.black())
    part.box(x, y + .1, 1.2, length, 1.5, 6.0, M.matte_black())
    part.box(x + .4, y - .35, 1.5, length - .8, .45, 5.6, M.aluminium())
    for i in range(24):
        part.box(x + .5 + i * (length - 1.1) / 23, y - 2.0, 1.5, .12, 1.7, 5.6, M.aluminium())
    if fan:
        unit = fan_unit(layout.root, x + length / 2, y - 2.0, 4.3, 5.2, 1.0, "Y")
        unit.rotation_euler[0] = math.pi / 2
    text(label, x + length * .5, y + 1.0, 7.215, .75, M.ink(), layout.root)
    text(maker, x + length * .12, y + 1.0, 7.215, .7, M.ink(), layout.root)
    layout.mark(key, x + length * .72, y + .4, 7.3)


def riser(parent, depth, height, kinds, mask="green", seed=31):
    """Board that stands in the main board and carries sideways slots. Its slots face left."""
    root = group("riser", parent)
    flat = group("riser-flat", root)
    # Board X runs up, board Y runs toward the rear, and the parts face left.
    flat.matrix_basis = Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
    board = Layout("riser", height, depth, flat, mask=mask, seed=seed)
    for i, kind in enumerate(kinds):
        board.slot(1.5 + i * 2.05, kind, y=depth - .8)
    board.fill("smd", .4)
    board.finish()
    edge = Part("riser-edge", root, bevel=.01, segments=1)
    edge.box(0, depth * .2, -.95, .16, depth * .6, .97, material(MASKS[mask][0], .4))
    for i in range(int(depth * .6 / .254)):
        for face in (-.02, .16):
            edge.box(face, depth * .2 + .06 + i * .254, -.9, .02, .16, .75, M.gold())
    edge.done()
    return root


def drive_sled(parent, label="4.3 GB"):
    """Hot-plug disk: the drive, its carrier, and the handle on its face. Front at y=0, standing on edge."""
    root = group("sled", parent)
    part, w, d, h = Part("sled", root, bevel=.05), 3.4, 17, 11
    part.box(0, 1, 0, .2, d, h, M.zinc())
    part.box(.4, 1.6, .5, 2.6, d - 2, h - 1, M.cast())
    part.box(3.0, 2.0, 1.0, .06, d - 3, h - 2, M.aluminium())
    part.box(3.05, 4, 2.4, .03, d * .45, h * .5, M.sticker())
    part.box(-.1, 0, -.1, w + .1, 1, h + .2, material("#4a4d54", .5, 0, .2, 50))
    part.box(.6, -.5, h * .62, w - 1.3, .55, h * .3, material("#2b2d32", .5))
    for i, color in enumerate(("#5fe04a", "#5fe04a", "#ffb02e")):
        part.tube(1.0 + i * .7, -.04, h * .16, .16, .08, material(color, .3, 0, 0, 40, 2), axis="Y")
    part.done()
    text(label, 3.09, 8, h * .47, 1.2, M.dark_ink(), root, face="right")
    return root


def loudspeaker(parent, radius=3.0, depth=1.6):
    """Paper cone facing -Y."""
    root = group("speaker", parent)
    part = Part("speaker", root, bevel=.04)
    part.tube(0, .3, 0, radius, .4, M.zinc(), axis="Y", sides=48)
    part.tube(0, 0, 0, radius * .92, .32, M.black(), axis="Y", sides=48)
    part.tube(0, -.05, 0, radius * .4, .1, M.matte_black(), axis="Y", sides=36)
    part.tube(0, .7, 0, radius * .85, depth, M.dark_steel(), axis="Y", sides=48, top=radius * .5)
    part.tube(0, .7 + depth, 0, radius * .5, .9, M.steel(), axis="Y", sides=40)
    part.done()
    return root
