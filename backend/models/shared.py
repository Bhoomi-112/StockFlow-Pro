from pydantic import BaseModel

class Category(BaseModel):
    id: int
    name: str
    description: str | None = None

    class Config:
        orm_mode = True

class Supplier(BaseModel):
    id: int
    name: str
    contact_email: str | None = None
    phone: str | None = None
    country: str | None = None

    class Config:
        orm_mode = True
