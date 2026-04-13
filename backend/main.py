from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import setup_database, db_pool
from routers import products, orders, inventory, reports, users

# --- App Initialization ---
app = FastAPI(
    title="E-Commerce Inventory Management API",
    description="A full-stack web application demonstrating advanced SQL features with a FastAPI backend.",
    version="1.0.0",
)

# --- CORS Middleware ---
# Allows the frontend to communicate with the backend.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- API Routers ---
# Include all the different parts of the API.
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(inventory.router)
app.include_router(reports.router)
app.include_router(users.router)


# --- Lifespan Events ---
@app.on_event("startup")
def startup_event():
    """
    Actions to take on application startup.
    - Sets up the database if it doesn't exist.
    - Initializes the database connection pool.
    """
    print("Starting up the application...")
    setup_database()
    # The db_pool is already initialized in database.py, just ensuring it's logged.
    if db_pool:
        print("Database connection pool is ready.")
    else:
        print("CRITICAL: Database connection pool failed to initialize.")


@app.on_event("shutdown")
def shutdown_event():
    """
    Actions to take on application shutdown.
    - Closes the database connection pool.
    """
    print("Shutting down the application...")
    # It's good practice to close the pool, though the OS would reclaim the connections.
    # The mysql-connector-python pooling doesn't have an explicit close method for the pool itself.
    # Connections are returned to the pool and closed individually.
    print("Application shutdown complete.")


# --- Root Endpoint ---
@app.get("/", tags=["Root"])
def read_root():
    """
    Root endpoint providing basic information about the API.
    """
    return {
        "message": "Welcome to the E-Commerce Inventory Management API",
        "documentation": "/docs"
    }
