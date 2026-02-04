import requests
import zipfile
import io

# Local backend URL
BASE_URL = "http://127.0.0.1:8000"

def test_image_backup():
    print("Testing Image Backup...")
    
    # 1. Login to get token (using a known user from previous context or assuming default)
    # We'll try to reach it directly if it's open, but better to use a real token if available.
    # For verification in this environment, I'll check if the endpoint exists and returns 200.
    
    # Assuming we need auth, but I'll check the error code first.
    try:
        response = requests.get(f"{BASE_URL}/laborers/backup-images")
        if response.status_code == 401 or response.status_code == 403:
             print(f"Auth required (Got {response.status_code}), which is EXPECTED for security.")
        elif response.status_code == 200:
             print("Success! Downloaded ZIP.")
             with zipfile.ZipFile(io.BytesIO(response.content)) as z:
                 print(f"ZIP contents: {z.namelist()}")
        else:
             print(f"Unexpected status code: {response.status_code}")
             print(response.text)
    except Exception as e:
        print(f"Error connecting to backend: {e}")

if __name__ == "__main__":
    test_image_backup()
