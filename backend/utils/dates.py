from datetime import datetime
from typing import Union, Optional

def format_date_vn(d: Union[datetime, str, None]) -> str:
    """
    Safely format a datetime or string to dd/mm/yyyy format.
    Aggressively strips time components.
    """
    if not d:
        return ""
    
    # If it's a datetime object
    if isinstance(d, datetime):
        return d.strftime('%d/%m/%Y')
    
    # If it's a string
    d_str = str(d).strip()
    if not d_str or d_str.lower() in ["none", "nan", "null", "undefined"]:
        return ""
        
    # Remove any time part if present (usually starts with a space or T)
    for separator in [" ", "T"]:
        if separator in d_str:
            d_str = d_str.split(separator)[0]
            
    # If it already looks like dd/mm/yyyy
    if "/" in d_str and len(d_str.split("/")) == 3:
        parts = d_str.split("/")
        if len(parts[0]) <= 2 and len(parts[2]) == 4:
            return d_str
            
    # Try to parse ISO format (YYYY-MM-DD)
    try:
        if "-" in d_str:
            parts = d_str.split("-")
            if len(parts) == 3 and len(parts[0]) == 4: # YYYY-MM-DD
                return f"{parts[2]}/{parts[1]}/{parts[0]}"
            
        dt = datetime.fromisoformat(d_str.replace("Z", "+00:00"))
        return dt.strftime('%d/%m/%Y')
    except:
        pass
        
    return d_str

def get_date_parts(d: Union[datetime, str, None]):
    """Returns (day, month, year, year_short) as strings, stripping time."""
    if not d:
        return "", "", "", ""
        
    # If it's a datetime object
    if isinstance(d, datetime):
        return str(d.day), str(d.month), str(d.year), str(d.year)[-2:]
        
    # If it's a string, format it first to be sure
    formatted = format_date_vn(d)
    if not formatted or "/" not in formatted:
        return "", "", "", ""
        
    parts = formatted.split("/")
    if len(parts) == 3:
        # Expected dd/mm/yyyy
        d_val, m_val, y_val = parts
        return str(int(d_val)), str(int(m_val)), str(int(y_val)), y_val[-2:]
        
    return "", "", "", ""
