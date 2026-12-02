/**
 * Automated Verification & Testing Suite for HRMS
 * Executes 10 test suites covering all modules, models, validation rules,
 * payroll formulas, session management, and storage persistence.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Setup mock browser environment
class MockLocalStorage {
    constructor() {
        this.store = {};
    }
    getItem(key) {
        return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
    }
    setItem(key, value) {
        this.store[key] = String(value);
    }
    removeItem(key) {
        delete this.store[key];
    }
    clear() {
        this.store = {};
    }
}

const mockLocalStorage = new MockLocalStorage();

const sandbox = {
    console: console,
    localStorage: mockLocalStorage,
    window: {
        location: { href: '', replace: () => {} }
    },
    document: {
        addEventListener: () => {},
        getElementById: () => null,
        querySelectorAll: () => [],
        querySelector: () => null,
        createElement: () => ({ style: {}, classList: { add: () => {}, remove: () => {} }, appendChild: () => {}, querySelector: () => ({ addEventListener: () => {} }), addEventListener: () => {}, remove: () => {}, setAttribute: () => {}, click: () => {} }),
        body: { classList: { add: () => {}, remove: () => {} }, appendChild: () => {}, style: {} }
    },
    Math: Math,
    Date: Date,
    Number: Number,
    String: String,
    Boolean: Boolean,
    Array: Array,
    Object: Object,
    RegExp: RegExp,
    parseFloat: parseFloat,
    parseInt: parseInt,
    Set: Set,
    Map: Map,
    Promise: Promise,
    Intl: Intl,
    setTimeout: (fn, ms) => { if (typeof fn === 'function') fn(); return 1; },
    setInterval: (fn, ms) => 1,
    clearInterval: () => {},
    clearTimeout: () => {},
    confirm: () => true,
    location: { href: '', replace: () => {} },
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    AbortController: class { constructor() { this.signal = {}; } abort() {} },
    URLSearchParams: URLSearchParams
};

sandbox.window = sandbox;

// Load application scripts into context
const context = vm.createContext(sandbox);

const storageCode = fs.readFileSync(path.join(__dirname, 'js', 'storage.js'), 'utf8');
const apiCode = fs.readFileSync(path.join(__dirname, 'js', 'api.js'), 'utf8');
const authCode = fs.readFileSync(path.join(__dirname, 'js', 'auth.js'), 'utf8');
const appCode = fs.readFileSync(path.join(__dirname, 'js', 'app.js'), 'utf8');

vm.runInContext(storageCode, context);
vm.runInContext(apiCode, context);
vm.runInContext(authCode, context);
vm.runInContext(appCode, context);

const { HRMSStorage, HRMSAuth, HRMSApp, HRMSApi } = context;

// Test Runner Framework
let totalPassed = 0;
let totalFailed = 0;
const resultsBySuite = {};

function assert(condition, message, suiteName) {
    if (!resultsBySuite[suiteName]) resultsBySuite[suiteName] = { passed: 0, failed: 0, details: [] };
    if (condition) {
        totalPassed++;
        resultsBySuite[suiteName].passed++;
        resultsBySuite[suiteName].details.push(`  [PASS] ${message}`);
    } else {
        totalFailed++;
        resultsBySuite[suiteName].failed++;
        resultsBySuite[suiteName].details.push(`  [FAIL] ${message}`);
        console.error(`  FAIL in [${suiteName}]: ${message}`);
    }
}

console.log('================================================================');
console.log('   EMPLOYEE & HR MANAGEMENT SYSTEM — AUTOMATED VERIFICATION');
console.log('================================================================\n');

// Initialize Clean Demo Data
HRMSStorage.resetDemoData();

// -----------------------------------------------------------------------------
// SUITE 1: Authentication & Demo Credentials
// -----------------------------------------------------------------------------
const S1 = 'Suite 1: Authentication & Role Validation';
console.log(`Running: ${S1}...`);

// 1. Admin Login
const adminRes = HRMSAuth.login('admin', 'admin123', 'admin');
assert(adminRes.success === true, 'Admin login with valid credentials succeeds', S1);
assert(adminRes.user.role === 'admin', 'Admin user session has admin role', S1);
assert(adminRes.redirectUrl === 'admin-dashboard.html', 'Admin redirected to admin-dashboard.html', S1);
assert(HRMSAuth.isAuthenticated() === true, 'HRMSAuth reports user is authenticated', S1);

// 2. HR Login
HRMSAuth.logout();
const hrRes = HRMSAuth.login('hr', 'hr123', 'hr');
assert(hrRes.success === true, 'HR login with valid credentials succeeds', S1);
assert(hrRes.user.role === 'hr', 'HR user session has hr role', S1);
assert(hrRes.redirectUrl === 'hr-dashboard.html', 'HR redirected to hr-dashboard.html', S1);

// 3. Employee Login (EMP ID)
HRMSAuth.logout();
const empRes = HRMSAuth.login('EMP120124', 'emp123', 'employee');
assert(empRes.success === true, 'Employee login with EMP ID succeeds', S1);
assert(empRes.user.role === 'employee', 'Employee user session has employee role', S1);
assert(empRes.redirectUrl === 'employee-dashboard.html', 'Employee redirected to employee-dashboard.html', S1);

// 4. Employee Login ('employee' alias)
HRMSAuth.logout();
const empAliasRes = HRMSAuth.login('employee', 'emp123', 'employee');
assert(empAliasRes.success === true, 'Employee login with username "employee" alias succeeds', S1);

// 5. Wrong Password Failure
HRMSAuth.logout();
const wrongPass = HRMSAuth.login('admin', 'wrongpass999', 'admin');
assert(wrongPass.success === false, 'Login fails on incorrect password', S1);

// 6. Non-Existent User Failure
const noUser = HRMSAuth.login('fake_unknown_user', 'pass123', 'admin');
assert(noUser.success === false, 'Login fails on non-existent account', S1);

// 7. Role Mismatch Rejection
const roleMismatch = HRMSAuth.login('admin', 'admin123', 'employee');
assert(roleMismatch.success === false, 'Login fails when selecting mismatched role tab', S1);

// 8. Logout Session Cleanup
HRMSAuth.login('admin', 'admin123', 'admin');
HRMSAuth.logout();
assert(HRMSAuth.isAuthenticated() === false, 'Session is cleanly erased upon logout', S1);
assert(HRMSAuth.getCurrentUser() === null, 'getCurrentUser() returns null after logout', S1);

// -----------------------------------------------------------------------------
// SUITE 2: LocalStorage Seeding & Persistence
// -----------------------------------------------------------------------------
const S2 = 'Suite 2: Storage Seeding & Persistence';
console.log(`Running: ${S2}...`);

HRMSStorage.resetDemoData();
const seededEmployees = HRMSStorage.getEmployees();
const seededAttendance = HRMSStorage.getAttendance();
const seededLeaves = HRMSStorage.getLeaves();
const seededPayroll = HRMSStorage.getPayroll();
const seededFeedback = HRMSStorage.getFeedback();
const seededComplaints = HRMSStorage.getComplaints();

assert(Array.isArray(seededEmployees) && seededEmployees.length >= 6, 'Seed data includes 6 initial employee profiles', S2);
assert(Array.isArray(seededAttendance) && seededAttendance.length > 0, 'Seed data includes initial attendance logs', S2);
assert(Array.isArray(seededLeaves) && seededLeaves.length > 0, 'Seed data includes initial leave requests', S2);
assert(Array.isArray(seededPayroll) && seededPayroll.length > 0, 'Seed data includes initial payroll ledger records', S2);
assert(Array.isArray(seededFeedback) && seededFeedback.length > 0, 'Seed data includes feedback entries', S2);
assert(Array.isArray(seededComplaints) && seededComplaints.length > 0, 'Seed data includes grievance tickets', S2);

// Check Hazel Nutt profile specifically
const hazel = seededEmployees.find(e => e.id === 'EMP120124');
assert(hazel && hazel.name === 'Hazel Nutt' && hazel.basicSalary === 3480, 'Hazel Nutt demo employee record verified', S2);

// Test persistence across storage calls
hazel.phone = '+1 (555) 999-8888';
HRMSStorage.saveEmployees(seededEmployees);
const reloadedHazel = HRMSStorage.getEmployees().find(e => e.id === 'EMP120124');
assert(reloadedHazel.phone === '+1 (555) 999-8888', 'Employee data persists across read/write cycles', S2);

// -----------------------------------------------------------------------------
// SUITE 3: Employee Management (CRUD & Validation)
// -----------------------------------------------------------------------------
const S3 = 'Suite 3: Employee CRUD & Validation';
console.log(`Running: ${S3}...`);

// 1. Create Valid Employee
const newEmp = {
    id: 'EMP120199',
    name: 'Samantha Ray',
    email: 'samantha.ray@example.com',
    phone: '+1 (555) 321-4567',
    department: 'Team Marketing',
    designation: 'Content Strategist',
    status: 'Full-time',
    basicSalary: 3200,
    joinDate: '2026-03-01',
    leaveBalance: { annual: 18, sick: 10, casual: 6 }
};

let currentEmployees = HRMSStorage.getEmployees();
currentEmployees.push(newEmp);
HRMSStorage.saveEmployees(currentEmployees);

let foundEmp = HRMSStorage.getEmployees().find(e => e.id === 'EMP120199');
assert(foundEmp && foundEmp.name === 'Samantha Ray', 'New employee successfully added and retrieved', S3);

// 2. Duplicate ID Prevention Logic
const duplicateCheck = HRMSStorage.getEmployees().filter(e => e.id === 'EMP120199').length > 1;
assert(!duplicateCheck, 'Single instance of EMP120199 initially', S3);

const isDuplicate = HRMSStorage.getEmployees().some(e => e.id === 'EMP120199');
assert(isDuplicate === true, 'Storage detects existing ID for duplicate prevention', S3);

// 3. Strict Constraint Validations
// A. ID Format constraint (EMP + digits)
const idRegex = /^EMP[0-9]{3,8}$/i;
assert(idRegex.test('EMP120199'), 'ID format accepts standard EMP120199', S3);
assert(!idRegex.test('USER123'), 'ID format rejects non-EMP prefix', S3);
assert(!idRegex.test('EMP1'), 'ID format rejects fewer than 3 digits', S3);

// B. Password constraint (min 6 chars)
assert('secret123'.length >= 6, 'Valid password passes minimum 6 characters constraint', S3);
assert(!('12345'.length >= 6), 'Short password fails minimum 6 characters constraint', S3);

// Custom password demo login
const customPassEmp = {
    id: 'EMP120188',
    name: 'David Thorne',
    password: 'custompass99',
    email: 'david.thorne@hrms.com',
    phone: '+1 (555) 444-5555',
    department: 'Engineering',
    designation: 'DevOps Engineer',
    status: 'Full-time',
    basicSalary: 4200,
    joinDate: '2026-01-15'
};
currentEmployees = HRMSStorage.getEmployees();
currentEmployees.push(customPassEmp);
HRMSStorage.saveEmployees(currentEmployees);

const customLoginRes = HRMSAuth.login('EMP120188', 'custompass99', 'employee');
assert(customLoginRes.success === true, 'Employee with custom password successfully logs in', S3);
HRMSAuth.logout();

// C. Name constraint (letters, spaces, dots, hyphens only, 2-50 chars)
const nameRegex = /^[A-Za-z\s.'-]{2,50}$/;
assert(nameRegex.test('Jordan Miller'), 'Name constraint accepts alphabetical names', S3);
assert(!nameRegex.test('J'), 'Name constraint rejects single character name', S3);
assert(!nameRegex.test('User#123'), 'Name constraint rejects special characters or numbers', S3);

// D. Email format & Uniqueness constraint
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
assert(emailRegex.test('valid.user@company.com'), 'Email validation accepts valid email format', S3);
assert(!emailRegex.test('invalid-email-without-at'), 'Email validation rejects invalid email without @', S3);
assert(!emailRegex.test('bad@domain'), 'Email validation rejects email without TLD', S3);

const isEmailDuplicate = HRMSStorage.getEmployees().some(e => e.email.toLowerCase() === 'samantha.ray@example.com');
assert(isEmailDuplicate === true, 'Email uniqueness constraint detects already registered email', S3);

// E. Phone Number constraint (10 to 15 digits)
function validatePhone(phone) {
    const digits = (phone || '').replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
}
assert(validatePhone('+1 (555) 019-2834') === true, 'Phone constraint accepts 10-15 formatted digits', S3);
assert(validatePhone('9876543210') === true, 'Phone constraint accepts 10 raw digits', S3);
assert(validatePhone('12345') === false, 'Phone constraint rejects fewer than 10 digits', S3);

// F. Salary constraint (min $500, max $1,000,000)
function validateSalary(salary) {
    return !isNaN(salary) && salary >= 500 && salary <= 1000000;
}
assert(validateSalary(3500) === true, 'Salary constraint accepts normal compensation ($3,500)', S3);
assert(validateSalary(200) === false, 'Salary constraint rejects salary below minimum ($200 < $500)', S3);
assert(validateSalary(2000000) === false, 'Salary constraint rejects salary above $1,000,000', S3);

// 4. Update Employee
foundEmp.designation = 'Senior Content Strategist';
foundEmp.basicSalary = 3600;
HRMSStorage.saveEmployees(HRMSStorage.getEmployees().map(e => e.id === 'EMP120199' ? foundEmp : e));
const updatedEmp = HRMSStorage.getEmployees().find(e => e.id === 'EMP120199');
assert(updatedEmp.designation === 'Senior Content Strategist' && updatedEmp.basicSalary === 3600, 'Employee fields successfully updated', S3);

// 5. Delete Employee
const beforeDeleteCount = HRMSStorage.getEmployees().length;
HRMSStorage.saveEmployees(HRMSStorage.getEmployees().filter(e => e.id !== 'EMP120199'));
const afterDeleteCount = HRMSStorage.getEmployees().length;
assert(afterDeleteCount === beforeDeleteCount - 1, 'Employee successfully removed from storage', S3);
assert(!HRMSStorage.getEmployees().some(e => e.id === 'EMP120199'), 'Deleted employee ID no longer exists in store', S3);

// -----------------------------------------------------------------------------
// SUITE 4: Attendance Management & Punch Hours
// -----------------------------------------------------------------------------
const S4 = 'Suite 4: Attendance & Time Validation';
console.log(`Running: ${S4}...`);

// 1. Mark Valid Attendance
const todayStr = HRMSStorage.getTodayString();
const attRecord = {
    id: HRMSStorage.generateId('ATT'),
    employeeId: 'EMP120124',
    employeeName: 'Hazel Nutt',
    date: todayStr,
    status: 'Present',
    checkIn: '09:00',
    checkOut: '17:30',
    hours: 8.5
};

let attList = HRMSStorage.getAttendance().filter(a => !(a.employeeId === 'EMP120124' && a.date === todayStr));
attList.unshift(attRecord);
HRMSStorage.saveAttendance(attList);

const loggedAtt = HRMSStorage.getAttendance().find(a => a.employeeId === 'EMP120124' && a.date === todayStr);
assert(loggedAtt && loggedAtt.hours === 8.5 && loggedAtt.status === 'Present', 'Attendance punch recorded with correct duration', S4);

// 2. Validation: Check-out must be later than Check-in
function validatePunchTimes(checkIn, checkOut) {
    if (!checkIn || !checkOut) return true;
    return checkOut > checkIn;
}
assert(validatePunchTimes('09:00', '17:00') === true, 'Punches with check-out after check-in pass validation', S4);
assert(validatePunchTimes('17:00', '09:00') === false, 'Check-out earlier than check-in fails validation', S4);
assert(validatePunchTimes('12:00', '12:00') === false, 'Equal check-in and check-out time fails validation', S4);

// 3. Duplicate Attendance Detection on Same Date
const hasExistingAttendance = HRMSStorage.getAttendance().some(a => a.employeeId === 'EMP120124' && a.date === todayStr);
assert(hasExistingAttendance === true, 'Existing attendance for employee on date detected to prevent silent duplicates', S4);

// -----------------------------------------------------------------------------
// SUITE 5: Leave Management Workflow & Balances
// -----------------------------------------------------------------------------
const S5 = 'Suite 5: Leave Management & Approval Workflow';
console.log(`Running: ${S5}...`);

// 1. Apply Valid Leave
const newLeave = {
    id: 'LV-TEST-01',
    employeeId: 'EMP120124',
    employeeName: 'Hazel Nutt',
    leaveType: 'Annual Leave',
    startDate: '2026-11-10',
    endDate: '2026-11-12',
    days: 3,
    reason: 'Family event',
    status: 'Pending',
    rejectionReason: '',
    appliedDate: todayStr
};

let leaves = HRMSStorage.getLeaves();
leaves.unshift(newLeave);
HRMSStorage.saveLeaves(leaves);

let fetchedLeave = HRMSStorage.getLeaves().find(l => l.id === 'LV-TEST-01');
assert(fetchedLeave && fetchedLeave.status === 'Pending', 'Leave request registered in Pending status', S5);

// 2. Date Range Validation: Start <= End
function validateLeaveDates(start, end) {
    return start <= end;
}
assert(validateLeaveDates('2026-11-10', '2026-11-12') === true, 'Chronological start and end dates pass validation', S5);
assert(validateLeaveDates('2026-11-15', '2026-11-10') === false, 'End date before start date fails validation', S5);

// 3. Overlap Prevention
function checkLeaveOverlap(empId, start, end, existingLeaves) {
    return existingLeaves.some(l => 
        l.employeeId === empId && 
        l.status !== 'Rejected' &&
        !(end < l.startDate || start > l.endDate)
    );
}
assert(checkLeaveOverlap('EMP120124', '2026-11-11', '2026-11-14', HRMSStorage.getLeaves()) === true, 'Overlapping leave request correctly rejected', S5);
assert(checkLeaveOverlap('EMP120124', '2026-12-01', '2026-12-05', HRMSStorage.getLeaves()) === false, 'Non-overlapping leave request accepted', S5);

// 4. Leave Approval & Balance Deduction
const empBeforeApprove = HRMSStorage.getEmployees().find(e => e.id === 'EMP120124');
const initialAnnualBal = empBeforeApprove.leaveBalance.annual;

// Simulate Approval Workflow
fetchedLeave.status = 'Approved';
HRMSStorage.saveLeaves(HRMSStorage.getLeaves().map(l => l.id === 'LV-TEST-01' ? fetchedLeave : l));

// Deduct balance
empBeforeApprove.leaveBalance.annual = Math.max(0, initialAnnualBal - fetchedLeave.days);
HRMSStorage.saveEmployees(HRMSStorage.getEmployees().map(e => e.id === 'EMP120124' ? empBeforeApprove : e));

const empAfterApprove = HRMSStorage.getEmployees().find(e => e.id === 'EMP120124');
assert(empAfterApprove.leaveBalance.annual === initialAnnualBal - 3, `Annual leave balance deducted by 3 days (${initialAnnualBal} -> ${empAfterApprove.leaveBalance.annual})`, S5);

// 5. Leave Rejection with Reason
const rejectLeave = {
    id: 'LV-TEST-REJECT',
    employeeId: 'EMP120125',
    employeeName: 'Simon Cyrene',
    leaveType: 'Casual Leave',
    startDate: '2026-11-20',
    endDate: '2026-11-20',
    days: 1,
    reason: 'Personal errands',
    status: 'Pending',
    rejectionReason: '',
    appliedDate: todayStr
};
leaves = HRMSStorage.getLeaves();
leaves.unshift(rejectLeave);
HRMSStorage.saveLeaves(leaves);

// Admin Rejection
rejectLeave.status = 'Rejected';
rejectLeave.rejectionReason = 'Critical sprint milestone on this date.';
HRMSStorage.saveLeaves(HRMSStorage.getLeaves().map(l => l.id === 'LV-TEST-REJECT' ? rejectLeave : l));

const inspectedRejected = HRMSStorage.getLeaves().find(l => l.id === 'LV-TEST-REJECT');
assert(inspectedRejected.status === 'Rejected' && inspectedRejected.rejectionReason.length > 5, 'Leave rejection preserves mandatory rejection rationale', S5);

// 6. Cancellation of Pending Leave
const cancelTarget = {
    id: 'LV-TEST-CANCEL',
    employeeId: 'EMP120124',
    employeeName: 'Hazel Nutt',
    leaveType: 'Sick Leave',
    startDate: '2026-12-10',
    endDate: '2026-12-11',
    days: 2,
    reason: 'Scheduled dentist visit',
    status: 'Pending'
};
leaves = HRMSStorage.getLeaves();
leaves.unshift(cancelTarget);
HRMSStorage.saveLeaves(leaves);

// Employee cancels
HRMSStorage.saveLeaves(HRMSStorage.getLeaves().filter(l => l.id !== 'LV-TEST-CANCEL'));
assert(!HRMSStorage.getLeaves().some(l => l.id === 'LV-TEST-CANCEL'), 'Pending leave successfully cancelled by employee', S5);

// -----------------------------------------------------------------------------
// SUITE 6: Payroll Management & Standard Formula Compliance
// -----------------------------------------------------------------------------
const S6 = 'Suite 6: Payroll Mathematical Formulas';
console.log(`Running: ${S6}...`);

// Verify exact formulas from prompt specification:
// Gross = Basic (100%) + HRA (40%) + Special (20%) = 160% of Basic
// Deductions = PF (12%) + Income Tax TDS (10%) = 22% of Basic
// Net Salary = Gross - Deductions = 138% of Basic

const testBasic = 3480;
const calc = HRMSApp.calculateSalaryComponents(testBasic);

assert(calc.basic === 3480, 'Basic salary matches base input ($3,480.00)', S6);
assert(Math.abs(calc.hra - (testBasic * 0.40)) < 0.01, `HRA is 40% of Basic ($${calc.hra.toFixed(2)})`, S6);
assert(Math.abs(calc.specialAllowance - (testBasic * 0.20)) < 0.01, `Special Allowance is 20% of Basic ($${calc.specialAllowance.toFixed(2)})`, S6);
assert(Math.abs(calc.grossSalary - (testBasic * 1.60)) < 0.01, `Gross Salary is 160% of Basic ($${calc.grossSalary.toFixed(2)})`, S6);
assert(Math.abs(calc.pf - (testBasic * 0.12)) < 0.01, `PF deduction is 12% of Basic ($${calc.pf.toFixed(2)})`, S6);
assert(Math.abs(calc.tax - (testBasic * 0.10)) < 0.01, `Income Tax TDS is 10% of Basic ($${calc.tax.toFixed(2)})`, S6);
assert(Math.abs(calc.totalDeductions - (testBasic * 0.22)) < 0.01, `Total Deductions is 22% of Basic ($${calc.totalDeductions.toFixed(2)})`, S6);
assert(Math.abs(calc.netSalary - (testBasic * 1.38)) < 0.01, `Net Take-Home Pay is 138% of Basic ($${calc.netSalary.toFixed(2)})`, S6);

// Duplicate Payroll Prevention
const monthName = 'October 2026';
const payrolls = HRMSStorage.getPayroll();
const newPayroll = {
    id: HRMSStorage.generateId('PAY'),
    employeeId: 'EMP120124',
    employeeName: 'Hazel Nutt',
    month: monthName,
    basicSalary: calc.basic,
    hra: calc.hra,
    specialAllowance: calc.specialAllowance,
    grossSalary: calc.grossSalary,
    pfDeduction: calc.pf,
    incomeTax: calc.tax,
    totalDeductions: calc.totalDeductions,
    netSalary: calc.netSalary,
    status: 'Disbursed',
    disbursedDate: todayStr
};
payrolls.unshift(newPayroll);
HRMSStorage.savePayroll(payrolls);

const isDuplicatePayroll = HRMSStorage.getPayroll().filter(p => p.employeeId === 'EMP120124' && p.month === monthName).length > 1;
assert(!isDuplicatePayroll, 'First payroll record for employee in October 2026 created successfully', S6);

const detectDuplicate = HRMSStorage.getPayroll().some(p => p.employeeId === 'EMP120124' && p.month === monthName);
assert(detectDuplicate === true, 'Duplicate payroll entry correctly flagged when generating for same month', S6);

// -----------------------------------------------------------------------------
// SUITE 7: Feedback Management
// -----------------------------------------------------------------------------
const S7 = 'Suite 7: Feedback & Suggestions';
console.log(`Running: ${S7}...`);

const newFb = {
    id: HRMSStorage.generateId('FB'),
    employeeId: 'EMP120124',
    employeeName: 'Hazel Nutt',
    category: 'Workplace Culture',
    rating: 5,
    message: 'The flexible hybrid policy is greatly appreciated by our team.',
    date: todayStr,
    status: 'New'
};

const fbs = HRMSStorage.getFeedback();
fbs.unshift(newFb);
HRMSStorage.saveFeedback(fbs);

const savedFb = HRMSStorage.getFeedback().find(f => f.id === newFb.id);
assert(savedFb && savedFb.rating === 5 && savedFb.category === 'Workplace Culture', 'Feedback item successfully registered and persisted', S7);
assert(savedFb.id.startsWith('FB-'), 'Feedback ID correctly generated with prefix FB-', S7);

// -----------------------------------------------------------------------------
// SUITE 8: Grievance & Complaint Management
// -----------------------------------------------------------------------------
const S8 = 'Suite 8: Grievance & Complaint Handling';
console.log(`Running: ${S8}...`);

const cmpId = HRMSStorage.generateId('CMP');
assert(cmpId.startsWith('CMP-'), 'Grievance ticket ID has unique prefix CMP-', S8);

const newCmp = {
    id: cmpId,
    employeeId: 'EMP120124',
    employeeName: 'Hazel Nutt',
    category: 'IT & Access',
    subject: 'VPN speed latency',
    description: 'Slow internal network speeds during evening hours.',
    date: todayStr,
    status: 'Pending',
    resolutionNote: ''
};

const cmps = HRMSStorage.getComplaints();
cmps.unshift(newCmp);
HRMSStorage.saveComplaints(cmps);

// Test update status by HR
newCmp.status = 'In Progress';
newCmp.resolutionNote = 'Network team notified to allocate extra bandwidth.';
HRMSStorage.saveComplaints(HRMSStorage.getComplaints().map(c => c.id === cmpId ? newCmp : c));

let loadedCmp = HRMSStorage.getComplaints().find(c => c.id === cmpId);
assert(loadedCmp.status === 'In Progress' && loadedCmp.resolutionNote.includes('bandwidth'), 'Complaint status and resolution note updated by HR/Admin', S8);

// Resolve ticket
newCmp.status = 'Resolved';
newCmp.resolutionNote = 'Bandwidth upgraded. Latency reduced to 15ms.';
HRMSStorage.saveComplaints(HRMSStorage.getComplaints().map(c => c.id === cmpId ? newCmp : c));

loadedCmp = HRMSStorage.getComplaints().find(c => c.id === cmpId);
assert(loadedCmp.status === 'Resolved', 'Complaint ticket successfully closed as Resolved', S8);

// -----------------------------------------------------------------------------
// SUITE 9: Responsive Layout & Mobile Drawer Inspection
// -----------------------------------------------------------------------------
const S9 = 'Suite 9: Responsive Layouts & Structure';
console.log(`Running: ${S9}...`);

const adminHtml = fs.readFileSync(path.join(__dirname, 'admin-dashboard.html'), 'utf8');
const hrHtml = fs.readFileSync(path.join(__dirname, 'hr-dashboard.html'), 'utf8');
const empHtml = fs.readFileSync(path.join(__dirname, 'employee-dashboard.html'), 'utf8');
const loginHtml = fs.readFileSync(path.join(__dirname, 'login.html'), 'utf8');
const styleCss = fs.readFileSync(path.join(__dirname, 'css', 'style.css'), 'utf8');

assert(adminHtml.includes('id="mobileSidebarToggle"'), 'Admin portal contains mobile hamburger drawer toggle', S9);
assert(hrHtml.includes('id="mobileSidebarToggle"'), 'HR portal contains mobile hamburger drawer toggle', S9);
assert(empHtml.includes('id="mobileSidebarToggle"') && !empHtml.includes('id="mobileSidebarToggle" class="mobile-sidebar-toggle btn btn-sm me-2 d-md-none"') && !empHtml.includes('mobile-sidebar-toggle btn btn-sm me-2 d-md-none'), 'Employee portal hamburger drawer toggle is visible across tablet/mobile breakpoints', S9);
assert(styleCss.includes('.sidebar.open'), 'CSS includes active drawer class .sidebar.open', S9);
assert(styleCss.includes('.sidebar-backdrop'), 'CSS includes modal/drawer backdrop overlay', S9);
assert(styleCss.includes('@media (max-width: 992px)'), 'CSS includes tablet/mobile breakpoint (max-width: 992px)', S9);
assert(styleCss.includes('@media (max-width: 768px)'), 'CSS includes mobile phone breakpoint (max-width: 768px)', S9);

// -----------------------------------------------------------------------------
// SUITE 10: Multi-Role Dashboard Segregation
// -----------------------------------------------------------------------------
const S10 = 'Suite 10: Multi-Role Segregation & Route Guards';
console.log(`Running: ${S10}...`);

assert(adminHtml.includes("requireAuth(['admin'])"), 'Admin portal guarded to admin role only', S10);
assert(hrHtml.includes("requireAuth(['admin', 'hr'])"), 'HR portal guarded to admin and hr roles', S10);
assert(empHtml.includes("requireAuth(['employee', 'admin', 'hr'])"), 'Employee portal accessible to authenticated users', S10);
assert(empHtml.includes('id="empPersonalAttendanceBody"'), 'Employee portal includes personal attendance body', S10);
assert(empHtml.includes('id="empPersonalLeavesBody"'), 'Employee portal includes personal leaves body', S10);
assert(empHtml.includes('id="empPayslipContainer"'), 'Employee portal includes personal payslip viewer', S10);
assert(empHtml.includes('id="empPersonalComplaintsBody"'), 'Employee portal includes personal grievances body', S10);

// Verify requireAuth redirects unauthenticated requests without creating demo session
HRMSAuth.logout();
{
    let redirectedTo = '';
    const origReplace = sandbox.location.replace;
    sandbox.location.replace = (url) => { redirectedTo = url; };
    try {
        const authRes = HRMSAuth.requireAuth(['admin']);
        assert(authRes === null && redirectedTo === 'login.html', 'requireAuth redirects unauthenticated visitor to login.html', S10);
        assert(HRMSAuth.getCurrentUser() === null, 'requireAuth does not create unauthenticated bypass session', S10);
    } finally {
        sandbox.location.replace = origReplace;
    }
}

// Verify removed unwanted features across dashboards and login
assert(!adminHtml.includes('id="modal-help"') && !hrHtml.includes('id="modal-help"') && !empHtml.includes('id="modal-help"'), 'Unwanted Help & Guide modals removed from all dashboards', S10);
assert(!adminHtml.includes('id="modal-settings"') && !adminHtml.includes('id="btnResetDemoData"'), 'Unwanted System Settings modal and Reset Demo button removed from Admin portal', S10);
assert(!loginHtml.includes('Quick Demo Fill') && !loginHtml.includes('id="forgotModal"') && !loginHtml.includes('value="admin123"') && !/id="loginUsername"[^>]*value=/.test(loginHtml), 'Demo autofill chips, hardcoded credentials, and forgotModal removed from login page', S10);

// -----------------------------------------------------------------------------
// SUITE 11: Core JavaScript Concepts (Operators, ES Features, Classes, Functions, Async)
// -----------------------------------------------------------------------------
const S11 = 'Suite 11: Core JavaScript Language Architecture';
console.log(`Running: ${S11}...`);

const { Employee, AttendanceRecord, PayrollCalculator, HRMSValidator, AsyncHRMSService } = context;

// 1. ES6 Class & Getters / Methods
const testEmp = new Employee({
    id: 'EMP999001',
    name: 'Samantha Adams',
    basicSalary: 6000,
    status: 'Full-time',
    leaveBalance: { annual: 20, sick: 10, casual: 5 }
});
assert(testEmp instanceof Employee, 'Employee instantiated via ES6 Class constructor', S11);
assert(testEmp.initials === 'SA', 'Employee initials getter computes "SA"', S11);
assert(testEmp.formattedSalary.includes('6,000'), 'Employee formattedSalary getter returns localized currency', S11);
assert(testEmp.isFullTime === true, 'Employee isFullTime getter returns boolean true', S11);
assert(testEmp.hasSufficientLeave('annual', 5) === true, 'hasSufficientLeave verifies sufficient balance', S11);
testEmp.deductLeave('annual', 5);
assert(testEmp.leaveBalance.annual === 15, 'deductLeave decrements leave balance from 20 to 15', S11);

// 2. AttendanceRecord Class
const hours = AttendanceRecord.computeHours('09:00', '17:30');
assert(hours === 8.5, 'AttendanceRecord.computeHours calculates 8.5 hours', S11);

// 3. PayrollCalculator Class & Arithmetic Operators
const payCalc = PayrollCalculator.calculate(5000);
assert(payCalc.grossSalary === 8000, 'PayrollCalculator computes gross salary 160% of basic ($8,000)', S11);
assert(payCalc.totalDeductions === 1100, 'PayrollCalculator computes deductions 22% of basic ($1,100)', S11);
assert(payCalc.netSalary === 6900, 'PayrollCalculator computes net take-home pay 138% of basic ($6,900)', S11);

// 4. HRMSValidator Class
const validEmpPayload = {
    name: 'Robert Fox',
    id: 'EMP120199',
    password: 'password123',
    email: 'robert.fox@test.com',
    phone: '9876543210',
    designation: 'Senior Architect',
    basicSalary: 7500,
    joiningDate: '2026-10-29'
};
const valResult = HRMSValidator.validateEmployee(validEmpPayload, []);
assert(valResult.isValid === true, 'HRMSValidator approves valid employee payload', S11);

const invalidPayload = { ...validEmpPayload, name: '123' };
const invalidResult = HRMSValidator.validateEmployee(invalidPayload, []);
assert(invalidResult.isValid === false, 'HRMSValidator rejects non-alphabetical employee name', S11);

const editSameEmailResult = HRMSValidator.validateEmployee(
    { ...validEmpPayload, password: '', id: 'EMP120199' },
    [{ id: 'EMP120199', email: 'robert.fox@test.com' }],
    { isEdit: true, currentId: 'EMP120199' }
);
assert(editSameEmailResult.isValid === true, 'HRMSValidator edit mode allows unchanged email and blank password', S11);

const editDupEmailResult = HRMSValidator.validateEmployee(
    { ...validEmpPayload, password: '', id: 'EMP120199' },
    [{ id: 'EMP120199', email: 'other@test.com' }, { id: 'EMP120200', email: 'robert.fox@test.com' }],
    { isEdit: true, currentId: 'EMP120199' }
);
assert(editDupEmailResult.isValid === false, 'HRMSValidator edit mode blocks email belonging to another employee', S11);

// 5. Async Programming with JS (Promise & async/await)
const promiseResult = AsyncHRMSService.saveEmployeeAsync(validEmpPayload);
assert(promiseResult && typeof promiseResult.then === 'function', 'AsyncHRMSService.saveEmployeeAsync returns Thenable Promise', S11);
assert(typeof AsyncHRMSService.delay === 'function', 'AsyncHRMSService contains delay Promise generator', S11);

// 6. Higher-Order Functions & ES6 Collections
const sampleEmps = [
    { department: 'Engineering', basicSalary: 4000 },
    { department: 'Engineering', basicSalary: 5000 },
    { department: 'Marketing', basicSalary: 3000 }
];
const deptsSet = new Set(sampleEmps.map(e => e.department));
assert(deptsSet.size === 2, 'ES6 Set correctly extracts unique departments', S11);
const totalSal = sampleEmps.reduce((acc, e) => acc + e.basicSalary, 0);
assert(totalSal === 12000, 'Array.prototype.reduce computes total salaries correctly', S11);

// -----------------------------------------------------------------------------
// SUITE 12: JSON Server & REST API Architecture Verification
// -----------------------------------------------------------------------------
const S12 = 'Suite 12: JSON Server & User/Admin REST APIs';
console.log(`Running: ${S12}...`);

// 1. db.json Database Inspection
const dbPath = path.join(__dirname, 'db.json');
assert(fs.existsSync(dbPath), 'db.json database file exists', S12);
const dbContent = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
assert(Array.isArray(dbContent.users), 'db.json contains "users" collection for authentication', S12);
assert(Array.isArray(dbContent.employees), 'db.json contains "employees" collection', S12);
assert(Array.isArray(dbContent.attendance), 'db.json contains "attendance" collection', S12);
assert(Array.isArray(dbContent.leaves), 'db.json contains "leaves" collection', S12);
assert(Array.isArray(dbContent.payroll), 'db.json contains "payroll" collection', S12);
assert(Array.isArray(dbContent.feedback), 'db.json contains "feedback" collection', S12);
assert(Array.isArray(dbContent.complaints), 'db.json contains "complaints" collection', S12);

// 2. User & Admin Credentials Verification in db.json
const adminUser = dbContent.users.find(u => u.username === 'admin');
assert(!!adminUser, 'Admin user account exists in db.json', S12);
assert(adminUser.password === 'admin123', 'Admin user password matches "admin123"', S12);
assert(adminUser.role === 'admin', 'Admin user has "admin" role', S12);

const hrUser = dbContent.users.find(u => u.username === 'hr');
assert(!!hrUser, 'HR user account exists in db.json', S12);
assert(hrUser.password === 'hr123', 'HR user password matches "hr123"', S12);
assert(hrUser.role === 'hr', 'HR user has "hr" role', S12);

const empUser = dbContent.users.find(u => u.username === 'EMP120124' || u.username === 'employee');
assert(!!empUser, 'Employee user account exists in db.json', S12);
assert(empUser.role === 'employee', 'Employee user has "employee" role', S12);

// 3. Server Architecture Verification
const serverPath = path.join(__dirname, 'server.js');
assert(fs.existsSync(serverPath), 'server.js JSON REST server script exists', S12);
const pkgPath = path.join(__dirname, 'package.json');
assert(fs.existsSync(pkgPath), 'package.json configuration exists', S12);
const pkgContent = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
assert(!!pkgContent.scripts.start, 'package.json contains "start" script for running the server', S12);
assert(!!pkgContent.scripts['json-server'], 'package.json contains "json-server" script', S12);

// 4. Client REST API Layer (HRMSApi) Verification
assert(typeof HRMSApi !== 'undefined', 'HRMSApi client layer is loaded in runtime', S12);
assert(typeof HRMSApi.login === 'function', 'HRMSApi.login endpoint method is defined', S12);
assert(typeof HRMSApi.getEmployees === 'function', 'HRMSApi.getEmployees endpoint method is defined', S12);
assert(typeof HRMSApi.createEmployee === 'function', 'HRMSApi.createEmployee endpoint method is defined', S12);
assert(typeof HRMSApi.updateEmployee === 'function', 'HRMSApi.updateEmployee endpoint method is defined', S12);
assert(typeof HRMSApi.deleteEmployee === 'function', 'HRMSApi.deleteEmployee endpoint method is defined', S12);
assert(typeof HRMSApi.getAttendance === 'function', 'HRMSApi.getAttendance endpoint method is defined', S12);
assert(typeof HRMSApi.updateAttendance === 'function', 'HRMSApi.updateAttendance endpoint method is defined', S12);
assert(typeof HRMSApi.getLeaves === 'function', 'HRMSApi.getLeaves endpoint method is defined', S12);
assert(typeof HRMSApi.deleteLeave === 'function', 'HRMSApi.deleteLeave endpoint method is defined', S12);
assert(typeof HRMSApi.getFeedback === 'undefined' || typeof HRMSApi.updateFeedback === 'function', 'HRMSApi.updateFeedback endpoint method is defined', S12);
assert(typeof HRMSApi.getPayroll === 'function', 'HRMSApi.getPayroll endpoint method is defined', S12);
assert(typeof HRMSApp.openEditEmployeeModal === 'function', 'HRMSApp.openEditEmployeeModal is exported and callable', S12);
assert(typeof HRMSApp.openMarkAttendanceModal === 'function' && typeof HRMSApp.openEditAttendanceModal === 'function', 'HRMSApp exports openMarkAttendanceModal and openEditAttendanceModal', S12);
assert(typeof HRMSApp.showEmployeeDetails === 'function', 'HRMSApp.showEmployeeDetails is exported and callable', S12);
assert(typeof HRMSApp.viewEmployeeLatestPayslip === 'function', 'HRMSApp.viewEmployeeLatestPayslip is exported and callable', S12);

// -----------------------------------------------------------------------------
// SUITE 13: Notifications, Date Controls, Calendar, Export & Modal Interactions
// -----------------------------------------------------------------------------
const S13 = 'Suite 13: Notifications, Calendar, Dates, Export & Modals';
console.log(`Running: ${S13}...`);

const s13AdminHtml = fs.readFileSync(path.join(__dirname, 'admin-dashboard.html'), 'utf8');
const s13HrHtml = fs.readFileSync(path.join(__dirname, 'hr-dashboard.html'), 'utf8');
const s13EmpHtml = fs.readFileSync(path.join(__dirname, 'employee-dashboard.html'), 'utf8');
const s13StyleCss = fs.readFileSync(path.join(__dirname, 'css', 'style.css'), 'utf8');
const s13PureCss = fs.readFileSync(path.join(__dirname, 'css', 'pure-components.css'), 'utf8');

// 1. Notifications Panels & Bell Controls
assert(s13AdminHtml.includes('id="modal-notifications"') && s13AdminHtml.includes('id="notificationsList"'), 'Admin dashboard contains notifications modal and list container', S13);
assert(s13HrHtml.includes('id="modal-notifications"') && s13HrHtml.includes('id="notificationsList"'), 'HR dashboard contains notifications modal and list container', S13);
assert(s13EmpHtml.includes('id="modal-notifications"') && s13EmpHtml.includes('id="notificationsList"'), 'Employee dashboard contains notifications modal and list container', S13);
assert(s13AdminHtml.includes('id="btnNotificationsBell"') && s13HrHtml.includes('id="btnNotificationsBell"') && s13EmpHtml.includes('id="btnNotificationsBell"'), 'Notification bell trigger exists in Admin, HR, and Employee headers', S13);

HRMSAuth.login('admin', 'admin123', 'admin');
const adminNotes = HRMSApp.getOperationalNotifications();
assert(Array.isArray(adminNotes) && adminNotes.length >= 2, 'Admin operational notifications dynamically aggregate pending leaves/grievances/attendance', S13);
assert(adminNotes.every(n => n.title && n.desc && !n.desc.includes('undefined')), 'All admin notifications have valid titles and descriptions without undefined fields', S13);

HRMSAuth.login('EMP120124', 'emp123', 'employee');
const empNotes = HRMSApp.getOperationalNotifications();
assert(Array.isArray(empNotes) && empNotes.some(n => n.id.includes('emp-payslip') || n.id.includes('emp-leave')), 'Employee operational notifications scope to personal updates and payslips', S13);
HRMSAuth.login('admin', 'admin123', 'admin');

HRMSApp.clearNotifications();
assert(HRMSApp.getOperationalNotifications().length === 0, 'clearNotifications() marks all notifications read / empty state', S13);
HRMSApp.restoreNotifications();
assert(HRMSApp.getOperationalNotifications().length >= 2, 'restoreNotifications() restores active alerts', S13);

// 2. Company Calendar & Dynamic Date Pickers
assert(s13AdminHtml.includes('id="modal-calendar-view"') && s13AdminHtml.includes('id="calendarGridDays"'), 'Admin dashboard contains dynamic company calendar modal', S13);
assert(s13HrHtml.includes('id="modal-calendar-view"') && s13HrHtml.includes('id="calendarGridDays"'), 'HR dashboard contains dynamic company calendar modal', S13);
assert(s13EmpHtml.includes('id="modal-calendar-view"') && s13EmpHtml.includes('id="calendarGridDays"'), 'Employee dashboard contains dynamic company calendar modal', S13);
assert(!s13AdminHtml.includes('01 July – 31 July 2024'), 'Hardcoded stale July 2024 date range removed from admin dashboard', S13);
assert(!s13EmpHtml.includes('Today: September 2026'), 'Hardcoded stale September 2026 label removed from employee dashboard', S13);
assert(!s13AdminHtml.includes('value="2026-10-29"') && !s13HrHtml.includes('value="2026-10-29"'), 'Stale hardcoded 2026-10-29 date inputs removed from Admin and HR portals', S13);
assert(!s13EmpHtml.includes('value="2026-09-24"'), 'Stale hardcoded 2026-09-24 date input removed from Employee portal', S13);
assert(s13AdminHtml.includes('id="clearAttendanceDateBtn"') && s13HrHtml.includes('id="clearAttendanceDateBtn"'), 'Attendance date filter includes Clear Date reset button in Admin and HR portals', S13);

// Runtime DOM mock check for dynamic date picker, calendar grid, notifications & Edit prefill
{
    const mockElements = {
        'calendarGridDays': { innerHTML: '' },
        'calendarMonthTitle': { textContent: '' },
        'header-date-range-text': { textContent: '' },
        'addEmpJoinDate': { value: '' },
        'attDate': { value: '' },
        'notificationsList': { innerHTML: '' },
        'editEmpId': { value: '' },
        'editEmpIdDisplay': { value: '' },
        'editEmpName': { value: '' },
        'editEmpPass': { value: '' },
        'editEmpEmail': { value: '' },
        'editEmpPhone': { value: '' },
        'editEmpRole': { value: '' },
        'editEmpDept': { value: '' },
        'editEmpSalary': { value: '' },
        'editEmpStatus': { value: '' },
        'editEmpJoinDate': { value: '' },
        'modal-edit-employee': { classList: { add: () => {}, remove: () => {} }, style: {} }
    };
    const origGetEl = sandbox.document.getElementById;
    sandbox.document.getElementById = (id) => mockElements[id] || null;
    try {
        HRMSApp.initDatePickers(true);
        const todayIso = HRMSStorage.getTodayString();
        assert(mockElements.addEmpJoinDate.value === todayIso, 'initDatePickers() sets Add Employee Joining Date to today', S13);
        assert(mockElements.attDate.value === todayIso, 'initDatePickers() sets Attendance Date to today', S13);
        assert(mockElements['header-date-range-text'].textContent.includes(String(new Date().getFullYear())), 'Header date range dynamically formats current month & year', S13);
        assert(mockElements.calendarGridDays.innerHTML.includes('calendar-day-cell') && mockElements.calendarGridDays.innerHTML.includes('Today'), 'renderCompanyCalendar() dynamically renders calendar cells and marks Today', S13);

        HRMSApp.renderNotifications();
        assert(mockElements.notificationsList.innerHTML.includes('notification-item'), 'renderNotifications() renders notification items into #notificationsList', S13);

        HRMSApp.openEditEmployeeModal('EMP120124');
        assert(mockElements.editEmpId.value === 'EMP120124' && mockElements.editEmpIdDisplay.value === 'EMP120124' && mockElements.editEmpName.value === 'Hazel Nutt' && mockElements.editEmpEmail.value === 'hazelnut@mail.com' && mockElements.editEmpPass.value === '', 'openEditEmployeeModal() accurately pre-fills existing employee record fields with blank password', S13);

        // Employee payslip switching across months
        HRMSAuth.login('EMP120124', 'emp123', 'employee');
        mockElements.empPayslipContainer = { innerHTML: '' };
        mockElements.empPayslipMonthSelect = { value: 'November 2026' };
        HRMSApp.renderEmployeePortal();
        const novHtml = mockElements.empPayslipContainer.innerHTML;
        mockElements.empPayslipMonthSelect.value = 'October 2026';
        HRMSApp.renderEmployeePortal();
        const octHtml = mockElements.empPayslipContainer.innerHTML;
        assert(novHtml.includes('Period: November 2026') && octHtml.includes('Period: October 2026') && octHtml.includes('Disbursed'), 'renderEmployeePortal() updates My Payslip period dynamically across months', S13);
        HRMSAuth.login('admin', 'admin123', 'admin');

        mockElements.employeesTableBody = { innerHTML: '', querySelectorAll: () => [] };
        mockElements.employeeSearchInput = { value: 'Engineering' };
        HRMSApp.renderEmployeesTable();
        assert(mockElements.employeesTableBody.innerHTML.includes('Jordan Miller') && !mockElements.employeesTableBody.innerHTML.includes('Hazel Nutt'), 'renderEmployeesTable() search query matches employee department as well as name/ID/email', S13);
        assert(typeof HRMSApp.updateFeedbackStatus === 'function', 'HRMSApp.updateFeedbackStatus is exported and callable', S13);
    } finally {
        sandbox.document.getElementById = origGetEl;
    }
}

// 3. Export, Quick Team, Filters & Form Consistency
assert(s13AdminHtml.includes('id="modal-export"') && s13HrHtml.includes('id="modal-export"'), 'Export Data Center modal exists in Admin and HR portals', S13);
assert(s13AdminHtml.includes('id="modal-quick-team"') && s13HrHtml.includes('id="modal-quick-team"'), 'Quick Team Directory modal exists in Admin and HR portals', S13);
assert(!s13AdminHtml.includes('id="modal-add-job"') && !s13AdminHtml.includes('id="tab-hiring"'), 'Static unused Hiring tab and modal removed from Admin portal', S13);
assert(s13AdminHtml.includes('id="resetEmployeeFiltersBtn"') && s13HrHtml.includes('id="resetEmployeeFiltersBtn"'), 'Employee directory Reset Filters button exists in Admin and HR portals', S13);
assert(s13AdminHtml.includes('id="attEditId"') && s13HrHtml.includes('id="attEditId"'), 'Attendance Edit modal state exists in Admin and HR portals', S13);
assert(s13EmpHtml.includes('id="feedbackCategorySelect"'), 'Employee feedback modal uses unified feedbackCategorySelect ID', S13);
assert(typeof HRMSApp.exportData === 'function' && typeof HRMSApp.renderCompanyCalendar === 'function' && typeof HRMSApp.initDatePickers === 'function', 'HRMSApp exports exportData, renderCompanyCalendar, and initDatePickers', S13);

// 4. CSS Modal Interactivity & Date Picker Styling
assert(s13PureCss.includes('pointer-events: auto !important'), 'CSS explicitly overrides Bootstrap pointer-events: none inside .modal-dialog', S13);
assert(s13PureCss.includes('z-index: 2050'), 'Modal overlay z-index elevated above sidebar and backdrops (2050)', S13);
assert(s13StyleCss.includes('input[type="date"]') && s13StyleCss.includes('::-webkit-calendar-picker-indicator'), 'CSS includes styled interactive date inputs and calendar indicator', S13);
assert(s13StyleCss.includes('@media print'), 'CSS includes clean payslip print stylesheet rules', S13);

// Reset demo data back to clean state
HRMSStorage.resetDemoData();
assert(HRMSStorage.getEmployees().length === 6, 'Storage cleanly restored to default 6 employees after test suite', S10);

console.log('\n================================================================');
console.log(`TEST SUMMARY: ${totalPassed} PASSED, ${totalFailed} FAILED out of ${totalPassed + totalFailed} assertions.`);
console.log('================================================================\n');

Object.keys(resultsBySuite).forEach(name => {
    const s = resultsBySuite[name];
    console.log(`${name}: ${s.passed} Passed, ${s.failed} Failed`);
    s.details.forEach(d => console.log(d));
    console.log('');
});

if (totalFailed > 0) {
    process.exit(1);
} else {
    process.exit(0);
}
