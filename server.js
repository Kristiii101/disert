const express = require('express');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data', 'tasks.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: 'task-manager-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }
}));

function readData() {
    try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(raw);
    } catch {
        return { users: [], tasks: [] };
    }
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    next();
}

// Auth routes

app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required.' });
    }
    if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    const data = readData();
    if (data.users.find(u => u.username === username)) {
        return res.status(400).json({ error: 'Username already exists.' });
    }
    const hashed = bcrypt.hashSync(password, 10);
    const user = { id: Date.now().toString(), username, password: hashed };
    data.users.push(user);
    writeData(data);
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ message: 'Registered successfully.', username: user.username });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required.' });
    }
    const data = readData();
    const user = data.users.find(u => u.username === username);
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: 'Invalid username or password.' });
    }
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ message: 'Logged in successfully.', username: user.username });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ message: 'Logged out.' });
    });
});

app.get('/api/me', (req, res) => {
    if (!req.session.userId) {
        return res.json({ loggedIn: false });
    }
    res.json({ loggedIn: true, username: req.session.username });
});

// Task routes

app.get('/api/tasks', requireAuth, (req, res) => {
    const data = readData();
    const tasks = data.tasks.filter(t => t.userId === req.session.userId);
    res.json(tasks);
});

app.post('/api/tasks', requireAuth, (req, res) => {
    const { title, description } = req.body;
    if (!title || !title.trim()) {
        return res.status(400).json({ error: 'Title is required.' });
    }
    const data = readData();
    const task = {
        id: Date.now().toString(),
        userId: req.session.userId,
        title: title.trim(),
        description: (description || '').trim(),
        completed: false,
        createdAt: new Date().toISOString()
    };
    data.tasks.push(task);
    writeData(data);
    res.status(201).json(task);
});

app.put('/api/tasks/:id', requireAuth, (req, res) => {
    const data = readData();
    const idx = data.tasks.findIndex(t => t.id === req.params.id && t.userId === req.session.userId);
    if (idx === -1) {
        return res.status(404).json({ error: 'Task not found.' });
    }
    const { title, description, completed } = req.body;
    if (title !== undefined) {
        if (!title.trim()) return res.status(400).json({ error: 'Title cannot be empty.' });
        data.tasks[idx].title = title.trim();
    }
    if (description !== undefined) data.tasks[idx].description = description.trim();
    if (completed !== undefined) data.tasks[idx].completed = completed;
    writeData(data);
    res.json(data.tasks[idx]);
});

app.delete('/api/tasks/:id', requireAuth, (req, res) => {
    const data = readData();
    const idx = data.tasks.findIndex(t => t.id === req.params.id && t.userId === req.session.userId);
    if (idx === -1) {
        return res.status(404).json({ error: 'Task not found.' });
    }
    data.tasks.splice(idx, 1);
    writeData(data);
    res.json({ message: 'Task deleted.' });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log('Press Ctrl+C to stop.');
});
