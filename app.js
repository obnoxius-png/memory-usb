const starterMemories = [
  {
    type: "photo",
    title: "That golden afternoon",
    description: "We said we'd stay for five minutes. It turned into the whole day.",
    url: "",
  },
  {
    type: "video",
    title: "Our little road trip",
    description: "Singing the wrong words, very loudly.",
    url: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
  },
  {
    type: "song",
    title: "The one that feels like us",
    description: "For all the drives with no destination.",
    url: "https://open.spotify.com/",
  },
];

const wallpaperNames = ["blush", "dusk", "meadow", "sky"];
const storageKey = "little-things-keepsake-v1";
const state = {
  memories: starterMemories.map((memory) => ({ ...memory })),
  wallpaper: "blush",
  note: "I hope whenever you miss me, you can come here and remember how loved you are.",
  signature: "always, me ♡",
  heading: "All our little favorite things.",
};

const $ = (selector) => document.querySelector(selector);
const memoryGrid = $("#memory-grid");
const dialog = $("#memory-dialog");
const form = $("#memory-form");
let selectedType = "photo";
let editingNote = false;
let toastTimer;

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character]);
}

function isSafeHttpUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function renderMemories() {
  memoryGrid.innerHTML = state.memories.map((memory, index) => {
    const url = isSafeHttpUrl(memory.url) ? memory.url : "";
    const cover = memory.type === "photo" && url
      ? `<img src="${escapeHtml(url)}" alt="" loading="lazy" />`
      : "";
    const icon = memory.type === "video" ? "▷" : memory.type === "song" ? "♫" : "♡";
    const typeLabel = memory.type === "photo" ? "PHOTO" : memory.type === "video" ? "LITTLE VIDEO" : "OUR SONG";
    const coverClass = `memory-cover ${memory.type}${cover ? " has-image" : ""}`;
    return `<article class="memory-card" data-index="${index}" tabindex="0" aria-label="${escapeHtml(memory.title)} — open memory">
      <button class="card-remove" type="button" aria-label="Remove ${escapeHtml(memory.title)}" data-remove="${index}">×</button>
      <div class="${coverClass}">${cover}<span class="cover-symbol">${icon}</span></div>
      <span class="memory-card-title">${escapeHtml(memory.title)}</span>
      <span class="memory-card-kind">${typeLabel}</span>
    </article>`;
  }).join("");

  const count = state.memories.length;
  $("#memory-count").textContent = `${count} little thing${count === 1 ? "" : "s"} inside`;
  $("#memory-heading-count").textContent = String(count).padStart(2, "0");
  $("#note-text").textContent = state.note;
  $("#note-signature").textContent = state.signature;
  $("#desktop-heading").innerHTML = escapeHtml(state.heading).replace(/\n/g, "<br>");
  $("#desktop").classList.remove(...wallpaperNames.map((name) => `wallpaper-${name}`));
  $("#desktop").classList.add(`wallpaper-${wallpaperNames.includes(state.wallpaper) ? state.wallpaper : "blush"}`);
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    $("#saved-status").textContent = "Saved on this device";
  } catch (error) {
    $("#saved-status").textContent = "Could not save on this device";
    showToast("Your browser could not save this keepsake locally.");
    console.error("Could not save keepsake to local storage.", error);
  }
}

function restore() {
  try {
    if (location.hash.startsWith("#keepsake=")) {
      const encoded = location.hash.slice("#keepsake=".length);
      const bytes = Uint8Array.from(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));
      const shared = JSON.parse(new TextDecoder().decode(bytes));
      if (shared && Array.isArray(shared.memories) && typeof shared.note === "string") {
        Object.assign(state, shared);
        $("#saved-status").textContent = "A little gift, shared with you";
        return;
      }
    }
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.memories) && typeof parsed.note === "string") {
        Object.assign(state, parsed);
      }
    }
  } catch (error) {
    console.error("Could not restore the keepsake.", error);
    showToast("This keepsake link could not be opened. Showing the example instead.");
  }
}

function openMemoryDialog(type = "photo") {
  editingNote = false;
  $("#dialog-kicker").textContent = "GROW YOUR LITTLE UNIVERSE";
  $("#dialog-title").textContent = "Add a memory";
  $("#save-memory").innerHTML = "Add to our memories <span>♡</span>";
  $("#type-picker").hidden = false;
  $("#memory-title").value = "";
  $("#memory-title").placeholder = "The day we got lost (and didn't mind)";
  $("#memory-url").value = "";
  $("#memory-url").placeholder = "https://...";
  $("#memory-url").required = false;
  $("#memory-description").value = "";
  $("#memory-description").placeholder = "The little story behind this moment...";
  setSelectedType(type);
  dialog.showModal();
}

function openNoteDialog() {
  editingNote = true;
  $("#dialog-kicker").textContent = "A LITTLE MESSAGE";
  $("#dialog-title").textContent = "Write your note";
  $("#type-picker").hidden = true;
  $("#memory-title").value = state.signature;
  $("#memory-title").placeholder = "always, me ♡";
  $("#memory-url").value = "";
  $("#memory-url").required = false;
  $("#memory-description").value = state.note;
  $("#memory-description").placeholder = "Write something from the heart...";
  $("#save-memory").innerHTML = "Save your note <span>♡</span>";
  dialog.showModal();
}

function setSelectedType(type) {
  selectedType = type;
  document.querySelectorAll(".type-option").forEach((button) => {
    button.classList.toggle("selected", button.dataset.type === type);
  });
  const labels = { photo: "photo", video: "YouTube video", song: "Spotify track or playlist" };
  $("#memory-url").placeholder = `Link to a ${labels[type]}`;
}

function shareKeepsake() {
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(state));
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const link = `${location.origin}${location.pathname}#keepsake=${encoded}`;
    history.replaceState(null, "", link);
    if (!navigator.clipboard?.writeText) {
      showToast("Your link is ready in the address bar — copy it to share ♡");
      return;
    }
    navigator.clipboard.writeText(link).then(() => {
      showToast("Your keepsake link is copied — send it to your person ♡");
    }).catch((error) => {
      console.error("Could not copy keepsake link.", error);
      showToast("Couldn't copy automatically. Copy the link from your browser's address bar.");
    });
  } catch (error) {
    console.error("Could not create keepsake link.", error);
    showToast("Couldn't create a share link. Try removing a large link and try again.");
  }
}

function connectUsb() {
  const computer = $("#computer");
  if (computer.classList.contains("is-connected")) return;
  computer.classList.add("is-connecting");
  $("#plug-button-label").textContent = "Connected";
  window.setTimeout(() => {
    computer.classList.remove("is-connecting");
    computer.classList.add("is-connected");
  }, 800);
}

$("#plug-button").addEventListener("click", connectUsb);
$("#locked-plug-button").addEventListener("click", connectUsb);
$("#share-button").addEventListener("click", shareKeepsake);
$("#add-memory").addEventListener("click", () => openMemoryDialog());
$("#edit-note").addEventListener("click", openNoteDialog);
$("#dialog-close").addEventListener("click", () => dialog.close());
$("#cancel-memory").addEventListener("click", () => dialog.close());

document.querySelectorAll(".type-option").forEach((button) => {
  button.addEventListener("click", () => setSelectedType(button.dataset.type));
});

$("#wallpaper-toggle").addEventListener("click", () => {
  const menu = $("#wallpaper-menu");
  menu.hidden = !menu.hidden;
});

document.querySelectorAll(".wallpaper-swatch").forEach((button) => {
  button.addEventListener("click", () => {
    state.wallpaper = button.dataset.wallpaper;
    renderMemories();
    persist();
    $("#wallpaper-menu").hidden = true;
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".monitor-menu-button, .wallpaper-menu")) {
    $("#wallpaper-menu").hidden = true;
  }
});

memoryGrid.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) {
    state.memories.splice(Number(removeButton.dataset.remove), 1);
    renderMemories();
    persist();
    return;
  }
  const card = event.target.closest(".memory-card");
  if (!card) return;
  const memory = state.memories[Number(card.dataset.index)];
  if (memory && isSafeHttpUrl(memory.url)) window.open(memory.url, "_blank", "noopener,noreferrer");
});

memoryGrid.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".memory-card")) {
    event.preventDefault();
    const memory = state.memories[Number(event.target.dataset.index)];
    if (memory && isSafeHttpUrl(memory.url)) window.open(memory.url, "_blank", "noopener,noreferrer");
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = $("#memory-title").value.trim();
  const description = $("#memory-description").value.trim();
  if (editingNote) {
    state.note = description || "A little reminder that you are loved. ♡";
    state.signature = title || "always, me ♡";
    $("#save-memory").innerHTML = "Add to our memories <span>♡</span>";
  } else {
    const url = $("#memory-url").value.trim();
    if (url && !isSafeHttpUrl(url)) {
      showToast("Please use a link that starts with http:// or https://");
      return;
    }
    state.memories.unshift({ type: selectedType, title, description, url });
  }
  renderMemories();
  persist();
  dialog.close();
  showToast(editingNote ? "Your little note is tucked in ♡" : "A new memory, saved with love ♡");
});

restore();
renderMemories();
