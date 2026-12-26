#!/usr/bin/env python3

from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from media import external_entry, extract_archive, floppy_archive_members, write_launcher

spec = spec_from_file_location("guest_guides", Path(__file__).with_name("guest-guides.py"))
guest_guides = module_from_spec(spec)
spec.loader.exec_module(guest_guides)


class MediaImportTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("xorriso"), "xorriso is required for ISO imports")
    def test_cd_import_removes_only_requested_files(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            tree = root / "source"
            tree.mkdir()
            (tree / "SETUP.EXE").write_bytes(b"installer")
            (tree / "SAMPLE.TXT").write_bytes(b"optional sample")
            subprocess.run(["xorriso", "-as", "mkisofs", "-o", root / "source.iso", tree],
                           check=True, capture_output=True)
            media = root / "media"
            media.mkdir()
            entry = external_entry(media, "library", {
                "file": "source.iso",
                "drive": "cdrom",
                "name": "Installation CD",
                "software": "fixture",
                "excludeCDPaths": ["/SAMPLE.TXT"],
            }, root, root)
            image = media / "objects" / Path(entry["url"]).name
            content = subprocess.run(["xorriso", "-indev", image, "-ls", "/"],
                                     check=True, capture_output=True, text=True).stdout
            self.assertIn("SETUP.EXE", content)
            self.assertNotIn("SAMPLE.TXT", content)

    def test_floppy_import_keeps_disk_folders_separate(self):
        buffer = BytesIO()
        with ZipFile(buffer, "w") as archive:
            archive.writestr("DISK1/", "")
            archive.writestr("DISK1/setup.exe", b"first disk")
            archive.writestr("DISK1/scans.jpg", b"excluded")
            archive.writestr("DISK2/setup.exe", b"second disk")
            [(item, name)] = floppy_archive_members(archive, "DISK1", {"DISK1/scans.jpg"})
            self.assertEqual(name, "SETUP.EXE")
            self.assertEqual(archive.read(item), b"first disk")

    def test_floppy_import_rejects_traversal_nested_paths_and_empty_disks(self):
        with ZipFile(BytesIO(), "w") as archive:
            archive.writestr("DISK1/../SETUP.EXE", b"bad entry")
            with self.assertRaises(ValueError):
                floppy_archive_members(archive, "DISK1", set())
            with self.assertRaises(ValueError):
                floppy_archive_members(archive, "DISK3", set())

    def test_archive_import_unpacks_dos_names_and_leaves_out_excluded_files(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            with ZipFile(root / "game.zip", "w") as archive:
                archive.writestr("demo/game.exe", b"program")
                archive.writestr("demo/data/level~1.dat", b"level")
                archive.writestr("demo/long readme name.txt", b"excluded")
            tree = root / "tree"
            tree.mkdir()
            extract_archive(root / "game.zip", tree, {"directory": "demo", "exclude": ["long readme name.txt"]}, root)
            names = sorted(path.relative_to(tree).as_posix() for path in tree.rglob("*") if path.is_file())
            self.assertEqual(names, ["DATA/LEVEL~1.DAT", "GAME.EXE"])

    def test_archive_import_rejects_long_names_and_traversal(self):
        for name in ("a long name.txt", "../escape.txt"):
            with self.subTest(name=name), TemporaryDirectory() as temporary:
                root = Path(temporary)
                with ZipFile(root / "game.zip", "w") as archive:
                    archive.writestr(name, b"bad entry")
                (root / "tree").mkdir()
                (root / "scratch").mkdir()
                with self.assertRaises(ValueError):
                    extract_archive(root / "game.zip", root / "tree", {}, root / "scratch")
                self.assertEqual(list((root / "tree").iterdir()), [])

    def test_launcher_copies_the_game_once_and_needs_its_program(self):
        with TemporaryDirectory() as temporary:
            tree = Path(temporary)
            (tree / "GAME.EXE").write_bytes(b"program")
            write_launcher(tree, {"directory": "game", "command": "game.exe -i"})
            lines = (tree / "PLAY.BAT").read_text().splitlines()
            self.assertIn("IF EXIST C:\\GAME\\GAME.EXE GOTO RUN", lines)
            self.assertEqual(lines[-1], "GAME.EXE -I")
            for play in ({"directory": "GAME", "command": "MISSING.EXE"}, {"directory": "..\\DOS", "command": "GAME.EXE"}):
                with self.assertRaises(ValueError):
                    write_launcher(tree, play)

    def test_dos_blaster_uses_the_emulator_settings_and_preserves_startup(self):
        before = b"@ECHO OFF\r\nSET BLASTER=A240 I7\r\nC:\\DRIVERS\\CTMOUSE.EXE\r\n"
        after = guest_guides.dos_blaster_startup(before)
        self.assertEqual(after, b"@ECHO OFF\r\nSET BLASTER=A220 I5 D1 H5 P330 T6\r\nC:\\DRIVERS\\CTMOUSE.EXE\r\n")
        self.assertEqual(guest_guides.dos_blaster_startup(after), after)

    def test_only_supported_dos_guides_list_sound_blaster(self):
        for machine in guest_guides.DOS:
            with self.subTest(machine=machine):
                guide = guest_guides.guide(machine, bbs=machine in guest_guides.DOS_SB16)
                self.assertEqual(guest_guides.SOUND_GUIDE in guide, machine in guest_guides.DOS_SB16)
                self.assertLessEqual(len(guide.splitlines()), 22)
                self.assertTrue(all(len(line) < 80 for line in guide.splitlines()))


if __name__ == "__main__":
    unittest.main()
