# Employee and HR Management System (HRMS)
### Fully Functional Enterprise Project with JSON Server REST APIs, Vanilla JS & Bootstrap 5

A production-grade, responsive, and easy-to-use **Employee and Human Resource Management System**. Features full User and Admin REST APIs, persistent `db.json` database storage, real-time CRUD operations, role-based access control, mathematical payroll computations, attendance tracking, and grievance handling.

---

## 🚀 Quick Start (Running the Application)

### Option A: Run with Node.js Built-in Server (Recommended - Zero Dependencies)
Run the enterprise REST server on port 5000:
```bash
npm start
# OR
node server.js
```
Then open your browser at:
👉 **[http://localhost:5000](http://localhost:5000)**

### Option B: Run with JSON-Server
If you prefer running `json-server`:
```bash
npx json-server --watch db.json --port 5000
```
Then open `login.html` or `index.html` in your browser.

### Option C: Direct Browser Opening (Offline Mode)
You can also directly double-click and open `login.html` or `index.html` in Chrome/Edge/Firefox. The application will automatically detect that no server is running and operate in **LocalStorage Mode** with zero configuration required.

---

## 🔑 Demonstration Credentials

| Role | Username / ID | Password | Access / Dashboard |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin` | `admin123` | Full system access, all modules, directory, payroll, audit |
| **HR Operations** | `hr` | `hr123` | Employee management, attendance reconciliation, leave approval |
| **Employee (Demo)** | `EMP120124` *(or `employee`)* | `emp123` | Self-service attendance, leave requests, payslip, grievances |

*Note: Any newly registered employee can log in immediately using their newly generated `EMP...` ID and their assigned password!*

---

## 📡 REST API Endpoints Overview

The backend provides complete JSON REST endpoints backed by `db.json`:

### 1. Authentication & Users
* `POST /api/auth/login`: Authenticate User/Admin (`{ username, password, role }`). Returns JWT token & profile.
* `GET /api/users`: List of all registered system accounts.
* `GET /api/users/:id`: Get user profile by ID.

### 2. Employee Management
* `GET /api/employees`: List all employees (supports `?department=...&status=...&q=...`).
* `GET /api/employees/:id`: Retrieve single employee record.
* `POST /api/employees`: Create new employee with constraint validation and auto-sync to `users`.
* `PATCH /api/employees/:id`: Update employee details (salary, designation, contact info).
* `DELETE /api/employees/:id`: Remove employee with cascading cleanup of attendance and leaves.

### 3. Attendance Management
* `GET /api/attendance`: View attendance history (supports `?date=...&employeeId=...`).
* `POST /api/attendance`: Punch in/out or record attendance.
* `DELETE /api/attendance/:id`: Remove attendance record.

### 4. Leave Management
* `GET /api/leaves`: List all leave requests (supports `?status=...&employeeId=...`).
* `POST /api/leaves`: Apply for leave (Annual, Sick, Casual).
* `PATCH /api/leaves/:id`: Approve or Reject request (stores rejection reason).
* `DELETE /api/leaves/:id`: Cancel pending leave.

### 5. Payroll Management
* `GET /api/payroll`: View monthly payroll ledger.
* `POST /api/payroll`: Generate mathematical payslip (Basic, HRA, Allowance, PF, TDS, Net).

### 6. Feedback & Complaints
* `GET /api/feedback` & `POST /api/feedback`: Submit and view employee feedback.
* `GET /api/complaints` & `POST /api/complaints`: File internal grievance tickets.
* `PATCH /api/complaints/:id`: Resolve grievance with administrative resolution note.

### 7. Health & Status
* `GET /api/status`: Real-time system health check and collection statistics.

---

## 🧪 Automated Verification Suite

Run the full automated test suite (188 assertions across 13 test suites):
```bash
npm test
# OR
node test-hrms.js
```

All 188 test assertions verify authentication, CRUD operations, salary math, leave rules, responsive structure, and REST APIs with a 100% pass rate.
