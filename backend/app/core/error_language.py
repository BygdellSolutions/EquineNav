"""Error answers in the language of the organization the request is about (see app.core.translate)."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler, request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.core.translate import preferred_language, translate

# The keys of a structured error that hold a sentence of ours. Everything else (codes, ids, the text a person typed) is left alone.
_SENTENCES = ("detail", "message", "msg")
_PYDANTIC_PREFIX = "Value error, "


def request_language(request: Request) -> str:
    """The organization's language once the request has resolved one (see app.core.tenant), else the browser's."""
    return request.scope.get("bp_language") or preferred_language(request.headers.get("accept-language"))


def in_language(value: Any, language: str, key: str = "detail") -> Any:
    if isinstance(value, str):
        if key not in _SENTENCES:
            return value
        if value.startswith(_PYDANTIC_PREFIX):  # the screens strip this prefix, so it stays as it is
            return _PYDANTIC_PREFIX + translate(value.removeprefix(_PYDANTIC_PREFIX), language)
        return translate(value, language)
    if isinstance(value, list):
        return [in_language(item, language, key) for item in value]
    if isinstance(value, dict):
        return {name: in_language(item, language, name) if name in _SENTENCES or isinstance(item, (list, dict)) else item for name, item in value.items()}
    return value


def install(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def refused(request: Request, error: HTTPException):
        language = request_language(request)
        if language != "en":
            error = HTTPException(error.status_code, in_language(error.detail, language), error.headers)
        return await http_exception_handler(request, error)

    @app.exception_handler(RequestValidationError)
    async def invalid(request: Request, error: RequestValidationError):
        language = request_language(request)
        if language != "en":
            error = RequestValidationError(in_language(list(error.errors()), language), body=error.body)
        return await request_validation_exception_handler(request, error)
