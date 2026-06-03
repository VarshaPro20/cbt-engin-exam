let examQuestions = [];
let currentQuestionIndex = 0;
// Object tracking to remember student choices (e.g., { 0: "A", 1: "C" })
let studentAnswers = {}; 

document.addEventListener('DOMContentLoaded', initializeExamHall);

async function initializeExamHall() {
    const rollId = sessionStorage.getItem('studentId');
    const batchName = sessionStorage.getItem('batchName');

    if (!rollId || !batchName) {
        alert("Unauthorized access signature. Returning to login.");
        window.location.href = '/';
        return;
    }

    // 1. Establish the Live Clock & Calendar Interface Loops
    startLiveClock();

    // 2. Map Profile Headers
    document.getElementById('displayRollId').innerText = rollId;
    document.getElementById('displayBatch').innerText = batchName;

    // 3. Query Compiled JSON Arrays From Server
    try {
        const response = await fetch('/api/student/load-exam');
        if (!response.ok) throw new Error("No active exam package available.");
        
        examQuestions = await response.json();
        if (examQuestions.length === 0) throw new Error("The exam dataset contains 0 questions.");

        // Initialize empty responses for all questions
        examQuestions.forEach((_, idx) => { studentAnswers[idx] = null; });

        // Wake up layout views
        document.getElementById('quizLoaderState').classList.add('hidden');
        document.getElementById('examWorkspace').classList.remove('split-view-hidden'); // Fallback visibility rule
        document.getElementById('examWorkspace').classList.remove('hidden');

        // Draw Palette Matrix and active index
        renderPaletteGrid();
        showQuestion(0);

    } catch (err) {
        document.getElementById('quizLoaderState').innerHTML = `
            <div style="text-align: center; color: #e53e3e; font-weight: bold; padding: 20px;">
                ❌ Terminal Error: ${err.message}
            </div>
        `;
    }
}

// 🕒 Live NTA Style Digital Clock System Function
function startLiveClock() {
    const clockEl = document.getElementById('liveClock');
    const dateEl = document.getElementById('currentDate');

    function updateTime() {
        const now = new Date();
        
        // 1. Format Date string output
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = now.getFullYear();
        dateEl.innerText = `${day}/${month}/${year}`;

        // 2. Format Time string output
        let hours = now.getHours();
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        
        hours = hours % 12;
        hours = hours ? hours : 12; // convert 0 to 12
        const formattedHours = String(hours).padStart(2, '0');

        clockEl.innerText = `${formattedHours}:${minutes}:${seconds} ${ampm}`;
    }

    updateTime(); // Run immediately
    setInterval(updateTime, 1000); // Pulse every single second cleanly
}

// 🎛️ Render Active Question Screen Area View
function showQuestion(index) {
    currentQuestionIndex = index;
    const q = examQuestions[index];
    const viewer = document.getElementById('questionViewer');

    // Build the dynamic radio card elements markup
    let html = `
        <h3 style="margin-top:0; color:#4a5568; border-bottom: 1px solid #edf2f7; padding-bottom:10px;">
            Question ${index + 1} of ${examQuestions.length}
        </h3>
        <p style="font-size:16px; font-weight:600; margin:20px 0; color:#2d3748;">${q.question}</p>
        <div style="margin-top: 15px;">
    `;

    q.options.forEach(option => {
        const optLetter = option.charAt(0); // Pulls 'A', 'B', etc.
        const isChecked = studentAnswers[index] === optLetter ? 'checked' : '';
        
        html += `
            <label style="display: block; background: #f7fafc; border: 1px solid #e2e8f0; padding: 12px 15px; margin-bottom: 12px; border-radius: 6px; cursor: pointer; transition: background 0.2s;">
                <input type="radio" name="activeOption" value="${optLetter}" ${isChecked} onchange="saveSelection('${optLetter}')" style="margin-right:12px; transform: scale(1.1);">
                ${option}
            </label>
        `;
    });

    html += `</div>`;
    viewer.innerHTML = html;

    // Refresh structural palette button classes styles
    updatePaletteHighlights();
}

// 📝 Intercept Selection Values
function saveSelection(letter) {
    studentAnswers[currentQuestionIndex] = letter;
    
    // Instantly highlight target grid block as answered green
    const activeBtn = document.getElementById(`palette-btn-${currentQuestionIndex}`);
    if (activeBtn) activeBtn.classList.add('answered');
}

// 🔀 Back and Forth Arrow Button Traversal Controls
function navigateQuestion(direction) {
    const targetIndex = currentQuestionIndex + direction;
    if (targetIndex >= 0 && targetIndex < examQuestions.length) {
        showQuestion(targetIndex);
    }
}

// 🧱 Build Grid Selection Numbers Layout
function renderPaletteGrid() {
    const grid = document.getElementById('paletteGrid');
    grid.innerHTML = "";

    examQuestions.forEach((_, index) => {
        const btn = document.createElement('button');
        btn.id = `palette-btn-${index}`;
        btn.className = 'palette-btn';
        btn.innerText = index + 1;
        btn.onclick = () => showQuestion(index);
        grid.appendChild(btn);
    });
}

// ✨ Refresh Dynamic Grid Matrix Highlights (NTA Style Border Highlights)
function updatePaletteHighlights() {
    examQuestions.forEach((_, index) => {
        const btn = document.getElementById(`palette-btn-${index}`);
        if (!btn) return;

        // Strip previous selection borders
        btn.classList.remove('active');

        // Apply blue border highlights if student is viewing it right now
        if (index === currentQuestionIndex) {
            btn.classList.add('active');
        }
    });
}

// 🏁 Execution Submission Payload Pipelines
function triggerExamSubmission() {
    if (!confirm("Are you absolutely sure you want to end your exam? This will submit your answers permanently.")) {
        return;
    }

    // Smooth UI Canvas Shift: Hide the active exam workspace splits, show thank you card blocks
    document.getElementById('examWorkspace').classList.add('hidden');
    document.getElementById('thankYouCanvas').classList.remove('hidden');

    // Wipe out state memory properties cleanly
    sessionStorage.clear();
}