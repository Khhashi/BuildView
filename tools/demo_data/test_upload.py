import sys
from unittest.mock import Mock

import pytest
import upload


def test_dry_run_lists_only_demo_outputs(tmp_path, monkeypatch, capsys):
    for name in ("model.glb", "clashes.json", "notes.json"):
        (tmp_path / name).write_text("example")
    monkeypatch.setattr(sys, "argv", ["upload.py", str(tmp_path), "--dry-run"])
    client = Mock()
    monkeypatch.setattr(upload.boto3, "client", client)

    upload.main()

    output = capsys.readouterr().out
    assert "demo/duplex/model.glb" in output
    assert "demo/duplex/clashes.json" in output
    assert "notes.json" not in output
    client.assert_not_called()


def test_missing_output_stops_before_contacting_r2(tmp_path, monkeypatch, capsys):
    (tmp_path / "model.glb").write_bytes(b"example")
    monkeypatch.setattr(sys, "argv", ["upload.py", str(tmp_path)])
    client = Mock()
    monkeypatch.setattr(upload.boto3, "client", client)

    with pytest.raises(SystemExit) as exc:
        upload.main()

    assert exc.value.code == 2
    assert "clashes.json" in capsys.readouterr().err
    client.assert_not_called()
