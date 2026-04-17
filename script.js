const STORAGE_KEY = "kotoba-journey-progress";
const SETTINGS_KEY = "kotoba-journey-settings";
const QUIZ_LENGTH = 8;
const REVIEW_INTERVALS_HOURS = [0, 4, 12, 24, 72, 168];
const kanaCharts = window.appData.kanaCharts;
const vocabularyWords = window.appData.vocabularyWords;

const appState = {
  progress: loadProgress(),
  settings: loadSettings(),
  flashcardQueue: [],
  currentFlashcard: null,
  sessionScore: 0,
  sessionStreak: 0,
  quizMode: "mixed",
  quizQuestions: [],
  currentQuestionIndex: 0,
  quizScore: 0,
  quizAnswered: false,
  timerId: null,
  timeRemaining: 15,
  characterFilter: "all"
};

const elements = {
  navChips: document.querySelectorAll(".nav-chip"),
  sections: document.querySelectorAll(".page-section"),
  jumpButtons: document.querySelectorAll("[data-jump]"),
  streakValue: document.getElementById("streakValue"),
  learnedValue: document.getElementById("learnedValue"),
  weakValue: document.getElementById("weakValue"),
  dueWords: document.getElementById("dueWords"),
  todayValue: document.getElementById("todayValue"),
  bestStreakValue: document.getElementById("bestStreakValue"),
  reviewsValue: document.getElementById("reviewsValue"),
  priorityList: document.getElementById("priorityList"),
  refreshQueueBtn: document.getElementById("refreshQueueBtn"),
  characterCharts: document.getElementById("characterCharts"),
  characterSearch: document.getElementById("characterSearch"),
  scriptFilters: document.querySelectorAll("[data-script-filter]"),
  vocabularyGrid: document.getElementById("vocabularyGrid"),
  vocabularySearch: document.getElementById("vocabularySearch"),
  meaningToggle: document.getElementById("meaningToggle"),
  furiganaToggle: document.getElementById("furiganaToggle"),
  flashcard: document.getElementById("flashcard"),
  flashcardWord: document.getElementById("flashcardWord"),
  flashcardHint: document.getElementById("flashcardHint"),
  flashcardMeaning: document.getElementById("flashcardMeaning"),
  flashcardRomaji: document.getElementById("flashcardRomaji"),
  flashcardBadge: document.getElementById("flashcardBadge"),
  flipCardBtn: document.getElementById("flipCardBtn"),
  dontKnowBtn: document.getElementById("dontKnowBtn"),
  knowBtn: document.getElementById("knowBtn"),
  sessionScore: document.getElementById("sessionScore"),
  queueRemaining: document.getElementById("queueRemaining"),
  sessionStreak: document.getElementById("sessionStreak"),
  flashcardQueuePreview: document.getElementById("flashcardQueuePreview"),
  quizModeButtons: document.querySelectorAll("[data-quiz-mode]"),
  timerToggle: document.getElementById("timerToggle"),
  startQuizBtn: document.getElementById("startQuizBtn"),
  quizHeading: document.getElementById("quizHeading"),
  timerBadge: document.getElementById("timerBadge"),
  quizProgress: document.getElementById("quizProgress"),
  quizCountdown: document.getElementById("quizCountdown"),
  quizQuestion: document.getElementById("quizQuestion"),
  quizOptions: document.getElementById("quizOptions"),
  nextQuestionBtn: document.getElementById("nextQuestionBtn"),
  quizFeedback: document.getElementById("quizFeedback"),
  priorityItemTemplate: document.getElementById("priorityItemTemplate")
};

initialize();

function initialize() {
  applySettingsToControls();
  bindEvents();
  buildReviewQueue();
  renderAll();
}

function bindEvents() {
  elements.navChips.forEach((chip) => {
    chip.addEventListener("click", () => setActiveSection(chip.dataset.section));
  });

  elements.jumpButtons.forEach((button) => {
    button.addEventListener("click", () => setActiveSection(button.dataset.jump));
  });

  elements.scriptFilters.forEach((button) => {
    button.addEventListener("click", () => {
      appState.characterFilter = button.dataset.scriptFilter;
      elements.scriptFilters.forEach((item) => item.classList.toggle("active", item === button));
      renderCharacterCharts();
    });
  });

  elements.characterSearch.addEventListener("input", renderCharacterCharts);
  elements.vocabularySearch.addEventListener("input", renderVocabularyGrid);

  elements.meaningToggle.addEventListener("change", () => {
    appState.settings.showMeaning = elements.meaningToggle.checked;
    saveSettings();
    renderVocabularyGrid();
  });

  elements.furiganaToggle.addEventListener("change", () => {
    appState.settings.showFurigana = elements.furiganaToggle.checked;
    saveSettings();
    renderVocabularyGrid();
    renderFlashcard();
  });

  elements.refreshQueueBtn.addEventListener("click", () => {
    buildReviewQueue();
    renderDashboard();
    renderFlashcard();
  });

  elements.flashcard.addEventListener("click", toggleFlashcard);
  elements.flipCardBtn.addEventListener("click", toggleFlashcard);
  elements.knowBtn.addEventListener("click", () => reviewCurrentFlashcard(true));
  elements.dontKnowBtn.addEventListener("click", () => reviewCurrentFlashcard(false));

  elements.quizModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      appState.quizMode = button.dataset.quizMode;
      elements.quizModeButtons.forEach((item) => item.classList.toggle("active", item === button));
    });
  });

  elements.startQuizBtn.addEventListener("click", startQuiz);
  elements.nextQuestionBtn.addEventListener("click", goToNextQuestion);
}

function loadProgress() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const base = {
    streak: 0,
    bestStreak: 0,
    todayKey: getTodayKey(),
    reviewedToday: 0,
    totalReviews: 0,
    words: {}
  };

  vocabularyWords.forEach((word) => {
    base.words[word.id] = createWordProgress();
  });

  if (!raw) {
    return base;
  }

  try {
    const parsed = JSON.parse(raw);
    const merged = {
      ...base,
      ...parsed,
      words: { ...base.words, ...(parsed.words || {}) }
    };

    vocabularyWords.forEach((word) => {
      merged.words[word.id] = {
        ...createWordProgress(),
        ...(merged.words[word.id] || {})
      };
    });

    if (merged.todayKey !== getTodayKey()) {
      merged.todayKey = getTodayKey();
      merged.reviewedToday = 0;
    }

    return merged;
  } catch (error) {
    return base;
  }
}

function loadSettings() {
  const raw = localStorage.getItem(SETTINGS_KEY);
  const defaults = {
    showMeaning: true,
    showFurigana: true
  };

  if (!raw) {
    return defaults;
  }

  try {
    return { ...defaults, ...JSON.parse(raw) };
  } catch (error) {
    return defaults;
  }
}

function createWordProgress() {
  return {
    level: 0,
    correct: 0,
    wrong: 0,
    lastReviewed: null,
    nextDue: Date.now(),
    status: "new"
  };
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.progress));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(appState.settings));
}

function applySettingsToControls() {
  elements.meaningToggle.checked = appState.settings.showMeaning;
  elements.furiganaToggle.checked = appState.settings.showFurigana;
}

function renderAll() {
  renderDashboard();
  renderCharacterCharts();
  renderVocabularyGrid();
  renderFlashcard();
  renderQuizState();
}

function setActiveSection(sectionId) {
  elements.navChips.forEach((chip) => chip.classList.toggle("active", chip.dataset.section === sectionId));
  elements.sections.forEach((section) => section.classList.toggle("active", section.id === sectionId));
  document.getElementById(sectionId)?.scrollIntoView({ block: "start" });
}

function buildReviewQueue() {
  const now = Date.now();
  const entries = vocabularyWords.map((word) => {
    const stats = appState.progress.words[word.id];
    return { word, stats, weight: getWordWeight(stats, now) };
  });

  appState.flashcardQueue = entries
    .sort((a, b) => b.weight - a.weight)
    .map((entry) => entry.word.id)
    .slice(0, 10);

  appState.currentFlashcard = appState.flashcardQueue[0] || null;
}

function getWordWeight(stats, now = Date.now()) {
  const dueBonus = stats.nextDue <= now ? 5 : Math.max(0, 2 - (stats.nextDue - now) / 86400000);
  const weaknessBonus = Math.max(0, stats.wrong - stats.correct) * 2;
  const freshnessBonus = stats.level === 0 ? 2 : Math.max(0, 4 - stats.level);
  return dueBonus + weaknessBonus + freshnessBonus;
}

function renderDashboard() {
  const progressEntries = vocabularyWords.map((word) => ({ word, stats: appState.progress.words[word.id] }));
  const learnedWords = progressEntries.filter(({ stats }) => stats.level >= 3 && stats.correct > stats.wrong).length;
  const weakWords = progressEntries.filter(({ stats }) => stats.wrong > stats.correct || stats.level === 0).length;
  const dueWords = progressEntries.filter(({ stats }) => stats.nextDue <= Date.now()).length;

  elements.streakValue.textContent = appState.progress.streak;
  elements.learnedValue.textContent = learnedWords;
  elements.weakValue.textContent = weakWords;
  elements.dueWords.textContent = dueWords;
  elements.todayValue.textContent = appState.progress.reviewedToday;
  elements.bestStreakValue.textContent = appState.progress.bestStreak;
  elements.reviewsValue.textContent = appState.progress.totalReviews;

  renderPriorityList(elements.priorityList, buildPriorityItems(progressEntries, 6));
}

function buildPriorityItems(entries, limit) {
  return entries
    .map(({ word, stats }) => ({
      title: renderWordAsText(word),
      meta: `${word.romaji} · ${word.meaningEn}`,
      tag: stats.nextDue <= Date.now() ? "Due" : stats.wrong > stats.correct ? "Weak" : stats.level >= 3 ? "Stable" : "Learning",
      weight: getWordWeight(stats)
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit);
}

function renderPriorityList(container, items) {
  container.innerHTML = "";

  if (!items.length) {
    container.innerHTML = '<li class="empty-state">No items yet. Start reviewing to populate your study queue.</li>';
    return;
  }

  items.forEach((item) => {
    const node = elements.priorityItemTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector(".priority-word").textContent = item.title;
    node.querySelector(".priority-meta").textContent = item.meta;
    node.querySelector(".priority-tag").textContent = item.tag;
    container.appendChild(node);
  });
}

function renderCharacterCharts() {
  const query = elements.characterSearch.value.trim().toLowerCase();
  const charts = kanaCharts.filter((chart) => appState.characterFilter === "all" || chart.script === appState.characterFilter);
  elements.characterCharts.innerHTML = "";

  charts.forEach((chart) => {
    const filteredItems = chart.items.filter((item) => {
      if (!query) {
        return true;
      }
      const haystack = `${item.char} ${item.romaji} ${item.example} ${item.exampleMeaning}`.toLowerCase();
      return haystack.includes(query);
    });

    if (!filteredItems.length) {
      return;
    }

    const section = document.createElement("section");
    section.className = "chart-panel";
    section.innerHTML = `
      <header>
        <div>
          <h3>${chart.title}</h3>
          <p class="section-copy">${chart.description}</p>
        </div>
        <span class="pill">${filteredItems.length} items</span>
      </header>
      <div class="chart-grid"></div>
    `;

    const grid = section.querySelector(".chart-grid");
    filteredItems.forEach((item) => {
      const card = document.createElement("article");
      card.className = "character-card";
      card.innerHTML = `
        <div class="character-header">
          <div class="character-meta">
            <strong class="character-symbol">${item.char}</strong>
            <span class="vocab-level">${item.romaji}</span>
          </div>
          <button class="audio-btn" aria-label="Play ${item.char}">▶</button>
        </div>
        <div class="character-example">
          <span class="card-type">Example word</span>
          <strong>${item.example}</strong>
          <span>${item.exampleMeaning}</span>
        </div>
      `;

      const speakButton = card.querySelector(".audio-btn");
      speakButton.disabled = !("speechSynthesis" in window);
      speakButton.addEventListener("click", () => speakJapanese(item.example));
      grid.appendChild(card);
    });

    elements.characterCharts.appendChild(section);
  });

  if (!elements.characterCharts.children.length) {
    elements.characterCharts.innerHTML = '<div class="empty-state">No characters match that search yet. Try a kana symbol or romaji.</div>';
  }
}

function renderVocabularyGrid() {
  const query = elements.vocabularySearch.value.trim().toLowerCase();
  const words = vocabularyWords.filter((word) => {
    if (!query) {
      return true;
    }
    const haystack = `${renderWordAsText(word)} ${word.kana} ${word.romaji} ${word.meaningEn} ${word.meaningVi}`.toLowerCase();
    return haystack.includes(query);
  });

  elements.vocabularyGrid.innerHTML = "";

  if (!words.length) {
    elements.vocabularyGrid.innerHTML = '<div class="empty-state">No vocabulary matches that search yet.</div>';
    return;
  }

  words.forEach((word) => {
    const stats = appState.progress.words[word.id];
    const card = document.createElement("article");
    card.className = "vocab-card";
    card.innerHTML = `
      <div class="vocab-header">
        <div class="vocab-meta">
          <span class="vocab-level">${word.level}</span>
          <strong class="vocab-word">${renderWordMarkup(word, appState.settings.showFurigana)}</strong>
          <span>${word.romaji}</span>
        </div>
        <button class="audio-btn" aria-label="Play ${word.kana}">▶</button>
      </div>
      <div class="vocab-meta">
        <span class="card-type">Meaning</span>
        <span>${appState.settings.showMeaning ? `${word.meaningEn} · ${word.meaningVi}` : "Hidden for recall practice"}</span>
      </div>
      <div class="vocab-footer">
        <span class="vocab-chip">${formatWordStatus(stats)}</span>
        <span class="vocab-chip">${word.tags.join(" / ")}</span>
      </div>
    `;

    const speakButton = card.querySelector(".audio-btn");
    speakButton.disabled = !("speechSynthesis" in window);
    speakButton.addEventListener("click", () => speakJapanese(word.kana));
    elements.vocabularyGrid.appendChild(card);
  });
}

function renderFlashcard() {
  if (!appState.currentFlashcard) {
    elements.flashcard.classList.remove("is-flipped");
    elements.flashcardWord.textContent = "All caught up";
    elements.flashcardHint.textContent = "Refresh the queue or start a quiz for more practice.";
    elements.flashcardMeaning.textContent = "Nice work";
    elements.flashcardRomaji.textContent = "Your next reviews will reappear when due.";
    elements.flashcardBadge.textContent = "Queue empty";
    elements.queueRemaining.textContent = "0";
    renderPriorityList(elements.flashcardQueuePreview, []);
    return;
  }

  const word = vocabularyWords.find((item) => item.id === appState.currentFlashcard);
  const stats = appState.progress.words[word.id];
  const previewItems = appState.flashcardQueue.slice(0, 4).map((id) => {
    const queuedWord = vocabularyWords.find((item) => item.id === id);
    return {
      title: renderWordAsText(queuedWord),
      meta: `${queuedWord.romaji} · ${queuedWord.meaningEn}`,
      tag: formatWordStatus(appState.progress.words[id])
    };
  });

  elements.flashcard.classList.remove("is-flipped");
  elements.flashcardWord.innerHTML = renderWordMarkup(word, appState.settings.showFurigana);
  elements.flashcardHint.textContent = `${word.level} · ${word.kana}`;
  elements.flashcardMeaning.textContent = `${word.meaningEn} · ${word.meaningVi}`;
  elements.flashcardRomaji.textContent = `${word.romaji} · ${formatWordStatus(stats)}`;
  elements.flashcardBadge.textContent = stats.nextDue <= Date.now() ? "Due now" : "Reviewing";
  elements.sessionScore.textContent = appState.sessionScore;
  elements.queueRemaining.textContent = appState.flashcardQueue.length;
  elements.sessionStreak.textContent = appState.sessionStreak;
  renderPriorityList(elements.flashcardQueuePreview, previewItems);
}

function toggleFlashcard() {
  if (!appState.currentFlashcard) {
    return;
  }
  elements.flashcard.classList.toggle("is-flipped");
}

function reviewCurrentFlashcard(isCorrect) {
  if (!appState.currentFlashcard) {
    return;
  }

  if (appState.progress.todayKey !== getTodayKey()) {
    appState.progress.todayKey = getTodayKey();
    appState.progress.reviewedToday = 0;
  }

  const wordId = appState.currentFlashcard;
  const stats = appState.progress.words[wordId];
  const now = Date.now();

  if (isCorrect) {
    stats.correct += 1;
    stats.level = Math.min(stats.level + 1, REVIEW_INTERVALS_HOURS.length - 1);
    stats.status = stats.level >= 3 ? "learned" : "learning";
    appState.sessionScore += 10;
    appState.sessionStreak += 1;
    appState.progress.streak += 1;
    appState.progress.bestStreak = Math.max(appState.progress.bestStreak, appState.progress.streak);
  } else {
    stats.wrong += 1;
    stats.level = Math.max(stats.level - 1, 0);
    stats.status = "weak";
    appState.sessionScore = Math.max(appState.sessionScore - 4, 0);
    appState.sessionStreak = 0;
    appState.progress.streak = 0;
  }

  stats.lastReviewed = now;
  stats.nextDue = now + REVIEW_INTERVALS_HOURS[stats.level] * 60 * 60 * 1000;
  appState.progress.reviewedToday += 1;
  appState.progress.totalReviews += 1;
  appState.flashcardQueue = appState.flashcardQueue.filter((id) => id !== wordId);

  if (!isCorrect) {
    stats.nextDue = now + 15 * 60 * 1000;
    appState.flashcardQueue.splice(Math.min(2, appState.flashcardQueue.length), 0, wordId);
  }

  appState.currentFlashcard = appState.flashcardQueue[0] || null;
  saveProgress();
  renderDashboard();
  renderVocabularyGrid();
  renderFlashcard();
}

function startQuiz() {
  stopTimer();
  appState.quizQuestions = createQuizQuestions(appState.quizMode, QUIZ_LENGTH);
  appState.currentQuestionIndex = 0;
  appState.quizScore = 0;
  appState.quizAnswered = false;
  renderQuizQuestion();
}

function createQuizQuestions(mode, total) {
  const questions = [];
  const shuffledWords = shuffle([...vocabularyWords]);
  const shuffledKana = shuffle(kanaCharts.flatMap((chart) => chart.items));
  const mixedModes = mode === "mixed" ? shuffle(["meaning", "character", "meaning", "character"]) : [mode];

  for (let index = 0; index < total; index += 1) {
    const questionMode = mixedModes[index % mixedModes.length];
    if (questionMode === "meaning") {
      const word = shuffledWords[index % shuffledWords.length];
      const distractors = shuffle(
        vocabularyWords
          .filter((item) => item.id !== word.id)
          .map((item) => `${item.meaningEn} · ${item.meaningVi}`)
      ).slice(0, 3);

      questions.push({
        type: "meaning",
        prompt: `What is the meaning of ${renderWordAsText(word)}?`,
        answer: `${word.meaningEn} · ${word.meaningVi}`,
        hint: `${word.kana} · ${word.romaji}`,
        sourceId: word.id,
        options: shuffle([`${word.meaningEn} · ${word.meaningVi}`, ...distractors])
      });
    } else {
      const kana = shuffledKana[index % shuffledKana.length];
      const distractors = shuffle(
        kanaCharts
          .flatMap((chart) => chart.items)
          .filter((item) => item.id !== kana.id)
          .map((item) => `${item.char} · ${item.romaji}`)
      ).slice(0, 3);

      questions.push({
        type: "character",
        prompt: `Which character matches the romaji "${kana.romaji}" and sound in "${kana.example}"?`,
        answer: `${kana.char} · ${kana.romaji}`,
        hint: `${kana.example} · ${kana.exampleMeaning}`,
        options: shuffle([`${kana.char} · ${kana.romaji}`, ...distractors])
      });
    }
  }

  return questions;
}

function renderQuizQuestion() {
  const question = appState.quizQuestions[appState.currentQuestionIndex];
  appState.quizAnswered = false;
  elements.nextQuestionBtn.disabled = true;

  if (!question) {
    renderQuizResult();
    return;
  }

  elements.quizHeading.textContent = question.type === "meaning" ? "Meaning recognition" : "Character recognition";
  elements.quizProgress.textContent = `Question ${appState.currentQuestionIndex + 1} of ${appState.quizQuestions.length}`;
  elements.quizQuestion.textContent = question.prompt;
  elements.quizFeedback.textContent = `Hint: ${question.hint}`;
  elements.quizOptions.innerHTML = "";

  question.options.forEach((option) => {
    const button = document.createElement("button");
    button.className = "quiz-option";
    button.textContent = option;
    button.addEventListener("click", () => handleQuizAnswer(option, button));
    elements.quizOptions.appendChild(button);
  });

  if (elements.timerToggle.checked) {
    startTimer();
  } else {
    elements.timerBadge.textContent = "Timer off";
    elements.quizCountdown.textContent = "";
  }
}

function handleQuizAnswer(option, clickedButton) {
  if (appState.quizAnswered) {
    return;
  }

  appState.quizAnswered = true;
  stopTimer();
  const question = appState.quizQuestions[appState.currentQuestionIndex];
  const isCorrect = option === question.answer;

  [...elements.quizOptions.children].forEach((node) => {
    if (node.textContent === question.answer) {
      node.classList.add("correct");
    }
    if (node === clickedButton && !isCorrect) {
      node.classList.add("wrong");
    }
    node.disabled = true;
  });

  if (isCorrect) {
    appState.quizScore += 1;
    elements.quizFeedback.textContent = `Correct. ${question.hint}`;
  } else {
    elements.quizFeedback.textContent = `Not quite. The correct answer is ${question.answer}. ${question.hint}`;
  }

  if (question.type === "meaning" && question.sourceId) {
    reviewWordFromQuiz(question.sourceId, isCorrect);
  }

  elements.nextQuestionBtn.disabled = false;
}

function reviewWordFromQuiz(wordId, isCorrect) {
  if (appState.progress.todayKey !== getTodayKey()) {
    appState.progress.todayKey = getTodayKey();
    appState.progress.reviewedToday = 0;
  }

  const stats = appState.progress.words[wordId];
  const now = Date.now();
  if (isCorrect) {
    stats.correct += 1;
    stats.level = Math.min(stats.level + 1, REVIEW_INTERVALS_HOURS.length - 1);
    stats.status = stats.level >= 3 ? "learned" : "learning";
    stats.nextDue = now + REVIEW_INTERVALS_HOURS[stats.level] * 60 * 60 * 1000;
  } else {
    stats.wrong += 1;
    stats.level = Math.max(stats.level - 1, 0);
    stats.status = "weak";
    stats.nextDue = now + 15 * 60 * 1000;
  }
  stats.lastReviewed = now;
  appState.progress.reviewedToday += 1;
  appState.progress.totalReviews += 1;
  saveProgress();
  buildReviewQueue();
  renderDashboard();
  renderVocabularyGrid();
  renderFlashcard();
}

function goToNextQuestion() {
  appState.currentQuestionIndex += 1;
  renderQuizQuestion();
}

function renderQuizResult() {
  stopTimer();
  const total = appState.quizQuestions.length;
  const percent = total ? Math.round((appState.quizScore / total) * 100) : 0;
  elements.quizHeading.textContent = "Quiz complete";
  elements.quizProgress.textContent = `Final score: ${appState.quizScore} / ${total}`;
  elements.quizQuestion.textContent = `${percent}% complete. Keep reviewing the weak words for a stronger finish next round.`;
  elements.quizOptions.innerHTML = "";
  elements.quizFeedback.textContent = "Tip: words marked as weak will return earlier in flashcards.";
  elements.quizCountdown.textContent = "";
  elements.timerBadge.textContent = elements.timerToggle.checked ? "Timer used" : "Timer off";
  elements.nextQuestionBtn.disabled = true;
}

function renderQuizState() {
  elements.quizHeading.textContent = "Quiz is ready";
  elements.quizProgress.textContent = "Press start to begin.";
  elements.quizQuestion.textContent = "Challenge yourself with meanings, romaji, and character recognition.";
  elements.quizFeedback.textContent = "The quiz mixes vocabulary meaning and kana recognition questions.";
  elements.quizOptions.innerHTML = "";
  elements.nextQuestionBtn.disabled = true;
}

function renderWordAsText(word) {
  return word.expression.map((segment) => segment.text).join("");
}

function renderWordMarkup(word, showFurigana) {
  return word.expression
    .map((segment) => {
      if (!segment.reading || !showFurigana) {
        return `<span class="ruby-word">${segment.text}</span>`;
      }
      return `<ruby class="ruby-word">${segment.text}<rt>${segment.reading}</rt></ruby>`;
    })
    .join("");
}

function formatWordStatus(stats) {
  if (stats.status === "learned" || stats.level >= 3) {
    return "Learned";
  }
  if (stats.status === "weak" || stats.wrong > stats.correct) {
    return "Weak";
  }
  if (stats.correct || stats.wrong) {
    return "Learning";
  }
  return "New";
}

function speakJapanese(text) {
  if (!("speechSynthesis" in window)) {
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  utterance.rate = 0.92;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function startTimer() {
  stopTimer();
  appState.timeRemaining = 15;
  elements.timerBadge.textContent = "15 second timer";
  elements.quizCountdown.textContent = `${appState.timeRemaining}s`;
  appState.timerId = window.setInterval(() => {
    appState.timeRemaining -= 1;
    elements.quizCountdown.textContent = `${appState.timeRemaining}s`;
    if (appState.timeRemaining <= 0) {
      stopTimer();
      elements.quizFeedback.textContent = "Time is up.";
      handleQuizAnswer("__timeout__", elements.quizOptions.firstElementChild);
    }
  }, 1000);
}

function stopTimer() {
  if (appState.timerId) {
    window.clearInterval(appState.timerId);
    appState.timerId = null;
  }
}

function shuffle(items) {
  const clone = [...items];
  for (let index = clone.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [clone[index], clone[swapIndex]] = [clone[swapIndex], clone[index]];
  }
  return clone;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}
