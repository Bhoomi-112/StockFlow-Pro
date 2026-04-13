USE ecommerce_inventory;

-- E-Commerce Inventory Management DBMS Project
-- SQL Views
-- Defines all views for simplified querying and data aggregation.

-- 1. vw_product_stock: Comprehensive product details with stock levels.
-- Joins products with inventory, categories, and suppliers.
CREATE OR REPLACE VIEW `vw_product_stock` AS
SELECT
    p.id AS product_id,
    p.name AS product_name,
    p.sku,
    p.price,
    c.id AS category_id,
    c.name AS category_name,
    s.id AS supplier_id,
    s.name AS supplier_name,
    i.quantity,
    i.warehouse_location,
    i.last_updated,
    (CASE WHEN i.quantity <= i.reorder_threshold THEN 'low_stock' ELSE 'in_stock' END) AS stock_status
FROM
    `products` p
LEFT JOIN `inventory` i ON p.id = i.product_id
LEFT JOIN `categories` c ON p.category_id = c.id
LEFT JOIN `suppliers` s ON p.supplier_id = s.id;

-- 2. vw_order_summary: Detailed summary of orders with customer and product info.
-- Joins orders, order_items, products, and users.
CREATE OR REPLACE VIEW `vw_order_summary` AS
SELECT
    o.id AS order_id,
    o.status,
    o.total_amount,
    o.created_at AS order_date,
    u.id AS user_id,
    u.name AS user_name,
    u.email AS user_email,
    oi.id AS item_id,
    p.id AS product_id,
    p.name AS product_name,
    oi.quantity,
    oi.unit_price
FROM
    `orders` o
JOIN `sqlusers` u ON o.user_id = u.id
JOIN `order_items` oi ON o.id = oi.order_id
JOIN `products` p ON oi.product_id = p.id;

-- 3. vw_low_stock_alerts: Filters for products with inventory below their reorder threshold.
CREATE OR REPLACE VIEW `vw_low_stock_alerts` AS
SELECT
    p.id AS product_id,
    p.name AS product_name,
    p.sku,
    i.quantity,
    i.reorder_threshold,
    s.name AS supplier_name,
    s.contact_email AS supplier_email
FROM
    `inventory` i
JOIN `products` p ON i.product_id = p.id
LEFT JOIN `suppliers` s ON p.supplier_id = s.id
WHERE
    i.quantity < i.reorder_threshold;

-- 4. vw_revenue_by_category: Aggregates total revenue for each product category.
CREATE OR REPLACE VIEW `vw_revenue_by_category` AS
SELECT
    c.id AS category_id,
    c.name AS category_name,
    SUM(oi.quantity * oi.unit_price) AS total_revenue
FROM
    `order_items` oi
JOIN `products` p ON oi.product_id = p.id
JOIN `categories` c ON p.category_id = c.id
GROUP BY
    c.id, c.name
ORDER BY
    total_revenue DESC;

-- 5. vw_supplier_performance: Analyzes supplier performance based on product sales.
CREATE OR REPLACE VIEW `vw_supplier_performance` AS
SELECT
    s.id AS supplier_id,
    s.name AS supplier_name,
    COUNT(DISTINCT p.id) AS num_products,
    SUM(oi.quantity) AS total_units_sold,
    SUM(oi.quantity * oi.unit_price) AS total_revenue
FROM
    `suppliers` s
JOIN `products` p ON s.id = p.supplier_id
JOIN `order_items` oi ON p.id = oi.product_id
GROUP BY
    s.id, s.name
ORDER BY
    total_revenue DESC;
