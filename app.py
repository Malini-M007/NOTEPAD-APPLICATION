import os
import sqlite3
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Store the SQLite database inside the project folder
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, "notes.db")


def get_db_connection():
    """Open a connection to the SQLite database with row factory enabled."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create the notes table if it does not already exist."""
    with get_db_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()


@app.route("/")
def index():
    """Render the main Quick Note Application page."""
    return render_template("index.html")


@app.route("/api/notes", methods=["GET"])
def get_notes():
    """Return all saved notes, optionally filtered by a search query (?q=)."""
    query = request.args.get("q", "").strip()

    with get_db_connection() as conn:
        if query:
            like_pattern = f"%{query}%"
            rows = conn.execute(
                """
                SELECT id, title, content, created_at
                FROM notes
                WHERE title LIKE ? OR content LIKE ?
                ORDER BY created_at DESC, id DESC
                """,
                (like_pattern, like_pattern),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, title, content, created_at
                FROM notes
                ORDER BY created_at DESC, id DESC
                """
            ).fetchall()

    notes = [dict(row) for row in rows]
    return jsonify(notes), 200


@app.route("/api/notes", methods=["POST"])
def create_note():
    """Create and permanently save a new note."""
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    content = (data.get("content") or "").strip()

    if not title or not content:
        return (
            jsonify({"error": "Both title and content are required."}),
            400,
        )

    with get_db_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO notes (title, content) VALUES (?, ?)",
            (title, content),
        )
        conn.commit()
        note_id = cursor.lastrowid
        row = conn.execute(
            "SELECT id, title, content, created_at FROM notes WHERE id = ?",
            (note_id,),
        ).fetchone()

    return jsonify(dict(row)), 201


@app.route("/api/notes/<int:note_id>", methods=["DELETE"])
def delete_note(note_id):
    """Delete a note by its ID."""
    with get_db_connection() as conn:
        cursor = conn.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        conn.commit()

    if cursor.rowcount == 0:
        return jsonify({"error": "Note not found."}), 404

    return jsonify({"deleted": True, "id": note_id}), 200


@app.after_request
def add_cors_headers(response):
    """Allow requests if index.html is previewed from another local port or file://."""
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


# Ensure the database is initialized whether run via `python app.py` or `flask run`
init_db()

if __name__ == "__main__":
    app.run(debug=True)

