from models import LaborerStatus
print(f"Name: {LaborerStatus.SCHEDULED.name}")
print(f"Value: {LaborerStatus.SCHEDULED.value}")
print(f"Type: {type(LaborerStatus.SCHEDULED.value)}")
print(f"Str: {str(LaborerStatus.SCHEDULED)}")
