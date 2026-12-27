"""The app: startup, checks on every request, and one format for errors."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from backend import activities, contacts, dashboard, database, deals, deleting, organizations, sample_data
from backend.rules import FieldError

LOCAL_HOSTS = {"127.0.0.1", "localhost"}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    database.prepare()
    with database.write() as connection:
        sample_data.load_if_new(connection)
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)

for module in (organizations, contacts, deals, activities, deleting, dashboard):
    app.include_router(module.router)


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


def _error(status: int, message: str, fields: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse({"message": message, "fields": fields or {}}, status)


@app.middleware("http")
async def only_this_app(request: Request, call_next):
    """Stops other websites open in the browser from reading or changing the data.

    A page elsewhere can't send JSON here without permission, which is never given,
    and an unknown host name means another site is posing as this computer.
    """
    if request.url.hostname not in LOCAL_HOSTS:
        return _error(400, "Unknown host name")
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
