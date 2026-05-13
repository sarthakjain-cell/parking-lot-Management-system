const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticateToken } = require('./auth');

// Get all slots
router.get('/slots', authenticateToken, (req, res) => {
    db.all("SELECT * FROM active_parking", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Check-in a vehicle
router.post('/checkin', authenticateToken, (req, res) => {
    const { vehicle_number, owner_name, slot_number } = req.body;

    if (!vehicle_number || !owner_name) {
        return res.status(400).json({ error: 'Vehicle number and owner name are required.' });
    }

    const checkInTime = new Date().toISOString();

    const doCheckIn = (slot) => {
        db.run(
            "UPDATE active_parking SET vehicle_number = ?, owner_name = ?, entry_time = ? WHERE slot_number = ?",
            [vehicle_number, owner_name, checkInTime, slot],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Vehicle checked in successfully', slot_number: slot });
            }
        );
    };

    if (slot_number) {
        // Manual slot assignment
        db.get("SELECT vehicle_number FROM active_parking WHERE slot_number = ?", [slot_number], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(400).json({ error: 'Invalid slot number.' });
            if (row.vehicle_number) return res.status(400).json({ error: 'Slot is already occupied.' });
            doCheckIn(slot_number);
        });
    } else {
        // Auto assign lowest available slot
        db.get("SELECT slot_number FROM active_parking WHERE vehicle_number IS NULL ORDER BY slot_number ASC LIMIT 1", (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(400).json({ error: 'Parking lot is full.' });
            doCheckIn(row.slot_number);
        });
    }
});

// Check-out a vehicle
router.post('/checkout', authenticateToken, (req, res) => {
    const { vehicle_number, slot_number } = req.body;

    if (!vehicle_number && !slot_number) {
        return res.status(400).json({ error: 'Vehicle number or slot number is required.' });
    }

    const query = vehicle_number 
        ? "SELECT * FROM active_parking WHERE vehicle_number = ?" 
        : "SELECT * FROM active_parking WHERE slot_number = ? AND vehicle_number IS NOT NULL";
    
    const param = vehicle_number || slot_number;

    db.get(query, [param], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row || !row.vehicle_number) return res.status(400).json({ error: 'Vehicle not found in parking lot.' });

        const entryTime = new Date(row.entry_time);
        const exitTime = new Date();
        const diffMs = exitTime - entryTime;
        const diffHrs = diffMs / (1000 * 60 * 60);

        // Fetch dynamic pricing
        db.get("SELECT value FROM settings WHERE key = 'price_per_hour'", (err, settingRow) => {
            if (err) return res.status(500).json({ error: err.message });
            const pricePerHour = parseFloat(settingRow ? settingRow.value : 20);
            
            // Billing logic: based on dynamic price per hour. Minimum 1 hour charge.
            const billableHours = Math.max(Math.ceil(diffHrs), 1);
            const fare = billableHours * pricePerHour;

            db.serialize(() => {
                db.run("BEGIN TRANSACTION");

                // Insert into history
                db.run(
                    "INSERT INTO parking_history (slot_number, vehicle_number, owner_name, entry_time, exit_time, fare) VALUES (?, ?, ?, ?, ?, ?)",
                    [row.slot_number, row.vehicle_number, row.owner_name, row.entry_time, exitTime.toISOString(), fare]
                );

                // Clear slot
                db.run(
                    "UPDATE active_parking SET vehicle_number = NULL, owner_name = NULL, entry_time = NULL WHERE slot_number = ?",
                    [row.slot_number]
                );

                db.run("COMMIT", (err) => {
                    if (err) return res.status(500).json({ error: 'Error processing check-out.' });
                    res.json({ 
                        message: 'Vehicle checked out successfully', 
                        fare, 
                        exit_time: exitTime.toISOString(),
                        hours_parked: diffHrs.toFixed(2),
                        price_applied: pricePerHour
                    });
                });
            });
        });
    });
});

// Add a new slot
router.post('/add-slot', authenticateToken, (req, res) => {
    db.get("SELECT MAX(slot_number) as maxSlot FROM active_parking", (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        const newSlotNumber = (row.maxSlot || 0) + 1;
        db.run(
            "INSERT INTO active_parking (slot_number, vehicle_number, owner_name, entry_time) VALUES (?, NULL, NULL, NULL)",
            [newSlotNumber],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'Slot added successfully', slot_number: newSlotNumber });
            }
        );
    });
});

// Delete a specific slot (if empty)
router.post('/delete-slot', authenticateToken, (req, res) => {
    const { slot_number } = req.body;
    if (!slot_number) return res.status(400).json({ error: 'Slot number is required.' });

    db.get("SELECT vehicle_number FROM active_parking WHERE slot_number = ?", [slot_number], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(400).json({ error: 'Slot not found.' });
        if (row.vehicle_number) return res.status(400).json({ error: 'Cannot delete an occupied slot.' });

        db.run("DELETE FROM active_parking WHERE slot_number = ?", [slot_number], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'Slot deleted successfully' });
        });
    });
});

module.exports = router;
