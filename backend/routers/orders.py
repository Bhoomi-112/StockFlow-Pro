from fastapi import APIRouter, HTTPException, status
from typing import List
import json

import database
from models import order as order_model

router = APIRouter(
    prefix="/orders",
    tags=["Orders"],
)

@router.post("/", status_code=status.HTTP_201_CREATED)
def place_new_order(order_data: order_model.OrderCreate):
    """
    Place a new order by calling the `sp_place_order` stored procedure.
    The request body should be a JSON object with an "items" array.
    Example: `{"items": [{"product_id": 1, "quantity": 2}]}`
    """
    # The stored procedure expects a JSON string for the cart.
    cart_json = json.dumps([item.dict() for item in order_data.items])

    try:
        result = database.call_proc(
            'sp_place_order',
            args=[None, cart_json],
            fetch='one'
        )
        if not result or 'order_id' not in result:
            raise HTTPException(status_code=500, detail="Failed to create order.")
        
        return {"message": "Order placed successfully", "order_id": result['order_id']}

    except Exception as e:
        # Catch errors raised from the stored procedure (e.g., insufficient stock)
        # The error message from SIGNAL SQLSTATE is in e.msg
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

@router.get("/", response_model=List[dict])
def get_all_orders():
    """
    Get all orders with total items, ordered by most recent first.
    """
    query = """
        SELECT
            o.id AS order_id,
            COALESCE(u.name, 'System') AS customer_name,
            o.status,
            o.total_amount,
            o.created_at AS order_date,
            COALESCE(COUNT(oi.id), 0) AS item_count
        FROM orders o
        LEFT JOIN sqlusers u ON o.user_id = u.id
        LEFT JOIN order_items oi ON oi.order_id = o.id
        GROUP BY o.id, u.name, o.status, o.total_amount, o.created_at
        ORDER BY o.created_at DESC
    """
    orders = database.execute_query(query, fetch='all')
    return orders if orders else []

@router.get("/{order_id}", response_model=dict)
def get_order_by_id(order_id: int):
    """
    Get a single order with its items.
    """
    header = database.execute_query(
        """
        SELECT
            o.id AS order_id,
            COALESCE(u.name, 'System') AS customer_name,
            o.status,
            o.total_amount,
            o.created_at AS order_date
        FROM orders o
        LEFT JOIN sqlusers u ON o.user_id = u.id
        WHERE o.id = %s
        """,
        (order_id,),
        fetch='one'
    )

    if not header:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    items = database.execute_query(
        """
        SELECT oi.id AS item_id, oi.product_id, p.name AS product_name, oi.quantity, oi.unit_price
        FROM order_items oi
        LEFT JOIN products p ON p.id = oi.product_id
        WHERE oi.order_id = %s
        ORDER BY oi.id ASC
        """,
        (order_id,),
        fetch='all'
    )

    header['items'] = items if items else []
    return header

@router.put("/{order_id}/cancel", status_code=status.HTTP_200_OK)
def cancel_an_order(order_id: int):
    """
    Cancel an order by calling the `sp_cancel_order` stored procedure.
    (Requires 'manager' or 'admin' role)
    """
    try:
        database.call_proc(
            'sp_cancel_order',
            args=[order_id, None]
        )
        return {"message": "Order cancelled successfully", "detail": "Transaction rolled back"}
    except Exception as e:
        # Catch errors from the stored procedure (e.g., order already shipped)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
