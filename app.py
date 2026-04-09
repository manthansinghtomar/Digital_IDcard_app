import os
import uuid
from datetime import datetime
from flask import Flask, request, jsonify, send_from_directory, url_for
from flask_cors import CORS
from pymongo import MongoClient
from werkzeug.utils import secure_filename
from bson import json_util
import json
from PIL import Image, ImageDraw, ImageFont
import qrcode

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
OUTPUT_FOLDER = 'output'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['OUTPUT_FOLDER'] = OUTPUT_FOLDER

# MongoDB setup
client = MongoClient('mongodb://localhost:27017/')
db = client['digital_id_db']
students_collection = db['students']
students_collection.create_index("roll", unique=True)

# Ensure directories exist
for folder in [UPLOAD_FOLDER, OUTPUT_FOLDER]:
    if not os.path.exists(folder):
        os.makedirs(folder)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def parse_json(data):
    return json.loads(json_util.dumps(data))

def generate_id_card_image(student):
    """Generates a modern landscape 360x250 ID card based on student data."""
    width, height = 360, 250
    # Create white background
    card = Image.new('RGB', (width, height), color=(255, 255, 255))
    draw = ImageDraw.Draw(card)

    # Design: Modern Header (Indigo primary)
    draw.rectangle([0, 0, width, 55], fill=(99, 102, 241))
    
    # Try to load font
    try:
        header_font = ImageFont.truetype("arial.ttf", 16)
        label_font = ImageFont.truetype("arial.ttf", 9)
        data_font = ImageFont.truetype("arial.ttf", 12)
        small_font = ImageFont.truetype("arial.ttf", 8)
    except:
        header_font = ImageFont.load_default()
        label_font = ImageFont.load_default()
        data_font = ImageFont.load_default()
        small_font = ImageFont.load_default()

    # Paste University Logo (Top Left)
    try:
        logo_path = "university_logo.png"
        if os.path.exists(logo_path):
            # Draw white background circle for logo
            draw.ellipse([10, 8, 50, 48], fill=(255, 255, 255))
            
            logo = Image.open(logo_path).convert("RGBA")
            # Maintain aspect ratio for logo
            logo_w, logo_h = logo.size
            ratio = min(32 / logo_w, 32 / logo_h)
            new_size = (int(logo_w * ratio), int(logo_h * ratio))
            logo = logo.resize(new_size, Image.Resampling.LANCZOS)
            
            # Center logo in the white circle (area 40x40 starting at 10,8)
            paste_x = 10 + (40 - new_size[0]) // 2
            paste_y = 8 + (40 - new_size[1]) // 2
            
            card.paste(logo, (paste_x, paste_y), mask=logo)
    except Exception as e:
        print(f"Error loading logo: {e}")

    # Draw Title
    try:
        draw.text((60, 18), "VIKRANT UNIVERSITY", fill="white", font=header_font)
    except:
        draw.text((60, 18), "VIKRANT UNIVERSITY", fill="white", font=header_font)

    # Paste Student Photo
    try:
        photo_path = student['photo']
        if os.path.exists(photo_path):
            student_photo = Image.open(photo_path).convert("RGBA")
            # Crop to square first
            s_width, s_height = student_photo.size
            if s_width != s_height:
                min_len = min(s_width, s_height)
                left = (s_width - min_len)/2
                top = (s_height - min_len)/2
                right = (s_width + min_len)/2
                bottom = (s_height + min_len)/2
                student_photo = student_photo.crop((left, top, right, bottom))
                
            student_photo = student_photo.resize((75, 75))
            
            # Mask for circle
            mask = Image.new("L", (75, 75), 0)
            draw_mask = ImageDraw.Draw(mask)
            draw_mask.ellipse((0, 0, 75, 75), fill=255)
            
            # White Border background circle
            draw.ellipse([18, 68, 97, 147], fill=(226, 232, 240))
            
            # Paste photo
            card.paste(student_photo, (20, 70), mask=mask)
        else:
            draw.ellipse([18, 68, 97, 147], fill=(220,220,220))
            draw.text((30, 95), "No Photo", fill="black", font=small_font)
    except Exception as e:
        print(f"Error loading photo: {e}")

    # Draw Student Details
    start_x = 115
    start_y = 65
    gap = 32
    
    details = [
        ("NAME", student.get('name', 'N/A')),
        ("ROLL NUMBER", student.get('roll', 'N/A')),
        ("COURSE", student.get('course', 'N/A')),
        ("CONTACT", student.get('contact', '98XXX-XXXXX')),
        ("ADDRESS", student.get('address', 'Gwalior, M.P.'))
    ]
    
    for i, (label, value) in enumerate(details):
        y_pos = start_y + (i * gap)
        try:
             draw.text((start_x, y_pos), label, fill=(100, 116, 139), font=label_font)
             draw.text((start_x, y_pos + 12), str(value), fill=(30, 41, 59), font=data_font)
        except:
             draw.text((start_x, y_pos), label, fill=(100, 116, 139), font=label_font)
             draw.text((start_x, y_pos + 12), str(value), fill=(30, 41, 59), font=data_font)

    # Generate QR Code
    qr = qrcode.QRCode(version=1, box_size=2, border=1)
    qr.add_data(student['unique_id'])
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#1e293b", back_color="white").resize((50, 50))
    
    # Align Bottom Right
    qr_x = width - 50 - 15  # 15px margin from right
    qr_y = height - 50 - 15 # 15px margin from bottom
    card.paste(qr_img, (qr_x, qr_y))

    # Add Unique ID below photo
    try:
        draw.text((57, 155), f"ID: {student['unique_id'][:8]}", fill=(148, 163, 184), font=small_font, anchor="mt")
    except:
        draw.text((22, 155), f"ID: {student['unique_id'][:8]}", fill=(148, 163, 184), font=small_font)

    # Outer Border
    draw.rectangle([0, 0, width-1, height-1], outline=(226, 232, 240), width=1)

    # Save image
    output_path = os.path.join(OUTPUT_FOLDER, f"{student['unique_id']}.png")
    card.save(output_path)
    return output_path

    # Generate QR Code
    qr = qrcode.QRCode(version=1, box_size=2, border=1)
    qr.add_data(student['unique_id'])
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#1e293b", back_color="white").resize((50, 50))
    
    # Align Bottom Right
    qr_x = width - 50 - 15  # 15px margin from right
    qr_y = height - 50 - 15 # 15px margin from bottom
    card.paste(qr_img, (qr_x, qr_y))

    # Add Unique ID below photo
    try:
        draw.text((55, 140), f"ID: {student['unique_id'][:8]}", fill=(148, 163, 184), font=small_font, anchor="mt")
    except:
        draw.text((20, 140), f"ID: {student['unique_id'][:8]}", fill=(148, 163, 184), font=small_font)

    # Outer Border
    draw.rectangle([0, 0, width-1, height-1], outline=(226, 232, 240), width=1)

    # Save image
    output_path = os.path.join(OUTPUT_FOLDER, f"{student['unique_id']}.png")
    card.save(output_path)
    return output_path

@app.route('/register', methods=['POST'])
def register():
    try:
        name = request.form.get('name')
        roll = request.form.get('roll')
        course = request.form.get('course')
        contact = request.form.get('contact', '')
        address = request.form.get('address', '')
        file = request.files.get('photo')

        if not all([name, roll, course, file]):
            return jsonify({"error": "Missing required fields"}), 400

        if file and allowed_file(file.filename):
            filename = secure_filename(f"{roll}_{file.filename}")
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(file_path)
            
            student_data = {
                "name": name,
                "roll": roll,
                "course": course,
                "contact": contact,
                "address": address,
                "photo": file_path,
                "unique_id": str(uuid.uuid4()),
                "created_at": datetime.utcnow().isoformat()
            }
            
            try:
                students_collection.insert_one(student_data)
                return jsonify({
                    "message": "Student registered successfully",
                    "student": parse_json(student_data)
                }), 201
            except Exception as e:
                if "duplicate key error" in str(e).lower():
                    return jsonify({"error": "Roll number already exists"}), 400
                return jsonify({"error": str(e)}), 500
        else:
            return jsonify({"error": "Invalid file type"}), 400

    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/login', methods=['POST'])
def login():
    try:
        data = request.json
        if not data or 'roll' not in data:
            return jsonify({"error": "Roll number required"}), 400
            
        roll = data.get('roll')
        student = students_collection.find_one({"roll": roll})
        if student:
            return jsonify(parse_json(student)), 200
        else:
            return jsonify({"error": "Student not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/generate-id/<unique_id>', methods=['GET'])
def generate_id_api(unique_id):
    """Fetches student and generates a Digital ID card image."""
    try:
        student = students_collection.find_one({"unique_id": unique_id})
        if not student:
            return jsonify({"error": "Student not found"}), 404

        # Generate the card
        img_path = generate_id_card_image(student)
        
        # Return link to the image
        filename = os.path.basename(img_path)
        download_url = request.host_url + f"output/{filename}"
        
        return jsonify({
            "message": "ID Card generated successfully",
            "id_card_url": download_url,
            "filename": filename
        }), 200
        
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/output/<filename>')
def serve_output(filename):
    """Serves the generated ID card images."""
    return send_from_directory(app.config['OUTPUT_FOLDER'], filename)

@app.route('/uploads/<filename>')
def serve_uploads(filename):
    """Serves the uploaded student photos."""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/students', methods=['GET'])
def get_all_students():
    try:
        students = list(students_collection.find())
        return jsonify(parse_json(students)), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/student/<unique_id>', methods=['DELETE'])
def delete_student(unique_id):
    try:
        student = students_collection.find_one({"unique_id": unique_id})
        if not student:
            return jsonify({"error": "Student not found"}), 404
            
        # Delete related files
        if os.path.exists(student['photo']):
            os.remove(student['photo'])
        
        output_file = os.path.join(OUTPUT_FOLDER, f"{unique_id}.png")
        if os.path.exists(output_file):
            os.remove(output_file)
            
        students_collection.delete_one({"unique_id": unique_id})
        return jsonify({"message": "Student deleted successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/')
def index():
    """Serves the main frontend UI."""
    return send_from_directory(os.path.dirname(os.path.abspath(__file__)), 'index.html')

@app.route('/<path:filename>')
def serve_static(filename):
    """Serves style.css, script.js, and other root static files."""
    if filename in ['style.css', 'script.js']:
        return send_from_directory(os.path.dirname(os.path.abspath(__file__)), filename)
    return jsonify({"error": "File not found"}), 404

@app.route('/student/<unique_id>', methods=['PUT'])
def edit_profile(unique_id):
    try:
        student = students_collection.find_one({"unique_id": unique_id})
        if not student:
            return jsonify({"error": "Student not found"}), 404

        name = request.form.get('name')
        course = request.form.get('course')
        contact = request.form.get('contact')
        address = request.form.get('address')
        file = request.files.get('photo')

        update_data = {}
        if name:
            update_data['name'] = name
        if course:
            update_data['course'] = course
        if contact:
            update_data['contact'] = contact
        if address:
            update_data['address'] = address

        if file and allowed_file(file.filename):
            # Delete old photo if it exists
            if os.path.exists(student['photo']):
                try:
                    os.remove(student['photo'])
                except:
                    pass
                    
            filename = secure_filename(f"{student['roll']}_{file.filename}")
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(file_path)
            update_data['photo'] = file_path

        if update_data:
            students_collection.update_one({"unique_id": unique_id}, {"$set": update_data})
            
            # Delete old generated ID to force regeneration
            output_file = os.path.join(OUTPUT_FOLDER, f"{unique_id}.png")
            if os.path.exists(output_file):
                try:
                    os.remove(output_file)
                except:
                    pass

        # Return updated student
        updated_student = students_collection.find_one({"unique_id": unique_id})
        return jsonify({
            "message": "Profile updated successfully",
            "student": parse_json(updated_student)
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/admin/stats', methods=['GET'])
def get_admin_stats():
    try:
        total_students = students_collection.count_documents({})
        total_ids = len([f for f in os.listdir(OUTPUT_FOLDER) if f.endswith('.png')])
        return jsonify({
            "total_students": total_students,
            "total_ids": total_ids
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print("Digital ID System API with Card Generation active...")
    app.run(debug=True, port=5000)
