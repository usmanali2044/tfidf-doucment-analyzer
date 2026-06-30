"""Document Intelligence System — FastAPI application entrypoint."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import init_db
from routers import files, groups, insights, pcs, scan

app = FastAPI(title="Document Intelligence System")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup():
    init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(groups.router)
app.include_router(pcs.router)
app.include_router(files.router)
app.include_router(scan.router)
app.include_router(insights.router)
