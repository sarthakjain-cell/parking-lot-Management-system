// Auth Check
const token = localStorage.getItem('token');
if (!token) {
    window.location.href = '/login.html';
}

// Fetch helper with auth
async function fetchAuth(url, options = {}) {
    options.headers = {
        ...options.headers,
        'Authorization': `Bearer ${token}`
    };
    const res = await fetch(url, options);
    if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('token');
        window.location.href = '/login.html';
    }
    return res;
}

// Live Clock
setInterval(() => {
    document.getElementById('liveClock').textContent = new Date().toLocaleTimeString();
}, 1000);

// Logout
document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('token');
    window.location.href = '/login.html';
});

// Load Data
async function loadDashboard() {
    await Promise.all([loadStats(), loadSlots(), loadHistory()]);
}

async function loadStats() {
    const res = await fetchAuth('/api/stats/dashboard');
    const data = await res.json();
    if (res.ok) {
        document.getElementById('statTotal').textContent = data.total_slots;
        document.getElementById('statOccupied').textContent = data.occupied_slots;
        document.getElementById('statAvailable').textContent = data.available_slots;
        document.getElementById('statRevenue').textContent = data.total_revenue || 0;
        
        if (document.getElementById('statPrice')) {
            document.getElementById('statPrice').textContent = `Rs ${data.price_per_hour} / Hr`;
        }
        if (document.getElementById('setPrice') && !document.getElementById('setPrice').value) {
            document.getElementById('setPrice').value = data.price_per_hour;
        }
    }
}

async function loadSlots() {
    const res = await fetchAuth('/api/parking/slots');
    const slots = await res.json();
    if (res.ok) {
        renderSlots(slots);
    }
}

async function loadHistory() {
    const res = await fetchAuth('/api/stats/history');
    const history = await res.json();
    if (res.ok) {
        const tbody = document.getElementById('historyTableBody');
        tbody.innerHTML = '';
        history.forEach(row => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${row.slot_number}</td>
                <td>${row.vehicle_number}</td>
                <td>${row.owner_name}</td>
                <td>${new Date(row.entry_time).toLocaleString()}</td>
                <td>${new Date(row.exit_time).toLocaleString()}</td>
                <td class="fw-bold text-success">Rs ${row.fare}</td>
            `;
            tbody.appendChild(tr);
        });
    }
}

function renderSlots(slots) {
    const grid = document.getElementById('slotsGrid');
    grid.innerHTML = '';
    
    slots.forEach(slot => {
        const div = document.createElement('div');
        const isOccupied = slot.vehicle_number !== null;
        
        div.className = `slot ${isOccupied ? 'slot-occupied' : 'slot-available'}`;
        div.dataset.vehicle = slot.vehicle_number ? slot.vehicle_number.toLowerCase() : '';
        div.dataset.status = isOccupied ? 'occupied' : 'available';

        div.innerHTML = `
            <i class="fas ${isOccupied ? 'fa-car' : 'fa-parking'}"></i>
            <span>${slot.slot_number}</span>
            ${isOccupied ? `<div class="slot-vehicle">${slot.vehicle_number}</div>` : ''}
        `;
        
        div.addEventListener('click', () => {
            if (!isOccupied) {
                document.getElementById('inSlot').value = slot.slot_number;
                document.getElementById('inVehicle').focus();
            } else {
                document.getElementById('outIdentifier').value = slot.slot_number;
                document.getElementById('checkOutForm').querySelector('button').focus();
            }
        });

        grid.appendChild(div);
    });
}

// Check In
document.getElementById('checkInForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const vehicle_number = document.getElementById('inVehicle').value;
    const owner_name = document.getElementById('inOwner').value;
    const slot_number = document.getElementById('inSlot').value;

    const body = { vehicle_number, owner_name };
    if (slot_number) body.slot_number = parseInt(slot_number);

    const res = await fetchAuth('/api/parking/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    
    const data = await res.json();
    if (res.ok) {
        alert(data.message + ` at Slot ${data.slot_number}`);
        document.getElementById('checkInForm').reset();
        loadDashboard();
    } else {
        alert(data.error);
    }
});

// Check Out
document.getElementById('checkOutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = document.getElementById('outIdentifier').value;
    
    let body = {};
    if (!isNaN(identifier)) {
        body.slot_number = parseInt(identifier);
    } else {
        body.vehicle_number = identifier;
    }

    const res = await fetchAuth('/api/parking/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });
    
    const data = await res.json();
    if (res.ok) {
        document.getElementById('receiptFare').textContent = data.fare;
        document.getElementById('receiptHours').textContent = data.hours_parked;
        new bootstrap.Modal(document.getElementById('receiptModal')).show();
        
        document.getElementById('checkOutForm').reset();
        loadDashboard();
    } else {
        alert(data.error);
    }
});

// Search & Filter
document.getElementById('searchBar').addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const slots = document.querySelectorAll('.slot');
    slots.forEach(slot => {
        if (slot.dataset.vehicle.includes(term) || slot.textContent.includes(term)) {
            slot.style.display = 'flex';
        } else {
            slot.style.display = 'none';
        }
    });
});

function applyFilter(status, btn) {
    // Update active button
    document.querySelectorAll('.btn-group .btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Filter grid
    const slots = document.querySelectorAll('.slot');
    slots.forEach(slot => {
        if (status === 'all' || slot.dataset.status === status) {
            slot.style.display = 'flex';
        } else {
            slot.style.display = 'none';
        }
    });
}

document.getElementById('filterAll').addEventListener('click', (e) => applyFilter('all', e.target));
document.getElementById('filterOccupied').addEventListener('click', (e) => applyFilter('occupied', e.target));
document.getElementById('filterAvailable').addEventListener('click', (e) => applyFilter('available', e.target));

// Export CSV
document.getElementById('exportBtn').addEventListener('click', async () => {
    const res = await fetchAuth('/api/stats/history');
    const history = await res.json();
    if (!history.length) return alert('No history to export.');

    const headers = ['ID', 'Slot', 'Vehicle', 'Owner', 'Entry Time', 'Exit Time', 'Fare'];
    const csvRows = [headers.join(',')];
    
    history.forEach(row => {
        csvRows.push([
            row.id, row.slot_number, `"${row.vehicle_number}"`, `"${row.owner_name}"`,
            `"${new Date(row.entry_time).toLocaleString()}"`,
            `"${new Date(row.exit_time).toLocaleString()}"`, row.fare
        ].join(','));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'parking_history.csv';
    a.click();
});

// Settings and Capacity Management
if (document.getElementById('settingsForm')) {
    document.getElementById('settingsForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const price_per_hour = document.getElementById('setPrice').value;
        const res = await fetchAuth('/api/stats/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ price_per_hour })
        });
        const data = await res.json();
        if (res.ok) {
            alert('Settings Updated!');
            loadDashboard();
        } else {
            alert(data.error);
        }
    });

    document.getElementById('addSlotBtn').addEventListener('click', async () => {
        const res = await fetchAuth('/api/parking/add-slot', { method: 'POST' });
        const data = await res.json();
        if (res.ok) {
            loadDashboard();
        } else {
            alert(data.error);
        }
    });

    document.getElementById('delSlotBtn').addEventListener('click', async () => {
        const slot_number = prompt("Enter the slot number to delete (must be empty):");
        if (!slot_number) return;

        const res = await fetchAuth('/api/parking/delete-slot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slot_number: parseInt(slot_number) })
        });
        const data = await res.json();
        if (res.ok) {
            loadDashboard();
        } else {
            alert(data.error);
        }
    });
}

// Reset Lot
document.getElementById('resetBtn').addEventListener('click', async () => {
    if (confirm('Are you SURE you want to clear all parking data and history? This cannot be undone.')) {
        const res = await fetchAuth('/api/stats/reset', { method: 'POST' });
        const data = await res.json();
        if (res.ok) {
            alert(data.message);
            loadDashboard();
        } else {
            alert(data.error);
        }
    }
});

// Initial load
loadDashboard();
