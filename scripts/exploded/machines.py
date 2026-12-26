"""The computers, one function per exhibit."""

import math

from kit import *
from scene import Machine

IBM = "#d9d2bf"
BLACK = "#222224"


def ibm_planar(board, slots, banks):
    """The 5150 and 5160 system boards share their plan: slots at the rear left, 8088 beside them, memory in front."""
    pitch = 2.54 if slots == 5 else 2.0
    lines = [board.slot(1.6 + i * pitch, "isa8") for i in range(slots)]
    edge = lines[-1] + 1.3
    board.jack(edge + (1.4 if slots == 5 else .6), "din", "keyboard")
    if slots == 5:
        board.jack(edge + 3.8, "din", "cassette")
    board.dip(edge + .8, 21.5, 40, "INTEL 8087", wide=True, socket=True, mat=M.ceramic(), key="fpu") if board.width - edge > 7 else None
    board.dip(edge + .8, 19.2, 40, "INTEL P8088", wide=True, socket=True, key="cpu")
    for i in range(6 if slots == 5 else 2):
        x = 1.4 + i * 3.3
        board.dip(x, 15.4, 24, "IBM ROM", wide=True, socket=True, key="rom")
    for i, label in enumerate(("P8237A-5", "P8255A-5", "P8253-5", "P8259A")):
        pins = (40, 40, 24, 28)[i]
        if i < 3:
            board.dip(1.2 + i * 5.6, 12.6, pins, label, wide=True, key="support" if i == 0 else None)
    for row in range(banks):
        for column in range(9):
            board.dip(1.0 + column * 2.24, .9 + row * 1.45, 16, "MK4116" if slots == 5 else "4164", key="ram" if row == 1 and column == 4 else None)
    board.header(board.width - 1.4, 7.4, 12, "power-in", "#e9e6dc", along="y")
    board.crystal(edge + 2.6, 24.6, "14.31818")
    board.fill("ttl")
    return lines




# Assembly -------------------------------------------------------------------------------------------------------------

class Spread:
    """How far each layer moves from its place in the closed case: (lift off the board side, forward, sideways)."""

    def __init__(self, board=(12, 5, -19), cards=(26, 5, -19), psu=(16, -3, 25), drives=(19, 13, 22), lid=(49, 0, 0), front=(0, 17, 0)):
        self.board, self.cards, self.psu, self.drives, self.lid, self.front = board, cards, psu, drives, lid, front


DESK = Spread()
TOWER = Spread(board=(14, 7, -4), cards=(30, 6, -6), psu=(15, 4, 14), drives=(17, 21, 9), lid=(26, -52, 0), front=(2, 38, 0))


def assemble(m, plan, seat, paint, cards=(), psu=None, drives=(), front=None, wrap=None, spread=None, holes=(),
             finish=None, vents=True, card_lift=0):
    """Put one computer together in pieces.

    `plan` draws the main board and returns its slot lines. `seat` is the board's corner in the case. Places in a tower
    are given as seen from its front: across, back, and up. `front` draws a panel that comes off by itself, and `wrap`
    one that comes off with the lid.
    """
    spread = spread or (TOWER if m.tower else DESK)
    w, d, h = m.width, m.depth, m.height

    def spot(offset):
        lift, forward, side = offset
        if m.tower:
            return m.standing("part", lift, forward, side)
        return m.layer("part", lift, forward, side)

    base = m.layer("base")
    level = m.layer("board", *spread.board)
    corner = group("seat", level, (seat[0], seat[1], .8))
    board, lines = plan(corner)
    board.finish()
    m.adopt(board)
    opening = (psu["at"][0], psu["size"][0], psu["size"][2]) if psu and not m.tower else None
    tray(base, w, d, h, [seat[0] + x for x in lines], psu=opening, ports=holes, finish=finish)
    m.mark("chassis", base, (w * .42, d * .06, .3) if not m.tower else (w * .1, d * .2, .3))

    above = m.layer("cards", *spread.cards)
    for index, key, options in cards:
        made = card(key, above, **options)
        made.location = (seat[0] + lines[index], d - .3, 2 + card_lift)
        m.mark(key, made, (0, -options.get("length", 20) * .72, options.get("height", 10.6) * .6))
    if psu:
        made = power_supply(spot(spread.psu), *psu["size"], psu["label"], psu.get("kind", "at"))
        made.location = psu["at"]
        pw, pd, ph = psu["size"]
        m.mark("psu", made, (pw * .4, pd * .12, ph + .1))
    for make, at, key, *moved in drives:
        lift, forward, side = moved[0] if moved else (0, 0, 0)
        made = make(spot(tuple(a + b for a, b in zip(spread.drives, (lift, forward, side)))))
        made.location = at
        if key:
            m.mark(key, made, (5, 3, 3.0) if make.__name__ != "tall" else (7, 5, 8.3))
    lift, forward, side = spread.lid
    lift += 10 if wrap else 0
    lid = m.layer("lid", lift, forward, side)
    cover(lid, w, d, h, paint, vents=vents)
    m.mark("cover", lid, (w * .45, d * .45, h) if not m.tower else (w * .55, d * .5, h))
    if wrap:
        wrap(group("wrap", lid, (0, -1.4, 0)))
    if front:
        panel = spot(spread.front)
        front(panel)
        m.mark("front", panel, (w * .3, 0, h * .92) if not m.tower else (h * .5, 0, w * .4))
    if not m.tower:
        for x, y in ((1, 1), (w - 1, 1), (w - 1, d - 1), (1, d - 1)):
            m.guide(x, y, 3, lift)
    return m


def small_floppy(face, led="#5fe04a"):
    return lambda parent: floppy_35(parent, face, led)


def big_floppy(face="#1d1d1f", height=4.1, brand=""):
    def drive(parent):
        return floppy_525(parent, height, face, brand)
    if height > 5:
        drive.__name__ = "tall"
    return drive


def disk(form, label, size, face=None):
    def drive(parent):
        return hard_disk(parent, form, label, face, size)
    if form == "5.25":
        drive.__name__ = "tall"
    return drive


def cd(face, speed):
    return lambda parent: cd_drive(parent, face, speed)


def plaster(color):
    return material(color, .55, 0, .3, 60)


def button(parent, x, z, radius, color, y=-.5):
    part = Part("button", parent, bevel=.08)
    part.tube(x, y, z, radius, .6, material(color, .4), axis="Y", sides=32)
    part.done()


def lamps(parent, x, z, colors=("#5fe04a", "#ffb02e"), gap=1.0):
    part = Part("lamps", parent, bevel=.03)
    for i, color in enumerate(colors):
        part.box(x, -.08, z - i * gap, .7, .15, .3, material(color, .3, 0, 0, 40, 2))
    part.done()


def slab(parent, x, z, w, h, color, y=-.12, thick=.2):
    part = Part("slab", parent, bevel=.05)
    part.box(x, y, z, w, thick, h, plaster(color))
    part.done()


# Cards ------------------------------------------------------------------------------------------------------------------

def isa(length, port, chips, **more):
    return dict(bus=more.pop("bus", "isa"), length=length, height=more.pop("height", 10.4), port=port, chips=chips, **more)


def pci(length, port, chips, **more):
    return dict(bus=more.pop("bus", "pci"), length=length, height=more.pop("height", 9.4), port=port, chips=chips, style="smd", side=-1, **more)


MDA = isa(33, [("db9", 5.5), ("db25", 0)], [("dip", 9, 6.5, 40, "MC6845P"), ("dip", 16, 6.5, 24, "IBM MDA ROM"), ("ram", 4, 1.6, 8, 3, "D2114")], bus="isa8")
FLOPPY = isa(24, ("db37", 1.5), [("dip", 7, 4.5, 40, "NEC D765AC"), ("header", 18, 7.5, 34)], bus="isa8")
CGA = isa(33, [("db9", 6), ("rca", 4), ("rca", 2.4)], [("dip", 9, 6.5, 40, "MC6845P"), ("ram", 16, 1.6, 5, 2, "MK4116")], bus="isa8")
XT_DISK = isa(33, None, [("dip", 5, 6.6, 40, "XEBEC 104"), ("dip", 12, 6.6, 28, "WD 5000X ROM"), ("header", 26, 8.4, 34), ("header", 21, 8.4, 20)], bus="isa8")
AT_DISK = isa(33, None, [("dip", 5, 6.4, 40, "WD1010A"), ("dip", 12, 6.4, 40, "NEC D765AC"), ("header", 27, 8.6, 34), ("header", 21, 8.6, 34)])
EGA = isa(33, [("db9", 5), ("rca", 3), ("rca", 1.6)], [("qfp", 5, 4.4, 2.6, "EGA CRTC"), ("qfp", 9.5, 4.4, 2.6, "EGA SEQ"), ("ram", 14, 2, 7, 4, "4464")], bus="isa8")
VGA_ISA = isa(20, ("vga", 5), [("qfp", 6, 3.6, 2.8, "ET4000AX"), ("dip", 12, 6.6, 28, "VGA BIOS"), ("ram", 11, 1.4, 3, 3, "44C256")], style="smd")
IDE_MULTI = isa(16, [("db25", 4.2), ("db9", .4)], [("qfp", 6, 4, 2.4, "SUPER I/O"), ("header", 9, 8.6, 40), ("header", 9, 1.6, 34)], style="smd", height=10)
SOUND = isa(20, [("db25", 3.6), ("jack", 2.4), ("jack", 1.2)], [("qfp", 6, 4.6, 2.2, "CT1745A"), ("qfp", 10, 4.6, 1.8, "YMF262"), ("header", 14, 8.4, 40)], style="smd")
MODEM = isa(18, [("rj", 6), ("rj", 3.8)], [("qfp", 6, 4, 2.4, "MODEM DSP"), ("dip", 11, 6.6, 28, "ROM")], style="smd")
LAN_ISA = isa(17, [("bnc", 6), ("rj", 2.4)], [("qfp", 5, 4, 2.6, "3C509B"), ("dip", 10, 6.4, 28, "BOOT ROM")], style="smd")
SCSI_ISA = isa(17, ("scsi", 2), [("qfp", 5, 4, 2.4, "AIC-6360"), ("dip", 10, 6.4, 28, "SCSI BIOS"), ("header", 10, 1.6, 50)], style="smd")
VLB_VIDEO = isa(33, ("vga", 5), [("qfp", 9, 4.2, 3.4, "MACH32"), ("ram", 16, 2, 4, 4, "44C256"), ("dip", 5, 7.2, 28, "VGA BIOS")], bus="vlb", style="smd", height=10.6)
VLB_DISK = isa(33, None, [("qfp", 11, 4.2, 2.4, "VL IDE"), ("header", 18, 8.8, 40), ("header", 24, 8.8, 40)], bus="vlb", style="smd", height=10)
PCI_VIDEO = pci(17, ("vga", 5), [("qfp", 6, 4, 3.0, "S3 TRIO64V+"), ("qfp", 11.5, 2.4, 1.5, ""), ("qfp", 11.5, 5.4, 1.5, "")])
PCI_LAN = pci(12, ("rj", 4), [("qfp", 4.4, 3.4, 2.4, "3C905"), ], height=7.4)
PCI_SCSI = pci(17, ("scsi", 2), [("qfp", 6, 3.4, 3.0, "AIC-7880"), ("header", 9, 7.4, 68)])
AGP_VIDEO = pci(17, ("vga", 5), [("sink", 6, 3, 4.2), ("qfp", 12, 1.6, 1.6, ""), ("qfp", 12, 4.6, 1.6, "")], bus="agp")


def mca(length, port, chips, wide=False):
    return dict(bus="mca32" if wide else "mca", length=length, height=8.4, port=port, chips=chips, style="smd")


# Boards -----------------------------------------------------------------------------------------------------------------

def sheet_of(parent, w, d, mask, seed):
    return Layout("main-board", w, d, parent, mask=mask, seed=seed)


def plan_ibm(slots, banks):
    def plan(parent):
        board = sheet_of(parent, 21.6, 30.5, "green", 1)
        return board, ibm_planar(board, slots, banks)
    return plan


def plan_at(parent):
    board = sheet_of(parent, 30.5, 33, "green", 2)
    lines = [board.slot(1.8 + i * 2.4, "isa8" if i in (0, 6) else "isa") for i in range(8)]
    board.jack(23.2, "din", "keyboard")
    board.pga(22.6, 22.8, 3.0, "80286-8")
    board.dip(27.6, 21.2, 40, "80287-8", wide=True, along="y", socket=True, key="fpu")
    board.power_header(24.6, 28.6)
    board.dip(22, 18.6, 40, "8042 KEYBOARD", wide=True, socket=True, key="support")
    for i in range(4):
        board.dip(1.2 + i * 4.2, 15, 28, "IBM ROM", wide=True, socket=True, key="rom")
    board.dip(18.6, 15.2, 24, "MC146818", wide=True, key="battery")
    for row in range(4):
        for column in range(9):
            board.dip(1 + column * 2.24, .9 + row * 1.5, 16, "128K x1", key="ram" if row == 1 and column == 4 else None)
    for i, label in enumerate(("P8237A-5", "P8237A-5", "P8254-2")):
        board.dip(1.2 + i * 5.6, 12, (40, 40, 24)[i], label, wide=True)
    board.fill("ttl")
    return board, lines


def plan_portable(parent):
    board = sheet_of(parent, 30, 26, "green", 3)
    lines = [board.slot(1.8 + i * 2.54, "isa8") for i in range(5)]
    board.dip(16, 20.4, 40, "INTEL P8088", wide=True, socket=True, key="cpu")
    board.dip(16, 18, 40, "8087", wide=True, socket=True, key="fpu")
    board.dip(23, 20.4, 28, "COMPAQ ROM", wide=True, socket=True, key="rom")
    for i, label in enumerate(("P8237A-5", "P8255A-5", "P8253-5", "P8259A")):
        board.dip(1.2 + i * 5.8, 12.2, (40, 40, 24, 28)[i], label, wide=True, key="support" if i == 0 else None)
    for row in range(4):
        for column in range(9):
            board.dip(1 + column * 2.24, .9 + row * 1.45, 16, "4164", key="ram" if row == 1 and column == 4 else None)
    board.fill("ttl")
    return board, lines


def plan_amstrad(parent):
    board = sheet_of(parent, 34, 34, "brown", 4)
    lines = [board.slot(1.8 + i * 2.6, "isa8") for i in range(3)]
    for x, kind in ((11, "parallel"), (17.5, "serial"), (22, "din"), (25.4, "vga")):
        board.jack(x, kind, {"din": "keyboard"}.get(kind))
    board.dip(12, 26, 40, "8086-2", wide=True, socket=True, key="cpu")
    board.dip(12, 23.4, 40, "8087", wide=True, socket=True, key="fpu")
    board.qfp(20.5, 23.4, 3.2, "GATE ARRAY", "AMSTRAD", "support")
    board.qfp(26.4, 23.4, 3.2, "VIDEO", "AMSTRAD", "video")
    board.dip(12, 19.6, 28, "ROM", wide=True, socket=True, key="rom")
    board.dip(16.4, 19.6, 28, "ROM", wide=True, socket=True)
    board.dip(21, 19.6, 40, "NEC D765AC", wide=True)
    for row in range(4):
        for column in range(9):
            board.dip(1.4 + column * 2.3, 1.2 + row * 1.5, 18, "41256", key="ram" if row == 1 and column == 4 else None)
    board.header(26, 14, 34, along="y")
    board.fill("ttl", .85)
    return board, lines


def plan_ps2(cpu):
    """Model 50 or 70: a planar that carries almost everything, with Micro Channel slots at the rear left."""
    def plan(parent):
        board = sheet_of(parent, 32, 37, "dark", 5)
        old = cpu == "80286"
        lines = [board.slot(1.8 + i * 2.3, "mca" if old or i == 0 else "mca32") for i in range(4 if old else 3)]
        for x, kind in ((12.5, "ps2"), (15, "parallel"), (21, "serial"), (25, "vga")):
            board.jack(x, kind, "keyboard" if kind == "ps2" else None)
        if old:
            board.pga(13.5, 28.6, 3.0, "80286-10")
            board.dip(19.4, 29.4, 40, "80287-10", wide=True, socket=True, key="fpu")
            board.simm(13, 1.4, 2, "simm30")
        else:
            board.pga(13, 28.2, 3.8, "386DX-25", mat=M.ceramic())
            board.pga(18.6, 28.2, 3.8, "387DX", key="fpu", mat=M.ceramic())
            board.qfp(24, 28.4, 3.2, "82385-25", "intel", "cache")
            for i in range(4):
                board.dip(13 + i * 3.9, 25.4, 28, "8Kx8 SRAM")
            board.simm(13, 1.4, 3, "simm72")
        board.qfp(13.4, 20, 3.4, "72X8301", "IBM", "video", mat=M.tin())
        board.qfp(19, 20, 3.4, "72X8205", "IBM", "support", mat=M.tin())
        board.dip(24.4, 20.4, 28, "IBM ROM", wide=True, socket=True, key="rom")
        board.battery(28.2, 14.6)
        board.header(3, 8, 44, "disk-plug", "#e9e6dc")
        board.header(15, 12.4, 44, color="#e9e6dc")
        board.fill("smd")
        return board, lines
    return plan


def plan_model80(parent):
    board = sheet_of(parent, 37, 33, "dark", 6)
    lines = [board.slot(1.8 + i * 2.3, "mca32" if i in (1, 3, 5) else "mca") for i in range(8)]
    for x, kind in ((20.4, "ps2"), (23, "parallel"), (29, "serial"), (33, "vga")):
        board.jack(x, kind, "keyboard" if kind == "ps2" else None)
    board.pga(21, 24, 3.8, "386DX-16", mat=M.ceramic())
    board.pga(27, 24, 3.8, "387DX", key="fpu", mat=M.ceramic())
    for i, (label, key) in enumerate((("72X8301", "video"), ("72X8205", "support"), ("61X6757", None))):
        board.qfp(21 + i * 5, 17.6, 3.4, label, "IBM", key, mat=M.tin())
    for i in range(4):
        board.dip(2 + i * 4.4, 12.4, 28, "IBM ROM", wide=True, socket=True, key="rom")
    board.header(22, 2.4, 44, "ram", "#e9e6dc")
    board.header(22, 5.4, 44, color="#e9e6dc")
    board.battery(32.4, 11.6)
    board.fill("smd")
    return board, lines


def plan_deskpro386(parent):
    board = sheet_of(parent, 30.5, 33, "green", 7)
    kinds = ["isa8", "isa", "isa", "isa", "isa", "isa8"]
    lines = [board.slot(1.8 + i * 2.4, kind) for i, kind in enumerate(kinds)]
    board._connector(17.4, 9.6, .9, 21.5, material("#7a4a26", .45, 0, .15, 50))
    board.claim(16.9, 9.6, 1, 21.5)
    board.mark("ram-slot", 17.4, 20, 1.2)
    lines.append(17.4)
    board.jack(20.6, "din", "keyboard")
    board.pga(20.4, 22.4, 3.8, "80386-16", mat=M.ceramic())
    board.pga(25.6, 22.8, 3.0, "80287", key="fpu", mat=M.ceramic())
    board.power_header(24.4, 29)
    for i in range(2):
        board.dip(20.4 + i * 4.6, 18.4, 28, "COMPAQ ROM", wide=True, socket=True, key="rom")
    board.battery(26.6, 14.6, "pack")
    for i, label in enumerate(("P8237A-5", "P8237A-5", "P8254-2")):
        board.dip(1.2 + i * 5.4, 12.6, (40, 40, 24)[i], label, wide=True, key="support" if i == 0 else None)
    board.fill("ttl")
    return board, lines


def plan_386s(parent):
    board = sheet_of(parent, 33, 30, "green", 8)
    lines = [board.slot(1.8 + i * 2.4, "isa") for i in range(4)]
    for x, kind in ((13, "din"), (16, "parallel"), (22, "serial"), (26, "vga")):
        board.jack(x, kind, "keyboard" if kind == "din" else None)
    board.qfp(14, 22, 2.4, "386SX-16", "intel", "cpu")
    board.pga(18.6, 21.6, 3.0, "387SX", key="fpu", mat=M.ceramic())
    board.qfp(24, 21.6, 3.0, "VGA", "COMPAQ", "video")
    board.qfp(14, 16, 3.0, "BUS CTRL", "COMPAQ", "support")
    board.dip(19, 17, 28, "COMPAQ ROM", wide=True, socket=True, key="rom")
    board.battery(25.6, 16.4, "pack")
    for row in range(3):
        for column in range(6):
            board.dip(1.4 + column * 2.6, 2 + row * 1.5, 18, "41256", key="ram" if row == 1 and column == 3 else None)
    board.header(19, 3, 40)
    board.header(19, 5.6, 34)
    board.fill("smd")
    return board, lines


def plan_486(vlb=2, cpu="486DX2-66", mask="green", seed=9, sims="simm72", banks=4, key="ram", video=False):
    """Baby AT board of the VESA Local Bus years."""
    def plan(parent):
        board = sheet_of(parent, 22, 33, mask, seed)
        kinds = ["isa"] * (7 - vlb) + ["vlb"] * vlb
        lines = [board.slot(1.6 + i * 1.98, kind) for i, kind in enumerate(kinds)]
        board.jack(17, "din", "keyboard")
        board.power_header(16.4, 24.6)
        board.battery(16.8, 21.6, "barrel")
        board.pga(15.6, 14.4, 4.4, cpu, lever=True, mat=M.ceramic())
        for i in range(5):
            board.dip(1 + i * 4, 9.2, 28, "UM61256", key="cache" if i == 1 else None)
        board.qfp(1.4, 13.6, 2.8, "82C491", "UMC", "support") if vlb < 2 else None
        board.qfp(16.4, 10.6 + .4, 2.6, "82C480", "UMC", "support") if vlb >= 2 else None
        board.dip(17.2, 7, 28, "AMI BIOS", wide=True, socket=True, key="rom")
        board.simm(1.4, 1.2, banks, sims, key)
        if video:
            board.jack(13.4, "vga", "video")
        board.fill("smd")
        return board, lines
    return plan


def plan_386dx(parent):
    board = sheet_of(parent, 22, 33, "green", 10)
    lines = [board.slot(1.6 + i * 1.98, "isa8" if i == 7 else "isa") for i in range(7)]
    board.jack(17, "din", "keyboard")
    board.power_header(16.4, 26.4)
    board.battery(16.8, 23.2, "barrel")
    board.pga(12, 11.4, 3.8, "386DX-33", mat=M.ceramic())
    board.pga(17, 11.4, 3.8, "387DX-33", key="fpu", mat=M.ceramic())
    for i in range(5):
        board.dip(1 + i * 4, 8.6, 28, "61256 SRAM", key="cache" if i == 1 else None)
    board.qfp(2, 12, 2.8, "82C391", "OPTi", "support")
    board.qfp(6.6, 12, 2.8, "82C392", "OPTi")
    board.dip(17, 19.6, 28, "AMI BIOS", wide=True, socket=True, key="rom")
    board.simm(1.2, .9, 7, "simm30", fitted=4)
    board.fill("smd")
    return board, lines


def plan_legend(parent):
    board = sheet_of(parent, 33, 22, "green", 12)
    lines = []
    for x, kind in ((12, "ps2"), (15, "parallel"), (21, "serial"), (25, "vga")):
        board.jack(x, kind, "keyboard" if kind == "ps2" else None)
    board.slot(7.4, "isa", key="riser-slot")
    board.qfp(12, 14.6, 2.4, "386SX-25", "AMD", "cpu")
    board.pga(16.6, 14.4, 3.0, "387SX", key="fpu", mat=M.ceramic())
    board.qfp(22, 14.4, 3.0, "CL-GD5402", "", "video")
    board.qfp(12, 8.6, 3.0, "82C351", "CHIPS", "support")
    board.dip(17, 10, 28, "PHOENIX", wide=True, socket=True, key="rom")
    board.battery(23, 9, "barrel")
    board.simm(12, 1.2, 4, "simm30")
    board.header(27.6, 2, 40, along="y")
    board.fill("smd")
    return board, lines


def plan_pentium(cpu="PENTIUM 133", chipset="82437FX", seed=13, video=False, mask="green", sims=4, dimm=False):
    """Socket 5 or 7 baby AT board with PCI and ISA side by side."""
    def plan(parent):
        board = sheet_of(parent, 22, 33, mask, seed)
        lines = [board.slot(1.6 + i * 1.98, "isa" if i < 3 else "pci") for i in range(7)]
        board.jack(17, "din", "keyboard")
        board.power_header(16.4, 26)
        board.battery(17.4, 22.6)
        board.pga(1.2, 9.6, 4.95, cpu, lever=True, mat=M.ceramic(), socket="#efece0")
        board.qfp(8, 13, 2.4, "82371FB", "intel")
        board.qfp(8, 9.4, 2.8, chipset, "intel", "support")
        for i in range(4):
            board.dip(12.6, 8.8 + i * 1.3, 28, "SRAM", key="cache" if i == 1 else None)
        board.dip(17.2, 9.6, 32, "FLASH BIOS", wide=True, socket=True, key="rom")
        board.header(17.4, 12.2, 34)
        board.header(17, 14.2, 34)
        board.simm(1.6, 1.4, sims, "dimm" if dimm else "simm72", fitted=2)
        if video:
            board.qfp(17, 18, 3, "S3 TRIO64V+", "", "video")
        board.fill("smd")
        return board, lines
    return plan


def plan_optiplex(parent):
    board = sheet_of(parent, 30.5, 24.4, "green", 14)
    for x, kind in ((9, "ps2"), (11.6, "parallel"), (17.6, "serial"), (21.4, "vga"), (25.2, "lan"), (27.4, "usb")):
        board.jack(x, kind, "keyboard" if kind == "ps2" else None)
    board._connector(6.4, 6, .72, 15, material("#efece0", .45, 0, .15, 50))
    board.claim(6, 6, .8, 15)
    board.pga(20.4, 11.6, 6.4, "PENTIUM PRO 200", mat=M.ceramic(), gold_lid=True, lever=True, socket="#efece0")
    board.qfp(12, 14.6, 3.2, "82441FX", "intel", "support")
    board.qfp(12, 9.6, 2.8, "82371SB", "intel")
    board.dip(16.8, 7.2, 32, "DELL BIOS", wide=True, socket=True, key="rom")
    board.battery(1.8, 15)
    board.simm(9, 1.2, 4, "dimm", fitted=2)
    board.header(24, 2, 40)
    board.header(24, 4.4, 40)
    board.fill("smd")
    return board, []


def plan_ultra(parent):
    board = sheet_of(parent, 40, 28, "olive", 15)
    lines = []
    for x, kind in ((9, "parallel"), (15, "serial"), (19, "serial"), (23, "scsi"), (29, "lan"), (31.4, "audio"), (36, "din")):
        board.jack(x, kind, "keyboard" if kind == "din" else None)
    for i in range(3):
        board.slot(3, "sbus", y=24 - i * 7.4, key="sbus")
    board.claim(16, 13, 6.4, 6.4)
    board.heatsink(16, 13, 6.4, 3.0, lift=.5)
    board.qfp(25, 14, 3.6, "SYSIO", "SUN", "support")
    board.qfp(30.6, 14, 3.4, "SC", "SUN")
    for i in range(4):
        board.qfp(9 + i % 2 * 2.6, 13 + i // 2 * 2.8, 1.6, "SRAM", "", "cache" if i == 0 else None)
    board.dip(35.6, 13, 32, "BOOT PROM", wide=True, along="y", socket=True, key="rom")
    board.dip(35.8, 19, 24, "NVRAM", wide=True, socket=True, key="battery")
    board.simm(12, 1.4, 8, "dimm", fitted=4, pitch=1.3)
    board.fill("smd")
    return board, lines


def plan_slot1(cpu="Pentium II", chipset="82443BX", seed=16, sockets=3, isas=2, mask="green", second=False, agp=True):
    """ATX board for processors sold in a cartridge."""
    def plan(parent):
        board = sheet_of(parent, 30.5, 24.4, mask, seed)
        kinds = ["isa"] * isas + ["pci"] * 4 + (["agp"] if agp else [])
        lines = [board.slot(1.6 + i * 2.03, kind, key="agp" if kind == "agp" else None) for i, kind in enumerate(kinds)]
        for x, kind in ((16.4, "audio"), (20.6, "parallel"), (26.2, "usb"), (28, "ps2")):
            board.jack(x, kind, "keyboard" if kind == "ps2" else None)
        cartridge(board, 15.6, 16.2, cpu)
        board.qfp(12.4, 7.6, 3.2, chipset, "intel", "support")
        board.qfp(6, 5.2, 2.8, "82371EB", "intel")
        board.simm(17, 6.4, sockets, "dimm", fitted=1)
        board.dip(1.4, 6.8, 32, "BIOS", wide=True, socket=True, key="rom")
        board.battery(1.6, 3)
        board.header(17, 1.2, 40)
        board.header(23.6, 1.2, 40)
        board.header(17, 3.4, 34)
        board.power_header(25.4, 4.2, "atx")
        board.fill("smd")
        return board, lines
    return plan


def plan_socket370(parent):
    board = sheet_of(parent, 24.4, 24.4, "bright", 17)
    kinds = ["pci"] * 3 + ["agp"]
    lines = [board.slot(1.6 + i * 2.03, kind, key="agp" if kind == "agp" else None) for i, kind in enumerate(kinds)]
    for x, kind in ((10, "audio"), (14.2, "parallel"), (19.8, "usb"), (21.6, "ps2")):
        board.jack(x, kind, "keyboard" if kind == "ps2" else None)
    board.claim(14.4, 12.6, 5.6, 6.4)
    board.pga(14.6, 13, 4.95, "Pentium III", lever=True, mat=material("#17623a", .4), socket="#efece0")
    board.heatsink(14.6, 13, 5.0, 2.6, fan=True)
    board.qfp(9.8, 11, 3.2, "NORTHBRIDGE", "", "support")
    board.qfp(4, 5.4, 2.6, "SOUTHBRIDGE", "")
    board.simm(9.8, 6.4, 2, "dimm", fitted=1)
    board.dip(.9, 8.2, 32, "BIOS", wide=True, along="y", socket=True, key="rom")
    board.battery(1, 2.4)
    board.header(9, 1.2, 40)
    board.header(15.4, 1.2, 40)
    board.power_header(18, 3.8, "atx")
    board.fill("smd")
    return board, lines


def plan_eisa(parent):
    board = sheet_of(parent, 40, 33, "green", 18)
    lines = [board.slot(1.8 + i * 2.3, "eisa") for i in range(8)]
    for x, kind in ((22, "ps2"), (24.6, "parallel"), (30.6, "serial"), (34.6, "vga")):
        board.jack(x, kind, "keyboard" if kind == "ps2" else None)
    for i, key in enumerate(("cpu-slot", None)):
        board._connector(23 + i * 5.4, 8, .8, 18, material("#7a4a26", .45, 0, .15, 50))
        board.claim(22.6 + i * 5.4, 8, .8, 18)
        if key:
            board.mark(key, 23, 9, 1.2)
    board.qfp(2, 11, 3.4, "82358", "intel", "support")
    board.qfp(7, 11, 3.4, "82357", "intel")
    board.qfp(12, 11, 3.4, "NCR 53C710", "", "scsi")
    board.dip(17, 12, 32, "COMPAQ ROM", wide=True, socket=True, key="rom")
    board.battery(33.4, 14)
    board.simm(2, 1.4, 6, "simm72")
    board.simm(15, 1.4, 6, "simm72")
    board.fill("smd")
    return board, lines


# Machines ---------------------------------------------------------------------------------------------------------------

def ibm_pc(hard_disk=False):
    m = Machine(49.6, 40.6, 14.2)
    paint = plaster(IBM)
    label = "Personal Computer XT" if hard_disk else "Personal Computer"

    def wrap(panel):
        bezel(panel, m.width, m.height, paint, [(18.2, 2.4, 15, 8.8), (33.6, 2.4, 15, 8.8)], 1.4, (1.6, 2.2, 15, 7.6, .7, False))
        badge(panel, "IBM", 4.0, 11.9, 1.2, "#e8e6de", "#3a3a3a", wide=4.2)
        badge(panel, label, 11.6, 11.8, .8, "#5d5a50")

    second = disk("5.25", "SEAGATE ST-412", "10 MB") if hard_disk else big_floppy(height=8.2, brand="IBM")
    return assemble(
        m, plan_ibm(8 if hard_disk else 5, 4), (1.8, 8.6), paint, vents=False, wrap=wrap,
        cards=[(0, "display-card", MDA), (5, "disk-card", XT_DISK), (7, "floppy-card", FLOPPY)] if hard_disk
        else [(0, "display-card", MDA), (3, "floppy-card", FLOPPY)],
        psu=dict(at=(35.6, 21.5, 0), size=(12.6, 17.5, 11), label="130 WATTS" if hard_disk else "63.5 WATTS"),
        drives=[(big_floppy(height=8.2), (18.4, -1, 0), "floppy-525"), (second, (33.8, -1, 0), "hard-disk" if hard_disk else None)])


def ibm_at():
    m = Machine(54, 43.9, 16.2)
    paint = plaster(IBM)

    def wrap(panel):
        bezel(panel, m.width, m.height, paint, [(37.4, 5.2, 15, 9.2)], 1.4, (2, 2.2, 32, 7.4, .8, True))
        badge(panel, "IBM", 4, 13.4, 1.2, "#e8e6de", "#3a3a3a", wide=4.2)
        badge(panel, "Personal Computer AT", 13.5, 13.4, .85, "#5d5a50")
        button(panel, 26, 13.4, .7, "#c9c9c9")
        lamps(panel, 29, 13.4, ("#5fe04a", "#ff3b22"), .9)

    return assemble(
        m, plan_at, (2, 9), paint, vents=False, wrap=wrap,
        cards=[(0, "display-card", EGA), (3, "disk-card", AT_DISK)],
        psu=dict(at=(37.5, 21, 0), size=(15, 21, 13.5), label="192 WATTS"),
        drives=[(big_floppy(), (37.6, -1, 5), "floppy-525"), (disk("5.25", "FIXED DISK", "20 MB"), (21.6, -1, 0), "hard-disk")])


def amstrad():
    m = Machine(37.2, 38.4, 13.7)
    paint = plaster("#e4e0d2")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(2.6, 5.6, 14.9, 4.3), (19.2, 5.6, 14.9, 4.3)], 1.6)
        badge(panel, "AMSTRAD", 6, 2.6, 1.3, "#3a3a3a")
        badge(panel, "PC1512", 31, 2.6, 1.2, "#3a3a3a")
        for i, color in enumerate(("#d8322a", "#e8a51c", "#2f9a4c", "#2b5fc0")):
            slab(panel, 12 + i * 2.2, 2.2, 1.8, .8, color, -.05, .1)

    return assemble(
        m, plan_amstrad, (1.6, 2.6), paint, front=front,
        drives=[(big_floppy("#d9d5c6"), (2.8, 0, 5.6), "floppy-525", (0, 0, -4)), (big_floppy("#d9d5c6"), (19.4, 0, 5.6), None, (0, 0, -4))],
        cards=[(1, "network-card", isa(16, ("db25", 3), [("qfp", 6, 4, 2.2, "8250"), ("dip", 10, 6, 28, "ROM")], bus="isa8", height=9.4))],
        spread=Spread(board=(11, 4, -16), cards=(25, 4, -16), drives=(20, 14, 24), lid=(47, 0, 0)))


def ps2_desktop(model):
    old = model == 50
    m = Machine(36, 41.9, 14)
    paint = plaster("#e4dfcf")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(13, 7, 10.4, 3)], 1.8, (2, 1.4, 32, 2.6, .55, True) if not old else (19, 5, 7, 1.4, .55, True))
        badge(panel, "IBM", 4.4, 10.6, 1.4, "#e8f0fa", "#2f5d9c", wide=4.4)
        badge(panel, f"Personal System/2 Model {model}", 7.2, 7.6, .62, "#5d5a50")
        slab(panel, 31, 7.4, 1.9, 3, "#f6f3ea", -.5, .7)
        lamps(panel, 27.6, 10.4)
        slab(panel, 0, 5.0 if not old else 4, 36, .14, "#8a877a", -.03, .06)

    return assemble(
        m, plan_ps2("80286" if old else "386DX"), (1.6, 2.6), paint, front=front, vents=False,
        cards=[(1, "network-card", mca(28, ("db9", 3), [("qfp", 6, 3, 2.6, "TOKEN RING"), ("qfp", 11, 3, 2.6, "TMS380"), ("dip", 17, 4, 28, "ROM")]))],
        psu=dict(at=(25.4, 10, 0), size=(9, 29, 11.4), label="94 WATTS" if old else "132 WATTS"),
        drives=[(small_floppy("#e4dfcf", "#5fe04a"), (13.2, 0, 7), "floppy", (0, 3, 0)),
                (disk("3.5t", "IBM FIXED DISK", "20 MB" if old else "60 MB"), (13.2, 17, 4), "hard-disk", (5, 0, 6))])


def ps2_80():
    m = Machine(59.7, 48.3, 16.5, tower=True)
    paint = plaster("#e4dfcf")

    def front(panel):
        w, h = m.height, m.width
        bezel(panel, w, h, paint, [(3, 45, 10.4, 3), (3, 39, 10.4, 3)], 1.6, (1.6, 6, 13.4, 9, .7, True))
        badge(panel, "IBM", 4.4, 18.4, 1.4, "#e8f0fa", "#2f5d9c", wide=4.4)
        badge(panel, "Personal System/2 Model 80", 7.6, 16, .62, "#5d5a50")
        slab(panel, 3.4, 52.4, 2, 3, "#f6f3ea", -.5, .7)
        lamps(panel, 10, 55)
        slab(panel, 1.6, 21, 13.4, .14, "#8a877a", -.03, .06)
        slab(panel, 1.6, 36.4, 13.4, .14, "#8a877a", -.03, .06)

    return assemble(
        m, plan_model80, (1.4, 13), paint, front=front, vents=False,
        cards=[(1, "ram-card", mca(29, None, [("qfp", 4, 2, 2.4, "MEM CTRL"), ("ram", 9, 1, 7, 4, "1M x1")], True)),
               (4, "disk-card", mca(29, None, [("qfp", 6, 3, 2.6, "ESDI"), ("dip", 12, 4, 40, "80186", ), ("header", 22, 6.6, 34)]))],
        psu=dict(at=(1, 25, 45), size=(14, 22, 13), label="225 WATTS"),
        drives=[(small_floppy("#e4dfcf"), (3, 0, 45), "floppy"), (disk("5.25", "ESDI FIXED DISK", "70 MB"), (1, 4, 24), "hard-disk", (0, 14, -2))])


def deskpro386():
    m = Machine(49.8, 41.9, 16.5)
    paint = plaster("#e2dfd4")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(17.6, 9.2, 14.8, 4.3), (33.4, 9.2, 14.8, 4.3)], 1.8, (3, 5.2, 12, 4.6, .9, False))
        badge(panel, "COMPAQ", 7, 13.4, 1.5, "#b3231c")
        badge(panel, "DESKPRO 386", 7, 11.5, .9, "#4a463c")
        for x in (17.6, 33.4):
            slab(panel, x, 4.2, 14.8, 4.2, "#d8cdb0")

    return assemble(
        m, plan_deskpro386, (1.8, 7), paint, front=front, vents=False,
        cards=[(0, "display-card", EGA), (2, "disk-card", AT_DISK),
               (6, "ram-card", isa(30, None, [("qfp", 4, 3, 2.2, "DRAM CTRL"), ("ram", 8, 1.6, 8, 5, "256K")], bus="isa", mask="green"))],
        psu=dict(at=(33.6, 20.6, 0), size=(14, 20, 13), label="POWER SUPPLY"),
        drives=[(big_floppy("#d8cdb0"), (17.8, -.6, 9.2), "floppy-525"), (disk("5.25h", "FIXED DISK", "40 MB", "#d8cdb0"), (33.6, -.6, 9.2), "hard-disk")])


def deskpro386s():
    m = Machine(38, 37.5, 12.4)
    paint = plaster("#dfd5b9")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(15, 6, 10.4, 3)], 1.8, (2, .9, 34, 1.3, .7, True))
        badge(panel, "COMPAQ", 7.4, 8.4, 1.3, "#b3231c", "#eae4d0", wide=9)
        badge(panel, "DESKPRO 386s", 7.4, 6.2, .8, "#4a463c")
        slab(panel, 30.6, 5.6, 4.6, 3.8, "#8a806a")
        slab(panel, 31.8, 6.6, 2.4, 1.8, "#4b463a", -.6, .6)

    return assemble(
        m, plan_386s, (1.6, 6), paint, front=front,
        cards=[(1, "sound-card", MODEM)],
        psu=dict(at=(25, 12, 0), size=(11, 24, 9.6), label="146 WATTS"),
        drives=[(small_floppy("#dfd5b9"), (15.2, 0, 6), "floppy", (0, 3, 0)), (disk("3.5t", "FIXED DISK", "84 MB"), (13, 19, 5), "hard-disk", (5, 0, 6))])


def gateway_desktop():
    m = Machine(43.5, 42, 16)
    paint = plaster("#e7e1d1")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(17.4, 8, 10.4, 3), (27.8, 7.4, 14.8, 4.3)], 1.8, (2, 2, 13.5, 4, .75, True))
        badge(panel, "GATEWAY 2000", 9, 14.2, 1.3, "#4a463c")
        for x in (3.6, 7.2):
            button(panel, x, 10, 1.0, "#f6f3e8")
        lamps(panel, 10.4, 10.4)
        slab(panel, 17.4, 2.4, 25, 4.2, "#ddd6c4")

    return assemble(
        m, plan_486(2, "486DX2-66"), (1.8, 7), paint, front=front, vents=False,
        cards=[(5, "display-card", VLB_VIDEO), (6, "disk-card", VLB_DISK), (1, "sound-card", MODEM)],
        psu=dict(at=(27.4, 26, 0), size=(15, 14.5, 13), label="POWER SUPPLY"),
        drives=[(small_floppy("#e7e1d1"), (17.6, 0, 8), "floppy"), (big_floppy("#e7e1d1"), (28, 0, 7.4), "floppy-525"),
                (disk("3.5", "WESTERN DIGITAL", "212 MB"), (17.6, 17.4, 8), "hard-disk")])


def legend():
    m = Machine(42, 41, 12)
    paint = plaster("#ebe7da")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(26, 6.6, 14.8, 4.3), (28.2, 3, 10.4, 3)], 1.8, (1.2, 1, 25, 1.6, .55, False))
        badge(panel, "Packard Bell", 7.4, 9.8, 1.4, "#3a3a44")
        badge(panel, "LEGEND 386SX", 6.4, 7.6, .9, "#5d5a52")
        for x in (17, 21):
            button(panel, x, 9.6, .9, "#f8f5ec")
        lamps(panel, 17.6, 7.2)

    m = assemble(
        m, plan_legend, (1.6, 18), paint, front=front, vents=False,
        psu=dict(at=(29, 24, 0), size=(12, 15.5, 9.6), label="POWER SUPPLY"),
        drives=[(big_floppy("#ebe7da"), (26.2, 0, 6.6), "floppy-525"), (small_floppy("#ebe7da"), (28.4, 0, 3), "floppy", (-9, 9, 0)),
                (disk("3.5", "CONNER", "107 MB"), (13, 2, 5), "hard-disk", (5, 0, 6))],
        spread=DESK)
    sideways(m, 13, ["isa", "isa", "isa"], (9, 22, 14), 8, [("sound-card", 1, MODEM)])
    return m


def sideways(m, depth, kinds, at, height, cards):
    """Riser with cards lying flat beside it."""
    x, y, z = at
    stand = m.layer("riser", z + 9, 5, -19)
    made = riser(stand, depth + 2, height, kinds)
    made.location = (x, m.depth - depth - 4, 0)
    m.mark("riser", made, (0, depth * .3, height))
    for key, level, options in cards:
        flat = m.layer(key, z + 9 + 2.2 + level * 2.05, 5, -19 - 13)
        turned = group(key, flat, (x, m.depth - .3, 0))
        turned.rotation_euler[1] = -math.pi / 2
        plugged = card(key, turned, **options)
        m.mark(key, plugged, (.4 if options.get("side", 1) > 0 else -.4, -options["length"] * .5, options["height"] * .5))


def proliant():
    m = Machine(52, 56, 24, tower=True)
    paint = plaster("#e2dfd4")

    def front(panel):
        w, h = m.height, m.width
        bezel(panel, w, h, paint, [(4.4, 41, 14.9, 4.3), (4.4, 7, 15.4, 32)], 1.8)
        badge(panel, "COMPAQ", 6.4, 49, 1.6, "#b3231c")
        badge(panel, "ProLiant", 18.6, 49, 1.3, "#4a463c")

    m = assemble(
        m, plan_eisa, (4, 20), paint, front=front, vents=False,
        cards=[(1, "disk-card", dict(bus="eisa", length=33, height=11.4, port=("scsi", 3), style="smd",
                                     chips=[("qfp", 6, 4.4, 3, "SMART"), ("qfp", 12, 4.4, 2.6, "AM29000"), ("ram", 18, 2, 4, 4, "4MB CACHE"), ("header", 25, 9.4, 50)])),
               (4, "network-card", dict(bus="eisa", length=25, height=11.4, port=[("bnc", 7), ("rj", 3)], style="smd",
                                        chips=[("qfp", 6, 4.4, 3, "NETFLEX"), ("qfp", 12, 4.4, 2.6, "TMS380")]))],
        psu=dict(at=(2, 34, 34), size=(19, 20, 15), label="POWER SUPPLY"),
        drives=[(cd("#e2dfd4", "SCSI"), (4.6, 0, 41), "cd-drive", (0, 0, 4))]
        + [(lambda parent, size=size: hard_disk(parent, "3.5t", "SCSI DISK", None, size), (6.6, 2, 9 + i * 7), "hard-disk" if i == 1 else None, (0, 0, -2))
           for i, size in enumerate(("2.1 GB",) * 4)],
        spread=Spread(board=(15, 7, -4), cards=(33, 8, -8), psu=(13, 2, 17), drives=(14, 25, 6), lid=(26, -74, 0), front=(2, 52, 0)))
    level = m.layer("cpu-board", 34, 7, 2)
    seat = group("cpu-seat", level, (4 + 23, 22, 4))
    turn = group("cpu-turn", seat)
    turn.matrix_basis = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 17), (0, 0, 0, 1)))
    board = Layout("processor-board", 17, 24, turn, mask="green", seed=41)
    board.pga(5, 12, 5.4, "PENTIUM 66", lever=False, mat=M.ceramic(), gold_lid=True)
    for i in range(6):
        board.dip(1 + i % 3 * 4.4, 6 + i // 3 * 1.6, 28, "SRAM", key="cache" if i == 1 else None)
    board.qfp(12, 14, 2.8, "TRIFLEX", "COMPAQ")
    board.fill("smd")
    board.finish()
    m.adopt(board)
    return m


def dimension_desktop():
    m = Machine(44, 42, 16.5)
    paint = plaster("#e0d7c0")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(27.6, 6.2, 14.9, 4.3), (29.8, 11.6, 10.4, 3)], 1.8)
        slab(panel, 18, .6, 7.6, 15.2, "#e0d7c0", -1.4, 1.5)
        badge(panel, "DELL", 21.8, 13.6, 1.5, "#3d3a35", y=-1.42)
        button(panel, 21.8, 10, 1, "#f4efe2", -1.9)
        slab(panel, 2, 10.6, 14, 1.6, "#6d6858")
        badge(panel, "DIMENSION 466DX2", 9, 11.4, .95, "#f2eee0", y=-.16)
        slab(panel, 27.6, 1.2, 14.9, 4.2, "#c9c1ac")

    return assemble(
        m, plan_486(2, "486DX2-66", "green", 19), (1.8, 7), paint, front=front, vents=False,
        cards=[(5, "display-card", VLB_VIDEO), (0, "disk-card", IDE_MULTI)],
        psu=dict(at=(27.6, 26, 0), size=(15, 14.5, 13), label="POWER SUPPLY"),
        drives=[(small_floppy("#b5ae9b"), (30, 0, 11.6), "floppy"), (cd("#c9c1ac", "2x"), (27.8, 0, 6.2), "cd-drive"),
                (disk("3.5", "MAXTOR", "340 MB"), (15, 3, 9), "hard-disk")])


def clone(pentium=False):
    m = Machine(41, 42, 19, tower=True)
    paint = plaster("#dcd5c2")

    def front(panel):
        w, h = m.height, m.width
        bays = [(2.2, 35, 14.8, 4.3), (2.2, 30, 14.8, 4.3), (4.4, 25.6, 10.4, 3)]
        bezel(panel, w, h, paint, bays, 1.8, (3, 4, 13, 7, .75, False))
        slab(panel, 3.4, 19.6, 6, 3.8, "#1a0505")
        badge(panel, "90" if pentium else "33", 6.4, 21.4, 3.2, "#ff4a2a", y=-.16)
        button(panel, 14.2, 21.4, .9, "#f6f3e8")
        button(panel, 14.2, 16.4, 1.4, "#e8315a")
        lamps(panel, 4, 17.4)

    wide = [(big_floppy("#dcd5c2"), (2.4, 0, 30), "floppy-525"), (small_floppy("#dcd5c2"), (4.6, 0, 25.6), "floppy", (0, 0, -4)),
            (disk("3.5", "QUANTUM" if pentium else "SEAGATE", "1.2 GB" if pentium else "245 MB"), (4.6, 1, 18), "hard-disk", (0, 0, -6))]
    if pentium:
        wide.insert(0, (cd("#dcd5c2", "8x"), (2.4, 0, 35), "cd-drive", (0, 0, 4)))
    return assemble(
        m, plan_pentium("PENTIUM 90", seed=20) if pentium else plan_386dx, (2, 7.6), paint, front=front,
        cards=[(4, "display-card", PCI_VIDEO), (1, "network-card", LAN_ISA)] if pentium
        else [(5, "display-card", VGA_ISA), (3, "disk-card", IDE_MULTI), (1, "network-card", LAN_ISA)],
        psu=dict(at=(2, 27, 31.4), size=(15, 14, 8.6), label="230 WATTS"), drives=wide)


def presario_cds():
    m = Machine(38, 38, 36)
    paint = plaster("#e6dfc9")
    base = m.layer("base")
    tray(base, m.width, 32, 11, [4, 6.4, 8.8], psu=None)
    m.mark("chassis", base, (12, 2, .3))
    level = m.layer("board", 12, 4, -24)
    corner = group("seat", level, (2, 3, .8))
    board = sheet_of(corner, 26, 24, "green", 22)
    lines = [board.slot(2 + i * 2.3, "isa") for i in range(2)]
    for x, kind in ((9, "ps2"), (11.6, "parallel"), (17.6, "serial"), (21.4, "audio")):
        board.jack(x, kind, "keyboard" if kind == "ps2" else None)
    board.pga(9, 13, 4.4, "486SX2-66", mat=M.ceramic(), lever=True)
    board.qfp(16, 14, 3.0, "CL-GD5424", "", "video")
    board.qfp(20.6, 14, 3.0, "TRIFLEX", "COMPAQ", "support")
    board.dip(16, 10.6, 28, "COMPAQ ROM", wide=True, socket=True, key="rom")
    board.battery(21, 9.8)
    board.simm(1.6, 1.4, 3, "simm72")
    board.header(15, 2, 40)
    board.header(15, 4.4, 40)
    board.fill("smd")
    board.finish()
    m.adopt(board)
    above = m.layer("cards", 13, 4, -40)
    plugged = card("sound-card", above, **MODEM)
    plugged.location = (2 + lines[0], 27, 2)
    m.mark("sound-card", plugged, (0, -9, 8))
    drives = m.layer("drives", 15, 15, 24)
    for made, at, key in ((floppy_35(drives, "#e6dfc9"), (3, 0, 5.4), "floppy"), (cd_drive(drives, "#e6dfc9", "2x"), (15, 0, 4), "cd-drive"),
                          (hard_disk(drives, "3.5", "QUANTUM", None, "420 MB"), (1, 17, 3), "hard-disk")):
        made.location = at
        m.mark(key, made, (5, 3, 3))
    tube = picture_tube(m.layer("tube", 0, 0, 8), 29, 22.5, 26, "#12161c",
                        ("Starting MS-DOS...", "", "C:\\>"), "#d7dde2")
    tube.location = (19, 10, 56)
    m.mark("picture-tube", tube, (0, 0, 4))
    supply = power_supply(m.layer("psu", 12, -10, 34), 14, 14, 8, "POWER SUPPLY")
    supply.location = (22, 14, 0)
    m.mark("psu", supply, (6, 2, 8))
    front = m.layer("front", 44, 16, -18)
    bezel(front, 38, 38, paint, [(4.4, 13.4, 29.2, 22)], 2)
    slab(front, 0, 11.4, 38, .14, "#8a806a", -.03, .06)
    lower = m.layer("lower", 0, 22, 0)
    bezel(lower, 38, 11, paint, [(9.4, 6.2, 10.4, 3), (20.4, 5, 14.8, 4.3)], 1.8)
    badge(lower, "COMPAQ", 13, 4.4, 1.2, "#b3231c")
    badge(lower, "PRESARIO CDS 524", 13, 2.8, .8, "#4a463c")
    cone = loudspeaker(lower, 2.6)
    cone.location = (4.8, -7, 5.6)
    m.mark("speaker", cone, (0, 0, 4))
    m.mark("front", front, (34, 0, 7))
    lid = m.layer("lid", 38, -26, 12)
    cover(lid, 38, 22, 38, paint, rear=True)
    m.mark("cover", lid, (30, 11, 38))
    return m


def aptiva():
    m = Machine(42, 40, 20, tower=True)
    paint = plaster("#e6e1d2")

    def front(panel):
        w, h = m.height, m.width
        bezel(panel, w, h, paint, [(2.6, 35, 14.8, 4.3), (4.4, 25, 10.4, 3)], 1.8, (1.4, 3, 17, 8.4, .9, True))
        slab(panel, 2.6, 29.6, 14.8, 4.2, "#ddd8c8")
        badge(panel, "Aptiva", 5.4, 22, 1.8, "#4a463c")
        slab(panel, 9, 13.6, 10, 1.2, "#2c4fa3")
        badge(panel, "IBM", 15.4, 16.8, 2, "#2c4fa3")
        button(panel, 16.6, 22, 1, "#f6f3ea")

    return assemble(
        m, plan_486(2, "486DX2-66", "green", 23), (2, 6), paint, front=front,
        cards=[(5, "display-card", VLB_VIDEO), (1, "sound-card", isa(24, [("rj", 6), ("jack", 4), ("jack", 2.6)], [("qfp", 6, 4, 3, "MWAVE"), ("qfp", 11.5, 4, 2.4, "MDSP2780")], style="smd"))],
        psu=dict(at=(2.5, 25, 32), size=(15, 14, 8.6), label="POWER SUPPLY"),
        drives=[(cd("#e6e1d2", "2x"), (2.8, 0, 35), "cd-drive", (0, 0, 3)), (small_floppy("#e6e1d2"), (4.6, 0, 25), "floppy"),
                (disk("3.5", "IBM", "540 MB"), (4.6, 1, 17), "hard-disk", (0, 0, -4))])


def aptiva_s():
    m = Machine(44, 38, 18, tower=True)
    paint = plaster("#2f2f34")

    def front(panel):
        w, h = m.height, m.width
        bezel(panel, w, h, paint, (), 1.8, (1.6, 3, 15, 13, 1.7, True))
        badge(panel, "IBM", 4, 40, 1.6, "#c9ccd2")
        badge(panel, "Aptiva", 5, 20, 1.6, "#c9ccd2")
        slab(panel, 11.6, 16.6, 4.4, 2.6, "#45454c", -.6, .7)

    m = assemble(
        m, plan_pentium("PENTIUM 166", "82439HX", 24, video=False, dimm=False), (2, 4.4), paint, front=front, finish=M.zinc(),
        cards=[(4, "display-card", PCI_VIDEO), (1, "sound-card", isa(24, [("rj", 6), ("jack", 4), ("jack", 2.6)], [("qfp", 6, 4, 3, "MWAVE"), ("qfp", 11.5, 4, 2.4, "MDSP2780")], style="smd"))],
        psu=dict(at=(1.5, 23, 34.4), size=(15, 14, 8.6), label="POWER SUPPLY"),
        drives=[(disk("3.5", "IBM", "2.5 GB"), (4, 2, 26), "hard-disk")],
        spread=Spread(board=(14, 7, -4), cards=(30, 6, -6), psu=(15, 4, 14), drives=(26, 22, 2), lid=(26, -54, 0), front=(2, 42, 0)))
    console = m.standing("console", 30, 78, -2)
    sheet(console, "console-base", 36, 22, .3, .3, plaster("#2b2b30"), at=(0, 0, 0))
    bezel(console, 36, 6, paint, [(2, 1, 14.8, 4.3), (18.4, 1.6, 10.4, 3)], 1.6)
    made = cd_drive(console, "#3a3a41", "8x")
    made.location = (2.2, 1.8, 1)
    m.mark("cd-drive", made, (6, 4, 4.2))
    made = floppy_35(console, "#3a3a41")
    made.location = (18.6, 1.8, 1.6)
    m.mark("floppy", made, (5, 4, 2.7))
    button(console, 31.6, 3.2, 1, "#8d95a5")
    top = group("console-lid", console, (0, 0, 14))
    sheet(top, "console-top", 36, 24, .3, .3, paint)
    m.mark("console", top, (28, 14, .4))
    return m


def optiplex():
    m = Machine(43, 42, 13)
    paint = plaster("#e0d7c0")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(25.6, 3, 14.9, 4.3), (27.8, 8.4, 10.4, 3)], 1.8, (2.4, 2.4, 14, 4.6, 1.5, False))
        slab(panel, 3.6, 11.2, 8, 1.1, "#2f3a5c")
        badge(panel, "OptiPlex GXpro", 7.6, 11.7, .8, "#eef0f6", y=-.16)
        badge(panel, "DELL", 5.8, 8.8, 1.8, "#3d3a35")
        button(panel, 21, 9.6, .9, "#f4efe2")
        lamps(panel, 20.6, 7)

    m = assemble(
        m, plan_optiplex, (1.6, 16.6), paint, front=front, vents=False,
        psu=dict(at=(28.6, 25.4, 0), size=(13, 15.5, 9), label="POWER SUPPLY"),
        drives=[(small_floppy("#b5ae9b"), (28, 0, 8.4), "floppy", (3, 0, 0)), (cd("#c9c1ac", "8x"), (25.8, 0, 3), "cd-drive"),
                (disk("3.5", "SEAGATE", "2.1 GB"), (12, 3, 5), "hard-disk", (5, 0, 6))],
        spread=DESK)
    sideways(m, 15, ["pci", "pci", "pci", "isa"], (8, 20, 15), 9.4, [("network-card", 2, PCI_LAN), ("sound-card", 3, SOUND)])
    return m


def ultra_1():
    m = Machine(43.7, 40.6, 11.8)
    paint = plaster("#ddd5bd")

    def front(panel):
        bezel(panel, m.width, m.height, paint, (), 1.8)
        slab(panel, 7, 1, 30, 5, "#a3a3a8")
        lines = Part("wedges", panel, bevel=0)
        for i in range(5):
            x, up = 11 + i * 5.4, i % 2
            low, high = (1.6, 5.4) if up else (5.4, 1.6)
            lines.poly([(x - 2.8, -.14, low), (x + 2.8, -.14, low), (x, -.14, high)], material("#4a4a52", .7))
        lines.done()
        badge(panel, "Sun", 6, 9, 2.2, "#4b3f8f")
        badge(panel, "ULTRA 1", 36, 9, 1.6, "#2b2a33")
        lamps(panel, 28, 9, ("#5fe04a",))

    m = assemble(
        m, plan_ultra, (1.8, 11), paint, front=front, vents=False,
        psu=dict(at=(2, 1.6, 0), size=(13, 9, 9), label="POWER SUPPLY"),
        drives=[(disk("3.5", "SEAGATE SCSI", "2.1 GB"), (17, 2, 1), "hard-disk", (5, 0, 6)), (cd("#c9c5ba", "4x"), (29, 2, 5), "cd-drive"),
                (small_floppy("#c9c5ba", "#5fe04a"), (30, 2, 1), "floppy", (-7, 7, 0))],
        spread=Spread(board=(11, -4, -14), psu=(16, 18, -30), drives=(17, 15, 21), lid=(48, 0, 0)))
    level = m.layer("sbus", 24, -4, -14)
    plate = group("sbus-seat", level, (1.8, 11, 3))
    small = Layout("sbus-card", 14.6, 8.4, group("sbus-turn", plate, (.4, 16, 0)), mask="green", seed=51)
    small.qfp(5, 3, 3, "TURBOGX", "SUN")
    small.jack(6, "vga", "graphics-port")
    small.fill("smd")
    small.finish()
    m.mark("display-card", small.root, (3, 4, .5))
    return m


def slot1_tower(width, height, color, front, plan, cards, supply, disks, tray_seat=(2, 14), depth=43):
    m = Machine(height, depth, width, tower=True)
    return assemble(m, plan, tray_seat, plaster(color), front=lambda panel: front(m, panel), cards=cards, psu=supply, drives=disks)


def gateway_tower(late=False):
    color, height = "#e7e1d1", 43 if late else 49

    def front(m, panel):
        w, h = m.height, m.width
        bezel(panel, w, h, plaster(color), [(2.6, h - 9.6, 14.8, 4.3), (4.4, h - 19, 10.4, 3)], 1.8, (1.8, 3, 16.4, h - 28, 1.65, True))
        slab(panel, 2.6, h - 14.6, 14.8, 4.2, "#ddd6c4")
        badge(panel, "GATEWAY" if late else "GATEWAY 2000", 9.4, h - 2.6, 1.4, "#4a463c")
        slab(panel, 1.6, h - 23.6, 16.8, 3.6, "#e7e1d1", -.8, .9)
        button(panel, 4.4, h - 21.8, 1, "#4a463c", -1.2)
        button(panel, 8, h - 21.8, .8, "#f6f3e8", -1.2)

    top = height
    disks = [(cd(color, "24x" if late else "4x"), (2.8, 0, top - 9.6), "cd-drive", (0, 0, 3)), (small_floppy(color), (4.6, 0, top - 19), "floppy"),
             (disk("3.5", "QUANTUM" if late else "WESTERN DIGITAL", "10 GB" if late else "1.6 GB"), (4.6, 1, top - 27), "hard-disk", (0, 0, -4))]
    supply = dict(at=(2.5, 28, top - 10), size=(15, 14, 8.6), label="POWER SUPPLY", kind="atx" if late else "at")
    if late:
        return slot1_tower(20, height, color, front, plan_slot1("Pentium II", "82443BX", 25), [(6, "display-card", AGP_VIDEO), (1, "sound-card", MODEM)], supply, disks, (1, 17.4))
    return slot1_tower(20, height, color, front, plan_pentium("PENTIUM 133", "82437FX", 26), [(4, "display-card", PCI_VIDEO), (1, "sound-card", SOUND)], supply, disks, (2, 8.6))


def dimension_tower():
    color = "#e0d7c0"

    def front(m, panel):
        w, h = m.height, m.width
        bezel(panel, w, h, plaster(color), [(2.6, 43, 14.8, 4.3), (4.4, 29.6, 10.4, 3)], 1.8, (1.4, 23.4, 17.4, 4, .6, True))
        for z in (38, 33):
            slab(panel, 2.6, z, 14.8, 4.2, "#d3c9b0")
        slab(panel, 5, 1.6, 10, 25, color, -1.2, 1.3)
        badge(panel, "DELL", 10, 24.6, 1.8, "#3d3a35", y=-1.24)
        button(panel, 10, 20.6, 1.1, "#f4efe2", -1.6)
        badge(panel, "Dimension", 10, 6, 1.2, "#3d3a35", y=-1.24)

    return slot1_tower(20, 49, color, front, plan_slot1("Pentium II", "82443BX", 27), [(6, "display-card", AGP_VIDEO), (3, "network-card", PCI_LAN), (0, "sound-card", SOUND)],
                       dict(at=(2.5, 28, 39), size=(15, 14, 8.6), label="POWER SUPPLY", kind="atx"),
                       [(cd(color, "32x"), (2.8, 0, 43), "cd-drive", (0, 0, 3)), (small_floppy(color), (4.6, 0, 29.6), "floppy"),
                        (disk("3.5", "MAXTOR", "13.6 GB"), (4.6, 1, 22), "hard-disk", (0, 0, -4))], (4, 17.4))


def presario_5000():
    blue = "#2f41ad"

    def front(m, panel):
        w, h = m.height, m.width
        bezel(panel, w, h, plaster(blue), [(2.6, 36, 14.8, 4.3), (2.6, 30.8, 14.8, 4.3), (4.4, 26.4, 10.4, 3)], 1.8)
        button(panel, 10, 20.6, 2.2, "#dfe3ea")
        button(panel, 10, 20.6, 1.2, "#c9f07a", -.7)
        badge(panel, "COMPAQ", 10, 13, 2, "#f2f5fb")
        badge(panel, "Presario", 10, 10.4, 1.3, "#c9d4f2")

    pale = "#dfe3ea"
    return slot1_tower(20, 43, pale, front, plan_socket370, [(3, "display-card", AGP_VIDEO), (0, "sound-card", pci(13, [("rj", 5), ("rj", 3)], [("qfp", 5, 3, 2.2, "56K MODEM")], height=7.4))],
                       dict(at=(2.5, 28, 33.6), size=(15, 14, 8.6), label="POWER SUPPLY", kind="atx"),
                       [(cd(pale, "DVD"), (2.8, 0, 36), "cd-drive", (0, 0, 7)), (cd(pale, "CD-RW"), (2.8, 0, 30.8), None, (0, 0, 4)), (small_floppy(pale), (4.6, 0, 26.4), "floppy", (0, 0, 0)),
                        (disk("3.5", "SEAGATE", "30 GB"), (4.6, 1, 18), "hard-disk", (0, 0, -4))], (3, 17.4))


def deskpro_en():
    m = Machine(44.8, 43.4, 15)
    paint = plaster("#e2dfd4")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(26.6, 4, 14.9, 4.3), (28.8, 9.6, 10.4, 3)], 1.8, (3, 2.6, 8.6, 9.6, 1.1, False))
        badge(panel, "COMPAQ", 17.4, 5.6, 1.5, "#b3231c")
        badge(panel, "DESKPRO", 16.6, 3.6, 1.1, "#4a463c")
        button(panel, 23, 11, 1, "#cfccc0")
        lamps(panel, 22.6, 8)

    return assemble(
        m, plan_slot1("Pentium III", "82443BX", 28, 3, 1, agp=True), (1.4, 17.4), paint, front=front, vents=False,
        cards=[(5, "display-card", AGP_VIDEO), (3, "network-card", PCI_LAN)],
        psu=dict(at=(31, 26, 0), size=(12.4, 15.4, 9), label="POWER SUPPLY", kind="atx"),
        drives=[(small_floppy("#e2dfd4"), (29, 0, 9.6), "floppy"), (cd("#e2dfd4", "32x"), (26.8, 0, 4), "cd-drive"),
                (disk("3.5", "QUANTUM", "9.1 GB"), (12, 3, 5), "hard-disk", (5, 0, 6))])


def rack_server():
    m = Machine(48.3, 60, 22)
    paint = plaster("#d9d6cb")

    def front(panel):
        bezel(panel, m.width, m.height, paint, [(2.4, 2.4, 22, 11.8), (30, 14.4, 14.9, 4.3), (32, 9.6, 10.4, 3)], 1.8, (27, 2.4, 19, 5, .8, False))
        badge(panel, "COMPAQ", 7.4, 18.6, 1.8, "#b3231c")
        badge(panel, "ProLiant", 18, 18.6, 1.5, "#4a463c")
        lamps(panel, 26, 18)

    m = assemble(
        m, plan_slot1("Pentium II", "82443BX", 29, 4, 1, agp=False), (2, 32), paint, front=front, vents=False,
        cards=[(3, "disk-card", dict(PCI_SCSI, length=28)), (1, "network-card", PCI_LAN)],
        psu=dict(at=(32.6, 38, 0), size=(14, 21, 15), label="POWER SUPPLY", kind="atx"),
        drives=[(cd("#d9d6cb", "24x"), (30.2, 0, 14.4), "cd-drive", (4, -4, 0)), (small_floppy("#d9d6cb"), (32.2, 0, 9.6), "floppy")]
        + [(lambda parent: drive_sled(parent, "9.1 GB"), (2.8 + i * 3.6, 0, 2.6), "hard-disk" if i == 5 else None, (-8, 0 if i == 5 else -10, -62)) for i in range(6)],
        spread=Spread(board=(14, -2, -22), cards=(28, -2, -22), psu=(16, -6, 24), drives=(18, 8, 24), lid=(56, 0, 0), front=(-2, 34, 6)))
    fans = m.layer("fans", 1, 2, 4)
    for i in range(2):
        unit = fan_unit(fans, 10 + i * 13, 26, 7, 11, 3.8, "Y")
        m.mark("fan", unit, (0, 6, 2))
    return m


def compaq_portable():
    m = Machine(50.8, 39, 21.6)
    paint = plaster("#e0d7bd")
    base = m.layer("base")
    tray(base, m.width, m.depth, m.height * .8, [4, 6.5, 9.1, 11.6, 14.1], psu=None)
    m.mark("chassis", base, (22, 2, .3))
    level = m.layer("board", 13, 3, -22)
    board, lines = plan_portable(group("seat", level, (2, 10, .8)))
    board.finish()
    m.adopt(board)
    above = m.layer("cards", 28, 3, -22)
    for index, key, options in ((1, "display-card", CGA), (3, "floppy-card", FLOPPY)):
        plugged = card(key, above, **options)
        plugged.location = (2 + lines[index], 38, 2)
        m.mark(key, plugged, (.4, -options["length"] * .5, 8.4))
    tube = picture_tube(m.layer("tube", 30, 8, 26), 20, 15.6, 22, "#0f2016",
                        ("MS-DOS", "", "A>"))
    tube.location = (20, 0, 8)
    m.mark("picture-tube", tube, (0, 0, 3))
    drives = m.layer("drives", 4, 14, 34)
    for i in range(2):
        upright = group("upright", drives, (33 + i * 7.4, 0, 2))
        upright.rotation_euler[1] = -math.pi / 2
        made = floppy_525(upright, 5.6)
        made.location = (0, 0, -5.6)
        if i:
            m.mark("floppy-525", made, (12, 0, 4.4))
    supply = power_supply(m.layer("psu", 6, -16, 36), 17, 13, 10, "POWER SUPPLY")
    supply.location = (30, 24, 0)
    m.mark("psu", supply, (6, 2, 10))
    panel = m.layer("front", 0, 24, 0)
    black = plaster("#2c2e33")
    bezel(panel, m.width, m.height, black, [(11, 3, 19, 15), (33.4, 2.4, 5.4, 15.4), (40.8, 2.4, 5.4, 15.4)], 1.6)
    badge(panel, "COMPAQ", 5.4, 18.6, 1.3, "#b3231c", "#e9e4d4", wide=7)
    for z in (8, 4.6):
        button(panel, 5.4, z, 1.1, "#4b505c")
    m.mark("front", panel, (5.4, 0, 13))
    lid = m.layer("lid", 62, 0, 0)
    cover(lid, m.width, m.depth, m.height, paint, vents=True)
    grip = Part("handle", lid, bevel=.3, segments=3)
    for x in (16, 32.6):
        grip.box(x, 18, m.height, 2, 3, 2.4, M.black())
    grip.box(16, 18, m.height + 2.2, 18.6, 3, 1.4, M.black())
    grip.done()
    m.mark("cover", lid, (10, 12, m.height))
    for x, y in ((1, 1), (m.width - 1, 1), (m.width - 1, m.depth - 1), (1, m.depth - 1)):
        m.guide(x, y, 3, 62)
    return m


MACHINES = {
    "pcdos-100": ibm_pc,
    "pcdos-200": lambda: ibm_pc(hard_disk=True),
    "msdos-4-beta": compaq_portable,
    "gem": amstrad,
    "win-101": ibm_at,
    "win-203": lambda: ps2_desktop(50),
    "msdos-330": deskpro386,
    "os2-debugger": ps2_80,
    "win-30": deskpro386s,
    "os2-13": lambda: ps2_desktop(70),
    "win-31": gateway_desktop,
    "geos": legend,
    "winnt-31": proliant,
    "chicago-58s": dimension_desktop,
    "386bsd-10": clone,
    "msdos-622": presario_cds,
    "os2-warp3": aptiva,
    "win95": gateway_tower,
    "os2-warp4": aptiva_s,
    "winnt-40": optiplex,
    "redhat-42": lambda: clone(pentium=True),
    "solaris-26": ultra_1,
    "mandrake-61": lambda: gateway_tower(late=True),
    "win98se": dimension_tower,
    "winme": presario_5000,
    "win2000": deskpro_en,
    "freebsd-351": rack_server,
}
