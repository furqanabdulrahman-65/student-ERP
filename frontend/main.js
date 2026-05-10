const API_BASE = '/api/v1';

// DOM Elements
const loginView = document.getElementById('login-view');
const dashboardView = document.getElementById('dashboard-view');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const logoutBtn = document.getElementById('logout-btn');

// State
let token = localStorage.getItem('erp_token');
let currentUser = null;

// Initialization
async function init() {
  document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US', { 
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
  });

  // Set default date for attendance
  const today = new Date().toISOString().split('T')[0];
  const attendanceDateInput = document.getElementById('attendance-date');
  if(attendanceDateInput) attendanceDateInput.value = today;

  if (token) {
    await loadUserProfile();
  } else {
    showLogin();
  }
}

// UI State Management
function showLogin() {
  dashboardView.classList.remove('active');
  dashboardView.classList.add('hidden');
  loginView.classList.remove('hidden');
  loginView.classList.add('active');
}

function showDashboard() {
  loginView.classList.remove('active');
  loginView.classList.add('hidden');
  dashboardView.classList.remove('hidden');
  dashboardView.classList.add('active');
  loadDashboardData();
}

async function loadDashboardData() {
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/dashboard/`, { headers });
    if (!res.ok) throw new Error('Failed to fetch dashboard data');
    const data = await res.json();
    
    // Update Stats
    document.getElementById('stat-total-students').textContent = data.stats.total_students.toLocaleString();
    document.getElementById('stat-students-trend').textContent = data.stats.students_trend;
    
    document.getElementById('stat-avg-attendance').textContent = data.stats.average_attendance + '%';
    document.getElementById('stat-attendance-trend').textContent = data.stats.attendance_trend;
    
    document.getElementById('stat-upcoming-events').textContent = data.stats.upcoming_events;
    document.getElementById('stat-events-subtext').textContent = data.stats.events_subtext;

    // Update Insights
    const container = document.getElementById('insights-container');
    if (container) {
      container.innerHTML = '';
      
      data.insights.forEach((insight, index) => {
        const typeColor = insight.type === 'positive' ? 'green' : 
                          insight.type === 'negative' ? 'red' : 'yellow';
        
        const el = document.createElement('div');
        el.className = `insight-item fade-in-up delay-${5 + index}`;
        el.innerHTML = `
          <span class="dot ${typeColor}"></span>
          <p>${insight.text}</p>
        `;
        container.appendChild(el);
      });
    }
  } catch (err) {
    console.error('Error loading dashboard data:', err);
  }
}

// API Integration
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const submitBtn = loginForm.querySelector('button');
  
  submitBtn.disabled = true;
  submitBtn.textContent = 'Authenticating...';

  try {
    const formData = new URLSearchParams();
    formData.append('username', email);
    formData.append('password', password);

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData
    });

    if (!res.ok) throw new Error('Invalid credentials');
    
    const data = await res.json();
    token = data.access_token;
    localStorage.setItem('erp_token', token);
    
    await loadUserProfile();
    
  } catch (err) {
    loginError.textContent = err.message || 'Login failed check connection.';
    // Simulate simple subtle shake effect on error
    loginForm.closest('.login-container').style.transform = 'translateX(10px)';
    setTimeout(() => loginForm.closest('.login-container').style.transform = 'perspective(1000px)', 150);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign In to Dashboard';
  }
});

// Registration Form Logic
const registerForm = document.getElementById('register-form');
const showRegisterLink = document.getElementById('show-register-link');
const showLoginLink = document.getElementById('show-login-link');
const regRoleSelect = document.getElementById('reg-role');
const regSubjectGroup = document.getElementById('reg-subject-group');

if (showRegisterLink && showLoginLink) {
  showRegisterLink.addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    document.querySelector('.subtitle').textContent = "Create your account.";
  });

  showLoginLink.addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    document.querySelector('.subtitle').textContent = "Welcome back, please sign in.";
  });
}

if (regRoleSelect) {
  regRoleSelect.addEventListener('change', (e) => {
    if (e.target.value === 'teacher') {
      regSubjectGroup.style.display = 'block';
    } else {
      regSubjectGroup.style.display = 'none';
    }
  });
}

if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorMsg = document.getElementById('register-error');
    errorMsg.textContent = '';
    
    const name = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const role = document.getElementById('reg-role').value;
    const subject = document.getElementById('reg-subject').value;
    const password = document.getElementById('reg-password').value;
    const submitBtn = registerForm.querySelector('button');
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering...';

    try {
      const payload = {
        email: email,
        password: password,
        full_name: name,
        role: role,
        is_active: true
      };
      
      if (role === 'teacher') {
        payload.subject = subject;
      }

      const res = await fetch(`${API_BASE}/users/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Registration failed');
      }
      
      alert('Registration successful! Please login.');
      showLoginLink.click(); // go back to login form
      
    } catch (err) {
      errorMsg.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Register';
    }
  });
}

async function loadUserProfile() {
  try {
    const res = await fetch(`${API_BASE}/users/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!res.ok) throw new Error('Token expired');
    
    currentUser = await res.json();
    
    // Update Dashboard UI
    document.getElementById('user-name').textContent = currentUser.full_name || currentUser.email;
    document.getElementById('user-role').textContent = currentUser.role;

    if (currentUser.role === 'student') {
      document.querySelectorAll('.nav-item').forEach(el => el.style.display = 'none');
      const navMyReport = document.getElementById('nav-my-report');
      if (navMyReport) navMyReport.style.display = 'flex'; // It's a flex item
      switchView('my-report');
      loadMyReport();
    } else {
      document.querySelectorAll('.nav-item').forEach(el => el.style.display = 'flex');
      const navMyReport = document.getElementById('nav-my-report');
      if (navMyReport) navMyReport.style.display = 'none';
      
      const navFac = document.getElementById('nav-faculty');
      if (currentUser.role !== 'admin' && navFac) navFac.style.display = 'none';
      switchView('dashboard');
    }
    
    showDashboard();
    
    // Add cool entrance animation to cards by removing and re-adding classes
    const cards = document.querySelectorAll('.stat-card, .large-card');
    cards.forEach(card => {
      card.style.animation = 'none';
      card.offsetHeight; /* trigger reflow */
      card.style.animation = null; 
    });

  } catch (err) {
    console.error(err);
    logout();
  }
}

// Logout
function logout() {
  token = null;
  currentUser = null;
  localStorage.removeItem('erp_token');
  loginForm.reset();
  showLogin();
}

logoutBtn.addEventListener('click', logout);

// Initialize App
init();

// Mobile Navigation Toggle
const mobileBtn = document.getElementById('mobile-menu-btn');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');

function toggleSidebar() {
  sidebar.classList.toggle('show');
  sidebarOverlay.classList.toggle('active');
}

if (mobileBtn && sidebarOverlay) {
  mobileBtn.addEventListener('click', toggleSidebar);
  sidebarOverlay.addEventListener('click', toggleSidebar);
}

// Navigation Logic
const views = ['dashboard', 'students', 'attendance', 'academics', 'fees', 'my-report'];
const navItems = {
  dashboard: { nav: document.getElementById('nav-dashboard'), content: document.getElementById('dashboard-content'), title: 'Overview' },
  students: { nav: document.getElementById('nav-students'), content: document.getElementById('students-content'), title: 'Student Directory' },
  attendance: { nav: document.getElementById('nav-attendance'), content: document.getElementById('attendance-content'), title: 'Attendance' },
  academics: { nav: document.getElementById('nav-academics'), content: document.getElementById('academics-content'), title: 'Academics' },
  fees: { nav: document.getElementById('nav-fees'), content: document.getElementById('fees-content'), title: 'Fees Management' },
  faculty: { nav: document.getElementById('nav-faculty'), content: document.getElementById('faculty-content'), title: 'Faculty Directory' },
  'my-report': { nav: document.getElementById('nav-my-report'), content: document.getElementById('my-report-content'), title: 'My Progress Card' }
};

function switchView(viewName) {
  // Update nav active states
  Object.values(navItems).forEach(item => {
    if (item.nav) item.nav.classList.remove('active');
  });
  if (navItems[viewName]?.nav) navItems[viewName].nav.classList.add('active');

  // Update content visibility
  document.querySelectorAll('.views-content').forEach(el => {
    el.classList.add('hidden');
    el.classList.remove('active-content');
  });
  
  const activeContent = navItems[viewName]?.content;
  if (activeContent) {
    activeContent.classList.remove('hidden');
    activeContent.classList.add('active-content');
  }

  // Update title
  const viewTitle = document.getElementById('view-title');
  if (viewTitle) {
    viewTitle.textContent = navItems[viewName]?.title || 'Overview';
    // Re-trigger animation
    viewTitle.style.animation = 'none';
    viewTitle.offsetHeight;
    viewTitle.style.animation = null;
  }

  // Close sidebar on mobile if open
  if (sidebar?.classList.contains('show')) {
    toggleSidebar();
  }

  // Load contextual data
  if (viewName === 'students') {
    loadStudentsData();
  } else if (viewName === 'attendance') {
    loadClassesDropdown('attendance-class-select');
  } else if (viewName === 'academics') {
    loadClassesDropdown('marks-class-select');
  } else if (viewName === 'fees') {
    loadClassesDropdown('fee-class-filter');
    loadFeesSummary();
    loadFeesData();
    loadFeeStructures();
  } else if (viewName === 'faculty') {
    loadFacultyData();
  }
}

// Add click listeners
Object.keys(navItems).forEach(key => {
  if (navItems[key].nav) {
    navItems[key].nav.addEventListener('click', (e) => {
      e.preventDefault();
      switchView(key);
    });
  }
});

let allStudents = [];

async function loadStudentsData() {
  const tbody = document.getElementById('students-table-body');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Loading students...</td></tr>';
  
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/students/`, { headers });
    if (!res.ok) throw new Error('Failed to fetch students data');
    allStudents = await res.json();
    
    renderStudentsTable(allStudents);
  } catch (err) {
    console.error('Error loading students:', err);
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--danger);">Error loading student data.</td></tr>';
  }
}

function renderStudentsTable(students) {
  const tbody = document.getElementById('students-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  if (students.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 2rem;">No students found</td></tr>';
    return;
  }

  students.forEach(student => {
    const tr = document.createElement('tr');
    
    // Make roll number clickable
    const rollContent = student.roll_number 
      ? `<span class="clickable-roll" data-id="${student.id}">${student.roll_number}</span>` 
      : '-';
      
    tr.innerHTML = `
      <td>#${student.id}</td>
      <td><strong>${student.name}</strong></td>
      <td>${rollContent}</td>
      <td><span class="badge" style="background: rgba(255,255,255,0.1); padding: 4px 10px; border-radius: 12px; font-size: 0.85em;">${student.class_name}</span></td>
      <td>
        <button class="btn-icon edit-btn" style="padding: 4px 8px; font-size: 0.8em; margin-right: 4px;">Edit</button>
        <button class="btn-icon delete-btn" style="padding: 4px 8px; font-size: 0.8em; color: var(--danger);">Delete</button>
      </td>
    `;
    
    // Add event listener to the clickable roll number
    const rollEl = tr.querySelector('.clickable-roll');
    if (rollEl) {
      rollEl.addEventListener('click', () => showStudentReport(student));
    }
    
    // Add event listeners for Edit and Delete
    const editBtn = tr.querySelector('.edit-btn');
    if (editBtn) editBtn.addEventListener('click', () => openStudentForm(student));
    
    const deleteBtn = tr.querySelector('.delete-btn');
    if (deleteBtn) deleteBtn.addEventListener('click', () => deleteStudent(student.id));
    
    tbody.appendChild(tr);
  });
}

// Student Search Logic
const searchInput = document.getElementById('student-search-input');
if (searchInput) {
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    if (!query) {
      renderStudentsTable(allStudents);
      return;
    }
    const filtered = allStudents.filter(s => 
      (s.name && s.name.toLowerCase().includes(query)) ||
      (s.roll_number && s.roll_number.toLowerCase().includes(query)) ||
      (s.class_name && s.class_name.toLowerCase().includes(query))
    );
    renderStudentsTable(filtered);
  });
}

// PDF Upload Logic
const uploadPdfBtn = document.getElementById('upload-pdf-btn');
const pdfUploadInput = document.getElementById('pdf-upload-input');

if (uploadPdfBtn && pdfUploadInput) {
  uploadPdfBtn.addEventListener('click', () => {
    pdfUploadInput.click();
  });

  pdfUploadInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    const originalText = uploadPdfBtn.textContent;
    uploadPdfBtn.textContent = 'Uploading...';
    uploadPdfBtn.disabled = true;

    try {
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/students/upload`, {
        method: 'POST',
        headers,
        body: formData
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || 'Upload failed');
      }

      alert('Student parsed and added successfully!');
      loadStudentsData(); // Refresh the table
    } catch (err) {
      console.error(err);
      alert(err.message);
    } finally {
      uploadPdfBtn.textContent = originalText;
      uploadPdfBtn.disabled = false;
      pdfUploadInput.value = ''; // Reset input
    }
  });
}

// Student Report Modal Logic
const studentModal = document.getElementById('student-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalStudentName = document.getElementById('modal-student-name');
const modalStudentDetails = document.getElementById('modal-student-details');

function showStudentReport(student) {
  if (!studentModal) return;
  
  modalStudentName.textContent = student.name + " - Report";
  
  // Calculate Attendance Overview
  let attendanceHTML = '<div class="detail-item" style="grid-column: span 2;"><div class="detail-label">Attendance</div><div class="detail-value" style="font-size: 14px;">No records found.</div></div>';
  if (student.attendance_records && student.attendance_records.length > 0) {
    const total = student.attendance_records.length;
    const present = student.attendance_records.filter(r => r.status.toLowerCase() === 'present').length;
    const percentage = Math.round((present / total) * 100);
    attendanceHTML = `
      <div class="detail-item" style="grid-column: span 2;">
        <div class="detail-label">Attendance Overview</div>
        <div class="detail-value" style="display: flex; gap: 20px; align-items: center; margin-top: 8px;">
          <div style="font-size: 28px; font-weight: 800; color: var(--success);">${percentage}%</div>
          <div style="font-size: 14px; color: var(--text-secondary); background: rgba(255,255,255,0.5); padding: 4px 12px; border-radius: 12px;">Present: <strong>${present}</strong> / Total: <strong>${total}</strong> days</div>
        </div>
      </div>
    `;
  }

  // Calculate Marks / Academics Overview
  let marksHTML = '<div class="detail-item" style="grid-column: span 2;"><div class="detail-label">Academics Performance</div><div class="detail-value" style="font-size: 14px;">No records found.</div></div>';
  if (student.marks_records && student.marks_records.length > 0) {
    let rows = student.marks_records.map(m => `
      <tr>
        <td style="padding: 10px 8px; border-bottom: 1px solid rgba(0,0,0,0.05);">${m.subject}</td>
        <td style="padding: 10px 8px; border-bottom: 1px solid rgba(0,0,0,0.05);"><span class="badge" style="background: rgba(255,255,255,0.4); border: none; padding: 2px 8px;">${m.exam_type}</span></td>
        <td style="padding: 10px 8px; border-bottom: 1px solid rgba(0,0,0,0.05); font-weight: 700; color: var(--text-primary);">${m.score} / ${m.max_score}</td>
      </tr>
    `).join('');
    
    marksHTML = `
      <div class="detail-item" style="grid-column: span 2;">
        <div class="detail-label">Academics Performance</div>
        <table style="width: 100%; margin-top: 12px; font-size: 14px; border-collapse: collapse;">
          <thead>
            <tr>
              <th style="padding: 8px; text-align: left; border-bottom: 2px dashed rgba(0,0,0,0.1); color: var(--text-secondary); font-size: 12px; text-transform: uppercase;">Subject</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px dashed rgba(0,0,0,0.1); color: var(--text-secondary); font-size: 12px; text-transform: uppercase;">Exam Type</th>
              <th style="padding: 8px; text-align: left; border-bottom: 2px dashed rgba(0,0,0,0.1); color: var(--text-secondary); font-size: 12px; text-transform: uppercase;">Score</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    `;
  }

  // Format the student data
  const detailsHTML = `
    <div class="student-detail-grid">
      <div class="detail-item">
        <div class="detail-label">Roll Number</div>
        <div class="detail-value">${student.roll_number || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Class / Branch</div>
        <div class="detail-value">${student.class_name || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Father's Name</div>
        <div class="detail-value">${student.father_name || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Phone Number</div>
        <div class="detail-value">${student.phone_number || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Email</div>
        <div class="detail-value">${student.email || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Date of Birth</div>
        <div class="detail-value">${student.dob || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Gender</div>
        <div class="detail-value">${student.gender || 'N/A'}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Category</div>
        <div class="detail-value">${student.category || 'N/A'}</div>
      </div>
      <div class="detail-item" style="grid-column: span 2;">
        <div class="detail-label">Address</div>
        <div class="detail-value" style="font-size: 14px;">${student.address || 'N/A'}</div>
      </div>
      ${attendanceHTML}
      ${marksHTML}
    </div>
  `;
  
  modalStudentDetails.innerHTML = detailsHTML;
  
  // Show modal
  studentModal.classList.remove('hidden');
}

async function loadMyReport() {
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/students/me`, { headers });
    if (!res.ok) throw new Error('Failed to load my report');
    
    const student = await res.json();
    const container = document.getElementById('student-own-report-container');
    if (!container) return;

    // Use similar logic as showStudentReport
    let attendanceHTML = '<div class="detail-item" style="grid-column: span 2;"><div class="detail-label">Attendance</div><div class="detail-value" style="font-size: 14px;">No records found.</div></div>';
    if (student.attendance_records && student.attendance_records.length > 0) {
      const total = student.attendance_records.length;
      const present = student.attendance_records.filter(r => r.status.toLowerCase() === 'present').length;
      const percentage = Math.round((present / total) * 100);
      attendanceHTML = `
        <div class="detail-item" style="grid-column: span 2;">
          <div class="detail-label">Attendance Overview</div>
          <div class="detail-value" style="display: flex; gap: 20px; align-items: center; margin-top: 8px;">
            <div style="font-size: 28px; font-weight: 800; color: var(--success);">${percentage}%</div>
            <div style="font-size: 14px; color: var(--text-secondary); background: rgba(255,255,255,0.5); padding: 4px 12px; border-radius: 12px;">Present: <strong>${present}</strong> / Total: <strong>${total}</strong> days</div>
          </div>
        </div>
      `;
    }

    let marksHTML = '<div class="detail-item" style="grid-column: span 2;"><div class="detail-label">Academics Performance</div><div class="detail-value" style="font-size: 14px;">No records found.</div></div>';
    if (student.marks_records && student.marks_records.length > 0) {
      let rows = student.marks_records.map(m => `
        <tr>
          <td style="padding: 10px 8px; border-bottom: 1px solid rgba(0,0,0,0.05);">${m.subject}</td>
          <td style="padding: 10px 8px; border-bottom: 1px solid rgba(0,0,0,0.05);"><span class="badge" style="background: rgba(255,255,255,0.4); border: none; padding: 2px 8px;">${m.exam_type}</span></td>
          <td style="padding: 10px 8px; border-bottom: 1px solid rgba(0,0,0,0.05); font-weight: 700; color: var(--text-primary);">${m.score} / ${m.max_score}</td>
        </tr>
      `).join('');
      marksHTML = `
        <div class="detail-item" style="grid-column: span 2;">
          <div class="detail-label">Academics Performance</div>
          <table style="width: 100%; margin-top: 12px; font-size: 14px; border-collapse: collapse;">
            <thead>
              <tr>
                <th style="padding: 8px; text-align: left; border-bottom: 2px dashed rgba(0,0,0,0.1); color: var(--text-secondary); font-size: 12px; text-transform: uppercase;">Subject</th>
                <th style="padding: 8px; text-align: left; border-bottom: 2px dashed rgba(0,0,0,0.1); color: var(--text-secondary); font-size: 12px; text-transform: uppercase;">Exam Type</th>
                <th style="padding: 8px; text-align: left; border-bottom: 2px dashed rgba(0,0,0,0.1); color: var(--text-secondary); font-size: 12px; text-transform: uppercase;">Score</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    const detailsHTML = `
      <div class="large-card glass-panel" style="margin-bottom: 24px;">
        <h3>My Progress Card: ${student.name}</h3>
        <p style="color: var(--text-secondary); margin-bottom: 20px;">View your academic progress, attendance, and details below.</p>
        <div class="student-detail-grid">
          <div class="detail-item">
            <div class="detail-label">Roll Number</div>
            <div class="detail-value">${student.roll_number || 'N/A'}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Class / Branch</div>
            <div class="detail-value">${student.class_name || 'N/A'}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Phone Number</div>
            <div class="detail-value">${student.phone_number || 'N/A'}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Date of Birth</div>
            <div class="detail-value">${student.dob || 'N/A'}</div>
          </div>
          ${attendanceHTML}
          ${marksHTML}
        </div>
      </div>
    `;
    container.innerHTML = detailsHTML;
  } catch (err) {
    console.error('Failed to load my report:', err);
    document.getElementById('student-own-report-container').innerHTML = `<p style="color:red;">Error loading report.</p>`;
  }
}

function hideStudentReport() {
  if (studentModal) {
    studentModal.classList.add('hidden');
  }
}

if (closeModalBtn) {
  closeModalBtn.addEventListener('click', hideStudentReport);
}

// Close modal when clicking outside
if (studentModal) {
  studentModal.addEventListener('click', (e) => {
    if (e.target === studentModal) {
      hideStudentReport();
    }
  });
}

// -------------------------------------------------------------
// Add / Edit Student Form Logic
// -------------------------------------------------------------
const addStudentBtn = document.getElementById('add-student-btn');
const studentFormModal = document.getElementById('student-form-modal');
const closeStudentFormBtn = document.getElementById('close-student-form-btn');
const cancelStudentFormBtn = document.getElementById('cancel-student-form-btn');
const studentForm = document.getElementById('student-form');
const studentFormTitle = document.getElementById('student-form-title');
const studentFormError = document.getElementById('student-form-error');

function openStudentForm(student = null) {
  studentFormError.textContent = '';
  
  if (student) {
    // Edit Mode
    studentFormTitle.textContent = 'Edit Student';
    document.getElementById('student-id').value = student.id;
    document.getElementById('student-name').value = student.name || '';
    document.getElementById('student-class').value = student.class_name || '';
    document.getElementById('student-roll').value = student.roll_number || '';
    document.getElementById('student-email').value = student.email || '';
    document.getElementById('student-phone').value = student.phone_number || '';
    document.getElementById('student-father').value = student.father_name || '';
  } else {
    // Add Mode
    studentFormTitle.textContent = 'Add Student';
    studentForm.reset();
    document.getElementById('student-id').value = '';
  }
  
  studentFormModal.classList.remove('hidden');
}

function closeStudentForm() {
  studentFormModal.classList.add('hidden');
}

if (addStudentBtn) addStudentBtn.addEventListener('click', () => openStudentForm());
if (closeStudentFormBtn) closeStudentFormBtn.addEventListener('click', closeStudentForm);
if (cancelStudentFormBtn) cancelStudentFormBtn.addEventListener('click', closeStudentForm);

if (studentFormModal) {
  studentFormModal.addEventListener('click', (e) => {
    if (e.target === studentFormModal) closeStudentForm();
  });
}

if (studentForm) {
  studentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    studentFormError.textContent = '';
    
    const id = document.getElementById('student-id').value;
    const isEdit = !!id;
    
    const payload = {
      name: document.getElementById('student-name').value,
      class_name: document.getElementById('student-class').value,
      roll_number: document.getElementById('student-roll').value || null,
      email: document.getElementById('student-email').value || null,
      phone_number: document.getElementById('student-phone').value || null,
      father_name: document.getElementById('student-father').value || null
    };
    
    const url = isEdit ? `${API_BASE}/students/${id}` : `${API_BASE}/students/`;
    const method = isEdit ? 'PUT' : 'POST';
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || 'Failed to save student');
      }
      
      closeStudentForm();
      loadStudentsData(); // refresh the list
    } catch (err) {
      studentFormError.textContent = err.message;
    }
  });
}

async function deleteStudent(id) {
  if (!confirm('Are you sure you want to delete this student?')) return;
  
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/students/${id}`, {
      method: 'DELETE',
      headers
    });
    
    if (!res.ok) {
      const errorData = await res.json();
      throw new Error(errorData.detail || 'Failed to delete student');
    }
    
    loadStudentsData(); // refresh
  } catch (err) {
    alert(err.message);
  }
}

// -------------------------------------------------------------
// Attendance Logic
// -------------------------------------------------------------
async function loadClassesDropdown(selectId) {
  try {
    const select = document.getElementById(selectId);
    if (!select) return;
    
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    // Use the appropriate route based on selectId, but both return classes
    const route = selectId.includes('attendance') ? 'attendance' : 'marks';
    const res = await fetch(`${API_BASE}/${route}/classes`, { headers });
    
    if (!res.ok) throw new Error('Failed to fetch classes');
    const classes = await res.json();
    
    select.innerHTML = '<option value="" style="background: var(--bg-dark); color: var(--text-primary);">Select Class</option>';
    classes.forEach(c => {
      select.innerHTML += `<option value="${c}" style="background: var(--bg-dark); color: var(--text-primary);">${c}</option>`;
    });
  } catch (err) {
    console.error('Error loading classes:', err);
  }
}

const loadAttendanceBtn = document.getElementById('load-attendance-btn');
const saveAttendanceBtn = document.getElementById('save-attendance-btn');
const attendanceTableBody = document.getElementById('attendance-table-body');
let currentAttendanceData = [];

if (loadAttendanceBtn) {
  loadAttendanceBtn.addEventListener('click', async () => {
    const className = document.getElementById('attendance-class-select').value;
    const targetDate = document.getElementById('attendance-date').value;
    
    if (!className) {
      alert('Please select a class');
      return;
    }
    if (!targetDate) {
      alert('Please select a date');
      return;
    }
    
    attendanceTableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">Loading students...</td></tr>';
    
    try {
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/attendance/class/${className}?target_date=${targetDate}`, { headers });
      if (!res.ok) throw new Error('Failed to fetch students for attendance');
      
      currentAttendanceData = await res.json();
      renderAttendanceTable();
    } catch (err) {
      console.error(err);
      attendanceTableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color: var(--danger);">${err.message}</td></tr>`;
    }
  });
}

function renderAttendanceTable() {
  if (!attendanceTableBody) return;
  attendanceTableBody.innerHTML = '';
  
  if (currentAttendanceData.length === 0) {
    attendanceTableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No students found in this class</td></tr>';
    saveAttendanceBtn.classList.add('hidden');
    return;
  }
  
  currentAttendanceData.forEach(student => {
    const tr = document.createElement('tr');
    
    // Modern UI toggle button
    const isPresent = student.status.toLowerCase() === 'present';
    const statusBtnClass = isPresent ? 'btn-primary' : 'btn-primary';
    const statusBtnStyle = isPresent 
      ? 'background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.5); padding: 6px 12px; width: 100px;' 
      : 'background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); padding: 6px 12px; width: 100px;';
    
    tr.innerHTML = `
      <td>${student.roll_number || '-'}</td>
      <td><strong>${student.name}</strong></td>
      <td>
        <button class="status-toggle-btn ${statusBtnClass}" data-id="${student.id}" data-status="${student.status}" style="${statusBtnStyle}">
          ${isPresent ? 'Present' : 'Absent'}
        </button>
      </td>
      <td>
        <input type="text" class="attendance-remarks" data-id="${student.id}" placeholder="Remarks (optional)" style="padding: 6px 10px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.2); color: var(--text-primary); width: 100%;">
      </td>
    `;
    
    const toggleBtn = tr.querySelector('.status-toggle-btn');
    toggleBtn.addEventListener('click', (e) => {
      const currentStatus = e.target.getAttribute('data-status');
      const newStatus = currentStatus === 'present' ? 'absent' : 'present';
      
      // Update local state
      const s = currentAttendanceData.find(x => x.id === student.id);
      if (s) s.status = newStatus;
      
      // Update UI
      e.target.setAttribute('data-status', newStatus);
      e.target.textContent = newStatus.charAt(0).toUpperCase() + newStatus.slice(1);
      
      if (newStatus === 'present') {
        e.target.style = 'background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.5); padding: 6px 12px; width: 100px;';
      } else {
        e.target.style = 'background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); padding: 6px 12px; width: 100px;';
      }
    });
    
    attendanceTableBody.appendChild(tr);
  });
  
  saveAttendanceBtn.classList.remove('hidden');
}

if (saveAttendanceBtn) {
  saveAttendanceBtn.addEventListener('click', async () => {
    const targetDate = document.getElementById('attendance-date').value;
    
    const records = currentAttendanceData.map(student => {
      const remarksInput = document.querySelector(`.attendance-remarks[data-id="${student.id}"]`);
      return {
        student_id: student.id,
        status: student.status,
        remarks: remarksInput ? remarksInput.value : null
      };
    });
    
    const payload = {
      date: targetDate,
      records: records
    };
    
    const originalText = saveAttendanceBtn.textContent;
    saveAttendanceBtn.textContent = 'Saving...';
    saveAttendanceBtn.disabled = true;
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(`${API_BASE}/attendance/bulk`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) throw new Error('Failed to save attendance');
      const result = await res.json();
      
      alert(`Success! Created ${result.created} and updated ${result.updated} records.`);
    } catch (err) {
      alert(err.message);
    } finally {
      saveAttendanceBtn.textContent = originalText;
      saveAttendanceBtn.disabled = false;
    }
  });
}

// -------------------------------------------------------------
// Marks / Academics Logic
// -------------------------------------------------------------
const loadMarksBtn = document.getElementById('load-marks-btn');
const saveMarksBtn = document.getElementById('save-marks-btn');
const marksTableBody = document.getElementById('marks-table-body');
let currentMarksData = [];

if (loadMarksBtn) {
  loadMarksBtn.addEventListener('click', async () => {
    const className = document.getElementById('marks-class-select').value;
    const subject = document.getElementById('marks-subject').value.trim();
    const examType = document.getElementById('marks-exam-type').value.trim();
    
    if (!className) { alert('Please select a class'); return; }
    if (!subject) { alert('Please enter a subject'); return; }
    if (!examType) { alert('Please enter an exam type'); return; }
    
    marksTableBody.innerHTML = '<tr><td colspan="3" style="text-align:center;">Loading students...</td></tr>';
    
    try {
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      const url = `${API_BASE}/marks/class/${className}?subject=${encodeURIComponent(subject)}&exam_type=${encodeURIComponent(examType)}`;
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error('Failed to fetch students for marks');
      
      currentMarksData = await res.json();
      renderMarksTable();
    } catch (err) {
      console.error(err);
      marksTableBody.innerHTML = `<tr><td colspan="3" style="text-align:center; color: var(--danger);">${err.message}</td></tr>`;
    }
  });
}

function renderMarksTable() {
  if (!marksTableBody) return;
  marksTableBody.innerHTML = '';
  
  if (currentMarksData.length === 0) {
    marksTableBody.innerHTML = '<tr><td colspan="3" style="text-align:center;">No students found in this class</td></tr>';
    saveMarksBtn.classList.add('hidden');
    return;
  }
  
  currentMarksData.forEach(student => {
    const tr = document.createElement('tr');
    
    tr.innerHTML = `
      <td>${student.roll_number || '-'}</td>
      <td><strong>${student.name}</strong></td>
      <td>
        <input type="number" step="0.1" min="0" max="100" class="student-score-input" data-id="${student.id}" value="${student.score !== null ? student.score : ''}" placeholder="Score (0-100)" style="padding: 8px 12px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.2); background: rgba(0,0,0,0.3); color: var(--text-primary); outline: none; width: 120px;">
      </td>
    `;
    
    marksTableBody.appendChild(tr);
  });
  
  saveMarksBtn.classList.remove('hidden');
}

if (saveMarksBtn) {
  saveMarksBtn.addEventListener('click', async () => {
    const subject = document.getElementById('marks-subject').value.trim();
    const examType = document.getElementById('marks-exam-type').value.trim();
    
    const records = [];
    let hasInvalidScore = false;
    
    currentMarksData.forEach(student => {
      const scoreInput = document.querySelector(`.student-score-input[data-id="${student.id}"]`);
      if (scoreInput && scoreInput.value !== '') {
        const val = parseFloat(scoreInput.value);
        if (isNaN(val) || val < 0 || val > 100) {
          hasInvalidScore = true;
          scoreInput.style.borderColor = 'var(--danger)';
        } else {
          scoreInput.style.borderColor = 'rgba(255,255,255,0.2)';
          records.push({
            student_id: student.id,
            score: val
          });
        }
      }
    });
    
    if (hasInvalidScore) {
      alert('Please enter valid scores between 0 and 100.');
      return;
    }
    
    if (records.length === 0) {
      alert('No scores to save.');
      return;
    }
    
    const payload = {
      subject: subject,
      exam_type: examType,
      max_score: 100.0,
      records: records
    };
    
    const originalText = saveMarksBtn.textContent;
    saveMarksBtn.textContent = 'Saving...';
    saveMarksBtn.disabled = true;
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(`${API_BASE}/marks/bulk`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) throw new Error('Failed to save marks');
      const result = await res.json();
      
      alert(`Success! Created ${result.created} and updated ${result.updated} mark records.`);
    } catch (err) {
      alert(err.message);
    } finally {
      saveMarksBtn.textContent = originalText;
      saveMarksBtn.disabled = false;
    }
  });
}

// -------------------------------------------------------------
// Faculty Directory Logic
// -------------------------------------------------------------
async function loadFacultyData() {
  const tbody = document.getElementById('faculty-table-body');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">Loading faculty...</td></tr>';
  
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/users/faculty`, { headers });
    if (!res.ok) throw new Error('Failed to fetch faculty data');
    const faculty = await res.json();
    
    renderFacultyTable(faculty);
  } catch (err) {
    console.error('Error loading faculty:', err);
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--danger);">Error loading faculty data. (Admins only)</td></tr>';
  }
}

function renderFacultyTable(faculty) {
  const tbody = document.getElementById('faculty-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  if (faculty.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 2rem;">No teachers found</td></tr>';
    return;
  }

  faculty.forEach(teacher => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${teacher.full_name || 'No Name'}</strong></td>
      <td>${teacher.email}</td>
      <td><span class="badge" style="background: rgba(255,255,255,0.1); padding: 4px 10px; border-radius: 12px; font-size: 0.85em;">${teacher.subject || '-'}</span></td>
      <td><span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.5); padding: 4px 10px; border-radius: 12px; font-size: 0.85em;">${teacher.is_active ? 'Active' : 'Inactive'}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// -------------------------------------------------------------
// Fees Management Logic
// -------------------------------------------------------------
const loadFeesBtn = document.getElementById('load-fees-btn');
const assignBulkFeeBtn = document.getElementById('assign-bulk-fee-btn');
const bulkFeeModal = document.getElementById('bulk-fee-modal');
const closeBulkFeeModalBtn = document.getElementById('close-bulk-fee-modal-btn');
const bulkFeeForm = document.getElementById('bulk-fee-form');

const feePaymentModal = document.getElementById('fee-payment-modal');
const closeFeeModalBtn = document.getElementById('close-fee-modal-btn');
const feePaymentForm = document.getElementById('fee-payment-form');

let currentFeesData = [];

async function loadFeesSummary() {
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/fees/reports/summary`, { headers });
    if (res.ok) {
      const summary = await res.json();
      document.getElementById('fee-total-expected').textContent = `₹${summary.total_expected.toLocaleString()}`;
      document.getElementById('fee-total-collected').textContent = `₹${summary.total_collected.toLocaleString()}`;
      document.getElementById('fee-total-pending').textContent = `₹${summary.total_pending.toLocaleString()}`;
    }
    await loadFeeAnalytics();
  } catch (err) {
    console.error('Failed to load fee summary:', err);
  }
}

async function loadFeeAnalytics() {
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/fees/reports/analytics`, { headers });
    if (res.ok) {
      const analytics = await res.json();
      const efficiencyEl = document.getElementById('fee-efficiency');
      if (efficiencyEl) efficiencyEl.textContent = `${analytics.collection_efficiency_percent}%`;
      
      const revContainer = document.getElementById('revenue-trend-content');
      if (revContainer) {
          revContainer.innerHTML = '';
          for (const [month, amt] of Object.entries(analytics.monthly_revenue_trend)) {
              revContainer.innerHTML += `<div style="display:flex; justify-content:space-between; border-bottom: 1px solid rgba(255,255,255,0.05); padding: 4px 0;"><span>${month}</span><strong>₹${amt.toLocaleString()}</strong></div>`;
          }
          if (Object.keys(analytics.monthly_revenue_trend).length === 0) revContainer.innerHTML = 'No data available.';
      }

      const defContainer = document.getElementById('defaulters-content');
      if (defContainer) {
          defContainer.innerHTML = '';
          for (const [cls, count] of Object.entries(analytics.defaulters_by_class)) {
              defContainer.innerHTML += `<div style="display:flex; justify-content:space-between; border-bottom: 1px solid rgba(255,255,255,0.05); padding: 4px 0;"><span>Class ${cls}</span><strong style="color:var(--danger);">${count} Students</strong></div>`;
          }
          if (Object.keys(analytics.defaulters_by_class).length === 0) defContainer.innerHTML = 'No defaulters found.';
      }
    }
  } catch (err) {
    console.error('Failed to load fee analytics:', err);
  }
}

async function loadFeesData() {
  const tbody = document.getElementById('fees-table-body');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Loading fees...</td></tr>';
  
  const classFilter = document.getElementById('fee-class-filter').value;
  const statusFilter = document.getElementById('fee-status-filter').value;
  
  let url = `${API_BASE}/fees/records?`;
  if (classFilter) url += `class_name=${encodeURIComponent(classFilter)}&`;
  if (statusFilter) url += `status=${encodeURIComponent(statusFilter)}&`;
  
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error('Failed to fetch fees data');
    
    currentFeesData = await res.json();
    
    // For student names, we might need a quick lookup if the fee response doesn't include it. 
    // In our backend, fee record has student_id. Let's lookup names.
    if (allStudents.length === 0) {
      const sRes = await fetch(`${API_BASE}/students/`, { headers });
      if (sRes.ok) allStudents = await sRes.json();
    }
    
    renderFeesTable();
  } catch (err) {
    console.error('Error loading fees:', err);
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color: var(--danger);">Error loading fee data.</td></tr>';
  }
}

function renderFeesTable() {
  const tbody = document.getElementById('fees-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  
  if (currentFeesData.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 2rem;">No fee records found</td></tr>';
    return;
  }
  
  currentFeesData.forEach(fee => {
    const tr = document.createElement('tr');
    
    const student = allStudents.find(s => s.id === fee.student_id);
    const studentName = student ? student.name : `Student #${fee.student_id}`;
    const studentRoll = student ? student.roll_number : '-';
    
    let statusStyle = '';
    if (fee.status === 'Paid') statusStyle = 'background: rgba(16, 185, 129, 0.2); color: #34d399;';
    else if (fee.status === 'Pending') statusStyle = 'background: rgba(245, 158, 11, 0.2); color: #fbbf24;'; // Yellowish for Pending
    else if (fee.status === 'Overdue') statusStyle = 'background: rgba(239, 68, 68, 0.2); color: #f87171;'; // Red for Overdue
    else statusStyle = 'background: rgba(59, 130, 246, 0.2); color: #60a5fa;'; // Blue for Partial
    
    const discount = fee.discount || 0;
    const lateFee = fee.late_fee || 0;
    const netAmount = fee.amount - discount + lateFee;
    
    let amountHtml = `<div><strong>₹${netAmount}</strong></div>`;
    if (discount > 0 || lateFee > 0) {
        amountHtml += `<div style="font-size: 11px; color: var(--text-secondary);">Base: ₹${fee.amount} | D: ₹${discount} | L: ₹${lateFee}</div>`;
    }

    // Determine what payments exist
    const hasPayments = fee.payments && fee.payments.length > 0;
    const lastPaymentId = hasPayments ? fee.payments[fee.payments.length - 1].id : null;

    tr.innerHTML = `
      <td>
        <div><strong>${studentName}</strong></div>
        <div style="font-size: 12px; color: var(--text-secondary);">${studentRoll}</div>
      </td>
      <td>
        <div>${fee.fee_type}</div>
        ${fee.installment_name ? `<div style="font-size: 12px; color: var(--text-secondary);">${fee.installment_name}</div>` : ''}
      </td>
      <td>${amountHtml}</td>
      <td><span class="badge" style="padding: 4px 10px; border-radius: 12px; font-size: 0.85em; ${statusStyle}">${fee.status}</span></td>
      <td>${fee.due_date}</td>
      <td style="display: flex; gap: 8px; flex-wrap: wrap;">
        ${fee.status !== 'Paid' ? `<button class="btn-primary pay-fee-btn" data-id="${fee.id}" data-amount="${netAmount}" style="padding: 4px 8px; font-size: 11px; width: auto; min-width: max-content;">Pay</button>` : ''}
        ${fee.status !== 'Paid' ? `<button class="btn-primary edit-mod-btn" data-id="${fee.id}" data-discount="${discount}" data-late="${lateFee}" style="background: rgba(255,255,255,0.1); padding: 4px 8px; font-size: 11px; width: auto; min-width: max-content;">Edit Mod</button>` : ''}
        ${fee.status !== 'Paid' ? `<button class="btn-primary remind-btn" data-id="${fee.id}" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; padding: 4px 8px; font-size: 11px; width: auto; min-width: max-content;">Remind</button>` : ''}
        ${hasPayments ? `<button class="btn-primary receipt-btn" data-payment="${lastPaymentId}" style="background: rgba(16, 185, 129, 0.2); color: #34d399; padding: 4px 8px; font-size: 11px; width: auto; min-width: max-content;">Receipt</button>` : ''}
      </td>
    `;
    
    const payBtn = tr.querySelector('.pay-fee-btn');
    if (payBtn) {
      payBtn.addEventListener('click', (e) => {
        document.getElementById('payment-fee-record-id').value = fee.id;
        // Amount due is net amount minus what's already paid
        const paidSoFar = (fee.payments || []).reduce((acc, p) => acc + p.amount, 0);
        document.getElementById('payment-amount').value = (netAmount - paidSoFar).toFixed(2);
        document.getElementById('payment-transaction').value = '';
        document.getElementById('payment-remarks').value = '';
        document.getElementById('fee-payment-modal').classList.remove('hidden');
      });
    }

    const editModBtn = tr.querySelector('.edit-mod-btn');
    if (editModBtn) {
      editModBtn.addEventListener('click', () => {
        document.getElementById('mod-fee-record-id').value = fee.id;
        document.getElementById('mod-discount').value = discount;
        document.getElementById('mod-late-fee').value = lateFee;
        document.getElementById('fee-modifiers-modal').classList.remove('hidden');
      });
    }

    const remindBtn = tr.querySelector('.remind-btn');
    if (remindBtn) remindBtn.addEventListener('click', () => sendReminder(fee.id));

    const receiptBtn = tr.querySelector('.receipt-btn');
    if (receiptBtn) receiptBtn.addEventListener('click', (e) => showReceipt(e.target.dataset.payment));

    tbody.appendChild(tr);
  });
}

async function sendReminder(recordId) {
    try {
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
        const res = await fetch(`${API_BASE}/fees/records/${recordId}/remind`, { method: 'POST', headers });
        if (!res.ok) throw new Error('Failed to send reminder');
        const data = await res.json();
        alert(data.message);
    } catch (err) {
        alert(err.message);
    }
}

async function showReceipt(paymentId) {
    try {
        const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
        const res = await fetch(`${API_BASE}/fees/payments/${paymentId}/receipt`, { headers });
        if (!res.ok) throw new Error('Failed to load receipt');
        const data = await res.json();
        
        const content = document.getElementById('receipt-content');
        content.innerHTML = `
            <div style="text-align: center; border-bottom: 1px dashed #ccc; padding-bottom: 10px; margin-bottom: 15px;">
                <h2 style="margin:0; font-family: sans-serif;">Nexus ERP</h2>
                <div style="font-size: 12px; color: #666;">Payment Receipt</div>
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px; text-align: left;">
                <tr><td style="padding: 4px;"><strong>Receipt No:</strong></td><td>${data.receipt_no}</td></tr>
                <tr><td style="padding: 4px;"><strong>Date:</strong></td><td>${new Date(data.date).toLocaleString()}</td></tr>
                <tr><td style="padding: 4px;"><strong>Student:</strong></td><td>${data.student_name} (${data.class_name})</td></tr>
                <tr><td style="padding: 4px;"><strong>Fee Type:</strong></td><td>${data.fee_type}</td></tr>
                <tr><td style="padding: 4px;"><strong>Payment Method:</strong></td><td>${data.payment_method}</td></tr>
                <tr><td style="padding: 4px;"><strong>Transaction ID:</strong></td><td>${data.transaction_id || 'N/A'}</td></tr>
                <tr><td colspan="2" style="border-top: 1px dashed #ccc; padding: 10px 0;"></td></tr>
                <tr><td style="padding: 4px; font-size: 18px;"><strong>Amount Paid:</strong></td><td style="font-size: 18px;"><strong>₹${data.amount_paid}</strong></td></tr>
            </table>
            <div style="text-align: center; margin-top: 20px; font-size: 12px; color: #888;">
                Thank you for your payment!
            </div>
        `;
        document.getElementById('receipt-modal').classList.remove('hidden');
    } catch (err) {
        alert(err.message);
    }
}

if (loadFeesBtn) {
  loadFeesBtn.addEventListener('click', loadFeesData);
}

// Bulk Assign Logic
if (assignBulkFeeBtn) {
  assignBulkFeeBtn.addEventListener('click', () => {
    bulkFeeForm.reset();
    bulkFeeModal.classList.remove('hidden');
  });
}

if (closeBulkFeeModalBtn) {
  closeBulkFeeModalBtn.addEventListener('click', () => bulkFeeModal.classList.add('hidden'));
}

if (bulkFeeModal) {
  bulkFeeModal.addEventListener('click', (e) => {
    if (e.target === bulkFeeModal) bulkFeeModal.classList.add('hidden');
  });
}

if (bulkFeeForm) {
  bulkFeeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      class_name: document.getElementById('bulk-fee-class').value,
      fee_type: document.getElementById('bulk-fee-type').value,
      installment_name: document.getElementById('bulk-fee-installment').value || null,
      amount: parseFloat(document.getElementById('bulk-fee-amount').value),
      due_date: document.getElementById('bulk-fee-due').value
    };
    
    const submitBtn = bulkFeeForm.querySelector('button');
    submitBtn.textContent = 'Assigning...';
    submitBtn.disabled = true;
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(`${API_BASE}/fees/assign-bulk`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || 'Failed to assign fees');
      }
      
      alert('Fees assigned successfully!');
      bulkFeeModal.classList.add('hidden');
      loadFeesSummary();
      loadFeesData();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.textContent = 'Assign Fee';
      submitBtn.disabled = false;
    }
  });
}

// Payment Logic
if (closeFeeModalBtn) {
  closeFeeModalBtn.addEventListener('click', () => feePaymentModal.classList.add('hidden'));
}

if (feePaymentModal) {
  feePaymentModal.addEventListener('click', (e) => {
    if (e.target === feePaymentModal) feePaymentModal.classList.add('hidden');
  });
}

if (feePaymentForm) {
  feePaymentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const recordId = document.getElementById('payment-fee-record-id').value;
    const payload = {
      amount: parseFloat(document.getElementById('payment-amount').value),
      payment_method: document.getElementById('payment-method').value,
      transaction_id: document.getElementById('payment-transaction').value || null,
      remarks: document.getElementById('payment-remarks').value || null
    };
    
    const submitBtn = feePaymentForm.querySelector('button');
    submitBtn.textContent = 'Processing...';
    submitBtn.disabled = true;
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(`${API_BASE}/fees/records/${recordId}/payments`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || 'Payment failed');
      }
      
      alert('Payment recorded successfully!');
      feePaymentModal.classList.add('hidden');
      loadFeesSummary();
      loadFeesData();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.textContent = 'Record Payment';
      submitBtn.disabled = false;
    }
  });
}

// Fee Structures Logic
const addFeeStructureBtn = document.getElementById('add-fee-structure-btn');
const feeStructureModal = document.getElementById('fee-structure-modal');
const closeFeeStructureModalBtn = document.getElementById('close-fee-structure-modal-btn');
const feeStructureForm = document.getElementById('fee-structure-form');
const feeStructuresTableBody = document.getElementById('fee-structures-table-body');

async function loadFeeStructures() {
  if (!feeStructuresTableBody) return;
  feeStructuresTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Loading structures...</td></tr>';
  
  try {
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
    const res = await fetch(`${API_BASE}/fees/structures`, { headers });
    if (!res.ok) throw new Error('Failed to fetch fee structures');
    
    const structures = await res.json();
    feeStructuresTableBody.innerHTML = '';
    if (structures.length === 0) {
      feeStructuresTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 2rem;">No fee structures defined</td></tr>';
      return;
    }
    
    structures.forEach(s => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${s.name}</strong></td>
        <td>${s.fee_type}</td>
        <td><strong>₹${s.amount}</strong></td>
        <td>${s.class_name || 'All'}</td>
        <td>${s.session || '-'}</td>
      `;
      feeStructuresTableBody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    feeStructuresTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; color: var(--danger);">Error loading fee structures.</td></tr>';
  }
}

if (addFeeStructureBtn) {
  addFeeStructureBtn.addEventListener('click', () => {
    if (feeStructureForm) feeStructureForm.reset();
    if (feeStructureModal) feeStructureModal.classList.remove('hidden');
  });
}

if (closeFeeStructureModalBtn) closeFeeStructureModalBtn.addEventListener('click', () => feeStructureModal.classList.add('hidden'));

if (feeStructureModal) {
  feeStructureModal.addEventListener('click', (e) => {
    if (e.target === feeStructureModal) feeStructureModal.classList.add('hidden');
  });
}

if (feeStructureForm) {
  feeStructureForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('fs-name').value,
      fee_type: document.getElementById('fs-type').value,
      amount: parseFloat(document.getElementById('fs-amount').value),
      class_name: document.getElementById('fs-class').value || null,
      session: document.getElementById('fs-session').value || null,
      fine_type: document.getElementById('fs-fine-type').value,
      fine_amount: parseFloat(document.getElementById('fs-fine-amount').value) || 0,
      fine_grace_period_days: parseInt(document.getElementById('fs-fine-grace').value) || 0
    };
    
    const submitBtn = feeStructureForm.querySelector('button');
    submitBtn.textContent = 'Saving...';
    submitBtn.disabled = true;
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(`${API_BASE}/fees/structures`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) throw new Error('Failed to save fee structure');
      
      feeStructureModal.classList.add('hidden');
      loadFeeStructures();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.textContent = 'Save Structure';
      submitBtn.disabled = false;
    }
  });
}

// Fee Modifiers Logic
const feeModifiersModal = document.getElementById('fee-modifiers-modal');
const closeModifiersModalBtn = document.getElementById('close-modifiers-modal-btn');
const feeModifiersForm = document.getElementById('fee-modifiers-form');

if (closeModifiersModalBtn) closeModifiersModalBtn.addEventListener('click', () => feeModifiersModal.classList.add('hidden'));

if (feeModifiersModal) {
  feeModifiersModal.addEventListener('click', (e) => {
    if (e.target === feeModifiersModal) feeModifiersModal.classList.add('hidden');
  });
}

if (feeModifiersForm) {
  feeModifiersForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const recordId = document.getElementById('mod-fee-record-id').value;
    const payload = {
      discount: parseFloat(document.getElementById('mod-discount').value) || 0,
      late_fee: parseFloat(document.getElementById('mod-late-fee').value) || 0
    };
    
    const submitBtn = feeModifiersForm.querySelector('button');
    submitBtn.textContent = 'Updating...';
    submitBtn.disabled = true;
    
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      
      const res = await fetch(`${API_BASE}/fees/records/${recordId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload)
      });
      
      if (!res.ok) throw new Error('Failed to update fee record');
      
      feeModifiersModal.classList.add('hidden');
      loadFeesSummary();
      loadFeesData();
    } catch (err) {
      alert(err.message);
    } finally {
      submitBtn.textContent = 'Update';
      submitBtn.disabled = false;
    }
  });
}

const closeReceiptModalBtn = document.getElementById('close-receipt-modal-btn');
const receiptModal = document.getElementById('receipt-modal');

if (closeReceiptModalBtn) closeReceiptModalBtn.addEventListener('click', () => receiptModal.classList.add('hidden'));
if (receiptModal) {
  receiptModal.addEventListener('click', (e) => {
    if (e.target === receiptModal) receiptModal.classList.add('hidden');
  });
}
