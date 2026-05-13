const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticateToken } = require('./auth');

// Get overall stats
router.get('/dashboard', authenticateToken, (req, res) => {
    db.get("SELECT COUNT(*) as occupied FROM active_parking WHERE vehicle_number IS NOT NULL", (err, occupiedRow) => {
        if (err) return res.status(500).json({ error: err.message });
        
        db.get("SELECT COUNT(*) as totalSlots FROM active_parking", (err, totalRow) => {
            if (err) return res.status(500).json({ error: err.message });

            db.get("SELECT SUM(fare) as totalRevenue FROM parking_history", (err, revenueRow) => {
                if (err) return res.status(500).json({ error: err.message });
                
                db.get("SELECT value FROM settings WHERE key = 'price_per_hour'", (err, settingRow) => {
                    const pricePerHour = settingRow ? settingRow.value : 20;

                    res.json({
                        total_slots: totalRow.totalSlots,
                        occupied_slots: occupiedRow.occupied,
                        available_slots: totalRow.totalSlots - occupiedRow.occupied,
                        total_revenue: revenueRow.totalRevenue || 0,
                        price_per_hour: pricePerHour
                    });
                });
            });
        });
    });
});

// Get parking history
router.get('/history', authenticateToken, (req, res) => {
    db.all("SELECT * FROM parking_history ORDER BY exit_time DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Reset Parking Lot
router.post('/reset', authenticateToken, (req, res) => {
    db.resetParkingLot((err) => {
        if (err) return res.status(500).json({ error: 'Failed to reset parking lot.' });
        res.json({ message: 'Parking lot has been reset successfully.' });
    });
});

// Update Settings
router.post('/settings', authenticateToken, (req, res) => {
    const { price_per_hour } = req.body;
    if (!price_per_hour) return res.status(400).json({ error: 'Price per hour is required.' });

    db.run("UPDATE settings SET value = ? WHERE key = 'price_per_hour'", [price_per_hour], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Settings updated successfully' });
    });
});

module.exports = router;
