from fastapi import APIRouter, HTTPException, status
from typing import List, Optional

import database
from models import product as product_model

router = APIRouter(
    prefix="/products",
    tags=["Products"],
)

@router.get("/", response_model=List[dict])
def get_all_products(
    keyword: Optional[str] = None,
    category_id: Optional[int] = None
):
    """
    Get a list of all products, using the `vw_product_stock` view.
    Allows searching by keyword and filtering by category.
    """
    if keyword or category_id:
        # Use the stored procedure for searching
        try:
            results = database.call_proc(
                'sp_search_products',
                args=[keyword, category_id],
                fetch='all'
            )
            return results if results else []
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))
    else:
        # Fetch all products from the view
        query = "SELECT * FROM vw_product_stock"
        products = database.execute_query(query, fetch='all')
        return products if products else []

@router.get("/categories", response_model=List[dict])
def get_product_categories():
    """
    Get category options for product create/edit forms.
    """
    query = "SELECT id, name FROM categories ORDER BY name ASC"
    categories = database.execute_query(query, fetch='all')
    return categories if categories else []

@router.get("/suppliers", response_model=List[dict])
def get_product_suppliers():
    """
    Get supplier options for product create/edit forms.
    """
    query = "SELECT id, name FROM suppliers ORDER BY name ASC"
    suppliers = database.execute_query(query, fetch='all')
    return suppliers if suppliers else []

@router.get("/{product_id}", response_model=dict)
def get_product_by_id(product_id: int):
    """
    Get a single product by its ID from the `vw_product_stock` view.
    """
    query = "SELECT * FROM vw_product_stock WHERE product_id = %s"
    product = database.execute_query(query, (product_id,), fetch='one')
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return product

@router.post("/", response_model=product_model.Product, status_code=status.HTTP_201_CREATED)
def create_new_product(product: product_model.ProductCreate):
    """
    Create a new product. (Requires 'manager' or 'admin' role)
    This also creates an initial entry in the inventory table.
    """
    # Check for duplicate SKU
    if database.execute_query("SELECT id FROM products WHERE sku = %s", (product.sku,), fetch='one'):
        raise HTTPException(status_code=400, detail="Product with this SKU already exists.")

    # Insert into products table
    prod_query = "INSERT INTO products (name, sku, price, category_id, supplier_id) VALUES (%s, %s, %s, %s, %s)"
    database.execute_query(prod_query, (product.name, product.sku, product.price, product.category_id, product.supplier_id))
    
    # Resolve the newly inserted product by SKU.
    # LAST_INSERT_ID() can be unreliable with pooled connections when a different
    # connection is used for the follow-up query.
    inserted_product = database.execute_query(
        "SELECT id, name, sku, price, category_id, supplier_id, created_at FROM products WHERE sku = %s ORDER BY id DESC LIMIT 1",
        (product.sku,),
        fetch='one'
    )
    if not inserted_product:
        raise HTTPException(status_code=500, detail="Product was inserted but could not be read back.")

    new_product_id = inserted_product['id']

    # Create initial inventory record
    inv_query = "INSERT INTO inventory (product_id, quantity) VALUES (%s, 0)"
    database.execute_query(inv_query, (new_product_id,))

    # Return the product row in the response shape expected by Product model.
    return inserted_product

@router.put("/{product_id}", response_model=product_model.Product)
def update_existing_product(product_id: int, product: product_model.ProductCreate):
    """
    Update an existing product. (Requires 'manager' or 'admin' role)
    """
    # Check if product exists
    if not database.execute_query("SELECT id FROM products WHERE id = %s", (product_id,), fetch='one'):
        raise HTTPException(status_code=404, detail="Product not found.")

    query = """
        UPDATE products
        SET name = %s, sku = %s, price = %s, category_id = %s, supplier_id = %s
        WHERE id = %s
    """
    params = (product.name, product.sku, product.price, product.category_id, product.supplier_id, product_id)
    database.execute_query(query, params)

    updated_product = database.execute_query("SELECT * FROM products WHERE id = %s", (product_id,), fetch='one')
    return updated_product

@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product_by_id(product_id: int):
    """
    Delete a product. (Requires 'admin' role)
    The `trg_after_product_delete` trigger will log this event.
    """
    # Check if product exists
    if not database.execute_query("SELECT id FROM products WHERE id = %s", (product_id,), fetch='one'):
        raise HTTPException(status_code=404, detail="Product not found.")
        
    database.execute_query("DELETE FROM products WHERE id = %s", (product_id,))
    return
