/**
 * ============================================
 * ISLOMBEK IELTS - PROFESSIONAL PLATFORM
 * Full-featured IELTS Preparation System
 * ============================================
 * Features:
 * - Google/Telegram Auth
 * - Jitsi Live Classes
 * - AI Analytics (Gemini/OpenAI)
 * - Real IELTS Tests
 * - Progress Tracking
 * - 7-Day Learning Plan
 * ============================================
 */

// ==================== CONFIGURATION ====================
const CONFIG = {
    APP_NAME: 'Islombek IELTS',
    VERSION: '2.0.0',
    
    // Storage Keys
    STORAGE: {
        user: 'islombek_user',
        results: 'islombek_results',
        settings: 'islombek_settings',
        history: 'islombek_history'
    },
    
    // Default Firebase Config (user can override)
    FIREBASE: {
        apiKey: "",
        authDomain: "",
        projectId: "",
        storageBucket: "",
        messagingSenderId: "",
        appId: ""
    },
    
    // Jitsi Config
    JITSI: {
        domain: 'meet.jit.si',
        defaultRoom: 'Islombek-IELTS-Class'
    }
};

// ==================== STATE ====================
const state = {
    user: null,
    currentPage: 'home',
    pageHistory: [],
    currentTest: null,
    answers: {},
    timer: null,
    timeLeft: 0,
    isRecording: false,
    recognition: null,
    transcript: '',
    jitsiApi: null,
    settings: {},
    results: []
};

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', async () => {
    // Load saved data
    loadSettings();
    loadUser();
    loadResults();
    
    // Initialize components
    initSpeechRecognition();
    initFirebase();
    
    // Setup event listeners
    setupEventListeners();
    
    // Update UI
    updateAuthUI();
    updateResultsUI();
    
    // Hide loading screen
    setTimeout(() => {
        document.getElementById('loading-screen')?.classList.add('hidden');
    }, 1500);
    
    // Word count for writing
    const writingAnswer = document.getElementById('writing-answer');
    if (writingAnswer) {
        writingAnswer.addEventListener('input', updateWordCount);
    }
});

function setupEventListeners() {
    // AI Chat enter key
    const aiInput = document.getElementById('ai-input');
    if (aiInput) {
        aiInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendAiMessage();
        });
    }
    
    // Chat message enter key
    const chatMessage = document.getElementById('chat-message');
    if (chatMessage) {
        chatMessage.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendChatMessage();
        });
    }
}

// ==================== STORAGE FUNCTIONS ====================
function loadSettings() {
    try {
        state.settings = JSON.parse(localStorage.getItem(CONFIG.STORAGE.settings) || '{}');
        
        // Load API keys to inputs if exists
        if (state.settings.gemini_api_key) {
            const input = document.getElementById('gemini-api-key');
            if (input) input.value = state.settings.gemini_api_key;
        }
        if (state.settings.openai_api_key) {
            const input = document.getElementById('openai-api-key');
            if (input) input.value = state.settings.openai_api_key;
        }
    } catch (e) {
        console.error('Error loading settings:', e);
        state.settings = {};
    }
}

function saveSettings() {
    const geminiKey = document.getElementById('gemini-api-key')?.value || '';
    const openaiKey = document.getElementById('openai-api-key')?.value || '';
    const firebaseConfig = document.getElementById('firebase-config')?.value || '';
    
    state.settings = {
        gemini_api_key: geminiKey,
        openai_api_key: openaiKey,
        firebase_config: firebaseConfig
    };
    
    localStorage.setItem(CONFIG.STORAGE.settings, JSON.stringify(state.settings));
    showToast('Sozlamalar saqlandi! ✅', 'success');
    closeModal('settings');
    
    // Reinitialize Firebase if config changed
    if (firebaseConfig) {
        try {
            const config = JSON.parse(firebaseConfig);
            initFirebase(config);
        } catch (e) {
            console.error('Invalid Firebase config');
        }
    }
}

function loadUser() {
    try {
        state.user = JSON.parse(localStorage.getItem(CONFIG.STORAGE.user));
    } catch (e) {
        state.user = null;
    }
}

function saveUser(user) {
    state.user = user;
    localStorage.setItem(CONFIG.STORAGE.user, JSON.stringify(user));
    updateAuthUI();
}

function loadResults() {
    try {
        state.results = JSON.parse(localStorage.getItem(CONFIG.STORAGE.results) || '[]');
    } catch (e) {
        state.results = [];
    }
}

function saveResult(type, bandScore, details = {}) {
    const result = {
        id: Date.now(),
        type,
        band_score: bandScore,
        details,
        date: new Date().toISOString(),
        user_id: state.user?.id || 'guest'
    };
    
    state.results.unshift(result);
    if (state.results.length > 100) state.results.pop();
    
    localStorage.setItem(CONFIG.STORAGE.results, JSON.stringify(state.results));
    updateResultsUI();
    
    return result;
}

// ==================== FIREBASE INITIALIZATION ====================
function initFirebase(customConfig = null) {
    try {
        const config = customConfig || (state.settings.firebase_config ? JSON.parse(state.settings.firebase_config) : null);
        
        if (config && config.apiKey) {
            if (!firebase.apps.length) {
                firebase.initializeApp(config);
            }
            console.log('Firebase initialized');
        }
    } catch (e) {
        console.log('Firebase not configured:', e.message);
    }
}

// ==================== AUTHENTICATION ====================
function updateAuthUI() {
    const userArea = document.getElementById('user-area');
    const authButtons = document.getElementById('auth-buttons');
    
    if (state.user) {
        if (userArea) {
        userArea.innerHTML = `
                <div class="user-info">
                    <img src="${state.user.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(state.user.name)}" 
                         alt="${state.user.name}" class="user-avatar">
                    <span class="user-name">${state.user.name}</span>
                    <button class="btn-icon" onclick="logout()" title="Chiqish">
                    <i class="fas fa-sign-out-alt"></i>
                </button>
            </div>
        `;
        }
        if (authButtons) {
            authButtons.style.display = 'none';
        }
    } else {
        if (userArea) {
        userArea.innerHTML = `
                <button class="btn btn-primary btn-sm" onclick="openModal('settings')">
                <i class="fas fa-sign-in-alt"></i> Kirish
            </button>
        `;
    }
        if (authButtons) {
            authButtons.style.display = 'flex';
        }
    }
    
    // Update user profile in settings
    const userProfile = document.getElementById('user-profile');
    if (userProfile) {
        if (state.user) {
            userProfile.innerHTML = `
                <div class="profile-card">
                    <img src="${state.user.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(state.user.name)}" 
                         alt="${state.user.name}" class="profile-avatar">
                    <h4>${state.user.name}</h4>
                    <p>${state.user.email || ''}</p>
                    <button class="btn btn-secondary" onclick="logout()">
                        <i class="fas fa-sign-out-alt"></i> Chiqish
                    </button>
                </div>
            `;
        } else {
            userProfile.innerHTML = `
                <p style="text-align: center; color: var(--text-muted);">Tizimga kiring</p>
                <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 20px;">
                    <button class="btn btn-google" onclick="loginWithGoogle()">
                        <i class="fab fa-google"></i> Google bilan kirish
                    </button>
                    <button class="btn btn-telegram" onclick="loginWithTelegram()">
                        <i class="fab fa-telegram"></i> Telegram bilan kirish
                    </button>
                </div>
            `;
        }
    }
}

async function loginWithGoogle() {
    try {
        if (!firebase.apps.length) {
            // Demo mode without Firebase
            const demoUser = {
                id: 'demo_' + Date.now(),
                name: 'Demo User',
                email: 'demo@islombek-ielts.uz',
                photoURL: null,
                provider: 'demo'
            };
            saveUser(demoUser);
            showToast('Demo rejimda kirdingiz! Firebase sozlang to\'liq ishlashi uchun.', 'warning');
        return;
    }
    
        const provider = new firebase.auth.GoogleAuthProvider();
        const result = await firebase.auth().signInWithPopup(provider);
        
        const user = {
            id: result.user.uid,
            name: result.user.displayName,
            email: result.user.email,
            photoURL: result.user.photoURL,
            provider: 'google'
        };
        
        saveUser(user);
        showToast(`Xush kelibsiz, ${user.name}! 🎉`, 'success');
        
    } catch (error) {
        console.error('Google login error:', error);
        
        // Fallback to demo mode
        const demoUser = {
            id: 'demo_' + Date.now(),
            name: 'Demo User',
            email: 'demo@example.com',
            photoURL: null,
            provider: 'demo'
        };
        saveUser(demoUser);
        showToast('Demo rejimda kirdingiz!', 'success');
    }
}

function loginWithTelegram() {
    // Telegram Login Widget would be integrated here
    // For now, show instructions
    showToast('Telegram login uchun @BotFather dan bot yarating va sozlang', 'info');
    
    // Demo login
    const demoUser = {
        id: 'tg_' + Date.now(),
        name: 'Telegram User',
        email: null,
        photoURL: null,
        provider: 'telegram'
    };
    saveUser(demoUser);
    showToast('Demo Telegram user sifatida kirdingiz!', 'success');
}

function logout() {
    state.user = null;
    localStorage.removeItem(CONFIG.STORAGE.user);
    
    if (firebase.apps.length) {
        firebase.auth().signOut();
    }
    
    updateAuthUI();
    showToast('Chiqildi', 'info');
}

// ==================== NAVIGATION ====================
function showPage(pageId) {
    // Save to history
    if (state.currentPage !== pageId) {
        state.pageHistory.push(state.currentPage);
    }
    
    state.currentPage = pageId;
    
    // Update pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(pageId)?.classList.add('active');
    
    // Update nav links
    document.querySelectorAll('.nav-link').forEach(l => {
        l.classList.toggle('active', l.dataset.page === pageId);
    });
    
    // Show/hide back button
    const backBtn = document.getElementById('back-btn');
    if (backBtn) {
        backBtn.style.display = pageId === 'home' ? 'none' : 'flex';
    }
    
    // Close mobile menu
    document.getElementById('nav-links')?.classList.remove('active');
    
    // Scroll to top
    window.scrollTo(0, 0);
    
    // Page-specific actions
    if (pageId === 'results') {
        updateResultsUI();
    }
}

function goBack() {
    if (state.pageHistory.length > 0) {
        const prevPage = state.pageHistory.pop();
        showPage(prevPage);
        state.pageHistory.pop(); // Remove the page we just went to
    } else {
        showPage('home');
    }
}

function toggleMobileMenu() {
    document.getElementById('nav-links')?.classList.toggle('active');
}

// ==================== MODALS ====================
function openModal(name) {
    document.getElementById(`${name}-modal`)?.classList.add('active');
}

function closeModal(name) {
    document.getElementById(`${name}-modal`)?.classList.remove('active');
}

function showSettingsTab(tab) {
    document.querySelectorAll('.settings-tab').forEach(t => {
        t.classList.toggle('active', t.textContent.toLowerCase().includes(tab));
    });
    
    document.getElementById('settings-api').style.display = tab === 'api' ? 'block' : 'none';
    document.getElementById('settings-account').style.display = tab === 'account' ? 'block' : 'none';
}

// ==================== READING TEST ====================
const READING_TESTS = [
    {
        id: 'reading_1',
        title: 'The Impact of Climate Change on Global Agriculture',
        passage: `<p><strong>The Impact of Climate Change on Global Agriculture</strong></p>
        
<p>Climate change represents one of the most significant challenges facing global agriculture in the 21st century. Rising temperatures, shifting precipitation patterns, and an increase in extreme weather events are already affecting crop yields and food security worldwide.</p>

<p>According to the Intergovernmental Panel on Climate Change (IPCC), global temperatures have risen by approximately 1.1°C since the pre-industrial era. This warming trend is expected to continue, with projections suggesting an increase of 1.5°C to 4.5°C by the end of the century, depending on emission scenarios.</p>

<p>The agricultural sector is particularly vulnerable to these changes. Crops have optimal temperature ranges for growth, and even small deviations can significantly impact yields. For example, wheat yields decline by approximately 6% for every 1°C increase in temperature. Similarly, rice and maize show reduced productivity under heat stress conditions.</p>

<p>Water availability is another critical concern. Changes in precipitation patterns are leading to more frequent droughts in some regions and flooding in others. The World Bank estimates that by 2050, water scarcity could reduce agricultural GDP by up to 6% in some countries.</p>

<p>However, the impacts of climate change on agriculture are not uniform across the globe. While tropical and subtropical regions are expected to experience declining crop yields, some temperate regions may actually benefit from longer growing seasons and the ability to cultivate crops that were previously unsuitable for their climate.</p>

<p>Adaptation strategies are being developed and implemented worldwide. These include developing drought-resistant crop varieties, improving irrigation efficiency, adjusting planting dates, and diversifying crop portfolios. Some farmers are also exploring vertical farming and controlled environment agriculture as ways to reduce climate vulnerability.</p>

<p>Despite these efforts, experts warn that without significant reductions in greenhouse gas emissions, the agricultural sector will face increasingly severe challenges. The Food and Agriculture Organization (FAO) estimates that global food production needs to increase by 60% by 2050 to meet the demands of a growing population, making climate adaptation in agriculture more critical than ever.</p>`,
        questions: [
            { id: 1, type: 'multiple_choice', question: 'According to the passage, by how much have global temperatures risen since the pre-industrial era?', options: ['0.5°C', '1.1°C', '1.5°C', '2.0°C'], correct: 1 },
            { id: 2, type: 'multiple_choice', question: 'What happens to wheat yields for every 1°C increase in temperature?', options: ['They increase by 6%', 'They decline by 6%', 'They remain stable', 'They decline by 10%'], correct: 1 },
            { id: 3, type: 'true_false_ng', question: 'All regions of the world will experience negative effects from climate change on agriculture.', correct: 'FALSE' },
            { id: 4, type: 'true_false_ng', question: 'The World Bank has made predictions about water scarcity affecting agricultural GDP.', correct: 'TRUE' },
            { id: 5, type: 'true_false_ng', question: 'Vertical farming is mentioned as a traditional farming method.', correct: 'FALSE' },
            { id: 6, type: 'fill_blank', question: 'The IPCC stands for Intergovernmental Panel on Climate _______.', correct: 'Change' },
            { id: 7, type: 'fill_blank', question: 'Global food production needs to increase by _______% by 2050.', correct: '60' },
            { id: 8, type: 'multiple_choice', question: 'Which organization estimates future food production needs?', options: ['IPCC', 'World Bank', 'FAO', 'United Nations'], correct: 2 },
            { id: 9, type: 'true_false_ng', question: 'Temperate regions will only experience negative effects from climate change.', correct: 'FALSE' },
            { id: 10, type: 'multiple_choice', question: 'Which is NOT mentioned as an adaptation strategy?', options: ['Drought-resistant crops', 'Improved irrigation', 'Genetic modification', 'Diversifying crops'], correct: 2 }
        ]
    }
];

function startReadingTest() {
    const test = READING_TESTS[0];
    state.currentTest = test;
    state.answers = {};
    
    const content = document.getElementById('reading-content');
    content.innerHTML = `
        <div class="reading-container">
            <div class="passage-area">
                <h3><i class="fas fa-book"></i> ${test.title}</h3>
                <div class="passage-text">${test.passage}</div>
            </div>
            <div class="questions-area">
                <h3><i class="fas fa-question-circle"></i> Savollar (${test.questions.length} ta)</h3>
                ${test.questions.map((q, i) => renderQuestion(q, i + 1)).join('')}
                <div class="submit-area">
                    <button class="btn btn-primary btn-lg" onclick="submitReadingTest()">
                        <i class="fas fa-check-circle"></i> Testni Yakunlash
                    </button>
                </div>
            </div>
        </div>
    `;
    
    startTimer(60, 'reading-timer');
}

function renderQuestion(q, num) {
    let answerHtml = '';
    
    if (q.type === 'multiple_choice') {
        answerHtml = `
            <div class="options-list">
                ${q.options.map((opt, i) => `
                    <label class="option-item" onclick="selectOption(${q.id}, ${i})">
                        <input type="radio" name="q${q.id}" value="${i}">
                        <span class="option-radio"></span>
                        <span>${String.fromCharCode(65 + i)}. ${opt}</span>
                    </label>
                `).join('')}
            </div>
        `;
    } else if (q.type === 'true_false_ng') {
        answerHtml = `
            <div class="tf-options">
                <button class="tf-btn" onclick="selectTF(${q.id}, 'TRUE')">TRUE</button>
                <button class="tf-btn" onclick="selectTF(${q.id}, 'FALSE')">FALSE</button>
                <button class="tf-btn" onclick="selectTF(${q.id}, 'NOT GIVEN')">NOT GIVEN</button>
            </div>
        `;
    } else if (q.type === 'fill_blank') {
        answerHtml = `
            <input type="text" class="fill-input" placeholder="Javobingizni yozing..." 
                   oninput="state.answers['${q.id}'] = this.value" id="answer-${q.id}">
        `;
    }
    
    return `
        <div class="question-item" id="question-${q.id}">
            <div class="question-header-row">
            <span class="question-num">${num}</span>
                <span class="question-type">${q.type.replace('_', ' ').toUpperCase()}</span>
            </div>
            <p class="question-text">${q.question}</p>
            ${answerHtml}
        </div>
    `;
}

function selectOption(qId, optIndex) {
    state.answers[qId] = optIndex;
    document.querySelectorAll(`#question-${qId} .option-item`).forEach((el, i) => {
        el.classList.toggle('selected', i === optIndex);
    });
}

function selectTF(qId, value) {
    state.answers[qId] = value;
    document.querySelectorAll(`#question-${qId} .tf-btn`).forEach(el => {
        el.classList.toggle('selected', el.textContent === value);
    });
}

async function submitReadingTest() {
    stopTimer();
    
    const test = state.currentTest;
    let correct = 0;
    const details = [];
    
    test.questions.forEach(q => {
        const userAnswer = state.answers[q.id];
        let isCorrect = false;
        
        if (q.type === 'multiple_choice') {
            isCorrect = userAnswer === q.correct;
        } else if (q.type === 'true_false_ng') {
            isCorrect = userAnswer === q.correct;
        } else if (q.type === 'fill_blank') {
            isCorrect = (userAnswer || '').toLowerCase().trim() === q.correct.toLowerCase().trim();
        }
        
        if (isCorrect) correct++;
        details.push({ 
            question: q.question,
            userAnswer: userAnswer ?? 'Javob berilmadi', 
            correctAnswer: q.correct, 
            isCorrect 
        });
    });
    
    const bandScore = calculateBandScore(correct, test.questions.length);
    
    // Save result
    saveResult('reading', bandScore, { correct, total: test.questions.length, details });
    
    // Get AI analysis
    const analysis = await getAIAnalysis('reading', bandScore, details);
    
    // Show results
    showTestFeedback('Reading', bandScore, correct, test.questions.length, details, analysis);
}

// ==================== LISTENING TEST ====================
const LISTENING_TESTS = [
    {
        id: 'listening_1',
        title: 'University Library Tour',
        // Real IELTS-style audio would be here
        audio_url: 'https://www.learnenglish.britishcouncil.org/sites/podcasts/files/LearnEnglish-Reading-B2-A-quiet-ستplace-to-work.mp3',
        questions: [
            { id: 1, type: 'fill_blank', question: 'The library is open from _______ am to 10 pm on weekdays.', correct: '8' },
            { id: 2, type: 'multiple_choice', question: 'How many books can students borrow at one time?', options: ['5', '10', '15', '20'], correct: 1 },
            { id: 3, type: 'fill_blank', question: 'The computer lab is located on the _______ floor.', correct: 'second' },
            { id: 4, type: 'multiple_choice', question: 'What is the fine for late returns?', options: ['$0.50 per day', '$1 per day', '$2 per day', '$5 per day'], correct: 1 },
            { id: 5, type: 'true_false_ng', question: 'Students can reserve study rooms online.', correct: 'TRUE' },
            { id: 6, type: 'fill_blank', question: 'The library has _______ group study rooms.', correct: '12' },
            { id: 7, type: 'multiple_choice', question: 'When is the library closed?', options: ['Sundays', 'Public holidays', 'Never', 'Weekends'], correct: 1 },
            { id: 8, type: 'true_false_ng', question: 'Food and drinks are allowed in all areas of the library.', correct: 'FALSE' }
        ]
    }
];

let uploadedAudio = null;

function handleAudioUpload(event) {
    const file = event.target.files[0];
    if (file) {
        uploadedAudio = URL.createObjectURL(file);
        showToast('Audio fayl yuklandi! ✅', 'success');
        
        // Update upload area
        const uploadArea = document.getElementById('audio-upload-area');
        if (uploadArea) {
            uploadArea.innerHTML = `
                <i class="fas fa-check-circle" style="color: var(--success);"></i>
                <p>${file.name}</p>
                <audio controls src="${uploadedAudio}" style="margin-top: 10px; width: 100%;"></audio>
            `;
        }
    }
}

function startListeningTest() {
    const test = LISTENING_TESTS[0];
    state.currentTest = test;
    state.answers = {};
    
    const audioSrc = uploadedAudio || test.audio_url;
    
    const content = document.getElementById('listening-content');
    content.innerHTML = `
        <div class="listening-test-container">
            <div class="audio-section">
                <div class="audio-card">
                    <h3><i class="fas fa-headphones"></i> Audio Player</h3>
                    <p class="audio-warning"><i class="fas fa-exclamation-triangle"></i> Audio faqat bir marta ijro etiladi!</p>
                    <audio id="listening-audio" controls controlsList="nodownload">
                        <source src="${audioSrc}" type="audio/mpeg">
                Brauzeringiz audio qo'llab-quvvatlamaydi
            </audio>
        </div>
            </div>
            
        <div class="questions-area" style="max-height: none;">
                <h3><i class="fas fa-question-circle"></i> Savollar (${test.questions.length} ta)</h3>
            ${test.questions.map((q, i) => renderQuestion(q, i + 1)).join('')}
            <div class="submit-area">
                <button class="btn btn-primary btn-lg" onclick="submitListeningTest()">
                        <i class="fas fa-check-circle"></i> Testni Yakunlash
                </button>
                </div>
            </div>
        </div>
    `;
    
    startTimer(30, 'listening-timer');
}

async function submitListeningTest() {
    stopTimer();
    
    const test = state.currentTest;
    let correct = 0;
    const details = [];
    
    test.questions.forEach(q => {
        const userAnswer = state.answers[q.id];
        let isCorrect = false;
        
        if (q.type === 'multiple_choice') {
            isCorrect = userAnswer === q.correct;
        } else if (q.type === 'true_false_ng') {
            isCorrect = userAnswer === q.correct;
        } else if (q.type === 'fill_blank') {
            isCorrect = (userAnswer || '').toLowerCase().trim() === q.correct.toLowerCase().trim();
        }
        
        if (isCorrect) correct++;
        details.push({ 
            question: q.question,
            userAnswer: userAnswer ?? 'Javob berilmadi', 
            correctAnswer: q.correct, 
            isCorrect 
        });
    });
    
    const bandScore = calculateBandScore(correct, test.questions.length);
    saveResult('listening', bandScore, { correct, total: test.questions.length, details });
    
    const analysis = await getAIAnalysis('listening', bandScore, details);
    showTestFeedback('Listening', bandScore, correct, test.questions.length, details, analysis);
}

// ==================== WRITING ====================
const WRITING_TASKS = {
    task1: {
        title: 'Task 1 - Report/Letter',
        question: 'The chart below shows the percentage of households with access to the internet in three different countries between 2005 and 2020. Summarize the information by selecting and reporting the main features, and make comparisons where relevant.',
        minWords: 150,
        time: 20
    },
    task2: {
        title: 'Task 2 - Essay',
        question: 'Some people believe that universities should focus on providing academic skills, while others think they should prepare students for employment. Discuss both views and give your own opinion.',
        minWords: 250,
        time: 40
    }
};

let currentWritingTask = 'task2';

function selectWritingTask(task) {
    currentWritingTask = task;
    
    document.querySelectorAll('.task-tab').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.toLowerCase().includes(task.slice(-1)));
    });
    
    const taskData = WRITING_TASKS[task];
    document.getElementById('writing-question').innerHTML = `
        <div class="question-header">
        <h3>${taskData.title}</h3>
            <span class="time-suggestion">${taskData.time} daqiqa tavsiya etiladi</span>
        </div>
        <p>${taskData.question}</p>
        <p class="word-req"><i class="fas fa-info-circle"></i> Write at least ${taskData.minWords} words.</p>
    `;
    
    // Update word counter target
    const target = document.querySelector('.word-counter .target');
    if (target) target.textContent = `/ ${taskData.minWords}`;
}

function updateWordCount() {
    const text = document.getElementById('writing-answer')?.value || '';
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const countEl = document.getElementById('word-count');
    if (countEl) {
        countEl.textContent = words;
        countEl.style.color = words >= WRITING_TASKS[currentWritingTask].minWords ? 'var(--success)' : 'var(--primary)';
    }
}

function clearWriting() {
    const textarea = document.getElementById('writing-answer');
    if (textarea) {
        textarea.value = '';
        updateWordCount();
    }
}

async function submitWriting() {
    const answer = document.getElementById('writing-answer')?.value || '';
    const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;
    const minWords = WRITING_TASKS[currentWritingTask].minWords;
    
    if (wordCount < 50) {
        showToast('Kamida 50 so\'z yozing!', 'error');
        return;
    }
    
    showToast('AI tahlil qilmoqda... 🤖', 'info');
    
    // Get AI feedback
    const feedback = await analyzeWritingWithAI(answer, currentWritingTask, wordCount, minWords);
    
    // Save result
    saveResult('writing', feedback.band_score, { 
        task: currentWritingTask,
        wordCount, 
        minWords,
        criteria: feedback.criteria 
    });
    
    showWritingFeedback(feedback);
}

async function analyzeWritingWithAI(text, taskType, wordCount, minWords) {
    const apiKey = state.settings.gemini_api_key;
    
    if (apiKey) {
        try {
            const prompt = `You are an expert IELTS Writing examiner. Analyze this ${taskType.toUpperCase()} response.

Task: ${WRITING_TASKS[taskType].question}

Student's Answer (${wordCount} words):
${text}

Provide your response in this exact JSON format:
{
    "band_score": 6.5,
    "criteria": {
        "task_achievement": 6.5,
        "coherence_cohesion": 6.5,
        "lexical_resource": 6.5,
        "grammatical_range": 6.5
    },
    "feedback": {
        "strengths": ["strength 1", "strength 2"],
        "weaknesses": ["weakness 1", "weakness 2"],
        "suggestions": ["suggestion 1", "suggestion 2"]
    },
    "summary": "Overall summary in Uzbek language"
}

Be strict but fair. Provide actionable feedback.`;

            const response = await callGeminiAPI(prompt, apiKey);
            if (response) {
                const jsonMatch = response.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        return JSON.parse(jsonMatch[0]);
                    }
                }
            } catch (e) {
            console.error('AI analysis error:', e);
            }
    }
    
    // Fallback local scoring
    return generateLocalWritingFeedback(text, wordCount, minWords);
}

function generateLocalWritingFeedback(text, wordCount, minWords) {
    let score = 5.0;
    
    if (wordCount >= minWords) score += 0.5;
    if (wordCount >= minWords * 1.2) score += 0.5;
    if (text.split('.').length > 5) score += 0.5;
    if (text.includes('However') || text.includes('Moreover') || text.includes('Furthermore')) score += 0.5;
    
    score = Math.min(score, 7.5);
    
    return {
        band_score: score,
        criteria: {
            task_achievement: score,
            coherence_cohesion: score - 0.5,
            lexical_resource: score,
            grammatical_range: score - 0.5
        },
        feedback: {
            strengths: ['Mavzuga mos yozilgan', 'Asosiy fikrlar mavjud'],
            weaknesses: ['Ko\'proq linking words ishlatish kerak', 'Complex sentences kam'],
            suggestions: ['Har bir paragrafda bitta asosiy fikr bo\'lsin', 'Introduction va Conclusion aniq bo\'lsin']
        },
        summary: `So'zlar soni: ${wordCount}/${minWords}. ${wordCount >= minWords ? 'Yetarli' : 'Ko\'proq yozing'}. To'liq AI tahlil uchun Gemini API key kiriting.`
    };
}

function showWritingFeedback(data) {
    const content = document.getElementById('feedback-content');
    
    content.innerHTML = `
        <div class="feedback-score-section">
            <div class="feedback-ring">${data.band_score}</div>
            <h3>Writing Band Score</h3>
        </div>
        
            <div class="criteria-grid">
                <div class="criteria-item">
                <div class="criteria-name">Task Achievement</div>
                <div class="criteria-score">${data.criteria?.task_achievement || '-'}</div>
                </div>
                <div class="criteria-item">
                <div class="criteria-name">Coherence & Cohesion</div>
                <div class="criteria-score">${data.criteria?.coherence_cohesion || '-'}</div>
                </div>
                <div class="criteria-item">
                <div class="criteria-name">Lexical Resource</div>
                <div class="criteria-score">${data.criteria?.lexical_resource || '-'}</div>
                </div>
                <div class="criteria-item">
                <div class="criteria-name">Grammatical Range</div>
                <div class="criteria-score">${data.criteria?.grammatical_range || '-'}</div>
            </div>
        </div>
        
        ${data.feedback ? `
            <div class="feedback-details">
                <div class="feedback-section success">
                    <h4><i class="fas fa-check-circle"></i> Kuchli tomonlar</h4>
                    <ul>${(data.feedback.strengths || []).map(s => `<li>${s}</li>`).join('')}</ul>
                </div>
                <div class="feedback-section warning">
                    <h4><i class="fas fa-exclamation-circle"></i> Yaxshilash kerak</h4>
                    <ul>${(data.feedback.weaknesses || []).map(w => `<li>${w}</li>`).join('')}</ul>
                </div>
                <div class="feedback-section info">
                    <h4><i class="fas fa-lightbulb"></i> Tavsiyalar</h4>
                    <ul>${(data.feedback.suggestions || []).map(s => `<li>${s}</li>`).join('')}</ul>
                </div>
            </div>
        ` : ''}
        
        <div class="feedback-summary">
            <p>${data.summary || ''}</p>
        </div>
    `;
    
    openModal('feedback');
    updateResultsUI();
}

// ==================== SPEAKING ====================
const SPEAKING_QUESTIONS = {
    part1: [
        "What is your full name?",
        "Where are you from?",
        "Do you work or study?",
        "What do you like about your hometown?",
        "How do you usually spend your weekends?",
        "Do you prefer reading books or watching movies?",
        "What kind of music do you like?"
    ],
    part2: [
        "Describe a book that you have read recently. You should say: what the book was about, why you decided to read it, how long it took you to read, and explain what you liked or disliked about the book.",
        "Describe a memorable journey you have taken. You should say: where you went, who you went with, what you did there, and explain why it was memorable."
    ],
    part3: [
        "How has technology changed the way people read books?",
        "Do you think traditional books will disappear in the future?",
        "What are the advantages and disadvantages of e-books?",
        "How important is reading for children's development?"
    ]
};

let currentSpeakingPart = 'part1';
let currentQuestionIndex = 0;

function selectSpeakingPart(part) {
    currentSpeakingPart = part;
    currentQuestionIndex = 0;
    
    document.querySelectorAll('.part-tab').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.toLowerCase().replace(' ', '') === part);
    });
    
    updateSpeakingQuestion();
}

function updateSpeakingQuestion() {
    const questions = SPEAKING_QUESTIONS[currentSpeakingPart];
    const q = questions[currentQuestionIndex % questions.length];
    
    const partNames = { 
        part1: 'Part 1: Introduction & Interview', 
        part2: 'Part 2: Long Turn (Cue Card)', 
        part3: 'Part 3: Discussion' 
    };
    
    document.getElementById('speaking-question').innerHTML = `
        <div class="question-badge">${partNames[currentSpeakingPart]}</div>
        <p id="current-speaking-q">${q}</p>
    `;
    
    document.getElementById('transcript-box')?.classList.remove('active');
    state.transcript = '';
    document.getElementById('transcript-text').textContent = '';
}

function initSpeechRecognition() {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        state.recognition = new SpeechRecognition();
        state.recognition.continuous = true;
        state.recognition.interimResults = true;
        state.recognition.lang = 'en-US';
        
        state.recognition.onresult = (event) => {
            let transcript = '';
            for (let i = 0; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            state.transcript = transcript;
            document.getElementById('transcript-text').textContent = transcript;
            
            // Animate visualizer
            animateVisualizer();
        };
        
        state.recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            stopRecording();
            showToast('Ovoz yozishda xatolik: ' + event.error, 'error');
        };
        
        state.recognition.onend = () => {
            if (state.isRecording) {
                state.recognition.start();
            }
        };
    }
}

function animateVisualizer() {
    const bars = document.querySelectorAll('.visualizer-bar');
    bars.forEach(bar => {
        const height = Math.random() * 50 + 10;
        bar.style.height = height + 'px';
        bar.style.background = 'var(--primary)';
    });
}

function toggleRecording() {
    if (state.isRecording) {
        stopRecording();
    } else {
        startRecording();
    }
}

function startRecording() {
    if (!state.recognition) {
        showToast('Brauzeringiz ovoz yozishni qo\'llab-quvvatlamaydi', 'error');
        return;
    }
    
    state.isRecording = true;
    state.transcript = '';
    
    document.getElementById('mic-button')?.classList.add('recording');
    document.getElementById('mic-status').textContent = '🔴 Yozilmoqda... Bosing to\'xtatish uchun';
    document.getElementById('transcript-box')?.classList.add('active');
    
    state.recognition.start();
}

function stopRecording() {
    state.isRecording = false;
    
    document.getElementById('mic-button')?.classList.remove('recording');
    document.getElementById('mic-status').textContent = 'Bosing va gapiring';
    
    // Reset visualizer
    document.querySelectorAll('.visualizer-bar').forEach(bar => {
        bar.style.height = '20px';
        bar.style.background = 'var(--border)';
    });
    
    if (state.recognition) {
        state.recognition.stop();
    }
}

function handleSpeakingUpload(event) {
    const file = event.target.files[0];
    if (file) {
        showToast('Audio fayl yuklandi! Transkript qilish uchun AI kerak.', 'info');
        // In production, this would upload to a speech-to-text service
    }
}

async function submitSpeaking() {
    if (!state.transcript.trim()) {
        showToast('Avval gapiring yoki audio yuklang!', 'error');
        return;
    }
    
    showToast('AI tahlil qilmoqda... 🤖', 'info');
    
    const feedback = await analyzeSpeakingWithAI(state.transcript, currentSpeakingPart);
    
    saveResult('speaking', feedback.band_score, {
        part: currentSpeakingPart,
        transcript: state.transcript,
        wordCount: state.transcript.split(' ').length
    });
    
    showSpeakingFeedback(feedback);
    
    // Move to next question
    currentQuestionIndex++;
    setTimeout(updateSpeakingQuestion, 500);
}

async function analyzeSpeakingWithAI(transcript, part) {
    const apiKey = state.settings.gemini_api_key;
    
    if (apiKey) {
        try {
            const prompt = `You are an expert IELTS Speaking examiner. Analyze this ${part.toUpperCase()} response.

Question: ${SPEAKING_QUESTIONS[part][currentQuestionIndex % SPEAKING_QUESTIONS[part].length]}

Student's Response (transcript):
${transcript}

Provide your response in this exact JSON format:
{
    "band_score": 6.0,
    "criteria": {
        "fluency_coherence": 6.0,
        "lexical_resource": 6.0,
        "grammatical_range": 6.0,
        "pronunciation": 6.0
    },
    "feedback": {
        "strengths": ["strength 1", "strength 2"],
        "weaknesses": ["weakness 1", "weakness 2"],
        "suggestions": ["suggestion 1", "suggestion 2"]
    },
    "summary": "Overall summary in Uzbek language"
}`;

            const response = await callGeminiAPI(prompt, apiKey);
            if (response) {
                const jsonMatch = response.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    return JSON.parse(jsonMatch[0]);
                }
            }
        } catch (e) {
            console.error('AI analysis error:', e);
        }
    }
    
    return generateLocalSpeakingFeedback(transcript);
}

function generateLocalSpeakingFeedback(transcript) {
    const words = transcript.split(' ').length;
    let score = 5.0;
    
    if (words > 30) score += 0.5;
    if (words > 60) score += 0.5;
    if (words > 100) score += 0.5;
    
    return {
        band_score: Math.min(score, 7.0),
        criteria: {
            fluency_coherence: score,
            lexical_resource: score - 0.5,
            grammatical_range: score,
            pronunciation: score
        },
        feedback: {
            strengths: ['Savolga javob berildi', 'Asosiy fikr bor'],
            weaknesses: ['Ko\'proq gapirish kerak', 'Vocabulary kengaytirish kerak'],
            suggestions: ['Natural pauzalar qiling', 'Misollar keltiring']
        },
        summary: `So'zlar soni: ${words}. To'liq AI tahlil uchun Gemini API key kiriting.`
    };
}

function showSpeakingFeedback(data) {
    const content = document.getElementById('feedback-content');
    
    content.innerHTML = `
        <div class="feedback-score-section">
            <div class="feedback-ring">${data.band_score}</div>
            <h3>Speaking Band Score</h3>
        </div>
        
            <div class="criteria-grid">
                <div class="criteria-item">
                <div class="criteria-name">Fluency & Coherence</div>
                <div class="criteria-score">${data.criteria?.fluency_coherence || '-'}</div>
                </div>
                <div class="criteria-item">
                <div class="criteria-name">Lexical Resource</div>
                <div class="criteria-score">${data.criteria?.lexical_resource || '-'}</div>
                </div>
                <div class="criteria-item">
                <div class="criteria-name">Grammatical Range</div>
                <div class="criteria-score">${data.criteria?.grammatical_range || '-'}</div>
                </div>
                <div class="criteria-item">
                <div class="criteria-name">Pronunciation</div>
                <div class="criteria-score">${data.criteria?.pronunciation || '-'}</div>
            </div>
        </div>
        
        ${data.feedback ? `
            <div class="feedback-details">
                <div class="feedback-section success">
                    <h4><i class="fas fa-check-circle"></i> Kuchli tomonlar</h4>
                    <ul>${(data.feedback.strengths || []).map(s => `<li>${s}</li>`).join('')}</ul>
                </div>
                <div class="feedback-section warning">
                    <h4><i class="fas fa-exclamation-circle"></i> Yaxshilash kerak</h4>
                    <ul>${(data.feedback.weaknesses || []).map(w => `<li>${w}</li>`).join('')}</ul>
                </div>
                <div class="feedback-section info">
                    <h4><i class="fas fa-lightbulb"></i> Tavsiyalar</h4>
                    <ul>${(data.feedback.suggestions || []).map(s => `<li>${s}</li>`).join('')}</ul>
                </div>
            </div>
        ` : ''}
        
        <div class="feedback-summary">
            <p>${data.summary || ''}</p>
        </div>
    `;
    
    openModal('feedback');
    updateResultsUI();
}

// ==================== JITSI LIVE CLASS ====================
function startJitsiSession(role) {
    const roomName = document.getElementById('room-name')?.value || CONFIG.JITSI.defaultRoom;
    const startWithVideo = document.getElementById('start-with-video')?.checked ?? true;
    const startWithAudio = document.getElementById('start-with-audio')?.checked ?? true;
    
    const container = document.getElementById('jitsi-container');
    const startScreen = document.getElementById('live-start');
    
    if (startScreen) startScreen.style.display = 'none';
    
    // Update status
    const statusEl = document.getElementById('live-status');
    if (statusEl) {
        statusEl.classList.add('online');
        statusEl.innerHTML = '<span class="status-dot"></span> Online';
    }
    
    const options = {
        roomName: roomName.replace(/\s+/g, '-'),
        width: '100%',
        height: 500,
        parentNode: container,
        configOverwrite: {
            startWithAudioMuted: !startWithAudio,
            startWithVideoMuted: !startWithVideo,
            prejoinPageEnabled: false
        },
        interfaceConfigOverwrite: {
            TOOLBAR_BUTTONS: [
                'microphone', 'camera', 'closedcaptions', 'desktop',
                'fullscreen', 'fodeviceselection', 'hangup', 'chat',
                'recording', 'livestreaming', 'etherpad', 'sharedvideo',
                'settings', 'raisehand', 'videoquality', 'filmstrip',
                'participants-pane', 'tileview'
            ],
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            DEFAULT_BACKGROUND: '#0a0a0f'
        },
        userInfo: {
            displayName: state.user?.name || (role === 'tutor' ? 'O\'qituvchi' : 'Talaba')
        }
    };
    
    try {
        state.jitsiApi = new JitsiMeetExternalAPI(CONFIG.JITSI.domain, options);
        
        state.jitsiApi.addListener('participantJoined', (participant) => {
            updateParticipantsList();
            showToast(`${participant.displayName || 'Kimdir'} qo'shildi`, 'info');
        });
        
        state.jitsiApi.addListener('participantLeft', (participant) => {
            updateParticipantsList();
        });
        
        state.jitsiApi.addListener('videoConferenceLeft', () => {
            endJitsiSession();
        });
        
        showToast('Darsga muvaffaqiyatli qo\'shildingiz! 🎉', 'success');
        
    } catch (error) {
        console.error('Jitsi error:', error);
        showToast('Jitsi yuklashda xatolik: ' + error.message, 'error');
    }
}

function endJitsiSession() {
    if (state.jitsiApi) {
        state.jitsiApi.dispose();
        state.jitsiApi = null;
    }
    
    const container = document.getElementById('jitsi-container');
    if (container) container.innerHTML = '';
    
    const startScreen = document.getElementById('live-start');
    if (startScreen) startScreen.style.display = 'flex';
    
    const statusEl = document.getElementById('live-status');
    if (statusEl) {
        statusEl.classList.remove('online');
        statusEl.innerHTML = '<span class="status-dot"></span> Offline';
    }
}

function updateParticipantsList() {
    if (!state.jitsiApi) return;
    
    const participants = state.jitsiApi.getParticipantsInfo();
    const listEl = document.getElementById('participants-list');
    
    if (listEl) {
        if (participants.length > 0) {
            listEl.innerHTML = participants.map(p => `
                <div class="participant-item">
                    <span class="participant-avatar">${(p.displayName || 'U')[0].toUpperCase()}</span>
                    <span>${p.displayName || 'Noma\'lum'}</span>
                </div>
            `).join('');
        } else {
            listEl.innerHTML = '<p class="empty-text">Hali hech kim yo\'q</p>';
        }
    }
}

function sendChatMessage() {
    const input = document.getElementById('chat-message');
    const message = input?.value.trim();
    
    if (!message) return;
    
    if (state.jitsiApi) {
        state.jitsiApi.executeCommand('sendChatMessage', message);
    }
    
    // Add to local chat display
    const chatMessages = document.getElementById('chat-messages');
    if (chatMessages) {
        chatMessages.innerHTML += `
            <div class="chat-msg sent">
                <span class="chat-sender">Siz:</span>
                <span class="chat-text">${message}</span>
            </div>
        `;
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    
    input.value = '';
}

// ==================== RESULTS & AI ANALYTICS ====================
function updateResultsUI() {
    // Calculate averages by type
    const byType = { reading: [], listening: [], writing: [], speaking: [] };
    
    state.results.forEach(r => {
        if (byType[r.type]) {
            byType[r.type].push(r.band_score);
        }
    });
    
    const avg = (arr) => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : '-';
    
    // Update scores
    ['reading', 'listening', 'writing', 'speaking'].forEach(type => {
        const scoreEl = document.getElementById(`${type}-score`);
        const barEl = document.getElementById(`${type}-bar`);
        const score = avg(byType[type]);
        
        if (scoreEl) scoreEl.textContent = score;
        if (barEl && score !== '-') {
            barEl.style.width = `${(parseFloat(score) / 9) * 100}%`;
        }
    });
    
    // Overall score
    const allScores = [...byType.reading, ...byType.listening, ...byType.writing, ...byType.speaking];
    const overallEl = document.getElementById('overall-band');
    if (overallEl) {
        overallEl.textContent = avg(allScores);
    }
    
    // Update history
    const historyList = document.getElementById('history-list');
    if (historyList) {
        if (state.results.length > 0) {
            historyList.innerHTML = state.results.slice(0, 10).map(r => `
            <div class="history-item">
                <div class="history-info">
                        <h4><i class="fas fa-${getTypeIcon(r.type)}"></i> ${r.type.charAt(0).toUpperCase() + r.type.slice(1)} Test</h4>
                        <span>${new Date(r.date).toLocaleDateString('uz-UZ')} ${new Date(r.date).toLocaleTimeString('uz-UZ', {hour: '2-digit', minute: '2-digit'})}</span>
                </div>
                <div class="history-score">${r.band_score}</div>
            </div>
            `).join('');
        } else {
            historyList.innerHTML = '<p class="empty-text">Hali testlar bajarilmagan</p>';
        }
    }
    
    // Update AI analysis
    updateAIAnalysis();
}

function getTypeIcon(type) {
    const icons = {
        reading: 'book-reader',
        listening: 'headphones',
        writing: 'pen-fancy',
        speaking: 'microphone'
    };
    return icons[type] || 'file-alt';
}

async function updateAIAnalysis() {
    if (state.results.length === 0) return;
    
    // Calculate strong and weak points
    const byType = { reading: [], listening: [], writing: [], speaking: [] };
    state.results.forEach(r => {
        if (byType[r.type]) byType[r.type].push(r.band_score);
    });
    
    const averages = {};
    Object.keys(byType).forEach(type => {
        if (byType[type].length > 0) {
            averages[type] = byType[type].reduce((a, b) => a + b, 0) / byType[type].length;
        }
    });
    
    const sorted = Object.entries(averages).sort((a, b) => b[1] - a[1]);
    
    const strongPoints = document.getElementById('strong-points');
    const weakPoints = document.getElementById('weak-points');
    const recommendations = document.getElementById('recommendations');
    
    if (sorted.length > 0 && strongPoints) {
        strongPoints.innerHTML = sorted.slice(0, 2).map(([type, score]) => 
            `<li>${type.charAt(0).toUpperCase() + type.slice(1)}: ${score.toFixed(1)} - Yaxshi natija!</li>`
        ).join('');
    }
    
    if (sorted.length > 0 && weakPoints) {
        weakPoints.innerHTML = sorted.slice(-2).reverse().map(([type, score]) => 
            `<li>${type.charAt(0).toUpperCase() + type.slice(1)}: ${score.toFixed(1)} - Yaxshilash kerak</li>`
        ).join('');
    }
    
    if (sorted.length > 0 && recommendations) {
        const weakest = sorted[sorted.length - 1];
        const tips = {
            reading: 'Har kuni 30 daqiqa reading mashq qiling. Skimming va scanning texnikalarini o\'rganing.',
            listening: 'Ingliz tilida podcast va videolar tinglang. Note-taking ko\'nikmalarini rivojlantiring.',
            writing: 'Har kuni bitta essay yozing. Grammatika va vocabulary boyitishga e\'tibor bering.',
            speaking: 'Har kuni 15 daqiqa ingliz tilida gapiring. O\'zingizni yozib, tahlil qiling.'
        };
        recommendations.textContent = tips[weakest[0]] || 'Barcha bo\'limlar bo\'yicha muntazam mashq qiling.';
    }
}

async function refreshAnalysis() {
    showToast('Tahlil yangilanmoqda...', 'info');
    await updateAIAnalysis();
    showToast('Tahlil yangilandi! ✅', 'success');
}

async function getAIAnalysis(type, bandScore, details) {
    const apiKey = state.settings.gemini_api_key;
    
    if (!apiKey) {
        return {
            strong: [],
            weak: [],
            recommendations: 'AI tahlil uchun Gemini API key kiriting',
            summary: `${type} test yakunlandi. Ball: ${bandScore}`
        };
    }
    
    try {
        const prompt = `Analyze this IELTS ${type} test result:
Band Score: ${bandScore}
Details: ${JSON.stringify(details)}

Provide analysis in JSON format:
{
    "strong": ["strong point 1", "strong point 2"],
    "weak": ["weak point 1", "weak point 2"],
    "recommendations": "Specific recommendations in Uzbek",
    "summary": "Brief summary in Uzbek"
}`;

        const response = await callGeminiAPI(prompt, apiKey);
        if (response) {
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        }
    } catch (e) {
        console.error('AI analysis error:', e);
    }
    
    return null;
}

// ==================== 7-DAY LEARNING PLAN ====================
async function generateLearningPlan() {
    showToast('O\'quv reja tuzilmoqda... 🤖', 'info');
    
    const apiKey = state.settings.gemini_api_key;
    
    // Calculate current levels
    const byType = { reading: [], listening: [], writing: [], speaking: [] };
    state.results.forEach(r => {
        if (byType[r.type]) byType[r.type].push(r.band_score);
    });
    
    const averages = {};
    Object.keys(byType).forEach(type => {
        averages[type] = byType[type].length > 0 
            ? (byType[type].reduce((a, b) => a + b, 0) / byType[type].length).toFixed(1)
            : '5.0';
    });
    
    let plan;
    
    if (apiKey) {
        try {
            const prompt = `Create a 7-day IELTS study plan based on these scores:
Reading: ${averages.reading}
Listening: ${averages.listening}
Writing: ${averages.writing}
Speaking: ${averages.speaking}

Target: 7.0 overall

Provide the plan in JSON format:
{
    "days": [
        {
            "day": 1,
            "focus": "Main focus area",
            "tasks": [
                {"time": "30 min", "activity": "Activity description"},
                {"time": "20 min", "activity": "Activity description"}
            ]
        }
    ],
    "tips": ["General tip 1", "General tip 2"],
    "goal": "Weekly goal description in Uzbek"
}

Keep tasks light and manageable. Write in Uzbek.`;

            const response = await callGeminiAPI(prompt, apiKey);
            if (response) {
                const jsonMatch = response.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    plan = JSON.parse(jsonMatch[0]);
                }
            }
        } catch (e) {
            console.error('Learning plan error:', e);
        }
    }
    
    if (!plan) {
        plan = generateLocalLearningPlan(averages);
    }
    
    showLearningPlan(plan);
}

function generateLocalLearningPlan(averages) {
    const weakest = Object.entries(averages).sort((a, b) => a[1] - b[1])[0][0];
    
    const activities = {
        reading: [
            { time: '30 min', activity: 'IELTS Reading passage o\'qish va savollar yechish' },
            { time: '15 min', activity: 'Vocabulary yozib olish va o\'rganish' }
        ],
        listening: [
            { time: '30 min', activity: 'IELTS Listening audio tinglash' },
            { time: '15 min', activity: 'Podcast yoki TED talk tinglash' }
        ],
        writing: [
            { time: '40 min', activity: 'Task 2 essay yozish' },
            { time: '20 min', activity: 'Grammar mashqlar' }
        ],
        speaking: [
            { time: '20 min', activity: 'Speaking savollariga javob berish (yozib olish)' },
            { time: '15 min', activity: 'Pronunciation mashq' }
        ]
    };
    
    return {
        days: [1, 2, 3, 4, 5, 6, 7].map(day => ({
            day,
            focus: day % 2 === 0 ? weakest : Object.keys(averages)[day % 4],
            tasks: activities[day % 2 === 0 ? weakest : Object.keys(averages)[day % 4]]
        })),
        tips: [
            'Har kuni bir xil vaqtda o\'qing',
            'Qiyin so\'zlarni flashcard qiling',
            'O\'zingizni yozib, tahlil qiling'
        ],
        goal: `Hafta oxirigacha ${weakest} bo'yicha 0.5 ball oshirish`
    };
}

function showLearningPlan(plan) {
    const content = document.getElementById('plan-content');
    
    content.innerHTML = `
        <div class="plan-goal">
            <h4><i class="fas fa-bullseye"></i> Haftalik Maqsad</h4>
            <p>${plan.goal}</p>
        </div>
        
        <div class="plan-days">
            ${plan.days.map(day => `
                <div class="plan-day">
                    <div class="day-header">
                        <span class="day-number">${day.day}-kun</span>
                        <span class="day-focus">${day.focus.charAt(0).toUpperCase() + day.focus.slice(1)}</span>
                    </div>
                    <div class="day-tasks">
                        ${day.tasks.map(task => `
                            <div class="task-item">
                                <span class="task-time">${task.time}</span>
                                <span class="task-activity">${task.activity}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div class="plan-tips">
            <h4><i class="fas fa-lightbulb"></i> Foydali Maslahatlar</h4>
            <ul>
                ${plan.tips.map(tip => `<li>${tip}</li>`).join('')}
            </ul>
        </div>
    `;
    
    openModal('plan');
}

// ==================== AI CHAT ====================
function toggleAiChat() {
    document.getElementById('ai-chat')?.classList.toggle('active');
}

async function sendAiMessage() {
    const input = document.getElementById('ai-input');
    const message = input?.value.trim();
    
    if (!message) return;
    
    // Add user message
    addAiMessage(message, 'user');
    input.value = '';
    
    // Add loading message
    const loadingId = addAiMessage('Javob yozilmoqda... ⏳', 'bot', true);
    
    // Get response
    let response;
    const apiKey = state.settings.gemini_api_key;
    
    if (apiKey) {
        try {
            const prompt = `You are an expert IELTS tutor. Answer the student's question helpfully and concisely.
Always respond in Uzbek language.
If asked about IELTS, provide specific tips and strategies.

Student's question: ${message}`;

            response = await callGeminiAPI(prompt, apiKey);
        } catch (e) {
            console.error('AI chat error:', e);
        }
    }
    
    if (!response) {
        response = getLocalAiResponse(message);
    }
    
    // Remove loading and add response
    document.getElementById(loadingId)?.remove();
    addAiMessage(response, 'bot');
}

function addAiMessage(text, role, isLoading = false) {
    const container = document.getElementById('ai-messages');
    const id = 'msg-' + Date.now();
    
    const msgHtml = `
        <div class="ai-msg ${role}" id="${id}" ${isLoading ? 'style="opacity: 0.7;"' : ''}>
            <div class="msg-avatar">
                <i class="fas fa-${role === 'bot' ? 'robot' : 'user'}"></i>
            </div>
            <div class="msg-content">${text}</div>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', msgHtml);
    container.scrollTop = container.scrollHeight;
    
    return id;
}

function getLocalAiResponse(message) {
    const msg = message.toLowerCase();
    
    const responses = {
        'salom': 'Salom! 👋 IELTS bo\'yicha qanday yordam bera olaman? Reading, Writing, Listening yoki Speaking haqida so\'rang!',
        'reading': '📚 Reading uchun maslahatlar:\n\n1. Avval savollarni o\'qing, keyin matnni\n2. Skimming - umumiy ma\'no uchun tez o\'qish\n3. Scanning - aniq ma\'lumot qidirish\n4. Vaqtni to\'g\'ri taqsimlang: har bir passage uchun 20 daqiqa',
        'listening': '🎧 Listening uchun maslahatlar:\n\n1. Oldindan savollarni o\'qing\n2. Kalit so\'zlarga e\'tibor bering\n3. Spelling xatolardan saqlaning\n4. Audio bir marta - diqqatli bo\'ling!',
        'writing': '✍️ Writing uchun maslahatlar:\n\n1. Task 1: 150+ so\'z, 20 daqiqa\n2. Task 2: 250+ so\'z, 40 daqiqa\n3. Struktura: Introduction, Body, Conclusion\n4. Linking words ishlating: However, Moreover, Furthermore',
        'speaking': '🎤 Speaking uchun maslahatlar:\n\n1. Part 1: Qisqa, aniq javoblar\n2. Part 2: 2 daqiqa to\'liq gapiring\n3. Part 3: Fikringizni asoslang\n4. Misollar keltiring!',
        'band': '📊 Band score haqida:\n\n• 9.0 - Expert\n• 8.0-8.5 - Very Good\n• 7.0-7.5 - Good\n• 6.0-6.5 - Competent\n• 5.0-5.5 - Modest\n\nKo\'p universitetlar 6.5-7.0 talab qiladi.'
    };
    
    for (const [key, value] of Object.entries(responses)) {
        if (msg.includes(key)) {
            return value;
        }
    }
    
    return 'IELTS haqida savol bering! Reading, Writing, Listening, Speaking yoki band score haqida yordam bera olaman. 📚';
}

// ==================== API CALLS ====================
async function callGeminiAPI(prompt, apiKey) {
    const models = ['gemini-1.5-flash', 'gemini-pro'];
    
    for (const model of models) {
        try {
            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: { temperature: 0.7 }
                    })
                }
            );
            
            const data = await response.json();
            
            if (data.candidates && data.candidates[0]) {
                return data.candidates[0].content.parts[0].text;
            }
        } catch (e) {
            console.log(`${model} failed:`, e.message);
        }
    }
    
    return null;
}

async function testApiConnection() {
    const geminiKey = document.getElementById('gemini-api-key')?.value;
    
    if (!geminiKey) {
        showToast('API Key kiriting!', 'error');
        return;
    }
    
    showToast('Tekshirilmoqda... ⏳', 'info');
    
    try {
        const response = await callGeminiAPI('Say "API working!" in one line.', geminiKey);
        
        if (response) {
            showToast('Gemini API ishlayapti! ✅', 'success');
        } else {
            showToast('API javob bermadi. Keyni tekshiring.', 'error');
        }
    } catch (e) {
        showToast('Xatolik: ' + e.message, 'error');
    }
}

// ==================== UTILITIES ====================
function calculateBandScore(correct, total) {
    const percentage = (correct / total) * 100;
    
    if (percentage >= 90) return 9.0;
    if (percentage >= 85) return 8.5;
    if (percentage >= 80) return 8.0;
    if (percentage >= 75) return 7.5;
    if (percentage >= 70) return 7.0;
    if (percentage >= 65) return 6.5;
    if (percentage >= 60) return 6.0;
    if (percentage >= 55) return 5.5;
    if (percentage >= 50) return 5.0;
    if (percentage >= 45) return 4.5;
    if (percentage >= 40) return 4.0;
    return 3.5;
}

function showTestFeedback(type, bandScore, correct, total, details, analysis) {
    const content = document.getElementById('feedback-content');
    
    content.innerHTML = `
        <div class="feedback-score-section">
            <div class="feedback-ring">${bandScore}</div>
            <h3>${type} Band Score</h3>
        </div>
        
        <div class="result-stats">
            <div class="stat-box success">
                <div class="stat-num">${correct}</div>
                <div class="stat-label">To'g'ri</div>
            </div>
            <div class="stat-box danger">
                <div class="stat-num">${total - correct}</div>
                <div class="stat-label">Noto'g'ri</div>
            </div>
            <div class="stat-box info">
                <div class="stat-num">${Math.round((correct/total)*100)}%</div>
                <div class="stat-label">Foiz</div>
            </div>
        </div>
        
        ${analysis ? `
            <div class="ai-analysis-section">
                <h4><i class="fas fa-robot"></i> AI Tahlil</h4>
                ${analysis.strong?.length ? `<p><strong>Kuchli:</strong> ${analysis.strong.join(', ')}</p>` : ''}
                ${analysis.weak?.length ? `<p><strong>Yaxshilash:</strong> ${analysis.weak.join(', ')}</p>` : ''}
                ${analysis.recommendations ? `<p><strong>Tavsiya:</strong> ${analysis.recommendations}</p>` : ''}
            </div>
        ` : ''}
        
        <div class="details-section">
            <h4><i class="fas fa-list"></i> Batafsil Natijalar</h4>
            <div class="details-list">
                ${details.map((d, i) => `
                    <div class="detail-item ${d.isCorrect ? 'correct' : 'incorrect'}">
                        <div class="detail-num">${i + 1}</div>
                        <div class="detail-content">
                            <p class="detail-question">${d.question}</p>
                            <p class="detail-answer">
                                Sizning javob: <strong>${d.userAnswer}</strong>
                                ${!d.isCorrect ? `| To'g'ri: <strong>${d.correctAnswer}</strong>` : ''}
                            </p>
                        </div>
                        <div class="detail-icon">
                            <i class="fas fa-${d.isCorrect ? 'check-circle' : 'times-circle'}"></i>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    openModal('feedback');
}

// Timer functions
function startTimer(minutes, elementId) {
    state.timeLeft = minutes * 60;
    const timerEl = document.getElementById(elementId);
    
    updateTimerDisplay(timerEl);
    
    state.timer = setInterval(() => {
        state.timeLeft--;
        updateTimerDisplay(timerEl);
        
        if (state.timeLeft <= 300) {
            timerEl.classList.add('warning');
            timerEl.classList.remove('danger');
        }
        if (state.timeLeft <= 60) {
            timerEl.classList.add('danger');
            timerEl.classList.remove('warning');
        }
        
        if (state.timeLeft <= 0) {
            stopTimer();
            showToast('⏰ Vaqt tugadi!', 'warning');
        }
    }, 1000);
}

function updateTimerDisplay(el) {
    if (!el) return;
    const mins = Math.floor(state.timeLeft / 60);
    const secs = state.timeLeft % 60;
    el.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function stopTimer() {
    if (state.timer) {
        clearInterval(state.timer);
        state.timer = null;
    }
}

// Toast notification
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    
    toast.textContent = message;
    toast.className = `toast active ${type}`;
    
    setTimeout(() => {
        toast.classList.remove('active');
    }, 4000);
}

// Admin functions
function uploadTest() {
    showToast('Test yuklash funksiyasi ishlab chiqilmoqda...', 'info');
}

// ==================== ADDITIONAL STYLES ====================
// Add dynamic styles for new components
const additionalStyles = document.createElement('style');
additionalStyles.textContent = `
    .user-info {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .user-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        object-fit: cover;
    }
    
    .user-name {
        font-weight: 500;
        color: var(--text);
    }
    
    .profile-card {
        text-align: center;
        padding: 20px;
    }
    
    .profile-avatar {
        width: 80px;
        height: 80px;
        border-radius: 50%;
        margin-bottom: 16px;
    }
    
    .feedback-score-section {
        text-align: center;
        margin-bottom: 30px;
    }
    
    .feedback-ring {
        width: 120px;
        height: 120px;
        background: var(--gradient);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 3rem;
        font-weight: 900;
        margin: 0 auto 16px;
        box-shadow: var(--shadow-glow);
    }
    
    .criteria-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 12px;
        margin-bottom: 24px;
    }
    
    .criteria-item {
        background: var(--bg-input);
        padding: 16px;
        border-radius: var(--radius);
        text-align: center;
    }
    
    .criteria-name {
        font-size: 0.85rem;
        color: var(--text-muted);
        margin-bottom: 8px;
    }
    
    .criteria-score {
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--primary);
    }
    
    .feedback-details {
        display: flex;
        flex-direction: column;
        gap: 16px;
        margin-bottom: 20px;
    }
    
    .feedback-section {
        padding: 16px;
        border-radius: var(--radius);
    }
    
    .feedback-section.success { background: rgba(16, 185, 129, 0.1); }
    .feedback-section.warning { background: rgba(245, 158, 11, 0.1); }
    .feedback-section.info { background: rgba(59, 130, 246, 0.1); }
    
    .feedback-section h4 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
    }
    
    .feedback-section ul {
        list-style: none;
        padding-left: 24px;
    }
    
    .feedback-section li {
        margin-bottom: 6px;
        position: relative;
    }
    
    .feedback-section li::before {
        content: '•';
        position: absolute;
        left: -16px;
        color: var(--primary);
    }
    
    .feedback-summary {
        padding: 16px;
        background: var(--bg-input);
        border-radius: var(--radius);
        text-align: center;
        color: var(--text-secondary);
    }
    
    .result-stats {
        display: flex;
        justify-content: center;
        gap: 24px;
        margin-bottom: 24px;
    }
    
    .stat-box {
        text-align: center;
        padding: 16px 24px;
        border-radius: var(--radius);
    }
    
    .stat-box.success { background: rgba(16, 185, 129, 0.1); }
    .stat-box.danger { background: rgba(239, 68, 68, 0.1); }
    .stat-box.info { background: rgba(59, 130, 246, 0.1); }
    
    .stat-num {
        font-size: 2rem;
        font-weight: 800;
    }
    
    .stat-box.success .stat-num { color: var(--success); }
    .stat-box.danger .stat-num { color: var(--danger); }
    .stat-box.info .stat-num { color: var(--info); }
    
    .details-section {
        margin-top: 24px;
    }
    
    .details-section h4 {
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .details-list {
        max-height: 300px;
        overflow-y: auto;
    }
    
    .detail-item {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 12px;
        background: var(--bg-input);
        border-radius: var(--radius);
        margin-bottom: 8px;
        border-left: 3px solid;
    }
    
    .detail-item.correct { border-left-color: var(--success); }
    .detail-item.incorrect { border-left-color: var(--danger); }
    
    .detail-num {
        width: 28px;
        height: 28px;
        background: var(--bg-card);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
        font-size: 0.85rem;
        flex-shrink: 0;
    }
    
    .detail-content {
        flex: 1;
    }
    
    .detail-question {
        font-size: 0.9rem;
        margin-bottom: 4px;
    }
    
    .detail-answer {
        font-size: 0.85rem;
        color: var(--text-muted);
    }
    
    .detail-icon {
        font-size: 1.2rem;
    }
    
    .detail-item.correct .detail-icon { color: var(--success); }
    .detail-item.incorrect .detail-icon { color: var(--danger); }
    
    .plan-goal {
        background: var(--gradient);
        padding: 20px;
        border-radius: var(--radius);
        margin-bottom: 24px;
    }
    
    .plan-goal h4 {
        margin-bottom: 8px;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .plan-days {
        display: grid;
        gap: 16px;
        margin-bottom: 24px;
    }
    
    .plan-day {
        background: var(--bg-input);
        border-radius: var(--radius);
        overflow: hidden;
    }
    
    .day-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 16px;
        background: var(--bg-card);
    }
    
    .day-number {
        font-weight: 700;
        color: var(--primary);
    }
    
    .day-focus {
        font-size: 0.85rem;
        color: var(--text-muted);
    }
    
    .day-tasks {
        padding: 16px;
    }
    
    .task-item {
        display: flex;
        gap: 12px;
        margin-bottom: 8px;
    }
    
    .task-time {
        font-size: 0.85rem;
        color: var(--primary);
        font-weight: 600;
        min-width: 60px;
    }
    
    .task-activity {
        color: var(--text-secondary);
    }
    
    .plan-tips {
        background: var(--bg-input);
        padding: 20px;
        border-radius: var(--radius);
    }
    
    .plan-tips h4 {
        margin-bottom: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--warning);
    }
    
    .plan-tips ul {
        list-style: none;
        padding-left: 24px;
    }
    
    .plan-tips li {
        margin-bottom: 8px;
        position: relative;
        color: var(--text-secondary);
    }
    
    .plan-tips li::before {
        content: '💡';
        position: absolute;
        left: -24px;
    }
    
    .audio-section {
        margin-bottom: 24px;
    }
    
    .audio-card {
        background: var(--bg-card);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
        padding: 24px;
    }
    
    .audio-card h3 {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 16px;
        color: var(--primary);
    }
    
    .audio-warning {
        color: var(--warning);
        font-size: 0.9rem;
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    
    .audio-card audio {
        width: 100%;
        border-radius: var(--radius);
    }
    
    .question-header-row {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 12px;
    }
    
    .question-type {
        font-size: 0.75rem;
        padding: 4px 10px;
        background: rgba(61, 92, 255, 0.1);
        border: 1px solid rgba(61, 92, 255, 0.3);
        border-radius: 4px;
        color: var(--primary-light);
    }
    
    .participant-item {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px;
        background: var(--bg-input);
        border-radius: var(--radius);
        margin-bottom: 8px;
    }
    
    .participant-avatar {
        width: 32px;
        height: 32px;
        background: var(--gradient);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 600;
    }
    
    .chat-msg {
        padding: 8px 12px;
        background: var(--bg-input);
        border-radius: var(--radius);
        margin-bottom: 8px;
    }
    
    .chat-msg.sent {
        background: rgba(61, 92, 255, 0.1);
        text-align: right;
    }
    
    .chat-sender {
        font-weight: 600;
        font-size: 0.85rem;
        color: var(--primary);
    }
    
    .chat-text {
        display: block;
        margin-top: 4px;
        color: var(--text-secondary);
    }
    
    .ai-analysis-section {
        background: var(--bg-input);
        padding: 20px;
        border-radius: var(--radius);
        margin-bottom: 20px;
    }
    
    .ai-analysis-section h4 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
        color: var(--primary);
    }
    
    .listening-test-container {
        display: flex;
        flex-direction: column;
        gap: 24px;
    }
`;

document.head.appendChild(additionalStyles);

console.log('🎓 Islombek IELTS Platform v2.0 loaded successfully!');
