from fastapi import APIRouter, HTTPException
from typing import List

import database
from models import report as report_model
# from ..utils.dependencies import require_role # Removing role-based security

router = APIRouter(
    prefix="/reports",
    tags=["Reports"],
    # dependencies=[Depends(require_role("manager"))] # Reports are now public
)

@router.get("/dashboard", response_model=report_model.DashboardStats)
def get_dashboard_statistics():
    """
    Get main dashboard KPIs by calling the `sp_get_dashboard_stats` stored procedure.
    """
    try:
        # The procedure returns a list containing a dictionary
        result = database.call_proc('sp_get_dashboard_stats', fetch='one')
        if not result:
            raise HTTPException(status_code=404, detail="No dashboard statistics found.")
        
        # Ensure values are correctly typed for Pydantic, handling None
        stats = {
            "total_products": result.get('total_products', 0),
            "low_stock_count": result.get('low_stock_count', 0),
            "orders_today": result.get('orders_today', 0),
            "revenue_mtd": float(result.get('revenue_mtd', 0) or 0)
        }
        return stats
    except Exception as e:
        # Log the exception for debugging
        print(f"Error in get_dashboard_statistics: {e}")
        raise HTTPException(status_code=500, detail=f"An internal error occurred: {e}")

@router.get("/revenue-by-category", response_model=List[report_model.RevenueByCategory])
def get_revenue_by_category_report():
    """
    Get a report of revenue grouped by category using the `vw_revenue_by_category` view.
    """
    query = "SELECT category_name, total_revenue FROM vw_revenue_by_category"
    data = database.execute_query(query, fetch='all')
    return data if data else []

@router.get("/supplier-performance", response_model=List[dict])
def get_supplier_performance_report():
    """
    Get a report on supplier performance using the `vw_supplier_performance` view.
    """
    query = "SELECT * FROM vw_supplier_performance"
    data = database.execute_query(query, fetch='all')
    return data if data else []

@router.get("/audit-log", response_model=List[dict]) # No longer admin-only
def get_audit_log():
    """
    Get the full audit log.
    """
    query = """
        SELECT 
            a.id,
            a.action,
            a.table_name,
            a.record_id,
            a.timestamp,
            COALESCE(u.name, 'System') AS user_name,
            COALESCE(u.email, 'system@local') AS user_email
        FROM audit_log a
        LEFT JOIN sqlusers u ON a.user_id = u.id
        ORDER BY a.timestamp DESC
    """
    log_entries = database.execute_query(query, fetch='all')
    return log_entries if log_entries else []
