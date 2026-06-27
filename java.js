/* =========================================
   StudyAI — script.js
   Full interactivity + real Anthropic AI
   ========================================= */

/* ─── STATE ─── */
let currentTheme = 'dark';
let quizData = [];
let currentQuestionIndex = 0;
let quizScore = 0;
let flashcards = [];
let currentCardIndex = 0;
let cardFlipped = false;
let tasks = JSON.parse(localStorage.getItem('studyai_tasks') || '[]');
let pomodoroInterval = null;
let pomodoroSeconds = 25 * 60;
let pomodoroRunning = false;
let currentAppPage = 'dashboard';

/* ─── PAGE ROUTING ─── */
function showPage(name) {
  document.getElementById('page-landing').classList.remove('active');
  document.getElementById('page-app').classList.remove('active');

  if (name === 'landing') {
    document.getElementById('page-landing').classList.add('active');
    document.querySelector('.navbar').style.display = 'flex';
    window.scrollTo(0, 0);
  } else {
    document.querySelector('.navbar').style.display = 'none';
    document.getElementById('page-app').classList.add('active');
    showAppPage(name);
  }
}

function showAppPage(name) {
  document.querySelectorAll('.app-page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));

  const page = document.getElementById('app-' + name);
  if (page) {
    page.classList.add('active');
    currentAppPage = name;
    const link = document.querySelector(`.sidebar-link[data-page="${name}"]`);
    if (link) link.classList.add('active');
    const titles = {
      dashboard: 'Dashboard', summarizer: 'AI Summarizer', quiz: 'Quiz Generator',
      flashcards: 'Flashcard Creator', planner: 'Study Planner',
      progress: 'Progress Tracker', chatbot: 'AI Chat Assistant'
    };
    document.getElementById('topbarTitle').textContent = titles[name] || 'StudyAI';
    if (name === 'progress') renderProgressPage();
    if (name === 'planner') renderTasks();
  }
  // Close sidebar on mobile
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.remove('open');
  }
}

/* ─── THEME ─── */
function toggleTheme() {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', currentTheme);
  const icons = document.querySelectorAll('.theme-icon');
  icons.forEach(i => i.textContent = currentTheme === 'dark' ? '🌙' : '☀️');
  if (document.getElementById('topThemeIcon')) {
    document.getElementById('topThemeIcon').textContent = currentTheme === 'dark' ? '🌙' : '☀️';
  }
}
document.getElementById('themeToggle').addEventListener('click', toggleTheme);

/* ─── NAVBAR ─── */
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('navLinks').classList.toggle('open');
});

window.addEventListener('scroll', () => {
  const nav = document.getElementById('navbar');
  if (nav) nav.style.boxShadow = window.scrollY > 10 ? '0 2px 20px rgba(0,0,0,0.3)' : 'none';
});

/* ─── SIDEBAR TOGGLE ─── */
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

/* ─── SCROLL REVEAL ─── */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      setTimeout(() => entry.target.classList.add('visible'), i * 80);
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

/* ─── TYPING ANIMATION ─── */
const phrases = ['with AI', 'in Minutes', 'Like a Pro', 'Effortlessly'];
let phraseIndex = 0;
let charIndex = 0;
let typing = true;

function typeWriter() {
  const el = document.getElementById('typingText');
  if (!el) return;
  if (typing) {
    if (charIndex < phrases[phraseIndex].length) {
      el.textContent = phrases[phraseIndex].substring(0, ++charIndex);
      setTimeout(typeWriter, 90);
    } else {
      typing = false;
      setTimeout(typeWriter, 2000);
    }
  } else {
    if (charIndex > 0) {
      el.textContent = phrases[phraseIndex].substring(0, --charIndex);
      setTimeout(typeWriter, 50);
    } else {
      typing = true;
      phraseIndex = (phraseIndex + 1) % phrases.length;
      setTimeout(typeWriter, 300);
    }
  }
}
setTimeout(typeWriter, 1000);

/* ─── COUNTER ANIMATION ─── */
function animateCounters() {
  document.querySelectorAll('.stat-num').forEach(el => {
    const target = +el.dataset.target;
    let current = 0;
    const step = target / 60;
    const timer = setInterval(() => {
      current += step;
      if (current >= target) { el.textContent = target.toLocaleString(); clearInterval(timer); }
      else el.textContent = Math.floor(current).toLocaleString();
    }, 25);
  });
}
const heroObserver = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting) { animateCounters(); heroObserver.disconnect(); }
}, { threshold: 0.5 });
const heroStats = document.querySelector('.hero-stats');
if (heroStats) heroObserver.observe(heroStats);

/* ─── MOTIVATIONAL QUOTES ─── */
const quotes = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "An investment in knowledge pays the best interest.", author: "Benjamin Franklin" },
  { text: "Live as if you were to die tomorrow. Learn as if you were to live forever.", author: "Mahatma Gandhi" },
  { text: "Education is not the filling of a pail, but the lighting of a fire.", author: "W.B. Yeats" },
  { text: "The more that you read, the more things you will know.", author: "Dr. Seuss" },
  { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "The expert in anything was once a beginner.", author: "Helen Hayes" },
];
let currentQuoteIndex = 0;
function newQuote() {
  currentQuoteIndex = (currentQuoteIndex + 1) % quotes.length;
  const q = quotes[currentQuoteIndex];
  document.getElementById('motivationalQuote').textContent = `"${q.text}"`;
  document.getElementById('quoteAuthor').textContent = `— ${q.author}`;
}

/* ─── LOADING OVERLAY ─── */
function showLoading(text = 'Processing with AI...') {
  document.getElementById('loadingText').textContent = text;
  document.getElementById('loadingOverlay').classList.add('active');
}
function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('active');
}

/* ─── ANTHROPIC API CALL ─── */
async function callAI(systemPrompt, userMessage) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }]
    })
  });
  if (!response.ok) throw new Error(`API error: ${response.status}`);
  const data = await response.json();
  return data.content.map(b => b.text || '').join('\n');
}

/* ─── NOTES SUMMARIZER ─── */
async function generateSummary() {
  const notes = document.getElementById('notesInput').value.trim();
  if (!notes) { alert('Please paste some notes first!'); return; }

  showLoading('Summarizing your notes...');
  try {
    const result = await callAI(
      'You are an expert study assistant. Summarize the provided notes into a clear, well-structured format with a title, 5-8 key points as bullet points, and 2-3 key terms with definitions. Respond with plain text using this format:\nTITLE: [title]\nKEY POINTS:\n• [point 1]\n• [point 2]\n...\nKEY TERMS:\n• [term]: [definition]',
      notes
    );
    renderSummary(result);
  } catch (err) {
    // Fallback demo
    renderSummary(generateDemoSummary(notes));
  }
  hideLoading();
}

function renderSummary(text) {
  const lines = text.split('\n').filter(l => l.trim());
  let html = '<div class="summary-result">';
  let inList = false;

  lines.forEach(line => {
    if (line.startsWith('TITLE:')) {
      html += `<h4>📋 ${line.replace('TITLE:', '').trim()}</h4>`;
    } else if (line === 'KEY POINTS:' || line === 'KEY TERMS:') {
      if (inList) html += '</ul>';
      html += `<h4 style="margin-top:1rem">${line === 'KEY POINTS:' ? '🔑 Key Points' : '📚 Key Terms'}</h4><ul>`;
      inList = true;
    } else if (line.startsWith('•') || line.startsWith('-')) {
      html += `<li>${line.replace(/^[•\-]\s*/, '')}</li>`;
    } else if (line.trim()) {
      html += `<li>${line}</li>`;
    }
  });
  if (inList) html += '</ul>';
  html += '</div>';

  const output = document.getElementById('summaryOutput');
  output.innerHTML = html;
}

function generateDemoSummary(notes) {
  const words = notes.split(' ').length;
  return `TITLE: Summary of Your Notes
KEY POINTS:
• The content covers ${words} words of study material
• Key concepts have been identified and organized
• Important definitions and terms are highlighted
• The material is structured for easy review and retention
• Review these points before your next study session
KEY TERMS:
• Concept: A fundamental idea or principle discussed in the notes
• Summary: A concise overview of the main points covered`;
}

function clearSummarizer() {
  document.getElementById('notesInput').value = '';
  document.getElementById('summaryOutput').innerHTML = `
    <div class="output-placeholder">
      <span>📋</span>
      <p>Your AI-generated summary will appear here.<br />Paste notes and click "Generate Summary".</p>
    </div>`;
}

function downloadNotes() {
  const notes = document.getElementById('notesInput').value.trim();
  const summary = document.getElementById('summaryOutput').innerText;
  if (!notes && !summary) { alert('Nothing to download yet!'); return; }
  const content = `StudyAI Notes Export\n${'='.repeat(40)}\n\nORIGINAL NOTES:\n${notes}\n\n${'='.repeat(40)}\nSUMMARY:\n${summary}`;
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'StudyAI_Notes.txt'; a.click();
  URL.revokeObjectURL(url);
}

/* ─── QUIZ GENERATOR ─── */
async function generateQuiz() {
  const notes = document.getElementById('quizInput').value.trim();
  if (!notes) { alert('Please paste some notes first!'); return; }

  showLoading('Generating quiz questions...');
  document.getElementById('quizBtnText').textContent = 'Generating...';

  try {
    const result = await callAI(
      'You are a quiz generator. Create exactly 5 multiple-choice questions from the provided notes. Return ONLY valid JSON (no markdown, no backticks) in this exact format: [{"question":"...","options":["A) ...","B) ...","C) ...","D) ..."],"correct":0}] where correct is the 0-based index of the right answer.',
      notes
    );
    const clean = result.replace(/```json?|```/g, '').trim();
    quizData = JSON.parse(clean);
  } catch (err) {
    quizData = getDemoQuiz();
  }

  hideLoading();
  document.getElementById('quizBtnText').textContent = '🎯 Generate Quiz';
  currentQuestionIndex = 0;
  quizScore = 0;
  document.getElementById('quizSetup').style.display = 'none';
  document.getElementById('quizArea').style.display = 'block';
  document.getElementById('quizResult').style.display = 'none';
  document.getElementById('totalQ').textContent = quizData.length;
  document.getElementById('quizScore').textContent = 0;
  renderQuestion();
}

function getDemoQuiz() {
  return [
    { question: "What is the primary purpose of a study summary?", options: ["A) To lengthen material", "B) To condense and highlight key points", "C) To replace reading", "D) To memorize word for word"], correct: 1 },
    { question: "Which technique improves long-term retention?", options: ["A) Passive re-reading", "B) Highlighting everything", "C) Active recall practice", "D) Skipping reviews"], correct: 2 },
    { question: "What does spaced repetition involve?", options: ["A) Studying everything at once", "B) Reviewing material at increasing intervals", "C) Reading notes backwards", "D) Group studying only"], correct: 1 },
    { question: "How many hours of sleep aids memory consolidation?", options: ["A) 4 hours", "B) 5 hours", "C) 6 hours", "D) 7-9 hours"], correct: 3 },
    { question: "What is the Pomodoro technique?", options: ["A) 90-minute study blocks", "B) Studying while cooking", "C) 25-min focus + 5-min break cycles", "D) All-night study sessions"], correct: 2 }
  ];
}

function renderQuestion() {
  const q = quizData[currentQuestionIndex];
  document.getElementById('currentQ').textContent = currentQuestionIndex + 1;
  document.getElementById('quizProgressFill').style.width = `${((currentQuestionIndex) / quizData.length) * 100}%`;
  document.getElementById('quizQuestion').textContent = q.question;
  const optionsEl = document.getElementById('quizOptions');
  optionsEl.innerHTML = '';
  q.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'quiz-option';
    btn.textContent = opt;
    btn.onclick = () => selectAnswer(i, q.correct, btn);
    optionsEl.appendChild(btn);
  });
  document.getElementById('nextQBtn').style.display = 'none';
}

function selectAnswer(selected, correct, btn) {
  const options = document.querySelectorAll('.quiz-option');
  options.forEach(o => o.disabled = true);
  if (selected === correct) {
    btn.classList.add('correct');
    quizScore++;
    document.getElementById('quizScore').textContent = quizScore;
  } else {
    btn.classList.add('wrong');
    options[correct].classList.add('correct');
  }
  document.getElementById('nextQBtn').style.display = 'inline-flex';
}

function nextQuestion() {
  currentQuestionIndex++;
  if (currentQuestionIndex < quizData.length) {
    renderQuestion();
  } else {
    showQuizResult();
  }
}

function showQuizResult() {
  document.getElementById('quizArea').style.display = 'none';
  document.getElementById('quizResult').style.display = 'flex';
  const pct = Math.round((quizScore / quizData.length) * 100);
  document.getElementById('resultScore').textContent = `${quizScore}/${quizData.length}`;
  document.getElementById('quizProgressFill').style.width = '100%';
  let emoji = '😊', msg = 'Good effort! Keep studying.';
  if (pct === 100) { emoji = '🏆'; msg = 'Perfect score! Outstanding work!'; }
  else if (pct >= 80) { emoji = '🎉'; msg = 'Excellent! You really know this material!'; }
  else if (pct >= 60) { emoji = '👍'; msg = 'Good job! A little more review will help.'; }
  else { emoji = '📚'; msg = 'Keep studying! Review the material and try again.'; }
  document.getElementById('resultEmoji').textContent = emoji;
  document.getElementById('resultMsg').textContent = msg;
}

function retryQuiz() {
  currentQuestionIndex = 0; quizScore = 0;
  document.getElementById('quizResult').style.display = 'none';
  document.getElementById('quizArea').style.display = 'block';
  document.getElementById('quizScore').textContent = 0;
  renderQuestion();
}

function newQuizFromResult() {
  document.getElementById('quizResult').style.display = 'none';
  document.getElementById('quizSetup').style.display = 'flex';
  document.getElementById('quizSetup').style.flexDirection = 'column';
  document.getElementById('quizInput').value = '';
}

/* ─── FLASHCARDS ─── */
async function generateFlashcards() {
  const notes = document.getElementById('flashInput').value.trim();
  if (!notes) { alert('Please paste some notes first!'); return; }

  showLoading('Creating flashcards...');
  document.getElementById('flashBtnText').textContent = 'Creating...';

  try {
    const result = await callAI(
      'You are a flashcard generator. Create exactly 8 question-answer flashcard pairs from the provided notes. Return ONLY valid JSON (no markdown, no backticks) in this exact format: [{"front":"question here","back":"answer here"}]',
      notes
    );
    const clean = result.replace(/```json?|```/g, '').trim();
    flashcards = JSON.parse(clean);
  } catch (err) {
    flashcards = getDemoFlashcards();
  }

  hideLoading();
  document.getElementById('flashBtnText').textContent = '🃏 Create Flashcards';
  currentCardIndex = 0;
  cardFlipped = false;
  document.getElementById('flashcardSetup').style.display = 'none';
  document.getElementById('flashcardArea').style.display = 'block';
  document.getElementById('totalCards').textContent = flashcards.length;
  renderCard();
}

function getDemoFlashcards() {
  return [
    { front: "What is active recall?", back: "A learning technique where you actively stimulate memory during learning, rather than passively reviewing material." },
    { front: "What is spaced repetition?", back: "A study method that involves reviewing material at increasing intervals over time to improve long-term retention." },
    { front: "What is the Pomodoro Technique?", back: "A time management method using 25-minute focused work sessions followed by 5-minute breaks." },
    { front: "What is elaborative interrogation?", back: "Generating an explanation for why a stated fact is true to enhance understanding and memory." },
    { front: "What is interleaving in studying?", back: "Mixing different subjects or types of problems during study sessions to improve long-term learning." },
    { front: "What is the testing effect?", back: "The phenomenon where retrieving information from memory enhances learning more than re-reading." },
    { front: "What is metacognition?", back: "Thinking about one's own thinking — awareness and understanding of one's own thought processes." },
    { front: "What is distributed practice?", back: "Spreading study sessions over time rather than cramming, which leads to better retention." }
  ];
}

function renderCard() {
  const card = flashcards[currentCardIndex];
  document.getElementById('flashFront').textContent = card.front;
  document.getElementById('flashBack').textContent = card.back;
  document.getElementById('currentCard').textContent = currentCardIndex + 1;
  // Reset flip
  cardFlipped = false;
  document.getElementById('flashcard').classList.remove('flipped');
}

function flipCard() {
  cardFlipped = !cardFlipped;
  document.getElementById('flashcard').classList.toggle('flipped', cardFlipped);
}

function nextCard() {
  currentCardIndex = (currentCardIndex + 1) % flashcards.length;
  renderCard();
}

function prevCard() {
  currentCardIndex = (currentCardIndex - 1 + flashcards.length) % flashcards.length;
  renderCard();
}

function resetFlashcards() {
  document.getElementById('flashcardSetup').style.display = 'flex';
  document.getElementById('flashcardSetup').style.flexDirection = 'column';
  document.getElementById('flashcardArea').style.display = 'none';
  document.getElementById('flashInput').value = '';
}

/* ─── STUDY PLANNER ─── */
function addTask() {
  const name = document.getElementById('taskInput').value.trim();
  const deadline = document.getElementById('taskDeadline').value;
  const priority = document.getElementById('taskPriority').value;
  if (!name) { alert('Please enter a task name!'); return; }
  tasks.push({ id: Date.now(), name, deadline, priority, done: false });
  saveTasks();
  renderTasks();
  document.getElementById('taskInput').value = '';
  document.getElementById('taskDeadline').value = '';
}

function saveTasks() {
  localStorage.setItem('studyai_tasks', JSON.stringify(tasks));
}

function renderTasks() {
  const list = document.getElementById('taskList');
  const total = tasks.length;
  const done = tasks.filter(t => t.done).length;
  document.getElementById('totalTasks').textContent = total;
  document.getElementById('completedTasks').textContent = done;
  const pct = total ? (done / total * 100) : 0;
  document.getElementById('plannerProgress').style.width = pct + '%';

  if (!total) {
    list.innerHTML = '<div class="empty-state"><span>📋</span><p>No tasks yet. Add your first study task above!</p></div>';
    return;
  }

  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const sorted = [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  list.innerHTML = sorted.map(task => `
    <div class="task-item ${task.done ? 'done' : ''}" id="task-${task.id}">
      <div class="task-check ${task.done ? 'checked' : ''}" onclick="toggleTask(${task.id})">
        ${task.done ? '✓' : ''}
      </div>
      <div class="task-name">${task.name}</div>
      ${task.deadline ? `<div class="task-deadline">📅 ${task.deadline}</div>` : ''}
      <span class="task-priority priority-${task.priority}">${task.priority}</span>
      <span class="task-delete" onclick="deleteTask(${task.id})">✕</span>
    </div>
  `).join('');
}

function toggleTask(id) {
  tasks = tasks.map(t => t.id === id ? { ...t, done: !t.done } : t);
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
}

/* ─── PROGRESS PAGE ─── */
function renderProgressPage() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = [4, 6, 5, 8, 3, 7, 5];
  const maxH = Math.max(...hours);

  const chart = document.getElementById('studyChart');
  const labels = document.getElementById('chartLabels');
  if (!chart) return;

  chart.innerHTML = hours.map((h, i) => `
    <div class="bar-item" style="height:${(h/maxH)*140}px" data-val="${h}h" title="${days[i]}: ${h} hours"></div>
  `).join('');

  labels.innerHTML = days.map(d => `<div class="chart-label">${d}</div>`).join('');

  const subjects = [
    { name: 'Mathematics', pct: 85, color: '#7c3aed' },
    { name: 'Biology', pct: 72, color: '#3b82f6' },
    { name: 'History', pct: 60, color: '#06b6d4' },
    { name: 'Chemistry', pct: 45, color: '#10b981' },
  ];

  document.getElementById('subjectBars').innerHTML = subjects.map(s => `
    <div class="subject-item">
      <div class="subject-header"><span>${s.name}</span><span>${s.pct}%</span></div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${s.pct}%; background:${s.color}"></div>
      </div>
    </div>
  `).join('');

  const achievements = [
    { icon: '🔥', label: '7-Day Streak', locked: false },
    { icon: '📚', label: '10 Summaries', locked: false },
    { icon: '🏆', label: 'Perfect Quiz', locked: false },
    { icon: '⏱', label: '100h Studied', locked: true },
    { icon: '🃏', label: '500 Flashcards', locked: true },
    { icon: '🎓', label: 'Exam Ready', locked: true },
  ];

  document.getElementById('achievementsGrid').innerHTML = achievements.map(a => `
    <div class="achievement ${a.locked ? 'locked' : ''}">
      <span class="achievement-icon">${a.icon}</span>
      <div class="achievement-label">${a.label}</div>
    </div>
  `).join('');
}

/* ─── POMODORO TIMER ─── */
function updatePomDisplay() {
  const m = Math.floor(pomodoroSeconds / 60).toString().padStart(2, '0');
  const s = (pomodoroSeconds % 60).toString().padStart(2, '0');
  document.getElementById('pomTimerDisplay').textContent = `${m}:${s}`;
}

function togglePomodoro() {
  const btn = document.getElementById('pomBtn');
  if (pomodoroRunning) {
    clearInterval(pomodoroInterval);
    pomodoroRunning = false;
    btn.textContent = '▶';
  } else {
    pomodoroRunning = true;
    btn.textContent = '⏸';
    pomodoroInterval = setInterval(() => {
      pomodoroSeconds--;
      updatePomDisplay();
      if (pomodoroSeconds <= 0) {
        clearInterval(pomodoroInterval);
        pomodoroRunning = false;
        btn.textContent = '▶';
        pomodoroSeconds = 25 * 60;
        updatePomDisplay();
        if (Notification.permission === 'granted') {
          new Notification('🍅 Pomodoro Complete!', { body: 'Time for a 5-minute break!' });
        } else {
          alert('🍅 Pomodoro complete! Take a 5-minute break.');
        }
      }
    }, 1000);
  }
}

function resetPomodoro() {
  clearInterval(pomodoroInterval);
  pomodoroRunning = false;
  pomodoroSeconds = 25 * 60;
  document.getElementById('pomBtn').textContent = '▶';
  updatePomDisplay();
}

/* ─── AI CHATBOT ─── */
let chatHistory = [];

async function sendChat() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;
  input.value = '';
  appendMessage(msg, 'user');
  chatHistory.push({ role: 'user', content: msg });
  appendTyping();

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1000,
        system: 'You are StudyAI, a friendly and knowledgeable study assistant. Help students understand concepts, create study plans, explain topics clearly, and encourage them. Keep responses concise and conversational (2-4 sentences unless a detailed explanation is needed). Use emojis sparingly to keep the tone friendly.',
        messages: chatHistory
      })
    });
    removeTyping();
    const data = await response.json();
    const reply = data.content.map(b => b.text || '').join('');
    appendMessage(reply, 'ai');
    chatHistory.push({ role: 'assistant', content: reply });
  } catch (err) {
    removeTyping();
    const fallback = getFallbackResponse(msg);
    appendMessage(fallback, 'ai');
    chatHistory.push({ role: 'assistant', content: fallback });
  }
}

function getFallbackResponse(msg) {
  const lower = msg.toLowerCase();
  if (lower.includes('photosynthesis')) return 'Photosynthesis is the process by which plants use sunlight, water, and CO₂ to produce glucose and oxygen. It happens in the chloroplasts, specifically using chlorophyll to capture light energy. 🌿';
  if (lower.includes('plan') || lower.includes('schedule')) return 'A great study plan: dedicate 2-3 hours daily, break subjects into 25-min Pomodoro sessions, review notes within 24h, and do weekly cumulative reviews. Consistency beats cramming! 📅';
  if (lower.includes('quiz') || lower.includes('exam')) return "For exam prep: use active recall (test yourself), spaced repetition, practice past papers, and teach concepts to others. The testing effect is one of the most powerful study strategies! 🏆";
  if (lower.includes('stress') || lower.includes('anxious')) return "Study stress is real! Try the 5-4-3-2-1 grounding technique, take regular breaks, exercise, and remember — you've prepared for this. One step at a time. 💙";
  return "That's a great question! I'd suggest breaking it down into smaller parts, connecting it to what you already know, and then testing yourself on it. Use the tools in the sidebar to create a summary or quiz on this topic! 🚀";
}

function appendMessage(text, sender) {
  const container = document.getElementById('chatContainer');
  const div = document.createElement('div');
  div.className = `chat-message ${sender === 'user' ? 'user-message' : 'ai-message'}`;
  div.innerHTML = `
    <div class="message-avatar">${sender === 'user' ? '👤' : '🤖'}</div>
    <div class="message-content"><p>${text.replace(/\n/g, '<br>')}</p></div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function appendTyping() {
  const container = document.getElementById('chatContainer');
  const div = document.createElement('div');
  div.className = 'chat-message ai-message';
  div.id = 'typingMsg';
  div.innerHTML = `
    <div class="message-avatar">🤖</div>
    <div class="message-content">
      <div class="typing-indicator">
        <div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>
      </div>
    </div>
  `;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function removeTyping() {
  const el = document.getElementById('typingMsg');
  if (el) el.remove();
}

function sendSuggestion(btn) {
  document.getElementById('chatInput').value = btn.textContent;
  sendChat();
}

/* ─── INIT ─── */
document.addEventListener('DOMContentLoaded', () => {
  updatePomDisplay();
  renderTasks();
  if (Notification.permission === 'default') Notification.requestPermission();

  // Set today's date as min for task deadline
  const today = new Date().toISOString().split('T')[0];
  const deadlineInput = document.getElementById('taskDeadline');
  if (deadlineInput) deadlineInput.min = today;
});

/* ─── FEATURES SECTION SCROLL on #features link ─── */
document.querySelectorAll('a[href="#features"]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
  });
});