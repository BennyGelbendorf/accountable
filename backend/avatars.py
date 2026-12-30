"""Pictures of contacts: checking an uploaded file, making the two images that are kept, and serving them."""

import base64
import secrets
import struct
import threading
import warnings
import zlib
from io import BytesIO
from typing import NamedTuple

from fastapi import APIRouter, HTTPException, Response
from PIL import Image, ImageChops, ImageMath, ImageOps
from sqlalchemy import Column, Connection, delete, insert, select

from backend import database
from backend.database import contact_avatars
from backend.records import can_exist
from backend.rules import FieldError

router = APIRouter(prefix="/api/contacts", tags=["avatars"])

_MOST_BYTES = 2 * 1024 * 1024
_MOST_BASE64 = (_MOST_BYTES + 2) // 3 * 4  # base64 turns every 3 bytes into 4 letters
_FORMATS = ("JPEG", "PNG", "WEBP")
_SHORTEST_SIDE = 128
_LONGEST_SIDE = 6000
_LONGEST_HEAVY_SIDE = 4000  # for the kinds that take Pillow far more memory (_is_heavy). Render has 512 MB
_AVATAR_SIZE = 512
_THUMBNAIL_SIZE = 96
_QUALITY = 85
_ORIENTATION = 0x0112  # where a photo's details say which way up it is

_TOO_BIG = "This file is over 2 MB. Choose a JPEG, PNG or WebP picture of up to 2 MB"
_UNREADABLE = "This file can't be read as a picture. Choose a JPEG, PNG or WebP picture of up to 2 MB"
_TOO_LARGE = (
    f"This picture is too large. Its longer side can be up to {_LONGEST_SIDE:,} pixels, "
    f"or {_LONGEST_HEAVY_SIDE:,} for WebP and some PNGs with transparency"
)
_TOO_SMALL = f"This picture is too small. Its shorter side must be at least {_SHORTEST_SIDE} pixels"

# Pillow refuses an image with more than twice this many pixels before setting aside memory for it.
# From this many it only warns, which says nothing here because the size is checked below.
Image.MAX_IMAGE_PIXELS = _LONGEST_SIDE**2 // 2
warnings.simplefilter("ignore", Image.DecompressionBombWarning)

# What Pillow raises for a damaged or malicious file, depending on where the damage is
_DAMAGED = (
    OSError,
    SyntaxError,
    ValueError,
    TypeError,
    LookupError,
    ArithmeticError,
    EOFError,
    AssertionError,
    RuntimeError,
    MemoryError,
    struct.error,
    zlib.error,
)

_one_at_a_time = threading.Lock()  # an unpacked image can take hundreds of megabytes


class Picture(NamedTuple):
    avatar: bytes
    thumbnail: bytes


def prepare(encoded: str | None) -> Picture | None:
    """Makes the images to keep from a file sent as base64, or refuses it. Null, for no picture, stays null."""
    if encoded is None:
        return None
    if len(encoded) > _MOST_BASE64:
        raise FieldError("avatar", _TOO_BIG)
    try:
        file = base64.b64decode(encoded, validate=True)
    except ValueError:
        raise FieldError("avatar", _UNREADABLE) from None
    if len(file) > _MOST_BYTES:
        raise FieldError("avatar", _TOO_BIG)
    with _one_at_a_time:
        avatar = _square(file)
    return Picture(_webp(avatar), _webp(avatar.resize((_THUMBNAIL_SIZE, _THUMBNAIL_SIZE), Image.Resampling.LANCZOS)))


def _square(file: bytes) -> Image.Image:
    """The center of the picture, the right way up and with nothing see-through."""
    try:
        with Image.open(BytesIO(file), formats=_FORMATS) as image:
            _check_size(image)
            # Shrinks a JPEG while reading it, to no less than twice the avatar. Does nothing to the other formats.
            image.draft(None, (_AVATAR_SIZE * 2, _AVATAR_SIZE * 2))
            image.load()
            _check_size(image)  # again, because a PNG can wait until after its pixels to say it has transparency
            return _upright(_shrink(image), image)
    except FieldError:
        raise
    except Image.DecompressionBombError:
        raise FieldError("avatar", _TOO_LARGE) from None
    except _DAMAGED:
        raise FieldError("avatar", _UNREADABLE) from None


def _is_heavy(image: Image.Image) -> bool:
    """Whether reading it, or making it solid, needs several full copies in memory."""
    has_one_clear_color = image.has_transparency_data and (image.mode == "RGB" or image.mode.startswith("I"))
    return image.format == "WEBP" or image.mode == "LA" or has_one_clear_color


def _check_size(image: Image.Image) -> None:
    """Needs only the start of the file, so it comes before unpacking the rest."""
    if max(image.size) > (_LONGEST_HEAVY_SIDE if _is_heavy(image) else _LONGEST_SIDE):
        raise FieldError("avatar", _TOO_LARGE)
    if min(image.size) < _SHORTEST_SIDE:
        raise FieldError("avatar", _TOO_SMALL)


def _shrink(image: Image.Image) -> Image.Image:
    """The center square at the avatar's size, as a new image without any of the file's other details."""
    side = min(image.size)
    left, top = (image.width - side) / 2, (image.height - side) / 2
    box = (left, top, left + side, top + side)
    size = (_AVATAR_SIZE, _AVATAR_SIZE)
    solid = _on_white(image)
    # One color at a time, because Pillow would copy a whole see-through image to shrink it.
    colors = [solid.getchannel(name).resize(size, Image.Resampling.LANCZOS, box) for name in "RGB"]
    return Image.merge("RGB", colors)


def _on_white(image: Image.Image) -> Image.Image:
    if image.mode.startswith("I"):  # 16-bit grey, which converting would turn white
        grey = image.point(lambda value: value / 257).convert("L")
        if image.has_transparency_data:
            clear = image.info["transparency"]  # one of the 65,536 shades, so it is looked for before they become 256
            is_clear = ImageMath.lambda_eval(
                lambda its: its["convert"](its["shade"] == clear, "L"), shade=image.convert("I")
            )
            grey.paste(255, (0, 0), is_clear.point(lambda value: value * 255))  # from 0 and 1 to a full mask
        return grey.convert("RGB")
    if not image.has_transparency_data:
        return image if image.mode == "RGB" else image.convert("RGB")
    solid = image if image.mode == "RGBA" else image.convert("RGBA")
    solid.paste("white", (0, 0), ImageChops.invert(solid.getchannel("A")))
    return solid


def _upright(square: Image.Image, original: Image.Image) -> Image.Image:
    """Turns the picture as the camera noted. After shrinking, because turning needs a second copy."""
    orientation = original.getexif().get(_ORIENTATION)
    if orientation is None:
        return square
    square.getexif()[_ORIENTATION] = orientation
    return ImageOps.exif_transpose(square)


def _webp(image: Image.Image) -> bytes:
    file = BytesIO()
    image.save(file, "WEBP", quality=_QUALITY, exif=b"")
    return file.getvalue()


def replace(connection: Connection, contact_id: int, picture: Picture | None) -> None:
    """Deletes the contact's picture for good, and saves the new one if there is one."""
    connection.execute(delete(contact_avatars).where(contact_avatars.c.contact_id == contact_id))
    if picture is not None:
        # Random, because a count would start again after removing a picture, and browsers would show the old one.
        version = secrets.token_hex(8)
        connection.execute(insert(contact_avatars).values(contact_id=contact_id, version=version, **picture._asdict()))


def _serve(contact_id: int, image: Column) -> Response:
    saved = None
    if can_exist(contact_id):
        with database.read() as connection:
            saved = connection.scalar(select(image).where(contact_avatars.c.contact_id == contact_id))
    if saved is None:
        raise HTTPException(404, "This contact has no picture")
    # Never kept on the computer, where it would stay after signing out, or taken for anything but an image.
    headers = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
    return Response(saved, media_type="image/webp", headers=headers)


@router.get("/{contact_id}/avatar", response_class=Response)
def read_avatar(contact_id: int) -> Response:
    return _serve(contact_id, contact_avatars.c.avatar)


@router.get("/{contact_id}/thumbnail", response_class=Response)
def read_thumbnail(contact_id: int) -> Response:
    return _serve(contact_id, contact_avatars.c.thumbnail)
