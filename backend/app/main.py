from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db.database import Base, engine
from app.routers import analytics, learners, metrics, research


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "API REST pour l'évaluation cognitive et phonologique des adultes non-lecteurs, "
        "la remédiation multisensorielle et l'analyse prédictive par IA (SDK Antigravity)."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(learners.router)
app.include_router(metrics.router)
app.include_router(analytics.router)
app.include_router(research.router)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME}
