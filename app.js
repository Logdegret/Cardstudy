const STORAGE_KEY = "cardwise.decks.v1";

const sampleDecks = [
  {
    id: crypto.randomUUID(),
    title: "Biology Basics",
    cards: [
      { id: crypto.randomUUID(), term: "Cell", definition: "The smallest unit of life.", status: "new" },
      { id: crypto.randomUUID(), term: "Mitochondria", definition: "Organelles that produce most of a cell's usable energy.", status: "new" },
      { id: crypto.randomUUID(), term: "Osmosis", definition: "Movement of water across a semipermeable membrane.", status: "new" },
      { id: crypto.randomUUID(), term: "Photosynthesis", definition: "Process plants use to convert light, carbon dioxide, and water into sugars.", status: "new" },
      { id: crypto.randomUUID(), term: "DNA", definition: "Molecule that stores genetic instructions.", status: "new" },
      { id: crypto.randomUUID(), term: "Homeostasis", definition: "Maintenance of stable internal conditions.", status: "new" }
    ],
    stats: { correct: 0, attempts: 0 }
  }
];

const state = {
  decks: loadDecks(),
  deckId: null,
  mode: "cards",
  flashIndex: 0,
  flashBack: false,
  learnCard: null,
  learnQueue: [],
  learnMissed: [],
  learnDeckId: null,
  learnCardCount: 0,
  learnComplete: false,
  writeCard: null,
  testCards: [],
  selectedMatch: null,
  matchedPairs: new Set(),
  matchDeckId: null,
  matchCardCount: 0
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const els = {
  deckCount: $("#deck-count"),
  deckList: $("#deck-list"),
  deckTitle: $("#deck-title"),
  newDeck: $("#new-deck"),
  exportDecks: $("#export-decks"),
  importDecks: $("#import-decks"),
  shuffle: $("#shuffle"),
  resetProgress: $("#reset-progress"),
  stats: {
    cards: $("#stat-cards"),
    known: $("#stat-known"),
    practice: $("#stat-practice"),
    score: $("#stat-score")
  },
  flashCard: $("#flash-card"),
  flashSide: $("#flash-side"),
  flashText: $("#flash-text"),
  prevCard: $("#prev-card"),
  flipCard: $("#flip-card"),
  nextCard: $("#next-card"),
  needsPractice: $("#needs-practice"),
  markKnown: $("#mark-known"),
  learnPrompt: $("#learn-prompt"),
  learnOptions: $("#learn-options"),
  learnFeedback: $("#learn-feedback"),
  writePrompt: $("#write-prompt"),
  writeForm: $("#write-form"),
  writeAnswer: $("#write-answer"),
  writeFeedback: $("#write-feedback"),
  writeSkip: $("#write-skip"),
  testList: $("#test-list"),
  gradeTest: $("#grade-test"),
  newTest: $("#new-test"),
  testFeedback: $("#test-feedback"),
  matchBoard: $("#match-board"),
  matchStatus: $("#match-status"),
  newMatch: $("#new-match"),
  editorList: $("#editor-list"),
  addCard: $("#add-card"),
  pasteCards: $("#paste-cards"),
  deleteDeck: $("#delete-deck"),
  pasteDialog: $("#paste-dialog"),
  pasteInput: $("#paste-input"),
  applyPaste: $("#apply-paste")
};

function loadDecks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(saved) && saved.length ? saved : sampleDecks;
  } catch {
    return sampleDecks;
  }
}

function saveDecks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.decks));
}

function activeDeck() {
  return state.decks.find((deck) => deck.id === state.deckId) || state.decks[0];
}

function cards() {
  return activeDeck()?.cards || [];
}

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function shuffleArray(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function ensureState() {
  if (!state.decks.length) {
    state.decks.push({ id: crypto.randomUUID(), title: "Untitled Deck", cards: [], stats: { correct: 0, attempts: 0 } });
  }
  if (!state.deckId || !state.decks.some((deck) => deck.id === state.deckId)) {
    state.deckId = state.decks[0].id;
  }
}

function render() {
  ensureState();
  const deck = activeDeck();
  els.deckCount.textContent = `${state.decks.length} ${state.decks.length === 1 ? "deck" : "decks"}`;
  els.deckTitle.value = deck.title;
  renderDecks();
  renderStats();
  renderMode();
  saveDecks();
}

function renderDecks() {
  els.deckList.innerHTML = "";
  state.decks.forEach((deck) => {
    const button = document.createElement("button");
    button.className = `deck-item ${deck.id === state.deckId ? "active" : ""}`;
    button.type = "button";
    button.dataset.deckId = deck.id;
    button.innerHTML = `<span>${escapeHtml(deck.title || "Untitled Deck")}</span><span class="deck-meta">${deck.cards.length}</span>`;
    button.addEventListener("click", () => switchDeck(deck.id));
    els.deckList.append(button);
  });
}

function renderStats() {
  const deck = activeDeck();
  const deckCards = cards();
  const known = deckCards.filter((card) => card.status === "known").length;
  const practice = deckCards.filter((card) => card.status === "practice").length;
  const attempts = deck.stats?.attempts || 0;
  const correct = deck.stats?.correct || 0;
  els.stats.cards.textContent = deckCards.length;
  els.stats.known.textContent = known;
  els.stats.practice.textContent = practice;
  els.stats.score.textContent = attempts ? `${Math.round((correct / attempts) * 100)}%` : "0%";
}

function renderMode() {
  $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.mode === state.mode));
  $$(".view").forEach((view) => view.classList.remove("active-view"));
  $(`#${state.mode}-view`).classList.add("active-view");

  if (state.mode === "cards") renderFlashCard();
  if (state.mode === "learn") renderLearn();
  if (state.mode === "write") renderWrite();
  if (state.mode === "test") renderTest();
  if (state.mode === "match") renderMatch();
  if (state.mode === "edit") renderEditor();
}

function renderFlashCard() {
  const deckCards = cards();
  if (!deckCards.length) {
    els.flashSide.textContent = "Empty";
    els.flashText.textContent = "Add a card in Edit.";
    return;
  }
  state.flashIndex = Math.max(0, Math.min(state.flashIndex, deckCards.length - 1));
  const card = deckCards[state.flashIndex];
  els.flashSide.textContent = state.flashBack ? "Definition" : "Term";
  els.flashText.textContent = state.flashBack ? card.definition : card.term;
}

function renderLearn() {
  const deckCards = cards();
  if (deckCards.length < 2) {
    els.learnPrompt.textContent = "Add at least two cards.";
    els.learnOptions.innerHTML = "";
    return;
  }

  prepareLearn();
  if (state.learnComplete) {
    els.learnPrompt.textContent = "Done";
    els.learnFeedback.textContent = `${deckCards.length} cards completed`;
    els.learnOptions.innerHTML = "";
    const restart = document.createElement("button");
    restart.className = "primary";
    restart.type = "button";
    restart.textContent = "Restart Learn";
    restart.addEventListener("click", () => {
      resetLearn(true);
      render();
    });
    els.learnOptions.append(restart);
    return;
  }

  els.learnPrompt.textContent = state.learnCard.term;
  const remaining = state.learnQueue.length + state.learnMissed.length + 1;
  els.learnFeedback.textContent = `${deckCards.length - remaining} of ${deckCards.length}`;
  const choices = shuffleArray([
    state.learnCard.definition,
    ...shuffleArray(deckCards.filter((card) => card.id !== state.learnCard.id)).slice(0, 3).map((card) => card.definition)
  ]);
  els.learnOptions.innerHTML = "";
  choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice;
    button.addEventListener("click", () => answerLearn(button, choice));
    els.learnOptions.append(button);
  });
}

function renderWrite() {
  const deckCards = cards();
  if (!deckCards.length) {
    els.writePrompt.textContent = "Add a card in Edit.";
    els.writeAnswer.value = "";
    return;
  }
  if (!state.writeCard || !deckCards.some((card) => card.id === state.writeCard.id)) {
    state.writeCard = weightedCard();
  }
  els.writePrompt.textContent = state.writeCard.term;
  els.writeAnswer.value = "";
  els.writeFeedback.textContent = "";
}

function renderTest(force = false) {
  if (force || !state.testCards.length) {
    state.testCards = shuffleArray(cards());
  }
  els.testList.innerHTML = "";
  if (!state.testCards.length) {
    els.testList.innerHTML = `<div class="prompt-block"><h2>Add cards in Edit.</h2></div>`;
    return;
  }
  state.testCards.forEach((card, index) => {
    const row = document.createElement("label");
    row.className = "test-row";
    row.dataset.cardId = card.id;
    row.innerHTML = `<span>${index + 1}. ${escapeHtml(card.term)}</span><input autocomplete="off" placeholder="Definition"><small></small>`;
    els.testList.append(row);
  });
  els.testFeedback.textContent = "";
}

function renderMatch(force = false) {
  const deckCards = cards();
  const shouldRebuild = force ||
    !els.matchBoard.children.length ||
    state.matchDeckId !== state.deckId ||
    state.matchCardCount !== deckCards.length;

  if (shouldRebuild) {
    state.selectedMatch = null;
    state.matchedPairs = new Set();
    state.matchDeckId = state.deckId;
    state.matchCardCount = deckCards.length;
    els.matchBoard.innerHTML = "";

    if (!deckCards.length) {
      els.matchBoard.innerHTML = `<div class="prompt-block"><h2>Add cards in Edit.</h2></div>`;
      els.matchStatus.textContent = "0 of 0 matched";
      return;
    }

    const termColumn = document.createElement("div");
    const definitionColumn = document.createElement("div");
    termColumn.className = "match-column";
    definitionColumn.className = "match-column";

    deckCards.forEach((card, index) => {
      termColumn.append(makeMatchTile(card, "term", `${index + 1}. ${card.term}`));
    });

    shuffleArray(deckCards).forEach((card) => {
      definitionColumn.append(makeMatchTile(card, "definition", card.definition));
    });

    els.matchBoard.append(termColumn, definitionColumn);
  }
  els.matchStatus.textContent = `${state.matchedPairs.size} of ${deckCards.length} matched`;
}

function makeMatchTile(card, kind, text) {
  const button = document.createElement("button");
  button.className = "match-tile";
  button.type = "button";
  button.dataset.cardId = card.id;
  button.dataset.kind = kind;
  button.textContent = text;
  button.addEventListener("click", () => selectMatch(button));
  return button;
}

function renderEditor() {
  els.editorList.innerHTML = "";
  cards().forEach((card) => {
    const row = document.createElement("div");
    row.className = "editor-row";
    row.dataset.cardId = card.id;
    row.innerHTML = `
      <input data-field="term" value="${escapeAttr(card.term)}" placeholder="Term">
      <input data-field="definition" value="${escapeAttr(card.definition)}" placeholder="Definition">
      <button type="button" class="danger">Remove</button>
    `;
    row.querySelectorAll("input").forEach((input) => {
      input.addEventListener("input", () => {
        card[input.dataset.field] = input.value;
        saveDecks();
        renderStats();
      });
    });
    row.querySelector("button").addEventListener("click", () => {
      activeDeck().cards = cards().filter((item) => item.id !== card.id);
      render();
    });
    els.editorList.append(row);
  });
}

function answerLearn(button, choice) {
  const correct = choice === state.learnCard.definition;
  recordAttempt(state.learnCard, correct);
  button.classList.add(correct ? "correct" : "wrong");
  els.learnFeedback.textContent = correct ? "Correct" : state.learnCard.definition;
  if (!correct && !state.learnMissed.includes(state.learnCard.id)) {
    state.learnMissed.push(state.learnCard.id);
  }
  window.setTimeout(() => {
    advanceLearnCard();
    render();
  }, correct ? 650 : 1300);
}

function prepareLearn(force = false) {
  const deckCards = cards();
  const deckChanged = state.learnDeckId !== state.deckId || state.learnCardCount !== deckCards.length;
  if (force || deckChanged || (!state.learnCard && !state.learnComplete)) {
    resetLearn(true);
  }
}

function resetLearn(startImmediately = false) {
  const deckCards = cards();
  state.learnDeckId = state.deckId;
  state.learnCardCount = deckCards.length;
  state.learnQueue = shuffleArray(deckCards.map((card) => card.id));
  state.learnMissed = [];
  state.learnComplete = false;
  state.learnCard = null;
  if (startImmediately) {
    advanceLearnCard();
  }
}

function advanceLearnCard() {
  const deckCards = cards();
  if (state.learnQueue.length) {
    const nextId = state.learnQueue.shift();
    state.learnCard = deckCards.find((card) => card.id === nextId) || null;
    return;
  }

  if (state.learnMissed.length) {
    const index = Math.floor(Math.random() * state.learnMissed.length);
    const nextId = state.learnMissed.splice(index, 1)[0];
    state.learnCard = deckCards.find((card) => card.id === nextId) || null;
    return;
  }

  state.learnCard = null;
  state.learnComplete = true;
}

function submitWrite(event) {
  event.preventDefault();
  if (!state.writeCard) return;
  const correct = normalize(els.writeAnswer.value) === normalize(state.writeCard.definition);
  recordAttempt(state.writeCard, correct);
  els.writeFeedback.textContent = correct ? "Correct" : state.writeCard.definition;
  if (correct) {
    window.setTimeout(() => {
      state.writeCard = weightedCard();
      render();
    }, 650);
  }
}

function gradeTest() {
  let correctCount = 0;
  $$(".test-row").forEach((row) => {
    const card = cards().find((item) => item.id === row.dataset.cardId);
    const answer = row.querySelector("input").value;
    const correct = normalize(answer) === normalize(card.definition);
    row.classList.toggle("correct", correct);
    row.classList.toggle("wrong", !correct);
    row.querySelector("small").textContent = correct ? "Correct" : card.definition;
    recordAttempt(card, correct);
    if (correct) correctCount += 1;
  });
  els.testFeedback.textContent = `${correctCount} of ${state.testCards.length}`;
  renderStats();
}

function selectMatch(tile) {
  if (tile.classList.contains("matched")) return;
  if (!state.selectedMatch) {
    state.selectedMatch = tile;
    tile.classList.add("selected");
    return;
  }
  const first = state.selectedMatch;
  if (first === tile) {
    tile.classList.remove("selected");
    state.selectedMatch = null;
    return;
  }

  if (first.dataset.kind === tile.dataset.kind) {
    first.classList.remove("selected");
    tile.classList.add("selected");
    state.selectedMatch = tile;
    return;
  }

  first.classList.remove("selected");
  state.selectedMatch = null;
  const matched = first.dataset.cardId === tile.dataset.cardId;
  const card = cards().find((item) => item.id === tile.dataset.cardId);
  if (matched) {
    first.classList.add("matched");
    tile.classList.add("matched");
    state.matchedPairs.add(tile.dataset.cardId);
    recordAttempt(card, true);
    els.matchStatus.textContent = `${state.matchedPairs.size} of ${cards().length} matched`;
  } else {
    const firstCard = cards().find((item) => item.id === first.dataset.cardId);
    recordAttempt(firstCard, false);
    first.classList.add("wrong");
    tile.classList.add("wrong");
    window.setTimeout(() => {
      first.classList.remove("wrong");
      tile.classList.remove("wrong");
    }, 520);
  }
}

function weightedCard() {
  const deckCards = cards();
  const practice = deckCards.filter((card) => card.status === "practice");
  const pool = practice.length ? [...practice, ...practice, ...deckCards] : deckCards;
  return shuffleArray(pool)[0];
}

function recordAttempt(card, correct) {
  const deck = activeDeck();
  deck.stats ||= { correct: 0, attempts: 0 };
  deck.stats.attempts += 1;
  deck.stats.correct += correct ? 1 : 0;
  card.status = correct ? "known" : "practice";
  saveDecks();
  renderStats();
}

function switchDeck(deckId) {
  state.deckId = deckId;
  state.flashIndex = 0;
  state.flashBack = false;
  resetLearn(false);
  state.writeCard = null;
  state.testCards = [];
  state.matchDeckId = null;
  state.matchCardCount = 0;
  els.matchBoard.innerHTML = "";
  render();
}

function addCard(term = "", definition = "") {
  activeDeck().cards.push({ id: crypto.randomUUID(), term, definition, status: "new" });
  render();
}

function parsePastedCards(text) {
  return text.split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.includes("\t") ? line.split("\t") : line.split(/\s+-\s+|\s*,\s*|\s*:\s*/);
      return parts.length >= 2 ? { term: parts[0].trim(), definition: parts.slice(1).join(" ").trim() } : null;
    })
    .filter((card) => card && card.term && card.definition);
}

function exportDecks() {
  const blob = new Blob([JSON.stringify(state.decks, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cardwise-decks.json";
  link.click();
  URL.revokeObjectURL(url);
}

function importDecks(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if (!Array.isArray(imported)) throw new Error("Deck file must be an array.");
      state.decks = imported.map((deck) => ({
        id: deck.id || crypto.randomUUID(),
        title: deck.title || "Imported Deck",
        cards: (deck.cards || []).map((card) => ({
          id: card.id || crypto.randomUUID(),
          term: card.term || "",
          definition: card.definition || "",
          status: card.status || "new"
        })),
        stats: deck.stats || { correct: 0, attempts: 0 }
      }));
      state.deckId = state.decks[0]?.id;
      render();
    } catch (error) {
      alert(error.message);
    }
  };
  reader.readAsText(file);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

$$(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    state.mode = tab.dataset.mode;
    if (state.mode === "test") renderTest(true);
    if (state.mode === "match") renderMatch(true);
    render();
  });
});

els.deckTitle.addEventListener("input", () => {
  activeDeck().title = els.deckTitle.value || "Untitled Deck";
  renderDecks();
  saveDecks();
});

els.newDeck.addEventListener("click", () => {
  const deck = { id: crypto.randomUUID(), title: "New Deck", cards: [], stats: { correct: 0, attempts: 0 } };
  state.decks.push(deck);
  switchDeck(deck.id);
  state.mode = "edit";
  render();
});

els.exportDecks.addEventListener("click", exportDecks);
els.importDecks.addEventListener("change", (event) => importDecks(event.target.files[0]));
els.shuffle.addEventListener("click", () => {
  activeDeck().cards = shuffleArray(cards());
  state.flashIndex = 0;
  render();
});
els.resetProgress.addEventListener("click", () => {
  activeDeck().stats = { correct: 0, attempts: 0 };
  cards().forEach((card) => card.status = "new");
  render();
});

els.flashCard.addEventListener("click", () => {
  state.flashBack = !state.flashBack;
  renderFlashCard();
});
els.flashCard.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    state.flashBack = !state.flashBack;
    renderFlashCard();
  }
});
els.flipCard.addEventListener("click", () => {
  state.flashBack = !state.flashBack;
  renderFlashCard();
});
els.prevCard.addEventListener("click", () => {
  state.flashIndex = (state.flashIndex - 1 + cards().length) % Math.max(cards().length, 1);
  state.flashBack = false;
  renderFlashCard();
});
els.nextCard.addEventListener("click", () => {
  state.flashIndex = (state.flashIndex + 1) % Math.max(cards().length, 1);
  state.flashBack = false;
  renderFlashCard();
});
els.needsPractice.addEventListener("click", () => {
  const card = cards()[state.flashIndex];
  if (card) card.status = "practice";
  render();
});
els.markKnown.addEventListener("click", () => {
  const card = cards()[state.flashIndex];
  if (card) card.status = "known";
  render();
});

els.writeForm.addEventListener("submit", submitWrite);
els.writeSkip.addEventListener("click", () => {
  state.writeCard = weightedCard();
  renderWrite();
});
els.gradeTest.addEventListener("click", gradeTest);
els.newTest.addEventListener("click", () => renderTest(true));
els.newMatch.addEventListener("click", () => renderMatch(true));
els.addCard.addEventListener("click", () => addCard("New term", "New definition"));
els.pasteCards.addEventListener("click", () => els.pasteDialog.showModal());
els.applyPaste.addEventListener("click", () => {
  parsePastedCards(els.pasteInput.value).forEach((card) => addCard(card.term, card.definition));
  els.pasteInput.value = "";
  els.pasteDialog.close();
});
els.deleteDeck.addEventListener("click", () => {
  if (!confirm(`Delete ${activeDeck().title || "this deck"}?`)) return;
  if (state.decks.length === 1) {
    activeDeck().cards = [];
    activeDeck().title = "Untitled Deck";
  } else {
    state.decks = state.decks.filter((deck) => deck.id !== state.deckId);
    state.deckId = state.decks[0].id;
  }
  render();
});

ensureState();
state.deckId = state.decks[0].id;
render();
