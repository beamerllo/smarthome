"""Точка входа: FastAPI, сессии, статические страницы и API."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.gzip import GZipMiddleware
from starlette.middleware.sessions import SessionMiddleware

from .api import router
from .config import APP_ENV, COOKIE_SECURE, FRONTEND_DIR, SECRET_KEY
from .db import init_db
from .seed import seed_data

PAGES = {
    "/": "index.html",
    "/catalog": "catalog.html",
    "/device": "device.html",
    "/scenarios": "scenarios.html",
    "/cart": "cart.html",
    "/contacts": "contacts.html",
    "/login": "login.html",
    "/register": "register.html",
    "/profile": "profile.html",
}


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    seed_data()
    yield


app = FastAPI(
    title="ДомРазум — API",
    version="1.0.0",
    description="Учебный проект: каталог устройств умного дома и сценарии.",
    lifespan=lifespan,
    docs_url=None if APP_ENV == "production" else "/api/docs",
    redoc_url=None,
    openapi_url=None if APP_ENV == "production" else "/api/openapi.json",
)

app.add_middleware(GZipMiddleware, minimum_size=800)
app.add_middleware(
    SessionMiddleware,
    secret_key=SECRET_KEY,
    max_age=14 * 24 * 60 * 60,
    same_site="lax",
    https_only=COOKIE_SECURE,
)

app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")
app.mount("/css", StaticFiles(directory=FRONTEND_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=FRONTEND_DIR / "js"), name="js")

app.include_router(router)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault(
        "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
    )
    if COOKIE_SECURE:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    return response


def _page_route(filename: str):
    def serve_page() -> FileResponse:
        return FileResponse(FRONTEND_DIR / filename)

    return serve_page


for _path, _filename in PAGES.items():
    app.add_api_route(
        _path,
        _page_route(_filename),
        methods=["GET"],
        include_in_schema=False,
        name=f"page:{_filename}",
    )


@app.exception_handler(StarletteHTTPException)
async def http_error(request: Request, exc: StarletteHTTPException):
    if request.url.path.startswith("/api/"):
        return JSONResponse(
            {"detail": exc.detail},
            status_code=exc.status_code,
            headers=exc.headers,
        )
    if exc.status_code == 404:
        return FileResponse(FRONTEND_DIR / "404.html", status_code=404)
    return PlainTextResponse(str(exc.detail), status_code=exc.status_code)


@app.get("/favicon.ico", include_in_schema=False)
def favicon() -> FileResponse:
    return FileResponse(FRONTEND_DIR / "assets" / "favicon.svg")


if __name__ == "__main__":
    import os

    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "8000")),
        reload=os.getenv("APP_ENV", "development") == "development",
    )
