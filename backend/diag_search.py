
from sqlmodel import Session, select, func
from database import engine
from models import Laborer, LaborerStatus

with Session(engine) as session:
    search = "Long"
    search_filter = (
        Laborer.name.contains(search) | 
        Laborer.skills.contains(search) | 
        Laborer.address.contains(search) |
        Laborer.phone.contains(search)
    )
    
    query = select(Laborer).where(search_filter)
    count_query = select(func.count()).select_from(Laborer).where(search_filter)
    
    total = session.exec(count_query).one()
    results = session.exec(query).all()
    
    print(f"Search: {search}")
    print(f"Total: {total}")
    for l in results:
        print(f" - {l.name}")

    print("\nCase-insensitive test (Lower):")
    search_lower = search.lower()
    search_filter_ci = (
        func.lower(Laborer.name).contains(search_lower) | 
        func.lower(Laborer.skills).contains(search_lower) | 
        func.lower(Laborer.address).contains(search_lower)
    )
    total_ci = session.exec(select(func.count()).select_from(Laborer).where(search_filter_ci)).one()
    print(f"Total (CI): {total_ci}")
