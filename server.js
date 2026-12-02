/**
 * HRMS Enterprise REST API & JSON Server
 * Provides full REST APIs for Users, Employees, Attendance, Leaves, Payroll, Feedback, and Complaints.
 * Persists data to db.json and serves frontend static assets.
 * Zero external dependencies: runs with standard Node.js runtime!
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '5000', 10);
const DB_FILE = path.join(__dirname, 'db.json');

// MIME types for static assets
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf'
};

/**
 * Load database safely from db.json
 */
function loadDb() {
    try {
        if (!fs.existsSync(DB_FILE)) {
            console.error(`Database file ${DB_FILE} not found!`);
            return {};
        }
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(raw);
    } catch (err) {
        console.error('Error loading db.json:', err.message);
        return {};
    }
}

/**
 * Persist database back to db.json
 */
function saveDb(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (err) {
        console.error('Error writing to db.json:', err.message);
        return false;
    }
}

/**
 * Parse incoming JSON body
 */
function parseJsonBody(req) {
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            if (!body.trim()) return resolve({});
            try {
                resolve(JSON.parse(body));
            } catch (e) {
                resolve({ _raw: body });
            }
        });
        req.on('error', () => resolve({}));
    });
}

/**
 * Send JSON response with CORS headers
 */
function sendJson(res, statusCode, data) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With'
    });
    res.end(JSON.stringify(data));
}

/**
 * Main HTTP Server Request Handler
 */
const server = http.createServer(async (req, res) => {
    // 1. Handle CORS Preflight OPTIONS request
    if (req.method === 'OPTIONS') {
        res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
            'Access-Control-Max-Age': '86400'
        });
        res.end();
        return;
    }

    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
    const query = Object.fromEntries(parsedUrl.searchParams.entries());
    const method = req.method.toUpperCase();

    // 2. Health & Status Check Endpoint
    if (pathname === '/api/status' || pathname === '/status') {
        const db = loadDb();
        return sendJson(res, 200, {
            status: 'online',
            service: 'HRMS JSON Server REST API',
            version: '2.0.0',
            timestamp: new Date().toISOString(),
            resources: {
                users: (db.users || []).length,
                employees: (db.employees || []).length,
                attendance: (db.attendance || []).length,
                leaves: (db.leaves || []).length,
                payroll: (db.payroll || []).length,
                feedback: (db.feedback || []).length,
                complaints: (db.complaints || []).length
            }
        });
    }

    // 3. User & Admin Authentication API: POST /api/auth/login or POST /auth/login
    if ((pathname === '/api/auth/login' || pathname === '/auth/login') && method === 'POST') {
        const payload = await parseJsonBody(req);
        const { username, password, role } = payload;
        const db = loadDb();

        const cleanUser = (username || '').trim().toLowerCase();
        const cleanPass = (password || '').trim();
        const cleanRole = (role || '').trim().toLowerCase();

        if (!cleanUser || !cleanPass) {
            return sendJson(res, 400, { success: false, message: 'Please provide both username and password.' });
        }

        // Match against users in db.json (support 'employee' alias mapping to EMP120124)
        const users = db.users || [];
        const lookupUser = (cleanRole === 'employee' && cleanUser === 'employee') ? 'emp120124' : cleanUser;
        const matchedUser = users.find(u => {
            const uMatch = u.username.toLowerCase() === lookupUser || (u.email && u.email.toLowerCase() === lookupUser);
            const rMatch = !cleanRole || u.role.toLowerCase() === cleanRole;
            return uMatch && rMatch;
        });

        // Also check if an employee exists in employees collection
        let matchedEmp = null;
        if (!matchedUser && (cleanRole === 'employee' || !cleanRole)) {
            const employees = db.employees || [];
            matchedEmp = employees.find(e =>
                (e.id && e.id.toLowerCase() === lookupUser) ||
                (e.email && e.email.toLowerCase() === lookupUser)
            );
        }

        if (matchedUser) {
            if (matchedUser.password === cleanPass) {
                const redirectMap = {
                    admin: 'admin-dashboard.html',
                    hr: 'hr-dashboard.html',
                    employee: 'employee-dashboard.html'
                };
                return sendJson(res, 200, {
                    success: true,
                    message: 'Authentication successful',
                    token: matchedUser.token || `jwt-${matchedUser.role}-${Date.now()}`,
                    user: {
                        id: matchedUser.id,
                        username: matchedUser.username,
                        name: matchedUser.name,
                        email: matchedUser.email,
                        role: matchedUser.role,
                        department: matchedUser.department,
                        designation: matchedUser.designation,
                        avatar: matchedUser.avatar || (matchedUser.name || 'US').substring(0, 2).toUpperCase()
                    },
                    redirectUrl: redirectMap[matchedUser.role] || 'index.html'
                });
            } else {
                return sendJson(res, 401, { success: false, message: 'Incorrect password for user ' + username + '.' });
            }
        } else if (matchedEmp) {
            const expectedPass = matchedEmp.password || 'emp123';
            if (cleanPass === expectedPass) {
                return sendJson(res, 200, {
                    success: true,
                    message: 'Employee authentication successful',
                    token: `jwt-emp-${matchedEmp.id}`,
                    user: {
                        id: matchedEmp.id,
                        username: matchedEmp.id,
                        name: matchedEmp.name,
                        email: matchedEmp.email,
                        role: 'employee',
                        department: matchedEmp.department,
                        designation: matchedEmp.designation,
                        avatar: (matchedEmp.name || 'EM').substring(0, 2).toUpperCase()
                    },
                    redirectUrl: 'employee-dashboard.html'
                });
            } else {
                return sendJson(res, 401, { success: false, message: 'Invalid password for employee ' + matchedEmp.id + '.' });
            }
        }

        return sendJson(res, 404, { success: false, message: 'No matching user or employee credentials found.' });
    }

    // 4. REST API Resource Routing: /api/:resource or /:resource
    // Matches routes like /api/employees, /employees, /api/leaves/LV-1001, etc.
    const apiMatch = pathname.match(/^(?:\/api)?\/([a-zA-Z0-9_-]+)(?:\/([a-zA-Z0-9_-]+))?$/);
    const knownCollections = ['users', 'employees', 'attendance', 'leaves', 'payroll', 'feedback', 'complaints'];

    if (apiMatch && knownCollections.includes(apiMatch[1].toLowerCase())) {
        const collectionName = apiMatch[1].toLowerCase();
        const resourceId = apiMatch[2]; // e.g., 'EMP120124' or undefined
        const db = loadDb();
        const items = db[collectionName] || [];

        // --- GET ALL OR FILTERED ---
        if (method === 'GET' && !resourceId) {
            let result = [...items];

            // Apply query filters e.g. ?department=Engineering&status=Full-time&q=search
            Object.keys(query).forEach(key => {
                if (key === 'q') {
                    const searchStr = query.q.toLowerCase();
                    result = result.filter(item => 
                        Object.values(item).some(val => 
                            String(val).toLowerCase().includes(searchStr)
                        )
                    );
                } else if (key !== '_sort' && key !== '_order' && key !== '_limit') {
                    result = result.filter(item => 
                        String(item[key] || '').toLowerCase() === String(query[key]).toLowerCase()
                    );
                }
            });

            // Sorting support ?_sort=date&_order=desc
            if (query._sort) {
                const sortField = query._sort;
                const isDesc = (query._order || '').toLowerCase() === 'desc';
                result.sort((a, b) => {
                    const aVal = a[sortField] || '';
                    const bVal = b[sortField] || '';
                    if (aVal < bVal) return isDesc ? 1 : -1;
                    if (aVal > bVal) return isDesc ? -1 : 1;
                    return 0;
                });
            }

            if (query._limit) {
                result = result.slice(0, parseInt(query._limit, 10));
            }

            return sendJson(res, 200, result);
        }

        // --- GET SINGLE BY ID ---
        if (method === 'GET' && resourceId) {
            const item = items.find(i => String(i.id).toUpperCase() === resourceId.toUpperCase());
            if (!item) {
                return sendJson(res, 404, { error: `Resource not found with ID ${resourceId}` });
            }
            return sendJson(res, 200, item);
        }

        // --- POST NEW ITEM ---
        if (method === 'POST') {
            const body = await parseJsonBody(req);
            if (body._raw) {
                return sendJson(res, 400, { error: 'Invalid JSON request payload.' });
            }

            // Domain validations per collection
            if (collectionName === 'employees') {
                const name = String(body.name || '').trim();
                const email = String(body.email || '').trim();
                if (!name || name.length < 2) {
                    return sendJson(res, 400, { error: 'Full Name is required (at least 2 characters).' });
                }
                if (!email || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) {
                    return sendJson(res, 400, { error: 'A valid unique Email Address is required.' });
                }
                if (items.some(e => e.email && e.email.toLowerCase() === email.toLowerCase())) {
                    return sendJson(res, 409, { error: `Duplicate Email: "${email}" is already registered.` });
                }
                if (body.basicSalary !== undefined && (isNaN(Number(body.basicSalary)) || Number(body.basicSalary) < 500)) {
                    return sendJson(res, 400, { error: 'Monthly Basic Salary must be at least $500.' });
                }
            } else if (collectionName === 'attendance') {
                if (!body.employeeId || !body.date || !body.status) {
                    return sendJson(res, 400, { error: 'Employee, Date, and Status are required for attendance.' });
                }
                if (items.some(a => String(a.employeeId).toUpperCase() === String(body.employeeId).toUpperCase() && a.date === body.date)) {
                    return sendJson(res, 409, { error: `Attendance already exists for ${body.employeeId} on ${body.date}. Please edit the existing entry.` });
                }
            } else if (collectionName === 'leaves') {
                if (!body.employeeId || !body.startDate || !body.endDate || !body.reason) {
                    return sendJson(res, 400, { error: 'All leave application fields are required.' });
                }
                if (body.startDate > body.endDate) {
                    return sendJson(res, 400, { error: 'Start Date cannot be after End Date.' });
                }
                const hasOverlap = items.some(l =>
                    String(l.employeeId).toUpperCase() === String(body.employeeId).toUpperCase() &&
                    l.status !== 'Rejected' &&
                    !(body.endDate < l.startDate || body.startDate > l.endDate)
                );
                if (hasOverlap) {
                    return sendJson(res, 409, { error: 'An overlapping pending or approved leave already exists for these dates.' });
                }
            } else if (collectionName === 'payroll') {
                if (!body.employeeId || !body.monthYear) {
                    return sendJson(res, 400, { error: 'Employee ID and Payroll Month are required.' });
                }
                if (items.some(p => String(p.employeeId).toUpperCase() === String(body.employeeId).toUpperCase() && p.monthYear === body.monthYear)) {
                    return sendJson(res, 409, { error: `Payroll for ${body.employeeId} (${body.monthYear}) already exists.` });
                }
            }

            // Check ID uniqueness
            let newId = body.id ? String(body.id).trim().toUpperCase() : '';
            if (!newId) {
                if (collectionName === 'employees') {
                    let maxNum = 120129;
                    items.forEach(e => {
                        const m = String(e.id || '').match(/EMP(\d+)/i);
                        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
                    });
                    newId = `EMP${maxNum + 1}`;
                } else if (collectionName === 'attendance') {
                    newId = `ATT-${Math.floor(1000 + Math.random() * 9000)}`;
                } else if (collectionName === 'leaves') {
                    newId = `LV-${Math.floor(1000 + Math.random() * 9000)}`;
                } else if (collectionName === 'payroll') {
                    newId = `PAY-${Date.now().toString().slice(-6)}`;
                } else if (collectionName === 'feedback') {
                    newId = `FB-${Math.floor(100 + Math.random() * 900)}`;
                } else if (collectionName === 'complaints') {
                    newId = `CMP-${Math.floor(1000 + Math.random() * 9000)}`;
                } else {
                    newId = String(Date.now());
                }
            } else if (items.some(i => String(i.id).toUpperCase() === String(newId).toUpperCase())) {
                return sendJson(res, 409, { error: `Duplicate ID: Record with ID "${newId}" already exists.` });
            }

            const newRecord = { ...body, id: newId };
            items.unshift(newRecord);
            db[collectionName] = items;

            // If creating an employee, automatically register a user login account for them in users collection
            if (collectionName === 'employees') {
                const usersList = db.users || [];
                const initials = (newRecord.name || 'EM').trim().split(/\s+/).map(n => n[0]).join('').substring(0, 2).toUpperCase();
                if (!usersList.some(u => u.username.toUpperCase() === newId.toUpperCase())) {
                    usersList.push({
                        id: newId,
                        username: newId,
                        password: newRecord.password || 'emp123',
                        role: 'employee',
                        name: newRecord.name,
                        email: newRecord.email,
                        department: newRecord.department,
                        designation: newRecord.designation,
                        avatar: initials,
                        token: `jwt-emp-${newId}`
                    });
                    db.users = usersList;
                }
            }

            if (!saveDb(db)) {
                return sendJson(res, 500, { error: 'Failed to persist record to db.json.' });
            }
            return sendJson(res, 201, newRecord);
        }

        // --- PUT / PATCH (UPDATE) ---
        if ((method === 'PUT' || method === 'PATCH') && resourceId) {
            const body = await parseJsonBody(req);
            if (body._raw) {
                return sendJson(res, 400, { error: 'Invalid JSON request payload.' });
            }
            const index = items.findIndex(i => String(i.id).toUpperCase() === resourceId.toUpperCase());
            if (index === -1) {
                return sendJson(res, 404, { error: `Resource not found with ID ${resourceId}` });
            }

            if (collectionName === 'employees' && body.email) {
                const cleanEmail = String(body.email).trim().toLowerCase();
                if (items.some((e, idx) => idx !== index && e.email && e.email.toLowerCase() === cleanEmail)) {
                    return sendJson(res, 409, { error: `Duplicate Email: "${body.email}" is already assigned to another employee.` });
                }
            } else if (collectionName === 'attendance') {
                const nextEmpId = String(body.employeeId || items[index].employeeId || '').toUpperCase();
                const nextDate = body.date || items[index].date;
                if (items.some((a, idx) => idx !== index && String(a.employeeId || '').toUpperCase() === nextEmpId && a.date === nextDate)) {
                    return sendJson(res, 409, { error: `Attendance already exists for ${nextEmpId} on ${nextDate}.` });
                }
            }

            const updatedRecord = { ...items[index], ...body, id: items[index].id };
            items[index] = updatedRecord;
            db[collectionName] = items;

            // Sync employee updates back into db.users
            if (collectionName === 'employees' && Array.isArray(db.users)) {
                const uIdx = db.users.findIndex(u => String(u.username).toUpperCase() === updatedRecord.id.toUpperCase() || String(u.id).toUpperCase() === updatedRecord.id.toUpperCase());
                if (uIdx !== -1) {
                    const initials = (updatedRecord.name || 'EM').trim().split(/\s+/).map(n => n[0]).join('').substring(0, 2).toUpperCase();
                    db.users[uIdx] = {
                        ...db.users[uIdx],
                        name: updatedRecord.name,
                        email: updatedRecord.email,
                        password: updatedRecord.password || db.users[uIdx].password,
                        department: updatedRecord.department,
                        designation: updatedRecord.designation,
                        avatar: initials
                    };
                }
            }

            if (!saveDb(db)) {
                return sendJson(res, 500, { error: 'Failed to persist update to db.json.' });
            }
            return sendJson(res, 200, updatedRecord);
        }

        // --- DELETE ---
        if (method === 'DELETE' && resourceId) {
            const index = items.findIndex(i => String(i.id).toUpperCase() === resourceId.toUpperCase());
            if (index === -1) {
                return sendJson(res, 404, { error: `Resource not found with ID ${resourceId}` });
            }

            const removedItem = items.splice(index, 1)[0];
            db[collectionName] = items;

            // Cascading cleanups for deleted employees
            if (collectionName === 'employees') {
                if (db.users) db.users = db.users.filter(u => u.username.toUpperCase() !== resourceId.toUpperCase());
                if (db.attendance) db.attendance = db.attendance.filter(a => (a.employeeId || '').toUpperCase() !== resourceId.toUpperCase());
                if (db.leaves) db.leaves = db.leaves.filter(l => (l.employeeId || '').toUpperCase() !== resourceId.toUpperCase());
            }

            saveDb(db);
            return sendJson(res, 200, { success: true, message: `Record ${resourceId} deleted successfully.`, removedItem });
        }
    }

    // 5. Static File Serving (HTML, CSS, JS, Assets)
    let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);

    // Prevent directory traversal attacks
    if (!filePath.startsWith(__dirname)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Access Denied');
        return;
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            // If file doesn't exist, try appending .html
            const htmlPath = filePath + '.html';
            if (fs.existsSync(htmlPath)) {
                filePath = htmlPath;
            } else {
                res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(`
                    <div style="font-family:sans-serif; text-align:center; padding:50px;">
                        <h2>404 Not Found</h2>
                        <p>The requested file or endpoint <code>${pathname}</code> was not found.</p>
                        <a href="/" style="color:#0284c7;">Go to Home</a>
                    </div>
                `);
                return;
            }
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        fs.readFile(filePath, (readErr, content) => {
            if (readErr) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Server Error loading file');
                return;
            }
            res.writeHead(200, {
                'Content-Type': contentType,
                'Cache-Control': 'no-cache',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(content);
        });
    });
});

// Start Server listener
server.listen(PORT, () => {
    console.log('================================================================');
    console.log('   EMPLOYEE & HR MANAGEMENT SYSTEM — ENTERPRISE JSON REST SERVER');
    console.log('================================================================');
    console.log(`Server URL:         http://localhost:${PORT}`);
    console.log(`API Status Check:   http://localhost:${PORT}/api/status`);
    console.log(`Auth Endpoint:      POST http://localhost:${PORT}/api/auth/login`);
    console.log(`Employees API:      http://localhost:${PORT}/api/employees`);
    console.log(`Attendance API:     http://localhost:${PORT}/api/attendance`);
    console.log(`Leaves API:         http://localhost:${PORT}/api/leaves`);
    console.log(`Payroll API:        http://localhost:${PORT}/api/payroll`);
    console.log(`Database Source:    ${DB_FILE}`);
    console.log('================================================================');
});

// Handle graceful termination
process.on('SIGINT', () => {
    console.log('\nShutting down HRMS REST Server...');
    server.close(() => process.exit(0));
});

module.exports = server;
