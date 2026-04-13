from pydantic import BaseModel
from typing import List

class DashboardStats(BaseModel):
    total_products: int
    low_stock_count: int
    orders_today: int
    revenue_mtd: float

class RevenueByCategory(BaseModel):
    category_name: str
    total_revenue: float

class Report(BaseModel):
    dashboard_stats: DashboardStats
    revenue_by_category: List[RevenueByCategory]
