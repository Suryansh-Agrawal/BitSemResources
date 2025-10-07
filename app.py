from flask import Flask, request, jsonify, render_template, send_from_directory
import os
import sqlite3
from datetime import datetime

app = Flask(__name__)
UPLOAD_FOLDER = 'uploads'
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

DB_FILE = 'database.db'

# Initialize database
def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            branch TEXT NOT NULL,
            semester TEXT NOT NULL,
            subject TEXT NOT NULL,
            category TEXT NOT NULL,
            filename TEXT NOT NULL,
            filepath TEXT NOT NULL,
            upload_date TEXT NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

init_db()

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() == 'pdf'

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    branch = request.form.get('branch')
    semester = request.form.get('semester')
    subject = request.form.get('subject')
    category = request.form.get('category')
    file = request.files.get('file')

    if not all([branch, semester, subject, category, file]):
        return jsonify({'success': False, 'message': 'All fields are required.'})

    if not allowed_file(file.filename):
        return jsonify({'success': False, 'message': 'Only PDF files allowed.'})

    folder_path = os.path.join(app.config['UPLOAD_FOLDER'], branch, semester, subject, category)
    os.makedirs(folder_path, exist_ok=True)

    timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
    saved_filename = f"{timestamp}_{file.filename}"
    file.save(os.path.join(folder_path, saved_filename))

    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        INSERT INTO files (branch, semester, subject, category, filename, filepath, upload_date)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (branch, semester, subject, category, file.filename, saved_filename, datetime.now().strftime('%Y-%m-%d')))
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': 'File uploaded successfully.'})

@app.route('/files', methods=['GET'])
def get_files():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('SELECT id, branch, semester, subject, category, filename, filepath, upload_date FROM files')
    rows = c.fetchall()
    conn.close()

    all_data = {}
    for file_id, branch, semester, subject, category, filename, filepath, upload_date in rows:
        all_data.setdefault(branch, {}).setdefault(semester, {}).setdefault(subject, {}).setdefault(category, []).append({
            'id': file_id,
            'name': filename,
            'file': filepath,
            'uploadDate': upload_date
        })

    return jsonify(all_data)

@app.route('/delete/<int:file_id>', methods=['DELETE'])
def delete_file(file_id):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    # Get file details before deleting
    c.execute('SELECT branch, semester, subject, category, filepath FROM files WHERE id = ?', (file_id,))
    result = c.fetchone()
    
    if not result:
        conn.close()
        return jsonify({'success': False, 'message': 'File not found in database.'})
    
    branch, semester, subject, category, filepath = result
    
    # Delete from database
    c.execute('DELETE FROM files WHERE id = ?', (file_id,))
    conn.commit()
    conn.close()
    
    # Delete physical file
    file_path = os.path.join(app.config['UPLOAD_FOLDER'], branch, semester, subject, category, filepath)
    try:
        if os.path.exists(file_path):
            os.remove(file_path)
            return jsonify({'success': True, 'message': 'File deleted successfully.'})
        else:
            return jsonify({'success': True, 'message': 'Database entry deleted (file not found on disk).'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'Error deleting file: {str(e)}'})

@app.route('/download/<branch>/<semester>/<subject>/<category>/<filename>')
def download(branch, semester, subject, category, filename):
    path = os.path.join(UPLOAD_FOLDER, branch, semester, subject, category)
    return send_from_directory(path, filename, as_attachment=True)

if __name__ == '__main__':
    app.run(debug=True)