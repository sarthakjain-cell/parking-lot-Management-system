const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcrypt');

const dbPath = path.resolve(__dirname, 'parking.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    
    // Create admin_users table
    db.run(`CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT
    )`, (err) => {
      if (err) console.error(err.message);
      else initializeAdmin();
    });

    // Create active_parking table (Slots 1-100)
    db.run(`CREATE TABLE IF NOT EXISTS active_parking (
      slot_number INTEGER PRIMARY KEY,
      vehicle_number TEXT,
      owner_name TEXT,
      entry_time DATETIME
    )`, (err) => {
      if (err) console.error(err.message);
      else initializeSlots(); // Initialize 100 slots
    });

    // Create parking_history table
    db.run(`CREATE TABLE IF NOT EXISTS parking_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot_number INTEGER,
      vehicle_number TEXT,
      owner_name TEXT,
      entry_time DATETIME,
      exit_time DATETIME,
      fare REAL
    )`, (err) => {
      if (err) console.error(err.message);
    });

    // Create settings table for dynamic pricing
    db.run(`CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )`, (err) => {
      if (err) console.error(err.message);
      else initializeSettings();
    });
  }
});

function initializeSettings() {
  db.get("SELECT COUNT(*) as count FROM settings", (err, row) => {
    if (err) return console.error(err.message);
    if (row.count === 0) {
      db.run("INSERT INTO settings (key, value) VALUES ('price_per_hour', '20')");
      console.log('Initialized default settings (price_per_hour = 20).');
    }
  });
}

function initializeAdmin() {
  db.get("SELECT COUNT(*) as count FROM admin_users", async (err, row) => {
    if (err) return console.error(err.message);
    if (row.count === 0) {
      // Create default admin user: admin / password123
      const hashedPassword = await bcrypt.hash('password123', 10);
      const stmt = db.prepare("INSERT INTO admin_users (username, password) VALUES (?, ?)");
      stmt.run('admin', hashedPassword);
      stmt.finalize();
      console.log('Default admin user created (admin / password123).');
    }
  });
}

function initializeSlots() {
  db.get("SELECT COUNT(*) as count FROM active_parking", (err, row) => {
    if (err) return console.error(err.message);
    if (row.count === 0) {
      const stmt = db.prepare("INSERT INTO active_parking (slot_number, vehicle_number, owner_name, entry_time) VALUES (?, NULL, NULL, NULL)");
      // Initialize a default of 50 slots, users can add more
      for (let i = 1; i <= 50; i++) {
        stmt.run(i);
      }
      stmt.finalize();
      console.log('Initialized 50 default parking slots.');
    }
  });
}

// Ensure parking lot can be reset easily
db.resetParkingLot = function(callback) {
  db.run("DELETE FROM active_parking", (err) => {
    if (err) return callback(err);
    db.run("DELETE FROM parking_history", (err) => {
      if (err) return callback(err);
      initializeSlots();
      callback(null);
    });
  });
};

module.exports = db;
