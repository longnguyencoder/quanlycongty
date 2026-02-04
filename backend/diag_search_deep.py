
from sqlmodel import Session, select, func
from database import engine
from models import Laborer

with Session(engine) as session:
    search_term = "diệp"
    s = search_term.lower()
    
    # We want to see EXACTLY what matches
    for l in session.exec(select(Laborer)).all():
        matches = []
        if s in l.name.lower(): matches.append("name")
        if l.skills and s in l.skills.lower(): matches.append("skills")
        if l.address and s in l.address.lower(): matches.append("address")
        if l.phone and s in l.phone: matches.append("phone")
        
        if matches:
            print(f"MATCH FOUND: {l.name} (Matched in: {', '.join(matches)})")
            print(f" - Skills: {l.skills}")
            print(f" - Address: {l.address}")
            print(f" - Phone: {l.phone}")

    print("\nExecuting actual SQL query via SQLAlchemy:")
    search_filter = (
        func.lower(Laborer.name).contains(s) | 
        func.lower(Laborer.skills).contains(s) | 
        func.lower(Laborer.address).contains(s)
    )
    query = select(Laborer).where(search_filter)
    results = session.exec(query).all()
    print(f"SQL results count: {len(results)}")
    for l in results:
        print(f" - {l.name}")
