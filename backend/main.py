"""The app: startup, checks on every request, and one format for errors."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from backend import (
    activities,
    avatars,
    clock,
    contacts,
    dashboard,
    database,
    deals,
    deleting,
    frontend,
    organizations,
    people,
    sample_data,
    search,
    signing_in,
)
from backend.rules import FieldError

LOCAL_HOSTS = {"127.0.0.1", "localhost"}
HEALTH = "/api/health"  # the only route under /api that is open to everyone


@asynccontextmanager
async def lifespan(_app: FastAPI):
    signing_in.supabase_url()  # stops here if the setting is missing
    database.prepare()
    with database.write() as connection:
        sample_data.load_if_new(connection)
    yield


# Its own documentation pages are off: they would describe the API to anyone.
app = FastAPI(title="Accountable", lifespan=lifespan, openapi_url=None)

for module in (organizations, contacts, avatars, deals, activities, deleting, dashboard, search, people):
    app.include_router(module.router)


@app.get(HEALTH)
def health() -> dict:
    return {"ok": True}


app.include_router(frontend.router)  # last, because it answers every other address


def _error(status: int, message: str, fields: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse({"message": message, "fields": fields or {}}, status)


@app.middleware("http")
async def only_this_app(request: Request, call_next):
    """Stops other websites open in the browser from reading or changing the data.

    A page elsewhere can't send JSON here without permission, which is never given,
    and an unknown host name means another site is posing as this one.
    """
    if request.url.hostname not in LOCAL_HOSTS | {os.environ.get("RENDER_EXTERNAL_HOSTNAME")}:
        return _error(400, "Unknown host name")
    # Here and not on each route, so that a new route can't be left open by mistake.
    path = request.scope["path"]
    if (path == "/api" or path.startswith("/api/")) and path != HEALTH:
        try:
            person = await run_in_threadpool(signing_in.check, request.headers.get("authorization"))
        except signing_in.NotSignedIn:
            return _error(401, "Sign in to use Accountable")
        except signing_in.KeysUnavailable:
            return _error(503, "Accountable can't check who is signed in, because Supabase isn't answering. Try again.")
        request.state.person = person
        clock.use_zone(request.headers.get("x-time-zone"))
    is_json = request.headers.get("content-type", "").split(";")[0].strip().lower() == "application/json"
    if request.method in {"POST", "PATCH", "PUT"} and not is_json:
        return _error(415, "Changes must be sent as JSON")
    return await call_next(request)


_MESSAGES = {
    "missing": "This is needed",
    "string_too_short": "This is needed",
    "string_type": "This is needed",
    "string_too_long": "Use {max_length} characters or fewer",
    "greater_than_equal": "Enter {ge} or more",
    "less_than_equal": "Enter {le} or less",
    "date_from_datetime_parsing": "Enter a date",
    "date_parsing": "Enter a date",
    "int_type": "Enter a whole number",
    "literal_error": "Choose one of the options",
}


@app.exception_handler(RequestValidationError)
def invalid_input(_request: Request, error: RequestValidationError):
    fields: dict[str, str] = {}
    for problem in error.errors():
        field = next((str(part) for part in problem["loc"][1:]), "body")
        if problem["type"] == "value_error":
            message = str(problem["ctx"]["error"])
        else:
            message = _MESSAGES.get(problem["type"], "Check this value").format(**problem.get("ctx", {}))
        fields.setdefault(field, message)
    return _error(422, "Some fields need another look", fields)


@app.exception_handler(FieldError)
def broken_rule(_request: Request, error: FieldError):
    return _error(422, "Some fields need another look", {error.field: error.message})


@app.exception_handler(HTTPException)
def refused(_request: Request, error: HTTPException):
    return _error(error.status_code, error.detail)
