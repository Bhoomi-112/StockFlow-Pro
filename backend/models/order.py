from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class OrderItemBase(BaseModel):
    product_id: int
    quantity: int

class OrderItemCreate(OrderItemBase):
    pass

class OrderItem(OrderItemBase):
    id: int
    order_id: int
    unit_price: float

    class Config:
        orm_mode = True

class OrderBase(BaseModel):
    user_id: int
    status: Optional[str] = 'pending'

class OrderCreate(BaseModel):
    items: List[OrderItemCreate]

class Order(OrderBase):
    id: int
    total_amount: float
    created_at: datetime
    items: List[OrderItem] = []

    class Config:
        orm_mode = True
