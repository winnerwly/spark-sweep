"""Build the Finder installer from a signed app without scripting Finder."""

import argparse
import json
import struct
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from dmgbuild import build_dmg
from ds_store import DSStore
from mac_alias import Alias, bookmark

TAURI = Path(__file__).resolve().parents[1]
CONFIG = json.loads((TAURI / "tauri.conf.json").read_text())
LAYOUT = CONFIG["bundle"]["macOS"]["dmg"]
SIZE = LAYOUT["windowSize"]
WINDOW = ((180, 130), (SIZE["width"], SIZE["height"]))


def position(key):
    point = LAYOUT[key]
    return point["x"], point["y"]


class FinderBackground:
    def mounted(self, mount, settings):
        self.root = Path(mount)

    def on_build(self, event):
        if (event.get("type"), event.get("operation")) != (
            "operation::finished", "dsstore::create"
        ):
            return
        # mac-alias 2.2.2 assumes an internal disk for every bookmark. Finder
        # then looks for the TIFF on the startup disk instead of the DMG.
        with DSStore.open(str(self.root / ".DS_Store"), "r+") as store:
            record = store["."]["pBBk"]
            fields = record.tocs[0][1]
            key = bookmark.kBookmarkVolumeProperties
            flags, mask, reserved = struct.unpack("<QQQ", fields[key].bytes)
            flags &= ~bookmark.kCFURLVolumeIsInternal
            flags |= (
                bookmark.kCFURLVolumeIsDiskImage
                | bookmark.kCFURLVolumeIsReadOnly
                | bookmark.kCFURLVolumeIsEjectable
                | bookmark.kCFURLVolumeIsRemovable
            )
            fields[key] = bookmark.Data(struct.pack("<QQQ", flags, mask, reserved))
            fields[bookmark.kBookmarkVolumeURL] = bookmark.URL(self.root.as_uri() + "/")
            store["."]["pBBk"] = record


def verify(image, locations):
    subprocess.run(["hdiutil", "verify", "-quiet", image], check=True)
    with TemporaryDirectory() as mount:
        root = Path(mount)
        subprocess.run(
            [
                "hdiutil", "attach", "-quiet", "-readonly", "-nobrowse",
                "-mountpoint", root, image,
            ],
            check=True,
        )
        try:
            subprocess.run(
                ["codesign", "--verify", "--deep", "--strict", root / "扫雷.app"],
                check=True,
            )
            if (root / "应用程序").readlink() != Path("/Applications"):
                raise ValueError("应用程序链接目标错误")
            with DSStore.open(str(root / ".DS_Store"), "r") as store:
                bounds = str(WINDOW).replace("(", "{").replace(")", "}")
                if store["."]["bwsp"]["WindowBounds"] != bounds:
                    raise ValueError("安装窗口尺寸或位置错误")
                for name, point in locations.items():
                    if store[name]["Iloc"] != point:
                        raise ValueError(f"{name} 的图标位置错误")
                view = store["."]["icvp"]
                alias = Alias.from_bytes(view["backgroundImageAlias"])
                if alias.target.cnid != (root / ".background.tiff").stat().st_ino:
                    raise ValueError("访达无法定位安装背景")
                subprocess.run(
                    ["swift", TAURI / "dmg/verify-background.swift", root / ".background.tiff",
                     str(SIZE["width"]), str(SIZE["height"])],
                    input=store["."]["pBBk"].to_bytes(),
                    check=True,
                )
        finally:
            subprocess.run(["hdiutil", "detach", "-quiet", root], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path)
    parser.add_argument("image", type=Path)
    args = parser.parse_args()
    if args.app.name != "扫雷.app" or not args.app.is_dir():
        parser.error("请传入已签名的扫雷.app 路径")
    if args.image.suffix != ".dmg" or args.image.exists():
        parser.error("请指定一个新的 .dmg 输出路径")

    locations = {
        "扫雷.app": position("appPosition"),
        "应用程序": position("applicationFolderPosition"),
    }
    # Keep FinderInfo off the signed bundle. Finder manages the .app extension.
    background = FinderBackground()
    settings = {
        "create_hook": background.mounted,
        "format": "UDZO",
        "files": [str(args.app.resolve())],
        "symlinks": {"应用程序": "/Applications"},
        "icon_locations": locations,
        "background": str(TAURI / LAYOUT["background"]),
        "icon": str(TAURI / "icons/icon.icns"),
        "window_rect": WINDOW,
        "icon_size": 100,
        "text_size": 14,
    }
    build_dmg(
        str(args.image), f"星火扫雷 {CONFIG['version']}",
        settings=settings, callback=background.on_build,
    )
    verify(args.image, locations)
    print(f"已验证安装包 {args.image}")


if __name__ == "__main__":
    main()
