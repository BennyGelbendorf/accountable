"""Pictures of contacts (R50 to R53)."""

import base64
import json
import struct
import zlib
from io import BytesIO

import pytest
from PIL import Image, ImageFile, PngImagePlugin, WebPImagePlugin
from sqlalchemy import select

from backend import avatars, database
from backend.database import contact_avatars
from backend.tests.conftest import OMAR, count_pictures, encode, make_picture

TWO_MB = 2 * 1024 * 1024
RED, BLUE, WHITE = (255, 0, 0), (0, 0, 255), (255, 255, 255)
ORIENTATION, MAKER, GPS = 0x0112, 0x010F, 0x8825


def file_of(image: Image.Image, kind="PNG", **options) -> bytes:
    file = BytesIO()
    image.save(file, kind, **options)
    return file.getvalue()


def get(api, contact, size="avatar"):
    return api.client.get(f"/api/contacts/{contact['id']}/{size}", headers=api.headers)


def saved_image(api, file: bytes, size="avatar") -> Image.Image:
    answer = get(api, api.contact(avatar=encode(file)), size)
    assert answer.status_code == 200
    image = Image.open(BytesIO(answer.content))
    image.load()
    return image


def is_near(image: Image.Image, place: tuple[int, int], color: tuple[int, int, int]) -> bool:
    """The color there, give or take what saving as WebP changes."""
    found = image.convert("RGB").getpixel(place)
    assert isinstance(found, tuple)
    return all(abs(one - other) < 40 for one, other in zip(found, color, strict=True))


# Saving


def test_a_picture_with_a_new_contact(api):
    ann = api.contact(avatar=make_picture())
    assert ann["avatar_version"]
    assert api.get(f"/contacts/{ann['id']}")["avatar_version"] == ann["avatar_version"]
    assert get(api, ann).status_code == 200


def test_add_change_and_remove_a_picture_later(api):
    ann = api.contact()
    path = f"/contacts/{ann['id']}"
    assert ann["avatar_version"] is None
    versions = []
    for color in (RED, BLUE):
        versions.append(api.patch(path, {"avatar": make_picture(color=color)})["avatar_version"])
        assert is_near(Image.open(BytesIO(get(api, ann).content)), (256, 256), color)
        assert count_pictures() == 1
    assert api.patch(path, {"avatar": None})["avatar_version"] is None
    assert count_pictures() == 0
    assert get(api, ann).status_code == 404
    versions.append(api.patch(path, {"avatar": make_picture()})["avatar_version"])
    assert all(versions)
    assert len(set(versions)) == 3


def test_leaving_the_picture_out_keeps_it(api):
    ann = api.contact(avatar=make_picture())
    before = get(api, ann).content
    changed = api.patch(f"/contacts/{ann['id']}", {"name": "Anna"})
    assert (changed["name"], changed["avatar_version"]) == ("Anna", ann["avatar_version"])
    assert get(api, ann).content == before


def test_it_counts_as_changing_the_contact(api):
    ann, bob = api.contact(), api.contact(avatar=make_picture())
    omar = api.signed_in_as(OMAR)
    assert omar.patch(f"/contacts/{ann['id']}", {"avatar": make_picture()})["last_changed_by"] == "Omar Reyes"
    assert omar.patch(f"/contacts/{bob['id']}", {"avatar": None})["last_changed_by"] == "Omar Reyes"


# Accepted


@pytest.mark.parametrize("kind", ["JPEG", "PNG", "WEBP"])
def test_each_type_is_saved_as_webp_in_two_sizes(api, kind):
    ann = api.contact(avatar=make_picture(kind=kind, size=(300, 200)))
    for name, side in (("avatar", 512), ("thumbnail", 96)):
        image = Image.open(BytesIO(get(api, ann, name).content))
        assert (image.format, image.size) == ("WEBP", (side, side))


def padded(length: int) -> bytes:
    file = file_of(Image.new("RGB", (200, 200)), "JPEG")
    return file + bytes(length - len(file))  # what comes after the end of a JPEG is ignored


@pytest.mark.parametrize(
    "file",
    [
        padded(TWO_MB),
        file_of(Image.new("RGB", (128, 128))),
        file_of(Image.new("RGB", (6000, 128))),
        file_of(Image.new("RGB", (128, 6000))),
        file_of(Image.new("RGB", (4000, 128)), "WEBP"),
        file_of(Image.new("RGB", (128, 4000)), "WEBP"),
        file_of(Image.new("LA", (4000, 128))),
        file_of(Image.new("RGB", (4000, 128)), transparency=RED),
        file_of(Image.new("RGBA", (6000, 128))),
    ],
    ids=[
        "2 MB",
        "128 pixels",
        "6,000 wide",
        "6,000 high",
        "WebP 4,000 wide",
        "WebP 4,000 high",
        "grey 4,000",
        "one clear color 4,000",
        "RGBA 6,000",
    ],
)
def test_the_limits_themselves_are_allowed(api, file):
    assert api.contact(avatar=encode(file))["avatar_version"]


@pytest.mark.parametrize("mode", ["1", "L", "P", "LA", "RGBA", "I;16", "CMYK"])
def test_every_way_of_storing_color(api, mode):
    grey = Image.new("I;16", (200, 200), 128 * 257) if mode == "I;16" else Image.new("L", (200, 200), 128).convert(mode)
    image = saved_image(api, file_of(grey, "JPEG" if mode == "CMYK" else "PNG"))
    if mode != "1":  # black and white makes grey out of dots
        assert is_near(image, (256, 256), (128, 128, 128))


# Refused


def claiming(width: int, height: int) -> bytes:
    """A tiny PNG that says it is enormous."""

    def chunk(name: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(b"\0")) + chunk(b"IEND", b"")


def damaged() -> bytes:
    file = file_of(Image.effect_noise((200, 200), 50), "JPEG")
    return file[: len(file) // 2]


def transparency_last(file: bytes) -> bytes:
    """The same PNG, but saying which color is see-through only after the pixels."""
    start = file.index(b"tRNS") - 4
    end = start + 12 + struct.unpack(">I", file[start : start + 4])[0]
    last = file.index(b"IEND") - 4
    return file[:start] + file[end:last] + file[start:end] + file[last:]


ONE_CLEAR_COLOR = file_of(Image.new("RGB", (4001, 200)), transparency=RED)

REFUSED = {
    "one byte over 2 MB": (encode(padded(TWO_MB + 1)), "over 2 MB"),
    "far over 2 MB": ("A" * 4_000_000, "over 2 MB"),
    "127 pixels": (make_picture(size=(127, 400)), "at least 128 pixels"),
    "6,001 pixels": (make_picture(size=(6001, 200)), "up to 6,000 pixels"),
    "WebP of 4,001 pixels": (make_picture(size=(4001, 200), kind="WEBP"), "4,000 for WebP"),
    "see-through grey of 4,001 pixels": (encode(file_of(Image.new("LA", (4001, 200)))), "some PNGs"),
    "one clear color, 4,001 pixels": (encode(ONE_CLEAR_COLOR), "some PNGs"),
    "one clear color, said last": (encode(transparency_last(ONE_CLEAR_COLOR)), "some PNGs"),
    "GIF": (make_picture(kind="GIF"), "can't be read"),
    "BMP": (make_picture(kind="BMP"), "can't be read"),
    "SVG": (encode(b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "can't be read"),
    "HTML": (encode(b"<!doctype html><script>alert(1)</script>"), "can't be read"),
    "cut short": (encode(damaged()), "can't be read"),
    "empty": ("", "can't be read"),
    "not base64": ("this isn't base64!", "can't be read"),
    "a data address": (f"data:image/png;base64,{make_picture()}", "can't be read"),
    "accented letters": ("é" * 8, "can't be read"),
}


@pytest.mark.parametrize(("avatar", "message"), REFUSED.values(), ids=REFUSED)
def test_a_refused_picture_changes_nothing(api, avatar, message):
    ann = api.contact(avatar=make_picture())
    path, before = f"/contacts/{ann['id']}", get(api, ann).content
    fields = api.error_for("PATCH", path, {"name": "Changed", "avatar": avatar})
    assert list(fields) == ["avatar"]
    assert message in fields["avatar"]
    kept = api.get(path)
    assert (kept["name"], kept["avatar_version"], kept["last_changed_by"]) == ("Ann", ann["avatar_version"], None)
    assert get(api, ann).content == before
    assert list(api.error_for("POST", "/contacts", {"name": "Bob", "avatar": avatar})) == ["avatar"]
    assert len(api.get("/contacts")) == 1


@pytest.mark.parametrize("size", [(6001, 6001), (6001, 200), (60_000, 60_000)])
def test_an_enormous_image_is_refused_without_unpacking_it(api, monkeypatch, size):
    def unpack(_image):
        raise AssertionError("it was unpacked")

    monkeypatch.setattr(ImageFile.ImageFile, "load", unpack)
    file = claiming(*size)
    assert len(file) < 100
    assert "up to 6,000 pixels" in api.error_for("POST", "/contacts", {"name": "Ann", "avatar": encode(file)})["avatar"]


@pytest.mark.filterwarnings("ignore::PIL.Image.DecompressionBombWarning")  # as the app does
def test_a_large_webp_is_refused_without_unpacking_it(api, monkeypatch):
    file = make_picture(size=(6000, 6000), kind="WEBP")

    def unpack(_image):
        raise AssertionError("it was unpacked")

    monkeypatch.setattr(WebPImagePlugin.WebPImageFile, "load", unpack)
    assert "4,000 for WebP" in api.error_for("POST", "/contacts", {"name": "Ann", "avatar": file})["avatar"]


@pytest.mark.parametrize("mode", ["L", "RGB", "CMYK"])
def test_a_large_jpeg_is_shrunk_while_it_is_read(api, monkeypatch, mode):
    """Progressive ones already take hundreds of megabytes to read, without a full copy of the picture as well."""
    sizes = []
    on_white = avatars._on_white

    def noting_the_size(image):
        sizes.append(image.size)
        return on_white(image)

    monkeypatch.setattr(avatars, "_on_white", noting_the_size)
    assert api.contact(avatar=encode(file_of(Image.new(mode, (2400, 2100)), "JPEG", progressive=True)))[
        "avatar_version"
    ]
    assert sizes == [(1200, 1050)]


# Made safe


def test_the_center_is_kept(api):
    wide = Image.new("RGB", (600, 200), RED)
    wide.paste(BLUE, (200, 0, 400, 200))
    image = saved_image(api, file_of(wide))
    assert all(is_near(image, place, BLUE) for place in ((8, 8), (503, 8), (8, 503), (503, 503)))


@pytest.mark.parametrize("kind", ["JPEG", "PNG", "WEBP"])
def test_a_photo_on_its_side_is_turned(api, kind):
    photo = Image.new("RGB", (400, 200), RED)
    photo.paste(BLUE, (200, 0, 400, 200))  # the right half
    details = Image.Exif()
    details[ORIENTATION] = 6  # to be turned a quarter clockwise, which puts the right half at the bottom
    image = saved_image(api, file_of(photo, kind, exif=details))
    assert is_near(image, (256, 40), RED)
    assert is_near(image, (256, 470), BLUE)


def test_see_through_becomes_white(api):
    clear = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    clear.paste((255, 0, 0, 128), (0, 0, 200, 100))
    for file in (file_of(clear), file_of(clear, "WEBP", lossless=True)):
        image = saved_image(api, file)
        assert is_near(image, (256, 470), WHITE)
        assert is_near(image, (256, 40), (255, 127, 127))
    one_clear_color = Image.new("P", (200, 200), 0)
    one_clear_color.putpalette([0, 0, 0])
    assert is_near(saved_image(api, file_of(one_clear_color, transparency=0)), (256, 256), WHITE)
    fine_greys = Image.new("I;16", (200, 200), 20_001)
    fine_greys.paste(Image.new("I;16", (200, 100), 20_000), (0, 0))
    image = saved_image(api, file_of(fine_greys, transparency=20_000))
    assert is_near(image, (256, 40), WHITE)
    assert is_near(image, (256, 470), (78, 78, 78))


@pytest.mark.parametrize("kind", ["PNG", "WEBP", "MPO"])
def test_only_the_first_image_is_kept(api, kind):
    """Moving images, and the JPEGs of some phones, which hold several."""
    first, second = Image.new("RGB", (200, 200), RED), Image.new("RGB", (200, 200), BLUE)
    image = saved_image(api, file_of(first, kind, save_all=True, append_images=[second]))
    assert getattr(image, "n_frames", 1) == 1
    assert is_near(image, (256, 256), RED)


def test_nothing_hidden_in_the_file_is_kept(api):
    script = b"<script>alert('hidden')</script>"
    details = Image.Exif()
    details[MAKER] = "Hidden Camera"
    details.get_ifd(GPS).update({1: "N", 2: (51.0, 30.0, 0.0)})
    text = PngImagePlugin.PngInfo()
    text.add_text("Comment", script.decode())
    picture = Image.new("RGB", (200, 200), RED)
    files = [
        file_of(picture, "JPEG", exif=details, comment=script, icc_profile=script) + script,
        file_of(picture, "PNG", exif=details, pnginfo=text) + script,
        file_of(picture, "WEBP", exif=details, xmp=script),
    ]
    for file in files:
        assert b"Hidden Camera" in file
        assert script in file
        ann = api.contact(avatar=encode(file))
        for size in ("avatar", "thumbnail"):
            kept = get(api, ann, size).content
            assert b"Hidden" not in kept
            assert b"script" not in kept
            image = Image.open(BytesIO(kept))
            assert not dict(image.getexif())
            assert not {"exif", "icc_profile", "xmp"} & image.info.keys()


# Getting one


def test_a_picture_is_sent_as_an_image_that_isnt_stored(api):
    ann = api.contact(avatar=make_picture())
    for size in ("avatar", "thumbnail"):
        headers = get(api, ann, size).headers
        assert headers["content-type"] == "image/webp"
        assert headers["cache-control"] == "no-store"
        assert headers["x-content-type-options"] == "nosniff"


def test_no_picture_is_a_404(api):
    ann = api.contact()
    for contact_id in (ann["id"], 999, 10**12):
        for size in ("avatar", "thumbnail"):
            assert api.get(f"/contacts/{contact_id}/{size}", 404)["message"] == "This contact has no picture"


# In answers


def test_the_version_is_wherever_a_contact_is_named(api):
    acme = api.organization()
    ann = api.contact("Ann", organization_id=acme["id"], avatar=make_picture())
    bob = api.contact("Bob", organization_id=acme["id"])
    shown = {ann["id"]: ann["avatar_version"], bob["id"]: None}
    desks, lamps, loose = api.deal("Desks", contact_id=ann["id"]), api.deal("Lamps", contact_id=bob["id"]), api.deal()

    for contacts in (api.get("/contacts"), api.get(f"/organizations/{acme['id']}")["contacts"]):
        assert {contact["id"]: contact["avatar_version"] for contact in contacts} == shown
    assert {deal["id"]: deal["contact_avatar_version"] for deal in api.get("/deals")} == {
        desks["id"]: ann["avatar_version"],
        lamps["id"]: None,
        loose["id"]: None,
    }
    for made in (
        api.activity(contact_id=ann["id"], follow_up_date="2026-01-01"),
        api.activity(deal_id=desks["id"], follow_up_date="2026-01-01"),
    ):
        assert (made["with_contact_id"], made["contact_avatar_version"]) == (ann["id"], ann["avatar_version"])
    without = api.activity(deal_id=loose["id"])
    assert (without["with_contact_id"], without["contact_avatar_version"]) == (None, None)
    dashboard = api.get("/dashboard")
    assert {entry["contact_avatar_version"] for entry in dashboard["follow_ups"]} == {ann["avatar_version"]}
    assert len(dashboard["recent"]) == 3


def test_no_list_holds_an_image(api):
    acme = api.organization()
    ann = api.contact(organization_id=acme["id"], avatar=make_picture())
    deal = api.deal(contact_id=ann["id"], organization_id=acme["id"])
    api.activity(deal_id=deal["id"], follow_up_date="2026-01-01")
    with database.read() as connection:
        images = connection.execute(select(contact_avatars.c.avatar, contact_avatars.c.thumbnail)).one()
    for path in (
        "/contacts",
        f"/contacts/{ann['id']}",
        f"/contacts/{ann['id']}/timeline",
        "/deals",
        f"/organizations/{acme['id']}",
        "/dashboard",
        "/search?q=ann",
    ):
        answer = json.dumps(api.get(path))
        assert ann["avatar_version"] in answer
        for image in images:
            assert base64.b64encode(image).decode()[:40] not in answer
        assert not any(f'"{name}"' in answer for name in ("avatar", "thumbnail"))
