from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest

from app.seed import verify_market_manifest


def write_manifest(directory: Path, payload: bytes) -> Path:
    artifact = directory / "market.csv"
    artifact.write_bytes(payload)
    manifest = {
        "files": {
            artifact.name: {
                "bytes": len(payload),
                "sha256": hashlib.sha256(payload).hexdigest(),
            }
        }
    }
    (directory / "market_snapshot_manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    return artifact


def test_market_manifest_verifies_size_and_hash(tmp_path: Path) -> None:
    write_manifest(tmp_path, b"audited snapshot")
    manifest = verify_market_manifest(tmp_path)
    assert manifest["files"]["market.csv"]["bytes"] == 16


def test_market_manifest_rejects_tampering(tmp_path: Path) -> None:
    artifact = write_manifest(tmp_path, b"audited snapshot")
    artifact.write_bytes(b"tampered snapshot")
    with pytest.raises(ValueError, match="size mismatch"):
        verify_market_manifest(tmp_path)


def test_market_manifest_is_required(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match="manifest is missing"):
        verify_market_manifest(tmp_path)
