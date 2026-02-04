import requests

def test_export():
    url = "http://127.0.0.1:8000/customers/export"
    print(f"Testing {url}...")
    try:
        # We don't have a token here easily, but the 422 happened BEFORE token check if it matched the wrong route.
        # Actually, get_current_user also returns 401 if missing.
        # But if it matched /{customer_id}, it would try to parse "export" as int and fail with 422 BEFORE the dependency.
        # Wait, dependencies run first. 
        # Actually, path validation happens before dependency execution in some cases.
        
        response = requests.get(url)
        print(f"Status: {response.status_code}")
        print(f"Headers: {response.headers}")
        if response.status_code == 422:
            print(f"Detail: {response.json()}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_export()
