// server.js - Main server with MySQL
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');
const ExcelJS = require('exceljs');

const app = express();

// CORS configuration - moved after app initialization
app.use(cors({
    origin: 'http://localhost:3000', // Your React app's origin
    credentials: true
}));

app.use(bodyParser.json());

const SECRET = 'your-secret-key';

// Verify token middleware
const verifyToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(403).json({ error: 'No token' });
    jwt.verify(token, SECRET, (err, decoded) => {
        if (err) return res.status(401).json({ error: 'Invalid token' });
        req.user = decoded;
        next();
    });
};

// Auth: Register
app.post('/api/auth/register', (req, res) => {
    const { username, password, role, faculty_name } = req.body;
    const hashedPw = bcrypt.hashSync(password, 10);
    const sql = 'INSERT INTO users (username, password, role, faculty_name) VALUES (?, ?, ?, ?)';
    db.query(sql, [username, hashedPw, role, faculty_name], (err, result) => {
        if (err) return res.status(500).json({ error: err });
        res.json({ message: 'User registered' });
    });
});

// Auth: Login - UPDATED
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    const sql = 'SELECT * FROM users WHERE username = ?';
    db.query(sql, [username], (err, results) => {
        if (err || results.length === 0) return res.status(400).json({ error: 'User not found' });
        const user = results[0];
        if (!bcrypt.compareSync(password, user.password)) return res.status(400).json({ error: 'Wrong password' });
        const token = jwt.sign({ id: user.id, role: user.role, faculty: user.faculty }, SECRET, { expiresIn: '1h' });
        res.json({ token, role: user.role, faculty: user.faculty }); // Add faculty to response
    });
});

// Reports: Submit (Lecturer)
app.post('/api/reports/submit', verifyToken, (req, res) => {
    if (req.user.role !== 'lecturer') return res.status(403).json({ error: 'Access denied' });
    const report = { ...req.body, lecturer_id: req.user.id, feedback: null };
    const sql = 'INSERT INTO reports SET ?';
    db.query(sql, report, (err) => {
        if (err) return res.status(500).json({ error: err });
        res.json({ message: 'Report submitted' });
    });
});

// Reports: View (PRL/PL/Monitoring)
app.get('/api/reports/view', verifyToken, (req, res) => {
    const sql = 'SELECT r.*, rat.rating FROM reports r LEFT JOIN ratings rat ON r.id = rat.report_id';
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ error: err });
        res.json(results);
    });
});

// Reports: Add Feedback (PRL)
app.put('/api/reports/feedback/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'prl') return res.status(403).json({ error: 'Access denied' });
    const { feedback } = req.body;
    const sql = 'UPDATE reports SET feedback = ? WHERE id = ?';
    db.query(sql, [feedback, req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err });
        res.json({ message: 'Feedback added' });
    });
});

// Reports: Search (Extra)
app.get('/api/reports/search', verifyToken, (req, res) => {
    const { query } = req.query;
    const sql = 'SELECT * FROM reports WHERE course_name LIKE ? OR week_of_reporting LIKE ?';
    db.query(sql, [`%${query}%`, `%${query}%`], (err, results) => {
        if (err) return res.status(500).json({ error: err });
        res.json(results);
    });
});

// Reports: Download Excel (Extra)
app.get('/api/reports/download/:id', verifyToken, async (req, res) => {
    const sql = 'SELECT * FROM reports WHERE id = ?';
    db.query(sql, [req.params.id], async (err, results) => {
        if (err || results.length === 0) return res.status(500).json({ error: 'Report not found' });
        const report = results[0];
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Report');
        sheet.addRow(['Field', 'Value']);
        Object.keys(report).forEach(key => sheet.addRow([key, report[key]]));
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=report.xlsx');
        await workbook.xlsx.write(res);
        res.end();
    });
});

// Rating: Add
app.post('/api/rate', verifyToken, (req, res) => {
    const { report_id, rating } = req.body;
    const sql = 'INSERT INTO ratings (report_id, rating, user_id) VALUES (?, ?, ?)';
    db.query(sql, [report_id, rating, req.user.id], (err) => {
        if (err) return res.status(500).json({ error: err });
        res.json({ message: 'Rated' });
    });
});

// PL Management: Get Lecturers by Faculty
app.get('/api/lecturers', verifyToken, (req, res) => {
    const { faculty } = req.query;
    let sql = 'SELECT * FROM lecturers';
    let params = [];
    
    if (faculty) {
        sql += ' WHERE faculty = ?';
        params.push(faculty);
    }
    
    db.query(sql, params, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// PL Management: Get Courses by Faculty
app.get('/api/courses', verifyToken, (req, res) => {
    const { faculty } = req.query;
    let sql = 'SELECT * FROM courses';
    let params = [];
    
    if (faculty) {
        sql += ' WHERE faculty = ?';
        params.push(faculty);
    }
    
    db.query(sql, params, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// PL Management: Add Lecturer
app.post('/api/lecturers', verifyToken, (req, res) => {
    if (req.user.role !== 'pl') return res.status(403).json({ error: 'Access denied' });
    
    const { name, email, faculty } = req.body;
    const sql = 'INSERT INTO lecturers (name, email, faculty) VALUES (?, ?, ?)';
    
    db.query(sql, [name, email, faculty], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Lecturer added successfully', id: result.insertId });
    });
});

// PL Management: Delete Lecturer
app.delete('/api/lecturers/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'pl') return res.status(403).json({ error: 'Access denied' });
    
    const sql = 'DELETE FROM lecturers WHERE id = ?';
    db.query(sql, [req.params.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Lecturer not found' });
        res.json({ message: 'Lecturer deleted successfully' });
    });
});

// PL Management: Add Course
app.post('/api/courses', verifyToken, (req, res) => {
    if (req.user.role !== 'pl') return res.status(403).json({ error: 'Access denied' });
    
    const { name, code, faculty } = req.body;
    const sql = 'INSERT INTO courses (name, code, faculty) VALUES (?, ?, ?)';
    
    db.query(sql, [name, code, faculty], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Course added successfully', id: result.insertId });
    });
});

// PL Management: Delete Course
app.delete('/api/courses/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'pl') return res.status(403).json({ error: 'Access denied' });
    
    const sql = 'DELETE FROM courses WHERE id = ?';
    db.query(sql, [req.params.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Course not found' });
        res.json({ message: 'Course deleted successfully' });
    });
});

// PL Management: Assign Lecturer to Course
app.post('/api/assignments', verifyToken, (req, res) => {
    if (req.user.role !== 'pl') return res.status(403).json({ error: 'Access denied' });
    
    const { lecturer_id, course_id } = req.body;
    const sql = 'INSERT INTO course_assignments (lecturer_id, course_id, assigned_by) VALUES (?, ?, ?)';
    
    db.query(sql, [lecturer_id, course_id, req.user.id], (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Lecturer assigned to course successfully' });
    });
});

// Updated Reports View with Faculty Filtering
app.get('/api/reports/view', verifyToken, (req, res) => {
    let sql = `
        SELECT r.*, rat.rating, u.faculty as user_faculty 
        FROM reports r 
        LEFT JOIN ratings rat ON r.id = rat.report_id 
        LEFT JOIN users u ON r.lecturer_id = u.id
        WHERE 1=1
    `;
    let params = [];
    
    // Faculty-based filtering for non-admin users
    if (req.user.role !== 'admin' && req.user.faculty) {
        sql += ' AND (r.faculty = ? OR u.faculty = ? OR r.faculty_name = ?)';
        params.push(req.user.faculty, req.user.faculty, req.user.faculty);
    }
    
    db.query(sql, params, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Updated Reports Search with Faculty Filtering
app.get('/api/reports/search', verifyToken, (req, res) => {
    const { query } = req.query;
    let sql = `
        SELECT r.*, u.faculty as user_faculty 
        FROM reports r 
        LEFT JOIN users u ON r.lecturer_id = u.id
        WHERE (r.course_name LIKE ? OR r.week_of_reporting LIKE ?)
    `;
    let params = [`%${query}%`, `%${query}%`];
    
    // Faculty-based filtering for non-admin users
    if (req.user.role !== 'admin' && req.user.faculty) {
        sql += ' AND (r.faculty = ? OR u.faculty = ? OR r.faculty_name = ?)';
        params.push(req.user.faculty, req.user.faculty, req.user.faculty);
    }
    
    db.query(sql, params, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Updated Reports Submit to include faculty
app.post('/api/reports/submit', verifyToken, (req, res) => {
    if (req.user.role !== 'lecturer') return res.status(403).json({ error: 'Access denied' });
    
    // Get user faculty
    const getUserSql = 'SELECT faculty FROM users WHERE id = ?';
    db.query(getUserSql, [req.user.id], (err, userResults) => {
        if (err || userResults.length === 0) return res.status(500).json({ error: 'User not found' });
        
        const userFaculty = userResults[0].faculty;
        const report = { 
            ...req.body, 
            lecturer_id: req.user.id, 
            feedback: null,
            faculty: userFaculty // Add faculty to report
        };
        
        const sql = 'INSERT INTO reports SET ?';
        db.query(sql, report, (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'Report submitted' });
        });
    });
});

// Updated Excel Download with proper date formatting
app.get('/api/reports/download/:id', verifyToken, async (req, res) => {
    const sql = 'SELECT * FROM reports WHERE id = ?';
    db.query(sql, [req.params.id], async (err, results) => {
        if (err || results.length === 0) return res.status(500).json({ error: 'Report not found' });
        const report = results[0];
        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Report');
        
        // Add headers
        sheet.addRow(['Field', 'Value']);
        
        // Format dates properly
        Object.keys(report).forEach(key => {
            let value = report[key];
            if (value instanceof Date) {
                value = value.toISOString().split('T')[0]; // Format as YYYY-MM-DD
            } else if (key.includes('date') || key.includes('time')) {
                // Ensure date fields are properly formatted
                try {
                    if (value) {
                        const date = new Date(value);
                        if (!isNaN(date.getTime())) {
                            value = date.toISOString().split('T')[0];
                        }
                    }
                } catch (e) {
                    // Keep original value if date parsing fails
                }
            }
            sheet.addRow([key, value]);
        });
        
        // Set proper column widths
        sheet.columns = [
            { width: 30 },
            { width: 50 }
        ];
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename=report_${req.params.id}.xlsx`);
        await workbook.xlsx.write(res);
        res.end();
    });
});


// PL Management: Delete Report
app.delete('/api/reports/:id', verifyToken, (req, res) => {
    if (req.user.role !== 'pl') return res.status(403).json({ error: 'Access denied' });
    
    // First delete related records to maintain referential integrity
    const deleteQueries = [
        'DELETE FROM ratings WHERE report_id = ?',
        'DELETE FROM course_materials WHERE report_id = ?',
        'DELETE FROM attendance_records WHERE report_id = ?',
        'DELETE FROM reports WHERE id = ?'
    ];
    
    const executeQueries = (index) => {
        if (index >= deleteQueries.length) {
            res.json({ message: 'Report deleted successfully' });
            return;
        }
        
        db.query(deleteQueries[index], [req.params.id], (err) => {
            if (err) {
                console.error('Error deleting related data:', err);
                // Continue with next query even if some fail
            }
            executeQueries(index + 1);
        });
    };
    
    executeQueries(0);
});


// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(5000, () => {
    console.log('Backend running on http://localhost:5000 with MySQL');
});