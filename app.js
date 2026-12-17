const socket = io();
const $ = id => document.getElementById(id);
let roomCode = "";
let state = null;
let pendingWildIndex = null;

function showError(message, target = "lobbyError") { $(target).textContent = message || ""; }
function myTurn() { return state && state.currentPlayerId === socket.id && state.started && !state.winner; }
function cardLabel(card) {
  return ({skip:"⊘", reverse:"⇄", draw2:"+2", wild:"W", wild4:"+4"})[card.value] || card.value;
}
function makeCard(card, clickable = false, index = -1) {
  const el = document.createElement("button");
  el.className = `card ${card.color}`;
  el.textContent = cardLabel(card);
  if (clickable) {
    el.disabled = !myTurn() || !canPlay(card);
    el.title = el.disabled ? "Chưa thể đánh lá này" : "Đánh lá bài";
    el.addEventListener("click", () => {
      if (card.color === "wild") {
        pendingWildIndex = index;
        $("colorPicker").classList.remove("hidden");
      } else {
        socket.emit("playCard", { code: roomCode, cardIndex: index });
      }
    });
  }
  return el;
}
function canPlay(card) {
  const top = state.topCard;
  return card.color === "wild" || card.color === state.activeColor || card.value === top.value;
}

$("createBtn").onclick = () => {
  showError("");
  socket.emit("createRoom", { name: $("nameInput").value });
};
$("joinBtn").onclick = () => {
  showError("");
  socket.emit("joinRoom", { name: $("nameInput").value, code: $("codeInput").value });
};
$("startBtn").onclick = () => socket.emit("startGame", { code: roomCode });
$("drawBtn").onclick = () => {
  if (myTurn()) socket.emit("drawCard", { code: roomCode });
};
$("copyBtn").onclick = async () => {
  try { await navigator.clipboard.writeText(roomCode); $("copyBtn").textContent = "Đã sao chép!"; }
  catch { $("copyBtn").textContent = roomCode; }
};
document.querySelectorAll(".color-dot").forEach(btn => btn.onclick = () => {
  if (pendingWildIndex === null) return;
  socket.emit("playCard", { code: roomCode, cardIndex: pendingWildIndex, color: btn.dataset.color });
  pendingWildIndex = null;
  $("colorPicker").classList.add("hidden");
});

socket.on("joined", ({ code }) => {
  roomCode = code;
  $("lobby").classList.add("hidden");
  $("game").classList.remove("hidden");
  $("roomCode").textContent = code;
  showError("");
});
socket.on("errorMessage", message => {
  showError(message, state ? "gameError" : "lobbyError");
});
socket.on("state", data => {
  state = data;
  roomCode = data.code;
  $("roomCode").textContent = roomCode;
  $("message").textContent = data.message;
  $("handCount").textContent = `${data.hand.length} lá`;
  $("drawBtn").disabled = !myTurn();
  $("hostControls").classList.toggle("hidden", data.started || data.players[0]?.id !== socket.id);
  $("startBtn").disabled = data.players.length < 2;
  $("activeColor").textContent = data.activeColor ? `Màu hiện tại: ${{red:"Đỏ",yellow:"Vàng",green:"Xanh lá",blue:"Xanh dương"}[data.activeColor]}` : "";
  $("players").innerHTML = "";
  data.players.forEach(p => {
    const div = document.createElement("div");
    div.className = `player ${p.isTurn ? "turn" : ""}`;
    div.innerHTML = `<b></b><small></small>`;
    div.querySelector("b").textContent = p.name + (p.id === socket.id ? " (Bạn)" : "");
    div.querySelector("small").textContent = `${p.count} lá${p.isTurn ? " • Đến lượt" : ""}`;
    $("players").appendChild(div);
  });
  $("topCard").innerHTML = "";
  if (data.topCard) $("topCard").appendChild(makeCard(data.topCard));
  $("hand").innerHTML = "";
  data.hand.forEach((card, i) => $("hand").appendChild(makeCard(card, true, i)));
  $("gameError").textContent = "";
  if (data.winner) $("message").textContent = `${data.message} 🎉`;
});
