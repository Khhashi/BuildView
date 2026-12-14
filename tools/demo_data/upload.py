"""Upload the prepared demo files to a private Cloudflare R2 bucket.

Reads R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET from the environment.

Example:
    python upload.py out/ --prefix demo/duplex
"""

import argparse
import os
import sys
from pathlib import Path

import boto3

CONTENT_TYPES = {".glb": "model/gltf-binary", ".json": "application/json"}
REQUIRED = ("R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--prefix", default="demo/duplex")
    args = parser.parse_args()

    missing = [name for name in REQUIRED if not os.environ.get(name)]
    if missing:
        sys.exit(f"Missing environment variables: {', '.join(missing)}")

    client = boto3.client(
        "s3",
        endpoint_url=f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
        region_name="auto",
    )
    for path in sorted(args.folder.iterdir()):
        if path.suffix not in CONTENT_TYPES:
            continue
        key = f"{args.prefix}/{path.name}"
        client.upload_file(str(path), os.environ["R2_BUCKET"], key,
                           ExtraArgs={"ContentType": CONTENT_TYPES[path.suffix]})
        print(f"Uploaded {key}")


if __name__ == "__main__":
    main()
