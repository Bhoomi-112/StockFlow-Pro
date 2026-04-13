USE ecommerce_inventory;

-- E-Commerce Inventory Management DBMS Project
-- Stored Procedures
-- Defines all stored procedures for complex business logic and transactional operations.

DROP PROCEDURE IF EXISTS `sp_place_order`;
DROP PROCEDURE IF EXISTS `sp_restock_product`;
DROP PROCEDURE IF EXISTS `sp_get_dashboard_stats`;
DROP PROCEDURE IF EXISTS `sp_cancel_order`;
DROP PROCEDURE IF EXISTS `sp_search_products`;

DELIMITER $$

-- 1. sp_place_order: Places a new order in a single transaction.
-- Validates stock, inserts order and items, and deducts inventory.
CREATE PROCEDURE `sp_place_order`(
    IN p_user_id INT,
    IN p_cart_json JSON
)
BEGIN
    DECLARE total_order_amount DECIMAL(10, 2) DEFAULT 0;
    DECLARE new_order_id INT;
    DECLARE product_id INT;
    DECLARE quantity INT;
    DECLARE unit_price DECIMAL(10, 2);
    DECLARE current_stock INT;
    DECLARE i INT DEFAULT 0;
    DECLARE num_items INT;
    DECLARE insufficient_stock_products TEXT;
    DECLARE error_message TEXT;

    -- Start transaction
    START TRANSACTION;

    -- Create a temporary table to hold cart items
    CREATE TEMPORARY TABLE IF NOT EXISTS temp_cart (
        product_id INT,
        quantity INT
    );

    -- Parse JSON cart data and insert into temporary table
    SET i = 0;
    SET num_items = JSON_LENGTH(p_cart_json);
    WHILE i < num_items DO
        INSERT INTO temp_cart (product_id, quantity)
        SELECT
            JSON_UNQUOTE(JSON_EXTRACT(p_cart_json, CONCAT('$[', i, '].product_id'))),
            JSON_UNQUOTE(JSON_EXTRACT(p_cart_json, CONCAT('$[', i, '].quantity')));
        SET i = i + 1;
    END WHILE;

    -- Calculate total order amount and check stock
    SELECT SUM(p.price * tc.quantity),
           GROUP_CONCAT(CASE WHEN i.quantity < tc.quantity THEN p.name ELSE NULL END)
    INTO total_order_amount, insufficient_stock_products
    FROM temp_cart tc
    JOIN products p ON tc.product_id = p.id
    JOIN inventory i ON tc.product_id = i.product_id;

    -- If any product has insufficient stock, rollback
    IF insufficient_stock_products IS NOT NULL THEN
        SET error_message = CONCAT('Insufficient stock for products: ', insufficient_stock_products);
        ROLLBACK;
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = error_message;
    ELSE
        -- Insert the order
        INSERT INTO `orders` (`user_id`, `total_amount`, `status`)
        VALUES (p_user_id, total_order_amount, 'processing');
        SET new_order_id = LAST_INSERT_ID();

        -- Insert order items
        INSERT INTO `order_items` (`order_id`, `product_id`, `quantity`, `unit_price`)
        SELECT new_order_id, tc.product_id, tc.quantity, p.price
        FROM temp_cart tc
        JOIN products p ON tc.product_id = p.id;

        -- The inventory update is handled by the trg_after_order_item_insert trigger.

        -- Commit the transaction
        COMMIT;

        -- Return the new order ID
        SELECT new_order_id AS order_id;
    END IF;

    -- Drop the temporary table
    DROP TEMPORARY TABLE temp_cart;
END$$

-- 2. sp_restock_product: Adds stock for a given product and logs the action.
CREATE PROCEDURE `sp_restock_product`(
    IN p_product_id INT,
    IN p_quantity INT,
    IN p_user_id INT
)
BEGIN
    -- Update inventory quantity
    UPDATE `inventory`
    SET `quantity` = `quantity` + p_quantity
    WHERE `product_id` = p_product_id;

    -- Log the restock event
    INSERT INTO `audit_log` (`user_id`, `action`, `table_name`, `record_id`)
    VALUES (p_user_id, CONCAT('RESTOCK: Added ', p_quantity, ' units'), 'inventory', p_product_id);
END$$

-- 3. sp_get_dashboard_stats: Returns key performance indicators for the dashboard.
CREATE PROCEDURE `sp_get_dashboard_stats`()
BEGIN
    SELECT
        (SELECT COUNT(*) FROM `products`) AS total_products,
        (SELECT COUNT(*) FROM `vw_low_stock_alerts`) AS low_stock_count,
        (SELECT COUNT(*) FROM `orders` WHERE DATE(`created_at`) = CURDATE()) AS orders_today,
        (SELECT SUM(`total_amount`) FROM `orders` WHERE MONTH(`created_at`) = MONTH(CURDATE()) AND YEAR(`created_at`) = YEAR(CURDATE())) AS revenue_mtd;
END$$

-- 4. sp_cancel_order: Cancels an order and reverses inventory changes.
CREATE PROCEDURE `sp_cancel_order`(
    IN p_order_id INT,
    IN p_user_id INT
)
BEGIN
    DECLARE current_status ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled');
    DECLARE error_message TEXT;

    START TRANSACTION;

    -- Check order status
    SELECT `status` INTO current_status FROM `orders` WHERE `id` = p_order_id;

    IF current_status = 'cancelled' OR current_status = 'shipped' OR current_status = 'delivered' THEN
        SET error_message = 'Order cannot be cancelled.';
        ROLLBACK;
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = error_message;
    ELSE
        -- Update order status to 'cancelled'
        UPDATE `orders` SET `status` = 'cancelled' WHERE `id` = p_order_id;

        -- Restore inventory for each item in the order
        UPDATE `inventory` i
        JOIN `order_items` oi ON i.product_id = oi.product_id
        SET i.quantity = i.quantity + oi.quantity
        WHERE oi.order_id = p_order_id;

        -- Log the cancellation
        INSERT INTO `audit_log` (`user_id`, `action`, `table_name`, `record_id`)
        VALUES (p_user_id, 'CANCEL_ORDER', 'orders', p_order_id);

        COMMIT;
    END IF;
END$$

-- 5. sp_search_products: Searches products by keyword and/or category.
CREATE PROCEDURE `sp_search_products`(
    IN p_keyword VARCHAR(255),
    IN p_category_id INT
)
BEGIN
    SELECT * FROM `vw_product_stock`
    WHERE
        (p_keyword IS NULL OR MATCH(product_name, sku) AGAINST(p_keyword IN BOOLEAN MODE))
        AND
        (p_category_id IS NULL OR category_id = p_category_id);
END$$

DELIMITER ;
