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
  const topicKeys = Object.keys(topicNames);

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
      <div class="detail-top"><div><h2 class="detail-word">${escapeHTML(word.word)}</h2><div class="detail-phonetic">${escapeHTML(word.phonetic || "Nhấn nút nghe để luyện phát âm")} · ${escapeHTML(word.pos)} · ${bandLabel(word.band)}</div></div>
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
    if (view === "reading-listening") renderTaskTypeLibrary();
    if (view === "saved") renderSaved();
    if (view === "progress") renderStats();
    if (view === "speaking") renderSpeakingSetup();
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


  const speakingBank = {
    Education:{p1:["What subject do you enjoy studying most?","Do you prefer studying alone or with other people?","How do you usually prepare for an important test?"],p2:"Describe a skill you learned that has been useful to you.",p3:["Should schools focus more on practical skills or academic knowledge?","How has technology changed the way students learn?","Is lifelong learning important?"],outline:["Direct answer","Give one main reason","Add a personal example","Explain the result"],vocab:["academic performance","lifelong learning","practical skills","learning environment"]},
    Environment:{p1:["Do you enjoy spending time in nature?","What environmental problem concerns you most?","Do you recycle things at home?"],p2:"Describe an environmental problem in your area and explain what could be done.",p3:["Who should take greater responsibility for protecting the environment?","Can individuals make a difference to climate change?","Should environmental education be compulsory?"],outline:["Identify the issue","Explain two causes","Describe the effects","Suggest realistic solutions"],vocab:["carbon emissions","renewable energy","biodiversity","sustainable lifestyle"]},
    Technology:{p1:["What technology do you use every day?","Do you prefer reading on paper or on a screen?","Has technology made your life easier?"],p2:"Describe a piece of technology that has changed the way you do something.",p3:["Do the benefits of artificial intelligence outweigh its drawbacks?","How can people protect their privacy online?","Will technology replace some jobs?"],outline:["Name the technology","Explain how you use it","Give a specific example","Evaluate benefits and limits"],vocab:["digital literacy","artificial intelligence","data privacy","technological innovation"]},
    Health:{p1:["What do you do to stay healthy?","Do you prefer indoor or outdoor exercise?","How important is sleep to you?"],p2:"Describe a healthy habit you would recommend to other people.",p3:["Should governments spend more on preventing illness?","How can schools encourage healthy lifestyles?","Do people have a good work-life balance?"],outline:["Introduce the habit","Explain how to build it","Give an example","Describe long-term benefits"],vocab:["balanced diet","mental wellbeing","preventive healthcare","sedentary lifestyle"]},
    Society:{p1:["What makes a community a good place to live?","Do you take part in community activities?","Do you enjoy spending time with neighbours?"],p2:"Describe a person who has made a positive contribution to your community.",p3:["Why is social inequality difficult to address?","How can cities become more inclusive?","Should young people help their communities?"],outline:["Introduce the person or issue","Describe actions or background","Explain who benefits","Give your evaluation"],vocab:["social inequality","community support","public services","social cohesion"]},
    Work:{p1:["What kind of job would you like in the future?","Do you prefer working in a team?","What makes a good workplace?"],p2:"Describe a job you think would be interesting.",p3:["Is job satisfaction more important than salary?","How might automation change the workplace?","Should employers offer flexible working?"],outline:["State the job or opinion","Describe responsibilities","Mention skills and challenges","Explain why it appeals to you"],vocab:["career prospects","job satisfaction","transferable skills","work-life balance"]},
    Culture:{p1:["What kind of music is popular where you live?","Do you enjoy visiting museums?","Is it important to preserve traditions?"],p2:"Describe a traditional celebration in your country.",p3:["Can traditional culture survive in a globalised world?","Should governments fund cultural events?","How does culture influence identity?"],outline:["Name the tradition","Describe activities and symbols","Explain its meaning","Connect it with identity"],vocab:["cultural heritage","national identity","traditional customs","cultural diversity"]},
    Tourism:{p1:["Do you enjoy travelling?","What places do tourists visit in your country?","Do you prefer travelling with family or friends?"],p2:"Describe a place you would recommend to a visitor.",p3:["How can tourism benefit local communities?","What problems can overcrowding cause?","Should destinations limit visitor numbers?"],outline:["Introduce the place","Describe attractions","Give a personal reason","Mention responsible tourism"],vocab:["tourist destination","local economy","cultural experience","overcrowding"]},
    Transport:{p1:["How do you travel around your city?","Is public transport convenient?","Would you like to cycle more often?"],p2:"Describe a journey that was particularly memorable.",p3:["How can cities reduce traffic congestion?","Should public transport be cheaper?","Will electric vehicles solve transport problems?"],outline:["Set the scene","Describe the route","Explain what happened","Reflect on the experience"],vocab:["traffic congestion","public transport","commuting time","pedestrian-friendly"]},
    Science:{p1:["Were you interested in science at school?","Do you watch science programmes?","Which scientific subject interests you?"],p2:"Describe a scientific discovery or invention you find interesting.",p3:["Should governments invest more in research?","How can science education become engaging?","Should scientific progress always be encouraged?"],outline:["Introduce the discovery","Explain it simply","Describe its impact","Consider limitations"],vocab:["scientific evidence","research findings","major breakthrough","medical research"]},
    Food:{p1:["What food do you enjoy eating?","Do you ever cook for yourself?","Has your diet changed over time?"],p2:"Describe a meal you enjoyed with other people.",p3:["How can schools promote healthy eating?","Should people buy more local food?","What challenges do farmers face?"],outline:["Describe the meal","Mention ingredients","Explain the social context","Say why it was memorable"],vocab:["nutritious food","balanced diet","local produce","food security"]},
    Media:{p1:["How often do you follow the news?","Do you prefer social or traditional media?","What videos do you watch online?"],p2:"Describe a piece of news you remember.",p3:["How can people identify misinformation?","Should social media platforms moderate content?","Does online media influence public opinion?"],outline:["Summarise the story","Explain where you found it","Describe its impact","Evaluate the source"],vocab:["media coverage","reliable source","misinformation","public opinion"]},
    Government:{p1:["What public service do you use most?","Do you follow local news?","What would you improve nearby?"],p2:"Describe a public facility that is important to your community.",p3:["How should governments decide spending priorities?","Why is accountability important?","Can local communities influence policy?"],outline:["Identify the service","Explain who uses it","Describe strengths and weaknesses","Suggest an improvement"],vocab:["public policy","government funding","social welfare","accountability"]},
    Housing:{p1:["What do you like about your home?","Would you prefer a house or an apartment?","Is your neighbourhood family-friendly?"],p2:"Describe a home you would like to live in.",p3:["Why is affordable housing a challenge?","Should cities build more high-rise apartments?","How can urban planning improve life?"],outline:["Describe location and layout","Mention facilities","Explain comfort","Link design to lifestyle"],vocab:["affordable housing","residential area","urban planning","living standards"]},
    Globalisation:{p1:["Do you enjoy learning about other countries?","Have you tried food from another culture?","Is English important?"],p2:"Describe something from another country that has become popular where you live.",p3:["Does globalisation threaten local traditions?","How does international trade affect consumers?","Can globalisation reduce differences?"],outline:["Introduce the example","Explain how it arrived","Describe local reactions","Discuss benefits and drawbacks"],vocab:["international trade","cultural exchange","global market","multinational company"]},
    Law:{p1:["Do people follow traffic rules in your area?","Should students learn basic laws?","What rules are important at school?"],p2:"Describe a rule that is important in your school or community.",p3:["Why do some people break rules?","How can governments improve road safety?","Can education help prevent crime?"],outline:["State the rule","Explain its purpose","Give an example","Evaluate its effectiveness"],vocab:["law enforcement","legal rights","public safety","follow regulations"]},
    Family:{p1:["Who do you spend the most time with?","Do family members share household tasks?","What activities do you enjoy together?"],p2:"Describe a family member who has influenced you.",p3:["How have family roles changed?","Should children learn practical skills at home?","What strengthens relationships between generations?"],outline:["Introduce the person","Describe their qualities","Give an example","Explain their influence"],vocab:["family bond","supportive upbringing","shared responsibility","generation gap"]},
    Architecture:{p1:["Do you prefer modern or traditional buildings?","Are there famous buildings nearby?","Do you notice public-space design?"],p2:"Describe an interesting building you have visited.",p3:["Should historic buildings be protected?","How can architecture make cities sustainable?","Do modern buildings improve people's lives?"],outline:["Identify the building","Describe design and materials","Explain its purpose","Give your opinion"],vocab:["architectural design","historic landmark","urban development","sustainable building"]}
  };
  let speakingActive=false, speakingIndex=0, speakingAnswers=[], speakingQuestions=[], speakingPart="1", speakingRecognition=null;
  function renderSpeakingSetup(){const select=$("#speaking-topic");if(!select.options.length)select.innerHTML=topicKeys.map(key=>"<option value='"+key+"'>"+escapeHTML(topicLabel(key))+"</option>").join("");}
  function outlineForSpeaking(){
    const bank=speakingBank[$("#speaking-topic").value]||speakingBank.Education;
    const steps=speakingPart==="1"?bank.outline.slice(0,3):speakingPart==="2"?bank.outline:["Give a clear position","Explain the main reason","Support it with an example","Consider another perspective"];
    return '<div class="outline-card"><span>GỢI Ý DÀN Ý · '+escapeHTML(topicLabel($("#speaking-topic").value))+'</span><ol>'+steps.map(x=>"<li>"+escapeHTML(x)+"</li>").join("")+'</ol><div class="outline-vocab"><b>Useful vocabulary</b><p>'+bank.vocab.map(x=>"<em>"+escapeHTML(x)+"</em>").join(" · ")+'</p></div></div>';
  }
  function startSpeaking(){
    speakingPart=$("#speaking-part").value;speakingIndex=0;speakingAnswers=[];speakingActive=true;
    const bank=speakingBank[$("#speaking-topic").value]||speakingBank.Education;
    speakingQuestions=speakingPart==="mix"?[...bank.p1.slice(0,2),bank.p2,...bank.p3.slice(0,2)]:speakingPart==="2"?[bank.p2]:speakingPart==="3"?[...bank.p3]:[...bank.p1];
    $("#speaking-conversation").innerHTML="";$("#coach-status").textContent="Đang luyện tập · "+topicLabel($("#speaking-topic").value);askSpeakingQuestion();
  }
  function askSpeakingQuestion(){
    if(speakingIndex>=speakingQuestions.length)return finishSpeaking();
    const part=speakingPart==="mix"?(speakingIndex<2?"PART 1":speakingIndex===2?"PART 2":"PART 3"):"PART "+speakingPart;
    $("#speaking-conversation").insertAdjacentHTML("beforeend",'<div class="coach-bubble"><strong>Voca · '+part+' · Question '+(speakingIndex+1)+'/'+speakingQuestions.length+'</strong><p>'+escapeHTML(speakingQuestions[speakingIndex])+'</p></div>'+outlineForSpeaking());
    $("#speaking-answer").value="";$("#speaking-word-count").textContent="0 words";$("#speaking-send").disabled=true;$("#speaking-conversation").scrollTop=$("#speaking-conversation").scrollHeight;
  }
  function analyseSpeakingAnswer(text){
    const count=text.trim().split(/\s+/).filter(Boolean).length,lower=text.toLowerCase(),bank=speakingBank[$("#speaking-topic").value]||speakingBank.Education;
    const linkers=["because","however","although","for example","therefore","in addition","on the other hand","as a result"].filter(x=>lower.includes(x));
    const topicWords=bank.vocab.filter(x=>lower.includes(x.toLowerCase()));
    const complex=[" although "," because "," which "," that "," while "," if "].filter(x=>lower.includes(x)).length;
    return {count,linkers,topicWords,fluency:count>=55?7:count>=30?6:count>=15?5:4,lexical:topicWords.length>=2?7:topicWords.length?6:5,grammar:complex>=2?7:complex?6:5};
  }
  async function submitSpeakingAnswer(){
    const answer=$("#speaking-answer").value.trim();if(!answer||!speakingActive)return;
    speakingAnswers.push(answer);$("#speaking-conversation").insertAdjacentHTML("beforeend",'<div class="student-bubble"><strong>You</strong><p>'+escapeHTML(answer)+'</p></div>');
    $("#speaking-answer").value="";$("#speaking-send").disabled=true;$("#speaking-word-count").textContent="0 words";
    const score=analyseSpeakingAnswer(answer);let reply=score.count<25?"Try extending your answer with one clear reason and a specific example.":"Good start. Add a more specific example or explain the result.";let aiConnected=false;
    if(window.VOCA_AI_ENDPOINT){
      try{
        const response=await fetch(window.VOCA_AI_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task:"ielts-speaking-coach",topic:$("#speaking-topic").value,part:speakingPart,question:speakingQuestions[speakingIndex],answer,history:speakingAnswers.slice(-4),targetBand:$("#speaking-band").value})});
        if(!response.ok)throw new Error("AI endpoint unavailable");const payload=await response.json();if(payload.reply)reply=payload.reply;
        if(payload.feedback)$("#speaking-feedback").innerHTML='<div class="card-heading"><div><span class="eyebrow muted">AI COACH FEEDBACK</span><h3>Nhận xét câu trả lời</h3></div><span class="pill pill-mint">AI connected</span></div><p>'+escapeHTML(payload.feedback)+'</p>';aiConnected=true;
      }catch(error){reply="AI server hiện chưa phản hồi. Bạn vẫn có thể luyện tiếp với câu hỏi và dàn ý có sẵn.";}
    }
    if(!aiConnected)$("#speaking-feedback").innerHTML='<div class="card-heading"><div><span class="eyebrow muted">PHẢN HỒI TỰ ĐỘNG CƠ BẢN</span><h3>Gợi ý cải thiện câu trả lời</h3></div><span class="pill pill-purple">Practice mode</span></div><div class="score-grid"><div><b>'+score.fluency+'</b><small>Độ dài / mạch ý*</small></div><div><b>'+score.lexical+'</b><small>Từ vựng chủ đề*</small></div><div><b>'+score.grammar+'</b><small>Dấu hiệu cấu trúc*</small></div><div><b>—</b><small>Phát âm</small></div></div><p>'+(score.count<25?"Hãy thêm lý do và ví dụ.":"Câu trả lời có độ dài tương đối tốt; hãy dùng ví dụ cụ thể và tránh lặp ý.")+' '+(score.linkers.length?"Từ nối đã dùng: "+score.linkers.join(", ")+".":"Có thể thêm however, for example hoặc as a result.")+' '+(score.topicWords.length?"Từ vựng chủ đề: "+score.topicWords.join(", ")+".":"Thử dùng cụm từ gợi ý bên trên.")+'</p><small>*Phân tích văn bản chỉ mang tính luyện tập, không phải điểm IELTS chính thức.</small>';
    $("#speaking-conversation").insertAdjacentHTML("beforeend",'<div class="coach-bubble"><strong>Voca</strong><p>'+escapeHTML(reply)+'</p></div>');$("#speaking-conversation").scrollTop=$("#speaking-conversation").scrollHeight;
    speakingIndex++;if(speakingIndex<speakingQuestions.length)askSpeakingQuestion();else finishSpeaking();
  }
  function finishSpeaking(){speakingActive=false;$("#coach-status").textContent="Buổi luyện tập đã hoàn thành";$("#speaking-conversation").insertAdjacentHTML("beforeend",'<div class="coach-bubble"><strong>Voca</strong><p>Practice complete! Hãy xem lại ghi chú và thử trả lời lại tự nhiên hơn nhé.</p></div>');state.sessions++;persist();renderStats();}
  function toggleSpeakingMic(){
    const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Recognition){showToast("Trình duyệt chưa hỗ trợ nhận diện giọng nói; bạn có thể nhập câu trả lời.");return;}
    if(speakingRecognition){speakingRecognition.stop();speakingRecognition=null;$("#speaking-mic").classList.remove("recording");return;}
    speakingRecognition=new Recognition();speakingRecognition.lang="en-US";speakingRecognition.interimResults=true;speakingRecognition.continuous=false;
    speakingRecognition.onresult=event=>{let transcript="";for(let i=0;i<event.results.length;i++)transcript+=event.results[i][0].transcript;$("#speaking-answer").value=transcript;$("#speaking-answer").dispatchEvent(new Event("input"));};
    speakingRecognition.onerror=()=>{showToast("Không nhận được giọng nói. Bạn có thể nhập câu trả lời.");$("#speaking-mic").classList.remove("recording");speakingRecognition=null;};
    speakingRecognition.onend=()=>{$("#speaking-mic").classList.remove("recording");speakingRecognition=null;};speakingRecognition.start();$("#speaking-mic").classList.add("recording");
  }

  function renderWritingVocabulary() {
    const topic = $("#writing-topic").value;
    const items = words.filter(word => word.topic === topic).slice(0, 12);
    $("#writing-vocab-list").innerHTML = items.map(word =>
      '<button type="button" class="collocation" data-writing-word="' + escapeHTML(word.word) + '">' +
      escapeHTML(word.word) + " · " + escapeHTML(word.vi) + "</button>"
    ).join("");
  }


  function currentLessons(){return (window.IELTS_LESSONS||{})[rlMockMode?rlMockKind:rlType]||[];}
  function renderLessonLibrary(){
    const lessons=currentLessons();$("#rl-library-title").textContent=rlMockKind==="reading"?"Reading mock tests":"Listening mock tests";$("#rl-count").textContent=lessons.length+" đề đầy đủ";
    $("#rl-lesson-list").innerHTML=lessons.map((l,i)=>'<button class="rl-lesson-item '+(l.id===rlCurrentId?"active":"")+'" data-lesson-id="'+l.id+'"><strong>'+String(i+1).padStart(2,"0")+". "+escapeHTML(l.title)+'</strong><small>'+escapeHTML(l.level)+" · "+escapeHTML(l.topic)+" · "+l.questions.length+" câu"+'</small></button>').join("");
    const lesson=lessons.find(x=>x.id===rlCurrentId)||lessons[0];if(lesson){rlCurrentId=lesson.id;renderLesson(lesson);}
  }
  function renderLesson(l){
    const listen=rlMockKind==="listening";
    const label=listen?"LISTENING":"READING";
    const passage=listen
      ? '<p class="rl-note">Audio sử dụng giọng đọc tiếng Anh của trình duyệt. Đây là bản đọc tự động, không phải file thu âm IELTS chính thức.</p><div class="rl-audio-tools"><button data-lesson-play>▶ Nghe toàn bộ bài</button><button data-lesson-stop>■ Dừng</button></div>'
      : '<div class="rl-passage">'+escapeHTML(l.text).replace(/\n/g,"<br>")+'</div>';
    $("#rl-workspace").innerHTML='<div class="rl-meta"><span class="rl-pill">'+label+'</span><span class="rl-pill">'+escapeHTML(l.level)+'</span><span class="rl-pill">'+escapeHTML(l.topic)+'</span></div><h2>'+escapeHTML(l.title)+'</h2><p class="rl-note">Đề luyện tập tự biên soạn · '+l.questions.length+' câu hỏi · Làm bài rồi kiểm tra đáp án</p>'+passage+'<div>'+l.questions.map((q,i)=>'<div class="rl-question"><strong>'+(i+1)+". "+escapeHTML(q.q)+'</strong><div class="rl-options">'+q.options.map((o,j)=>'<button class="rl-option" data-rl-q="'+i+'" data-rl-a="'+j+'">'+String.fromCharCode(65+j)+". "+escapeHTML(o)+'</button>').join("")+'</div></div>').join("")+'</div><button class="btn btn-primary" data-rl-check>Kiểm tra đáp án</button><div id="rl-result"></div><p class="rl-note">Đây là đề mô phỏng tự biên soạn, không phải đề thi IELTS chính thức.</p>';
  }
  function checkLesson(){
    const l=currentLessons().find(x=>x.id===rlCurrentId);if(!l)return;let score=0,answered=0;
    l.questions.forEach((q,i)=>{const chosen=$('[data-rl-q="'+i+'"].selected');const buttons=$('[data-rl-q="'+i+'"]');buttons.forEach((b,j)=>{b.disabled=true;if(j===q.answer)b.classList.add("correct");});if(chosen){answered++;if(Number(chosen.dataset.rlA)===q.answer)score++;else chosen.classList.add("wrong");}});
    $("#rl-result").innerHTML='<div class="rl-result"><strong>Điểm: '+score+'/'+l.questions.length+'</strong><br>Đã trả lời '+answered+'/'+l.questions.length+' câu.</div>';
  }

  let rlType="reading",rlCurrentId=null,rlTaskType=null,rlTypeTestId=null,rlMockMode=false,rlMockKind="reading";
  function currentLessons(){return (window.IELTS_LESSONS||{})[rlType]||[];}
  function currentTaskTypes(){return ((window.IELTS_TASK_TYPES||{})[rlType]||[]);}
  function renderTaskTypeLibrary(){
    const grid=$("#rl-type-grid"), intro=$("#rl-type-intro"), workspace=$("#rl-type-workspace"), mock=$("#rl-mock-area");
    $$(".rl-tab").forEach(x=>x.classList.toggle("active",x.dataset.lessonType===(rlMockMode?"mock":rlType)));
    if(rlMockMode){grid.hidden=true;intro.hidden=true;workspace.hidden=true;mock.hidden=false;renderLessonLibrary();return;}
    mock.hidden=true;grid.hidden=false;intro.hidden=false;workspace.hidden=!rlTaskType;
    const types=currentTaskTypes();
    $("#rl-type-grid").innerHTML=types.map((t,i)=>'<button class="rl-type-card '+(rlTaskType===t.id?'active':'')+'" data-task-type="'+t.id+'"><span class="rl-type-number">'+String(i+1).padStart(2,"0")+'</span><strong>'+escapeHTML(t.name)+'</strong><small>'+escapeHTML(t.desc)+'</small><span class="rl-type-arrow">Luyện dạng này ↗</span></button>').join("");
    if(rlTaskType){const t=types.find(x=>x.id===rlTaskType);if(t)renderTypeDrill(t);}
  }
  function currentFullTypeTests(){return (((window.IELTS_FULL_TYPE_TESTS||{})[rlType]||{})[rlTaskType]||[]);}
  function renderTypeDrill(t){
    const fullTests=currentFullTypeTests();
    if(fullTests.length){renderFullTypeTestLibrary(t,fullTests);return;}
    const isListen=rlType==="listening";
    const source=isListen?t.audio:t.passage;
    const media=isListen?'<p class="rl-note">Nghe bằng giọng đọc tự động của trình duyệt; có thể nghe lại.</p><div class="rl-audio-tools"><button data-type-play>▶ Nghe bài</button><button data-type-stop>■ Dừng</button></div>':'<div class="rl-passage">'+escapeHTML(source)+'</div>';
    const questions=t.items.map((q,i)=>'<div class="rl-question"><strong>'+(i+1)+'. '+escapeHTML(q.q)+'</strong>'+(q.options?'<div class="rl-options">'+q.options.map((o,j)=>'<button class="rl-option" data-type-q="'+i+'" data-type-a="'+j+'">'+String.fromCharCode(65+j)+'. '+escapeHTML(o)+'</button>').join("")+'</div>':'<input class="rl-text-answer" data-type-input="'+i+'" type="text" autocomplete="off" placeholder="Nhập câu trả lời...">')+'</div>').join("");
    $("#rl-type-workspace").innerHTML='<button class="rl-back" data-type-back>← Quay lại danh sách dạng bài</button><div class="rl-meta"><span class="rl-pill">'+(isListen?'LISTENING':'READING')+'</span><span class="rl-pill">BÀI MẪU</span></div><h2>'+escapeHTML(t.name)+'</h2><p class="rl-note">'+escapeHTML(t.desc)+'</p>'+media+'<div class="rl-drill-questions">'+questions+'</div><button class="btn btn-primary" data-type-check>Kiểm tra đáp án</button><div id="rl-type-result"></div><p class="rl-note">Bài tập mẫu tự biên soạn để luyện đúng kỹ năng của dạng câu hỏi này.</p>';
    $("#rl-type-workspace").hidden=false;
  }
  function renderFullTypeTestLibrary(type,tests){
    const selected=tests.find(x=>x.id===rlTypeTestId)||tests[0];rlTypeTestId=selected.id;
    const isListen=(selected.skill||rlType)==="listening";
    const list='<div class="rl-full-test-list">'+tests.map((x,i)=>'<button class="rl-lesson-item '+(x.id===selected.id?'active':'')+'" data-full-type-test="'+escapeHTML(x.id)+'"><strong>'+String(i+1).padStart(2,"0")+'. '+escapeHTML(x.title)+'</strong><small>'+escapeHTML(x.level)+' · '+x.items.length+' câu · '+x.minutes+' phút</small></button>').join("")+'</div>';
    const passages=(selected.passages||[]).map(p=>'<section class="rl-full-passage"><h3>'+escapeHTML(p.title)+'</h3><div class="rl-passage">'+escapeHTML(p.text).replace(/\n/g,"<br>")+'</div></section>').join("");
    const audio=isListen?'<p class="rl-note">Audio được đọc bằng giọng tổng hợp của trình duyệt, không phải bản thu âm IELTS chính thức.</p><div class="rl-audio-tools"><button data-full-type-play>▶ Nghe bài</button><button data-full-type-stop>■ Dừng</button></div>':'';
    const questions=selected.items.map((q,i)=>'<div class="rl-question"><strong>'+(i+1)+'. '+escapeHTML(q.q)+'</strong>'+(q.options?'<div class="rl-options">'+q.options.map((o,j)=>'<button class="rl-option" data-full-type-q="'+i+'" data-full-type-a="'+j+'">'+String.fromCharCode(65+j)+'. '+escapeHTML(o)+'</button>').join("")+'</div>':'<input class="rl-text-answer" data-full-type-input="'+i+'" type="text" autocomplete="off" placeholder="Nhập câu trả lời...">')+'</div>').join("");
    $("#rl-type-workspace").innerHTML='<button class="rl-back" data-type-back>← Quay lại danh sách dạng bài</button><div class="rl-meta"><span class="rl-pill">'+(isListen?'LISTENING':'READING')+'</span><span class="rl-pill">'+escapeHTML(selected.level)+'</span><span class="rl-pill">'+selected.items.length+' CÂU</span><span class="rl-pill">'+selected.minutes+' PHÚT</span></div><h2>'+escapeHTML(type.name)+'</h2><p class="rl-note">'+tests.length+' đề full-length trong thư viện này. Chọn đề để bắt đầu.</p>'+list+'<h2>'+escapeHTML(selected.title)+'</h2>'+audio+passages+'<h3>Questions 1–'+selected.items.length+'</h3><p class="rl-note">'+escapeHTML(selected.instructions||'Answer all questions using the information in the passage or recording.')+'</p><div class="rl-drill-questions">'+questions+'</div><button class="btn btn-primary" data-full-type-check>Chấm bài '+selected.items.length+' câu</button><div id="rl-full-type-result"></div><p class="rl-note">Đề luyện tập tự biên soạn theo phong cách IELTS; không phải đề thi chính thức.</p>';
    $("#rl-type-workspace").hidden=false;
  }
  function checkFullTypeTest(){
    const test=currentFullTypeTests().find(x=>x.id===rlTypeTestId);if(!test)return;let score=0,answered=0;
    test.items.forEach((q,i)=>{
      const chosen=$('[data-full-type-q="'+i+'"].selected'),input=$('[data-full-type-input="'+i+'"]');
      const buttons=$('[data-full-type-q="'+i+'"]');
      let value="";
      if(q.options){if(chosen){answered++;value=q.options[Number(chosen.dataset.fullTypeA)];}}
      else if(input){value=input.value.trim();if(value)answered++;input.disabled=true;}
      const norm=v=>String(v||"").toLowerCase().trim().replace(/[.,!?;:]/g,"").replace(/\s+/g," ");
      const acceptable=Array.isArray(q.acceptableAnswers)?q.acceptableAnswers:[q.answer];
      const correct=acceptable.some(a=>norm(a)===norm(value));
      if(correct)score++;
      buttons.forEach(b=>{b.disabled=true;if(q.options[Number(b.dataset.fullTypeA)]===q.answer)b.classList.add("correct");if(b.classList.contains("selected")&&!correct)b.classList.add("wrong");});
      if(input)input.classList.add(correct?"answer-correct":"answer-wrong");
    });
    const unanswered=test.items.length-answered;
    $("#rl-full-type-result").innerHTML='<div class="rl-result"><strong>Kết quả: '+score+'/'+test.items.length+' câu đúng</strong><br>Đã trả lời '+answered+'/'+test.items.length+' câu · Bỏ trống '+unanswered+' câu.<br><br>'+test.items.map((q,i)=>(i+1)+'. '+escapeHTML(q.answer)+' — '+escapeHTML(q.explanation||'')).join('<br>')+'</div>';
  }
  function checkTypeDrill(){
    const t=currentTaskTypes().find(x=>x.id===rlTaskType);if(!t)return;let score=0;
    t.items.forEach((q,i)=>{let val;if(q.options){const selected=$('[data-type-q="'+i+'"].selected');val=selected? q.options[Number(selected.dataset.typeA)]:"";}else{val=$('[data-type-input="'+i+'"]').value.trim();}
      const ok=String(val).toLowerCase().replace(/[.!?]/g,"").trim()===String(q.answer).toLowerCase().replace(/[.!?]/g,"").trim();if(ok)score++;
      const input=$('[data-type-input="'+i+'"]');if(input)input.classList.add(ok?"answer-correct":"answer-wrong");
      $$('[data-type-q="'+i+'"]').forEach((b,j)=>{b.disabled=true;if(q.options[j]===q.answer)b.classList.add("correct");if(b.classList.contains("selected")&&!ok)b.classList.add("wrong");});
    });
    $("#rl-type-result").innerHTML='<div class="rl-result"><strong>Kết quả: '+score+'/'+t.items.length+' câu đúng</strong><br>'+ (score===t.items.length?'Xuất sắc!': 'Xem đáp án được tô xanh và thử lại nhé.')+'</div>';
  }
  function renderLessonLibrary(){
    const lessons=currentLessons();$("#rl-library-title").textContent=rlType==="reading"?"Reading mock tests":"Listening mock tests";$("#rl-count").textContent=lessons.length+" đề";
    $("#rl-lesson-list").innerHTML=lessons.map((l,i)=>'<button class="rl-lesson-item '+(l.id===rlCurrentId?"active":"")+'" data-lesson-id="'+l.id+'"><strong>'+String(i+1).padStart(2,"0")+". "+escapeHTML(l.title)+'</strong><small>'+escapeHTML(l.level)+" · "+escapeHTML(l.topic)+" · "+l.questions.length+" câu"+'</small></button>').join("");
    const lesson=lessons.find(x=>x.id===rlCurrentId)||lessons[0];if(lesson){rlCurrentId=lesson.id;renderLesson(lesson);}
  }
  function renderLesson(l){
    const listen=rlType==="listening",label=listen?"LISTENING":"READING";
    const passage=listen?'<p class="rl-note">Audio sử dụng giọng đọc tiếng Anh của trình duyệt; không phải file thu âm IELTS chính thức.</p><div class="rl-audio-tools"><button data-lesson-play>▶ Nghe toàn bộ bài</button><button data-lesson-stop>■ Dừng</button></div>':'<div class="rl-passage">'+escapeHTML(l.text).replace(/\\n/g,"<br>")+'</div>';
    $("#rl-workspace").innerHTML='<div class="rl-meta"><span class="rl-pill">'+label+'</span><span class="rl-pill">'+escapeHTML(l.level)+'</span><span class="rl-pill">'+escapeHTML(l.topic)+'</span></div><h2>'+escapeHTML(l.title)+'</h2><p class="rl-note">Đề luyện tập tự biên soạn · '+l.questions.length+' câu hỏi · Làm bài rồi kiểm tra đáp án</p>'+passage+'<div>'+l.questions.map((q,i)=>'<div class="rl-question"><strong>'+(i+1)+". "+escapeHTML(q.q)+'</strong><div class="rl-options">'+q.options.map((o,j)=>'<button class="rl-option" data-rl-q="'+i+'" data-rl-a="'+j+'">'+String.fromCharCode(65+j)+". "+escapeHTML(o)+'</button>').join("")+'</div></div>').join("")+'</div><button class="btn btn-primary" data-rl-check>Kiểm tra đáp án</button><div id="rl-result"></div><p class="rl-note">Đây là đề mô phỏng tự biên soạn, không phải đề thi IELTS chính thức.</p>';
  }
  function checkLesson(){
    const l=currentLessons().find(x=>x.id===rlCurrentId);if(!l)return;let score=0,answered=0;
    l.questions.forEach((q,i)=>{const chosen=$('[data-rl-q="'+i+'"].selected'),buttons=$$('[data-rl-q="'+i+'"]');buttons.forEach((b,j)=>{b.disabled=true;if(j===q.answer)b.classList.add("correct");});if(chosen){answered++;if(Number(chosen.dataset.rlA)===q.answer)score++;else chosen.classList.add("wrong");}});
    $("#rl-result").innerHTML='<div class="rl-result"><strong>Điểm: '+score+'/'+l.questions.length+'</strong><br>Đã trả lời '+answered+'/'+l.questions.length+' câu.</div>';
  }

  function initEvents() {
    document.addEventListener("click", event => {
      const buddy = event.target.closest("[data-buddy]");
      if (buddy) {
        const area = buddy.dataset.buddy;
        if (area === "reading") {
          $("#topic-filter").value = "all";
          $("#dictionary-search").value = "";
          navigate("dictionary");
        } else if (area === "listening") {
          navigate("games");
          openGame("listening");
        } else if (area === "speaking") {
          navigate("speaking");
        } else if (area === "writing") {
          navigate("writing");
        }
        return;
      }
      const tab=event.target.closest("[data-lesson-type]");if(tab){if(tab.dataset.lessonType==="mock"){rlMockMode=true;rlMockKind=rlType;}else{rlMockMode=false;rlType=tab.dataset.lessonType;}rlCurrentId=null;rlTaskType=null;rlTypeTestId=null;$$("[data-lesson-type]").forEach(x=>x.classList.toggle("active",x===tab));renderTaskTypeLibrary();return;}
      const typeCard=event.target.closest("[data-task-type]");if(typeCard){rlTaskType=typeCard.dataset.taskType;rlTypeTestId=null;renderTaskTypeLibrary();$("#rl-type-workspace").scrollIntoView({behavior:"smooth",block:"start"});return;}
      if(event.target.closest("[data-type-back]")){rlTaskType=null;$("#rl-type-workspace").hidden=true;renderTaskTypeLibrary();return;}
      if(event.target.closest("[data-type-check]")){checkTypeDrill();return;}
      const fullTypeTest=event.target.closest("[data-full-type-test]");if(fullTypeTest){rlTypeTestId=fullTypeTest.dataset.fullTypeTest;const t=currentTaskTypes().find(x=>x.id===rlTaskType);if(t)renderTypeDrill(t);return;}
      if(event.target.closest("[data-full-type-check]")){checkFullTypeTest();return;}
      if(event.target.closest("[data-full-type-play]")){const test=currentFullTypeTests().find(x=>x.id===rlTypeTestId);if(test)speak(test.audio||test.audioScript||"");return;}
      if(event.target.closest("[data-full-type-stop]")){if("speechSynthesis" in window)window.speechSynthesis.cancel();return;}
      const fullTypeAnswer=event.target.closest(".rl-option[data-full-type-q]");if(fullTypeAnswer&&!fullTypeAnswer.disabled){$$("[data-full-type-q=\""+fullTypeAnswer.dataset.fullTypeQ+"\"]").forEach(x=>x.classList.remove("selected"));fullTypeAnswer.classList.add("selected");return;}
      if(event.target.closest("[data-type-play]")){const t=currentTaskTypes().find(x=>x.id===rlTaskType);if(t)speak(t.audio);return;}
      if(event.target.closest("[data-type-stop]")){if("speechSynthesis" in window)window.speechSynthesis.cancel();return;}
      const typeAnswer=event.target.closest(".rl-option[data-type-q]");if(typeAnswer&&!typeAnswer.disabled){$$("[data-type-q=\""+typeAnswer.dataset.typeQ+"\"]").forEach(x=>x.classList.remove("selected"));typeAnswer.classList.add("selected");return;}
      const lessonButton=event.target.closest("[data-lesson-id]");if(lessonButton){rlCurrentId=lessonButton.dataset.lessonId;renderLessonLibrary();return;}
      if(event.target.closest("[data-rl-check]")){checkLesson();return;}
      if(event.target.closest("[data-lesson-play]")){const l=currentLessons().find(x=>x.id===rlCurrentId);if(l)speak(l.text);return;}
      if(event.target.closest("[data-lesson-stop]")){if("speechSynthesis" in window)window.speechSynthesis.cancel();return;}
      const answer=event.target.closest(".rl-option");if(answer&&!answer.disabled){$$("[data-rl-q=\""+answer.dataset.rlQ+"\"]").forEach(x=>x.classList.remove("selected"));answer.classList.add("selected");return;}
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


    $("#writing-topic").addEventListener("change", renderWritingVocabulary);
    $("#writing-vocab").addEventListener("click", renderWritingVocabulary);
    $("#writing-draft").addEventListener("input", () => {
      const count = $("#writing-draft").value.trim().split(/\s+/).filter(Boolean).length;
      $("#writing-count").textContent = count + " words";
    });
    document.addEventListener("click", event => {
      const item = event.target.closest("[data-writing-word]");
      if (!item) return;
      const draft = $("#writing-draft");
      draft.value += (draft.value && !/\s$/.test(draft.value) ? " " : "") + item.dataset.writingWord;
      draft.dispatchEvent(new Event("input"));
    });
    ["speaking-start","speaking-send","speaking-mic"].forEach(id => $("#"+id).addEventListener("click", id === "speaking-start" ? startSpeaking : id === "speaking-send" ? submitSpeakingAnswer : toggleSpeakingMic));
    $("#speaking-answer").addEventListener("input", () => { const count = $("#speaking-answer").value.trim().split(/\s+/).filter(Boolean).length; $("#speaking-word-count").textContent = count + " words"; $("#speaking-send").disabled = !$("#speaking-answer").value.trim() || !speakingActive; });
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
      const buddyCard = event.target.closest && event.target.closest("[data-buddy]");
      if (buddyCard && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        buddyCard.click();
        return;
      }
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
      if (["home", "dictionary", "practice", "reading-listening", "games", "speaking", "writing", "saved", "progress"].includes(view)) navigate(view);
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
    if (["dictionary", "practice", "reading-listening", "games", "saved", "progress"].includes(initialView)) navigate(initialView);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
