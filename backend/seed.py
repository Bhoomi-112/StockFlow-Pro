import os
import random
from faker import Faker
from dotenv import load_dotenv
import mysql.connector

# --- Database Connection ---
# Load environment variables from .env file
load_dotenv()

def get_db_connection():
    """Establishes a new database connection."""
    try:
        conn = mysql.connector.connect(
            host=os.getenv("DB_HOST"),
            user=os.getenv("DB_USER"),
            password=os.getenv("DB_PASSWORD"),
            database=os.getenv("DB_NAME")
        )
        print("MySQL Database connection successful")
        return conn
    except mysql.connector.Error as err:
        print(f"Error: '{err}'")
        return None

# --- Seeding Configuration ---
fake = Faker()

NUM_CATEGORIES = 10
NUM_USERS = 12
NUM_SUPPLIERS = 20
NUM_PRODUCTS = 180
NUM_ORDERS = 260

WAREHOUSE_LOCATIONS = [
    "A-01", "A-02", "A-03", "B-10", "B-11", "B-12", "C-20", "C-21", "D-05", "D-06"
]

CATEGORY_SEEDS = [
    ("Electronics", "Phones, laptops, accessories, and smart devices"),
    ("Home Appliances", "Kitchen and household utility appliances"),
    ("Furniture", "Home and office furniture products"),
    ("Fashion", "Clothing, footwear, and accessories"),
    ("Beauty", "Skincare, makeup, and personal care"),
    ("Sports", "Fitness, outdoor, and sports equipment"),
    ("Books", "Printed books and study materials"),
    ("Toys", "Children toys and learning games"),
    ("Groceries", "Packaged food and daily essentials"),
    ("Automotive", "Car accessories and maintenance tools"),
]

# --- Seeding Functions ---

def clear_data(cursor):
    """Clears existing data from tables in the correct order."""
    print("Clearing existing data...")
    cursor.execute("SET FOREIGN_KEY_CHECKS = 0;")
    tables_to_clear = ['order_items', 'orders', 'inventory', 'products', 'suppliers', 'categories', 'audit_log']
    for table in tables_to_clear:
        cursor.execute(f"TRUNCATE TABLE {table};")
        print(f"  - Cleared {table}")
    cursor.execute("SET FOREIGN_KEY_CHECKS = 1;")
    print("Data cleared successfully.\n")

def seed_categories(cursor):
    """Seeds the categories table."""
    print("Seeding categories...")
    categories = CATEGORY_SEEDS[:NUM_CATEGORIES]
    
    query = "INSERT INTO categories (name, description) VALUES (%s, %s)"
    cursor.executemany(query, categories)
    print(f"  - Seeded {cursor.rowcount} categories.\n")

def seed_users(cursor):
    """Seeds the sqlusers table with demo operators."""
    print("Seeding users...")
    users = []
    role_cycle = ['admin', 'manager', 'manager'] + ['viewer'] * (NUM_USERS - 3)

    for index in range(NUM_USERS):
        role = role_cycle[index] if index < len(role_cycle) else 'viewer'
        users.append((
            fake.name(),
            fake.unique.email(),
            f'seeded_hash_{index + 1}',
            role,
        ))

    query = "INSERT INTO sqlusers (name, email, password_hash, role) VALUES (%s, %s, %s, %s)"
    cursor.executemany(query, users)
    print(f"  - Seeded {cursor.rowcount} users.\n")

def seed_suppliers(cursor):
    """Seeds the suppliers table."""
    print("Seeding suppliers...")
    suppliers = []
    for _ in range(NUM_SUPPLIERS):
        suppliers.append((
            fake.company(),
            fake.unique.company_email(),
            fake.phone_number(),
            fake.country()
        ))
    
    query = "INSERT INTO suppliers (name, contact_email, phone, country) VALUES (%s, %s, %s, %s)"
    cursor.executemany(query, suppliers)
    print(f"  - Seeded {cursor.rowcount} suppliers.\n")


def _category_product_name(category_name):
    """Builds product names that look realistic per category."""
    brands = ["Nova", "Vertex", "Aster", "Nimbus", "Orion", "Atlas", "Zenith", "Pulse", "Aquila", "Echo"]
    model = f"{random.randint(100, 999)}{random.choice(['X', 'Pro', 'S', 'Max', 'Lite'])}"

    catalog = {
        "Electronics": ["Smartphone", "Laptop", "Bluetooth Speaker", "Power Bank", "Smart Watch"],
        "Home Appliances": ["Air Fryer", "Mixer Grinder", "Vacuum Cleaner", "Microwave Oven", "Coffee Machine"],
        "Furniture": ["Office Chair", "Study Table", "Bookshelf", "Sofa", "TV Unit"],
        "Fashion": ["Sneakers", "Denim Jacket", "Backpack", "Watch Strap", "Cotton T-Shirt"],
        "Beauty": ["Face Serum", "Moisturizer", "Sunscreen", "Lip Balm", "Hair Oil"],
        "Sports": ["Yoga Mat", "Dumbbell Set", "Cycling Helmet", "Running Shoes", "Protein Shaker"],
        "Books": ["Exam Guide", "Novel", "Workbook", "Reference Manual", "Planner"],
        "Toys": ["Building Blocks", "STEM Kit", "Remote Car", "Puzzle Set", "Board Game"],
        "Groceries": ["Organic Oats", "Protein Bar", "Almond Pack", "Green Tea", "Pasta Pack"],
        "Automotive": ["Car Vacuum", "Seat Cover", "Phone Mount", "Tire Inflator", "Dash Cam"],
    }

    product_type = random.choice(catalog.get(category_name, ["General Item"]))
    return f"{random.choice(brands)} {product_type} {model}"


def _build_sku(category_name):
    prefix = ''.join(ch for ch in category_name.upper() if ch.isalpha())[:3]
    return f"{prefix}-{random.randint(100000, 999999)}"

def seed_products(cursor):
    """Seeds the products table."""
    print("Seeding products...")

    cursor.execute("SELECT id, name FROM categories")
    categories = cursor.fetchall()
    cursor.execute("SELECT id FROM suppliers")
    suppliers = [row[0] for row in cursor.fetchall()]

    if not categories or not suppliers:
        raise RuntimeError("Categories or suppliers are missing. Seed prerequisites not met.")

    used_skus = set()
    products = []
    for _ in range(NUM_PRODUCTS):
        category_id, category_name = random.choice(categories)

        sku = _build_sku(category_name)
        while sku in used_skus:
            sku = _build_sku(category_name)
        used_skus.add(sku)

        # Price range by category to feel more realistic (in INR).
        # Conversion: 1 USD ≈ 83 INR
        if category_name in ["Electronics", "Automotive"]:
            price = round(random.uniform(9960.0, 149400.0), 2)  # $120-1800 * 83
        elif category_name in ["Furniture", "Home Appliances"]:
            price = round(random.uniform(6640.0, 99600.0), 2)    # $80-1200 * 83
        elif category_name in ["Fashion", "Beauty", "Sports"]:
            price = round(random.uniform(830.0, 29050.0), 2)     # $10-350 * 83
        else:
            price = round(random.uniform(415.0, 9960.0), 2)      # $5-120 * 83

        products.append((
            _category_product_name(category_name),
            sku,
            category_id,
            random.choice(suppliers),
            price,
        ))
    
    query = "INSERT INTO products (name, sku, category_id, supplier_id, price) VALUES (%s, %s, %s, %s, %s)"
    cursor.executemany(query, products)
    print(f"  - Seeded {cursor.rowcount} products.\n")

def seed_inventory(cursor):
    """Seeds the inventory table for all products."""
    print("Seeding inventory...")

    cursor.execute("SELECT id FROM products")
    product_ids = [row[0] for row in cursor.fetchall()]

    inventory_items = []
    for product_id in product_ids:
        # Weighted stock levels for realistic spread.
        quantity = random.choices(
            population=[random.randint(0, 10), random.randint(11, 80), random.randint(81, 250)],
            weights=[20, 55, 25],
            k=1,
        )[0]

        inventory_items.append((
            product_id,
            quantity,
            random.choice(WAREHOUSE_LOCATIONS),
            random.randint(8, 30),
        ))
        
    query = "INSERT INTO inventory (product_id, quantity, warehouse_location, reorder_threshold) VALUES (%s, %s, %s, %s)"
    cursor.executemany(query, inventory_items)
    print(f"  - Seeded inventory for {cursor.rowcount} products.\n")

def seed_orders_and_items(cursor):
    """Seeds the orders and order_items tables."""
    print("Seeding orders and order items...")
    cursor.execute("SELECT id FROM sqlusers")
    user_ids = [row[0] for row in cursor.fetchall()]
    cursor.execute("SELECT id, price FROM products")
    product_rows = cursor.fetchall()
    product_price = {row[0]: float(row[1]) for row in product_rows}

    cursor.execute("SELECT product_id, quantity FROM inventory")
    available_stock = {row[0]: int(row[1]) for row in cursor.fetchall()}

    order_count = 0
    item_count = 0

    for _ in range(NUM_ORDERS):
        in_stock_products = [pid for pid, qty in available_stock.items() if qty > 0]
        if not in_stock_products:
            break

        status = random.choices(
            population=['pending', 'processing', 'shipped', 'delivered', 'cancelled'],
            weights=[12, 28, 25, 25, 10],
            k=1,
        )[0]

        cursor.execute(
            "INSERT INTO orders (user_id, status, total_amount) VALUES (%s, %s, %s)",
            (random.choice(user_ids) if user_ids else None, status, 0.0),
        )
        order_id = cursor.lastrowid

        num_items = random.randint(1, min(5, len(in_stock_products)))
        picked = random.sample(in_stock_products, num_items)

        total_amount = 0.0
        inserted_any = False

        for product_id in picked:
            stock = available_stock.get(product_id, 0)
            if stock <= 0:
                continue

            quantity = random.randint(1, min(4, stock))
            unit_price = product_price[product_id]

            cursor.execute(
                "INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (%s, %s, %s, %s)",
                (order_id, product_id, quantity, unit_price),
            )

            available_stock[product_id] -= quantity
            total_amount += unit_price * quantity
            item_count += 1
            inserted_any = True

        if inserted_any:
            cursor.execute(
                "UPDATE orders SET total_amount = %s, created_at = %s WHERE id = %s",
                (round(total_amount, 2), fake.date_time_between(start_date='-9m', end_date='now'), order_id),
            )
            order_count += 1
        else:
            cursor.execute("DELETE FROM orders WHERE id = %s", (order_id,))

    print(f"  - Seeded {order_count} orders.")
    print(f"  - Seeded {item_count} order items.\n")


def seed_audit_logs(cursor):
    """Seeds the audit log with representative events so the audit page has visible data."""
    print("Seeding audit log...")

    cursor.execute("SELECT id FROM sqlusers")
    user_ids = [row[0] for row in cursor.fetchall()]
    cursor.execute("SELECT id FROM products LIMIT 20")
    product_ids = [row[0] for row in cursor.fetchall()]
    cursor.execute("SELECT id FROM orders LIMIT 20")
    order_ids = [row[0] for row in cursor.fetchall()]

    entries = []
    for product_id in product_ids[:10]:
        entries.append((random.choice(user_ids) if user_ids else None, 'SEED_PRODUCT_IMPORT', 'products', product_id))

    for product_id in product_ids[10:20]:
        entries.append((random.choice(user_ids) if user_ids else None, 'INITIAL_STOCK_LOAD', 'inventory', product_id))

    for order_id in order_ids[:10]:
        entries.append((random.choice(user_ids) if user_ids else None, 'SEED_ORDER_CREATED', 'orders', order_id))

    if entries:
        cursor.executemany(
            "INSERT INTO audit_log (user_id, action, table_name, record_id) VALUES (%s, %s, %s, %s)",
            entries,
        )
    print(f"  - Seeded {len(entries)} audit log entries.\n")


# --- Main Execution ---
if __name__ == "__main__":
    conn = get_db_connection()
    if conn and conn.is_connected():
        cursor = conn.cursor()
        try:
            # Run all seeding functions
            clear_data(cursor)
            seed_categories(cursor)
            seed_users(cursor)
            seed_suppliers(cursor)
            seed_products(cursor)
            seed_inventory(cursor)
            seed_orders_and_items(cursor)
            seed_audit_logs(cursor)

            # Commit changes and close connection
            conn.commit()
            print("Database seeding completed successfully!")
        except Exception as err:
            conn.rollback()
            print(f"Seeding failed. Rolled back transaction. Error: {err}")
            raise
        finally:
            cursor.close()
            conn.close()
    else:
        print("Database connection failed. Seeding aborted.")
