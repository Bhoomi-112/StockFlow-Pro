from fastapi import APIRouter, HTTPException, status
from typing import List

import database
from models import inventory as inventory_model

router = APIRouter(
    prefix="/inventory",
    tags=["Inventory"]
)

@router.get("/", response_model=List[dict])
def get_inventory_status():
    """
    Get the full inventory list from the `vw_product_stock` view.
    (Requires 'manager' or 'admin' role)
    """
    query = "SELECT * FROM vw_product_stock ORDER BY quantity ASC"
    inventory = database.execute_query(query, fetch='all')
    return inventory if inventory else []

@router.get("/low-stock", response_model=List[dict])
def get_low_stock_items():
    """
    Get a list of products with low stock using the `vw_low_stock_alerts` view.
    (Requires 'manager' or 'admin' role)
    """
    query = "SELECT * FROM vw_low_stock_alerts"
    low_stock_items = database.execute_query(query, fetch='all')
    return low_stock_items if low_stock_items else []

@router.post("/restock", status_code=status.HTTP_200_OK)
def restock_product_item(
    restock_data: inventory_model.RestockRequest
):
    """
    Restock a product by calling the `sp_restock_product` stored procedure.
    (Requires 'manager' or 'admin' role)
    """
    if restock_data.quantity <= 0:
        raise HTTPException(status_code=400, detail="Restock quantity must be positive.")

    try:
        database.call_proc(
            'sp_restock_product',
            args=[restock_data.product_id, restock_data.quantity, None]
        )
        
        # Fetch the updated inventory item to return it
        updated_item = database.execute_query(
            "SELECT * FROM vw_product_stock WHERE product_id = %s",
            (restock_data.product_id,),
            fetch='one'
        )
        if not updated_item:
            raise HTTPException(status_code=404, detail="Product not found after restock.")

        return {"message": "Product restocked successfully", "item": updated_item}

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

@router.put("/{product_id}/threshold", response_model=inventory_model.Inventory)
def update_reorder_threshold(product_id: int, threshold: int):
    """
    Update the reorder threshold for a specific product in the inventory.
    (Requires 'manager' or 'admin' role)
    """
    if threshold < 0:
        raise HTTPException(status_code=400, detail="Threshold cannot be negative.")

    query = "UPDATE inventory SET reorder_threshold = %s WHERE product_id = %s"
    rowcount = database.execute_query(query, (threshold, product_id))

    if rowcount == 0:
        raise HTTPException(status_code=404, detail="Inventory item for the given product not found.")

    updated_inventory_item = database.execute_query(
        "SELECT * FROM inventory WHERE product_id = %s",
        (product_id,),
        fetch='one'
    )
    return updated_inventory_item
