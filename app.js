/* IELTS VOCAB LAB — interactive learning engine */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const words = window.VOCAB_DATA || [];
  const storageKey = "ielts-vocab-lab-v1";
  const today = new Date().toISOString().slice(0, 10);
  const state = loadState();
  let selectedWordId = words[0]?.id;
  let currentGame = null;
  let practiceQueue = [];
  let practiceIndex = 0;
  let practiceCorrect = 0;
  let matchSelection = [];
  let toastTimer;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
      return {
        saved: Array.isArray(saved.saved) ? saved.saved : [],
        learned: Array.isArray(saved.learned) ? saved.learned : [],
        sessions: Number(saved.sessions) || 0,
        streak: Number(saved.streak) || 0,
        lastVisit: saved.lastVisit || "",
        activity: saved.activity || {}
      };
    } catch (error) {
      return { saved: [], learned: [], sessions: 0, streak: 0, lastVisit: "", activity: {} };
    }
  }

  function persist() {
    localStorage.setItem(storageKey, JSON.stringify(state));
  }

  function markVisit() {
    if (state.lastVisit !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      state.streak = state.lastVisit === yesterday ? state.streak + 1 : 1;
      state.lastVisit = today;
      state.activity[today] = state.activity[today] || 0;
      persist();
    }
  }

  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
  }

  const topicNames = {"Education":"Giáo dục","Environment":"Môi trường","Technology":"Công nghệ","Health":"Sức khỏe","Society":"Xã hội","Work":"Công việc","Culture":"Văn hóa","Tourism":"Du lịch","Transport":"Giao thông","Science":"Khoa học","Food":"Thực phẩm & Nông nghiệp","Media":"Truyền thông","Government":"Chính phủ & Chính sách","Housing":"Nhà ở & Đô thị","Globalisation":"Toàn cầu hóa","Law":"Pháp luật","Family":"Gia đình","Architecture":"Kiến trúc"};
  function topicLabel(topic) { return topicNames[topic] || topic; }

  function bandLabel(band) {
    if (band <= 5) return "Band 4–5";
    if (band <= 6) return "Band 6–6.5";
    if (band <= 7) return "Band 7–7.5";
    return "Band 8–9";
  }

  function bandMatches(wordBand, filter) {
    if (filter === "all") return true;
    if (filter === "4") return wordBand <= 5;
    if (filter === "6") return wordBand === 6;
    if (filter === "7") return wordBand === 7;
    return wordBand >= 8;
  }

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function renderStats() {
    $("#stat-learned").textContent = state.learned.length;
    $("#stat-streak").innerHTML = state.streak + ' <small>days</small>';
    $("#stat-saved").textContent = state.saved.length;
    $("#stat-sessions").textContent = state.sessions;
    $("#streak-count").textContent = state.streak + " ngày học liên tiếp";
    $("#progress-learned").textContent = state.learned.length;
    $("#progress-sessions").textContent = state.sessions;
    const dailyCount = state.activity[today] || 0;
    const percent = Math.min(100, Math.round(dailyCount / 10 * 100));
    $("#goal-percent").textContent = percent + "%";
    $("#goal-count").textContent = Math.min(10, dailyCount) + " / 10 words";
    $("#goal-ring").style.background = `conic-gradient(#806ee9 ${percent * 3.6}deg,#eeeaff 0deg)`;
    const bars = $("#activity-bars");
    const days = [...Array(7)].map((_, index) => {
      const date = new Date(Date.now() - (6 - index) * 86400000);
      const key = date.toISOString().slice(0, 10);
      return { label: date.toLocaleDateString("vi-VN", { weekday: "short" }), value: state.activity[key] || 0 };
    });
    bars.innerHTML = days.map(day => `<div class="activity-column"><i style="height:${Math.max(5, Math.min(100, day.value * 12))}%"></i><small>${day.label}</small></div>`).join("");
  }

  function renderWordOfDay() {
    if (!words.length) return;
    const word = words[new Date().getDate() % words.length];
    $("#word-of-day").innerHTML = `
      <img class="word-image" src="${word.image}" alt="Illustration for ${escapeHTML(word.word)}" loading="lazy">
      <div class="word-main">
        <h4>${escapeHTML(word.word)}</h4>
        <span class="phonetic">${escapeHTML(word.phonetic)} · ${escapeHTML(word.pos)}</span>
        <p>${escapeHTML(word.meaning)}</p>
        <p class="word-translation">${escapeHTML(word.vi)}</p>
        <div class="word-actions"><button class="small-action" data-speak="${escapeHTML(word.word)}">♫ Listen</button><button class="small-action" data-open-word="${word.id}">Explore word ↗</button></div>
      </div>`;
  }

  function renderDictionary() {
    const query = ($("#dictionary-search").value || "").trim().toLowerCase();
    const band = $("#band-filter").value;
    const topic = $("#topic-filter").value;
    const filtered = words.filter(word => {
      const haystack = [word.word, word.meaning, word.vi, word.topic, word.example, ...word.collocations].join(" ").toLowerCase();
      return haystack.includes(query) && bandMatches(word.band, band) && (topic === "all" || word.topic === topic);
    });
    $("#result-count").textContent = filtered.length + " từ";
    $("#word-list").innerHTML = filtered.length ? filtered.map(word => `
      <button class="word-row ${selectedWordId === word.id ? "selected" : ""}" data-word-id="${word.id}">
        <span class="word-letter">${escapeHTML(word.word[0].toUpperCase())}</span>
        <span class="word-row-copy"><strong>${escapeHTML(word.word)}</strong><small>${escapeHTML(word.vi)} · ${escapeHTML(topicLabel(word.topic))}</small></span>
        <span class="band-tag">${word.band}.0</span>
      </button>`).join("") : '<div class="empty-state"><strong>Không tìm thấy từ phù hợp</strong>Thử từ khóa hoặc bộ lọc khác nhé.</div>';
    const selected = filtered.find(word => word.id === selectedWordId) || filtered[0];
    if (selected) {
      selectedWordId = selected.id;
      renderWordDetail(selected);
      $$(".word-row").forEach(row => row.classList.toggle("selected", Number(row.dataset.wordId) === selected.id));
    } else {
      $("#word-detail").innerHTML = '<div class="empty-detail"><div class="empty-icon">⌕</div><h3>No matching vocabulary</h3><p>Try searching for another word or changing your filters.</p></div>';
    }
  }

  function renderWordDetail(word) {
    const isSaved = state.saved.includes(word.id);
    $("#word-detail").innerHTML = `
      <div class="detail-top"><div><h2 class="detail-word">${escapeHTML(word.word)}</h2><div class="detail-phonetic">${escapeHTML(word.phonetic)} · ${escapeHTML(word.pos)} · ${bandLabel(word.band)}</div></div>
      <div class="detail-actions"><button class="small-action" data-speak="${escapeHTML(word.word)}" aria-label="Listen pronunciation">♫</button><button class="small-action" data-save-word="${word.id}">${isSaved ? "♥ Saved" : "♡ Save"}</button></div></div>
      <img class="detail-image" src="${word.image}" alt="Visual context for ${escapeHTML(word.word)}" loading="lazy">
      <div class="detail-label">GIẢI NGHĨA BẰNG TIẾNG ANH</div><div class="detail-meaning">${escapeHTML(word.meaning)}</div>
      <div class="detail-label">VIETNAMESE MEANING</div><div class="detail-meaning detail-translation">${escapeHTML(word.vi)}</div>
      <div class="detail-label">EXAMPLE IN CONTEXT</div><div class="example-box">“${escapeHTML(word.example)}”</div>
      <div class="detail-label">USEFUL COLLOCATIONS</div><div class="collocation-list">${word.collocations.map(item => `<span class="collocation">${escapeHTML(item)}</span>`).join("")}</div>
      <div class="detail-label">MEMORY TIP</div><div class="detail-meaning">${escapeHTML(word.memory)}</div>
      <div class="reference-links"><a href="https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(word.word)}" target="_blank" rel="noopener">Cambridge Dictionary ↗</a><a href="https://www.oxfordlearnersdictionaries.com/definition/english/${encodeURIComponent(word.word)}" target="_blank" rel="noopener">Oxford Learner's ↗</a><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(word.word + ' English vocabulary example')}" target="_blank" rel="noopener">Video examples ↗</a></div>`;
  }

  function navigate(view) {
    const target = $("#view-" + view);
    if (!target) return;
    $$(".view").forEach(section => section.classList.remove("active-view"));
    target.classList.add("active-view");
    $$(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.view === view));
    $("#breadcrumb-current").textContent = view.charAt(0).toUpperCase() + view.slice(1);
    $("#sidebar").classList.remove("open");
    if (view === "dictionary") renderDictionary();
    if (view === "saved") renderSaved();
    if (view === "progress") renderStats();
    window.location.hash = view;
  }

  function speak(text) {
    if (!("speechSynthesis" in window)) {
      showToast("Speech playback is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = 0.88;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(voice => /en-GB/i.test(voice.lang)) || voices.find(voice => /en/i.test(voice.lang));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
  }

  function toggleSaved(id) {
    const numericId = Number(id);
    const index = state.saved.indexOf(numericId);
    if (index >= 0) {
      state.saved.splice(index, 1);
      showToast("Đã bỏ từ khỏi danh sách đã lưu.");
    } else {
      state.saved.push(numericId);
      showToast("Added to your vocabulary collection!");
    }
    persist();
    renderStats();
    renderDictionary();
    renderSaved();
  }

  function markLearned(word) {
    if (!state.learned.includes(word.id)) state.learned.push(word.id);
    state.activity[today] = (state.activity[today] || 0) + 1;
    persist();
    renderStats();
  }

  function renderSaved() {
    const savedWords = words.filter(word => state.saved.includes(word.id));
    $("#saved-list").innerHTML = savedWords.length ? savedWords.map(word => `
      <article class="saved-word-card"><div class="detail-top"><span class="band-tag">${bandLabel(word.band)}</span><button class="small-action" data-save-word="${word.id}">♥</button></div><h3>${escapeHTML(word.word)}</h3><span class="phonetic">${escapeHTML(word.phonetic)}</span><p>${escapeHTML(word.vi)} · ${escapeHTML(word.meaning)}</p><button data-open-word="${word.id}">Explore word ↗</button></article>`).join("") : '<div class="empty-state"><strong>Your collection is waiting.</strong>Save words from the dictionary to see them here.</div>';
  }

  function createPracticeSession() {
    const band = $("#practice-band").value;
    const topic = $("#practice-topic").value;
    const pool = words.filter(word => bandMatches(word.band, band) && (topic === "all" || word.topic === topic));
    practiceQueue = shuffle(pool).slice(0, Math.min(8, pool.length));
    practiceIndex = 0;
    practiceCorrect = 0;
    if (!practiceQueue.length) {
      $("#practice-stage").innerHTML = '<div class="empty-state">No vocabulary matches these settings yet.</div>';
      return;
    }
    renderPracticeQuestion();
  }

  function renderPracticeQuestion() {
    const word = practiceQueue[practiceIndex];
    if (!word) return finishPractice();
    const distractors = shuffle(words.filter(item => item.id !== word.id)).slice(0, 3);
    const options = shuffle([word, ...distractors]);
    const progress = Math.round(practiceIndex / practiceQueue.length * 100);
    $("#practice-stage").innerHTML = `
      <div class="practice-card"><div class="progress-track"><i style="width:${progress}%"></i></div>
      <span class="eyebrow muted">QUESTION ${practiceIndex + 1} OF ${practiceQueue.length}</span>
      <h2 class="practice-word">${escapeHTML(word.word)}</h2><p class="practice-definition">Choose the closest meaning of this word.</p>
      <div class="answer-grid">${options.map(option => `<button class="answer-option" data-answer="${option.id}">${escapeHTML(option.meaning)}</button>`).join("")}</div>
      <div class="feedback" id="practice-feedback"></div></div>`;
    $$(".answer-option").forEach(button => button.addEventListener("click", () => {
      const correct = Number(button.dataset.answer) === word.id;
      if (correct) {
        button.classList.add("correct");
        practiceCorrect++;
        markLearned(word);
        $("#practice-feedback").textContent = "Chính xác! Làm tốt lắm, tiếp tục nhé.";
      } else {
        button.classList.add("wrong");
        const right = $(`[data-answer="${word.id}"]`);
        if (right) right.classList.add("correct");
        $("#practice-feedback").textContent = "Chưa chính xác. Hãy xem lại nghĩa của từ nhé.";
      }
      $$(".answer-option").forEach(option => option.disabled = true);
      setTimeout(() => { practiceIndex++; renderPracticeQuestion(); }, 950);
    }));
  }

  function finishPractice() {
    state.sessions++;
    persist();
    renderStats();
    $("#practice-stage").innerHTML = `<div class="practice-welcome"><div class="practice-graphic">✦</div><h2>Session complete!</h2><p>You answered ${practiceCorrect} out of ${practiceQueue.length} questions correctly. Every practice session makes a difference.</p><button class="btn btn-primary" id="practice-again">Practise again ↗</button></div>`;
    $("#practice-again").addEventListener("click", createPracticeSession);
  }

  function shuffle(items) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
  }

  const gameDefinitions = [
    { id:"flashcards", icon:"▣", title:"Thẻ ghi nhớ", description:"Lật thẻ, khám phá nghĩa và ghi nhớ từ mới.", level:"MỌI TRÌNH ĐỘ", color:"#f0edff", ink:"#7966e9" },
    { id:"matching", icon:"⌘", title:"Ghép từ", description:"Ghép từ tiếng Anh với nghĩa tiếng Việt chính xác.", level:"TRÒ CHƠI NHANH", color:"#e3f8ef", ink:"#4dbb95" },
    { id:"quiz", icon:"✦", title:"Thử thách tìm nghĩa", description:"Chọn nghĩa chính xác trước khi hết giờ.", level:"3 ĐÁP ÁN", color:"#fff0df", ink:"#e8a052" },
    { id:"fill", icon:"✎", title:"Hoàn thành câu", description:"Chọn từ phù hợp để hoàn thành câu theo ngữ cảnh IELTS.", level:"THEO NGỮ CẢNH", color:"#ffeaf2", ink:"#df83a9" },
    { id:"listening", icon:"♫", title:"Luyện nghe", description:"Listen to a word and identify what you hear.", level:"AUDIO", color:"#e8f2ff", ink:"#5c9de0" },
    { id:"spelling", icon:"Aa", title:"Thử tài chính tả", description:"Gõ lại từ tiếng Anh bạn vừa học.", level:"CHÍNH TẢ", color:"#f3edff", ink:"#9872dc" },
    { id:"timed", icon:"◷", title:"Thử thách 60 giây", description:"Trả lời thật nhiều câu hỏi từ vựng trong 60 giây.", level:"GIỚI HẠN THỜI GIAN", color:"#fff4dc", ink:"#d99a38" }
  ];

  function renderGames() {
    $("#games-grid").innerHTML = gameDefinitions.map(game => `
      <article class="game-card"><span class="game-level">${game.level}</span><div class="game-card-icon" style="background:${game.color};color:${game.ink}">${game.icon}</div><h3>${game.title}</h3><p>${game.description}</p><button data-game="${game.id}">Play now ↗</button></article>`).join("");
  }

  function openGame(id) {
    currentGame = id;
    matchSelection = [];
    const game = gameDefinitions.find(item => item.id === id);
    const stage = $("#game-stage");
    $("#game-stage-wrap").scrollIntoView({ behavior: "smooth", block: "nearest" });
    stage.className = "game-stage-card open";
    if (id === "flashcards") return runFlashcards();
    if (id === "matching") return runMatching();
    if (id === "quiz" || id === "timed") return runQuiz(id === "timed");
    if (id === "fill") return runFill();
    if (id === "listening") return runListening();
    if (id === "spelling") return runSpelling();
    stage.innerHTML = `<h3>${game.title}</h3>`;
  }

  function gameHeader(title, subtitle = "Take your time and enjoy learning.") {
    return `<div class="game-stage-head"><div><h3>${title}</h3><span class="phonetic">${subtitle}</span></div><button class="small-action" data-close-game>Close ×</button></div>`;
  }

  function runFlashcards() {
    const topic = $("#practice-topic").value;
    const band = $("#practice-band").value;
    const pool = words.filter(w => (topic === "all" || w.topic === topic) && bandMatches(w.band, band));
    const deck = shuffle(pool.length ? pool : words).slice(0, 10);
    let index = 0;
    let flipped = false;
    const stage = $("#game-stage");
    const draw = () => {
      const word = deck[index];
      stage.innerHTML = gameHeader("Thẻ ghi nhớ", `Card ${index + 1} of ${deck.length}`) + `
        <div class="game-prompt"><span class="eyebrow muted">TAP TO REVEAL</span><h2>${flipped ? escapeHTML(word.meaning) : escapeHTML(word.word)}</h2><p>${flipped ? escapeHTML(word.vi) : escapeHTML(word.phonetic) + " · " + escapeHTML(word.pos)}</p><button class="btn btn-soft" id="flip-card">${flipped ? "Hiện từ tiếng Anh" : "Xem nghĩa tiếng Việt"}</button><div style="margin-top:16px"><button class="small-action" id="flash-speak">♫ Listen</button> <button class="small-action" id="flash-next">I know this →</button></div></div>`;
      $("#flip-card").addEventListener("click", () => { flipped = !flipped; draw(); });
      $("#flash-speak").addEventListener("click", () => speak(word.word));
      $("#flash-next").addEventListener("click", () => {
        markLearned(word);
        index++;
        flipped = false;
        if (index >= deck.length) {
          state.sessions++; persist(); renderStats();
          stage.innerHTML = gameHeader("Đã ôn xong bộ thẻ!") + '<div class="game-prompt"><h2>Beautiful progress!</h2><p>You reviewed ten vocabulary cards.</p><button class="btn btn-primary" id="flash-restart">Play again ↗</button></div>';
          $("#flash-restart").addEventListener("click", runFlashcards);
        } else draw();
      });
    };
    draw();
  }

  function runMatching() {
    const topic = $("#practice-topic").value;
    const band = $("#practice-band").value;
    const pool = words.filter(w => (topic === "all" || w.topic === topic) && bandMatches(w.band, band));
    const chosen = shuffle(pool.length ? pool : words).slice(0, 4);
    const tiles = shuffle([
      ...chosen.map(word => ({ key: "w" + word.id, pair: word.id, label: word.word })),
      ...chosen.map(word => ({ key: "m" + word.id, pair: word.id, label: word.vi }))
    ]);
    const stage = $("#game-stage");
    stage.innerHTML = gameHeader("Ghép từ", "Chọn một từ tiếng Anh và ghép với nghĩa tiếng Việt tương ứng.") + '<div class="match-grid">' + tiles.map(tile => `<button class="match-tile" data-key="${tile.key}" data-pair="${tile.pair}">${escapeHTML(tile.label)}</button>`).join("") + '</div><div class="feedback" id="match-feedback"></div>';
    stage.querySelectorAll(".match-tile").forEach(tile => tile.addEventListener("click", () => {
      if (tile.classList.contains("matched") || matchSelection.includes(tile)) return;
      tile.classList.add("chosen");
      matchSelection.push(tile);
      if (matchSelection.length === 2) {
        const [first, second] = matchSelection;
        if (first.dataset.pair === second.dataset.pair && first.dataset.key !== second.dataset.key) {
          first.classList.add("matched"); second.classList.add("matched");
          const found = words.find(word => word.id === Number(first.dataset.pair));
          if (found) markLearned(found);
          $("#match-feedback").textContent = "Ghép chính xác!";
        } else {
          $("#match-feedback").textContent = "Chưa đúng cặp, thử lại nhé.";
          setTimeout(() => { first.classList.remove("chosen"); second.classList.remove("chosen"); }, 550);
        }
        matchSelection = [];
        if ($$(".match-tile.matched", stage).length === 8) {
          state.sessions++; persist(); renderStats();
          $("#match-feedback").textContent = "Bạn đã ghép đúng tất cả các cặp. Tuyệt vời!";
        }
      }
    }));
  }

  function runQuiz(timed = false) {
    let remaining = timed ? 60 : 5;
    let score = 0;
    let index = 0;
    let timerId = null;
    const stage = $("#game-stage");
    const topic = $("#practice-topic").value;
    const band = $("#practice-band").value;
    const pool = words.filter(w => (topic === "all" || w.topic === topic) && bandMatches(w.band, band));
    const questions = shuffle(pool.length ? pool : words).slice(0, timed ? 30 : 5);
    const draw = () => {
      if (index >= questions.length || (timed && remaining <= 0)) {
        clearInterval(timerId);
        state.sessions++; persist(); renderStats();
        stage.innerHTML = gameHeader("Hoàn thành thử thách!") + `<div class="game-prompt"><h2>${score} correct answers</h2><p>You completed ${index} questions. Ready for another round?</p><button class="btn btn-primary" id="quiz-restart">Play again ↗</button></div>`;
        $("#quiz-restart").addEventListener("click", () => runQuiz(timed));
        return;
      }
      const word = questions[index];
      const options = shuffle([word, ...shuffle(words.filter(item => item.id !== word.id)).slice(0, 3)]);
      stage.innerHTML = gameHeader(timed ? "60-second sprint" : "Thử thách tìm nghĩa", `Câu ${index + 1} · ${timed ? "còn " + remaining + " giây" : "5 câu hỏi"}`) + `
        <div class="game-prompt"><span class="eyebrow muted">WHAT DOES THIS WORD MEAN?</span><h2>${escapeHTML(word.word)}</h2><div class="answer-grid">${options.map(option => `<button class="answer-option" data-quiz-answer="${option.id}">${escapeHTML(option.meaning)}</button>`).join("")}</div><div class="feedback" id="quiz-feedback">Score: ${score}</div></div>`;
      $$(".answer-option", stage).forEach(button => button.addEventListener("click", () => {
        const correct = Number(button.dataset.quizAnswer) === word.id;
        if (correct) { score++; markLearned(word); button.classList.add("correct"); }
        else { button.classList.add("wrong"); const right = $(`[data-quiz-answer="${word.id}"]`, stage); if (right) right.classList.add("correct"); }
        $$(".answer-option", stage).forEach(item => item.disabled = true);
        $("#quiz-feedback").textContent = correct ? "Chính xác! Điểm: " + score : "Cố gắng tiếp nhé! Điểm: " + score;
        index++;
        setTimeout(draw, 650);
      }));
    };
    if (timed) timerId = setInterval(() => {
      remaining--;
      const subtitle = $(".game-stage-head .phonetic", stage);
      if (subtitle) subtitle.textContent = `Câu ${index + 1} · còn ${remaining} giây`;
      if (remaining <= 0) draw();
    }, 1000);
    draw();
  }

  function runFill() {
    const topic = $("#practice-topic").value;
    const band = $("#practice-band").value;
    const pool = words.filter(w => (topic === "all" || w.topic === topic) && bandMatches(w.band, band));
    const deck = shuffle(pool.length ? pool : words).slice(0, 6);
    let index = 0;
    const stage = $("#game-stage");
    const draw = () => {
      if (index >= deck.length) {
        state.sessions++; persist(); renderStats();
        stage.innerHTML = gameHeader("Hoàn thành trò chơi điền từ") + '<div class="game-prompt"><h2>Well done!</h2><p>You practised six words in context.</p><button class="btn btn-primary" id="fill-again">Play again ↗</button></div>';
        $("#fill-again").addEventListener("click", runFill);
        return;
      }
      const word = deck[index];
      const sentence = word.example.replace(new RegExp(word.word, "ig"), "________");
      const distractors = shuffle(words.filter(item => item.id !== word.id)).slice(0, 3);
      const options = shuffle([word, ...distractors]);
      stage.innerHTML = gameHeader("Hoàn thành câu", `Sentence ${index + 1} of ${deck.length}`) + `
        <div class="game-prompt"><span class="eyebrow muted">COMPLETE THE SENTENCE</span><h2 style="font-size:17px;font-weight:600">${escapeHTML(sentence)}</h2><div class="answer-grid">${options.map(option => `<button class="answer-option" data-fill-answer="${option.id}">${escapeHTML(option.word)}</button>`).join("")}</div><div class="feedback" id="fill-feedback"></div></div>`;
      $$(".answer-option", stage).forEach(button => button.addEventListener("click", () => {
        const correct = Number(button.dataset.fillAnswer) === word.id;
        if (correct) { markLearned(word); button.classList.add("correct"); }
        else button.classList.add("wrong");
        $("#fill-feedback").textContent = correct ? "Bạn đã dùng từ đúng ngữ cảnh!" : "Đáp án là " + word.word + ". Hãy đọc lại câu nhé.";
        $$(".answer-option", stage).forEach(item => item.disabled = true);
        index++;
        setTimeout(draw, 1000);
      }));
    };
    draw();
  }

  function runListening() {
    const topic = $("#practice-topic").value;
    const band = $("#practice-band").value;
    const pool = words.filter(w => (topic === "all" || w.topic === topic) && bandMatches(w.band, band));
    const deck = shuffle(pool.length ? pool : words).slice(0, 6);
    let index = 0;
    const stage = $("#game-stage");
    const draw = () => {
      if (index >= deck.length) {
        state.sessions++; persist(); renderStats();
        stage.innerHTML = gameHeader("Hoàn thành phần luyện nghe") + '<div class="game-prompt"><h2>Your ears are getting sharper!</h2><button class="btn btn-primary" id="listen-again">Listen again ↗</button></div>';
        $("#listen-again").addEventListener("click", runListening);
        return;
      }
      const word = deck[index];
      const options = shuffle([word, ...shuffle(words.filter(item => item.id !== word.id)).slice(0, 3)]);
      stage.innerHTML = gameHeader("Luyện nghe", `Audio question ${index + 1} of ${deck.length}`) + `
        <div class="game-prompt"><div class="practice-graphic">♫</div><h2>What word can you hear?</h2><button class="btn btn-primary" id="play-audio">▶ Play pronunciation</button><div class="answer-grid">${options.map(option => `<button class="answer-option" data-listen-answer="${option.id}">${escapeHTML(option.word)}</button>`).join("")}</div><div class="feedback" id="listen-feedback"></div></div>`;
      $("#play-audio").addEventListener("click", () => speak(word.word));
      $$(".answer-option", stage).forEach(button => button.addEventListener("click", () => {
        const correct = Number(button.dataset.listenAnswer) === word.id;
        if (correct) { markLearned(word); button.classList.add("correct"); }
        else button.classList.add("wrong");
        $("#listen-feedback").textContent = correct ? "Bạn đã nghe chính xác!" : "Đáp án là: " + word.word;
        $$(".answer-option", stage).forEach(item => item.disabled = true);
        index++;
        setTimeout(draw, 1000);
      }));
    };
    draw();
  }

  function runSpelling() {
    const topic = $("#practice-topic").value;
    const band = $("#practice-band").value;
    const pool = words.filter(w => (topic === "all" || w.topic === topic) && bandMatches(w.band, band));
    const deck = shuffle(pool.length ? pool : words).slice(0, 6);
    let index = 0;
    const stage = $("#game-stage");
    const draw = () => {
      if (index >= deck.length) {
        state.sessions++; persist(); renderStats();
        stage.innerHTML = gameHeader("Hoàn thành phần chính tả") + '<div class="game-prompt"><h2>Great spelling practice!</h2><button class="btn btn-primary" id="spell-again">Play again ↗</button></div>';
        $("#spell-again").addEventListener("click", runSpelling);
        return;
      }
      const word = deck[index];
      stage.innerHTML = gameHeader("Thử tài chính tả", `Word ${index + 1} of ${deck.length}`) + `
        <div class="game-prompt"><span class="eyebrow muted">TYPE THE ENGLISH WORD</span><h2 style="font-size:16px">${escapeHTML(word.vi)}</h2><p>${escapeHTML(word.meaning)}</p><input id="spell-input" class="search-box" style="max-width:300px;height:43px;padding:0 12px" placeholder="Nhập đáp án..." autocomplete="off"><div style="margin-top:12px"><button class="btn btn-primary" id="spell-check">Check answer</button></div><div class="feedback" id="spell-feedback"></div></div>`;
      $("#spell-check").addEventListener("click", () => {
        const answer = $("#spell-input").value.trim().toLowerCase();
        const correct = answer === word.word.toLowerCase();
        if (correct) markLearned(word);
        $("#spell-feedback").textContent = correct ? "Bạn viết đúng chính tả!" : "Cách viết đúng: " + word.word;
        $("#spell-input").disabled = true;
        $("#spell-check").disabled = true;
        setTimeout(() => { index++; draw(); }, 1100);
      });
      $("#spell-input").addEventListener("keydown", event => { if (event.key === "Enter") $("#spell-check").click(); });
      $("#spell-input").focus();
    };
    draw();
  }

  function initEvents() {
    document.addEventListener("click", event => {
      const nav = event.target.closest("[data-view]");
      if (nav) { event.preventDefault(); navigate(nav.dataset.view); return; }
      const go = event.target.closest("[data-go]");
      if (go) { event.preventDefault(); navigate(go.dataset.go); return; }
      const topic = event.target.closest("[data-topic]");
      if (topic) {
        $("#topic-filter").value = topic.dataset.topic;
        navigate("dictionary");
        renderDictionary();
        return;
      }
      const wordRow = event.target.closest("[data-word-id]");
      if (wordRow) { selectedWordId = Number(wordRow.dataset.wordId); renderDictionary(); return; }
      const save = event.target.closest("[data-save-word]");
      if (save) { toggleSaved(save.dataset.saveWord); return; }
      const open = event.target.closest("[data-open-word]");
      if (open) {
        selectedWordId = Number(open.dataset.openWord);
        navigate("dictionary");
        renderDictionary();
        return;
      }
      const speech = event.target.closest("[data-speak]");
      if (speech) { speak(speech.dataset.speak); return; }
      const game = event.target.closest("[data-game]");
      if (game) { navigate("games"); openGame(game.dataset.game); return; }
      if (event.target.closest("[data-close-game]")) {
        $("#game-stage").className = "game-stage-card";
        return;
      }
    });

    ["dictionary-search", "band-filter", "topic-filter"].forEach(id => {
      const element = $("#" + id);
      element.addEventListener(id === "dictionary-search" ? "input" : "change", renderDictionary);
    });
    $("#start-practice").addEventListener("click", createPracticeSession);
    $("#start-practice-alt").addEventListener("click", createPracticeSession);
    $("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
    $("#theme-toggle").addEventListener("click", () => {
      document.body.classList.toggle("dark-mode");
      localStorage.setItem("vocab-theme", document.body.classList.contains("dark-mode") ? "dark" : "light");
    });
    document.addEventListener("keydown", event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        navigate("dictionary");
        $("#dictionary-search").focus();
      }
      if (event.key === "Escape") {
        $("#sidebar").classList.remove("open");
        $("#modal-backdrop").classList.remove("open");
      }
    });
    window.addEventListener("hashchange", () => {
      const view = window.location.hash.slice(1);
      if (["home", "dictionary", "practice", "games", "saved", "progress"].includes(view)) navigate(view);
    });
  }

  function init() {
    markVisit();
    $("#today-label").textContent = new Date().toLocaleDateString("vi-VN", { weekday: "short", month: "short", day: "numeric" });
    if (localStorage.getItem("vocab-theme") === "dark") document.body.classList.add("dark-mode");
    renderStats();
    renderWordOfDay();
    renderDictionary();
    renderGames();
    renderSaved();
    initEvents();
    const initialView = window.location.hash.slice(1);
    if (["dictionary", "practice", "games", "saved", "progress"].includes(initialView)) navigate(initialView);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
