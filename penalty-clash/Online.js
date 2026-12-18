import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDHbf1aRhlBzi16L7ZYzI9FsfAYK3iOhf8",
  authDomain: "chat-2-7d869.firebaseapp.com",
  databaseURL: "https://chat-2-7d869-default-rtdb.firebaseio.com",
  projectId: "chat-2-7d869",
  storageBucket: "chat-2-7d869.firebasestorage.app",
  messagingSenderId: "666033759918",
  appId: "1:666033759918:web:437edc3155bb3227746f3f",
  measurementId: "G-V9FLBSRG3Y"
};

const app = initializeApp(firebaseConfig, "penalty-clash-online");
const auth = getAuth(app);
const db = getDatabase(app);
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let user = null;
let roomCode = "";
let roomRef = null;
let stopRoomListener = null;
let isHost = false;

const overlay = document.createElement("div");
overlay.className = "online-overlay hidden";
overlay.innerHTML = `
  <section class="online-panel" role="dialog" aria-modal="true" aria-labelledby="online-title">
    <button class="online-close" type="button" aria-label="Close">×</button>
    <h2 id="online-title">ONLINE PARTY</h2>
    <p class="online-status" aria-live="polite">Connecting to Firebase…</p>
    <div class="online-controls">
      <button class="btn btn-green online-create" type="button">CREATE PARTY</button>
      <div class="online-join-row">
        <input class="online-code-input" type="text" maxlength="6" placeholder="ROOM CODE" aria-label="Room code" autocomplete="off">
        <button class="btn btn-blue online-join" type="button">JOIN</button>
      </div>
    </div>
    <div class="online-lobby hidden">
      <div class="online-code-label">ROOM CODE</div>
      <div class="online-code"></div>
      <button class="btn btn-blue online-copy" type="button">COPY CODE</button>
      <p class="online-players"></p>
      <p class="online-note">Party lobby connected. Online gameplay turns are not synced yet.</p>
      <button class="btn btn-red online-leave" type="button">LEAVE PARTY</button>
    </div>
  </section>`;
document.body.appendChild(overlay);

const statusEl = overlay.querySelector(".online-status");
const controlsEl = overlay.querySelector(".online-controls");
const lobbyEl = overlay.querySelector(".online-lobby");
const codeInput = overlay.querySelector(".online-code-input");
const createBtn = overlay.querySelector(".online-create");
const joinBtn = overlay.querySelector(".online-join");

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

function makeCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map(byte => alphabet[byte % alphabet.length]).join("");
}

function openDialog() {
  overlay.classList.remove("hidden");
  setStatus(user ? "Ready to create or join a party." : "Connecting to Firebase…");
  createBtn.disabled = !user;
  joinBtn.disabled = !user;
}

function closeDialog() {
  overlay.classList.add("hidden");
}

function stopListening() {
  if (stopRoomListener) stopRoomListener();
  stopRoomListener = null;
}

function renderRoom(room) {
  if (!room) {
    stopListening();
    roomCode = "";
    roomRef = null;
    lobbyEl.classList.add("hidden");
    controlsEl.classList.remove("hidden");
    setStatus("This party is no longer available.", true);
    window.dispatchEvent(new CustomEvent("penalty:party-updated", { detail: { room: null, roomCode: "", isHost: false } }));
    return;
  }

  controlsEl.classList.add("hidden");
  lobbyEl.classList.remove("hidden");
  overlay.querySelector(".online-code").textContent = roomCode;
  const otherName = isHost ? room.guestName : room.hostName;
  const otherUid = isHost ? room.guestUid : room.hostUid;
  overlay.querySelector(".online-players").textContent = otherUid
    ? `Opponent connected: ${otherName || "Player"}`
    : "Waiting for another player to join…";
  setStatus(isHost ? "Party created." : "Joined party.");
  window.dispatchEvent(new CustomEvent("penalty:party-updated", { detail: { room, roomCode, isHost } }));
}

function watchRoom(code) {
  roomCode = code;
  roomRef = ref(db, `parties/${code}`);
  stopListening();
  stopRoomListener = onValue(roomRef, snapshot => renderRoom(snapshot.val()), error => {
    setStatus(error.message || "Could not read this party. Check your Realtime Database rules.", true);
  });
}

async function createParty() {
  if (!user) return setStatus("Still connecting to Firebase. Try again in a moment.", true);
  setStatus("Creating party…");
  const code = makeCode();
  const newRoomRef = ref(db, `parties/${code}`);
  try {
    const result = await runTransaction(newRoomRef, current => current === null ? {
      hostUid: user.uid,
      hostName: "Player",
      guestUid: null,
      guestName: null,
      createdAt: Date.now()
    } : undefined);
    if (!result.committed) return setStatus("Could not reserve a room code. Try again.", true);
    isHost = true;
    roomCode = code;
    roomRef = newRoomRef;
    await onDisconnect(roomRef).remove();
    watchRoom(code);
    return code;
  } catch (error) {
    setStatus(error.message || "Party creation failed. Check your Realtime Database rules.", true);
  }
}

async function joinParty(customCode) {
  if (!user) return setStatus("Still connecting to Firebase. Try again in a moment.", true);
  const code = (typeof customCode === "string" ? customCode : codeInput.value).trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return setStatus("Enter a valid 6-character room code.", true);
  codeInput.value = code;
  setStatus("Joining party…");
  const targetRef = ref(db, `parties/${code}`);
  try {
    const result = await runTransaction(targetRef, room => {
      if (!room || room.hostUid === user.uid || (room.guestUid && room.guestUid !== user.uid)) return;
      return { ...room, guestUid: user.uid, guestName: "Player" };
    });
    if (!result.committed) return setStatus("Party not found or already full.", true);
    isHost = false;
    roomRef = targetRef;
    roomCode = code;
    await onDisconnect(ref(db, `parties/${code}/guestUid`)).remove();
    await onDisconnect(ref(db, `parties/${code}/guestName`)).remove();
    watchRoom(code);
    return code;
  } catch (error) {
    setStatus(error.message || "Joining failed. Check your Realtime Database rules.", true);
  }
}

async function leaveParty() {
  stopListening();
  const previousRef = roomRef;
  const previousCode = roomCode;
  const wasHost = isHost;
  roomRef = null;
  roomCode = "";
  lobbyEl.classList.add("hidden");
  controlsEl.classList.remove("hidden");
  setStatus("You left the party.");
  if (!previousRef || !user) return;
  try {
    if (wasHost) {
      await remove(previousRef);
    } else {
      await Promise.all([
        remove(ref(db, `parties/${previousCode}/guestUid`)),
        remove(ref(db, `parties/${previousCode}/guestName`))
      ]);
    }
  } catch (error) {
    setStatus(error.message || "Could not update the party. Check your database rules.", true);
  }
}

async function copyCode() {
  try {
    await navigator.clipboard.writeText(roomCode);
    setStatus("Room code copied. Send it to your friend.");
  } catch {
    setStatus(`Share this room code: ${roomCode}`);
  }
}

overlay.querySelector(".online-close").addEventListener("click", closeDialog);
createBtn.addEventListener("click", () => createParty());
joinBtn.addEventListener("click", () => joinParty());
overlay.querySelector(".online-copy").addEventListener("click", copyCode);
overlay.querySelector(".online-leave").addEventListener("click", leaveParty);
codeInput.addEventListener("input", () => {
  codeInput.value = codeInput.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "");
});
overlay.addEventListener("click", event => {
  if (event.target === overlay) closeDialog();
});

function addMenuButtons() {
  const menuButtons = document.querySelector(".menu .menu-buttons");
  if (!menuButtons || menuButtons.querySelector(".online-actions")) return;
  const row = document.createElement("div");
  row.className = "menu-row online-actions";
  row.innerHTML = `
    <button class="btn btn-purple" type="button">CREATE PARTY</button>
    <button class="btn btn-blue" type="button">JOIN PARTY</button>
  `;
  const [createButton, joinButton] = row.querySelectorAll("button");
  createButton.addEventListener("click", () => {
    openDialog();
    if (user) createParty();
  });
  joinButton.addEventListener("click", () => {
    openDialog();
    setTimeout(() => codeInput.focus(), 0);
  });
  menuButtons.prepend(row);
}

new MutationObserver(addMenuButtons).observe(document.body, { childList: true, subtree: true });
addMenuButtons();

window.PenaltyOnline = {
  openDialog,
  closeDialog,
  createParty,
  joinParty,
  leaveParty,
  getState: () => ({ user, roomCode, isHost, db, auth })
};

onAuthStateChanged(auth, currentUser => {
  user = currentUser;
  if (user) {
    createBtn.disabled = false;
    joinBtn.disabled = false;
    if (!overlay.classList.contains("hidden") && !roomCode) {
      setStatus("Ready to create or join a party.");
    }
  }
});

signInAnonymously(auth).catch(error => {
  setStatus(error.message || "Firebase sign-in failed. Check Anonymous Authentication settings.", true);
});
