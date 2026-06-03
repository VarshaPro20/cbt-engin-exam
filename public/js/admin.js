window.addEventListener('DOMContentLoaded', refreshDashboardState);

async function refreshDashboardState() {
    try {
        const response = await fetch('/api/admin/status');
        const result = await response.json();

        const summaryBanner = document.getElementById('profileSummaryContainer');
        const formSection = document.getElementById('profileFormContainer');
        const sidebarProfileBlock = document.getElementById('sidebarProfileBlock');

        if (result.isConfigured && result.profile) {
            const { instituteName, regNo, address } = result.profile;
            
            // 1. Populate visual text labels
            document.getElementById('viewInstName').innerText = instituteName;
            document.getElementById('viewRegNo').innerText = regNo;
            document.getElementById('viewAddress').innerText = address;

            // 2. Pre-fill the form inputs using the new fixed unique IDs
            document.getElementById('formInstName').value = instituteName;
            document.getElementById('formRegNo').value = regNo;
            document.getElementById('formAddress').value = address;

            // 3. UI Switch: Hide configuration input forms, show clean text banner
            summaryBanner.classList.remove('hidden');
            formSection.classList.add('hidden');

            // 4. Update the left sidebar display status area
            sidebarProfileBlock.innerHTML = `
                <h4 style="text-align: center; color: #2ecc71; margin-bottom: 5px; margin-top:15px;">📍 Stored Profile</h4>
                <p style="text-align: center; margin: 0; font-weight: bold; font-size: 14px;">${instituteName}</p>
                <p style="text-align: center; font-size: 11px; color: #b2bec3; margin: 5px 0;">ID: ${regNo}</p>
            `;
        } else {
            // New environment deployment: enforce input form visibility
            summaryBanner.classList.add('hidden');
            formSection.classList.remove('hidden');
            sidebarProfileBlock.innerHTML = `<p style="text-align: center; color: #bdc3c7; font-style: italic; margin-top:15px;">Awaiting configuration...</p>`;
        }
    } catch (err) {
        console.error("Failed to fetch engine configuration matrix status:", err);
    }
}

function showEditForm() {
    // Reveal configuration boxes smoothly if user targets profile modifications
    document.getElementById('profileFormContainer').classList.remove('hidden');
}

async function saveProfile() {
    const instituteName = document.getElementById('formInstName').value.trim();
    const regNo = document.getElementById('formRegNo').value.trim();
    const address = document.getElementById('formAddress').value.trim();

    if(!instituteName || !regNo) return alert("Institution Name and Registration Number are mandatory.");

    try {
        const response = await fetch('/api/admin/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ instituteName, regNo, address })
        });
        const result = await response.json();
        alert(result.message);
        refreshDashboardState(); // Auto sync labels
    } catch (err) {
        alert("Transmission failure sending profile payload data to backend.");
    }
}

async function changePassword() {
    const currentPassword = document.getElementById('currPassword').value;
    const newPassword = document.getElementById('newPassword').value;

    if(!currentPassword || !newPassword) return alert("Please fill in both security password boxes.");

    try {
        const response = await fetch('/api/admin/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentPassword, newPassword })
        });
        const result = await response.json();
        alert(result.message);
        
        if(result.success) {
            document.getElementById('currPassword').value = '';
            document.getElementById('newPassword').value = '';
        }
    } catch (err) {
        alert("Transmission error updating password profile attributes.");
    }
}

async function createBatch() {
    const batchName = document.getElementById('batchName').value.trim();
    const strength = document.getElementById('strength').value;

    if(!batchName) return alert("Please specify a target batch identifier name.");

    try {
        const response = await fetch('/api/admin/create-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batchName, strength })
        });
        const result = await response.json();
        alert(result.message);
        if(result.success) document.getElementById('batchName').value = '';
    } catch (err) {
        alert("Failed to compile batch workspace directories.");
    }
}

// Bind questionnaire upload interceptor
document.getElementById('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('questionnaire', document.getElementById('quizFile').files[0]);

    try {
        const response = await fetch('/api/admin/upload-quiz', {
            method: 'POST',
            body: formData
        });
        const result = await response.json();
        alert(result.message);
    } catch (err) {
        alert("Error streaming questionnaire text source files to compiler.");
    }
});

function triggerAdminLogout() {
    if(confirm("Are you sure you want to sign out of your Admin Session?")) {
        sessionStorage.clear();
        window.location.href = '/';
    }
}