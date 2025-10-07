let data = {};
let isAdmin = false;
let currentPath = [];

// Check if admin is logged in from sessionStorage
function checkAdminStatus() {
    const adminStatus = sessionStorage.getItem('isAdmin');
    if (adminStatus === 'true') {
        isAdmin = true;
        document.querySelector('.admin-btn').textContent = 'Upload Files';
        document.getElementById('logoutBtn').style.display = 'inline-block';
    }
}

async function loadData() {
    const res = await fetch('/files');
    data = await res.json();
    render();
}

// Call this on page load
checkAdminStatus();

// Admin login
function showAdminLogin() {
    if (isAdmin) {
        document.getElementById('uploadModal').classList.add('active');
    } else {
        document.getElementById('loginModal').classList.add('active');
    }
}

// Logout function
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        isAdmin = false;
        sessionStorage.removeItem('isAdmin');
        document.querySelector('.admin-btn').textContent = 'Admin Login / Upload';
        alert('Logged out successfully!');
        render(); // Re-render to hide delete buttons
    }
}

function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    if (username === 'admin' && password === '1234') {
        isAdmin = true;
        sessionStorage.setItem('isAdmin', 'true'); // Save login status
        closeModal('loginModal');
        alert('Login successful! You can now upload files.');
        document.querySelector('.admin-btn').textContent = 'Upload Files';
        render(); // Re-render to show delete buttons
    } else {
        alert('Invalid credentials!');
    }
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// Upload file
async function uploadFile() {
    const branch = document.getElementById('uploadBranch').value;
    const semester = document.getElementById('uploadSemester').value;
    const subject = document.getElementById('uploadSubject').value;
    const category = document.getElementById('uploadCategory').value;
    const fileInput = document.getElementById('uploadFile');
    const file = fileInput.files[0];

    if (!branch || !semester || !subject || !category || !file) {
        alert('Please fill all fields!');
        return;
    }

    const formData = new FormData();
    formData.append('branch', branch);
    formData.append('semester', semester);
    formData.append('subject', subject);
    formData.append('category', category);
    formData.append('file', file);

    const res = await fetch('/upload', { method: 'POST', body: formData });
    const result = await res.json();
    alert(result.message);
    closeModal('uploadModal');
    await loadData();

    fileInput.value = '';
    document.getElementById('uploadBranch').value = '';
    document.getElementById('uploadSemester').value = '';
    document.getElementById('uploadSubject').value = '';
}

// Delete file
async function deleteFile(fileId, fileName, event) {
    event.stopPropagation(); // Prevent triggering download
    
    if (!confirm(`Are you sure you want to delete "${fileName}"?`)) {
        return;
    }

    const res = await fetch(`/delete/${fileId}`, { method: 'DELETE' });
    const result = await res.json();
    
    if (result.success) {
        alert(result.message);
        await loadData();
    } else {
        alert('Error: ' + result.message);
    }
}

// Render frontend dynamically
function render() {
    const content = document.getElementById('content');
    const breadcrumb = document.getElementById('breadcrumb');

    breadcrumb.innerHTML = '<span class="breadcrumb-item" onclick="navigateTo([])">Home</span>';
    currentPath.forEach((item, index) => {
        breadcrumb.innerHTML += '<span class="breadcrumb-separator">›</span>';
        breadcrumb.innerHTML += `<span class="breadcrumb-item" onclick="navigateTo(${JSON.stringify(currentPath.slice(0,index+1)).replace(/"/g,'&quot;')})">${item}</span>`;
    });

    if (currentPath.length === 0) {
        content.innerHTML = '<h2>Select Your Branch</h2><div class="grid" id="grid"></div>';
        const grid = document.getElementById('grid');
        Object.keys(data).forEach(branch => {
            grid.innerHTML += `<div class="card" onclick="selectBranch('${branch}')"><h3>🎓 ${branch}</h3></div>`;
        });
    } else if (currentPath.length === 1) {
        const branch = currentPath[0];
        content.innerHTML = '<h2>Select Semester</h2><div class="grid" id="grid"></div>';
        const grid = document.getElementById('grid');
        Object.keys(data[branch] || {}).forEach(sem => {
            grid.innerHTML += `<div class="card" onclick="selectSemester('${sem}')"><h3>📖 ${sem}</h3></div>`;
        });
    } else if (currentPath.length === 2) {
        const branch = currentPath[0];
        const sem = currentPath[1];
        content.innerHTML = '<h2>Select Subject</h2><div class="grid" id="grid"></div>';
        const grid = document.getElementById('grid');
        Object.keys(data[branch][sem] || {}).forEach(subject => {
            grid.innerHTML += `<div class="card" onclick="selectSubject('${subject}')"><h3>📚 ${subject}</h3></div>`;
        });
    } else if (currentPath.length === 3) {
        const branch = currentPath[0];
        const sem = currentPath[1];
        const subject = currentPath[2];
        content.innerHTML = '<h2>Select Category</h2><div class="grid" id="grid"></div>';
        const grid = document.getElementById('grid');
        ['PYQ','Notes','CT Papers'].forEach(category => {
            if (data[branch][sem][subject][category] && data[branch][sem][subject][category].length>0) {
                grid.innerHTML += `<div class="card" onclick="selectCategory('${category}')"><h3>📄 ${category}</h3></div>`;
            }
        });
    } else if (currentPath.length === 4) {
        const [branch, sem, subject, category] = currentPath;
        const files = data[branch][sem][subject][category] || [];
        content.innerHTML = `<h2>${category} - ${subject}</h2><div class="grid" id="grid"></div>`;
        const grid = document.getElementById('grid');
        if (files.length === 0) {
            content.innerHTML += '<p>No files available</p>';
        } else {
            files.forEach(f => {
                const deleteBtn = isAdmin ? 
                    `<button class="delete-btn" onclick="deleteFile(${f.id}, '${f.name.replace(/'/g, "\\'")}', event)" title="Delete file">🗑️</button>` : '';
                
                grid.innerHTML += `<div class="file-card" onclick="downloadFile('${branch}','${sem}','${subject}','${category}','${f.file}')">
                    ${deleteBtn}
                    <div class="file-icon">PDF</div>
                    <div>${f.name}</div>
                    <div class="file-date">${f.uploadDate}</div>
                </div>`;
            });
        }
    }
}

function navigateTo(path) { currentPath = path; render(); }
function selectBranch(branch) { currentPath=[branch]; render(); }
function selectSemester(sem) { currentPath.push(sem); render(); }
function selectSubject(subj) { currentPath.push(subj); render(); }
function selectCategory(cat) { currentPath.push(cat); render(); }

function downloadFile(branch, sem, subject, category, filename){
    window.location = `/download/${branch}/${sem}/${subject}/${category}/${filename}`;
}

// Initialize
loadData();