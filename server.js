const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const app = express();
const PORT = 3000;

// Middleware to handle JSON payloads and static front-end assets
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Paths to our isolated data architecture
const ADMIN_DIR = path.join(__dirname, '.admin');
const CONFIG_FILE = path.join(ADMIN_DIR, 'config.json');
const QUESTIONNAIRE_DIR = path.join(ADMIN_DIR, 'questionnaires');

// Guarantee file structure requirements exist on boot
if (!fs.existsSync(ADMIN_DIR)) fs.mkdirSync(ADMIN_DIR);
if (!fs.existsSync(QUESTIONNAIRE_DIR)) fs.mkdirSync(QUESTIONNAIRE_DIR);

// Setup file upload storage with Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, QUESTIONNAIRE_DIR);
    },
    filename: (req, file, cb) => {
        cb(null, 'latest_questionnaire.txt');
    }
});
const upload = multer({ storage: storage });

/* ==========================================================================
   🔒 1. SECURITY & CONFIGURATION APIS
   ========================================================================== */

// Unified Login Endpoint
app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body;
    let activePassword = "Admin"; // Hardcoded default safety fallback

    if (fs.existsSync(CONFIG_FILE)) {
        try {
            const savedConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
            if (savedConfig.adminPassword) {
                activePassword = savedConfig.adminPassword;
            }
        } catch (e) {
            console.error("Error evaluating local security records:", e);
        }
    }

    if (username === "Admin" && password === activePassword) {
        return res.json({ success: true, message: "Login access granted." });
    }
    res.status(401).json({ success: false, message: "Invalid credentials matched." });
});

// Permanent Password Update Endpoint
app.post('/api/admin/change-password', (req, res) => {
    const { currentPassword, newPassword } = req.body;
    let activePassword = "Admin";
    let currentConfig = {};

    if (fs.existsSync(CONFIG_FILE)) {
        try {
            currentConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
            if (currentConfig.adminPassword) activePassword = currentConfig.adminPassword;
        } catch (e) {
            return res.status(500).json({ success: false, message: "Error reading config data." });
        }
    }
    
    if (currentPassword !== activePassword) {
        return res.status(401).json({ success: false, message: "Current password input is incorrect." });
    }
    
    if (!newPassword || newPassword.trim().length === 0) {
        return res.status(400).json({ success: false, message: "Invalid new password composition." });
    }

    currentConfig.adminPassword = newPassword.trim();
    
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 4));
        res.json({ success: true, message: "Password permanently updated on disk!" });
    } catch(e) {
        res.status(500).json({ success: false, message: "Failed to commit security parameter changes." });
    }
});

// App State Status Check Endpoint (Tells front-end if setup has occurred)
app.get('/api/admin/status', (req, res) => {
    if (fs.existsSync(CONFIG_FILE)) {
        try {
            const configData = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
            if (configData.instituteName) {
                return res.json({ 
                    isConfigured: true, 
                    profile: {
                        instituteName: configData.instituteName,
                        regNo: configData.regNo,
                        address: configData.address
                    }
                });
            }
        } catch (e) {
            console.error("Error compiling status metrics:", e);
        }
    }
    res.json({ isConfigured: false });
});

// Save Profile Configurations Endpoint
app.post('/api/admin/profile', (req, res) => {
    const { instituteName, regNo, address } = req.body;
    let currentConfig = {};

    if (fs.existsSync(CONFIG_FILE)) {
        try {
            currentConfig = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
        } catch(e) {}
    }

    // Merge parameters carefully so we don't accidentally wipe out the saved password!
    currentConfig.instituteName = instituteName;
    currentConfig.regNo = regNo;
    currentConfig.address = address;
    
    try {
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 4));
        res.json({ success: true, message: "Institutional configuration successfully preserved." });
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to write data." });
    }
});

/* ==========================================================================
   📚 2. BATCH & ACADEMIC DATA METRICS
   ========================================================================== */

// Generate Batch Folder Endpoint
app.post('/api/admin/create-batch', (req, res) => {
    const { batchName, strength } = req.body;
    const batchPath = path.join(ADMIN_DIR, 'batches', batchName);

    try {
        if (!fs.existsSync(path.join(ADMIN_DIR, 'batches'))) {
            fs.mkdirSync(path.join(ADMIN_DIR, 'batches'));
        }
        if (!fs.existsSync(batchPath)) {
            fs.mkdirSync(batchPath);
            const metaData = { batchName, strength, createdAt: new Date() };
            fs.writeFileSync(path.join(batchPath, 'meta.json'), JSON.stringify(metaData, null, 4));
            res.json({ success: true, message: `Batch workspace directory metadata generated at: ${batchName}` });
        } else {
            res.status(400).json({ success: false, message: "A target batch folder matching that signature already exists." });
        }
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to create batch workspace file paths." });
    }
});

// Intake Questionnaire Text Document (.txt to JSON compiler)
app.post('/api/admin/upload-quiz', upload.single('questionnaire'), (req, res) => {
    const jsonPath = path.join(QUESTIONNAIRE_DIR, 'exam.json');

    try {
        const fileContent = fs.readFileSync(req.file.path, 'utf-8');
        // Split text by lines and remove empty lines
        const lines = fileContent.split('\n').map(line => line.trim()).filter(line => line.length > 0);
        
        let questions = [];
        let currentQuestion = null;

        lines.forEach(line => {
            // Updated regex: Looks for "Q1:", "Q2:", "Q10:" or "1.", "2." at the beginning
            if (line.match(/^Q?\d+[\.:]/)) { 
                if (currentQuestion) questions.push(currentQuestion);
                currentQuestion = { question: line, options: [] };
            } 
            // Matches your choices like "A)", "B)"
            else if (line.match(/^[A-D]\)/)) { 
                if (currentQuestion) currentQuestion.options.push(line);
            }
            // Explicitly catches and skips your "Correct: X" line without breaking
            else if (line.startsWith('Correct:')) {
                // We deliberately skip adding this line so students don't see the answers!
                return;
            }
        });
        
        // Push the final remaining question block
        if (currentQuestion) questions.push(currentQuestion);

        fs.writeFileSync(jsonPath, JSON.stringify(questions, null, 4));
        res.json({ success: true, message: `Successfully parsed ${questions.length} questions into student JSON!` });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Error parsing the text file format structures." });
    }
});

// Student Exam Delivery Manifest Endpoint
app.get('/api/student/load-exam', (req, res) => {
    const jsonPath = path.join(QUESTIONNAIRE_DIR, 'exam.json');
    if (!fs.existsSync(jsonPath)) {
        return res.status(404).json({ success: false, message: "No active examination files mapped inside directory structures." });
    }
    try {
        const fileContent = fs.readFileSync(jsonPath, 'utf-8');
        res.json(JSON.parse(fileContent));
    } catch (error) {
        res.status(500).json({ success: false, message: "Error compiling exam layout configurations." });
    }
});

// Check if a specific batch workspace folder exists
app.post('/api/student/verify-batch', (req, res) => {
    const { batchName } = req.body;
    
    if (!batchName) {
        return res.status(400).json({ success: false, message: "Batch name is required." });
    }

    const batchPath = path.join(__dirname, '.admin', 'batches', batchName);

    // Check if that folder exists on the computer's hard drive
    if (fs.existsSync(batchPath)) {
        res.json({ success: true, message: "Batch verified! Entrance granted." });
    } else {
        res.status(404).json({ 
            success: false, 
            message: `Batch "${batchName}" does not exist. Please check your spelling or contact your invigilator.` 
        });
    }
});
/* ==========================================================================
   🚀 3. SERVER STARTUP INFRASTRUCTURE
   ========================================================================== */
app.listen(PORT, '0.0.0.0', () => {
    console.log(`CBT Engine Server running locally at http://localhost:${PORT}`);
    console.log(`To access on mobile, use network tracking IP configurations.`);
});