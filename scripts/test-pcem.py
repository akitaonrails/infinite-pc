#!/usr/bin/env python3

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pcem


class MouseLauncherTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.runtime = Path(temporary.name)
        for folder in ("js", "pcem"):
            (self.runtime / folder).mkdir()
        (self.runtime / "index-fast.html").write_text('{"./js/emulator.js":"./js/emulator-fast.js"}')
        (self.runtime / "js/emulator-fast.js").write_text("locateFile: (f) => 'pcem/' + f + '?' + BUILD_TAG,")
        self.core = b"\x0b" * (pcem.MOUSE_REPLY_OFFSET + 2)
        (self.runtime / "pcem/pcem.wasm").write_bytes(self.core)

    def test_launcher_loads_a_core_that_differs_by_one_byte(self):
        expected = bytearray(self.core)
        expected[pcem.MOUSE_REPLY_OFFSET] = 0
        with patch.multiple(pcem, CORE_SHA256=sha256(self.core).hexdigest(),
                            MOUSE_CORE_SHA256=sha256(expected).hexdigest()):
            pcem.prepare_mouse_launcher(self.runtime)
        self.assertEqual((self.runtime / "pcem/pcem-mouse-v1.wasm").read_bytes(), expected)
        self.assertEqual((self.runtime / "pcem/pcem.wasm").read_bytes(), self.core)
        self.assertIn("pcem-mouse-v1.wasm", (self.runtime / "js/emulator-mouse-v1.js").read_text())
        self.assertIn("./js/emulator-mouse-v1.js", (self.runtime / "index-mouse-v1.html").read_text())

    def test_unknown_core_is_left_alone(self):
        with self.assertRaisesRegex(ValueError, "core changed"):
            pcem.prepare_mouse_launcher(self.runtime)
        self.assertFalse((self.runtime / "index-mouse-v1.html").exists())


if __name__ == "__main__":
    unittest.main()
