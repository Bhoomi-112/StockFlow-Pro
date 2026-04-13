import mysql.connector
from mysql.connector import pooling
import os
from dotenv import load_dotenv
from pathlib import Path

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent
dotenv_path = BASE_DIR / '.env'
load_dotenv(dotenv_path=dotenv_path)

# --- Database Configuration ---
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD")
DB_NAME = os.getenv("DB_NAME")

try:
    # --- Connection Pooling ---
    # Create a connection pool instead of individual connections for better performance.
    db_pool = pooling.MySQLConnectionPool(
        pool_name="web_pool",
        pool_size=5,  # Number of connections to keep open in the pool
        pool_reset_session=True,
        host=DB_HOST,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME
    )
    print("MySQL Connection Pool created successfully.")

except mysql.connector.Error as err:
    print(f"Error creating connection pool: {err}")
    # In a real app, you might want to exit or handle this more gracefully.
    exit()

def get_db_connection():
    """
    Get a connection from the pool.
    This function should be used as a dependency in FastAPI routes.
    """
    try:
        connection = db_pool.get_connection()
        if connection.is_connected():
            return connection
    except mysql.connector.Error as err:
        print(f"Error getting connection from pool: {err}")
        return None # Or raise an HTTPException in a web context

def execute_query(query: str, params: tuple = None, fetch: str = None):
    """
    Execute a SQL query with optional parameters and fetch results.
    
    :param query: The SQL query to execute.
    :param params: A tuple of parameters to bind to the query.
    :param fetch: Type of fetch ('one', 'all', None).
    :return: The result of the query or row count for mutations.
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        if connection:
            # Using a dictionary cursor to get results as dictionaries
            cursor = connection.cursor(dictionary=True)
            cursor.execute(query, params)

            if query.strip().upper().startswith(('INSERT', 'UPDATE', 'DELETE')):
                connection.commit()
                return cursor.rowcount
            
            if fetch == 'one':
                return cursor.fetchone()
            elif fetch == 'all':
                return cursor.fetchall()
            else:
                # For statements that don't return rows (like CREATE, or if fetch is not needed)
                return None
    except mysql.connector.Error as err:
        print(f"Database Error: {err}")
        # In a real app, you would log this error.
        # For transactions, you might want to rollback here if the connection is still alive.
        return None
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close() # Returns the connection to the pool

def call_proc(proc_name: str, args: list = [], fetch: str = None):
    """
    Calls a stored procedure with the given arguments.

    :param proc_name: The name of the stored procedure.
    :param args: A list of arguments for the procedure.
    :param fetch: Type of fetch ('one', 'all', None) for procedures that return result sets.
    :return: The result of the procedure.
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        if connection:
            cursor = connection.cursor(dictionary=True)
            cursor.callproc(proc_name, args)
            
            # Stored procedures can return multiple result sets.
            # This implementation handles the first one.
            results = []
            for result in cursor.stored_results():
                if fetch == 'one':
                    results.append(result.fetchone())
                elif fetch == 'all':
                    results.append(result.fetchall())

            connection.commit()

            if fetch:
                return results[0] if results else None
            
            # For procedures that don't return data, we can return a success indicator
            return {"status": "success"}

    except mysql.connector.Error as err:
        print(f"Error calling stored procedure '{proc_name}': {err}")
        # Raise the error to be handled by the FastAPI error handling middleware
        raise err
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()

# Example of how to create the database if it doesn't exist
def setup_database():
    """
    Connects to MySQL server and creates the database if it doesn't exist.
    """
    try:
        # Connect without specifying a database first
        conn = mysql.connector.connect(
            host=DB_HOST,
            user=DB_USER,
            password=DB_PASSWORD
        )
        cursor = conn.cursor()
        cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{DB_NAME}` DEFAULT CHARACTER SET 'utf8mb4'")
        print(f"Database '{DB_NAME}' is ready.")
        cursor.close()
        conn.close()
    except mysql.connector.Error as err:
        print(f"Failed to create database: {err}")
        exit()

if __name__ == '__main__':
    # This block can be used to initialize the database and run initial setup.
    print("Setting up database...")
    setup_database()
    
    # You could also run your schema, views, etc. here for initialization
    # For example:
    # with open('sql/schema.sql', 'r') as f:
    #     schema_sql = f.read()
    #     # You'd need a way to execute multi-statement SQL scripts
    #     print("Applying schema...")
    #     # The mysql-connector-python doesn't support multi-statement queries directly
    #     # in a single execute call. You would need to split them.
    
    print("Database setup complete. You may need to manually run your SQL scripts.")
