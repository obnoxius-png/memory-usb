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
const memoryTypes = ["photo", "video", "song"];
const storageKey = "little-things-keepsake-v3";
const previousStorageKey = "little-things-keepsake-v2";
const legacyStorageKey = "little-things-keepsake-v1";
const maxImageInputBytes = 12 * 1024 * 1024;
const maxImageDataBytes = 512 * 1024;
const maxImageDataLength = 720_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const $ = (selector) => document.querySelector(selector);
const state = makeDefaultState();
const memoryGrid = $("#memory-grid");
const memoryDialog = $("#memory-dialog");
const imageViewerDialog = $("#image-viewer-dialog");
const memoryForm = $("#memory-form");
let selectedType = "photo";
let editingNote = false;
let toastTimer;
let saveQueue = Promise.resolve();
let persistTimer;

function makeDefaultState() {
  return {
    memories: starterMemories.map((memory) => ({ ...memory })),
    wallpaper: "blush",
    wallpaperColor: "#f0dce9",
    usbColor: "#d99c94",
    pageColor: "#e8e6ff",
    noteColor: "#fff4bd",
    garden: true,
    motion: true,
    desktopTitle: "our little universe",
    usbLabel: "OUR LITTLE UNIVERSE",
    note: "I hope whenever you miss me, you can come here and remember how loved you are.",
    signature: "always, me ♡",
    heading: "All our little favorite things.",
  };
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3200);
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

function normalizeState(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value.memories)) return null;
  if (!value.memories.every((memory) =>
    memory && memoryTypes.includes(memory.type) &&
    typeof memory.title === "string" && typeof memory.description === "string" &&
    typeof memory.url === "string" &&
    (memory.imageData === undefined ||
      (typeof memory.imageData === "string" && memory.imageData.length <= maxImageDataLength &&
        (memory.imageData === "" || /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(memory.imageData)))))) return null;
  if (typeof value.note !== "string") return null;

  const defaults = makeDefaultState();
  return {
    ...defaults,
    ...value,
    memories: value.memories.map((memory) => ({
      type: memory.type,
      title: memory.title.slice(0, 120),
      description: memory.description.slice(0, 500),
      url: memory.url.slice(0, 4096),
      imageData: memory.imageData || "",
    })),
    wallpaper: wallpaperNames.includes(value.wallpaper) || value.wallpaper === "custom" ? value.wallpaper : defaults.wallpaper,
    wallpaperColor: isHexColor(value.wallpaperColor) ? value.wallpaperColor : defaults.wallpaperColor,
    usbColor: isHexColor(value.usbColor) ? value.usbColor : defaults.usbColor,
    pageColor: isHexColor(value.pageColor) ? value.pageColor : defaults.pageColor,
    noteColor: isHexColor(value.noteColor) ? value.noteColor : defaults.noteColor,
    garden: typeof value.garden === "boolean" ? value.garden : defaults.garden,
    motion: typeof value.motion === "boolean" ? value.motion : defaults.motion,
    desktopTitle: typeof value.desktopTitle === "string" ? value.desktopTitle.slice(0, 40) : defaults.desktopTitle,
    usbLabel: typeof value.usbLabel === "string" ? value.usbLabel.slice(0, 28) : defaults.usbLabel,
    signature: typeof value.signature === "string" ? value.signature.slice(0, 80) : defaults.signature,
    heading: typeof value.heading === "string" ? value.heading.slice(0, 120) : defaults.heading,
  };
}

function isHexColor(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

function renderMemories() {
  memoryGrid.innerHTML = state.memories.map((memory, index) => {
    const url = isSafeHttpUrl(memory.url) ? memory.url : "";
    const imageSource = memory.imageData || url;
    const cover = memory.type === "photo" && imageSource
      ? `<img src="${escapeHtml(imageSource)}" alt="" loading="lazy" />`
      : "";
    const icon = memory.type === "video" ? "▷" : memory.type === "song" ? "♫" : "▧";
    const typeLabel = memory.type === "photo" ? "PHOTO" : memory.type === "video" ? "LITTLE VIDEO" : "OUR SONG";
    const coverClass = `memory-cover ${memory.type}${cover ? " has-image" : ""}`;
    return `<article class="memory-card" data-index="${index}" tabindex="0" aria-label="${escapeHtml(memory.title)} — open memory">
      <button class="card-remove" type="button" aria-label="Remove ${escapeHtml(memory.title)}" data-remove="${index}">×</button>
      <div class="${coverClass}">${cover}${cover ? "" : `<span class="cover-symbol">${icon}</span>`}</div>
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
  $("#window-title").textContent = state.desktopTitle;
  $("#desktop-heading-input").value = state.heading;
  $("#usb-label").textContent = state.usbLabel;
  $("#desktop").classList.remove(...wallpaperNames.map((name) => `wallpaper-${name}`), "wallpaper-custom");
  $("#desktop").style.removeProperty("--custom-wallpaper");
  $("#desktop").classList.add(state.wallpaper === "custom" ? "wallpaper-custom" : `wallpaper-${state.wallpaper}`);
  if (state.wallpaper === "custom") $("#desktop").style.setProperty("--custom-wallpaper", state.wallpaperColor);
  $(".usb-body").style.setProperty("--usb-color", state.usbColor);
  $(".sticky-note").style.setProperty("--note-color", state.noteColor);
  document.body.style.setProperty("--page-color", state.pageColor);
  document.body.classList.toggle("garden-hidden", !state.garden);
  document.body.classList.toggle("still-garden", !state.motion);
  $("#wallpaper-color").value = state.wallpaperColor;
  $("#usb-color-picker").value = state.usbColor;
  $("#page-color-picker").value = state.pageColor;
  $("#note-color-picker").value = state.noteColor;
  $("#desktop-title-input").value = state.desktopTitle;
  $("#usb-label-input").value = state.usbLabel;
  $("#garden-toggle").checked = state.garden;
  $("#motion-toggle").checked = state.motion;
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(encoded) {
  if (typeof encoded !== "string" || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error("Invalid keepsake data.");
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function readLocalState() {
  try {
    for (const key of [storageKey, legacyStorageKey]) {
      const saved = localStorage.getItem(key);
      if (!saved) continue;
      const normalized = normalizeState(JSON.parse(saved));
      if (normalized) return { state: normalized, needsMigration: key !== storageKey };
    }
    return null;
  } catch (error) {
    console.error("Could not read the keepsake saved in this browser.", error);
    return null;
  }
}

async function initialize() {
  if (location.hash.startsWith("#keepsake=")) {
    try {
      const token = location.hash.slice("#keepsake=".length);
      const shared = normalizeState(JSON.parse(decoder.decode(decodeBase64Url(token))));
      if (!shared) throw new Error("The shared keepsake data is incomplete or invalid.");
      applyState(shared);
      $("#saved-status").textContent = "Shared keepsake loaded";
      renderMemories();
      void persist();
    } catch (error) {
      console.error("Could not open the shared keepsake.", error);
      showToast("This keepsake link is damaged or invalid.");
    }
    return;
  }

  const saved = readLocalState();
  if (saved) {
    applyState(saved.state);
    $("#saved-status").textContent = "Saved in this browser";
    renderMemories();
    if (saved.needsMigration) void persist();
  } else if (localStorage.getItem(previousStorageKey)) {
    $("#saved-status").textContent = "Older password-protected save found";
    showToast("This older keepsake is password-protected and can't be opened without its password.");
  }
}

function applyState(value) {
  const normalized = normalizeState(value);
  if (!normalized) throw new Error("Keepsake data is incomplete or invalid.");
  Object.assign(state, normalized);
}

function persist() {
  const snapshot = { ...state, memories: state.memories.map((memory) => ({ ...memory })) };
  $("#saved-status").textContent = "Saving…";
  saveQueue = saveQueue.then(async () => {
    localStorage.setItem(storageKey, JSON.stringify(snapshot));
    localStorage.removeItem(legacyStorageKey);
    $("#saved-status").textContent = "Saved in this browser";
  }).catch((error) => {
    $("#saved-status").textContent = "Could not save";
    showToast("Could not save the keepsake on this device.");
    console.error("Could not persist the keepsake.", error);
  });
  return saveQueue;
}

function schedulePersist() {
  window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => { void persist(); }, 400);
}

function openMemoryDialog(type = "photo") {
  editingNote = false;
  $("#dialog-kicker").textContent = "GROW YOUR LITTLE UNIVERSE";
  $("#dialog-title").textContent = "Add a memory";
  $("#save-memory").innerHTML = "Add to our memories <span>♡</span>";
  $("#type-picker").hidden = false;
  $("#memory-url-label").hidden = false;
  $("#memory-url").hidden = false;
  $("#memory-title").value = "";
  $("#memory-title").placeholder = "The day we got lost (and didn't mind)";
  $("#memory-url").value = "";
  $("#memory-url").placeholder = "https://...";
  $("#memory-url").required = false;
  $("#memory-file").value = "";
  $("#memory-description").value = "";
  $("#memory-description").placeholder = "The little story behind this moment...";
  setSelectedType(type);
  memoryDialog.showModal();
}

function openNoteDialog() {
  editingNote = true;
  $("#dialog-kicker").textContent = "A LITTLE MESSAGE";
  $("#dialog-title").textContent = "Write your note";
  $("#type-picker").hidden = true;
  $("#photo-upload-field").hidden = true;
  $("#memory-url-label").hidden = true;
  $("#memory-url").hidden = true;
  $("#memory-title").value = state.signature;
  $("#memory-title").placeholder = "always, me ♡";
  $("#memory-url").value = "";
  $("#memory-url").required = false;
  $("#memory-file").value = "";
  $("#memory-description").value = state.note;
  $("#memory-description").placeholder = "Write something from the heart...";
  $("#save-memory").innerHTML = "Save your note <span>♡</span>";
  memoryDialog.showModal();
}

function setSelectedType(type) {
  selectedType = type;
  if (type !== "photo") $("#memory-file").value = "";
  document.querySelectorAll(".type-option").forEach((button) => {
    button.classList.toggle("selected", button.dataset.type === type);
  });
  const labels = { photo: "photo", video: "YouTube video", song: "Spotify track or playlist" };
  $("#photo-upload-field").hidden = type !== "photo";
  $("#memory-url-label").innerHTML = type === "photo"
    ? 'PHOTO LINK <span class="field-hint">optional alternative</span>'
    : 'LINK <span class="field-hint">YouTube or Spotify URL</span>';
  $("#memory-url").placeholder = `Link to a ${labels[type]}`;
}

async function optimizeImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > maxImageInputBytes) throw new Error("Choose a photo smaller than 12 MB.");

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not prepare this photo.");

    let scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 8; attempt++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const quality = Math.max(0.5, 0.82 - attempt * 0.06);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (!blob) throw new Error("Your browser could not prepare this photo.");
      if (blob.size <= maxImageDataBytes) {
        return await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.addEventListener("load", () => resolve(reader.result), { once: true });
          reader.addEventListener("error", () => reject(new Error("Could not read this photo.")), { once: true });
          reader.readAsDataURL(blob);
        });
      }
      scale *= 0.8;
    }
    throw new Error("This photo could not be reduced enough. Try a smaller image.");
  } catch (error) {
    if (error instanceof Error && /^(Your browser|Could not|This photo)/.test(error.message)) throw error;
    throw new Error("Could not open this image. Try a JPEG, PNG, or WebP photo.");
  } finally {
    bitmap?.close();
  }
}

async function shareKeepsake() {
  const button = $("#share-button");
  button.disabled = true;
  try {
    window.clearTimeout(persistTimer);
    await persist();
    await saveQueue;
    const token = encodeBase64Url(encoder.encode(JSON.stringify(state)));
    const link = `${location.origin}${location.pathname}#keepsake=${token}`;
    if (link.length > 12_000) {
      showToast(state.memories.some((memory) => memory.imageData)
        ? "Uploaded photos are saved on this device. Use photo links to share your keepsake."
        : "This link is too large to share. Remove some memories or use shorter links.");
      return;
    }
    history.replaceState(null, "", link);
    if (!navigator.clipboard?.writeText) {
      showToast("Share link ready in the address bar.");
      return;
    }
    await navigator.clipboard.writeText(link);
    showToast("Share link copied ♡");
  } catch (error) {
    console.error("Could not create or copy the keepsake link.", error);
    showToast("Couldn't create the share link. Please try again.");
  } finally {
    button.disabled = false;
  }
}

function applyWallpaper() {
  $("#desktop").classList.remove(...wallpaperNames.map((name) => `wallpaper-${name}`), "wallpaper-custom");
  $("#desktop").style.removeProperty("--custom-wallpaper");
  if (state.wallpaper === "custom") {
    $("#desktop").classList.add("wallpaper-custom");
    $("#desktop").style.setProperty("--custom-wallpaper", state.wallpaperColor);
  } else {
    $("#desktop").classList.add(`wallpaper-${state.wallpaper}`);
  }
}

$("#plug-button").addEventListener("click", connectUsb);
$("#locked-plug-button").addEventListener("click", connectUsb);
$("#share-button").addEventListener("click", () => { void shareKeepsake(); });
$("#add-memory").addEventListener("click", () => openMemoryDialog());
$("#edit-note").addEventListener("click", openNoteDialog);
$("#dialog-close").addEventListener("click", () => memoryDialog.close());
$("#cancel-memory").addEventListener("click", () => memoryDialog.close());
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
    applyWallpaper();
    persist();
  });
});

$("#wallpaper-color").addEventListener("input", (event) => {
  state.wallpaper = "custom";
  state.wallpaperColor = event.target.value;
  applyWallpaper();
  schedulePersist();
});
$("#usb-color-picker").addEventListener("input", (event) => {
  state.usbColor = event.target.value;
  $(".usb-body").style.setProperty("--usb-color", state.usbColor);
  schedulePersist();
});
$("#page-color-picker").addEventListener("input", (event) => {
  state.pageColor = event.target.value;
  document.body.style.setProperty("--page-color", state.pageColor);
  schedulePersist();
});
$("#note-color-picker").addEventListener("input", (event) => {
  state.noteColor = event.target.value;
  $(".sticky-note").style.setProperty("--note-color", state.noteColor);
  schedulePersist();
});
$("#desktop-title-input").addEventListener("input", (event) => {
  state.desktopTitle = event.target.value.slice(0, 40);
  $("#window-title").textContent = state.desktopTitle;
  schedulePersist();
});
$("#desktop-heading-input").addEventListener("input", (event) => {
  state.heading = event.target.value.slice(0, 120);
  $("#desktop-heading").textContent = state.heading;
  schedulePersist();
});
$("#usb-label-input").addEventListener("input", (event) => {
  state.usbLabel = event.target.value.slice(0, 28);
  $("#usb-label").textContent = state.usbLabel;
  schedulePersist();
});
$("#garden-toggle").addEventListener("change", (event) => {
  state.garden = event.target.checked;
  document.body.classList.toggle("garden-hidden", !state.garden);
  persist();
});
$("#motion-toggle").addEventListener("change", (event) => {
  state.motion = event.target.checked;
  document.body.classList.toggle("still-garden", !state.motion);
  persist();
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
  if (memory?.type === "photo" && (memory.imageData || isSafeHttpUrl(memory.url))) {
    const image = $("#image-viewer-image");
    image.src = memory.imageData || memory.url;
    image.alt = memory.title;
    $("#image-viewer-title").textContent = memory.title;
    const description = $("#image-viewer-description");
    description.textContent = memory.description;
    description.hidden = !memory.description;
    imageViewerDialog.showModal();
  } else if (memory && isSafeHttpUrl(memory.url)) {
    window.open(memory.imageData || memory.url, "_blank", "noopener,noreferrer");
  }
});

memoryGrid.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".memory-card")) {
    event.preventDefault();
    const memory = state.memories[Number(event.target.dataset.index)];
    memoryGrid.querySelector(`[data-index="${event.target.dataset.index}"]`)?.click();
  }
});

$("#image-viewer-close").addEventListener("click", () => imageViewerDialog.close());
imageViewerDialog.addEventListener("click", (event) => {
  if (event.target === imageViewerDialog) imageViewerDialog.close();
});

$("#memory-url").addEventListener("input", () => {
  if ($("#memory-url").value) $("#memory-file").value = "";
});

$("#memory-file").addEventListener("change", () => {
  if ($("#memory-file").files.length) $("#memory-url").value = "";
});

memoryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = $("#memory-title").value.trim();
  const description = $("#memory-description").value.trim();
  if (editingNote) {
    state.note = description || "A little reminder that you are loved. ♡";
    state.signature = title || "always, me ♡";
    $("#save-memory").innerHTML = "Add to our memories <span>♡</span>";
  } else {
    const url = $("#memory-url").value.trim();
    const file = $("#memory-file").files[0];
    if (url && !isSafeHttpUrl(url)) {
      showToast("Please use a link that starts with http:// or https://");
      return;
    }
    let imageData = "";
    if (file) {
      try {
        imageData = await optimizeImage(file);
      } catch (error) {
        showToast(error.message);
        return;
      }
    }
    state.memories.unshift({ type: selectedType, title, description, url: file ? "" : url, imageData });
  }
  renderMemories();
  void persist();
  memoryDialog.close();
  showToast(editingNote ? "Your little note is tucked in ♡" : "A new memory, saved with love ♡");
});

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

renderMemories();
void initialize();
