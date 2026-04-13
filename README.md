# E-Commerce Inventory Management System

This project is a full-stack, single-page web application designed to showcase advanced database management concepts using MySQL, all wrapped in a production-ready dashboard aesthetic. The backend is powered by FastAPI, and the frontend is built with vanilla HTML, CSS, and JavaScript.

## Core Objective
The primary goal is to build a web application where every user interaction visibly exercises a feature of the MySQL database. The UI is designed as a premium, dark-themed operations dashboard, emphasizing data density and clarity. Every table, filter, and form is meticulously mapped to a specific SQL operation, be it a view, a stored procedure, or a trigger.

## Features

### Database (MySQL)
The heart of the application is its database architecture, which leverages several advanced SQL features:

*   **Views (`vw_*`)**: Complex queries are simplified into virtual tables. For example, the main products list (`vw_product_stock`) is a pre-joined view of products, inventory, categories, and suppliers, making frontend queries fast and simple.
*   **Stored Procedures (`sp_*`)**: Business logic is encapsulated within the database for consistency and security.
    *   `sp_place_order`: A transactional procedure that validates stock, creates an order, and updates inventory in a single, atomic operation.
    *   `sp_get_dashboard_stats`: Aggregates multiple KPIs into a single, efficient query.
*   **Triggers (`trg_*`)**: Automated, reactive logic that fires on database events.
    *   `trg_after_order_item_insert`: Automatically deducts from the inventory count the moment a new item is added to an order. This effect is visible in real-time on the inventory page.
    *   `trg_before_inventory_update`: Prevents stock levels from ever becoming negative, enforcing data integrity at the database level.
*   **Transactions**: Operations like placing or canceling an order are wrapped in transactions to ensure that all related changes succeed or fail together, preventing inconsistent data.
*   **Role-Based Access Control**: The `sqlusers` table includes a `role` column (`admin`, `manager`, `viewer`). This is enforced at the API level using FastAPI dependencies and reflected in the UI by hiding or disabling certain navigation items and controls.
*   **Full-Text Search**: The `products` table is indexed for full-text search, allowing for fast and relevant keyword searches on product names and SKUs via the `sp_search_products` procedure.
*   **Audit Log**: A dedicated `audit_log` table automatically records significant events, such as product deletions or stock changes, providing a clear history of actions taken within the system.

### Backend (FastAPI)
*   **Modern & Fast**: Built with FastAPI for high performance and automatic OpenAPI/Swagger documentation.
*   **Secure**: Uses JWT for authentication, with password hashing via `passlib`.
*   **Dependency Injection**: Leverages FastAPI's dependency injection system to manage database connections and enforce role-based security on a per-endpoint basis.
*   **Database Pooling**: Manages a pool of MySQL connections for efficient resource use and performance.
*   **Clean Architecture**: Code is organized into routers, models (Pydantic), and utility modules.

### Frontend (Vanilla JS)
*   **Single-Page Application (SPA)**: A custom client-side router in `app.js` dynamically loads page templates into the main view without requiring full page reloads.
*   **Dark-Mode Dashboard UI**: A clean, modern, and data-dense interface built with a professional dark theme.
*   **Interactive Charts**: `Chart.js` is used to visualize key metrics on the dashboard and reports pages.
*   **Component-Based Structure**: The UI is built with reusable patterns like modals, data tables, and toast notifications.
*   **Direct DB Feature Showcase**: The UI is explicitly designed to highlight the underlying database features. For example, a toast notification might read "Transaction rolled back" after canceling an order, directly referencing the SQL operation.

## Getting Started

### Prerequisites
*   Python 3.8+
*   MySQL Server
*   A MySQL client (like MySQL Workbench or DBeaver) to run the initial scripts.

### 1. Database Setup
1.  Connect to your MySQL server as a user with database creation privileges (e.g., `root`).
2.  Create the database for the project:
    ```sql
    CREATE DATABASE ecommerce_inventory;
    ```
3.  Use the new database:
    ```sql
    USE ecommerce_inventory;
    ```
4.  Execute the SQL scripts in the `backend/sql/` directory **in the following order**:
    1.  `schema.sql`
    2.  `views.sql`
    3.  `procedures.sql`
    4.  `triggers.sql`
5.  **Important**: Open `backend/database.py` and update the `DB_PASSWORD` variable with your MySQL root password.

### 2. Backend Setup
1.  Navigate to the `backend` directory:
    ```bash
    cd backend
    ```
2.  Create a virtual environment:
    ```bash
    python -m venv venv
    ```
3.  Activate the virtual environment:
    *   **Windows**: `venv\Scripts\activate`
    *   **macOS/Linux**: `source venv/bin/activate`
4.  Install the required Python packages:
    ```bash
    pip install -r requirements.txt
    ```
5.  Run the FastAPI server:
    ```bash
    uvicorn main:app --reload
    ```
    The backend will be running at `http://127.0.0.1:8000`. You can access the API documentation at `http://127.0.0.1:8000/docs`.

### 3. Frontend Setup
1.  The frontend is built with vanilla HTML, CSS, and JS and requires no build step.
2.  You can serve the `frontend` directory using a simple HTTP server. If you have Python installed, you can do this easily:
    *   Open a **new terminal** and navigate to the `frontend` directory.
    *   Run the following command:
        ```bash
        # For Python 3
        python -m http.server 8080
        ```
3.  Open your web browser and navigate to `http://127.0.0.1:8080`.

You should now see the login page for the application. You can register a new user and start exploring. The first user registered will be an 'admin' by default (this logic is in the `auth/register` endpoint for bootstrapping).
