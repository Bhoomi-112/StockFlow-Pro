from fastapi import Depends, HTTPException, status
from pydantic import BaseModel
from typing import Optional

from .. import database
from ..models.user import User
from ..utils.security import oauth2_scheme, decode_access_token

async def get_current_user(token: str = Depends(oauth2_scheme)) -> User:
    """
    Dependency to get the current user from a JWT token.
    Decodes the token, retrieves the user from the database, and returns the user object.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    payload = decode_access_token(token, credentials_exception)
    
    email: str = payload.get("sub")
    if email is None:
        raise credentials_exception
        
    user_query = "SELECT id, name, email, role, created_at FROM sqlusers WHERE email = %s"
    user_data = database.execute_query(user_query, (email,), fetch='one')

    if user_data is None:
        raise credentials_exception
        
    return User(**user_data)


def require_role(required_role: str):
    """
    Dependency that creates a sub-dependency to check for a specific user role.
    
    :param required_role: The role required to access the endpoint (e.g., 'admin', 'manager').
    """
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        """
        Checks if the current user has the required role.
        Raises an HTTPException if the user does not have the required permissions.
        """
        # Admins have access to everything
        if "admin" == current_user.role:
            return current_user
        # Managers have access to manager and viewer routes
        if "manager" == required_role and "manager" == current_user.role:
            return current_user
        
        if required_role != current_user.role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted. Requires '{required_role}' role.",
            )
        return current_user
    return role_checker
