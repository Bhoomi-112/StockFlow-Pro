from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class InventoryBase(BaseModel):
    product_id: int
    quantity: int
    warehouse_location: Optional[str] = None
    reorder_threshold: Optional[int] = 10

class InventoryCreate(InventoryBase):
    pass

class Inventory(InventoryBase):
    id: int
    last_updated: datetime

    class Config:
        orm_mode = True

class RestockRequest(BaseModel):
    product_id: int
    quantity: int
