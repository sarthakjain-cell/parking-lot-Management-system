# Parking Lot Management System

A Full-Stack Parking Lot Management System built with Node.js, Express, SQLite, and Vanilla JavaScript/Bootstrap 5. 

This project was built for a college demonstration and requires absolutely no database installation to run (it uses SQLite).

## Features
- **Visual Dashboard**: 100 parking slots displayed in a dynamic grid (Red = Occupied, Green = Available).
- **Auto-Assignment**: Automatically assigns the nearest available parking slot, or allows manual override.
- **Dynamic Billing**: Calculates fare automatically based on Entry/Exit time (Rs 100 per 6-hour cycle).
- **History & Stats**: Tracks total revenue, live statistics, and exports parking history to CSV.
- **Authentication**: Secured admin portal using JWT.

## Setup Instructions

1. **Prerequisites**: Make sure you have [Node.js](https://nodejs.org/) installed on your machine.
2. **Install Dependencies**:
   Open a terminal in this project folder and run:
   ```bash
   npm install
   ```
3. **Start the Server**:
   ```bash
   npm start
   ```
   *(Note: The server will run on `http://localhost:3000`)*

4. **Login Credentials**:
   - **Username**: `admin`
   - **Password**: `password123`

## Tech Stack
- **Frontend**: HTML5, CSS3, JavaScript, Bootstrap 5, FontAwesome
- **Backend**: Node.js, Express.js, JWT, bcrypt
- **Database**: SQLite3

## Project Structure
- `public/`: Frontend files (HTML, CSS, JS).
- `src/db/`: Database configuration and SQLite file.
- `src/routes/`: Express API routes (Auth, Parking, Stats).
- `src/server.js`: Main backend entry point.
