import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from verify_release_candidate import unpack


class ReleaseCandidateTests(unittest.TestCase):
    def test_only_the_manifested_build_is_accepted(self):
        files = {"frontend/index.html": b"<html></html>", "backend/app.jar": b"test jar"}
        hashes = {name: hashlib.sha256(data).hexdigest() for name, data in files.items()}
        for candidate, head, error in [
            (files, "release", None),
            (files, "stamped", "manifest web version"),
            (files, "different", "requested commit"),
            ({**files, "frontend/index.html": b"other build"}, "release", "checksum mismatch"),
            ({"backend/app.jar": files["backend/app.jar"]}, "release", "contents"),
        ]:
            with self.subTest(error=error), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                archive = root / "candidate.zip"
                with zipfile.ZipFile(archive, "w") as out:
                    manifest = {"sourceHead": "release", "sha256": hashes}
                    if head == "stamped":
                        manifest.update(sourceHead=head, webVersion="w" + "1" * 32)
                    out.writestr("manifest.json", json.dumps(manifest))
                    for name, data in candidate.items():
                        out.writestr(name, data)
                with zipfile.ZipFile(archive) as source:
                    if error:
                        with self.assertRaisesRegex(ValueError, error):
                            unpack(source, root, head)
                    else:
                        unpack(source, root, head)
                        for name, data in files.items():
                            self.assertEqual((root / name).read_bytes(), data)
