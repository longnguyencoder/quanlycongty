import os
import sys

def check_static_files():
    print("=== KIỂM TRA DEBUG STATIC FILES ===")
    
    # 1. Current Directory
    cwd = os.getcwd()
    print(f"1. Thư mục hiện tại (CWD): {cwd}")
    
    # 2. Check static folder
    static_dir = os.path.join(cwd, "static")
    if os.path.exists(static_dir):
        print(f"2. Thư mục 'static' có tồn tại: {static_dir}")
        try:
            print(f"   Quyền hạn (Permissions): {oct(os.stat(static_dir).st_mode)[-3:]}")
        except Exception as e:
            print(f"   Không thể đọc quyền hạn: {e}")
    else:
        print(f"2. LỖI: Không tìm thấy thư mục 'static' tại {static_dir}")
        
    # 3. Check contracts folder
    contracts_dir = os.path.join(static_dir, "contracts")
    if os.path.exists(contracts_dir):
        print(f"3. Thư mục 'static/contracts' có tồn tại.")
        try:
            files = os.listdir(contracts_dir)
            print(f"   Số lượng file: {len(files)}")
            if len(files) > 0:
                print(f"   5 file mới nhất: {files[:5]}")
        except Exception as e:
             print(f"   Không thể liệt kê file: {e}")
    else:
        print(f"3. LỖI: Không tìm thấy thư mục 'static/contracts'")

    # 4. Check templates folder
    templates_dir = os.path.join(static_dir, "templates")
    if os.path.exists(templates_dir):
         print(f"4. Thư mục 'static/templates' có tồn tại.")
    else:
         print(f"4. CẢNH BÁO: Không tìm thấy thư mục 'static/templates'")

    print("\n=== GỢI Ý NGINX CONFIG ===")
    print(f"Trong file config Nginx, bạn cần có đoạn cấu hình sau (đường dẫn phải CHÍNH XÁC tuyệt đối):")
    print("location /static {")
    print(f"    alias {static_dir};")
    print("    # autoindex on; # Có thể bật để test xem list file")
    print("}")
    print("==================================")

if __name__ == "__main__":
    check_static_files()
