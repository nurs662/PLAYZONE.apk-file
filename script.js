"use strict";

/* ==========================================
   СЛОВО+ — ИГРА
   Разработчики: Нурсултан Баимбетов и Снежана Тарасьева
========================================== */

const SAVE_KEY = "slovo_plus_v2";

/*
  Проверенные наборы:
  Каждое слово можно составить из букв своего набора.
  Одна буква не может использоваться дважды,
  если в наборе она встречается только один раз.
*/

const PUZZLES = [
  {
    letters: "КАРТИНА",
    words: ["КАРТИНА", "КАРТА", "КРАН", "ТАНК", "РАНА",
            "ТАРА", "КИТ", "ТИР", "АРКА", "НИТКА"]
  },
  {
    letters: "СТОЛИК",
    words: ["СТОЛИК", "СТОЛ", "ТОК", "ЛИСТ", "КИТ",
            "СОК", "ЛИС", "ТОЛК", "ЛОТ", "СИЛОК"]
  },
  {
    letters: "МАСТЕР",
    words: ["МАСТЕР", "МАРС", "ТЕМА", "МЕРА", "МАТ",
            "СЕТ", "АРТ", "МЕТР", "СЕРА", "СМЕТА"]
  },
  {
    letters: "ПОДАРОК",
    words: ["ПОДАРОК", "ПАРК", "РОД", "ДАР", "РАК",
            "КОД", "ПОРА", "ОКО", "РОК", "ДОК"]
  },
  {
    letters: "РАКЕТА",
    words: ["РАКЕТА", "КАРЕТА", "КАРТА", "РЕКА", "ТАРА",
            "АРКА", "ТАК", "РАК", "АКТ", "КАТЕР"]
  },
  {
    letters: "ДОРОГА",
    words: ["ДОРОГА", "ГОРА", "РОГ", "ДАР", "РОД",
            "ГОД", "ОДА", "РОГА", "ГРАД", "ОРДА"]
  },
  {
    letters: "САМОЛЕТ",
    words: ["САМОЛЕТ", "СТОЛ", "СОМ", "МЕЛ", "ЛЕС",
            "ТЕМА", "ЛЕТО", "СЕЛО", "САЛО", "МОЛ"]
  }
];

const $ = id => document.getElementById(id);

function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (data && typeof data === "object") return data;
  } catch (error) {
    console.warn("Не удалось прочитать сохранение", error);
  }

  return {
    name: "",
    level: 1,
    coins: 100,
    completed: [],
    sound: true,
    email: "",
    avatar: "🎮",
    dailyRewardDate: "",
    dailyRewardStreak: 0,
    sudokuBest: {}
  };
}

let state = loadSave();

state.name = typeof state.name === "string" ? state.name : "";
state.level = Math.max(1, Math.min(1300, Number(state.level) || 1));
state.coins = Math.max(0, Number(state.coins) || 0);
state.completed = Array.isArray(state.completed) ? state.completed : [];
state.sound = state.sound !== false;
state.best2048 = Number(state.best2048) || 0;
state.gamesPlayed = state.gamesPlayed && typeof state.gamesPlayed === "object" ? state.gamesPlayed : {};
state.email = typeof state.email === "string" ? state.email : "";
state.avatar = typeof state.avatar === "string" ? state.avatar : "🎮";
state.dailyRewardDate = typeof state.dailyRewardDate === "string" ? state.dailyRewardDate : "";
state.dailyRewardStreak = Math.max(0, Number(state.dailyRewardStreak) || 0);
state.sudokuBest = state.sudokuBest && typeof state.sudokuBest === "object" ? state.sudokuBest : {};

let currentPuzzle;
let foundWords = [];
let selected = [];
let letters = [];
let pointerActive = false;
let currentScreen = "registerScreen";
let soundContext = null;
let levelRewarded = false;

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Не удалось сохранить прогресс", error);
    showMessage("Не удалось сохранить прогресс");
  }
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.toggle("active", screen.id === id);
  });

  currentScreen = id;
  const bottomNav = document.querySelector(".bottom-nav");
  if (bottomNav) bottomNav.hidden = id === "registerScreen";
  const navTarget = id === "profileScreen" ? "profileScreen"
    : (id === "gamesScreen" || ["gameScreen","game2048Screen","ticScreen","quizScreen","seaScreen","sudokuScreen","mapScreen","completeScreen"].includes(id)) ? "gamesScreen"
    : id === "menuScreen" ? "menuScreen" : "";
  if (navTarget) {
    document.querySelectorAll("[data-nav]").forEach(item => item.classList.toggle("active", item.dataset.nav === navTarget));
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
  updateHeader();
}

function updateHeader() {
  $("coins").textContent = state.coins;
}

function updateMenu() {
  $("playerName").textContent = state.name || "Игрок";
  $("menuCoins").textContent = state.coins;
  $("menuCompleted").textContent = state.completed.length;
  if ($("homeWordLevel")) $("homeWordLevel").textContent = state.level;
  $("settingsPlayer").textContent = state.name || "Игрок";
  $("soundToggle").checked = state.sound;
  if ($("profileNamePreview")) {
    $("profileNamePreview").textContent = state.name || "Игрок";
    $("profileAvatarPreview").textContent = state.avatar || "🎮";
    $("profileGamesCount").textContent = Object.values(state.gamesPlayed).reduce((a, b) => a + Number(b || 0), 0);
    $("profileLevelsCount").textContent = state.completed.length;
    $("profileCoinsCount").textContent = state.coins;
    $("profileNameInput").value = state.name || "";
    $("profileEmailInput").value = state.email || "";
    document.querySelectorAll("[data-avatar]").forEach(button => button.classList.toggle("selected", button.dataset.avatar === state.avatar));
  }
  updateDailyRewardUI();
  updateHeader();
}

function register() {
  const name = $("username").value.trim();

  if (name.length < 2) {
    alert("Введи имя длиной хотя бы 2 символа.");
    return;
  }

  state.name = name.slice(0, 18);
  save();
  updateMenu();
  showScreen("menuScreen");
}

function getPuzzle(level) {
  // Наборы повторяются по кругу до 1300 уровня.
  return PUZZLES[(level - 1) % PUZZLES.length];
}

/* Проверка: слово должно собираться из букв набора. */
function canBuild(word, rack) {
  const available = {};

  for (const letter of rack) {
    available[letter] = (available[letter] || 0) + 1;
  }

  for (const letter of word) {
    if (!available[letter]) return false;
    available[letter]--;
  }

  return true;
}

/* Автоматическая проверка всех игровых наборов. */
function validatePuzzles() {
  PUZZLES.forEach((puzzle, index) => {
    if (puzzle.words.length !== 10) {
      throw new Error(`Набор ${index + 1}: должно быть 10 слов`);
    }

    if (new Set(puzzle.words).size !== puzzle.words.length) {
      throw new Error(`Набор ${index + 1}: повторяющиеся слова`);
    }

    puzzle.words.forEach(word => {
      if (!canBuild(word, [...puzzle.letters])) {
        throw new Error(
          `Ошибка набора ${index + 1}: слово ${word} нельзя собрать`
        );
      }
    });
  });
}

function startLevel(level = state.level) {
  state.level = Math.max(1, Math.min(1300, level));
  currentPuzzle = getPuzzle(state.level);

  foundWords = [];
  selected = [];
  letters = [...currentPuzzle.letters];
  levelRewarded = state.completed.includes(state.level);

  shuffleLetters();
  drawWheel();
  drawWordList();
  updateGameStats();

  $("message").textContent =
    "Проводи по буквам, чтобы составить слово";

  showScreen("gameScreen");
}

function shuffleLetters() {
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
}

function drawWheel() {
  const wheel = $("wheel");
    wheel.querySelectorAll(".letter").forEach(el => el.remove());
  $("trace").innerHTML = "";

  const center = 140;
  const radius = 94;

  letters.forEach((letter, index) => {
    const angle = (-90 + index * 360 / letters.length) * Math.PI / 180;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "letter";
    button.textContent = letter;
    button.dataset.index = index;

    button.style.left =
      (center + Math.cos(angle) * radius) + "px";

    button.style.top =
      (center + Math.sin(angle) * radius) + "px";

    wheel.appendChild(button);
  });
}

function drawWordList() {
  const list = $("wordList");
  list.innerHTML = "";

  currentPuzzle.words.forEach(word => {
    const chip = document.createElement("div");
    chip.className = "word-chip";

    if (foundWords.includes(word)) {
      chip.classList.add("done");
      chip.textContent = word;
    } else {
      chip.textContent = "•".repeat(word.length);
      chip.title = word.length + " букв";
    }

    list.appendChild(chip);
  });
}

function updateGameStats() {
  $("levelNumber").textContent = state.level;
  $("foundCounter").textContent =
    `${foundWords.length} / ${currentPuzzle.words.length}`;

  $("levelProgress").style.width =
    (foundWords.length / currentPuzzle.words.length * 100) + "%";

  updateHeader();
}

function showMessage(message) {
  $("message").textContent = message;
}

function startSelection(event) {
  if (event.button !== undefined && event.button !== 0) return;
  if (currentScreen !== "gameScreen") return;
  if (foundWords.length >= 10) return;

  const button = event.target.closest(".letter");
  if (!button) return;

  event.preventDefault();

  pointerActive = true;
  selected = [];

  selectLetter(Number(button.dataset.index));

  try {
    $("wheel").setPointerCapture(event.pointerId);
  } catch (_) {}
}

function selectLetter(index) {
  if (!pointerActive) return;
  if (selected.includes(index)) return;

  selected.push(index);

  updateSelection();
  drawTrace();
}

function updateSelection() {
  document.querySelectorAll(".letter").forEach(button => {
    const index = Number(button.dataset.index);
    button.classList.toggle("selected", selected.includes(index));
  });
}

function drawTrace() {
  const svg = $("trace");
  svg.innerHTML = "";

  if (selected.length < 2) return;

  const points = selected.map(index => {
    const button = document.querySelector(
      `.letter[data-index="${index}"]`
    );

    return [
      parseFloat(button.style.left),
      parseFloat(button.style.top)
    ];
  });

  const line = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "polyline"
  );

  line.setAttribute(
    "points",
    points.map(point => point.join(",")).join(" ")
  );

  line.setAttribute("fill", "none");
  line.setAttribute("stroke", "#ffd34e");
  line.setAttribute("stroke-width", "8");
  line.setAttribute("stroke-linecap", "round");
  line.setAttribute("stroke-linejoin", "round");

  svg.appendChild(line);
}

function moveSelection(event) {
  if (!pointerActive) return;

  const element = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest(".letter");

  if (element) {
    selectLetter(Number(element.dataset.index));
  }
}

function finishSelection() {
  if (!pointerActive) return;

  pointerActive = false;

  const word = selected.map(index => letters[index]).join("");

  if (!word) {
    clearSelection();
    return;
  }

  if (
    currentPuzzle.words.includes(word) &&
    !foundWords.includes(word)
  ) {
    acceptWord(word);
  } else if (foundWords.includes(word)) {
    showMessage("Это слово уже найдено!");
    clearSelection();
  } else {
    showMessage("Такого слова нет. Попробуй ещё!");
    clearSelection();
  }
}

function clearSelection() {
  selected = [];
  updateSelection();
  $("trace").innerHTML = "";
}

function acceptWord(word) {
  foundWords.push(word);

  playSound(650);
  showMessage(`Отлично! Найдено: ${word}`);

  drawWordList();
  updateGameStats();
  clearSelection();

  if (foundWords.length === currentPuzzle.words.length) {
    completeLevel();
  } else {
    setTimeout(() => {
      if (currentScreen === "gameScreen") {
        showMessage("Продолжай! Найди остальные слова.");
      }
    }, 700);
  }
}

function completeLevel() {
  if (levelRewarded) return;

  levelRewarded = true;

  if (!state.completed.includes(state.level)) {
    state.completed.push(state.level);
  }

  state.coins += 15;

  if (state.level < 1300) {
    state.level = Math.max(state.level, state.level + 1);
  }

  save();
  updateMenu();
  playSound(850);

  setTimeout(() => {
    $("coins").textContent = state.coins;
    showScreen("completeScreen");
  }, 450);
}

function hint() {
  if (foundWords.length >= 10) return;

  if (state.coins < 25) {
    showMessage("Не хватает монет для подсказки.");
    return;
  }

  const hidden = currentPuzzle.words.filter(
    word => !foundWords.includes(word)
  );

  if (!hidden.length) return;

  const word = hidden[0];
    state.coins -= 25;
  save();
  updateHeader();

  showMessage(`Подсказка: первая буква — ${word[0]}`);
}

function openMap() {
  const grid = $("levelGrid");
  grid.innerHTML = "";

  const maxVisible = Math.min(1300, Math.max(100, state.level + 20));

  for (let i = 1; i <= maxVisible; i++) {
    const button = document.createElement("button");
    button.className = "level-item";

    if (i === state.level) button.classList.add("current");

    button.textContent = i;

    const isUnlocked =
      i <= state.level || state.completed.includes(i);

    if (!isUnlocked) {
      button.classList.add("locked");
      button.disabled = true;
      button.textContent = "🔒";
    } else {
      button.addEventListener("click", () => {
        startLevel(i);
      });
    }

    grid.appendChild(button);
  }

  showScreen("mapScreen");
}

function openSettings() {
  updateMenu();
  showScreen("settingsScreen");
}

function changeName() {
  const name = prompt("Новое имя:", state.name);

  if (name === null) return;

  const cleanName = name.trim();

  if (cleanName.length < 2) {
    alert("Имя должно содержать минимум 2 символа.");
    return;
  }

  state.name = cleanName.slice(0, 18);
  save();
  updateMenu();
}

function resetProgress() {
  const confirmed = confirm(
    "Точно сбросить весь прогресс, монеты и уровни?"
  );

  if (!confirmed) return;

  localStorage.removeItem(SAVE_KEY);

  state = {
    name: "",
    level: 1,
    coins: 100,
    completed: [],
    sound: true,
    best2048: 0,
    gamesPlayed: {},
    email: "",
    avatar: "🎮",
    dailyRewardDate: "",
    dailyRewardStreak: 0,
    sudokuBest: {}
  };

  save();
  $("username").value = "";
  showScreen("registerScreen");
}

function playSound(frequency) {
  if (!state.sound) return;

  try {
    soundContext ||= new (
      window.AudioContext || window.webkitAudioContext
    )();

    const oscillator = soundContext.createOscillator();
    const gain = soundContext.createGain();

    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    gain.connect(soundContext.destination);

    gain.gain.setValueAtTime(0.05, soundContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      soundContext.currentTime + 0.15
    );

    oscillator.start();
    oscillator.stop(soundContext.currentTime + 0.15);
  } catch (error) {
    console.warn("Звук недоступен", error);
  }
}

/* ==========================================
   СОБЫТИЯ
========================================== */

$("registerBtn").addEventListener("click", register);

$("username").addEventListener("keydown", event => {
  if (event.key === "Enter") register();
});

$("homeBtn").addEventListener("click", () => { if (state.name) { updateMenu(); showScreen("menuScreen"); } });

$("completeMapBtn").addEventListener("click", openMap);
$("completeHomeBtn").addEventListener("click", () => showScreen("gamesScreen"));
$("wordMapBtn").addEventListener("click", openMap);

$("settingsBtn").addEventListener("click", openSettings);


$("gameBackBtn").addEventListener("click", () => { updateMenu(); showScreen("gamesScreen"); });

$("mapBackBtn").addEventListener("click", () => { updateMenu(); showScreen("gameScreen"); });

$("settingsBackBtn").addEventListener("click", () => {
  updateMenu();
  showScreen("menuScreen");
});

$("nextLevelBtn").addEventListener("click", () => {
  if (state.level > 1300) state.level = 1300;
  startLevel(state.level);
});

$("wheel").addEventListener("pointerdown", startSelection);
window.addEventListener("pointermove", moveSelection);
window.addEventListener("pointerup", finishSelection);
window.addEventListener("pointercancel", finishSelection);

$("clearBtn").addEventListener("click", () => {
  clearSelection();
  showMessage("Выбор очищен.");
});

$("shuffleBtn").addEventListener("click", () => {
  clearSelection();
  shuffleLetters();
  drawWheel();
  showMessage("Буквы перемешаны!");
});

$("hintBtn").addEventListener("click", hint);

$("soundToggle").addEventListener("change", event => {
  state.sound = event.target.checked;
  save();
});

$("changeNameBtn").addEventListener("click", changeName);
$("resetBtn").addEventListener("click", resetProgress);


/* ==========================================
   PLAYZONE — ДОПОЛНИТЕЛЬНЫЕ ИГРЫ
========================================== */

function openMiniGame(name) {
  const screens = {
    word: "gameScreen", "2048": "game2048Screen",
    tic: "ticScreen", quiz: "quizScreen", sea: "seaScreen", sudoku: "sudokuScreen"
  };
  if (!screens[name]) return;
  if (name === "word") startLevel(state.level);
  else {
    if (name === "2048") init2048();
    if (name === "tic") showTicSetup();
    if (name === "quiz") showQuizSetup();
    if (name === "sea") showSeaSetup();
    if (name === "sudoku") startSudoku();
    showScreen(screens[name]);
  }
}

document.querySelectorAll("[data-open-game]").forEach(button => {
  button.addEventListener("click", () => openMiniGame(button.dataset.openGame));
});
document.querySelectorAll("[data-back-home]").forEach(button => {
  button.addEventListener("click", () => { updateMenu(); showScreen("gamesScreen"); });
});

/* ==========================================
   2048 — исправленное управление
========================================== */
let grid2048 = [], score2048 = 0, touchStart2048 = null;
let game2048Over = false, game2048Won = false;

function init2048() {
  grid2048 = Array(16).fill(0);
  score2048 = 0;
  game2048Over = false;
  game2048Won = false;
  addTile2048(); addTile2048();
  render2048();
  requestAnimationFrame(() => $("board2048").focus({ preventScroll: true }));
}

function addTile2048() {
  const empty = [];
  grid2048.forEach((value, index) => { if (!value) empty.push(index); });
  if (!empty.length) return;
  const index = empty[Math.floor(Math.random() * empty.length)];
  grid2048[index] = Math.random() < 0.9 ? 2 : 4;
}

function render2048() {
  $("board2048").innerHTML = grid2048.map(value => {
    const cls = value ? `v${value}` : "";
    return `<div class="cell-2048 ${cls}">${value || ""}</div>`;
  }).join("");
  $("score2048").textContent = score2048;
  $("best2048").textContent = state.best2048 || 0;
}

function slideLine2048(line) {
  const values = line.filter(Boolean);
  const result = [];
  let gained = 0;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === values[i + 1]) {
      const merged = values[i] * 2;
      result.push(merged);
      gained += merged;
      i++;
    } else result.push(values[i]);
  }
  while (result.length < 4) result.push(0);
  return { result, gained };
}

function move2048(direction) {
  if (currentScreen !== "game2048Screen" || game2048Over) return;
  const before = grid2048.join(",");
  let gained = 0;
  for (let line = 0; line < 4; line++) {
    let indexes = [];
    for (let n = 0; n < 4; n++) {
      if (direction === "left") indexes.push(line * 4 + n);
      if (direction === "right") indexes.push(line * 4 + (3 - n));
      if (direction === "up") indexes.push(n * 4 + line);
      if (direction === "down") indexes.push((3 - n) * 4 + line);
    }
    const moved = slideLine2048(indexes.map(i => grid2048[i]));
    gained += moved.gained;
    indexes.forEach((index, i) => { grid2048[index] = moved.result[i]; });
  }
  if (before === grid2048.join(",")) return;
  score2048 += gained;
  if (score2048 > (state.best2048 || 0)) {
    state.best2048 = score2048;
    save();
  }
  addTile2048();
  render2048();
  if (grid2048.includes(2048) && !game2048Won) {
    game2048Won = true;
    game2048Over = true;
    setTimeout(() => {
      alert("Победа! Ты собрал 2048 🎉");
      awardMiniGame("2048");
    }, 80);
    return;
  }
  if (!canMove2048()) {
    game2048Over = true;
    setTimeout(() => alert(`Игра окончена! Твой счёт: ${score2048}`), 80);
  }
}

function canMove2048() {
  if (grid2048.includes(0)) return true;
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    const i = row * 4 + col;
    if (col < 3 && grid2048[i] === grid2048[i + 1]) return true;
    if (row < 3 && grid2048[i] === grid2048[i + 4]) return true;
  }
  return false;
}

function handle2048Key(event) {
  const map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down" };
  const direction = map[event.key];
  if (direction && currentScreen === "game2048Screen") {
    event.preventDefault();
    move2048(direction);
  }
}
document.addEventListener("keydown", handle2048Key);

$("board2048").addEventListener("pointerdown", event => {
  if (event.pointerType === "mouse") return;
  touchStart2048 = { x: event.clientX, y: event.clientY };
});
$("board2048").addEventListener("pointerup", event => {
  if (!touchStart2048) return;
  const dx = event.clientX - touchStart2048.x;
  const dy = event.clientY - touchStart2048.y;
  touchStart2048 = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
  move2048(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
});
$("board2048").addEventListener("pointercancel", () => { touchStart2048 = null; });
$("restart2048").addEventListener("click", init2048);

/* ==========================================
   КРЕСТИКИ-НОЛИКИ — 3 сложности и 2 режима
========================================== */
const TIC_WINS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let ticCells = Array(9).fill(""), ticOver = false;
let ticMode = "bot", ticDifficulty = "easy", ticTurn = "X", ticThinking = false, ticFinalMessage = "";

function showTicSetup() {
  $("ticSetup").classList.remove("hidden");
  $("ticGame").classList.add("hidden");
}

document.querySelectorAll("[data-tic-mode]").forEach(button => {
  button.addEventListener("click", () => {
    ticMode = button.dataset.ticMode;
    document.querySelectorAll("[data-tic-mode]").forEach(b => b.classList.toggle("selected", b === button));
    $("ticDifficultyWrap").classList.toggle("hidden", ticMode === "human");
  });
});
document.querySelectorAll("[data-difficulty]").forEach(button => {
  button.addEventListener("click", () => {
    ticDifficulty = button.dataset.difficulty;
    document.querySelectorAll("[data-difficulty]").forEach(b => b.classList.toggle("selected", b === button));
  });
});

function ticWinner(board) {
  for (const line of TIC_WINS) {
    const [a,b,c] = line;
    if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a];
  }
  return board.every(Boolean) ? "draw" : null;
}

function startTic() {
  ticCells = Array(9).fill(""); ticOver = false; ticThinking = false; ticTurn = "X"; ticFinalMessage = "";
  $("ticSetup").classList.add("hidden"); $("ticGame").classList.remove("hidden");
  const difficultyNames = { easy: "Лёгкий", medium: "Средний", expert: "Эксперт" };
  $("ticModeLabel").textContent = ticMode === "human" ? "👥 Два игрока" : `🤖 Компьютер · ${difficultyNames[ticDifficulty]}`;
  $("ticResult").classList.add("hidden");
  renderTic();
}

function renderTic() {
  const status = ticOver ? ticFinalMessage : (ticMode === "human"
    ? `Ход игрока ${ticTurn}`
    : ticTurn === "X" ? "Твой ход — X" : "Компьютер думает…");
  $("ticStatus").textContent = status;
  $("ticBoard").innerHTML = ticCells.map((value, index) =>
    `<button class="tic-cell ${value.toLowerCase()}" data-tic-cell="${index}" ${value || ticOver || ticThinking ? "disabled" : ""}>${value}</button>`
  ).join("");
  $("ticBoard").querySelectorAll("[data-tic-cell]").forEach(button => {
    button.addEventListener("click", () => playerTicMove(Number(button.dataset.ticCell)));
  });
}

function playerTicMove(index) {
  if (ticOver || ticThinking || ticCells[index]) return;
  ticCells[index] = ticTurn;
  const result = ticWinner(ticCells);
  if (result) { finishTic(result); return; }
  if (ticMode === "human") {
    ticTurn = ticTurn === "X" ? "O" : "X";
    renderTic();
    return;
  }
  ticTurn = "O"; ticThinking = true; renderTic();
  setTimeout(() => {
    const move = chooseTicMove();
    if (move !== -1 && !ticOver) ticCells[move] = "O";
    ticThinking = false;
    const botResult = ticWinner(ticCells);
    if (botResult) finishTic(botResult);
    else { ticTurn = "X"; renderTic(); }
  }, ticDifficulty === "expert" ? 550 : 400);
}

function chooseTicMove() {
  const empty = ticCells.map((v,i) => v ? -1 : i).filter(i => i >= 0);
  if (!empty.length) return -1;
  if (ticDifficulty === "easy") return empty[Math.floor(Math.random() * empty.length)];
  // Средний: сначала выиграть, затем блокировать, затем центр/углы.
  for (const mark of ["O", "X"]) {
    for (const index of empty) {
      const copy = ticCells.slice(); copy[index] = mark;
      if (ticWinner(copy) === mark) return index;
    }
  }
  if (ticDifficulty === "medium") {
    if (empty.includes(4)) return 4;
    const corners = [0,2,6,8].filter(i => empty.includes(i));
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
    return empty[Math.floor(Math.random() * empty.length)];
  }
  // Эксперт: минимакс, бот не проигрывает при идеальной игре.
  let bestScore = -Infinity, bestMove = empty[0];
  for (const index of empty) {
    const copy = ticCells.slice(); copy[index] = "O";
    const score = minimaxTic(copy, false, 0);
    if (score > bestScore) { bestScore = score; bestMove = index; }
  }
  return bestMove;
}

function minimaxTic(board, maximizing, depth) {
  const result = ticWinner(board);
  if (result === "O") return 10 - depth;
  if (result === "X") return depth - 10;
  if (result === "draw") return 0;
  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) if (!board[i]) { const next = board.slice(); next[i] = "O"; best = Math.max(best, minimaxTic(next, false, depth + 1)); }
    return best;
  }
  let best = Infinity;
  for (let i = 0; i < 9; i++) if (!board[i]) { const next = board.slice(); next[i] = "X"; best = Math.min(best, minimaxTic(next, true, depth + 1)); }
  return best;
}

function finishTic(result) {
  ticOver = true; ticThinking = false;
  let message;
  if (result === "draw") message = "Ничья! Отличная партия.";
  else if (ticMode === "human") message = result === "X" ? "Победил игрок X! 🏆" : "Победил игрок O! 🏆";
  else message = result === "X" ? "Ты победил компьютер! 🏆" : "Компьютер победил. Реванш?";
  ticFinalMessage = message;
  $("ticResult").textContent = message;
  $("ticResult").classList.remove("hidden");
  $("ticStatus").textContent = message;
  renderTic();
  if (result === "X" && ticMode === "bot") awardMiniGame("Крестики-нолики");
}

$("ticStart").addEventListener("click", startTic);
$("ticRestart").addEventListener("click", startTic);
$("ticChangeMode").addEventListener("click", showTicSetup);

/* ==========================================
   ВИКТОРИНА — 4 темы по 20 вопросов, авто-переход
========================================== */
const QUIZ_BANK = {
  it: [
    ["Что означает HTML?",["Язык разметки гипертекста","Язык программирования","Операционная система","Графический редактор"],0],
    ["Какое устройство выводит изображение?",["Клавиатура","Монитор","Мышь","Микрофон"],1],
    ["Сколько бит в одном байте?",["4","8","16","32"],1],
    ["Как называется мозг компьютера?",["Процессор","Монитор","Принтер","Роутер"],0],
    ["Какой тег HTML создаёт ссылку?",["<p>","<img>","<a>","<h1>"],2],
    ["Что из этого браузер?",["Windows","Chrome","Excel","Linux"],1],
    ["Какая память хранит данные временно?",["ОЗУ","SSD","DVD","Флешка"],0],
        ["Какое число записано в двоичной системе?",["102","1011","208","39"],1],
    ["Что помогает защитить аккаунт?",["Пароль","Обои","Яркость","Громкость"],0],
    ["Как называется набор команд компьютеру?",["Программа","Папка","Монитор","Сеть"],0],
    ["Какое расширение обычно у JavaScript-файла?",[".css",".js",".jpg",".mp3"],1],
    ["Для чего нужен CSS?",["Оформление страниц","Хранение файлов","Монтаж видео","Поиск вирусов"],0],
    ["Что такое URL?",["Адрес ресурса в интернете","Вид процессора","Язык разметки","Тип памяти"],0],
    ["Какой символ начинает комментарий в JS в одну строку?",["//","##","<!--","**"],0],
    ["Что из этого является поисковой системой?",["Google","PowerPoint","Bluetooth","Windows"],0],
    ["Как называется вредоносная программа?",["Вирус","Архив","Драйвер","Шрифт"],0],
    ["Какой компонент соединяет компьютер с сетью по Wi-Fi?",["Сетевой адаптер","Колонки","Сканер","Кулер"],0],
    ["Что такое облачное хранилище?",["Хранение данных на удалённых серверах","Папка на рабочем столе","Вид монитора","Антивирус"],0],
    ["Какой тег задаёт изображение в HTML?",["<img>","<a>","<table>","<body>"],0],
    ["Что делает команда Ctrl + C?",["Копирует","Вставляет","Удаляет","Сохраняет"],0]
  ],
  science: [
    ["Какая планета ближе всего к Солнцу?",["Венера","Меркурий","Марс","Земля"],1],
    ["Какой газ нужен человеку для дыхания?",["Кислород","Азот","Гелий","Водород"],0],
    ["Сколько ног у паука?",["6","8","10","12"],1],
    ["Как называется замерзшая вода?",["Пар","Лёд","Роса","Туман"],1],
    ["Какой орган перекачивает кровь?",["Лёгкие","Сердце","Печень","Желудок"],1],
    ["Какое животное самое крупное на Земле?",["Слон","Синий кит","Жираф","Акула"],1],
    ["Сколько цветов обычно выделяют в радуге?",["5","6","7","8"],2],
    ["Как называется центр атома?",["Ядро","Орбита","Электрон","Молекула"],0],
    ["Какое растение производит кислород при фотосинтезе?",["Зелёное растение","Гриб","Мох без света","Плесень"],0],
    ["При какой температуре замерзает чистая вода?",["0 °C","10 °C","50 °C","100 °C"],0],
    ["Какая звезда находится ближе всего к Земле?",["Сириус","Солнце","Полярная","Вега"],1],
    ["Как называется превращение жидкости в газ?",["Замерзание","Испарение","Плавление","Конденсация"],1],
    ["Какой витамин организм вырабатывает под действием солнца?",["A","B12","C","D"],3],
    ["Какое животное является млекопитающим?",["Дельфин","Крокодил","Черепаха","Пингвин"],0],
    ["Как называется наука о растениях?",["Зоология","Ботаника","Геология","Астрономия"],1],
    ["Какой металл жидкий при комнатной температуре?",["Железо","Ртуть","Медь","Алюминий"],1],
    ["Что измеряет термометр?",["Давление","Температуру","Скорость","Массу"],1],
    ["Сколько камер у человеческого сердца?",["2","3","4","5"],2],
    ["Как называется ближайшая к Земле звезда после Солнца?",["Проксима Центавра","Сириус","Вега","Полярная"],0],
    ["Какой слой защищает Землю от части ультрафиолета?",["Озоновый","Гранитный","Облачный","Почвенный"],0]
  ],
  general: [
    ["Столица Кыргызстана?",["Ош","Бишкек","Талас","Нарын"],1],
    ["Самый большой океан?",["Атлантический","Индийский","Тихий","Северный Ледовитый"],2],
    ["На каком материке находится Египет?",["Африка","Европа","Австралия","Антарктида"],0],
    ["Сколько дней в високосном году?",["365","366","364","360"],1],
    ["Кто написал роман «Война и мир»?",["Пушкин","Толстой","Чехов","Гоголь"],1],
    ["Как называется валюта Японии?",["Юань","Йена","Вона","Рупия"],1],
    ["Какой город называют городом каналов?",["Венеция","Берлин","Прага","Осло"],0],
    ["Сколько континентов обычно выделяют в школьной модели из 6 частей?",["4","5","6","7"],2],
    ["Какой язык является официальным в Бразилии?",["Испанский","Португальский","Французский","Английский"],1],
    ["На каком материке расположены Анды?",["Африка","Южная Америка","Азия","Европа"],1],
    ["Как называется самая высокая гора мира над уровнем моря?",["Эверест","Эльбрус","Килиманджаро","Монблан"],0],
    ["В каком году человек впервые высадился на Луну?",["1959","1969","1979","1989"],1],
    ["Какой символ изображён на флаге Кыргызстана в центре?",["Орёл","Солнце с түндүком","Звезда","Гора"],1],
    ["Как называется главный документ гражданина, удостоверяющий личность?",["Паспорт","Атлас","Диплом","Билет"],0],
    ["Какая страна известна пирамидой Хеопса?",["Греция","Египет","Италия","Индия"],1],
    ["Сколько колец на олимпийском символе?",["4","5","6","7"],1],
    ["Какой город является столицей Франции?",["Рим","Париж","Мадрид","Лион"],1],
    ["Как называется традиционное кыргызское жилище?",["Юрта","Иглу","Пагода","Вигвам"],0],
    ["Какой материк самый холодный?",["Европа","Антарктида","Азия","Африка"],1],
    ["Как называется искусство красивого письма?",["Каллиграфия","Геометрия","Гравюра","Архитектура"],0]
  ],
  logic: [
    ["Продолжи ряд: 2, 4, 6, 8…",["9","10","12","16"],1],
    ["У Маши 3 яблока, она отдала 1. Сколько осталось?",["1","2","3","4"],1],
    ["Что тяжелее: килограмм железа или килограмм ваты?",["Железо","Вата","Одинаково","Зависит от объёма"],2],
    ["Сколько месяцев в году имеют 28 дней?",["1","2","6","12"],3],
    ["Продолжи ряд: 1, 1, 2, 3, 5…",["6","7","8","10"],2],
    ["У стола 4 угла. Один отпилили. Сколько стало?",["3","4","5","6"],2],
    ["Что можно увидеть с закрытыми глазами?",["Сон","Цвет","Книгу","Экран"],0],
    ["Если сегодня вторник, какой день будет через 3 дня?",["Среда","Четверг","Пятница","Суббота"],2],
    ["В комнате 4 угла, в каждом кот. Сколько котов?",["4","8","12","16"],0],
    ["Какое число лишнее: 2, 4, 6, 9, 8?",["2","6","9","8"],2],
    ["У двух отцов и двух сыновей 3 яблока, каждому по одному. Как?",["Ошибка","Дед, отец и сын","Одно яблоко разрезали","Невозможно"],1],
    ["Продолжи: 5, 10, 20, 40…",["45","60","80","100"],2],
    ["На ветке сидели 5 птиц, одну спугнули. Сколько осталось сидеть?",["4","5","1","0"],3],
    ["Сколько раз можно вычесть 10 из 100?",["1 раз","5 раз","10 раз","Бесконечно"],0],
    ["Какое число получится: 9 × 0 + 7?",["0","7","9","16"],1],
    ["У квадрата все стороны по 3 см. Периметр?",["6 см","9 см","12 см","15 см"],2],
    ["Какое слово читается одинаково слева направо и справа налево?",["Дом","Шалаш","Стол","Окно"],1],
    ["Продолжи ряд: 100, 90, 80, 70…",["65","60","50","40"],1],
    ["В корзине 6 груш. Как разделить между 6 детьми, чтобы одна осталась в корзине?",["Нельзя","Последнему отдать корзину с грушей","Разрезать","Спрятать"],1],
    ["Сколько граней у обычного куба?",["4","6","8","12"],1]
  ]
};

function shuffleArray(items) {
  const array = items.slice();
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Дополнительные вопросы по выбранному школьному уровню.
const QUIZ_EXTRA = {
  it: [
    ["Какой тег содержит основное содержимое HTML-страницы?",["<head>","<body>","<title>","<meta>"],1,"primary"],
    ["Как называется устройство для печати на бумаге?",["Сканер","Принтер","Модем","Монитор"],1,"primary"],
    ["Что такое файл?",["Именованный набор данных","Кнопка мыши","Вид кабеля","Часть экрана"],0,"primary"],
    ["Какой знак обычно завершает команду в JavaScript?",[";","?","#","@"],0,"middle"],
    ["Как объявить переменную, значение которой можно менять?",["const","let","fixed","style"],1,"middle"],
    ["Какой CSS-селектор выбирает элемент по id?",[".имя","#имя","*имя","@имя"],1,"middle"],
    ["Что возвращает выражение 3 ** 2 в JavaScript?",["5","6","9","8"],2,"high"],
    ["Какой метод добавляет элемент в конец массива?",["push()","pop()","shift()","join()"],0,"high"],
    ["Как называется клавиша для перехода на новую строку?",["Shift","Enter","Tab","Esc"],1,"primary"],
    ["Какой тип файла обычно хранит фотографию?",[".jpg",".exe",".css",".html"],0,"primary"],
    ["Что делает оператор === в JavaScript?",["Сравнивает без приведения типов","Присваивает значение","Умножает числа","Создаёт массив"],0,"middle"],
    ["Какой атрибут img задаёт альтернативный текст?",["src","href","alt","title"],2,"middle"],
    ["Что такое DOM?",["Объектная модель документа","Формат изображения","Тип базы данных","Сетевой протокол"],0,"high"],
    ["Какой метод преобразует JSON-строку в объект?",["JSON.stringify()","JSON.parse()","Object.keys()","Array.from()"],1,"high"]
  ],
  science: [
    ["Как называется детёныш лягушки?",["Личинка","Головастик","Малёк","Куколка"],1,"primary"],
    ["Какой источник даёт Земле свет и тепло?",["Луна","Солнце","Марс","Ветер"],1,"primary"],
    ["В каком состоянии находится лёд?",["Жидком","Газообразном","Твёрдом","Плазменном"],2,"primary"],
    ["Как называется сила, притягивающая тела к Земле?",["Трение","Тяжесть","Магнетизм","Упругость"],1,"middle"],
    ["Какой орган растения поглощает воду из почвы?",["Цветок","Корень","Лист","Плод"],1,"middle"],
    ["Как называется единица измерения силы?",["Ньютон","Ватт","Паскаль","Джоуль"],0,"middle"],
    ["Какой процесс образует органические вещества из CO₂ и воды на свету?",["Дыхание","Фотосинтез","Брожение","Испарение"],1,"high"],
    ["Как называется переход твёрдого вещества сразу в газ?",["Конденсация","Сублимация","Кристаллизация","Плавление"],1,"high"],
    ["Какой сезон наступает после весны?",["Зима","Осень","Лето","Весна"],2,"primary"],
    ["Чем измеряют температуру?",["Линейкой","Термометром","Весами","Компасом"],1,"primary"],
    ["Как называется оболочка Земли, где существует жизнь?",["Биосфера","Литосфера","Ядро","Мантия"],0,"middle"],
    ["Какой газ растения поглощают при фотосинтезе?",["Кислород","Углекислый газ","Гелий","Водород"],1,"middle"],
    ["Как называется изменение скорости тела за единицу времени?",["Ускорение","Плотность","Давление","Объём"],0,"high"],
    ["Какой закон связывает силу, массу и ускорение?",["Закон Ома","Второй закон Ньютона","Закон Архимеда","Закон сохранения заряда"],1,"high"]
  ],
  general: [
    ["Как называется столица Казахстана?",["Алматы","Астана","Шымкент","Тараз"],1,"primary"],
    ["Сколько сторон у треугольника?",["2","3","4","5"],1,"primary"],
    ["Какой цвет получится при смешении синего и жёлтого?",["Зелёный","Красный","Фиолетовый","Оранжевый"],0,"primary"],
    ["Как называется крупнейшая пустыня жаркого пояса?",["Гоби","Сахара","Калахари","Атакама"],1,"middle"],
    ["Какой материк пересекает экватор и нулевой меридиан?",["Африка","Европа","Австралия","Антарктида"],0,"middle"],
    ["Как называется парламент Кыргызстана?",["Жогорку Кенеш","Курултай Европы","Сенат города","Совет областей"],0,"middle"],
    ["Какой договор обычно считается основой современного Европейского союза?",["Маастрихтский договор","Версальский договор","Киотский протокол","Парижский мир"],0,"high"],
    ["Как называется денежная политика центрального банка по управлению ставками и денежной массой?",["Фискальная","Монетарная","Торговая","Социальная"],1,"high"],
    ["Как называется книга с картами?",["Словарь","Атлас","Роман","Справочник"],1,"primary"],
    ["Сколько часов в одних сутках?",["12","18","24","36"],2,"primary"],
    ["Как называется линия, разделяющая Землю на Северное и Южное полушария?",["Нулевой меридиан","Экватор","Тропик Козерога","Полярный круг"],1,"middle"],
    ["Какой город является столицей Италии?",["Милан","Рим","Неаполь","Венеция"],1,"middle"],
    ["Как называется форма правления, при которой главу государства выбирают на срок?",["Монархия","Республика","Империя","Колония"],1,"high"],
    ["Какой международный документ был принят в 1948 году и посвящён правам человека?",["Всеобщая декларация прав человека","Устав ООН 1945 года","Киотский протокол","Женевская конвенция 1864 года"],0,"high"]
  ],
  logic: [
    ["У трёх кошек по две игрушки. Сколько игрушек всего?",["3","5","6","8"],2,"primary"],
    ["Продолжи ряд: 3, 6, 9, 12…",["13","14","15","18"],2,"primary"],
    ["У Лены было 10 конфет, 4 она съела. Сколько осталось?",["4","5","6","7"],2,"primary"],
    ["Продолжи ряд: 2, 6, 12, 20…",["24","28","30","32"],1,"middle"],
    ["Если все зумы — лумы, а все лумы — тумы, то все зумы…",["Тумы","Не тумы","Зумы и не лумы","Нельзя определить"],0,"middle"],
    ["У числа 48 половина и ещё четверть. Сколько это?",["24","30","36","42"],2,"middle"],
    ["Сколько диагоналей у выпуклого пятиугольника?",["3","5","7","10"],1,"high"],
    ["Если вероятность события равна 0,25, сколько это процентов?",["2,5%","25%","40%","75%"],1,"high"],
    ["У квадрата 4 стороны. Сколько сторон у двух квадратов?",["4","6","8","10"],2,"primary"],
    ["Какое число идёт перед 100?",["98","99","101","90"],1,"primary"],
    ["Продолжи ряд: 1, 4, 9, 16…",["20","24","25","32"],2,"middle"],
    ["У трёх братьев одна сестра. Сколько всего детей?",["3","4","6","7"],1,"middle"],
    ["Если A больше B, а B больше C, кто самый маленький?",["A","B","C","Нельзя узнать"],2,"high"],
    ["Сколько существует двузначных чисел, составленных из цифр 1 и 2 без повторения?",["1","2","3","4"],1,"high"]
  ]
};

let quizTopic = "it", quizOrder = [], quizIndex = 0, quizPoints = 0, quizLocked = false, quizTimer = null, quizGrade = "middle", quizActiveQuestion = null;
const quizTopicNames = { it: "Информатика", science: "Наука и природа", general: "Общие знания", logic: "Логика" };
function showQuizSetup() {
  clearTimeout(quizTimer);
  $("quizSetup").classList.remove("hidden"); $("quizGame").classList.add("hidden");
}
document.querySelectorAll("[data-quiz-topic]").forEach(button => {
  button.addEventListener("click", () => startQuiz(button.dataset.quizTopic));
});
$("quizChangeTopic").addEventListener("click", showQuizSetup);

function startQuiz(topic) {
  if (!QUIZ_BANK[topic] || QUIZ_BANK[topic].length !== 20) {
    alert("В этой теме должно быть ровно 20 вопросов."); return;
  }
  clearTimeout(quizTimer);
  quizTopic = topic;
  quizGrade = $("quizGrade")?.value || "middle";
  const pool = [...QUIZ_BANK[topic], ...(QUIZ_EXTRA[topic] || []).filter(q => q[3] === quizGrade)];
  // Запоминаем прошлый набор для этой темы и уровня в браузере.
  // Следующее прохождение сначала выбирает вопросы, которых не было в прошлом раунде.
  const historyKey = `playzone_quiz_last_${topic}_${quizGrade}`;
  let previous = [];
  try { previous = JSON.parse(localStorage.getItem(historyKey) || "[]"); } catch (_) { previous = []; }
  const keyOf = question => question[0];
  let freshPool = pool.filter(question => !previous.includes(keyOf(question)));
  if (freshPool.length < 20) {
    // Если новых вопросов меньше 20, добавляем случайные старые,
    // чтобы раунд всегда содержал ровно 20 заданий.
    const previousPool = shuffleArray(pool.filter(question => previous.includes(keyOf(question))));
    freshPool = [...freshPool, ...previousPool];
  }
  quizOrder = shuffleArray(freshPool).slice(0, 20);
  try { localStorage.setItem(historyKey, JSON.stringify(quizOrder.map(keyOf))); } catch (_) {}
  quizIndex = 0; quizPoints = 0; quizLocked = false;
  $("quizTopicLabel").textContent = quizTopicNames[topic];
  $("quizSetup").classList.add("hidden"); $("quizGame").classList.remove("hidden");
  $("quizRestart").classList.add("hidden");
  renderQuiz();
}

function renderQuiz() {
  const original = quizOrder[quizIndex];
  const answerOrder = shuffleArray([0, 1, 2, 3]);
  quizActiveQuestion = [original[0], answerOrder.map(i => original[1][i]), answerOrder.indexOf(original[2])];
  const q = quizActiveQuestion;
  $("quizProgress").textContent = `Вопрос ${quizIndex + 1} из 20`;
  $("quizScore").textContent = `Очки: ${quizPoints}`;
  $("quizProgressBar").style.width = `${quizIndex / 20 * 100}%`;
  $("quizQuestion").textContent = q[0];
  $("quizFeedback").textContent = "Выбери один правильный ответ.";
  $("quizAuto").textContent = "";
  $("quizAnswers").innerHTML = q[1].map((answer, i) =>
    `<button class="quiz-answer" data-quiz-answer="${i}">${answer.replaceAll("<", "‹").replaceAll(">", "›")}</button>`
  ).join("");
  $("quizAnswers").querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => answerQuiz(Number(button.dataset.quizAnswer)));
  });
  quizLocked = false;
}

function answerQuiz(index) {
  if (quizLocked) return;
  quizLocked = true;
  const q = quizActiveQuestion;
  const buttons = [...$("quizAnswers").querySelectorAll("button")];
  buttons.forEach((button, i) => {
    button.disabled = true;
    if (i === q[2]) button.classList.add("correct");
    else if (i === index) button.classList.add("wrong");
  });
  if (index === q[2]) { quizPoints++; $("quizFeedback").textContent = "Правильно! Отличный ответ."; playSound(720); }
  else $("quizFeedback").textContent = `Неверно. Правильный ответ: ${q[1][q[2]]}`;
  $("quizScore").textContent = `Очки: ${quizPoints}`;
  if (quizIndex === 19) {
    $("quizAuto").textContent = "Результаты появятся через секунду…";
    quizTimer = setTimeout(finishQuiz, 1100);
  } else {
    let seconds = 1;
    $("quizAuto").textContent = "Следующий вопрос через 1 сек…";
    quizTimer = setTimeout(() => { quizIndex++; renderQuiz(); }, 1100);
      }
}

function finishQuiz() {
  $("quizProgressBar").style.width = "100%";
  $("quizProgress").textContent = "Викторина завершена";
  $("quizQuestion").textContent = `Твой результат: ${quizPoints} из 20`;
  $("quizAnswers").innerHTML = "";
  $("quizFeedback").textContent = quizPoints >= 16 ? "Превосходно! Ты отлично разбираешься в теме." : quizPoints >= 10 ? "Хороший результат! Есть куда расти." : "Не сдавайся — попробуй ещё раз!";
  $("quizAuto").textContent = "";
  $("quizRestart").classList.remove("hidden");
  if (quizPoints >= 14) awardMiniGame("Викторина");
}
$("quizRestart").addEventListener("click", () => startQuiz(quizTopic));

/* ==========================================
   МОРСКОЙ БОЙ — классический флот 10×10
========================================== */
const SEA_SIZE = 10;
const SEA_FLEET = [4,3,3,2,2,2,1,1,1,1];
const SEA_LETTERS = "АБВГДЕЖЗИК";
let seaPlayerShips = [], seaEnemyShips = [], seaPlayerShots = [], seaEnemyShots = [];
let seaPlacementIndex = 0, seaHorizontal = true, seaStarted = false, seaFinished = false;
let seaAIQueue = [], seaAIShotSet = new Set(), seaAIThinking = false;

function seaCellsFor(start, length, horizontal) {
  const row = Math.floor(start / SEA_SIZE), col = start % SEA_SIZE;
  const cells = [];
  for (let n = 0; n < length; n++) {
    const r = row + (horizontal ? 0 : n), c = col + (horizontal ? n : 0);
    if (r >= SEA_SIZE || c >= SEA_SIZE) return null;
    cells.push(r * SEA_SIZE + c);
  }
  return cells;
}
function seaCanPlace(existing, cells) {
  if (!cells) return false;
  const occupied = new Set(existing.flatMap(ship => ship.cells));
  for (const cell of cells) {
    const r = Math.floor(cell / SEA_SIZE), c = cell % SEA_SIZE;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < SEA_SIZE && nc >= 0 && nc < SEA_SIZE && occupied.has(nr * SEA_SIZE + nc)) return false;
    }
  }
  return true;
}
function seaRandomFleet() {
  const ships = [];
  for (const length of SEA_FLEET) {
    let placed = false, attempts = 0;
    while (!placed && attempts++ < 5000) {
      const start = Math.floor(Math.random() * 100), horizontal = Math.random() < 0.5;
      const cells = seaCellsFor(start, length, horizontal);
      if (seaCanPlace(ships, cells)) { ships.push({length, cells, hits: []}); placed = true; }
    }
    if (!placed) return seaRandomFleet();
  }
  return ships;
}
function renderSeaAxes() {
  ["ownAxis", "enemyAxis", "myAxis"].forEach(id => {
    const axis = $(id);
    if (axis) axis.innerHTML = [...SEA_LETTERS].map(letter => `<span>${letter}</span>`).join("");
  });
}
function showSeaSetup() {
  seaStarted = false; seaFinished = false; seaPlayerShips = [];
  seaPlacementIndex = 0; seaHorizontal = true;
  $("seaSetup").classList.remove("hidden"); $("seaGame").classList.add("hidden");
  renderSeaAxes(); renderFleetList(); renderOwnPlacementBoard(); updateSeaPlacementInfo();
}
function renderFleetList() {
  const container = $("fleetList");
  container.innerHTML = SEA_FLEET.map((length, index) => {
    const placed = seaPlayerShips[index];
    return `<button class="fleet-chip ${placed ? "placed" : ""} ${index === seaPlacementIndex && !placed ? "active" : ""}" data-fleet="${index}" ${placed ? "disabled" : ""}><span>${"▰".repeat(length)}</span><b>${length} кл.</b><small>${placed ? "Готов" : `Корабль ${index + 1}`}</small></button>`;
  }).join("");
}
function updateSeaPlacementInfo() {
  const next = seaPlayerShips.length;
  seaPlacementIndex = next >= SEA_FLEET.length ? -1 : next;
  $("seaRotate").textContent = `↻ Повернуть: ${seaHorizontal ? "горизонтально" : "вертикально"}`;
  $("seaStart").disabled = seaPlayerShips.length !== SEA_FLEET.length;
  $("seaSetupMessage").textContent = seaPlayerShips.length === 10
    ? "Флот готов! Нажми «Начать битву»."
    : `Размещено ${seaPlayerShips.length} из 10 кораблей. Сейчас: ${SEA_FLEET[seaPlacementIndex]} клетки.`;
  renderFleetList();
}
function renderOwnPlacementBoard() {
  const board = $("seaOwnBoard");
  board.innerHTML = "";
  const occupied = new Map();
  seaPlayerShips.forEach((ship, shipIndex) => ship.cells.forEach(cell => occupied.set(cell, shipIndex)));
  for (let i = 0; i < 100; i++) {
    const button = document.createElement("button");
    button.className = `sea-cell ${occupied.has(i) ? "ship" : ""}`;
    button.setAttribute("data-place", i);
    button.textContent = occupied.has(i) ? "▰" : "";
    button.addEventListener("click", () => placeSeaShip(i));
    board.appendChild(button);
  }
}
function placeSeaShip(start) {
  if (seaPlayerShips.length >= 10 || seaPlacementIndex < 0) return;
  const length = SEA_FLEET[seaPlacementIndex];
  const cells = seaCellsFor(start, length, seaHorizontal);
  if (!seaCanPlace(seaPlayerShips, cells)) {
    $("seaSetupMessage").textContent = "Так поставить нельзя: корабль выходит за край или касается другого.";
    return;
  }
  seaPlayerShips.push({length, cells, hits: []});
  seaPlacementIndex = seaPlayerShips.length >= SEA_FLEET.length ? -1 : seaPlayerShips.length;
  renderOwnPlacementBoard(); updateSeaPlacementInfo();
}
$("seaRotate").addEventListener("click", () => { seaHorizontal = !seaHorizontal; updateSeaPlacementInfo(); });
$("seaRandom").addEventListener("click", () => {
  seaPlayerShips = seaRandomFleet(); seaPlacementIndex = -1;
  renderOwnPlacementBoard(); updateSeaPlacementInfo();
});
$("seaStart").addEventListener("click", startSeaBattle);
$("seaAgain").addEventListener("click", showSeaSetup);

function startSeaBattle() {
  if (seaPlayerShips.length !== 10) return;
  seaEnemyShips = seaRandomFleet();
  seaPlayerShots = Array(100).fill(""); seaEnemyShots = Array(100).fill("");
  seaAIQueue = []; seaAIShotSet = new Set(); seaAIThinking = false;
  seaStarted = true; seaFinished = false;
  $("seaSetup").classList.add("hidden"); $("seaGame").classList.remove("hidden");
  renderSeaAxes();
  renderSeaBattle("Твой ход! Выбирай клетку на поле противника.");
}
function seaShipAt(ships, cell) { return ships.find(ship => ship.cells.includes(cell)); }
function seaShipType(length) {
  return ({1: "однопалубный", 2: "двухпалубный", 3: "трёхпалубный", 4: "четырёхпалубный"})[length] || `${length}-палубный`;
}
function seaIsSunk(ship, shots) { return ship.cells.every(pos => shots[pos] === "hit" || shots[pos] === "sunk"); }
function seaMarkSunk(ship, shots) { ship.cells.forEach(pos => { shots[pos] = "sunk"; }); }
function seaRemaining(ships, shots) { return ships.reduce((sum, ship) => sum + ship.cells.filter(cell => !shots[cell] || shots[cell] === "miss").length, 0); }
function renderSeaBattle(status) {
  $("seaStatus").textContent = status;
  $("seaMyFleet").textContent = seaRemaining(seaPlayerShips, seaEnemyShots);
  $("seaEnemyFleet").textContent = seaRemaining(seaEnemyShips, seaPlayerShots);
  renderSeaBoard("seaEnemyBoard", seaPlayerShots, false, seaEnemyShips);
  renderSeaBoard("seaMyBoard", seaEnemyShots, true, seaPlayerShips);
}
function renderSeaBoard(id, shots, revealShips, ships) {
  const board = $(id); board.innerHTML = "";
  for (let i = 0; i < 100; i++) {
    const hasShip = !!seaShipAt(ships, i), shot = shots[i];
    const button = document.createElement("button");
    button.className = `sea-cell ${shot === "sunk" ? "sunk" : shot === "hit" ? "hit" : shot === "miss" ? "miss" : revealShips && hasShip ? "ship" : ""}`;
    button.textContent = shot === "sunk" ? "✖" : shot === "hit" ? "•" : shot === "miss" ? "·" : revealShips && hasShip ? "▰" : "";
    if (id === "seaEnemyBoard") {
      button.disabled = !!shot || seaFinished || seaAIThinking;
      button.addEventListener("click", () => playerSeaShot(i));
    } else button.disabled = true;
    board.appendChild(button);
  }
}
function playerSeaShot(cell) {
  if (!seaStarted || seaFinished || seaAIThinking || seaPlayerShots[cell]) return;
  const ship = seaShipAt(seaEnemyShips, cell);
  if (!ship) {
    seaPlayerShots[cell] = "miss";
    renderSeaBattle("Мимо! Теперь ход компьютера.");
    seaAIThinking = true;
    renderSeaBoard("seaEnemyBoard", seaPlayerShots, false, seaEnemyShips);
    setTimeout(computerSeaTurn, 650);
    return;
  }

  seaPlayerShots[cell] = "hit";
  const sunk = seaIsSunk(ship, seaPlayerShots);
  if (sunk) seaMarkSunk(ship, seaPlayerShots);
  if (seaEnemyShips.every(item => seaIsSunk(item, seaPlayerShots))) {
    seaFinished = true;
    renderSeaBattle(`ПОБЕДА! Ты потопил весь флот! Последний корабль — ${seaShipType(ship.length)}. 🏆`);
    awardMiniGame("Морской бой");
    return;
  }
  if (sunk) {
    renderSeaBattle(`✖ Потоплен ${seaShipType(ship.length)} корабль! Твой ход продолжается.`);
    playSound(760);
  } else {
    renderSeaBattle("• Попадание! Корабль повреждён. Стреляй ещё раз.");
    playSound(600);
  }
}

function computerSeaTurn() {
  if (seaFinished) return;
  let cell = -1;
  while (seaAIQueue.length && cell < 0) {
    const candidate = seaAIQueue.shift();
    if (!seaAIShotSet.has(candidate) && !seaEnemyShots[candidate]) cell = candidate;
  }
  if (cell < 0) {
    const available = seaEnemyShots.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    if (!available.length) return;
    cell = available[Math.floor(Math.random() * available.length)];
  }
  seaAIShotSet.add(cell);
  const ship = seaShipAt(seaPlayerShips, cell);
  if (!ship) {
    seaEnemyShots[cell] = "miss";
  } else {
    seaEnemyShots[cell] = "hit";
    const r = Math.floor(cell / 10), c = cell % 10;
    [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc]) => {
      if (nr >= 0 && nr < 10 && nc >= 0 && nc < 10) {
        const next = nr * 10 + nc;
        if (!seaAIShotSet.has(next) && !seaAIQueue.includes(next) && !seaEnemyShots[next]) seaAIQueue.push(next);
      }
    });
    if (seaIsSunk(ship, seaEnemyShots)) {
      seaMarkSunk(ship, seaEnemyShots);
      // После потопления корабля компьютер больше не тратит ходы
      // на клетки вокруг него: убираем их из очереди целей.
      seaAIQueue = seaAIQueue.filter(next => {
        const nr = Math.floor(next / 10), nc = next % 10;
        return !ship.cells.some(pos => {
          const sr = Math.floor(pos / 10), sc = pos % 10;
          return Math.abs(sr - nr) <= 1 && Math.abs(sc - nc) <= 1;
        });
      });
    }
  }

  if (seaPlayerShips.every(item => seaIsSunk(item, seaEnemyShots))) {
    seaFinished = true; seaAIThinking = false;
    renderSeaBattle(`Компьютер потопил весь твой флот! Последним был ${seaShipType(ship.length)} корабль. Попробуй ещё раз!`);
    return;
  }
  const sunk = !!ship && seaIsSunk(ship, seaEnemyShots);
  seaAIThinking = !!ship;
  let status = !ship ? "Компьютер промахнулся. Твой ход!" : sunk
    ? `Компьютер потопил твой ${seaShipType(ship.length)} корабль! Он стреляет снова.`
    : "Компьютер попал в корабль! Его ход продолжается.";
      renderSeaBattle(status);
  if (ship) setTimeout(computerSeaTurn, 550);
}

function awardMiniGame(gameName) {
  state.gamesPlayed[gameName] = (state.gamesPlayed[gameName] || 0) + 1;
  state.coins += 10;
  save(); updateMenu(); updateHeader();
}



/* ==========================================
   СУДОКУ — генерация, проверка и подсказки
========================================== */
let sudokuPuzzle = [];
let sudokuSolution = [];
let sudokuBoard = [];
let sudokuSelected = -1;
let sudokuDifficulty = "easy";
let sudokuFinished = false;
let sudokuMistakeCount = 0;
let sudokuWrongFlashIndex = -1;
let sudokuWrongFlashTimer = null;
let sudokuStartedAt = 0;
let sudokuTimerHandle = null;

const SUDOKU_DIFFICULTIES = {
  easy: { label: "Лёгкий уровень", blanks: 34 },
  medium: { label: "Средний уровень", blanks: 44 },
  hard: { label: "Сложный уровень", blanks: 52 }
};

function sudokuCandidates(board, index) {
  const row = Math.floor(index / 9), col = index % 9;
  const used = new Set();
  for (let n = 0; n < 9; n++) {
    used.add(board[row * 9 + n]);
    used.add(board[n * 9 + col]);
  }
  const boxRow = Math.floor(row / 3) * 3, boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) used.add(board[r * 9 + c]);
  }
  const out = [];
  for (let n = 1; n <= 9; n++) if (!used.has(n)) out.push(n);
  return out;
}

function sudokuFillSolution(board) {
  let bestIndex = -1, bestOptions = null;
  for (let i = 0; i < 81; i++) {
    if (board[i]) continue;
    const options = sudokuCandidates(board, i);
    if (!bestOptions || options.length < bestOptions.length) {
      bestIndex = i;
      bestOptions = options;
      if (options.length <= 1) break;
    }
  }
  if (bestIndex < 0) return true;
  if (!bestOptions.length) return false;
  for (const value of shuffleArray(bestOptions)) {
    board[bestIndex] = value;
    if (sudokuFillSolution(board)) return true;
    board[bestIndex] = 0;
  }
  return false;
}

function sudokuCountSolutions(board, limit = 2) {
  let bestIndex = -1, bestOptions = null;
  for (let i = 0; i < 81; i++) {
    if (board[i]) continue;
    const options = sudokuCandidates(board, i);
    if (!bestOptions || options.length < bestOptions.length) {
      bestIndex = i;
      bestOptions = options;
      if (options.length <= 1) break;
    }
  }
  if (bestIndex < 0) return 1;
  if (!bestOptions.length) return 0;
  let count = 0;
  for (const value of bestOptions) {
    board[bestIndex] = value;
    count += sudokuCountSolutions(board, limit - count);
    board[bestIndex] = 0;
    if (count >= limit) return count;
  }
  return count;
}

function generateSudoku(difficulty) {
  const solution = Array(81).fill(0);
  if (!sudokuFillSolution(solution)) throw new Error("Не удалось создать судоку.");
  const puzzle = solution.slice();
  const target = SUDOKU_DIFFICULTIES[difficulty].blanks;
  const order = shuffleArray(Array.from({length:81}, (_,i) => i));
  let removed = 0;
  for (const index of order) {
    if (removed >= target) break;
    const value = puzzle[index];
    puzzle[index] = 0;
    const test = puzzle.slice();
    if (sudokuCountSolutions(test, 2) === 1) removed++;
    else puzzle[index] = value;
  }
  return { puzzle, solution };
}

function startSudoku() {
  sudokuDifficulty = $("sudokuDifficulty").value || "easy";
  const generated = generateSudoku(sudokuDifficulty);
  sudokuPuzzle = generated.puzzle;
  sudokuSolution = generated.solution;
  sudokuBoard = sudokuPuzzle.slice();
  sudokuSelected = -1;
  sudokuFinished = false;
  sudokuMistakeCount = 0;
  sudokuWrongFlashIndex = -1;
  clearTimeout(sudokuWrongFlashTimer);
  sudokuStartedAt = Date.now();
  $("sudokuDifficultyLabel").textContent = SUDOKU_DIFFICULTIES[sudokuDifficulty].label;
  $("sudokuMistakes").textContent = "Ошибки: 0";
  $("sudokuMessage").textContent = "Выбери пустую клетку, затем нажми цифру.";
  clearInterval(sudokuTimerHandle);
  updateSudokuTimer();
  sudokuTimerHandle = setInterval(updateSudokuTimer, 1000);
  renderSudoku();
}

function updateSudokuTimer() {
  if (!$("sudokuTimer") || !sudokuStartedAt) return;
  const seconds = Math.floor((Date.now() - sudokuStartedAt) / 1000);
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const rest = (seconds % 60).toString().padStart(2, "0");
  $("sudokuTimer").textContent = `${minutes}:${rest}`;
}

function renderSudoku() {
  const board = $("sudokuBoard");
  if (!board) return;
  board.innerHTML = "";
  const selectedValue = sudokuSelected >= 0 ? sudokuBoard[sudokuSelected] : 0;
  for (let i = 0; i < 81; i++) {
    const row = Math.floor(i / 9), col = i % 9;
    const selectedRow = sudokuSelected >= 0 ? Math.floor(sudokuSelected / 9) : -1;
    const selectedCol = sudokuSelected >= 0 ? sudokuSelected % 9 : -1;
    const sameBox = sudokuSelected >= 0 &&
      Math.floor(row / 3) === Math.floor(selectedRow / 3) &&
      Math.floor(col / 3) === Math.floor(selectedCol / 3);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sudoku-cell";
    if (sudokuPuzzle[i]) button.classList.add("given");
    if (sudokuSelected >= 0 && (row === selectedRow || col === selectedCol || sameBox)) button.classList.add("related");
    if (selectedValue && sudokuBoard[i] === selectedValue) button.classList.add("same-number");
    if (i === sudokuSelected) button.classList.add("selected");
    if (sudokuWrongFlashIndex === i) button.classList.add("wrong");
    button.textContent = sudokuBoard[i] || "";
    button.dataset.sudokuCell = i;
    button.setAttribute("aria-label", `Строка ${row + 1}, столбец ${col + 1}, ${sudokuBoard[i] || "пусто"}`);
    button.addEventListener("click", () => {
      if (sudokuFinished) return;
      sudokuSelected = i;
      renderSudoku();
    });
    board.appendChild(button);
  }
}

function enterSudokuNumber(value) {
  if (sudokuFinished || sudokuSelected < 0 || sudokuPuzzle[sudokuSelected]) return;

  clearTimeout(sudokuWrongFlashTimer);
  sudokuWrongFlashIndex = -1;

  if (value === 0) {
    sudokuBoard[sudokuSelected] = 0;
    renderSudoku();
    return;
  }

  if (value !== sudokuSolution[sudokuSelected]) {
    sudokuMistakeCount++;
    $("sudokuMistakes").textContent = `Ошибки: ${sudokuMistakeCount}`;
    sudokuWrongFlashIndex = sudokuSelected;
    renderSudoku();
    sudokuWrongFlashTimer = setTimeout(() => {
      sudokuWrongFlashIndex = -1;
      renderSudoku();
    }, 450);
    return;
  }

  sudokuBoard[sudokuSelected] = value;
  renderSudoku();
  if (sudokuBoard.every(Boolean) && sudokuBoard.every((n, i) => n === sudokuSolution[i])) {
    finishSudoku();
  }
}

function checkSudoku() {
  if (sudokuFinished) return;
  let empty = 0, wrong = 0;
  sudokuBoard.forEach((value, i) => {
    if (!value) empty++;
    else if (value !== sudokuSolution[i]) wrong++;
  });
  $("sudokuMistakes").textContent = `Ошибки: ${wrong}`;
  if (!empty && !wrong) {
    finishSudoku();
  } else if (wrong) {
    sudokuMistakeCount += wrong;
    $("sudokuMessage").textContent = `Есть ошибки: ${wrong}. Красные клетки нужно исправить.`;
    renderSudoku();
  } else {
    $("sudokuMessage").textContent = `Пока всё верно! Осталось заполнить ${empty} клеток.`;
  }
}

function sudokuHint() {
  if (sudokuFinished) return;
  if (state.coins < 5) {
    $("sudokuMessage").textContent = "Не хватает монет для подсказки (нужно 5).";
    return;
  }
  let options = [];
  for (let i = 0; i < 81; i++) {
    if (!sudokuPuzzle[i] && sudokuBoard[i] !== sudokuSolution[i]) options.push(i);
  }
  if (!options.length) return;
  const index = sudokuSelected >= 0 && options.includes(sudokuSelected)
    ? sudokuSelected : options[Math.floor(Math.random() * options.length)];
  state.coins -= 5;
  sudokuBoard[index] = sudokuSolution[index];
  sudokuSelected = index;
  save(); updateHeader(); updateMenu();
  $("sudokuMessage").textContent = "Подсказка открыта за 5 монет.";
    renderSudoku();
  if (sudokuBoard.every((n, i) => n === sudokuSolution[i])) finishSudoku();
}

function restartSudoku() {
  sudokuBoard = sudokuPuzzle.slice();
  sudokuSelected = -1;
  sudokuFinished = false;
  sudokuMistakeCount = 0;
  sudokuWrongFlashIndex = -1;
  clearTimeout(sudokuWrongFlashTimer);
  sudokuStartedAt = Date.now();
  $("sudokuMistakes").textContent = "Ошибки: 0";
  $("sudokuMessage").textContent = "Поле сброшено. Попробуй ещё раз!";
  updateSudokuTimer();
  renderSudoku();
}

function finishSudoku() {
  if (sudokuFinished) return;
  sudokuFinished = true;
  clearInterval(sudokuTimerHandle);
  const seconds = Math.floor((Date.now() - sudokuStartedAt) / 1000);
  const previous = Number(state.sudokuBest[sudokuDifficulty]) || 0;
  if (!previous || seconds < previous) state.sudokuBest[sudokuDifficulty] = seconds;
  save();
  $("sudokuMessage").textContent = `Победа! Судоку решено за ${$("sudokuTimer").textContent}. Ты получил +10 монет! 🏆`;
  awardMiniGame("Судоку");
  renderSudoku();
}

$("sudokuDifficulty").addEventListener("change", startSudoku);
$("sudokuCheck").addEventListener("click", checkSudoku);
$("sudokuHint").addEventListener("click", sudokuHint);
$("sudokuRestart").addEventListener("click", restartSudoku);
$("sudokuNew").addEventListener("click", startSudoku);
document.querySelectorAll("[data-sudoku-number]").forEach(button => {
  button.addEventListener("click", () => enterSudokuNumber(Number(button.dataset.sudokuNumber)));
});
document.addEventListener("keydown", event => {
  if (currentScreen !== "sudokuScreen" || sudokuFinished) return;
  if (/^[1-9]$/.test(event.key)) enterSudokuNumber(Number(event.key));
  else if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") enterSudokuNumber(0);
  else if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key) && sudokuSelected >= 0) {
    event.preventDefault();
    const row = Math.floor(sudokuSelected / 9), col = sudokuSelected % 9;
    const nextRow = Math.max(0, Math.min(8, row + (event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0)));
    const nextCol = Math.max(0, Math.min(8, col + (event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0)));
    sudokuSelected = nextRow * 9 + nextCol;
    renderSudoku();
  }
});



/* ==========================================
   ЕЖЕДНЕВНАЯ НАГРАДА — 25 МОНЕТ РАЗ В ДЕНЬ
========================================== */
function localDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function updateDailyRewardUI() {
  const button = $("dailyRewardBtn");
  if (!button) return;
  const claimed = state.dailyRewardDate === localDayKey();
  button.disabled = claimed;
  button.textContent = claimed ? "Получено сегодня ✓" : "Забрать +25 🪙";
  $("dailyRewardStatus").textContent = claimed
    ? "Ты уже забрал сегодняшнюю награду. Загляни завтра!"
    : "Забери 25 монет — награда обновляется каждый день.";
  if (claimed) $("dailyCountdown").textContent = "Новая награда появится после полуночи.";
  else {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const seconds = Math.max(0, Math.floor((next - now) / 1000));
    const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    $("dailyCountdown").textContent = `До обновления: ${hours}:${minutes}`;
  }
}

function claimDailyReward() {
  if (state.dailyRewardDate === localDayKey()) {
    updateDailyRewardUI();
    return;
  }
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  state.dailyRewardStreak = state.dailyRewardDate === localDayKey(yesterday)
    ? state.dailyRewardStreak + 1 : 1;
  state.dailyRewardDate = localDayKey();
  state.coins += 25;
  save();
  updateMenu();
  $("dailyRewardStatus").textContent = "Награда получена! Возвращайся завтра.";
  playSound(780);
}
$("dailyRewardBtn").addEventListener("click", claimDailyReward);
setInterval(updateDailyRewardUI, 60000);


/* ==========================================
   ПРОФИЛЬ, ПОИСК И НИЖНЯЯ НАВИГАЦИЯ
========================================== */
let selectedAvatar = state.avatar || "🎮";
document.querySelectorAll("[data-avatar]").forEach(button => {
  button.addEventListener("click", () => {
    selectedAvatar = button.dataset.avatar;
    document.querySelectorAll("[data-avatar]").forEach(item => item.classList.toggle("selected", item === button));
    $("profileAvatarPreview").textContent = selectedAvatar;
  });
});
$("saveProfileBtn").addEventListener("click", () => {
  const name = $("profileNameInput").value.trim();
  const email = $("profileEmailInput").value.trim();
  if (name.length < 2) { alert("Имя должно содержать хотя бы 2 символа."); return; }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert("Проверь адрес электронной почты."); return; }
  state.name = name.slice(0, 18);
  state.email = email;
  state.avatar = selectedAvatar;
  save(); updateMenu();
  alert("Профиль сохранён на этом устройстве!");
});

const gameSearch = $("gameSearch");
if (gameSearch) gameSearch.addEventListener("input", () => {
  const query = gameSearch.value.trim().toLocaleLowerCase("ru");
  const cards = [...document.querySelectorAll("[data-open-game]")];
  let visible = 0;
  cards.forEach(card => {
    const match = card.textContent.toLocaleLowerCase("ru").includes(query);
    card.hidden = !match;
    if (match) visible++;
  });
  $("gamesEmpty").classList.toggle("hidden", visible > 0);
});
document.querySelectorAll("[data-nav]").forEach(button => {
  button.addEventListener("click", () => {
    const target = button.dataset.nav;
    if (target === "profileScreen") updateMenu();
    else if (target === "menuScreen") updateMenu();
    showScreen(target);
    document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item === button));
    if (button.hasAttribute("data-focus-search")) {
      setTimeout(() => gameSearch?.focus(), 100);
    }
  });
});
$("openGamesBtn").addEventListener("click", () => showScreen("gamesScreen"));
$("continueWordBtn").addEventListener("click", () => startLevel(state.level));

/* ==========================================
   ЗАПУСК И ПРОВЕРКИ
========================================== */
try {
  validatePuzzles();
  Object.entries(QUIZ_BANK).forEach(([topic, questions]) => {
    if (questions.length !== 20) throw new Error(`Тема ${topic}: не 20 вопросов`);
    questions.forEach((q, i) => {
      if (!Array.isArray(q[1]) || q[1].length !== 4 || q[2] < 0 || q[2] > 3) throw new Error(`Ошибка вопроса ${topic} №${i + 1}`);
    });
  });
  console.info("PLAYZONE: словари и база вопросов проверены.");
} catch (error) {
  console.error("Ошибка проверки контента:", error);
  alert("В коде обнаружена ошибка контента. Проверь консоль разработчика.");
}

if (state.name) { updateMenu(); showScreen("menuScreen"); }
else showScreen("registerScreen");
updateHeader();