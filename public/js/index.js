function switchTab(role) {
    if (role === 'student') {
        document.getElementById('studentTab').classList.add('active');
        document.getElementById('adminTab').classList.remove('active');
        document.getElementById('studentForm').classList.remove('hidden');
        document.getElementById('adminForm').classList.add('hidden');
    } else {
        document.getElementById('adminTab').classList.add('active');
        document.getElementById('studentTab').classList.remove('active');
        document.getElementById('adminForm').classList.remove('hidden');
        document.getElementById('studentForm').classList.add('hidden');
    }
}

async function loginAdmin() {
    const username = document.getElementById('adminUser').value;
    const password = document.getElementById('adminPass').value;

    try {
        const response = await fetch('/api/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const result = await response.json();

        if (result.success) {
            window.location.href = '/admin.html';
        } else {
            alert(result.message);
        }
    } catch (err) {
        alert("Failed to connect to server.");
    }
}

async function loginStudent() {
    const studentId = document.getElementById('studentId').value.trim();
    const batchName = document.getElementById('studentBatch').value.trim();

    if (!studentId || !batchName) {
        return alert("Please fill out both student fields.");
    }

    try {
        // Ask the server if this batch actually exists
        const response = await fetch('/api/student/verify-batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ batchName })
        });
        
        const result = await response.json();

        if (result.success) {
            // If the folder exists, save data and let them in!
            sessionStorage.setItem('studentId', studentId);
            sessionStorage.setItem('batchName', batchName);
            window.location.href = '/student.html';
        } else {
            // If the folder doesn't exist, show the server's error message
            alert(result.message);
        }
    } catch (err) {
        alert("Failed to connect to the examination server.");
    }
}