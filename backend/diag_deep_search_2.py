
from sqlmodel import Session, select
from database import engine
from models import Laborer

with Session(engine) as session:
    search_term = "diệp"
    s = search_term.lower()
    
    print(f"Deep check for '{search_term}':")
    for l in session.exec(select(Laborer)).all():
        for attr, value in l.__dict__.items():
            if value and isinstance(value, str) and s in value.lower():
                print(f"MATCH FOUND: {l.name} - Field: {attr} - Value: '{value}'")
