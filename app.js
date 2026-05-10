const STORAGE_KEY = "scifi-tracker:read";
const CUSTOM_KEY = "scifi-tracker:custom";
const THEME_KEY = "scifi-tracker:theme";

const state = {
  curated: [],
  custom: loadCustom(),
  read: loadRead(),
  search: "",
  filter: "all",
  sort: "rank",
};

function loadRead() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveRead() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.read));
}

function loadCustom() {
  try {
    const v = JSON.parse(localStorage.getItem(CUSTOM_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function saveCustom() {
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(state.custom));
}

function allBooks() {
  return [...state.curated, ...state.custom];
}

function addCustomBook({ title, author, year }) {
  const book = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    custom: true,
    title: title.trim(),
    author: author.trim(),
    year: year ? Number(year) : null,
  };
  state.custom.push(book);
  saveCustom();
}

function deleteCustomBook(id) {
  state.custom = state.custom.filter((b) => b.id !== id);
  if (state.read[id]) {
    delete state.read[id];
    saveRead();
  }
  saveCustom();
}

function toggleRead(id, checked) {
  if (checked) state.read[id] = true;
  else delete state.read[id];
  saveRead();
  updateProgress();
}

function updateProgress() {
  const books = allBooks();
  const validIds = new Set(books.map((b) => b.id));
  const count = Object.keys(state.read).filter((id) => validIds.has(id)).length;
  const total = books.length;
  document.getElementById("read-count").textContent = count;
  document.getElementById("total-count").textContent = total;
  document.getElementById("progress-fill").style.width =
    total ? `${(count / total) * 100}%` : "0%";
}

function getVisibleBooks() {
  const q = state.search.trim().toLowerCase();
  let books = allBooks().filter((b) => {
    const isRead = !!state.read[b.id];
    if (state.filter === "read" && !isRead) return false;
    if (state.filter === "unread" && isRead) return false;
    if (q && !b.title.toLowerCase().includes(q) && !b.author.toLowerCase().includes(q))
      return false;
    return true;
  });

  // Custom books (no rank) sort to the end for rank/year, alphabetically for title/author.
  const sorters = {
    rank: (a, b) => {
      if (a.custom && !b.custom) return 1;
      if (!a.custom && b.custom) return -1;
      if (a.custom && b.custom) return a.title.localeCompare(b.title);
      return a.rank - b.rank;
    },
    title: (a, b) => a.title.localeCompare(b.title),
    author: (a, b) => a.author.localeCompare(b.author),
    year: (a, b) => {
      if (a.year == null && b.year == null) return 0;
      if (a.year == null) return 1;
      if (b.year == null) return -1;
      return a.year - b.year;
    },
  };
  books = [...books].sort(sorters[state.sort] || sorters.rank);
  return books;
}

function render() {
  const list = document.getElementById("book-list");
  const empty = document.getElementById("empty");
  const books = getVisibleBooks();

  list.innerHTML = "";
  if (books.length === 0) {
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  const frag = document.createDocumentFragment();
  for (const b of books) {
    const isRead = !!state.read[b.id];
    const li = document.createElement("li");
    li.className = "book" + (isRead ? " read" : "");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = isRead;
    cb.setAttribute("aria-label", `Mark ${b.title} as read`);
    cb.addEventListener("change", (e) => {
      toggleRead(b.id, e.target.checked);
      li.classList.toggle("read", e.target.checked);
    });

    const rank = document.createElement("span");
    rank.className = "rank" + (b.custom ? " custom" : "");
    rank.textContent = b.custom ? "★" : `#${b.rank}`;
    if (b.custom) rank.title = "Added by you";

    const meta = document.createElement("div");
    const title = document.createElement("div");
    title.className = "title";
    title.textContent = b.title;
    const author = document.createElement("div");
    author.className = "author";
    author.textContent = b.author;
    meta.appendChild(title);
    meta.appendChild(author);

    const year = document.createElement("span");
    year.className = "year";
    year.textContent = b.year ?? "";

    li.appendChild(cb);
    li.appendChild(rank);
    li.appendChild(meta);
    li.appendChild(year);

    if (b.custom) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete";
      del.textContent = "×";
      del.title = "Remove this book";
      del.setAttribute("aria-label", `Remove ${b.title}`);
      del.addEventListener("click", () => {
        if (confirm(`Remove "${b.title}"?`)) {
          deleteCustomBook(b.id);
          updateProgress();
          render();
        }
      });
      li.appendChild(del);
    }

    frag.appendChild(li);
  }
  list.appendChild(frag);
}

function wireTheme() {
  const btn = document.getElementById("theme-toggle");
  const sync = () => {
    const theme = document.documentElement.getAttribute("data-theme");
    btn.textContent = theme === "light" ? "☀️" : "🌙";
    btn.title = `Switch to ${theme === "light" ? "dark" : "light"} mode`;
  };
  sync();
  btn.addEventListener("click", () => {
    const next =
      document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    sync();
  });
}

function wireControls() {
  document.getElementById("search").addEventListener("input", (e) => {
    state.search = e.target.value;
    render();
  });
  document.getElementById("filter").addEventListener("change", (e) => {
    state.filter = e.target.value;
    render();
  });
  document.getElementById("sort").addEventListener("change", (e) => {
    state.sort = e.target.value;
    render();
  });

  const form = document.getElementById("add-form");
  const toggle = document.getElementById("add-toggle");
  const cancel = document.getElementById("add-cancel");
  const titleInput = document.getElementById("add-title");

  toggle.addEventListener("click", () => {
    form.hidden = !form.hidden;
    if (!form.hidden) titleInput.focus();
  });
  cancel.addEventListener("click", () => {
    form.reset();
    form.hidden = true;
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    const author = document.getElementById("add-author").value.trim();
    const year = document.getElementById("add-year").value;
    if (!title || !author) return;
    addCustomBook({ title, author, year });
    form.reset();
    form.hidden = true;
    updateProgress();
    render();
  });
}

async function init() {
  const res = await fetch("books.json");
  state.curated = await res.json();
  wireTheme();
  wireControls();
  updateProgress();
  render();
}

init().catch((err) => {
  console.error(err);
  document.getElementById("empty").textContent = "Failed to load books.json";
  document.getElementById("empty").hidden = false;
});
