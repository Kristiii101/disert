let editingTaskId = null;
let editModal = null;

document.addEventListener('DOMContentLoaded', () => {
    editModal = new bootstrap.Modal(document.getElementById('editModal'));
    checkAuth();
});

function showTab(tab) {
    document.getElementById('login-form').classList.toggle('d-none', tab !== 'login');
    document.getElementById('register-form').classList.toggle('d-none', tab !== 'register');
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');
    hideAuthError();
}

function showAuthError(msg) {
    const el = document.getElementById('auth-error');
    el.textContent = msg;
    el.classList.remove('d-none');
}

function hideAuthError() {
    document.getElementById('auth-error').classList.add('d-none');
}

function showTaskError(msg) {
    const el = document.getElementById('task-error');
    el.textContent = msg;
    el.classList.remove('d-none');
}

function hideTaskError() {
    document.getElementById('task-error').classList.add('d-none');
}

async function checkAuth() {
    const res = await fetch('/api/me');
    const data = await res.json();
    if (data.loggedIn) {
        showDashboard(data.username);
        loadTasks();
    } else {
        showAuthPanel();
    }
}

function showDashboard(username) {
    document.getElementById('auth-panel').classList.add('d-none');
    document.getElementById('dashboard').classList.remove('d-none');
    document.getElementById('welcome-msg').textContent = `Hello, ${username}`;
    document.getElementById('welcome-msg').classList.remove('d-none');
    document.getElementById('logout-btn').classList.remove('d-none');
    document.getElementById('logout-btn').onclick = handleLogout;
}

function showAuthPanel() {
    document.getElementById('auth-panel').classList.remove('d-none');
    document.getElementById('dashboard').classList.add('d-none');
    document.getElementById('welcome-msg').classList.add('d-none');
    document.getElementById('logout-btn').classList.add('d-none');
}

async function handleLogin(e) {
    e.preventDefault();
    hideAuthError();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) return showAuthError(data.error);
    showDashboard(data.username);
    loadTasks();
}

async function handleRegister(e) {
    e.preventDefault();
    hideAuthError();
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    if (password.length < 8) {
        return showAuthError('Password must be at least 8 characters long.');
    }
    const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) return showAuthError(data.error);
    showDashboard(data.username);
    loadTasks();
}

async function handleLogout() {
    await fetch('/api/logout', { method: 'POST' });
    document.getElementById('task-list').innerHTML = '';
    showAuthPanel();
}

async function loadTasks() {
    const res = await fetch('/api/tasks');
    if (!res.ok) return;
    const tasks = await res.json();
    renderTasks(tasks);
}

function renderTasks(tasks) {
    const list = document.getElementById('task-list');
    if (tasks.length === 0) {
        list.innerHTML = '<p class="text-muted">No tasks yet. Add one above!</p>';
        return;
    }
    list.innerHTML = tasks.map(task => `
        <div class="task-item card mb-2 ${task.completed ? 'border-success' : ''}" id="task-${task.id}">
            <div class="card-body py-2 d-flex align-items-start gap-3">
                <input type="checkbox" class="form-check-input mt-1 flex-shrink-0"
                    ${task.completed ? 'checked' : ''}
                    onchange="toggleComplete('${task.id}', this.checked)">
                <div class="flex-grow-1">
                    <div class="fw-semibold ${task.completed ? 'text-decoration-line-through text-muted' : ''}">${escapeHtml(task.title)}</div>
                    ${task.description ? `<div class="text-muted small">${escapeHtml(task.description)}</div>` : ''}
                </div>
                <div class="d-flex gap-2 flex-shrink-0">
                    <button class="btn btn-sm btn-outline-secondary" onclick="openEdit('${task.id}', \`${escapeAttr(task.title)}\`, \`${escapeAttr(task.description)}\`)">Edit</button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteTask('${task.id}')">Delete</button>
                </div>
            </div>
        </div>
    `).join('');
}

async function handleAddTask(e) {
    e.preventDefault();
    hideTaskError();
    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-description').value.trim();
    if (!title) {
        return showTaskError('Title is required.');
    }
    const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description })
    });
    const data = await res.json();
    if (!res.ok) return showTaskError(data.error);
    document.getElementById('task-title').value = '';
    document.getElementById('task-description').value = '';
    loadTasks();
}

async function toggleComplete(id, completed) {
    await fetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed })
    });
    loadTasks();
}

function openEdit(id, title, description) {
    editingTaskId = id;
    document.getElementById('edit-title').value = title;
    document.getElementById('edit-description').value = description;
    editModal.show();
}

async function saveEdit() {
    const title = document.getElementById('edit-title').value.trim();
    const description = document.getElementById('edit-description').value.trim();
    if (!title) {
        alert('Title cannot be empty.');
        return;
    }
    const res = await fetch(`/api/tasks/${editingTaskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description })
    });
    if (res.ok) {
        editModal.hide();
        loadTasks();
    }
}

async function deleteTask(id) {
    if (!confirm('Delete this task?')) return;
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
    loadTasks();
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
    return String(str).replace(/`/g, '\\`').replace(/\$/g, '\\$');
}
