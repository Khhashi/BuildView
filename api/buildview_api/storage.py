"""Storage for model files. The app only uses the ModelStorage interface, so the
provider can change later. Production uses a private Cloudflare R2 bucket in the EU."""

import hashlib
import hmac
import os
import time
from functools import cache
from pathlib import Path
from typing import Protocol
from urllib.parse import quote

import boto3
from botocore.config import Config
from sqlalchemy import Engine, text

from buildview_api.settings import Settings, load_settings, require


class ModelStorage(Protocol):
    def put(self, key: str, data: bytes, content_type: str) -> None:
        """Stores a file under `key`, replacing any file already there."""

    def get(self, key: str) -> bytes:
        """Reads a file. Raises KeyError if there is none."""

    def delete(self, key: str) -> None:
        """Removes a file. Does nothing if there is none."""

    def download_url(self, key: str, expires_s: int) -> str:
        """A link that lets anyone holding it download the file until it expires."""

    def upload_url(self, key: str, content_type: str, expires_s: int) -> str:
        """A link that lets anyone holding it upload this one file until it expires."""


class R2Storage:
    """Cloudflare R2 through its S3-compatible API. The bucket stays private: files
    are only reached through signed links that expire."""

    def __init__(self, account_id: str, access_key_id: str, secret_access_key: str, bucket: str):
        self.bucket = bucket
        self.client = boto3.client(
            "s3",
            endpoint_url=f"https://{account_id}.r2.cloudflarestorage.com",
            aws_access_key_id=access_key_id,
            aws_secret_access_key=secret_access_key,
            region_name="auto",
            config=Config(signature_version="s3v4"),
        )

    @classmethod
    def from_settings(cls, settings: Settings) -> "R2Storage":
        return cls(
            account_id=require(settings.r2_account_id, "R2_ACCOUNT_ID"),
            access_key_id=require(settings.r2_access_key_id, "R2_ACCESS_KEY_ID"),
            secret_access_key=require(settings.r2_secret_access_key, "R2_SECRET_ACCESS_KEY"),
            bucket=require(settings.r2_bucket, "R2_BUCKET"),
        )

    def put(self, key: str, data: bytes, content_type: str) -> None:
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type)

    def get(self, key: str) -> bytes:
        try:
            return self.client.get_object(Bucket=self.bucket, Key=key)["Body"].read()
        except self.client.exceptions.NoSuchKey as error:
            raise KeyError(key) from error

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def download_url(self, key: str, expires_s: int) -> str:
        return self.client.generate_presigned_url(
            "get_object", Params={"Bucket": self.bucket, "Key": key}, ExpiresIn=expires_s
        )

    def upload_url(self, key: str, content_type: str, expires_s: int) -> str:
        # The content type is part of the signature, so the upload must send the same one.
        return self.client.generate_presigned_url(
            "put_object",
            Params={"Bucket": self.bucket, "Key": key, "ContentType": content_type},
            ExpiresIn=expires_s,
        )


class MemoryStorage:
    """Keeps files in memory. For tests and local work without R2."""

    def __init__(self) -> None:
        self.files: dict[str, tuple[bytes, str]] = {}

    def put(self, key: str, data: bytes, content_type: str) -> None:
        self.files[key] = (data, content_type)

    def get(self, key: str) -> bytes:
        return self.files[key][0]

    def delete(self, key: str) -> None:
        self.files.pop(key, None)

    def download_url(self, key: str, expires_s: int) -> str:
        return f"memory://{key}?expires={expires_s}"

    def upload_url(self, key: str, content_type: str, expires_s: int) -> str:
        return f"memory://{key}?upload&type={content_type}&expires={expires_s}"


class SignedLinks:
    """Download links that point back to the API (GET /local-files/...) and are
    signed, so they work for one file and only until they expire. Used by the
    storages that have no link service of their own."""

    def __init__(self, api_url: str, key: bytes | None = None) -> None:
        self.api_url = api_url.rstrip("/")
        self.key = key or os.urandom(32)

    def signature(self, key: str, expires_at: int) -> str:
        message = f"{key}\n{expires_at}".encode()
        return hmac.new(self.key, message, hashlib.sha256).hexdigest()

    def check(self, key: str, expires_at: int, signature: str) -> bool:
        return expires_at >= time.time() and hmac.compare_digest(
            self.signature(key, expires_at), signature
        )

    def download_url(self, key: str, expires_s: int) -> str:
        expires_at = int(time.time()) + expires_s
        signature = self.signature(key, expires_at)
        return f"{self.api_url}/local-files/{quote(key)}?expires={expires_at}&signature={signature}"

    def upload_url(self, key: str, content_type: str, expires_s: int) -> str:
        raise NotImplementedError("This storage takes uploads through the API only.")


class LocalStorage(SignedLinks):
    """Keeps files in a folder, for local work without R2."""

    def __init__(self, folder: Path, api_url: str, key: bytes | None = None) -> None:
        super().__init__(api_url, key)
        self.folder = folder.resolve()

    def path_for(self, key: str) -> Path:
        path = (self.folder / key).resolve()
        if not path.is_relative_to(self.folder):
            raise KeyError(key)
        return path

    def put(self, key: str, data: bytes, content_type: str) -> None:
        path = self.path_for(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def get(self, key: str) -> bytes:
        path = self.path_for(key)
        if not path.is_file():
            raise KeyError(key)
        return path.read_bytes()

    def delete(self, key: str) -> None:
        self.path_for(key).unlink(missing_ok=True)


class DatabaseStorage(SignedLinks):
    """Keeps files in the model_files table, so uploads work with only PostgreSQL
    (for example Neon's free plan) and no file storage account. Fine for the small
    to medium models a free database has room for; use R2 for big ones."""

    def __init__(self, engine: Engine, api_url: str, key: bytes | None = None) -> None:
        super().__init__(api_url, key)
        self.engine = engine

    def put(self, key: str, data: bytes, content_type: str) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO model_files (key, content_type, data) VALUES (:key, :type, :data)"
                    " ON CONFLICT (key) DO UPDATE SET content_type = :type, data = :data"
                ),
                {"key": key, "type": content_type, "data": data},
            )

    def get(self, key: str) -> bytes:
        with self.engine.connect() as connection:
            data = connection.scalar(
                text("SELECT data FROM model_files WHERE key = :key"), {"key": key}
            )
        if data is None:
            raise KeyError(key)
        return bytes(data)

    def delete(self, key: str) -> None:
        with self.engine.begin() as connection:
            connection.execute(text("DELETE FROM model_files WHERE key = :key"), {"key": key})


@cache
def app_storage() -> ModelStorage:
    """The storage the app uses, in this order: R2 when it is set up; a local
    folder when LOCAL_STORAGE_DIR is set; the database when DATABASE_URL is set.
    Otherwise it explains that R2 is missing."""
    settings = load_settings()
    if settings.r2_bucket:
        return R2Storage.from_settings(settings)
    if settings.local_storage_dir:
        return LocalStorage(Path(settings.local_storage_dir), settings.public_api_url)
    if settings.database_url:
        from buildview_api.db import make_engine

        return DatabaseStorage(make_engine(settings.database_url), settings.public_api_url)
    return R2Storage.from_settings(settings)
