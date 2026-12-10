const SAMPLE_TEXT = `# Unit 1: My New School
calculator (n) /ˈkælkjuleɪtə/: máy tính cầm tay
compass (n) /ˈkʌmpəs/: com-pa
pencil sharpener (n): gọt bút chì
pencil case (n): hộp bút
rubber (n): cục tẩy / gôm
school bag (n): cặp sách
uniform (n): đồng phục
notebook (n): cuốn vở ghi / vở
dictionary (n): từ điển
science (n): môn khoa học
history (n): môn lịch sử
geography (n): môn địa lý
library (n): thư viện
playground (n): sân chơi`;

const SAMPLE_TEXT_2 = `# Unit 2: My House
town house (n) /ˈtaʊn haʊs/: nhà phố
country house (n) /ˌkʌntri ˈhaʊs/: nhà ở vùng quê
flat (n) /flæt/: căn hộ
villa (n): biệt thự
living room (n): phòng khách
bedroom (n): phòng ngủ
kitchen (n): phòng bếp
cupboard (n) /ˈkʌbəd/: tủ đựng bát đĩa
wardrobe (n) /ˈwɔːdrəʊb/: tủ quần áo
dishwasher (n) /ˈdɪʃwɒʃə/: máy rửa bát
fridge (n): tủ lạnh`;

const ACTIVITIES = [
  { id: 1, label: "1. Nhìn từ → Chọn nghĩa A B C D" },
  { id: 2, label: "2. Nhìn nghĩa → Chọn từ A B C D" },
  { id: 3, label: "3. Nghe từ → Chọn nghĩa A B C D" },
  { id: 4, label: "4. Nhìn từ, cho nghĩa → Chọn Đúng / Sai" },
  { id: 5, label: "5. Nghe từ, cho nghĩa → Chọn Đúng / Sai" },
  { id: 6, label: "6. Nhìn từ → Nói nghĩa (GV chấm Đúng / Sai)" },
  { id: 7, label: "7. Nhìn từ → Bấm nghĩa (chấp nhận đồng nghĩa)" },
  { id: 8, label: "8. Nhìn nghĩa → Bấm từ" },
  { id: 9, label: "9. Nghe từ → Chọn nghĩa A B C D" },
  { id: 10, label: "10. Nghe từ → Bấm nghĩa (chấp nhận đồng nghĩa)" }
];

const STORAGE_SETS_KEY = "vm_vocab_sets_v1";
const STORAGE_SCORES_KEY = "vm_vocab_scores_v1";
const STORAGE_SB_KEY = "vm_supabase_cfg_v1";
const STORAGE_PIN_KEY = "vm_teacher_pin_v1";
const SESSION_UNLOCK_KEY = "vm_teacher_unlocked_v1";

let isStudentLinkMode = false;

let state = {
  sets: [],
  selectedSetIds: [],
  activeTopic: "__ALL__",
  studentPage: "topic", // "topic" | "mode" | "practice-menu" | "stage"
  returnPageFromStage: "mode", // "mode" | "practice-menu"
  scores: [],
  sb: { url: "", key: "" },
  session: null
};

function getTeacherPin() {
  return localStorage.getItem(STORAGE_PIN_KEY) || "1234";
}

function isTeacherUnlocked() {
  if (isStudentLinkMode) return false;
  return sessionStorage.getItem(SESSION_UNLOCK_KEY) === "1";
}

function applyRoleVisibility() {
  const unlocked = isTeacherUnlocked();
  document.querySelectorAll(".teacher-only-nav").forEach(el => {
    el.classList.toggle("locked", !unlocked);
  });

  const unlockBtn = document.getElementById("btn-teacher-unlock");
  const lockBtn = document.getElementById("btn-teacher-lock");
  if (isStudentLinkMode) {
    unlockBtn.classList.add("hidden");
    lockBtn.classList.add("hidden");
    document.getElementById("multi-set-box").classList.add("hidden");
    const sets = getSelectedSets();
    const banner = document.getElementById("student-active-set-banner");
    if (sets.length && banner) {
      const totalWords = sets.reduce((sum, s) => sum + s.items.length, 0);
      banner.textContent = `Bài ôn tập: ${sets.map(s => s.title).join(" + ")} (${totalWords} từ)`;
      banner.classList.remove("hidden");
    }
  } else {
    unlockBtn.classList.toggle("hidden", unlocked);
    lockBtn.classList.toggle("hidden", !unlocked);
  }

  if (!unlocked) {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.querySelector('.tab-btn[data-tab="student"]').classList.add("active");
    document.getElementById("view-student").classList.add("active");
  }
}

function normalizeText(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSynonyms(rawMeaning) {
  return rawMeaning
    .split(/[\/;,]/)
    .map(s => s.trim())
    .filter(Boolean);
}

function parseVocabularyText(rawText) {
  const lines = (rawText || "").split(/\r?\n/);
  let currentTopic = "General Vocabulary";
  const items = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#") || /^unit\s+\d+/i.test(line)) {
      const cleanHeader = line.replace(/^#+\s*/, "").trim();
      const unitMatch = cleanHeader.match(/^(unit\s+\d+\s*:[^\-–—]+)/i);
      currentTopic = unitMatch ? unitMatch[1].trim() : cleanHeader;
      continue;
    }
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const left = line.slice(0, colonIdx).trim();
    const right = line.slice(colonIdx + 1).trim();
    if (!left || !right) continue;

    let ipa = "";
    const ipaMatch = left.match(/\/([^/]+)\//);
    if (ipaMatch) {
      ipa = `/${ipaMatch[1].trim()}/`;
    }
    const withoutIpa = left.replace(/\/[^/]+\//g, "").trim();

    let pos = "";
    const posMatch = withoutIpa.match(/\(([^)]+)\)\s*$/);
    if (posMatch) {
      pos = posMatch[1].trim();
    }
    const word = withoutIpa.replace(/\([^)]+\)\s*$/g, "").trim();

    const synonyms = splitSynonyms(right);
    items.push({
      topic: currentTopic,
      word,
      pos,
      ipa,
      meaning: right,
      synonyms
    });
  }
  return items;
}

function speakWord(word) {
  if (!("speechSynthesis" in window) || !word) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(word);
  utter.lang = "en-US";
  utter.rate = 0.95;
  window.speechSynthesis.speak(utter);
}


/* Web Audio API Sound Effects & Score Pop Animations */
let audioCtx = null;

function getAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playCorrectSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [659.25, 880, 1174.66]; // E5 -> A5 -> D6 crisp tick-chime
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.065);
    gain.gain.setValueAtTime(0.001, now + idx * 0.065);
    gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.065 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.065);
    osc.stop(now + idx * 0.065 + 0.24);
  });
}

function playWrongSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [240, 185];
  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now + idx * 0.11);
    gain.gain.setValueAtTime(0.001, now + idx * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.17, now + idx * 0.11 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.11);
    osc.stop(now + idx * 0.11 + 0.26);
  });
}

function playFanfareSound() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.08);
    gain.gain.setValueAtTime(0.001, now + idx * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.08 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.08);
    osc.stop(now + idx * 0.08 + 0.48);
  });
}

function triggerScorePop(points = 1) {
  const badge = document.createElement("div");
  badge.className = "score-pop-badge";
  badge.textContent = `+${points} điểm ✨`;
  document.body.appendChild(badge);
  setTimeout(() => badge.remove(), 1100);

  const scoreEl = document.getElementById("live-score-val");
  if (scoreEl) {
    scoreEl.textContent = String(state.session ? state.session.score : "");
    scoreEl.classList.remove("bump");
    void scoreEl.offsetWidth;
    scoreEl.classList.add("bump");
  }
}

function handleAnswerOutcome(isCorrect) {
  if (isCorrect) {
    playCorrectSound();
    triggerScorePop(1);
  } else {
    playWrongSound();
  }
}

function launchCelebrationConfetti() {
  const colors = ["#f472b6", "#c084fc", "#8b5cf6", "#ec4899", "#fb7185", "#a78bfa"];
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.5}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2900);
  }
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadInitialData() {
  const savedSb = localStorage.getItem(STORAGE_SB_KEY);
  if (savedSb) {
    try { state.sb = JSON.parse(savedSb); } catch (_) {}
  }
  document.getElementById("sb-url").value = state.sb.url || "";
  document.getElementById("sb-key").value = state.sb.key || "";

  const savedSets = localStorage.getItem(STORAGE_SETS_KEY);
  if (savedSets) {
    try { state.sets = JSON.parse(savedSets); } catch (_) {}
  }

  if (!state.sets.length) {
    state.sets = [
      {
        id: "ta6-unit1",
        title: "Tiếng Anh 6 - Unit 1: My New School",
        rawText: SAMPLE_TEXT,
        items: parseVocabularyText(SAMPLE_TEXT)
      },
      {
        id: "ta6-unit2",
        title: "Tiếng Anh 6 - Unit 2: My House",
        rawText: SAMPLE_TEXT_2,
        items: parseVocabularyText(SAMPLE_TEXT_2)
      }
    ];
    localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(state.sets));
  }

  const savedScores = localStorage.getItem(STORAGE_SCORES_KEY);
  if (savedScores) {
    try { state.scores = JSON.parse(savedScores); } catch (_) {}
  }

  const urlParamsCheck = new URLSearchParams(window.location.search);
  if (
    urlParamsCheck.get("mode") === "student" ||
    urlParamsCheck.has("set") ||
    urlParamsCheck.has("sets") ||
    (window.location.hash && window.location.hash.startsWith("#data="))
  ) {
    isStudentLinkMode = true;
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  }

  if (window.location.hash && window.location.hash.startsWith("#data=")) {
    try {
      const b64 = decodeURIComponent(window.location.hash.slice(6));
      const jsonStr = decodeURIComponent(escape(atob(b64)));
      const parsed = JSON.parse(jsonStr);
      const listToLoad = Array.isArray(parsed) ? parsed : [parsed];
      const loadedIds = [];
      listToLoad.forEach(sharedSet => {
        if (sharedSet && sharedSet.items && sharedSet.items.length) {
          const existingIdx = state.sets.findIndex(s => s.id === sharedSet.id);
          if (existingIdx >= 0) state.sets[existingIdx] = sharedSet;
          else state.sets.unshift(sharedSet);
          loadedIds.push(sharedSet.id);
        }
      });
      if (loadedIds.length) {
        state.selectedSetIds = loadedIds;
        localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(state.sets));
      }
    } catch (e) {
      console.warn("Không đọc được dữ liệu từ link chia sẻ:", e);
    }
  }

  const querySet = urlParamsCheck.get("set");
  const querySets = urlParamsCheck.get("sets");
  const requestedIds = querySets
    ? querySets.split(",").map(x => x.trim()).filter(Boolean)
    : querySet
      ? [querySet.trim()]
      : [];

  if (requestedIds.length) {
    state.selectedSetIds = requestedIds;
    if (state.sb.url && state.sb.key) {
      requestedIds.forEach(id => fetchSetFromSupabase(id));
    }
  }

  if (!state.selectedSetIds.length && state.sets.length) {
    state.selectedSetIds = [state.sets[0].id];
  }
}

async function fetchSetFromSupabase(setId) {
  try {
    const res = await fetch(
      `${state.sb.url}/rest/v1/vocab_sets?id=eq.${encodeURIComponent(setId)}&select=*`,
      {
        headers: {
          apikey: state.sb.key,
          Authorization: `Bearer ${state.sb.key}`
        }
      }
    );
    if (!res.ok) return;
    const rows = await res.json();
    if (rows && rows[0]) {
      const row = rows[0];
      const items = Array.isArray(row.items) ? row.items : parseVocabularyText(row.raw_text || "");
      const loadedSet = { id: row.id, title: row.title, rawText: row.raw_text || "", items };
      const idx = state.sets.findIndex(s => s.id === loadedSet.id);
      if (idx >= 0) state.sets[idx] = loadedSet;
      else state.sets.unshift(loadedSet);
      localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(state.sets));
      renderSetAndTopicCards();
      applyRoleVisibility();
    }
  } catch (err) {
    console.warn("Lỗi tải bộ từ từ Supabase:", err);
  }
}

async function saveSetToSupabase(setObj) {
  if (!state.sb.url || !state.sb.key) return { ok: false, error: "Chưa cấu hình Supabase" };
  try {
    const res = await fetch(`${state.sb.url}/rest/v1/vocab_sets?on_conflict=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: state.sb.key,
        Authorization: `Bearer ${state.sb.key}`,
        Prefer: "resolution=merge-duplicates,return=representation"
      },
      body: JSON.stringify({
        id: setObj.id,
        title: setObj.title,
        raw_text: setObj.rawText,
        items: setObj.items
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, error: `HTTP ${res.status} - ${errText}` };
    }
    return { ok: true };
  } catch (err) {
    console.warn("Lỗi lưu bộ từ lên Supabase:", err);
    return { ok: false, error: err.message || "Lỗi mạng" };
  }
}

async function fetchAllSetsFromSupabase() {
  if (!state.sb.url || !state.sb.key) return;
  try {
    const res = await fetch(`${state.sb.url}/rest/v1/vocab_sets?select=*&order=updated_at.desc`, {
      headers: {
        apikey: state.sb.key,
        Authorization: `Bearer ${state.sb.key}`
      }
    });
    if (!res.ok) return;
    const rows = await res.json();
    if (!Array.isArray(rows)) return;
    rows.forEach(row => {
      const items = Array.isArray(row.items) && row.items.length
        ? row.items
        : parseVocabularyText(row.raw_text || "");
      const loadedSet = {
        id: row.id,
        title: row.title || row.id,
        rawText: row.raw_text || "",
        items
      };
      const idx = state.sets.findIndex(s => s.id === loadedSet.id);
      if (idx >= 0) state.sets[idx] = loadedSet;
      else state.sets.push(loadedSet);
    });
    localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(state.sets));
    renderSetAndTopicCards();
    renderSavedSetsManager();
  } catch (err) {
    console.warn("Lỗi tải danh sách bộ từ từ Supabase:", err);
  }
}

async function saveScoreRecord(record) {
  state.scores.unshift(record);
  localStorage.setItem(STORAGE_SCORES_KEY, JSON.stringify(state.scores));
  renderGradebook();

  if (state.sb.url && state.sb.key) {
    try {
      await fetch(`${state.sb.url}/rest/v1/vocab_results`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: state.sb.key,
          Authorization: `Bearer ${state.sb.key}`
        },
        body: JSON.stringify({
          student_name: record.studentName,
          student_class: record.studentClass,
          set_title: record.setTitle,
          topic: record.topic,
          activity_name: record.activityName,
          score: record.score,
          total: record.total,
          created_at: record.createdAt
        })
      });
    } catch (err) {
      console.warn("Lỗi gửi điểm lên Supabase:", err);
    }
  }
}

async function fetchScoresFromSupabase() {
  if (!state.sb.url || !state.sb.key) {
    renderGradebook();
    return;
  }
  try {
    const res = await fetch(
      `${state.sb.url}/rest/v1/vocab_results?select=*&order=created_at.desc&limit=200`,
      {
        headers: {
          apikey: state.sb.key,
          Authorization: `Bearer ${state.sb.key}`
        }
      }
    );
    if (!res.ok) return;
    const rows = await res.json();
    if (Array.isArray(rows)) {
      state.scores = rows.map(r => ({
        createdAt: r.created_at || new Date().toISOString(),
        studentName: r.student_name || "",
        studentClass: r.student_class || "",
        setTitle: r.set_title || "",
        topic: r.topic || "",
        activityName: r.activity_name || "",
        score: r.score ?? 0,
        total: r.total ?? 0
      }));
      localStorage.setItem(STORAGE_SCORES_KEY, JSON.stringify(state.scores));
      renderGradebook();
    }
  } catch (err) {
    console.warn("Lỗi tải bảng điểm:", err);
  }
}

function getSelectedSets() {
  const matched = state.sets.filter(s => state.selectedSetIds.includes(s.id));
  if (matched.length) return matched;
  return state.sets.length ? [state.sets[0]] : [];
}

function getCombinedSelectedWords() {
  const selectedSets = getSelectedSets();
  const all = [];
  selectedSets.forEach(s => {
    (s.items || []).forEach(item => {
      all.push({ ...item, setTitle: s.title });
    });
  });
  return all;
}

function getFilteredWords() {
  const all = getCombinedSelectedWords();
  if (state.activeTopic === "__ALL__") return all;
  return all.filter(item => item.topic === state.activeTopic);
}

function setStudentPage(pageName) {
  clearActiveTimer();
  state.studentPage = pageName;
  document.getElementById("page-select-topic").classList.toggle("hidden", pageName !== "topic");
  document.getElementById("page-select-mode").classList.toggle("hidden", pageName !== "mode");
  document.getElementById("page-practice-menu").classList.toggle("hidden", pageName !== "practice-menu");
  document.getElementById("stage-area").classList.toggle("hidden", pageName !== "stage");

  const bc = document.getElementById("student-breadcrumb");
  if (pageName === "topic") {
    bc.classList.add("hidden");
  } else {
    bc.classList.remove("hidden");
    const topicLabel = state.activeTopic === "__ALL__" ? "Tổng hợp tất cả chủ đề" : state.activeTopic;
    const modeLabel = pageName === "mode"
      ? "Chọn chế độ (Học / Luyện)"
      : pageName === "practice-menu"
        ? "Luyện tập → Chọn hoạt động"
        : "Đang thực hành";
    bc.innerHTML = `
      <span class="breadcrumb-step">Chủ đề: ${escapeHtml(topicLabel)}</span>
      <span>›</span>
      <span class="breadcrumb-step current">${escapeHtml(modeLabel)}</span>
    `;
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openTopicModePage(topicName) {
  state.activeTopic = topicName;
  const words = getFilteredWords();
  const sets = getSelectedSets();
  document.getElementById("selected-topic-title").textContent =
    topicName === "__ALL__" ? "Tổng hợp tất cả chủ đề" : topicName;
  document.getElementById("mode-page-summary").textContent =
    `${sets.length} bộ từ • ${words.length} từ`;
  setStudentPage("mode");
}

function renderSetAndTopicCards() {
  const box = document.getElementById("set-checkbox-list");
  box.innerHTML = "";
  state.sets.forEach(s => {
    const checked = state.selectedSetIds.includes(s.id);
    const label = document.createElement("label");
    label.className = "set-check-item";
    label.innerHTML = `
      <input type="checkbox" value="${escapeHtml(s.id)}" ${checked ? "checked" : ""} />
      <span>${escapeHtml(s.title)} (${s.items.length})</span>
    `;
    const cb = label.querySelector("input");
    cb.addEventListener("change", () => {
      if (cb.checked) {
        if (!state.selectedSetIds.includes(s.id)) state.selectedSetIds.push(s.id);
      } else {
        state.selectedSetIds = state.selectedSetIds.filter(id => id !== s.id);
      }
      renderTopicCardsOnly();
    });
    box.appendChild(label);
  });

  renderTopicCardsOnly();

  const actList = document.getElementById("activities-list");
  actList.innerHTML = "";
  ACTIVITIES.forEach(act => {
    const btn = document.createElement("button");
    btn.className = "act-btn";
    btn.textContent = act.label;
    btn.addEventListener("click", () => {
      state.returnPageFromStage = "practice-menu";
      startPracticeActivity(act.id, act.label);
    });
    actList.appendChild(btn);
  });
}

function renderTopicCardsOnly() {
  const combined = getCombinedSelectedWords();
  document.getElementById("total-selected-words-badge").textContent = `${combined.length} từ`;

  const grid = document.getElementById("topic-cards-list");
  grid.innerHTML = "";

  if (!combined.length) {
    grid.innerHTML = `<p class="hint">Vui lòng chọn ít nhất 1 bộ từ vựng để xem danh sách chủ đề.</p>`;
    return;
  }

  const allCard = document.createElement("button");
  allCard.type = "button";
  allCard.className = "topic-card-btn";
  allCard.innerHTML = `
    <span class="topic-card-title">Trộn toàn bộ chủ đề (Ôn tổng hợp)</span>
    <span class="topic-card-meta"><span>${combined.length} từ vựng</span><span>Mở trang →</span></span>
  `;
  allCard.addEventListener("click", () => openTopicModePage("__ALL__"));
  grid.appendChild(allCard);

  const topics = [...new Set(combined.map(i => i.topic))];
  topics.forEach(t => {
    const count = combined.filter(i => i.topic === t).length;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "topic-card-btn";
    card.innerHTML = `
      <span class="topic-card-title">${escapeHtml(t)}</span>
      <span class="topic-card-meta"><span>${count} từ vựng</span><span>Mở trang →</span></span>
    `;
    card.addEventListener("click", () => openTopicModePage(t));
    grid.appendChild(card);
  });
}

function checkMeaningAnswer(userInput, item) {
  const normUser = normalizeText(userInput);
  if (!normUser) return false;
  return item.synonyms.some(syn => {
    const normSyn = normalizeText(syn);
    return normUser === normSyn || (normSyn.length >= 4 && normUser.includes(normSyn));
  });
}

function checkEnglishAnswer(userInput, item) {
  const normUser = normalizeText(userInput);
  if (!normUser) return false;
  const variants = item.word.split("/").map(w => normalizeText(w)).filter(Boolean);
  return variants.includes(normUser);
}

function startPracticeActivity(actId, actLabel) {
  const words = getFilteredWords();
  if (!words.length) {
    alert("Chủ đề này chưa có từ vựng nào.");
    return;
  }
  const queue = shuffle(words);
  state.session = {
    type: "practice",
    actId,
    actLabel,
    queue,
    index: 0,
    score: 0,
    answered: false
  };
  setStudentPage("stage");
  renderPracticeQuestion();
}

function renderPracticeQuestion() {
  const stage = document.getElementById("stage-area");
  const s = state.session;
  const total = s.queue.length;

  if (s.index >= total) {
    finishSession(s.actLabel, s.score, total);
    return;
  }

  s.answered = false;
  const item = s.queue[s.index];
  const allWords = getFilteredWords();
  const pct = Math.round((s.index / total) * 100);

  let promptHtml = "";
  let bodyHtml = "";
  const speakBtn = `<button type="button" class="btn btn-secondary" id="btn-speak">Nghe phát âm</button>`;

  if (s.actId === 1) {
    promptHtml = `<div class="word-display">${item.word}</div><div class="ipa-display">${item.pos ? `(${item.pos}) ` : ""}${item.ipa}</div>`;
    const distractors = shuffle(allWords.filter(w => w.meaning !== item.meaning)).slice(0, 3);
    const choices = shuffle([item, ...distractors]);
    bodyHtml = `<div class="options-grid">${choices.map((c, idx) =>
      `<button class="option-btn" data-ans="${encodeURIComponent(c.meaning)}"><b>${["A","B","C","D"][idx]}.</b> ${c.meaning}</button>`
    ).join("")}</div>`;
  } else if (s.actId === 2) {
    promptHtml = `<div class="meaning-display">${item.meaning}</div>`;
    const distractors = shuffle(allWords.filter(w => w.word !== item.word)).slice(0, 3);
    const choices = shuffle([item, ...distractors]);
    bodyHtml = `<div class="options-grid">${choices.map((c, idx) =>
      `<button class="option-btn" data-ans="${encodeURIComponent(c.word)}"><b>${["A","B","C","D"][idx]}.</b> ${c.word}</button>`
    ).join("")}</div>`;
  } else if (s.actId === 3) {
    promptHtml = `<div class="ipa-display">Nghe và chọn nghĩa đúng</div><div style="margin-top:10px">${speakBtn}</div>`;
    const distractors = shuffle(allWords.filter(w => w.meaning !== item.meaning)).slice(0, 3);
    const choices = shuffle([item, ...distractors]);
    bodyHtml = `<div class="options-grid">${choices.map((c, idx) =>
      `<button class="option-btn" data-ans="${encodeURIComponent(c.meaning)}"><b>${["A","B","C","D"][idx]}.</b> ${c.meaning}</button>`
    ).join("")}</div>`;
    setTimeout(() => speakWord(item.word), 150);
  } else if (s.actId === 4) {
    const isTrue = Math.random() < 0.5;
    const other = shuffle(allWords.filter(w => w.meaning !== item.meaning))[0] || item;
    const shownMeaning = isTrue ? item.meaning : other.meaning;
    s.currentExpectedBool = isTrue;
    promptHtml = `<div class="word-display">${item.word}</div><div class="ipa-display">${item.ipa}</div><div class="meaning-display">Nghĩa: ${shownMeaning}</div>`;
    bodyHtml = `<div class="btn-row"><button class="btn btn-success" data-tf="true">ĐÚNG</button><button class="btn btn-danger" data-tf="false">SAI</button></div>`;
  } else if (s.actId === 5) {
    const isTrue = Math.random() < 0.5;
    const other = shuffle(allWords.filter(w => w.meaning !== item.meaning))[0] || item;
    const shownMeaning = isTrue ? item.meaning : other.meaning;
    s.currentExpectedBool = isTrue;
    promptHtml = `<div class="ipa-display">Nghe từ và kiểm tra nghĩa</div><div style="margin:10px 0">${speakBtn}</div><div class="meaning-display">Nghĩa gợi ý: ${shownMeaning}</div>`;
    bodyHtml = `<div class="btn-row"><button class="btn btn-success" data-tf="true">ĐÚNG</button><button class="btn btn-danger" data-tf="false">SAI</button></div>`;
    setTimeout(() => speakWord(item.word), 150);
  } else if (s.actId === 6) {
    promptHtml = `<div class="word-display">${item.word}</div><div class="ipa-display">${item.ipa}</div><div id="teacher-key" class="meaning-display hidden">Đáp án: ${item.meaning}</div>`;
    bodyHtml = `<div class="btn-row"><button class="btn btn-outline" id="btn-show-key">Hiện đáp án cho GV</button><button class="btn btn-success" id="btn-gv-ok">GV chấm: ĐÚNG</button><button class="btn btn-danger" id="btn-gv-bad">GV chấm: SAI</button></div>`;
  } else if (s.actId === 7) {
    promptHtml = `<div class="word-display">${item.word}</div><div class="ipa-display">${item.pos ? `(${item.pos}) ` : ""}${item.ipa}</div>`;
    bodyHtml = `<div class="field"><label>Bấm nghĩa tiếng Việt (chấp nhận từ đồng nghĩa):</label><input id="text-ans" type="text" autocomplete="off" /></div><button class="btn btn-primary" id="btn-submit-text">Kiểm tra</button>`;
  } else if (s.actId === 8) {
    promptHtml = `<div class="meaning-display">${item.meaning}</div>`;
    bodyHtml = `<div class="field"><label>Bấm từ tiếng Anh:</label><input id="text-ans" type="text" autocomplete="off" /></div><button class="btn btn-primary" id="btn-submit-text">Kiểm tra</button>`;
  } else if (s.actId === 9) {
    promptHtml = `<div class="ipa-display">Nghe từ và chọn nghĩa A B C D</div><div style="margin-top:10px">${speakBtn}</div>`;
    const distractors = shuffle(allWords.filter(w => w.meaning !== item.meaning)).slice(0, 3);
    const choices = shuffle([item, ...distractors]);
    bodyHtml = `<div class="options-grid">${choices.map((c, idx) =>
      `<button class="option-btn" data-ans="${encodeURIComponent(c.meaning)}"><b>${["A","B","C","D"][idx]}.</b> ${c.meaning}</button>`
    ).join("")}</div>`;
    setTimeout(() => speakWord(item.word), 150);
  } else if (s.actId === 10) {
    promptHtml = `<div class="ipa-display">Nghe từ và bấm nghĩa tiếng Việt</div><div style="margin:10px 0">${speakBtn}</div>`;
    bodyHtml = `<div class="field"><label>Bấm nghĩa tiếng Việt (chấp nhận từ đồng nghĩa):</label><input id="text-ans" type="text" autocomplete="off" /></div><button class="btn btn-primary" id="btn-submit-text">Kiểm tra</button>`;
    setTimeout(() => speakWord(item.word), 150);
  }

  stage.innerHTML = `
    <div class="page-top-actions" style="margin-bottom:12px">
      <button type="button" class="btn btn-secondary" id="btn-stage-back">← Quay lại</button>
      <span>Câu ${s.index + 1} / ${total} • Điểm: <span id="live-score-val" class="score-pulse">${s.score}</span></span>
    </div>
    <div class="stage-header">
      <strong>${s.actLabel}</strong>
      <span>${escapeHtml(item.topic)}</span>
    </div>
    <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
    <div class="prompt-box">${promptHtml}</div>
    ${bodyHtml}
    <div id="q-feedback" class="feedback hidden"></div>
    <div id="next-wrap" class="btn-row hidden"><button class="btn btn-primary" id="btn-next-q">Câu tiếp theo</button></div>
  `;

  document.getElementById("btn-stage-back").addEventListener("click", () => {
    setStudentPage(state.returnPageFromStage);
  });

  const speakEl = document.getElementById("btn-speak");
  if (speakEl) speakEl.addEventListener("click", () => speakWord(item.word));

  stage.querySelectorAll(".option-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (s.answered) return;
      s.answered = true;
      const chosen = decodeURIComponent(btn.dataset.ans);
      const expected = s.actId === 2 ? item.word : item.meaning;
      const ok = chosen === expected;
      if (ok) s.score++;
      showFeedback(ok, `Đáp án đúng: ${expected} (${item.word} - ${item.meaning})`);
    });
  });

  stage.querySelectorAll("[data-tf]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (s.answered) return;
      s.answered = true;
      const val = btn.dataset.tf === "true";
      const ok = val === s.currentExpectedBool;
      if (ok) s.score++;
      showFeedback(ok, `${item.word} /${item.ipa}/ = ${item.meaning}`);
    });
  });

  const showKeyBtn = document.getElementById("btn-show-key");
  if (showKeyBtn) {
    showKeyBtn.addEventListener("click", () => {
      document.getElementById("teacher-key").classList.remove("hidden");
    });
  }

  const gvOk = document.getElementById("btn-gv-ok");
  const gvBad = document.getElementById("btn-gv-bad");
  if (gvOk && gvBad) {
    gvOk.addEventListener("click", () => {
      if (s.answered) return;
      s.answered = true;
      s.score++;
      showFeedback(true, `${item.word}: ${item.meaning}`);
    });
    gvBad.addEventListener("click", () => {
      if (s.answered) return;
      s.answered = true;
      showFeedback(false, `Nghĩa chuẩn: ${item.meaning}`);
    });
  }

  const submitTextBtn = document.getElementById("btn-submit-text");
  const textInput = document.getElementById("text-ans");
  if (submitTextBtn && textInput) {
    const handleText = () => {
      if (s.answered) return;
      s.answered = true;
      const ok = s.actId === 8
        ? checkEnglishAnswer(textInput.value, item)
        : checkMeaningAnswer(textInput.value, item);
      if (ok) s.score++;
      showFeedback(ok, `Từ: ${item.word} — Nghĩa: ${item.meaning}`);
    };
    submitTextBtn.addEventListener("click", handleText);
    textInput.addEventListener("keydown", e => {
      if (e.key === "Enter") handleText();
    });
    textInput.focus();
  }

  document.getElementById("btn-next-q").addEventListener("click", () => {
    s.index++;
    renderPracticeQuestion();
  });
}

function showFeedback(ok, detailText) {
  handleAnswerOutcome(ok);
  const fb = document.getElementById("q-feedback");
  fb.classList.remove("hidden", "ok", "bad");
  fb.classList.add(ok ? "ok" : "bad");
  fb.textContent = `${ok ? "Chính xác!" : "Chưa đúng!"} ${detailText}`;
  document.getElementById("next-wrap").classList.remove("hidden");
}

function startActiveLearning() {
  const words = getFilteredWords();
  if (!words.length) {
    alert("Chủ đề này chưa có từ vựng nào.");
    return;
  }
  const batches = [];
  for (let i = 0; i < words.length; i += 5) {
    batches.push(words.slice(i, i + 5));
  }

  state.returnPageFromStage = "mode";
  state.session = {
    type: "active_learn",
    batches,
    batchIdx: 0,
    wordIdx: 0,
    phase: "learn_view",
    quizQueue: [],
    quizIdx: 0,
    score: 0,
    maxScore: words.length * 3,
    timerId: null
  };
  setStudentPage("stage");
  renderActiveLearningStep();
}

function clearActiveTimer() {
  if (state.session && state.session.timerId) {
    clearInterval(state.session.timerId);
    state.session.timerId = null;
  }
}

function renderActiveLearningStep() {
  clearActiveTimer();
  const stage = document.getElementById("stage-area");
  const s = state.session;

  if (s.batchIdx >= s.batches.length) {
    finishSession("Học từ vựng (5s + Quiz mỗi 5 từ)", s.score, s.maxScore);
    return;
  }

  const batch = s.batches[s.batchIdx];
  const allWords = getFilteredWords();

  const topBackHtml = `
    <div class="page-top-actions" style="margin-bottom:12px">
      <button type="button" class="btn btn-secondary" id="btn-learn-back">← Quay lại 2 chế độ</button>
      <span>Điểm: <span id="live-score-val" class="score-pulse">${s.score}</span> / ${s.maxScore}</span>
    </div>
  `;

  if (s.phase === "learn_view") {
    const item = batch[s.wordIdx];
    let secondsLeft = 5;
    speakWord(item.word);

    stage.innerHTML = `
      ${topBackHtml}
      <div class="stage-header">
        <strong>Học từ vựng • Nhóm ${s.batchIdx + 1}/${s.batches.length} (Từ ${s.wordIdx + 1}/${batch.length})</strong>
        <span>${escapeHtml(item.topic)}</span>
      </div>
      <div class="prompt-box">
        <div class="word-display">${item.word}</div>
        <div class="ipa-display">${item.pos ? `(${item.pos}) ` : ""}${item.ipa}</div>
        <div class="meaning-display">${item.meaning}</div>
        <p class="hint" id="countdown-text">Nghĩa sẽ biến mất sau <b>5</b> giây để bạn tự nhớ và bấm lại...</p>
        <div class="btn-row" style="justify-content:center">
          <button class="btn btn-secondary" id="btn-speak-learn">Nghe lại</button>
          <button class="btn btn-primary" id="btn-hide-now">Ẩn nghĩa & Bấm ngay</button>
        </div>
      </div>
    `;

    document.getElementById("btn-learn-back").addEventListener("click", () => setStudentPage("mode"));
    document.getElementById("btn-speak-learn").addEventListener("click", () => speakWord(item.word));
    const moveToRecall = () => {
      clearActiveTimer();
      s.phase = "learn_recall";
      renderActiveLearningStep();
    };
    document.getElementById("btn-hide-now").addEventListener("click", moveToRecall);

    s.timerId = setInterval(() => {
      secondsLeft--;
      const cdEl = document.getElementById("countdown-text");
      if (cdEl) cdEl.innerHTML = `Nghĩa sẽ biến mất sau <b>${Math.max(0, secondsLeft)}</b> giây để bạn tự nhớ và bấm lại...`;
      if (secondsLeft <= 0) {
        moveToRecall();
      }
    }, 1000);
    return;
  }

  if (s.phase === "learn_recall") {
    const item = batch[s.wordIdx];
    stage.innerHTML = `
      ${topBackHtml}
      <div class="stage-header">
        <strong>Nhớ & Bấm nghĩa • Nhóm ${s.batchIdx + 1}/${s.batches.length} (Từ ${s.wordIdx + 1}/${batch.length})</strong>
        <span>${escapeHtml(item.topic)}</span>
      </div>
      <div class="prompt-box">
        <div class="word-display">${item.word}</div>
        <div class="ipa-display">${item.pos ? `(${item.pos}) ` : ""}${item.ipa}</div>
        <div class="meaning-display" style="color:var(--text-muted)">[ Nghĩa đã ẩn — hãy bấm lại nghĩa ]</div>
      </div>
      <div class="field">
        <label for="recall-input">Nghĩa tiếng Việt của từ là gì?</label>
        <input id="recall-input" type="text" autocomplete="off" placeholder="Nhập nghĩa tiếng Việt..." />
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-check-recall">Xác nhận nghĩa</button>
        <button class="btn btn-secondary" id="btn-speak-recall">Nghe từ</button>
      </div>
      <div id="recall-fb" class="feedback hidden"></div>
      <div id="recall-next-wrap" class="btn-row hidden">
        <button class="btn btn-primary" id="btn-recall-next">Tiếp tục</button>
      </div>
    `;

    document.getElementById("btn-learn-back").addEventListener("click", () => setStudentPage("mode"));
    const input = document.getElementById("recall-input");
    input.focus();
    document.getElementById("btn-speak-recall").addEventListener("click", () => speakWord(item.word));

    let checked = false;
    const checkFn = () => {
      if (checked) return;
      checked = true;
      const ok = checkMeaningAnswer(input.value, item);
      if (ok) s.score++;
      handleAnswerOutcome(ok);
      const fb = document.getElementById("recall-fb");
      fb.classList.remove("hidden", "ok", "bad");
      fb.classList.add(ok ? "ok" : "bad");
      fb.textContent = ok
        ? `Chính xác! (${item.meaning})`
        : `Chưa đúng! Nghĩa của "${item.word}" là: ${item.meaning}`;
      document.getElementById("recall-next-wrap").classList.remove("hidden");
    };

    document.getElementById("btn-check-recall").addEventListener("click", checkFn);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") checkFn();
    });

    document.getElementById("btn-recall-next").addEventListener("click", () => {
      if (s.wordIdx + 1 < batch.length) {
        s.wordIdx++;
        s.phase = "learn_view";
      } else {
        s.phase = "quiz_mcq";
        s.quizQueue = shuffle(batch);
        s.quizIdx = 0;
      }
      renderActiveLearningStep();
    });
    return;
  }

  if (s.phase === "quiz_mcq") {
    const item = s.quizQueue[s.quizIdx];
    const distractors = shuffle(allWords.filter(w => w.meaning !== item.meaning)).slice(0, 3);
    const choices = shuffle([item, ...distractors]);

    stage.innerHTML = `
      ${topBackHtml}
      <div class="stage-header">
        <strong>Check trí nhớ (Bước 1/2: Cho từ → Chọn nghĩa) • Nhóm ${s.batchIdx + 1}</strong>
        <span>Câu ${s.quizIdx + 1}/${s.quizQueue.length}</span>
      </div>
      <div class="prompt-box">
        <div class="word-display">${item.word}</div>
        <div class="ipa-display">${item.ipa}</div>
      </div>
      <div class="options-grid">
        ${choices.map((c, idx) =>
          `<button class="option-btn" data-ans="${encodeURIComponent(c.meaning)}"><b>${["A","B","C","D"][idx]}.</b> ${c.meaning}</button>`
        ).join("")}
      </div>
      <div id="mcq-fb" class="feedback hidden"></div>
      <div id="mcq-next-wrap" class="btn-row hidden">
        <button class="btn btn-primary" id="btn-mcq-next">Tiếp theo</button>
      </div>
    `;

    document.getElementById("btn-learn-back").addEventListener("click", () => setStudentPage("mode"));
    let done = false;
    stage.querySelectorAll(".option-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        if (done) return;
        done = true;
        const chosen = decodeURIComponent(btn.dataset.ans);
        const ok = chosen === item.meaning;
        if (ok) s.score++;
        handleAnswerOutcome(ok);
        const fb = document.getElementById("mcq-fb");
        fb.classList.remove("hidden", "ok", "bad");
        fb.classList.add(ok ? "ok" : "bad");
        fb.textContent = ok ? "Đúng!" : `Đáp án đúng: ${item.meaning}`;
        document.getElementById("mcq-next-wrap").classList.remove("hidden");
      });
    });

    document.getElementById("btn-mcq-next").addEventListener("click", () => {
      if (s.quizIdx + 1 < s.quizQueue.length) {
        s.quizIdx++;
      } else {
        s.phase = "quiz_type";
        s.quizQueue = shuffle(batch);
        s.quizIdx = 0;
      }
      renderActiveLearningStep();
    });
    return;
  }

  if (s.phase === "quiz_type") {
    const item = s.quizQueue[s.quizIdx];
    stage.innerHTML = `
      ${topBackHtml}
      <div class="stage-header">
        <strong>Check trí nhớ (Bước 2/2: Cho từ → Bấm nghĩa) • Nhóm ${s.batchIdx + 1}</strong>
        <span>Câu ${s.quizIdx + 1}/${s.quizQueue.length}</span>
      </div>
      <div class="prompt-box">
        <div class="word-display">${item.word}</div>
        <div class="ipa-display">${item.ipa}</div>
      </div>
      <div class="field">
        <label for="qtype-input">Bấm nghĩa tiếng Việt:</label>
        <input id="qtype-input" type="text" autocomplete="off" placeholder="Nhập nghĩa tiếng Việt..." />
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-qtype-check">Kiểm tra</button>
      </div>
      <div id="qtype-fb" class="feedback hidden"></div>
      <div id="qtype-next-wrap" class="btn-row hidden">
        <button class="btn btn-primary" id="btn-qtype-next">Tiếp tục</button>
      </div>
    `;

    document.getElementById("btn-learn-back").addEventListener("click", () => setStudentPage("mode"));
    const input = document.getElementById("qtype-input");
    input.focus();
    let done = false;
    const checkFn = () => {
      if (done) return;
      done = true;
      const ok = checkMeaningAnswer(input.value, item);
      if (ok) s.score++;
      handleAnswerOutcome(ok);
      const fb = document.getElementById("qtype-fb");
      fb.classList.remove("hidden", "ok", "bad");
      fb.classList.add(ok ? "ok" : "bad");
      fb.textContent = ok ? "Chính xác!" : `Đáp án: ${item.meaning}`;
      document.getElementById("qtype-next-wrap").classList.remove("hidden");
    };

    document.getElementById("btn-qtype-check").addEventListener("click", checkFn);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") checkFn();
    });

    document.getElementById("btn-qtype-next").addEventListener("click", () => {
      if (s.quizIdx + 1 < s.quizQueue.length) {
        s.quizIdx++;
      } else {
        s.batchIdx++;
        s.wordIdx = 0;
        s.phase = "learn_view";
      }
      renderActiveLearningStep();
    });
  }
}

function finishSession(activityName, score, total) {
  clearActiveTimer();
  const stage = document.getElementById("stage-area");
  const studentName = document.getElementById("student-name").value.trim() || "Học sinh";
  const studentClass = document.getElementById("student-class").value.trim() || "";
  const selectedSets = getSelectedSets();
  const setLabel = selectedSets.map(s => s.title).join(" + ");
  const topicLabel = state.activeTopic === "__ALL__" ? "Tổng hợp tất cả chủ đề" : state.activeTopic;
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const score10 = total > 0 ? ((score / total) * 10).toFixed(1) : "0.0";

  let trophyIcon = "🌟";
  let motivationMsg = "Cố gắng thêm một chút nữa nhé, bạn đang tiến bộ mỗi ngày!";
  if (pct >= 90) {
    trophyIcon = "🏆";
    motivationMsg = "Xuất sắc tuyệt đối! Bạn đã làm chủ hoàn toàn bộ từ vựng này!";
  } else if (pct >= 75) {
    trophyIcon = "🎉";
    motivationMsg = "Rất ấn tượng! Trí nhớ từ vựng của bạn cực kỳ vững vàng!";
  } else if (pct >= 50) {
    trophyIcon = "✨";
    motivationMsg = "Làm tốt lắm! Ôn thêm một lượt nữa để chạm mốc 10 điểm nhé!";
  }

  saveScoreRecord({
    createdAt: new Date().toISOString(),
    studentName,
    studentClass,
    setTitle: setLabel,
    topic: topicLabel,
    activityName,
    score,
    total
  });

  playFanfareSound();
  if (pct >= 50) launchCelebrationConfetti();

  stage.innerHTML = `
    <div class="summary-hero">
      <div class="summary-trophy">${trophyIcon}</div>
      <span class="eyebrow">Hoàn thành hoạt động</span>
      <h2 class="summary-title">${escapeHtml(activityName)}</h2>
      <p class="summary-motivation">${motivationMsg}</p>

      <div class="summary-stats-grid">
        <div class="stat-glass-pill">
          <span class="stat-glass-label">Tổng điểm đạt được</span>
          <span class="stat-glass-value">${score} / ${total}</span>
        </div>
        <div class="stat-glass-pill">
          <span class="stat-glass-label">Điểm hệ 10</span>
          <span class="stat-glass-value">${score10} / 10</span>
        </div>
        <div class="stat-glass-pill">
          <span class="stat-glass-label">Tỷ lệ chính xác</span>
          <span class="stat-glass-value">${pct}%</span>
        </div>
      </div>

      <div class="summary-meta-strip">
        <span class="meta-chip">Học sinh: <b>${escapeHtml(studentName)}</b> ${studentClass ? `(${escapeHtml(studentClass)})` : ""}</span>
        <span class="meta-chip">Bộ từ: <b>${escapeHtml(setLabel)}</b></span>
        <span class="meta-chip">Chủ đề: <b>${escapeHtml(topicLabel)}</b></span>
      </div>
    </div>

    <p class="hint" style="text-align:center">Kết quả đã được lưu tự động vào Bảng điểm của Giáo viên.</p>
    <div class="btn-row" style="justify-content:center">
      <button class="btn btn-primary" id="btn-retry-same">Làm lại hoạt động này</button>
      <button class="btn btn-secondary" id="btn-back-to-mode-end">Về trang 2 chế độ</button>
      <button class="btn btn-outline" id="btn-back-to-topic-end">Chọn chủ đề khác</button>
    </div>
  `;

  document.getElementById("btn-retry-same").addEventListener("click", () => {
    if (state.session && state.session.type === "active_learn") {
      startActiveLearning();
    } else if (state.session) {
      startPracticeActivity(state.session.actId, state.session.actLabel);
    }
  });
  document.getElementById("btn-back-to-mode-end").addEventListener("click", () => setStudentPage("mode"));
  document.getElementById("btn-back-to-topic-end").addEventListener("click", () => setStudentPage("topic"));
}

function renderGradebook() {
  const tbody = document.getElementById("gradebook-tbody");
  tbody.innerHTML = "";
  if (!state.scores.length) {
    tbody.innerHTML = `<tr><td colspan="6">Chưa có bản ghi điểm nào.</td></tr>`;
    return;
  }
  state.scores.forEach(r => {
    const tr = document.createElement("tr");
    const dt = new Date(r.createdAt);
    const timeStr = isNaN(dt.getTime()) ? r.createdAt : dt.toLocaleString("vi-VN");
    tr.innerHTML = `
      <td>${timeStr}</td>
      <td>${escapeHtml(r.studentName)}</td>
      <td>${escapeHtml(r.studentClass)}</td>
      <td>${escapeHtml(r.setTitle)} — ${escapeHtml(r.topic)}</td>
      <td>${escapeHtml(r.activityName)}</td>
      <td><b>${r.score} / ${r.total}</b></td>
    `;
    tbody.appendChild(tr);
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function exportScoresCsv() {
  const headers = ["Thoi_gian", "Ho_ten", "Lop", "Bo_tu_va_Chu_de", "Hoat_dong", "Diem_dung", "Tong_cau"];
  const rows = state.scores.map(r => [
    r.createdAt,
    r.studentName,
    r.studentClass,
    `${r.setTitle} - ${r.topic}`,
    r.activityName,
    r.score,
    r.total
  ]);
  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bang-diem-vocabmaster.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function buildShareLink(setObj) {
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const idsToShare = state.selectedSetIds.length ? state.selectedSetIds : [setObj.id];
  const setsPayload = state.sets.filter(s => idsToShare.includes(s.id));
  const payloadToEncode = setsPayload.length ? setsPayload : [setObj];
  const jsonStr = JSON.stringify(payloadToEncode);
  const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
  if (state.sb.url && state.sb.key) {
    return `${baseUrl}?sets=${encodeURIComponent(idsToShare.join(","))}#data=${encodeURIComponent(b64)}`;
  }
  return `${baseUrl}#data=${encodeURIComponent(b64)}`;
}

function initEvents() {
  document.querySelectorAll(".tab-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      if ((btn.dataset.tab === "teacher" || btn.dataset.tab === "gradebook") && !isTeacherUnlocked()) {
        return;
      }
      document.querySelectorAll(".tab-btn[data-tab]").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`view-${btn.dataset.tab}`).classList.add("active");
      if (btn.dataset.tab === "gradebook") fetchScoresFromSupabase();
    });
  });

  document.getElementById("btn-select-all-sets").addEventListener("click", () => {
    state.selectedSetIds = state.sets.map(s => s.id);
    renderSetAndTopicCards();
  });

  document.getElementById("btn-clear-sets").addEventListener("click", () => {
    state.selectedSetIds = [];
    renderSetAndTopicCards();
  });

  document.getElementById("btn-back-to-topics").addEventListener("click", () => setStudentPage("topic"));
  document.getElementById("btn-open-mode-learn").addEventListener("click", startActiveLearning);
  document.getElementById("btn-open-mode-practice").addEventListener("click", () => setStudentPage("practice-menu"));
  document.getElementById("btn-back-to-modes-from-practice").addEventListener("click", () => setStudentPage("mode"));

  document.getElementById("btn-load-sample").addEventListener("click", () => {
    document.getElementById("set-title").value = "Tiếng Anh 6 - Unit 1: My New School";
    document.getElementById("set-id-input").value = "ta6-unit1";
    document.getElementById("vocab-raw-input").value = SAMPLE_TEXT;
  });

  document.getElementById("btn-save-set").addEventListener("click", async () => {
    const title = document.getElementById("set-title").value.trim() || "Bộ từ vựng mới";
    const customId = document.getElementById("set-id-input").value.trim();
    const rawText = document.getElementById("vocab-raw-input").value;
    const items = parseVocabularyText(rawText);

    if (!items.length) {
      alert("Chưa nhận diện được từ vựng nào. Hãy kiểm tra định dạng 'từ: nghĩa'.");
      return;
    }

    const id = customId || `set-${Date.now()}`;
    const newSet = { id, title, rawText, items };
    const idx = state.sets.findIndex(s => s.id === id);
    if (idx >= 0) state.sets[idx] = newSet;
    else state.sets.unshift(newSet);

    if (!state.selectedSetIds.includes(id)) {
      state.selectedSetIds.push(id);
    }
    localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(state.sets));
    const sbResult = await saveSetToSupabase(newSet);

    renderSetAndTopicCards();
    renderSavedSetsManager();
    const link = buildShareLink(newSet);
    document.getElementById("share-link-input").value = link;
    document.getElementById("share-link-box").classList.remove("hidden");
    if (state.sb.url && state.sb.key) {
      if (sbResult.ok) {
        alert(`Đã lưu bộ từ "${title}" (${items.length} từ) lên máy và Supabase!`);
      } else {
        alert(`Đã lưu trên máy này, nhưng lưu lên Supabase gặp lỗi: ${sbResult.error}. Link chia sẻ vẫn nhúng sẵn dữ liệu bộ từ để mở trên máy khác.`);
      }
    } else {
      alert(`Đã lưu bộ từ "${title}" (${items.length} từ)! Link chia sẻ đã nhúng dữ liệu để mở được trên máy tính khác.`);
    }
  });

  document.getElementById("btn-copy-link").addEventListener("click", () => {
    const inp = document.getElementById("share-link-input");
    const firstSet = getSelectedSets()[0] || state.sets[0];
    if (firstSet) {
      inp.value = buildShareLink(firstSet);
      document.getElementById("share-link-box").classList.remove("hidden");
      navigator.clipboard?.writeText(inp.value);
      alert("Đã sao chép link gửi học sinh!");
    }
  });

  document.getElementById("btn-save-sb").addEventListener("click", () => {
    state.sb = {
      url: document.getElementById("sb-url").value.trim().replace(/\/+$/, ""),
      key: document.getElementById("sb-key").value.trim()
    };
    localStorage.setItem(STORAGE_SB_KEY, JSON.stringify(state.sb));
    alert("Đã lưu cấu hình Supabase!");
  });

  document.getElementById("btn-refresh-scores").addEventListener("click", fetchScoresFromSupabase);
  document.getElementById("btn-export-csv").addEventListener("click", exportScoresCsv);

  document.getElementById("btn-teacher-unlock").addEventListener("click", () => {
    const entered = prompt("Nhập mật khẩu Giáo viên (mặc định: 1234):");
    if (entered === null) return;
    if (entered === getTeacherPin()) {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
      applyRoleVisibility();
    } else {
      alert("Sai mật khẩu Giáo viên!");
    }
  });

  document.getElementById("btn-teacher-lock").addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    applyRoleVisibility();
  });

  document.getElementById("btn-save-pin").addEventListener("click", () => {
    const newPin = document.getElementById("teacher-pin-input").value.trim();
    if (newPin.length < 4) {
      alert("Mật khẩu Giáo viên cần tối thiểu 4 ký tự.");
      return;
    }
    localStorage.setItem(STORAGE_PIN_KEY, newPin);
    document.getElementById("teacher-pin-input").value = "";
    alert("Đã cập nhật mật khẩu Giáo viên!");
  });
}


function isNextButtonVisible(btnId) {
  const btn = document.getElementById(btnId);
  if (!btn) return false;
  const wrap = btn.closest(".btn-row");
  if (wrap && wrap.classList.contains("hidden")) return false;
  return !btn.disabled && btn.offsetParent !== null;
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const activeTag = document.activeElement ? document.activeElement.tagName : "";
  if (activeTag === "TEXTAREA" || activeTag === "SELECT") return;

  // If currently typing in an answer input and answer is NOT yet checked, let input's own Enter handler check first
  const inputIds = ["text-ans", "recall-input", "qtype-input"];
  const focusedInput = inputIds.find(id => document.activeElement && document.activeElement.id === id);
  if (focusedInput) {
    const nextMap = {
      "text-ans": "btn-next-q",
      "recall-input": "btn-recall-next",
      "qtype-input": "btn-qtype-next"
    };
    const nextBtn = document.getElementById(nextMap[focusedInput]);
    const wrap = nextBtn ? nextBtn.closest(".btn-row") : null;
    if (nextBtn && wrap && !wrap.classList.contains("hidden")) {
      e.preventDefault();
      nextBtn.click();
    }
    return;
  }

  // Otherwise, if any "Next / Continue" button is visible, press Enter to go to next question/step
  const candidateNextButtons = ["btn-next-q", "btn-recall-next", "btn-mcq-next", "btn-qtype-next"];
  for (const id of candidateNextButtons) {
    if (isNextButtonVisible(id)) {
      e.preventDefault();
      document.getElementById(id).click();
      break;
    }
  }
});


function renderSavedSetsManager() {
  const container = document.getElementById("saved-sets-list");
  if (!container) return;
  container.innerHTML = "";

  if (!state.sets.length) {
    container.innerHTML = `<p class="hint">Chưa có bộ từ nào được lưu.</p>`;
    return;
  }

  state.sets.forEach(s => {
    const topics = [...new Set((s.items || []).map(i => i.topic))];
    const card = document.createElement("div");
    card.className = "saved-set-card";
    card.innerHTML = `
      <div class="saved-set-head">
        <div>
          <div class="saved-set-title">${escapeHtml(s.title)}</div>
          <div class="saved-set-sub">Mã: <code>${escapeHtml(s.id)}</code> • ${s.items.length} từ • ${topics.length} chủ đề</div>
        </div>
      </div>
      <div class="saved-set-preview">${escapeHtml((s.items || []).slice(0, 6).map(i => `${i.word}: ${i.meaning}`).join(" | "))}${s.items.length > 6 ? " ..." : ""}</div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary btn-edit-set" data-set-id="${escapeHtml(s.id)}">Xem & Sửa</button>
        <button type="button" class="btn btn-outline btn-link-set" data-set-id="${escapeHtml(s.id)}">Lấy link HS</button>
        <button type="button" class="btn btn-danger btn-del-set" data-set-id="${escapeHtml(s.id)}">Xóa</button>
      </div>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll(".btn-edit-set").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = state.sets.find(x => x.id === btn.dataset.setId);
      if (!target) return;
      document.getElementById("set-title").value = target.title;
      document.getElementById("set-id-input").value = target.id;
      const reconstructed = target.rawText && target.rawText.trim()
        ? target.rawText
        : target.items.map(it => `# ${it.topic}
${it.word}${it.pos ? ` (${it.pos})` : ""}${it.ipa ? ` ${it.ipa}` : ""}: ${it.meaning}`).join("
");
      document.getElementById("vocab-raw-input").value = reconstructed;
      document.getElementById("vocab-raw-input").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  });

  container.querySelectorAll(".btn-link-set").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = state.sets.find(x => x.id === btn.dataset.setId);
      if (!target) return;
      state.selectedSetIds = [target.id];
      renderSetAndTopicCards();
      const link = buildShareLink(target);
      document.getElementById("share-link-input").value = link;
      document.getElementById("share-link-box").classList.remove("hidden");
      navigator.clipboard?.writeText(link);
      alert(`Đã tạo & sao chép link học sinh cho "${target.title}"!`);
    });
  });

  container.querySelectorAll(".btn-del-set").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.setId;
      const target = state.sets.find(x => x.id === id);
      if (!target) return;
      if (!confirm(`Xóa bộ từ "${target.title}"?`)) return;
      state.sets = state.sets.filter(x => x.id !== id);
      state.selectedSetIds = state.selectedSetIds.filter(x => x !== id);
      if (!state.selectedSetIds.length && state.sets.length) {
        state.selectedSetIds = [state.sets[0].id];
      }
      localStorage.setItem(STORAGE_SETS_KEY, JSON.stringify(state.sets));
      if (state.sb.url && state.sb.key) {
        try {
          await fetch(`${state.sb.url}/rest/v1/vocab_sets?id=eq.${encodeURIComponent(id)}`, {
            method: "DELETE",
            headers: {
              apikey: state.sb.key,
              Authorization: `Bearer ${state.sb.key}`
            }
          });
        } catch (_) {}
      }
      renderSetAndTopicCards();
      renderSavedSetsManager();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  loadInitialData();
  document.getElementById("vocab-raw-input").value = SAMPLE_TEXT;
  document.getElementById("set-title").value = "Tiếng Anh 6 - Unit 1: My New School";
  document.getElementById("set-id-input").value = "ta6-unit1";
  renderSetAndTopicCards();
  renderSavedSetsManager();
  renderGradebook();
  fetchAllSetsFromSupabase();
  setStudentPage("topic");
  initEvents();
  applyRoleVisibility();
});
