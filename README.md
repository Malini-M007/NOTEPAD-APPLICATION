# Quick Note Application

A clean, responsive **Quick Note** web app with a pastel purple and white card-based interface, powered by **Python Flask** and **SQLite**.

## Features
- Create and save notes with a title and content
- View all saved notes in a responsive card layout without page refreshes
- Search notes by title or content in real time
- Delete notes with inline confirmation
- Permanent storage in SQLite (`notes.db`)

## Project Structure
- `app.py` — Flask server, SQLite database setup, and REST APIs (`GET`, `POST`, `DELETE`)
- `templates/index.html` — Main HTML page
- `static/style.css` — Pastel purple & white responsive styling
- `static/app.js` — Fetch API integration for loading, saving, searching, and deleting notes
- `requirements.txt` — Python dependencies

## Setup & Run
1. Install Flask:
   ```bash
   pip install -r requirements.txt
   ```
2. Start the Flask server:
   ```bash
   python app.py
   ```
3. Open your browser to `http://127.0.0.1:5000`.

