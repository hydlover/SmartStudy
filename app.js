import { createSubject, createTopic, markCompleted, getAllData, getNextRecommendedTopic } from './db.js';

// DOM Elements
const subjectList = document.getElementById('subject-list');
const topicsContainer = document.getElementById('topics-container');
const currentSubjectTitle = document.getElementById('current-subject-title');
const progressFill = document.getElementById('overall-progress');
const progressText = document.getElementById('progress-percent');
const recommendationCard = document.getElementById('recommended-topic');
const addTopicBtn = document.getElementById('add-topic-btn');

// Modals
const subjectModal = document.getElementById('subject-modal');
const topicModal = document.getElementById('topic-modal');

// State
let appData = {};
let selectedSubject = null;

async function initApp() {
    try {
        // Show explicit loading states so user knows it's attempting to connect
        subjectList.innerHTML = '<div class="empty-state" style="border:none;">Connecting to Neo4j...</div>';
        topicsContainer.innerHTML = '<div class="empty-state" style="border:none;">Authenticating and fetching data...</div>';
        recommendationCard.innerHTML = '<p class="small">Connecting...</p>';

        await refreshData();
        setupEventListeners();
    } catch (err) {
        console.error("Initialization Failed:", err);
        showError("Could not connect to Neo4j. Check your credentials (USER/PASSWORD) and ensure your Aura DB is running!");
        subjectList.innerHTML = '<div class="empty-state" style="border:none; color:#ef4444;">Connection Failed</div>';
        recommendationCard.innerHTML = '<p class="small" style="color:#ef4444;">Offline</p>';
    }
}

async function refreshData() {
    appData = await getAllData();
    renderSubjects();
    updateProgress();
    updateRecommendation();
    
    if (selectedSubject) {
        // Preserve selection if it still exists
        if (appData[selectedSubject]) {
            renderTopics(selectedSubject);
        } else {
            selectedSubject = null;
            topicsContainer.innerHTML = '<div class="empty-state">No subjects selected.</div>';
            currentSubjectTitle.textContent = 'Select a Subject';
            addTopicBtn.classList.add('hidden');
        }
    }
}

// Render Subjects
function renderSubjects() {
    subjectList.innerHTML = '';
    const subjects = Object.keys(appData);
    
    if (subjects.length === 0) {
        subjectList.innerHTML = '<div class="empty-state" style="padding: 20px; font-size: 0.9rem;">No subjects yet. Add one above!</div>';
        return;
    }

    subjects.forEach(subject => {
        const li = document.createElement('li');
        li.className = 'subject-item' + (selectedSubject === subject ? ' active' : '');
        li.innerHTML = `<span>${subject}</span>`;
        li.addEventListener('click', () => {
            selectSubject(subject);
            // Toggle active styling visually
            document.querySelectorAll('.subject-item').forEach(el => el.classList.remove('active'));
            li.classList.add('active');
        });
        subjectList.appendChild(li);
    });
}

function selectSubject(subjectName) {
    selectedSubject = subjectName;
    currentSubjectTitle.textContent = subjectName;
    addTopicBtn.classList.remove('hidden');
    addTopicBtn.disabled = false;
    renderTopics(subjectName);
}

// Render Topics
function renderTopics(subjectName) {
    topicsContainer.innerHTML = '';
    const topics = appData[subjectName] || [];

    if (topics.length === 0) {
        topicsContainer.innerHTML = '<div class="empty-state">No topics yet for this subject.</div>';
        return;
    }

    topics.forEach((topic, idx) => {
        const card = document.createElement('div');
        card.className = `topic-card ${topic.completed ? 'completed' : ''}`;
        card.style.animationDelay = `${idx * 0.05}s`;

        let preReqHtml = '';
        if (topic.prerequisites && topic.prerequisites.length > 0) {
            preReqHtml = topic.prerequisites.map(p => `<span class="prereq-badge">${p}</span>`).join('');
        } else {
            preReqHtml = 'None';
        }

        card.innerHTML = `
            <h3>${topic.name}</h3>
            <div class="topic-meta">Requires:<br/>${preReqHtml}</div>
            <button class="complete-btn" ${topic.completed ? 'disabled' : ''}>
                ${topic.completed ? 'Completed ✓' : 'Mark Complete'}
            </button>
        `;

        const btn = card.querySelector('.complete-btn');
        if (!topic.completed) {
            btn.addEventListener('click', async () => {
                btn.textContent = 'Updating...';
                btn.disabled = true;
                try {
                    await markCompleted(topic.name);
                    await refreshData();
                } catch (err) {
                    console.error(err);
                    btn.textContent = 'Mark Complete';
                    btn.disabled = false;
                }
            });
        }

        topicsContainer.appendChild(card);
    });
}

function updateProgress() {
    let total = 0;
    let completed = 0;

    Object.values(appData).forEach(topics => {
        topics.forEach(t => {
            total++;
            if (t.completed) completed++;
        });
    });

    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    progressFill.style.width = `${percent}%`;
    progressText.textContent = percent;
}

async function updateRecommendation() {
    try {
        const nextTopic = await getNextRecommendedTopic();
        if (nextTopic) {
            recommendationCard.innerHTML = `
                <div class="rec-topic-name">${nextTopic}</div>
                <p class="small">Ready to study next!</p>
            `;
        } else {
            recommendationCard.innerHTML = `<p class="small">No recommendations right now.</p>`;
        }
    } catch (err) {
        recommendationCard.innerHTML = `<p class="small" style="color:coral">Failed to get recommendations.</p>`;
    }
}

// UI Event Listeners setup
function setupEventListeners() {
    // Subject Modal Setup
    document.getElementById('add-subject-btn').addEventListener('click', () => {
        subjectModal.classList.remove('hidden');
        document.getElementById('subject-name-input').focus();
    });

    document.getElementById('save-subject-btn').addEventListener('click', async () => {
        const input = document.getElementById('subject-name-input');
        const name = input.value.trim();
        if (name) {
            const btn = document.getElementById('save-subject-btn');
            btn.textContent = 'Saving...';
            btn.disabled = true;
            try {
                await createSubject(name);
                input.value = '';
                subjectModal.classList.add('hidden');
                await refreshData();
                selectSubject(name);
            } catch (err) {
                console.error(err);
            } finally {
                btn.textContent = 'Save';
                btn.disabled = false;
            }
        }
    });

    // Topic Modal Setup
    addTopicBtn.addEventListener('click', () => {
        if (!selectedSubject) return;
        
        // Populate Prerequisites Dropdown
        const preSelect = document.getElementById('prerequisite-select');
        preSelect.innerHTML = '<option value="">No Prerequisite</option>';
        
        const topics = appData[selectedSubject] || [];
        topics.forEach(t => {
            preSelect.innerHTML += `<option value="${t.name}">${t.name}</option>`;
        });

        topicModal.classList.remove('hidden');
        document.getElementById('topic-name-input').focus();
    });

    document.getElementById('save-topic-btn').addEventListener('click', async () => {
        const topicInput = document.getElementById('topic-name-input');
        const preSelect = document.getElementById('prerequisite-select');
        
        const topicName = topicInput.value.trim();
        const preReqName = preSelect.value;
        const btn = document.getElementById('save-topic-btn');
        
        if (topicName && selectedSubject) {
            btn.textContent = 'Saving...';
            btn.disabled = true;
            try {
                await createTopic(selectedSubject, topicName, preReqName || null);
                topicInput.value = '';
                topicModal.classList.add('hidden');
                await refreshData();
            } catch(err) {
                console.error(err);
            } finally {
                btn.textContent = 'Save';
                btn.disabled = false;
            }
        }
    });

    // Close Modals
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetId = e.target.getAttribute('data-target');
            document.getElementById(targetId).classList.add('hidden');
        });
    });
}

function showError(msg) {
    topicsContainer.innerHTML = `<div class="empty-state" style="color: #ef4444; border-color: #ef4444">${msg}</div>`;
}

// Start
document.addEventListener('DOMContentLoaded', initApp);
