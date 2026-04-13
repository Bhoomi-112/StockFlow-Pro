USE ecommerce_inventory;

-- E-Commerce Inventory Management DBMS Project
-- SQL Triggers
-- Defines all triggers for automated actions based on table events.

DELIMITER $$

-- 1. trg_after_order_item_insert: Auto-deducts inventory after a new order item is inserted.
-- This is preferred over doing it in the stored procedure to ensure atomicity per item.
CREATE TRIGGER `trg_after_order_item_insert`
AFTER INSERT ON `order_items`
FOR EACH ROW
BEGIN
    UPDATE `inventory`
    SET `quantity` = `quantity` - NEW.quantity
    WHERE `product_id` = NEW.product_id;
END$$

-- 2. trg_before_inventory_update: Prevents inventory quantity from dropping below zero.
CREATE TRIGGER `trg_before_inventory_update`
BEFORE UPDATE ON `inventory`
FOR EACH ROW
BEGIN
    IF NEW.quantity < 0 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Inventory quantity cannot be negative.';
    END IF;
END$$

-- 3. trg_after_product_delete: Logs the deletion of a product to the audit_log.
-- Note: Assumes a user context is available. In a real app, you'd get user_id from the session.
-- For this project, we might pass it into the DELETE operation context if possible, or leave it NULL.
CREATE TRIGGER `trg_after_product_delete`
AFTER DELETE ON `products`
FOR EACH ROW
BEGIN
    -- The user_id would ideally be set from a session variable.
    -- INSERT INTO `audit_log` (`user_id`, `action`, `table_name`, `record_id`)
    -- VALUES (@session_user_id, 'DELETE', 'products', OLD.id);
    -- For now, we'll insert a generic entry.
    INSERT INTO `audit_log` (`action`, `table_name`, `record_id`)
    VALUES ('DELETE', 'products', OLD.id);
END$$

-- 4. trg_low_stock_flag: This is a conceptual trigger. In MySQL, triggers cannot
-- perform actions that generate a result set or send notifications directly.
-- The logic for identifying low stock is handled by the `vw_low_stock_alerts` view
-- and the `stock_status` column in the `vw_product_stock` view.
-- A real-world implementation might involve an external notification service called from the application layer
-- when an inventory update results in quantity < reorder_threshold.

-- For demonstration, we can create a trigger that logs to the audit table when stock becomes low.
CREATE TRIGGER `trg_after_inventory_update_check_low_stock`
AFTER UPDATE ON `inventory`
FOR EACH ROW
BEGIN
    IF NEW.quantity < NEW.reorder_threshold AND OLD.quantity >= OLD.reorder_threshold THEN
        INSERT INTO `audit_log` (`action`, `table_name`, `record_id`, `user_id`)
        VALUES ('LOW_STOCK_ALERT', 'inventory', NEW.product_id, NULL); -- User ID can be set from session
    END IF;
END$$

DELIMITER ;
