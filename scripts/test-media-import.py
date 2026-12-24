#!/usr/bin/env python3

from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
from pathlib import Path
import unittest
from zipfile import ZipFile

from media import floppy_archive_members

spec = spec_from_file_location("guest_guides", Path(__file__).with_name("guest-guides.py"))
guest_guides = module_from_spec(spec)
spec.loader.exec_module(guest_guides)


class MediaImportTests(unittest.TestCase):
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
