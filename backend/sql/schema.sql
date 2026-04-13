USE ecommerce_inventory;

-- E-Commerce Inventory Management DBMS Project
-- Schema Definition Language (DDL)
-- Defines all tables, constraints, and indexes.

-- Drop existing tables to ensure a clean slate
DROP TABLE IF EXISTS `order_items`;
DROP TABLE IF EXISTS `orders`;
DROP TABLE IF EXISTS `inventory`;
DROP TABLE IF EXISTS `products`;
DROP TABLE IF EXISTS `suppliers`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `audit_log`;
DROP TABLE IF EXISTS `sqlusers`;

-- User management table with role-based access control
CREATE TABLE `sqlusers` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NOT NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('admin', 'manager', 'viewer') NOT NULL DEFAULT 'viewer',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product categories
CREATE TABLE `categories` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL UNIQUE,
    `description` TEXT
);

-- Product suppliers
CREATE TABLE `suppliers` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL,
    `contact_email` VARCHAR(255) UNIQUE,
    `phone` VARCHAR(50),
    `country` VARCHAR(100)
);

-- Products table with foreign keys to categories and suppliers
CREATE TABLE `products` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(255) NOT NULL,
    `sku` VARCHAR(100) NOT NULL UNIQUE,
    `category_id` INT,
    `supplier_id` INT,
    `price` DECIMAL(10, 2) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE SET NULL,
    FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON DELETE SET NULL
);
-- Add full-text index for searching
ALTER TABLE `products` ADD FULLTEXT(`name`, `sku`);


-- Inventory tracking for each product
CREATE TABLE `inventory` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` INT NOT NULL UNIQUE,
    `quantity` INT NOT NULL DEFAULT 0,
    `warehouse_location` VARCHAR(255),
    `last_updated` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE
);

-- Orders table
CREATE TABLE `orders` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT,
    `status` ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending',
    `total_amount` DECIMAL(10, 2) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `sqlusers`(`id`) ON DELETE SET NULL
);

-- Order items linking products to orders
CREATE TABLE `order_items` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_id` INT NOT NULL,
    `product_id` INT,
    `quantity` INT NOT NULL,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE SET NULL
);

-- Audit log for tracking important database events
CREATE TABLE `audit_log` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT,
    `action` VARCHAR(255) NOT NULL,
    `table_name` VARCHAR(255) NOT NULL,
    `record_id` INT,
    `timestamp` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `sqlusers`(`id`) ON DELETE SET NULL
);

-- Indexes for performance optimization
CREATE INDEX `idx_products_category_id` ON `products`(`category_id`);
CREATE INDEX `idx_products_supplier_id` ON `products`(`supplier_id`);
CREATE INDEX `idx_orders_user_id` ON `orders`(`user_id`);
CREATE INDEX `idx_order_items_product_id` ON `order_items`(`product_id`);
CREATE INDEX `idx_audit_log_user_action` ON `audit_log`(`user_id`, `action`);

-- Add a reorder_threshold column to inventory for low stock alerts
ALTER TABLE `inventory` ADD COLUMN `reorder_threshold` INT NOT NULL DEFAULT 10;
