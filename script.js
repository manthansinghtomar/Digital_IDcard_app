const API_BASE_URL = "http://localhost:5000";
let currentUser = null;
let allStudents = [];
let isAdminMode = false;
let isDarkMode = localStorage.getItem('dark_mode') === 'true';

// Initialize Theme
if (isDarkMode) {
    document.body.classList.add('dark-mode');
    const toggle = document.getElementById('theme-toggle');
    if(toggle) toggle.checked = true;
}

function toggleTheme(checkbox) {
    if (checkbox.checked) {
        document.body.classList.add('dark-mode');
        localStorage.setItem('dark_mode', 'true');
    } else {
        document.body.classList.remove('dark-mode');
        localStorage.setItem('dark_mode', 'false');
    }
}

// ---------------- UI UTILS (TOAST & MODAL) ---------------- //

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = type === 'success' ? 'ri-checkbox-circle-fill' : 'ri-error-warning-fill';
    toast.innerHTML = `<i class="${icon}"></i> <span>${message}</span>`;
    
    container.appendChild(toast);
    
    // Remove after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'toastLeave 0.3s forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Basic alert backward compatibility (maps to toast)
function showAlert(viewId, message, type = 'error') {
    showToast(message, type);
}

function showConfirmModal(title, desc, onConfirm) {
    const modal = document.getElementById('confirm-modal');
    document.getElementById('modal-title').innerText = title;
    document.getElementById('modal-desc').innerText = desc;
    
    const cancelBtn = document.getElementById('modal-cancel');
    const confirmBtn = document.getElementById('modal-confirm');
    
    modal.classList.add('show');
    
    const cleanup = () => {
        modal.classList.remove('show');
        cancelBtn.removeEventListener('click', onCancelClick);
        confirmBtn.removeEventListener('click', onConfirmClick);
    };
    
    const onCancelClick = () => cleanup();
    const onConfirmClick = () => {
        cleanup();
        onConfirm();
    };
    
    cancelBtn.addEventListener('click', onCancelClick);
    confirmBtn.addEventListener('click', onConfirmClick);
}

// ---------------- ROUTING & NAVIGATION ---------------- //

function showView(viewId) {
    document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    
    // Manage Top Header Profile Avatar and Sidebar Profile
    const profileBtn = document.getElementById('header-profile-btn');
    const sidebarProfile = document.getElementById('sidebar-profile');
    if (currentUser) {
        profileBtn.style.display = 'block';
        if(sidebarProfile) sidebarProfile.style.display = 'block';
        
        const img = document.getElementById('header-avatar');
        img.src = `${API_BASE_URL}/${currentUser.photo.replace(/\\/g, '/')}`;
        
        const sideImg = document.getElementById('sidebar-avatar');
        if (sideImg) sideImg.src = `${API_BASE_URL}/${currentUser.photo.replace(/\\/g, '/')}`;
        
        const sideName = document.getElementById('sidebar-name');
        if (sideName) sideName.innerText = currentUser.name.split(' ')[0];
    } else {
        profileBtn.style.display = 'none';
        if (sidebarProfile) sidebarProfile.style.display = 'none';
    }

    // Manage Logout Setting visibility
    document.getElementById('logout-setting-wrapper').style.display = (currentUser || isAdminMode) ? 'flex' : 'none';

    syncBottomNav(viewId);
}

function navTo(tab) {
    // Always allow settings
    if (tab === 'settings') {
        return showView('settings-view');
    }

    // Unauthenticated State Behavior
    if (!currentUser && !isAdminMode) {
        if (tab === 'admin') {
            return showView('admin-login-view');
        } else if (tab === 'dashboard') {
            return showView('login-view');
        } else {
            showToast('Please login first', 'error');
            return;
        }
    }

    // Authenticated State Behavior
    if (tab === 'dashboard') {
        if (isAdminMode) {
            showToast('You are in Admin mode, viewing dashboard', 'error');
            return;
        }
        showView('dashboard-view');
    } else if (tab === 'idcard') {
        if (isAdminMode) return showToast('Students only feature', 'error');
        showView('id-card-view');
    } else if (tab === 'admin') {
        if (!isAdminMode) return showToast('Unauthorized! Only Admins', 'error');
        showView('admin-dashboard-view');
    }
}

function syncBottomNav(viewId) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
    
    // Map view IDs to their corresponding active Nav Tab
    const mapping = {
        'login-view': { mobile: 'nav-home', desk: 'desk-nav-home' },
        'register-view': { mobile: 'nav-home', desk: 'desk-nav-home' },
        'dashboard-view': { mobile: 'nav-home', desk: 'desk-nav-home' },
        'edit-profile-view': { mobile: 'nav-home', desk: 'desk-nav-home' },
        'id-card-view': { mobile: 'nav-id', desk: 'desk-nav-id' },
        'admin-login-view': { mobile: 'nav-admin', desk: 'desk-nav-admin' },
        'admin-dashboard-view': { mobile: 'nav-admin', desk: 'desk-nav-admin' },
        'settings-view': { mobile: 'nav-settings', desk: 'desk-nav-settings' }
    };
    
    if (mapping[viewId]) {
        if(document.getElementById(mapping[viewId].mobile)) {
            document.getElementById(mapping[viewId].mobile).classList.add('active');
        }
        if(document.getElementById(mapping[viewId].desk)) {
            document.getElementById(mapping[viewId].desk).classList.add('active');
        }
    }
}

function setBtnLoading(btnId, isLoading) {
    const btn = document.getElementById(btnId);
    if(!btn) return;
    const span = btn.querySelector('span');
    const loader = btn.querySelector('.loader');
    if (isLoading) {
        btn.disabled = true;
        if(span) span.style.display = 'none';
        if(loader) loader.style.display = 'block';
    } else {
        btn.disabled = false;
        if(span) span.style.display = 'block';
        if(loader) loader.style.display = 'none';
    }
}

function previewImage(input, previewId, placeholderId) {
    const preview = document.getElementById(previewId);
    const placeholder = document.getElementById(placeholderId);
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.src = e.target.result;
            preview.style.display = 'block';
            if(placeholder) placeholder.style.display = 'none';
        }
        reader.readAsDataURL(input.files[0]);
    }
}

// ---------------- STUDENT AUTH ---------------- //

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    setBtnLoading('register-btn', true);

    const formData = new FormData();
    formData.append('name', document.getElementById('reg-name').value);
    formData.append('roll', document.getElementById('reg-roll').value);
    formData.append('course', document.getElementById('reg-course').value);
    formData.append('contact', document.getElementById('reg-contact').value);
    formData.append('address', document.getElementById('reg-address').value);
    formData.append('photo', document.getElementById('reg-photo').files[0]);

    try {
        const response = await fetch(`${API_BASE_URL}/register`, { method: 'POST', body: formData });
        const data = await response.json();

        if (response.ok) {
            currentUser = data.student;
            isAdminMode = false;
            renderDashboard();
            showView('dashboard-view');
            showToast('Registered & Logged in successfully!');
        } else {
            showToast(data.error || 'Registration failed', 'error');
        }
    } catch (error) {
        showToast('Server connection failed', 'error');
    } finally {
        setBtnLoading('register-btn', false);
    }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    setBtnLoading('login-btn', true);

    const roll = document.getElementById('login-roll').value;

    try {
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roll })
        });
        const data = await response.json();

        if (response.ok) {
            currentUser = data;
            isAdminMode = false;
            renderDashboard();
            showView('dashboard-view');
            showToast('Welcome back, ' + currentUser.name.split(' ')[0] + '!');
        } else {
            showToast(data.error || 'Login failed', 'error');
        }
    } catch (error) {
        showToast('Server connection failed', 'error');
    } finally {
        setBtnLoading('login-btn', false);
    }
});

// ---------------- DASHBOARD & EDIT PROFILE ---------------- //

function renderDashboard() {
    const container = document.getElementById('student-details');
    const safePhotoPath = currentUser.photo.replace(/\\/g, '/');
    
    container.innerHTML = `
        <img src="${API_BASE_URL}/${safePhotoPath}" alt="Profile" class="photo-preview circle-photo">
        <div class="info-item">
            <span class="info-label">Full Name</span>
            <span class="info-value">${currentUser.name}</span>
        </div>
        <div class="info-item">
            <span class="info-label">Roll Number</span>
            <span class="info-value" style="color: var(--primary);">${currentUser.roll}</span>
        </div>
        <div class="info-item">
            <span class="info-label">Course</span>
            <span class="info-value">${currentUser.course}</span>
        </div>
        <div class="info-item">
            <span class="info-label">Contact</span>
            <span class="info-value">${currentUser.contact || 'N/A'}</span>
        </div>
        <div class="info-item">
            <span class="info-label">Address</span>
            <span class="info-value">${currentUser.address || 'N/A'}</span>
        </div>
    `;
}

function prefillEditForm() {
    document.getElementById('edit-roll').value = currentUser.roll;
    document.getElementById('edit-name').value = currentUser.name;
    document.getElementById('edit-course').value = currentUser.course;
    document.getElementById('edit-contact').value = currentUser.contact || '';
    document.getElementById('edit-address').value = currentUser.address || '';
    
    const safePhotoPath = currentUser.photo.replace(/\\/g, '/');
    const preview = document.getElementById('edit-image-preview');
    const placeholder = document.getElementById('edit-upload-placeholder');
    
    preview.src = `${API_BASE_URL}/${safePhotoPath}`;
    preview.style.display = 'block';
    placeholder.style.display = 'none';
}

document.getElementById('edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    setBtnLoading('edit-btn', true);

    const formData = new FormData();
    formData.append('name', document.getElementById('edit-name').value);
    formData.append('course', document.getElementById('edit-course').value);
    formData.append('contact', document.getElementById('edit-contact').value);
    formData.append('address', document.getElementById('edit-address').value);
    
    const photoFile = document.getElementById('edit-photo').files[0];
    if (photoFile) {
        formData.append('photo', photoFile);
    }

    try {
        const response = await fetch(`${API_BASE_URL}/student/${currentUser.unique_id}`, {
            method: 'PUT',
            body: formData
        });
        const data = await response.json();

        if (response.ok) {
            currentUser = data.student;
            renderDashboard();
            showView('dashboard-view');
            showToast('Profile updated successfully!');
        } else {
            showToast(data.error || 'Update failed', 'error');
        }
    } catch (error) {
        showToast('Server error during update', 'error');
    } finally {
        setBtnLoading('edit-btn', false);
    }
});

// ---------------- GENERATE ID LOGIC ---------------- //

async function generateID() {
    const btn = document.getElementById('generate-id-dash-btn');
    const label = btn.querySelector('span');
    const loader = btn.querySelector('.loader');
    
    btn.disabled = true;
    label.style.display = 'none';
    loader.style.display = 'block';
    
    await executeGenerateCardAPI(currentUser.unique_id);
    
    btn.disabled = false;
    label.style.display = 'block';
    loader.style.display = 'none';
}

async function executeGenerateCardAPI(unique_id) {
    try {
        // Reset card state
        document.getElementById('id-card-skeleton').style.display = 'flex';
        document.getElementById('generated-id-img').style.display = 'none';
        showView('id-card-view'); // Pre-navigate for UX
        
        const response = await fetch(`${API_BASE_URL}/generate-id/${unique_id}`);
        const data = await response.json();

        if (response.ok) {
            const img = document.getElementById('generated-id-img');
            img.src = data.id_card_url + "?t=" + new Date().getTime();
            
            const downloadBtn = document.getElementById('download-btn');
            downloadBtn.onclick = async () => {
                showToast("Downloading...");
                // Fetch blob to ensure cross-origin/browser download works smoothly
                const imageResponse = await fetch(data.id_card_url);
                const blob = await imageResponse.blob();
                const blobUrl = window.URL.createObjectURL(blob);
                
                const link = document.createElement('a');
                link.href = blobUrl;
                link.download = data.filename;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(blobUrl);
            };
            
            const backBtn = document.getElementById('back-to-dashboard-btn');
            if (isAdminMode) {
                backBtn.onclick = () => showView('admin-dashboard-view');
            } else {
                backBtn.onclick = () => showView('dashboard-view');
            }
            
        } else {
            showToast(data.error || 'Generation failed', 'error');
        }
    } catch (error) {
        showToast('Server connection failed', 'error');
    }
}

// ---------------- ADMIN LOGIC ---------------- //

document.getElementById('admin-login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    setBtnLoading('admin-login-btn', true);
    
    const user = document.getElementById('admin-user').value;
    const pass = document.getElementById('admin-pass').value;

    setTimeout(() => {
        if (user === 'admin' && pass === 'password') {
            isAdminMode = true;
            currentUser = null;
            document.getElementById('header-profile-btn').style.display = 'none';
            fetchStudents(); 
            showView('admin-dashboard-view');
            showToast("Admin access granted");
        } else {
            showToast('Invalid Request. Check credentials.', 'error');
        }
        setBtnLoading('admin-login-btn', false);
    }, 800);
});

async function fetchAdminStats() {
    try {
        const response = await fetch(`${API_BASE_URL}/admin/stats`);
        const stats = await response.json();
        if (response.ok) {
            document.getElementById('stat-total-students').innerText = stats.total_students;
            document.getElementById('stat-total-ids').innerText = stats.total_ids;
        }
    } catch (e) {
        console.error("Stats fetch error:", e);
    }
}

async function fetchStudents() {
    try {
        const response = await fetch(`${API_BASE_URL}/students`);
        allStudents = await response.json();
        renderAdminTable(allStudents);
        fetchAdminStats(); // Load stats whenever directory updates
    } catch (error) {
        showToast('Failed to load students directory', 'error');
    }
}

function renderAdminTable(students) {
    const tbody = document.getElementById('students-table-body');
    tbody.innerHTML = '';

    if (students.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="text-center" style="padding:2rem;">No students found</td></tr>';
        return;
    }

    students.forEach((student, i) => {
        const safePhotoPath = student.photo ? student.photo.replace(/\\/g, '/') : '';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="color: var(--text-light); font-weight: 500; font-size: 0.8rem;">${i + 1}</td>
            <td>
                <div class="student-cell">
                    <img src="${API_BASE_URL}/${safePhotoPath}" class="td-photo" onerror="this.src='https://via.placeholder.com/44'">
                    <div>
                         <p style="font-weight:600; font-size:0.85rem; color: var(--text); line-height: 1.2">${student.name}</p>
                         <span style="font-size:0.7rem; color: var(--text-light);">${student.roll}</span>
                    </div>
                </div>
            </td>
            <td>
                <span class="badge">${student.course}</span>
            </td>
            <td class="actions-cell">
                <button class="btn action-icon-btn btn-outline" style="color:var(--primary); border-color:var(--primary);" onclick="openStudentModal('edit', '${student.roll}')" title="Edit Student">
                    <i class="ri-edit-line"></i>
                </button>
                <button class="btn action-icon-btn btn-outline" style="color:var(--success); border-color:var(--success);" onclick="adminGenerateID('${student.unique_id}', this)" title="View ID">
                    <i class="ri-qr-code-line"></i>
                </button>
                <button class="btn action-icon-btn btn-danger" onclick="confirmDelete('${student.unique_id}')" title="Delete">
                    <i class="ri-delete-bin-line"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Student Modal Management
function openStudentModal(mode, roll = null) {
    const modal = document.getElementById('student-modal');
    const title = document.getElementById('student-modal-title');
    const form = document.getElementById('student-form');
    const rollGroup = document.getElementById('modal-roll-group');
    const nameInput = document.getElementById('modal-student-name');
    const rollInput = document.getElementById('modal-student-roll');
    const courseInput = document.getElementById('modal-student-course');
    const contactInput = document.getElementById('modal-student-contact');
    const addressInput = document.getElementById('modal-student-address');
    const idInput = document.getElementById('student-id');
    const preview = document.getElementById('modal-preview');
    const placeholder = document.getElementById('modal-placeholder');
    const photoLabel = document.getElementById('modal-photo-label');

    form.reset();
    preview.style.display = 'none';
    placeholder.style.display = 'block';

    if (mode === 'add') {
        title.innerText = "Add New Student";
        idInput.value = "";
        rollInput.disabled = false;
        rollInput.style.background = "var(--card-bg)";
        photoLabel.innerText = "Student Photo (Required)";
        modal.dataset.mode = 'add';
    } else {
        const student = allStudents.find(s => s.roll === roll);
        if (!student) return;

        title.innerText = "Edit Student Details";
        idInput.value = student.unique_id;
        nameInput.value = student.name;
        rollInput.value = student.roll;
        courseInput.value = student.course;
        contactInput.value = student.contact || '';
        addressInput.value = student.address || '';
        rollInput.disabled = true; // Lock roll number in edit mode
        rollInput.style.background = "var(--disabled-bg)";
        photoLabel.innerText = "Change Photo (Optional)";

        if (student.photo) {
            preview.src = `${API_BASE_URL}/${student.photo.replace(/\\/g, '/')}`;
            preview.style.display = 'block';
            placeholder.style.display = 'none';
        }
        modal.dataset.mode = 'edit';
    }

    modal.classList.add('show');
}

function closeStudentModal() {
    document.getElementById('student-modal').classList.remove('show');
}

document.getElementById('student-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const modal = document.getElementById('student-modal');
    const mode = modal.dataset.mode;
    const btn = document.getElementById('modal-submit-btn');
    const uniqueId = document.getElementById('student-id').value;

    setBtnLoading('modal-submit-btn', true);

    const formData = new FormData();
    formData.append('name', document.getElementById('modal-student-name').value);
    formData.append('roll', document.getElementById('modal-student-roll').value);
    formData.append('course', document.getElementById('modal-student-course').value);
    formData.append('contact', document.getElementById('modal-student-contact').value);
    formData.append('address', document.getElementById('modal-student-address').value);
    
    const photoFile = document.getElementById('modal-student-photo').files[0];
    if (photoFile) {
        formData.append('photo', photoFile);
    }

    try {
        let response;
        if (mode === 'add') {
            response = await fetch(`${API_BASE_URL}/register`, { method: 'POST', body: formData });
        } else {
            response = await fetch(`${API_BASE_URL}/student/${uniqueId}`, { method: 'PUT', body: formData });
        }

        const data = await response.json();

        if (response.ok) {
            showToast(mode === 'add' ? 'Student added successfully' : 'Student updated successfully');
            closeStudentModal();
            fetchStudents(); // Refresh list and stats
        } else {
            showToast(data.error || 'Operation failed', 'error');
        }
    } catch (error) {
        showToast('Server connection failed', 'error');
    } finally {
        setBtnLoading('modal-submit-btn', false);
    }
});

function filterTable() {
    const query = document.getElementById('search-input').value.toLowerCase();
    const filtered = allStudents.filter(s => 
        s.name.toLowerCase().includes(query) || 
        s.roll.toLowerCase().includes(query)
    );
    renderAdminTable(filtered);
}

function confirmDelete(unique_id) {
    showConfirmModal(
        "Delete Student?", 
        "This action cannot be undone. All related files will be removed from the server.",
        () => executeDeleteStudent(unique_id)
    );
}

async function executeDeleteStudent(unique_id) {
    try {
        const response = await fetch(`${API_BASE_URL}/student/${unique_id}`, { method: 'DELETE' });
        if (response.ok) {
            allStudents = allStudents.filter(s => s.unique_id !== unique_id);
            filterTable();
            showToast("Student deleted successfully");
        } else {
            showToast("Failed to delete student", "error");
        }
    } catch(err) {
        showToast("Server error during deletion", "error");
    }
}

async function adminGenerateID(unique_id, buttonElement) {
    buttonElement.disabled = true;
    buttonElement.innerHTML = `<div class="loader" style="display:block; width:14px; height:14px;"></div>`;
    
    await executeGenerateCardAPI(unique_id);
    
    buttonElement.disabled = false;
    buttonElement.innerHTML = `<i class="ri-qr-code-line"></i>`;
}

// ---------------- GENERAL ---------------- //

function logout() {
    showConfirmModal("Logout?", "Are you sure you want to log out of your session?", () => {
        currentUser = null;
        isAdminMode = false;
        document.getElementById('login-form').reset();
        document.getElementById('register-form').reset();
        
        const preview = document.getElementById('image-preview');
        const placeholder = document.getElementById('upload-placeholder');
        if(preview) preview.style.display = 'none';
        if(placeholder) placeholder.style.display = 'block';
        
        showView('login-view');
        showToast("Logged out successfully");
    });
}

function logoutAdmin() {
    logout();
}
