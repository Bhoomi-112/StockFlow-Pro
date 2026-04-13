from fastapi import APIRouter, HTTPException, status
from typing import List

import database
from models import user as user_model
from pydantic import BaseModel, EmailStr

router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


class UserCreatePayload(BaseModel):
    name: str
    email: EmailStr
    role: str = 'viewer'

@router.get("/", response_model=List[user_model.User])
def get_all_users():
    """
    Get a list of all users.
    """
    query = "SELECT id, name, email, role, created_at FROM sqlusers"
    users = database.execute_query(query, fetch='all')
    return users if users else []

@router.post("/", response_model=user_model.User, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreatePayload):
    """
    Create a demo user from the UI.
    """
    allowed_roles = ['admin', 'manager', 'viewer']
    if payload.role not in allowed_roles:
        raise HTTPException(status_code=400, detail="Invalid role specified.")

    if database.execute_query("SELECT id FROM sqlusers WHERE email = %s", (payload.email,), fetch='one'):
        raise HTTPException(status_code=400, detail="User with this email already exists.")

    query = "INSERT INTO sqlusers (name, email, password_hash, role) VALUES (%s, %s, %s, %s)"
    database.execute_query(query, (payload.name, payload.email, 'seeded_hash_ui', payload.role))

    created_user = database.execute_query(
        "SELECT id, name, email, role, created_at FROM sqlusers WHERE email = %s",
        (payload.email,),
        fetch='one'
    )
    return created_user

@router.put("/{user_id}", response_model=user_model.User)
def update_user(user_id: int, payload: UserCreatePayload):
    """
    Update a user's profile fields and role.
    """
    allowed_roles = ['admin', 'manager', 'viewer']
    if payload.role not in allowed_roles:
        raise HTTPException(status_code=400, detail="Invalid role specified.")

    existing_user = database.execute_query(
        "SELECT id FROM sqlusers WHERE id = %s",
        (user_id,),
        fetch='one'
    )
    if not existing_user:
        raise HTTPException(status_code=404, detail="User not found.")

    duplicate_email = database.execute_query(
        "SELECT id FROM sqlusers WHERE email = %s AND id <> %s",
        (payload.email, user_id),
        fetch='one'
    )
    if duplicate_email:
        raise HTTPException(status_code=400, detail="User with this email already exists.")

    query = "UPDATE sqlusers SET name = %s, email = %s, role = %s WHERE id = %s"
    database.execute_query(query, (payload.name, payload.email, payload.role, user_id))

    updated_user = database.execute_query(
        "SELECT id, name, email, role, created_at FROM sqlusers WHERE id = %s",
        (user_id,),
        fetch='one'
    )
    return updated_user

@router.put("/{user_id}/role", response_model=user_model.User)
def update_user_role(user_id: int, role: str):
    """
    Update a user's role.
    """
    allowed_roles = ['admin', 'manager', 'viewer']
    if role not in allowed_roles:
        raise HTTPException(status_code=400, detail="Invalid role specified.")

    # Prevent admin from accidentally demoting the last admin
    if role != 'admin':
        admin_count_query = "SELECT COUNT(*) as count FROM sqlusers WHERE role = 'admin'"
        admin_count = database.execute_query(admin_count_query, fetch='one')['count']
        
        user_to_update_query = "SELECT role FROM sqlusers WHERE id = %s"
        user_to_update = database.execute_query(user_to_update_query, (user_id,), fetch='one')

        if admin_count == 1 and user_to_update and user_to_update['role'] == 'admin':
            raise HTTPException(status_code=400, detail="Cannot demote the last admin.")

    query = "UPDATE sqlusers SET role = %s WHERE id = %s"
    rowcount = database.execute_query(query, (role, user_id))

    if rowcount == 0:
        raise HTTPException(status_code=404, detail="User not found.")

    updated_user_query = "SELECT id, name, email, role, created_at FROM sqlusers WHERE id = %s"
    updated_user = database.execute_query(updated_user_query, (user_id,), fetch='one')
    
    return updated_user

@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int):
    """
    Delete a user.
    """
    user_to_delete_query = "SELECT role FROM sqlusers WHERE id = %s"
    user_to_delete = database.execute_query(user_to_delete_query, (user_id,), fetch='one')

    if not user_to_delete:
        raise HTTPException(status_code=404, detail="User not found.")

    delete_query = "DELETE FROM sqlusers WHERE id = %s"
    database.execute_query(delete_query, (user_id,))
    
    return
