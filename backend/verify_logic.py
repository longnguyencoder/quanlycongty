import requests
import sys

BASE_URL = "http://localhost:8000"

import time

def test_logic():
    # 1. Register/Login
    timestamp = int(time.time())
    email = f"testuser_{timestamp}@example.com"
    password = "password123"
    
    # Try register
    print(f"Registering {email}...")
    try:
        reg_resp = requests.post(f"{BASE_URL}/users/?password={password}", json={
            "email": email,
            "full_name": "Test Logic User",
            "phone": f"0{timestamp}",
            "role": "user"
        }, timeout=5)
        if reg_resp.status_code != 200:
            print(f"Registration Error: {reg_resp.text}")
    except Exception as e:
        print(f"Registration Exception: {e}")

    # Login (Try new JSON endpoint first)
    print("Testing /login endpoint...")
    resp = requests.post(f"{BASE_URL}/login", json={"email": email, "password": password})
    
    if resp.status_code != 200:
        print(f"Login failed: {resp.text}")
        sys.exit(1)
        
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("Login success")

    # 2. Create Laborer
    laborer_data = {
        "name": "Test Laborer",
        "phone": "0999999999",
        "address": "Test Address",
        "gender": "Female",
        "status": "available"
    }
    resp = requests.post(f"{BASE_URL}/laborers/", json=laborer_data, headers=headers)
    laborer = resp.json()
    laborer_id = laborer["id"]
    print(f"Created Laborer {laborer_id} with status: {laborer['status']}")
    
    # 3. Create Customer
    customer_data = {
        "name": "Test Customer",
        "phone": "0888888888",
        "address": "Customer Address"
    }
    resp = requests.post(f"{BASE_URL}/customers/", json=customer_data, headers=headers)
    customer = resp.json()
    customer_id = customer["id"]
    print(f"Created Customer {customer_id}")

    # 4. Create Contract (Should succeed)
    contract_data = {
        "laborer_id": laborer_id,
        "customer_id": customer_id,
        "start_date": "2024-01-01T00:00:00",
        "value": 100.0
    }
    resp = requests.post(f"{BASE_URL}/contracts/", json=contract_data, headers=headers)
    if resp.status_code == 200:
        contract_id = resp.json()["id"]
        print(f"Created Contract {contract_id}. Checking Laborer status...")
    else:
        print(f"Failed to create contract: {resp.text}")
        sys.exit(1)

    # Check Laborer Status (Should be working)
    resp = requests.get(f"{BASE_URL}/laborers/{laborer_id}", headers=headers)
    status = resp.json()["status"]
    if status == "working":
        print("PASS: Laborer status updated to 'working'")
    else:
        print(f"FAIL: Laborer status is {status}")

    # 5. Try Create Overlapping Contract (Should fail)
    resp = requests.post(f"{BASE_URL}/contracts/", json=contract_data, headers=headers)
    if resp.status_code == 400:
        print("PASS: Overlapping contract prevented")
    else:
        print(f"FAIL: Overlapping contract allowed with status {resp.status_code}")

    # 6. Cancel Contract (Test Cancellation logic)
    print("Testing Cancellation...")
    resp = requests.post(f"{BASE_URL}/contracts/{contract_id}/cancel", headers=headers)
    if resp.status_code == 200:
        print("Contract cancelled. Checking Laborer status...")
        # Check Laborer
        resp = requests.get(f"{BASE_URL}/laborers/{laborer_id}", headers=headers)
        if resp.json()["status"] == "available":
             print("PASS: Laborer freed after cancellation")
        else:
             print("FAIL: Laborer not freed")
    else:
        print(f"Failed to cancel: {resp.text}")

    # Create another contract for Completion test
    print("Creating 2nd Contract for Completion Test...")
    resp = requests.post(f"{BASE_URL}/contracts/", json=contract_data, headers=headers)
    if resp.status_code == 200:
        contract_id_2 = resp.json()["id"]
        
        # 7. Complete Contract
        resp = requests.post(f"{BASE_URL}/contracts/{contract_id_2}/complete", headers=headers)
        if resp.status_code == 200:
            print("Contract 2 completed. Checking Laborer status...")
            resp = requests.get(f"{BASE_URL}/laborers/{laborer_id}", headers=headers)
            if resp.json()["status"] == "available":
                print("PASS: Laborer freed after completion")
            else:
                 print("FAIL: Laborer not freed")
        else:
            print(f"Failed to complete contract: {resp.text}")

if __name__ == "__main__":
    test_logic()
