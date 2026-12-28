"""Serves the built frontend, so that one web service holds the whole app. `npm run dev` uses Vite instead."""

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(include_in_schema=False)

FOLDER = Path(__file__).parent.parent / "frontend" / "dist"
_BUILT_FILES = "assets/"  # their names change with their content

_KEEP = {"Cache-Control": "public, max-age=31536000, immutable"}
_ASK_EACH_TIME = {"Cache-Control": "no-cache"}


@router.api_route("/{path:path}", methods=["GET", "HEAD"])
def read(path: str):
    """A file, or the app's page for any other address, so that links and reloads work."""
    root = FOLDER.resolve()
    file = (root / path).resolve()
    if path and file.is_relative_to(root) and file.is_file():
        return FileResponse(file, headers=_KEEP if path.startswith(_BUILT_FILES) else _ASK_EACH_TIME)
    page = root / "index.html"
    if path.split("/")[0] == "api" or path.startswith(_BUILT_FILES) or not page.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(page, headers=_ASK_EACH_TIME)
