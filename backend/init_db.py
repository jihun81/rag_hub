from backend.db.database import SessionLocal, create_tables
from backend.models.document import User
from backend.core.security import get_password_hash

def init_admin():
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.username == "admin").first()
        if not admin:
            admin_user = User(
                username="admin",
                hashed_password=get_password_hash("admin123!"),
                name="System Admin",
                company_code="CO001",
                department="IT",
                role="admin"
            )
            db.add(admin_user)
            db.commit()
            print("Default admin user created: admin / admin123!")
        else:
            print("Admin user already exists.")
    finally:
        db.close()

if __name__ == "__main__":
    create_tables()
    init_admin()
