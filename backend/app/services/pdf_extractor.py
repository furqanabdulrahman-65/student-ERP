import pdfplumber
import io
from typing import List, Dict, Any

def clean_text(text: str) -> str:
    """Removes newlines and extra spaces from extracted table cells."""
    if not text:
        return ""
    return " ".join(str(text).split())

def extract_student_data_from_pdf(pdf_bytes: bytes) -> List[Dict[str, Any]]:
    """
    Extracts a list of student records from a tabular PDF buffer.
    Returns a list of dictionaries of extracted fields.
    """
    students_data = []
    
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            table = page.extract_table()
            if not table:
                continue
                
            for row in table:
                if not row:
                    continue
                
                # Format 1: Old 21-column format
                if len(row) >= 21:
                    sno = clean_text(row[0])
                    if not sno.replace(' ', '').isdigit():
                        continue
                        
                    htno = clean_text(row[1])
                    name = clean_text(row[2])
                    father_name = clean_text(row[3])
                    college_code = clean_text(row[4])
                    branch_code = clean_text(row[5])
                    gender = clean_text(row[6])
                    phone = clean_text(row[7])
                    income = clean_text(row[8])
                    category = clean_text(row[10])
                    dob = clean_text(row[11])
                    address = clean_text(row[12])
                    landline = clean_text(row[13])
                    moles = clean_text(row[14])
                    email = clean_text(row[15])
                    religion = clean_text(row[17])
                    aadhar = clean_text(row[20])
                    
                    student_record = {
                        "name": name,
                        "roll_number": htno,
                        "hall_ticket_no": htno,
                        "class_name": f"Branch {branch_code}" if branch_code else "Unknown Class",
                        "father_name": father_name,
                        "college_code": college_code,
                        "gender": gender,
                        "phone_number": phone,
                        "income": income,
                        "category": category,
                        "dob": dob,
                        "address": address,
                        "landline_number": landline,
                        "moles": moles,
                        "email": email,
                        "religion": religion,
                        "aadhar_no": aadhar
                    }
                    students_data.append(student_record)
                
                # Format 2: New 9-column SR High School format
                # ['S.No.', 'Full Name', 'Gender', 'DOB', 'Class', 'Section', 'PEN', "Father's Name", "Mother's Name"]
                elif len(row) == 9:
                    sno = clean_text(row[0])
                    if not sno.replace(' ', '').isdigit():
                        continue
                        
                    name = clean_text(row[1])
                    gender = clean_text(row[2])
                    dob = clean_text(row[3])
                    class_name = clean_text(row[4])
                    section = clean_text(row[5])
                    pen = clean_text(row[6])
                    father_name = clean_text(row[7])
                    mother_name = clean_text(row[8])
                    
                    full_class = f"{class_name} {section}".strip() if class_name else "Unknown Class"
                    
                    student_record = {
                        "name": name,
                        "roll_number": pen,
                        "hall_ticket_no": pen, # Using PEN as hall ticket
                        "class_name": full_class,
                        "father_name": father_name,
                        "gender": gender,
                        "dob": dob,
                        # Set default nulls for missing columns
                        "college_code": None,
                        "phone_number": None,
                        "income": None,
                        "category": None,
                        "address": None,
                        "landline_number": None,
                        "moles": None,
                        "email": None,
                        "religion": None,
                        "aadhar_no": None
                    }
                    students_data.append(student_record)
                
    return students_data
