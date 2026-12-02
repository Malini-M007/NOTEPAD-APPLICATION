const noteForm = document.getElementById("noteForm");
const noteTitleInput = document.getElementById("noteTitle");
const noteContentInput = document.getElementById("noteContent");
const titleCounter = document.getElementById("titleCounter");
const contentCounter = document.getElementById("contentCounter");
const clearFormBtn = document.getElementById("clearFormBtn");
const saveBtn = document.getElementById("saveBtn");
const statusMessage = document.getElementById("statusMessage");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const searchSummary = document.getElementById("searchSummary");
const notesGrid = document.getElementById("notesGrid");
const noteCountBadge = document.getElementById("noteCount");
const emptyState = document.getElementById("emptyState");
const emptyTitle = document.getElementById("emptyTitle");
const emptySubtitle = document.getElementById("emptySubtitle");

const noteModal = document.getElementById("noteModal");
const modalTitle = document.getElementById("modalTitle");
const modalDate = document.getElementById("modalDate");
const modalContent = document.getElementById("modalContent");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalDoneBtn = document.getElementById("modalDoneBtn");
const modalCopyBtn = document.getElementById("modalCopyBtn");

let searchTimer = null;
let activeModalNote = null;

// If opened via file:// or a static preview server (e.g. Live Server), point API calls to Flask
const API_BASE =
  window.location.protocol === "file:" ||
  (window.location.port && window.location.port !== "5000")
    ? "http://127.0.0.1:5000"
    : "";

/**
 * Display a temporary status message below the form.
 */
function showStatus(text, type = "") {
  statusMessage.textContent = text;
  statusMessage.className = `status-message ${type}`.trim();

  if (text && type === "success") {
    setTimeout(() => {
      if (statusMessage.textContent === text) {
        statusMessage.textContent = "";
        statusMessage.className = "status-message";
      }
    }, 2500);
  }
}

/**
 * Update character counters for the title and content fields.
 */
function updateCounters() {
  titleCounter.textContent = `${noteTitleInput.value.length} / 120`;
  const chars = noteContentInput.value.length;
  contentCounter.textContent = chars === 1 ? "1 char" : `${chars} chars`;
}

/**
 * Format SQLite UTC timestamp (YYYY-MM-DD HH:MM:SS) into a readable local date.
 */
function formatDate(sqliteTimestamp) {
  if (!sqliteTimestamp) return "";
  const isoString = sqliteTimestamp.replace(" ", "T") + "Z";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return sqliteTimestamp;

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Update the note counter pill in the header.
 */
function updateNoteCount(count) {
  noteCountBadge.textContent = count === 1 ? "1 note" : `${count} notes`;
}

/**
 * Open the modal to read a full note.
 */
function openNoteModal(note) {
  activeModalNote = note;
  modalTitle.textContent = note.title;
  modalDate.textContent = `Saved ${formatDate(note.created_at)}`;
  modalContent.textContent = note.content;
  modalCopyBtn.textContent = "Copy Text";
  noteModal.classList.remove("hidden");
}

function closeNoteModal() {
  noteModal.classList.add("hidden");
  activeModalNote = null;
}

/**
 * Copy a note's title and content to the clipboard.
 */
async function copyNoteText(note, buttonEl) {
  const text = `${note.title}\n\n${note.content}`;
  try {
    await navigator.clipboard.writeText(text);
    const previous = buttonEl.textContent;
    buttonEl.textContent = "Copied!";
    setTimeout(() => {
      buttonEl.textContent = previous;
    }, 1500);
  } catch {
    showStatus("Could not copy to clipboard.", "error");
  }
}

/**
 * Build a single note card DOM element safely without innerHTML for user text.
 */
function createNoteCard(note) {
  const card = document.createElement("article");
  card.className = "note-card";
  card.dataset.noteId = note.id;

  const body = document.createElement("div");
  body.className = "note-card-body";
  body.title = "Click to view full note";
  body.addEventListener("click", () => openNoteModal(note));

  const titleEl = document.createElement("h3");
  titleEl.textContent = note.title;

  const contentEl = document.createElement("p");
  contentEl.textContent = note.content;

  body.appendChild(titleEl);
  body.appendChild(contentEl);

  const footer = document.createElement("div");
  footer.className = "note-card-footer";

  const dateEl = document.createElement("span");
  dateEl.className = "note-date";
  dateEl.textContent = formatDate(note.created_at);

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "btn-card-action";
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", () => copyNoteText(note, copyBtn));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn-delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => {
    renderDeleteConfirm(actions, note, deleteBtn, copyBtn);
  });

  actions.appendChild(copyBtn);
  actions.appendChild(deleteBtn);
  footer.appendChild(dateEl);
  footer.appendChild(actions);

  card.appendChild(body);
  card.appendChild(footer);

  return card;
}

/**
 * Replace card action buttons with an inline Confirm / Cancel pair.
 */
function renderDeleteConfirm(actionsContainer, note, originalDeleteBtn, originalCopyBtn) {
  actionsContainer.innerHTML = "";

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "btn-confirm-delete";
  confirmBtn.textContent = "Confirm";

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn-cancel-delete";
  cancelBtn.textContent = "Cancel";

  confirmBtn.addEventListener("click", async () => {
    confirmBtn.disabled = true;
    await deleteNote(note.id);
  });

  cancelBtn.addEventListener("click", () => {
    actionsContainer.innerHTML = "";
    actionsContainer.appendChild(originalCopyBtn);
    actionsContainer.appendChild(originalDeleteBtn);
  });

  actionsContainer.appendChild(confirmBtn);
  actionsContainer.appendChild(cancelBtn);
}

/**
 * Render an array of note objects into the grid or show the empty state.
 */
function renderNotes(notes, query = "") {
  notesGrid.innerHTML = "";
  updateNoteCount(notes.length);

  if (query) {
    searchSummary.textContent =
      notes.length === 1 ? '1 match' : `${notes.length} matches`;
    searchSummary.classList.remove("hidden");
  } else {
    searchSummary.classList.add("hidden");
  }

  if (notes.length === 0) {
    emptyState.classList.remove("hidden");
    if (query) {
      emptyTitle.textContent = "No matching notes";
      emptySubtitle.textContent = `No notes matched "${query}". Try a different keyword.`;
    } else {
      emptyTitle.textContent = "No notes yet";
      emptySubtitle.textContent = "Write your first note above and click Save Note.";
    }
    return;
  }

  emptyState.classList.add("hidden");
  const fragment = document.createDocumentFragment();
  notes.forEach((note) => fragment.appendChild(createNoteCard(note)));
  notesGrid.appendChild(fragment);
}

/**
 * GET /api/notes (with optional ?q= search parameter).
 */
async function fetchNotes(query = "") {
  const url = query
    ? `${API_BASE}/api/notes?q=${encodeURIComponent(query)}`
    : `${API_BASE}/api/notes`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed to load notes.");
    }
    const notes = await response.json();
    renderNotes(notes, query);
  } catch (error) {
    showStatus("Backend offline — run `python app.py` and open http://127.0.0.1:5000", "error");
  }
}

/**
 * POST /api/notes to save a new note without refreshing the page.
 */
async function createNote(title, content) {
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  try {
    const response = await fetch(`${API_BASE}/api/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content }),
    });

    const data = await response.json();
    if (!response.ok) {
      showStatus(data.error || "Failed to save note.", "error");
      return;
    }

    noteForm.reset();
    updateCounters();
    showStatus("Note saved!", "success");

    await fetchNotes(searchInput.value.trim());
  } catch (error) {
    showStatus("Backend offline — run `python app.py` in the project folder first.", "error");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Note";
  }
}

/**
 * DELETE /api/notes/<id> to remove a note permanently.
 */
async function deleteNote(noteId) {
  try {
    const response = await fetch(`${API_BASE}/api/notes/${noteId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      showStatus("Could not delete note.", "error");
      return;
    }

    showStatus("Note deleted.", "success");
    await fetchNotes(searchInput.value.trim());
  } catch (error) {
    showStatus("Backend offline — run `python app.py` in the project folder first.", "error");
  }
}

// Form submit handler
noteForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = noteTitleInput.value.trim();
  const content = noteContentInput.value.trim();

  if (!title || !content) {
    showStatus("Please enter both a title and content.", "error");
    return;
  }

  await createNote(title, content);
});

// Clear composer form
clearFormBtn.addEventListener("click", () => {
  noteForm.reset();
  updateCounters();
  showStatus("");
  noteTitleInput.focus();
});

// Ctrl+Enter or Cmd+Enter inside textarea submits the note
noteContentInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    noteForm.requestSubmit();
  }
});

noteTitleInput.addEventListener("input", updateCounters);
noteContentInput.addEventListener("input", updateCounters);

// Live search with a short debounce
searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim();
  clearSearchBtn.classList.toggle("hidden", query.length === 0);

  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    fetchNotes(query);
  }, 180);
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && searchInput.value) {
    searchInput.value = "";
    clearSearchBtn.classList.add("hidden");
    fetchNotes();
  }
});

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  clearSearchBtn.classList.add("hidden");
  fetchNotes();
  searchInput.focus();
});

// Modal handlers
closeModalBtn.addEventListener("click", closeNoteModal);
modalDoneBtn.addEventListener("click", closeNoteModal);
modalCopyBtn.addEventListener("click", () => {
  if (activeModalNote) {
    copyNoteText(activeModalNote, modalCopyBtn);
  }
});
noteModal.addEventListener("click", (event) => {
  if (event.target === noteModal) {
    closeNoteModal();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !noteModal.classList.contains("hidden")) {
    closeNoteModal();
  }
});

// Initialize on page load
document.addEventListener("DOMContentLoaded", () => {
  updateCounters();
  fetchNotes();
});
