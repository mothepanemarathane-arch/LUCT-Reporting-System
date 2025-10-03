// init_db.js - Enhanced Database initialization
const mysql = require('mysql2');

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'sibongile@12',
    database: 'limkokwing'
});

connection.connect((err) => {
    if (err) {
        console.error('Error connecting to database:', err);
        return;
    }
    console.log('Connected to MySQL Database!');

    // Create users table with enhanced fields
    const createUsersTable = `
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            email VARCHAR(255),
            phone VARCHAR(20),
            profile_picture VARCHAR(500),
            role ENUM('student', 'lecturer', 'prl', 'pl') NOT NULL,
            faculty_name VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `;

    // Create reports table with enhanced fields
    const createReportsTable = `
        CREATE TABLE IF NOT EXISTS reports (
            id INT AUTO_INCREMENT PRIMARY KEY,
            faculty_name VARCHAR(255),
            class_name VARCHAR(255),
            week_of_reporting VARCHAR(50),
            date_of_lecture DATE,
            course_name VARCHAR(255),
            course_code VARCHAR(255),
            lecturer_name VARCHAR(255),
            actual_students INT,
            total_registered_students INT,
            venue VARCHAR(255),
            scheduled_time TIME,
            topic_taught TEXT,
            learning_outcomes TEXT,
            recommendations TEXT,
            lecturer_id INT,
            feedback TEXT,
            status ENUM('draft', 'submitted', 'reviewed', 'approved') DEFAULT 'submitted',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `;

    // Create ratings table
    const createRatingsTable = `
        CREATE TABLE IF NOT EXISTS ratings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            report_id INT,
            rating INT CHECK (rating >= 1 AND rating <= 5),
            user_id INT,
            comment TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY unique_rating (report_id, user_id)
        )
    `;

    // Create notifications table
    const createNotificationsTable = `
        CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            title VARCHAR(255),
            message TEXT,
            type ENUM('info', 'success', 'warning', 'error'),
            is_read BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `;

    // Create course_materials table
    const createCourseMaterialsTable = `
        CREATE TABLE IF NOT EXISTS course_materials (
            id INT AUTO_INCREMENT PRIMARY KEY,
            report_id INT,
            file_name VARCHAR(255),
            file_path VARCHAR(500),
            file_type VARCHAR(50),
            uploaded_by INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (report_id) REFERENCES reports(id),
            FOREIGN KEY (uploaded_by) REFERENCES users(id)
        )
    `;

    // Create support_requests table
    const createSupportRequestsTable = `
        CREATE TABLE IF NOT EXISTS support_requests (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            subject VARCHAR(255),
            message TEXT,
            status ENUM('open', 'in_progress', 'resolved') DEFAULT 'open',
            assigned_to INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (assigned_to) REFERENCES users(id)
        )
    `;

    // Create announcements table
    const createAnnouncementsTable = `
        CREATE TABLE IF NOT EXISTS announcements (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(255),
            message TEXT,
            created_by INT,
            target_role ENUM('all', 'student', 'lecturer', 'prl', 'pl'),
            is_active BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (created_by) REFERENCES users(id)
        )
    `;

    // Create attendance_records table
    const createAttendanceRecordsTable = `
        CREATE TABLE IF NOT EXISTS attendance_records (
            id INT AUTO_INCREMENT PRIMARY KEY,
            report_id INT,
            student_id INT,
            status ENUM('present', 'absent', 'late') DEFAULT 'present',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY unique_attendance (report_id, student_id),
            FOREIGN KEY (report_id) REFERENCES reports(id)
        )
    `;

    // Create lecturer_modules table
    const createLecturerModulesTable = `
        CREATE TABLE IF NOT EXISTS lecturer_modules (
            id INT AUTO_INCREMENT PRIMARY KEY,
            lecturer_id INT,
            module_code VARCHAR(50),
            module_name VARCHAR(255),
            semester VARCHAR(50),
            academic_year VARCHAR(20),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (lecturer_id) REFERENCES users(id)
        )
    `;

    // Execute table creation in sequence
    const tables = [
        { name: 'users', query: createUsersTable },
        { name: 'reports', query: createReportsTable },
        { name: 'ratings', query: createRatingsTable },
        { name: 'notifications', query: createNotificationsTable },
        { name: 'course_materials', query: createCourseMaterialsTable },
        { name: 'support_requests', query: createSupportRequestsTable },
        { name: 'announcements', query: createAnnouncementsTable },
        { name: 'attendance_records', query: createAttendanceRecordsTable },
        { name: 'lecturer_modules', query: createLecturerModulesTable }
    ];

    const createTable = (index) => {
        if (index >= tables.length) {
            console.log('🎉 Database initialization completed!');
            // Insert sample data
            insertSampleData();
            return;
        }

        const table = tables[index];
        connection.query(table.query, (err) => {
            if (err) {
                console.error(`Error creating ${table.name} table:`, err);
                connection.end();
                return;
            }
            console.log(`✅ ${table.name} table created/verified`);
            createTable(index + 1);
        });
    };

    const insertSampleData = () => {
        // Insert sample admin user if not exists
        const sampleUserQuery = `
            INSERT IGNORE INTO users (username, password, email, role, faculty_name) 
            VALUES 
            ('admin', '$2a$10$8K1p/a0dRL1B7.0V7nz8Mu.6gZ5kS8kZ5j8K1p/a0dRL1B7.0V7nz8Mu', 'admin@luct.ac.ls', 'pl', 'ICT'),
            ('lecturer1', '$2a$10$8K1p/a0dRL1B7.0V7nz8Mu.6gZ5kS8kZ5j8K1p/a0dRL1B7.0V7nz8Mu', 'lecturer@luct.ac.ls', 'lecturer', 'ICT'),
            ('student1', '$2a$10$8K1p/a0dRL1B7.0V7nz8Mu.6gZ5kS8kZ5j8K1p/a0dRL1B7.0V7nz8Mu', 'student@luct.ac.ls', 'student', 'ICT')
        `;

        connection.query(sampleUserQuery, (err) => {
            if (err) {
                console.error('Error inserting sample data:', err);
            } else {
                console.log('✅ Sample data inserted');
            }
            connection.end();
        });
    };

    // Start creating tables
    createTable(0);
});