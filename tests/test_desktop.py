import json
import socket
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch

from macos import desktop, release

ROOT = Path(__file__).resolve().parent.parent
def manifest_for(sequence=1, commit="a"*40):
    return release.make_manifest(sequence,commit,lambda n:(ROOT/n).read_bytes())

class DesktopTests(unittest.TestCase):
    def test_manifest_rejects_untrusted_paths_and_invalid_metadata(self):
        manifest = manifest_for()
        for mutation in (
            {"commit": "../bad"}, {"sequence": 0}, {"sequence": True}, {"schema": 2},
            {"files": {**manifest["files"], "../secret.txt": "a"*64}},
            {"version": "1.2.3\ninvalid"},
        ):
            with self.subTest(mutation=mutation):
                with self.assertRaises(ValueError):
                    release.validate_manifest({**manifest, **mutation})

    def test_checksum_failure_never_publishes_partial_release(self):
        with tempfile.TemporaryDirectory() as t:
            releases=Path(t)/"releases"
            with self.assertRaises(ValueError):
                release.install_release(releases,manifest_for(),lambda n:b"altered" if n=="mapper.py" else (ROOT/n).read_bytes())
            self.assertEqual(list(releases.iterdir()),[])

    def resources(self, tmp, manifest):
        resources=Path(tmp)/"resources"
        directory=resources/"bundle"
        for name in release.RUNTIME_FILES:
            dst=directory/name
            dst.parent.mkdir(parents=True,exist_ok=True)
            dst.write_bytes((ROOT/name).read_bytes())
        (directory/"manifest.json").write_text(json.dumps(manifest))
        return resources

    def test_update_offline_and_no_downgrade(self):
        with tempfile.TemporaryDirectory() as t:
            support=Path(t)/"support"
            resources=self.resources(t,manifest_for())
            offline=lambda:(_ for _ in ()).throw(OSError("no network"))
            candidates=desktop.choose_releases(support,resources,get_channel=offline)
            self.assertEqual(candidates[0][0]["sequence"],1)
            self.assertTrue(release.verified(candidates[0][1],candidates[0][0]))
            newer=manifest_for(2,"b"*40)
            def download(dest,info):
                return release.install_release(dest,info,lambda n:(ROOT/n).read_bytes())
            candidates=desktop.choose_releases(support,resources,get_channel=lambda:newer,download=download)
            self.assertEqual([c[0]["sequence"] for c in candidates],[2,1,1])
            desktop.remember(support,candidates[0][0])
            candidates=desktop.choose_releases(support,resources,get_channel=lambda:manifest_for(),download=download)
            self.assertEqual(candidates[0][0]["sequence"],2)
            candidates=desktop.choose_releases(support,resources,get_channel=offline)
            self.assertEqual(candidates[0][0]["sequence"],2)

    def test_install_fallback_after_startup_failure(self):
        with tempfile.TemporaryDirectory() as t:
            support=Path(t)
            first,second=manifest_for(2,"b"*40),manifest_for()
            with patch.object(desktop,"health",return_value=None), patch.object(desktop,"port_available",return_value=True), \
                    patch.object(desktop,"choose_releases",return_value=[(first,Path("/update")),(second,Path("/good"))]), \
                    patch.object(desktop,"start_server",side_effect=[False,True]) as starts, \
                    patch.object(desktop,"remember") as remember, patch.object(desktop,"open_window") as opened:
                desktop.launch(support,Path("/resources"))
                self.assertEqual(starts.call_count,2)
                remember.assert_called_once_with(support,second)
                opened.assert_called_once()

    def test_port_conflict_never_overwrites_listener(self):
        with tempfile.TemporaryDirectory() as t, patch.object(desktop,"health",return_value=None), \
                patch.object(desktop,"port_available",return_value=False), patch.object(desktop,"start_server") as start:
            with self.assertRaisesRegex(RuntimeError,"8765"):
                desktop.launch(Path(t),Path("/resources"))
            start.assert_not_called()

    def test_existing_server_is_reused_without_updating(self):
        with tempfile.TemporaryDirectory() as t, patch.object(desktop,"health",return_value={"desktop":True}), \
                patch.object(desktop,"choose_releases") as choose, patch.object(desktop,"open_window") as opened:
            desktop.launch(Path(t),Path("/resources"))
            choose.assert_not_called()
            opened.assert_called_once()

    def test_actual_server_health_and_quit(self):
        with tempfile.TemporaryDirectory() as t:
            source=release.install_release(Path(t),manifest_for(),lambda n:(ROOT/n).read_bytes())
            with socket.socket() as s:
                s.bind(("127.0.0.1",0)); port=s.getsockname()[1]
            base=f"http://127.0.0.1:{port}"
            opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
            def quit_request(origin):
                return urllib.request.Request(base+"/api/desktop/quit",data=b"{}",headers={"Content-Type":"application/json","Origin":origin})
            with patch.dict("os.environ",{"HOME":t}):
                child=desktop.start_server(source,port)
            self.assertTrue(child)
            try:
                info=desktop.health(port)
                self.assertTrue(info["desktop"])
                self.assertEqual(info["version"],(ROOT/"VERSION").read_text().strip())
                with opener.open(base+"/",timeout=2) as response:
                    self.assertIn(b"Redirect Mapper",response.read())
                with self.assertRaises(urllib.error.HTTPError) as error:
                    opener.open(quit_request("https://example.com"),timeout=2)
                self.assertEqual(error.exception.code,403)
                def export_request(origin,name="approved-redirects.csv",content="synthetic export"):
                    return urllib.request.Request(base+"/api/export",data=json.dumps({"name":name,"content":content}).encode(),headers={"Content-Type":"application/json","Origin":origin})
                with self.assertRaises(urllib.error.HTTPError) as error:
                    opener.open(export_request("https://example.com"),timeout=2)
                self.assertEqual(error.exception.code,403)
                self.assertFalse((Path(t)/"Downloads").exists())
                for name in ("approved-redirects.csv","apache-redirects.conf","nginx-redirects.conf","redirect-review.csv"):
                    with opener.open(export_request(base,name),timeout=2) as response:
                        result=json.load(response)
                    self.assertEqual(Path(result["path"]),Path(t)/"Downloads"/name)
                    self.assertEqual(Path(result["path"]).read_text(),"synthetic export")
                with opener.open(export_request(base,content="second export"),timeout=2) as response:
                    second=json.load(response)
                self.assertEqual(Path(second["path"]).name,"approved-redirects (1).csv")
                self.assertEqual((Path(t)/"Downloads"/"approved-redirects.csv").read_text(),"synthetic export")
                with self.assertRaises(urllib.error.HTTPError) as error:
                    opener.open(export_request(base,"../invalid.csv"),timeout=2)
                self.assertEqual(error.exception.code,400)
            finally:
                with opener.open(quit_request(base),timeout=2) as response:
                    self.assertTrue(json.load(response)["ok"])
            for _ in range(30):
                if desktop.port_available(port): break
                time.sleep(.1)
            self.assertTrue(desktop.port_available(port))
            child.wait(timeout=3)

if __name__=="__main__":
    unittest.main()
