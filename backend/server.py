"""FastAPI server for the Photographer Invoice Manager (multi-tenant SaaS)."""
from dotenv import load_dotenv
from pathlib import Path
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import logging
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from routes import router as api_router
from auth import hash_password, verify_password

# ---------------------------------------------------------------
app = FastAPI(title="Photographer Invoice Manager API")

# Mongo
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]
app.state.db = db

# CORS
cors_origins = os.environ.get("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins if cors_origins != ["*"] else ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(api_router)

# Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.customers.create_index([("studio_id", 1), ("created_at", -1)])
    await db.photographers.create_index([("studio_id", 1), ("name", 1)])
    await db.services.create_index([("studio_id", 1), ("name", 1)])
    await db.invoices.create_index([("studio_id", 1), ("created_at", -1)])

    # Init object storage (logo uploads)
    try:
        import storage
        storage.init_storage()
    except Exception as e:
        logger.warning("Storage init failed (logo uploads will fail until fixed): %s", e)

    # Seed demo studio + user (idempotent)
    from datetime import datetime, timezone
    from bson import ObjectId
    from routes import _seed_default_services

    demo_email = os.environ.get("ADMIN_EMAIL", "demo@studio.com").lower()
    demo_password = os.environ.get("ADMIN_PASSWORD", "demo1234")
    existing = await db.users.find_one({"email": demo_email})

    if existing is None:
        studio_res = await db.studios.insert_one({
            "name": "Demo Photography Studio",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        studio_id = str(studio_res.inserted_id)
        await db.users.insert_one({
            "email": demo_email,
            "name": "Demo Owner",
            "password_hash": hash_password(demo_password),
            "studio_id": studio_id,
            "studio_name": "Demo Photography Studio",
            "role": "owner",
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        await _seed_default_services(db, studio_id)
        logger.info("Seeded demo studio + user: %s", demo_email)
    else:
        # Update password if changed
        if not verify_password(demo_password, existing["password_hash"]):
            await db.users.update_one(
                {"email": demo_email},
                {"$set": {"password_hash": hash_password(demo_password)}},
            )
            logger.info("Updated demo password")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


@app.get("/api")
async def root():
    return {"service": "Photographer Invoice Manager", "status": "ok"}
