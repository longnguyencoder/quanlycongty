from docxtpl import DocxTemplate
import os

# Load template
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
template_path = os.path.join(BACKEND_DIR, "static", "templates", "hop_dong_3_ben.docx")

# Kiểm tra file tồn tại
if not os.path.exists(template_path):
    print(f"❌ Không tìm thấy template: {template_path}")
    print("\nDanh sách file trong templates:")
    templates_dir = os.path.join(BACKEND_DIR, "static", "templates")
    if os.path.exists(templates_dir):
        for f in os.listdir(templates_dir):
            print(f"  - {f}")
    exit(1)

print(f"✅ Tìm thấy template: {template_path}")

# Load template
doc = DocxTemplate(template_path)

# Test data
context = {
    "ma_hop_dong": "HD-2024-001",
    "so_ngay": 30,
    "ngay_ky_hop_dong": "05/02/2026",
    "ngay": "5",
    "thang": "2",
    "nam": "2026",
    "nam_ngan": "26",
    "so_nguoi_su_dung": 1,
    "so_tien": 5000000,
    
    "ten_khach_hang": "CÔNG TY ABC",
    "sdt_khach_hang": "0901234567",
    "dia_chi_khach_hang": "123 Đường XYZ, Quận 1, TP.HCM",
    "nv_phu_trach_khach_hang": "Nguyễn Văn B",
    "sdt_nv_khach_hang": "0909999999",
    
    "ten_lao_dong": "Nguyễn Văn A",
    "ngay_sinh_lao_dong": "15/03/1990",
    "so_cccd": "001234567890",
    "ngay_cap_cccd": "01/01/2020",
    "noi_cap_cccd": "Công an TP.HCM",
    "sdt_lao_dong": "0912345678",
    "sdt_nguoi_than": "0923456789",
    "nguyen_quan": "Hà Nội",
    "dia_chi_lao_dong": "456 Đường DEF, Quận 2, TP.HCM",
    "nv_phu_trach_lao_dong": "Trần Thị C",
    "sdt_nv_lao_dong": "0908888888",
}

print("\n📝 Dữ liệu test:")
for key, value in context.items():
    print(f"  {key}: {value}")

# Render
try:
    doc.render(context)
    print("\n✅ Render thành công!")
    
    # Save
    output_path = os.path.join(BACKEND_DIR, "test_output.docx")
    doc.save(output_path)
    print(f"✅ Đã lưu file: {output_path}")
    print("\nVui lòng mở file test_output.docx để kiểm tra!")
    
except Exception as e:
    print(f"\n❌ Lỗi khi render: {e}")
    import traceback
    traceback.print_exc()
