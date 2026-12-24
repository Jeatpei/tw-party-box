import { CHARADES_PACKS, QUIZ_QUESTIONS, WHEEL_PRESETS, DEFAULT_TEAMS } from '../data/packs.js';
import { sfx, SFX_LIST } from './sfx.js';
import { SpinningWheel } from './wheel.js';
import { burstConfetti } from './confetti.js';

const STORAGE_TEAMS = 'twparty_teams_v1';
const STORAGE_CUSTOM_WORDS = 'twparty_custom_words_v1';
const TEAM_PALETTE = ['#D93829', '#235789', '#1E6B52', '#E06D22', '#9C4221', '#2B6CB0'];
const BUZZER_KEYS = ['A', 'L', 'G', 'J', 'S', 'K'];

// =========================================================
// Global State
// =========================================================
const state = {
  activeTab: 'charades',
  teams: loadTeams(),
  wakeLock: null,

  // Charades
  selectedPacks: new Set(['school', 'food', 'songs']),
  customWords: loadCustomWords(),
  charadesDuration: 60,
  charadesTeamIdx: 0,
  charadesShowHint: true,
  charadesRunning: false,
  charadesForehead: false,
  charadesDeck: [],
  charadesDeckIdx: 0,
  charadesTimeLeft: 60,
  charadesTimerId: null,
  charadesRoundScore: 0,
  charadesRecap: [],

  // Quiz & Buzzer
  quizSubMode: 'qa',
  quizCategory: 'all',
  quizDeck: [],
  quizIdx: 0,
  quizHideOptions: false,
  quizAnswered: false,
  buzzerLockedTeamIdx: null,

  // Wheel
  wheelPresetId: WHEEL_PRESETS[0].id,
  wheelLastWinnerIdx: null
};

// =========================================================
// Storage Helpers
// =========================================================
function loadTeams() {
  try {
    const raw = localStorage.getItem(STORAGE_TEAMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
    }
  } catch {}
  return DEFAULT_TEAMS.map((t) => ({ ...t }));
}

function saveTeams() {
  try {
    localStorage.setItem(STORAGE_TEAMS, JSON.stringify(state.teams));
  } catch {}
}

function loadCustomWords() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM_WORDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [
    { word: '體育老師吹哨子', hint: '自訂題庫示範' },
    { word: '下課衝去買飲料', hint: '自訂題庫示範' },
    { word: '過年全家族大合照', hint: '自訂題庫示範' }
  ];
}

function saveCustomWords() {
  try {
    localStorage.setItem(STORAGE_CUSTOM_WORDS, JSON.stringify(state.customWords));
  } catch {}
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// =========================================================
// Toast Utility
// =========================================================
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// =========================================================
// Global Header Tools & Navigation
// =========================================================
function initNavigation() {
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      switchTab(target);
    });
  });

  // Projector Mode
  const btnProj = document.getElementById('btn-projector');
  btnProj.addEventListener('click', () => {
    const on = document.body.classList.toggle('projector-mode');
    btnProj.classList.toggle('active', on);
    showToast(on ? '📺 已開啟大螢幕投影模式' : '已切回標準模式');
  });

  // Wake Lock
  const btnWake = document.getElementById('btn-wakelock');
  btnWake.addEventListener('click', async () => {
    if (state.wakeLock) {
      await state.wakeLock.release().catch(() => {});
      state.wakeLock = null;
      btnWake.classList.remove('active');
      showToast('已關閉螢幕恆亮');
      return;
    }
    if ('wakeLock' in navigator) {
      try {
        state.wakeLock = await navigator.wakeLock.request('screen');
        btnWake.classList.add('active');
        showToast('☀️ 螢幕恆亮已開啟，上課不怕黑屏！');
        state.wakeLock.addEventListener('release', () => {
          state.wakeLock = null;
          btnWake.classList.remove('active');
        });
      } catch {
        showToast('目前裝置暫不支援螢幕恆亮');
      }
    } else {
      showToast('此瀏覽器不支援自動恆亮 API');
    }
  });

  // Mute toggle
  const btnMute = document.getElementById('btn-mute');
  btnMute.addEventListener('click', () => {
    sfx.setMuted(!sfx.muted);
    btnMute.classList.toggle('muted', sfx.muted);
    document.getElementById('mute-icon').textContent = sfx.muted ? '🔇' : '🔊';
    document.getElementById('mute-label').textContent = sfx.muted ? '已靜音' : '音效開';
    showToast(sfx.muted ? '🔇 音效已靜音' : '🔊 音效已開啟');
  });

  // Floating Quick SFX Dock
  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.play(btn.dataset.sfx);
    });
  });
}

function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll('.mode-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === tabId);
  });
  document.querySelectorAll('.game-panel').forEach((p) => {
    p.classList.toggle('active', p.id === `panel-${tabId}`);
  });
  if (tabId === 'wheel' && wheelInstance) {
    setTimeout(() => wheelInstance.resize(), 30);
  }
}

// =========================================================
// Global Team Scoreboard
// =========================================================
function renderScoreboard() {
  const grid = document.getElementById('teams-grid');
  const maxScore = Math.max(...state.teams.map((t) => t.score));
  const hasLeader = maxScore > 0;

  grid.innerHTML = '';
  state.teams.forEach((team, idx) => {
    const isLeading = hasLeader && team.score === maxScore;
    const chip = document.createElement('div');
    chip.className = `team-chip${isLeading ? ' leading' : ''}`;
    chip.innerHTML = `
      <div class="team-name-row">
        <span class="team-dot" style="background:${team.color}"></span>
        <span class="team-name" title="點此可編輯隊伍">${escapeHtml(team.name)}</span>
        ${isLeading ? '<span class="team-crown" title="目前領先">👑</span>' : ''}
      </div>
      <div class="team-score-row">
        <div class="team-score-val">${team.score}</div>
        <div class="team-btns">
          <button type="button" class="score-step minus" aria-label="${escapeHtml(team.name)}減一分">−</button>
          <button type="button" class="score-step plus" aria-label="${escapeHtml(team.name)}加一分">＋</button>
        </div>
      </div>
    `;
    chip.querySelector('.minus').addEventListener('click', () => {
      updateTeamScore(idx, -1, false);
    });
    chip.querySelector('.plus').addEventListener('click', () => {
      updateTeamScore(idx, 1, true);
    });
    chip.querySelector('.team-name').addEventListener('click', openTeamModal);
    grid.appendChild(chip);
  });

  renderCharadesTeamSelector();
  renderBuzzerPads();
  renderQuizAwardButtons();
}

function updateTeamScore(idx, delta, playSound = true) {
  if (!state.teams[idx]) return;
  state.teams[idx].score = Math.max(0, state.teams[idx].score + delta);
  saveTeams();
  renderScoreboard();
  if (playSound) {
    sfx.play(delta > 0 ? 'correct' : 'pass');
  }
}

function initScoreboardControls() {
  document.getElementById('btn-edit-teams').addEventListener('click', openTeamModal);

  document.getElementById('btn-reset-scores').addEventListener('click', () => {
    state.teams.forEach((t) => (t.score = 0));
    saveTeams();
    renderScoreboard();
    showToast('分數已全部歸零，新戰局開打！');
  });

  document.getElementById('btn-crown').addEventListener('click', () => {
    const maxScore = Math.max(...state.teams.map((t) => t.score));
    const winners = state.teams.filter((t) => t.score === maxScore);
    sfx.play('fanfare');
    burstConfetti(110);
    if (maxScore === 0) {
      showToast('🎉 全場同樂，大家都是冠軍！');
    } else {
      const names = winners.map((w) => w.name).join(' ＆ ');
      showToast(`🏆 恭喜【${names}】以 ${maxScore} 分奪冠！`);
    }
  });

  // Team Modal
  const modal = document.getElementById('team-modal');
  document.getElementById('btn-close-team-modal').addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  document.getElementById('btn-add-team').addEventListener('click', () => {
    const list = document.getElementById('team-edit-list');
    if (list.children.length >= 6) {
      showToast('最多支援 6 支隊伍喔！');
      return;
    }
    const idx = list.children.length;
    appendTeamEditRow(list, `第 ${idx + 1} 組`, TEAM_PALETTE[idx % TEAM_PALETTE.length]);
  });

  document.getElementById('btn-preset-class').addEventListener('click', () => {
    const list = document.getElementById('team-edit-list');
    list.innerHTML = '';
    ['第一組', '第二組', '第三組', '第四組'].forEach((n, i) =>
      appendTeamEditRow(list, n, TEAM_PALETTE[i])
    );
  });

  document.getElementById('btn-preset-tw').addEventListener('click', () => {
    const list = document.getElementById('team-edit-list');
    list.innerHTML = '';
    DEFAULT_TEAMS.forEach((t) => appendTeamEditRow(list, t.name, t.color));
  });

  document.getElementById('btn-save-teams').addEventListener('click', () => {
    const rows = Array.from(document.querySelectorAll('#team-edit-list .team-edit-row'));
    const next = rows
      .map((row, idx) => {
        const name = row.querySelector('input[type="text"]').value.trim() || `第 ${idx + 1} 組`;
        const color = row.dataset.color || TEAM_PALETTE[idx % TEAM_PALETTE.length];
        const prevScore = state.teams[idx]?.score ?? 0;
        return {
          id: `t${idx + 1}`,
          name,
          color,
          score: prevScore,
          key: BUZZER_KEYS[idx] || String(idx + 1)
        };
      })
      .slice(0, 6);

    if (next.length < 2) {
      showToast('至少需要 2 支隊伍！');
      return;
    }
    state.teams = next;
    if (state.charadesTeamIdx >= state.teams.length) state.charadesTeamIdx = 0;
    saveTeams();
    renderScoreboard();
    modal.classList.remove('open');
    showToast('✅ 隊伍設定已更新！');
  });
}

function openTeamModal() {
  const list = document.getElementById('team-edit-list');
  list.innerHTML = '';
  state.teams.forEach((t) => appendTeamEditRow(list, t.name, t.color));
  document.getElementById('team-modal').classList.add('open');
}

function appendTeamEditRow(container, name, color) {
  const row = document.createElement('div');
  row.className = 'team-edit-row';
  row.dataset.color = color;
  row.innerHTML = `
    <span class="team-dot" style="background:${color};width:18px;height:18px;"></span>
    <input type="text" maxlength="12" value="${escapeHtml(name)}" aria-label="隊伍名稱" />
    <button type="button" class="mini-btn" title="刪除此隊">✕</button>
  `;
  row.querySelector('button').addEventListener('click', () => {
    if (container.children.length <= 2) {
      showToast('至少保留 2 支隊伍！');
      return;
    }
    row.remove();
  });
  container.appendChild(row);
}

// =========================================================
// TAB 1: 超級比一比 (Charades)
// =========================================================
function initCharades() {
  renderPackChips();

  // Custom editor toggle & save
  const customEditor = document.getElementById('custom-editor');
  const customInput = document.getElementById('custom-words-input');
  customInput.value = state.customWords.map((i) => i.word).join('\n');

  document.getElementById('btn-toggle-custom').addEventListener('click', () => {
    customEditor.hidden = !customEditor.hidden;
  });

  document.getElementById('btn-save-custom').addEventListener('click', () => {
    const lines = customInput.value
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    state.customWords = lines.map((w) => ({ word: w, hint: '老師／主人自訂題目' }));
    saveCustomWords();
    if (state.customWords.length > 0) {
      state.selectedPacks.add('custom');
    } else {
      state.selectedPacks.delete('custom');
    }
    renderPackChips();
    customEditor.hidden = true;
    showToast(`💾 已儲存 ${state.customWords.length} 題自訂題庫！`);
  });

  // Time selector
  document.querySelectorAll('#charades-time-opts .opt-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.charadesDuration = Number(btn.dataset.sec);
      document.querySelectorAll('#charades-time-opts .opt-pill').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
    });
  });

  // Hint selector
  document.querySelectorAll('#charades-hint-opts .opt-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.charadesShowHint = btn.dataset.hint === 'show';
      document.querySelectorAll('#charades-hint-opts .opt-pill').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
    });
  });

  // Start buttons
  document.getElementById('btn-start-stage').addEventListener('click', () => startCharades(false));
  document.getElementById('btn-start-forehead').addEventListener('click', () => startCharades(true));

  // Judge buttons (Stage + Forehead)
  document.getElementById('btn-charades-correct').addEventListener('click', () => judgeCharades(true));
  document.getElementById('btn-charades-pass').addEventListener('click', () => judgeCharades(false));
  document.getElementById('fh-zone-correct').addEventListener('click', () => judgeCharades(true));
  document.getElementById('fh-zone-pass').addEventListener('click', () => judgeCharades(false));

  // End & Summary actions
  document.getElementById('btn-end-charades').addEventListener('click', finishCharades);
  document.getElementById('btn-fh-exit').addEventListener('click', finishCharades);

  document.getElementById('btn-charades-again').addEventListener('click', () => {
    state.charadesTeamIdx = (state.charadesTeamIdx + 1) % state.teams.length;
    renderCharadesTeamSelector();
    startCharades(state.charadesForehead);
  });

  document.getElementById('btn-charades-back').addEventListener('click', () => {
    document.getElementById('charades-summary').classList.remove('active');
    document.getElementById('charades-setup').style.display = '';
  });
}

function renderPackChips() {
  const container = document.getElementById('pack-chips');
  container.innerHTML = '';

  const allPacks = [
    ...Object.values(CHARADES_PACKS),
    { id: 'custom', name: '我的自訂題庫', emoji: '✏️', items: state.customWords }
  ];

  allPacks.forEach((pack) => {
    const selected = state.selectedPacks.has(pack.id);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `pack-chip${selected ? ' selected' : ''}`;
    chip.innerHTML = `<span>${pack.emoji}</span><span>${pack.name}</span><span class="count">(${pack.items.length})</span>`;
    chip.addEventListener('click', () => {
      if (pack.items.length === 0) {
        document.getElementById('custom-editor').hidden = false;
        showToast('先輸入幾題自訂題目吧！');
        return;
      }
      if (state.selectedPacks.has(pack.id)) {
        if (state.selectedPacks.size === 1) {
          showToast('至少要保留 1 個題庫喔！');
          return;
        }
        state.selectedPacks.delete(pack.id);
      } else {
        state.selectedPacks.add(pack.id);
      }
      renderPackChips();
    });
    container.appendChild(chip);
  });

  const pool = buildCharadesPool();
  document.getElementById('charades-pool-info').textContent = `已勾選 ${state.selectedPacks.size} 組題庫，共 ${pool.length} 題台灣味詞彙`;
}

function renderCharadesTeamSelector() {
  const wrap = document.getElementById('charades-team-opts');
  if (!wrap) return;
  wrap.innerHTML = '';
  state.teams.forEach((team, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `opt-pill${state.charadesTeamIdx === idx ? ' active' : ''}`;
    btn.textContent = team.name;
    btn.addEventListener('click', () => {
      state.charadesTeamIdx = idx;
      renderCharadesTeamSelector();
    });
    wrap.appendChild(btn);
  });
}

function buildCharadesPool() {
  const list = [];
  state.selectedPacks.forEach((packId) => {
    if (packId === 'custom') {
      state.customWords.forEach((item) => list.push({ ...item, cat: '✏️ 我的自訂題庫' }));
    } else if (CHARADES_PACKS[packId]) {
      const p = CHARADES_PACKS[packId];
      p.items.forEach((item) => list.push({ ...item, cat: `${p.emoji} ${p.name}` }));
    }
  });
  return list;
}

function startCharades(foreheadMode) {
  const pool = buildCharadesPool();
  if (pool.length === 0) {
    showToast('請先選擇至少一個題庫！');
    return;
  }

  state.charadesDeck = shuffle(pool);
  state.charadesDeckIdx = 0;
  state.charadesTimeLeft = state.charadesDuration;
  state.charadesRoundScore = 0;
  state.charadesRecap = [];
  state.charadesRunning = true;
  state.charadesForehead = foreheadMode;

  const team = state.teams[state.charadesTeamIdx] || state.teams[0];
  document.getElementById('live-team-name').textContent = team.name;
  document.getElementById('live-round-score').textContent = '0';
  document.getElementById('fh-team').textContent = team.name;
  document.getElementById('fh-score').textContent = '0';

  document.getElementById('charades-setup').style.display = 'none';
  document.getElementById('charades-summary').classList.remove('active');

  if (foreheadMode) {
    document.getElementById('charades-live').classList.remove('active');
    document.getElementById('forehead-overlay').classList.add('active');
  } else {
    document.getElementById('forehead-overlay').classList.remove('active');
    document.getElementById('charades-live').classList.add('active');
  }

  sfx.play('whistle');
  renderCurrentCharadesCard();
  updateCharadesTimerUI();

  clearInterval(state.charadesTimerId);
  state.charadesTimerId = setInterval(() => {
    state.charadesTimeLeft--;
    updateCharadesTimerUI();
    if (state.charadesTimeLeft <= 5 && state.charadesTimeLeft > 0) {
      sfx.play('countdown');
    }
    if (state.charadesTimeLeft <= 0) {
      finishCharades();
    }
  }, 1000);
}

function updateCharadesTimerUI() {
  const t = Math.max(0, state.charadesTimeLeft);
  const urgent = t <= 10;
  ['live-timer', 'fh-timer'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(t);
    el.classList.toggle('urgent', urgent);
  });
}

function renderCurrentCharadesCard() {
  if (state.charadesDeckIdx >= state.charadesDeck.length) {
    state.charadesDeck = shuffle(buildCharadesPool());
    state.charadesDeckIdx = 0;
  }
  const card = state.charadesDeck[state.charadesDeckIdx];
  const hintText = state.charadesShowHint && card.hint ? `💡 提示：${card.hint}` : '';

  document.getElementById('word-cat-tag').textContent = card.cat;
  document.getElementById('word-main').textContent = card.word;
  document.getElementById('word-hint').textContent = hintText;

  document.getElementById('fh-cat').textContent = card.cat;
  document.getElementById('fh-word').textContent = card.word;
  document.getElementById('fh-hint').textContent = hintText;
}

function judgeCharades(isCorrect) {
  if (!state.charadesRunning) return;
  const card = state.charadesDeck[state.charadesDeckIdx];
  if (card) {
    state.charadesRecap.push({ word: card.word, ok: isCorrect });
  }

  const stage = document.getElementById('word-stage');
  stage.classList.remove('flash-correct', 'flash-pass');
  void stage.offsetWidth;

  if (isCorrect) {
    state.charadesRoundScore++;
    document.getElementById('live-round-score').textContent = String(state.charadesRoundScore);
    document.getElementById('fh-score').textContent = String(state.charadesRoundScore);
    sfx.play('correct');
    stage.classList.add('flash-correct');
  } else {
    sfx.play('pass');
    stage.classList.add('flash-pass');
  }

  state.charadesDeckIdx++;
  renderCurrentCharadesCard();
}

function finishCharades() {
  if (!state.charadesRunning) return;
  state.charadesRunning = false;
  clearInterval(state.charadesTimerId);
  document.getElementById('forehead-overlay').classList.remove('active');
  document.getElementById('charades-live').classList.remove('active');

  sfx.play('gong');

  const team = state.teams[state.charadesTeamIdx];
  if (team && state.charadesRoundScore > 0) {
    team.score += state.charadesRoundScore;
    saveTeams();
    renderScoreboard();
    burstConfetti(65);
  }

  document.getElementById('summary-score').textContent = `+${state.charadesRoundScore} 分`;
  document.getElementById('summary-team-msg').textContent = team
    ? `已自動計入【${team.name}】（目前總分 ${team.score} 分）`
    : '';

  const list = document.getElementById('summary-list');
  list.innerHTML = '';
  if (state.charadesRecap.length === 0) {
    list.innerHTML = '<span class="recap-tag skip">本輪尚未作答</span>';
  } else {
    state.charadesRecap.forEach((item) => {
      const span = document.createElement('span');
      span.className = `recap-tag ${item.ok ? 'ok' : 'skip'}`;
      span.textContent = `${item.ok ? '⭕' : '⏭'} ${item.word}`;
      list.appendChild(span);
    });
  }

  document.getElementById('charades-summary').classList.add('active');
}

// =========================================================
// TAB 2: 搶答擂台 (Quiz + Multi-Team Buzzer)
// =========================================================
function initQuiz() {
  // Submode switch
  document.querySelectorAll('#panel-quiz .sub-switch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.quizSubMode = btn.dataset.sub;
      document.querySelectorAll('#panel-quiz .sub-switch-btn').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      document.getElementById('quiz-qa-view').style.display = state.quizSubMode === 'qa' ? '' : 'none';
      document.getElementById('quiz-buzzer-view').classList.toggle('active', state.quizSubMode === 'buzzer');
    });
  });

  // Category filters
  document.querySelectorAll('#quiz-cat-filters .pack-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.quizCategory = chip.dataset.qcat;
      document.querySelectorAll('#quiz-cat-filters .pack-chip').forEach((c) =>
        c.classList.toggle('selected', c === chip)
      );
      rebuildQuizDeck();
      renderQuizQuestion();
    });
  });

  // Toggle hide options (oral rapid quiz mode)
  const btnHideOpts = document.getElementById('btn-toggle-opts');
  btnHideOpts.addEventListener('click', () => {
    state.quizHideOptions = !state.quizHideOptions;
    btnHideOpts.textContent = state.quizHideOptions ? '👀 顯示四選一選項' : '🙈 隱藏選項（口頭搶答）';
    document.getElementById('quiz-options-grid').style.display = state.quizHideOptions ? 'none' : '';
  });

  document.getElementById('btn-quiz-reveal').addEventListener('click', () => revealQuizAnswer(null));
  document.getElementById('btn-quiz-next').addEventListener('click', () => {
    state.quizIdx++;
    if (state.quizIdx >= state.quizDeck.length) {
      rebuildQuizDeck();
      showToast('題目已全部刷完，重新洗牌開新局！');
    }
    renderQuizQuestion();
  });

  // Buzzer controls
  document.getElementById('btn-buzzer-reset').addEventListener('click', resetBuzzer);
  document.getElementById('btn-buzzer-right').addEventListener('click', () => {
    if (state.buzzerLockedTeamIdx === null) return;
    const idx = state.buzzerLockedTeamIdx;
    updateTeamScore(idx, 1, true);
    burstConfetti(50);
    showToast(`🎉 ${state.teams[idx].name} 搶答成功 +1 分！`);
    resetBuzzer();
  });
  document.getElementById('btn-buzzer-wrong').addEventListener('click', () => {
    sfx.play('wrong');
    showToast('❌ 答錯啦！搶答鈴重新開放！');
    resetBuzzer();
  });

  rebuildQuizDeck();
  renderQuizQuestion();
  renderBuzzerPads();
}

function rebuildQuizDeck() {
  const filtered =
    state.quizCategory === 'all'
      ? QUIZ_QUESTIONS
      : QUIZ_QUESTIONS.filter((q) => q.cat === state.quizCategory);
  state.quizDeck = shuffle(filtered);
  state.quizIdx = 0;
}

function renderQuizQuestion() {
  const q = state.quizDeck[state.quizIdx];
  if (!q) return;
  state.quizAnswered = false;

  document.getElementById('quiz-cat-badge').textContent = q.cat;
  document.getElementById('quiz-progress').textContent = `第 ${state.quizIdx + 1} / ${state.quizDeck.length} 題`;
  document.getElementById('quiz-question').textContent = q.q;

  const grid = document.getElementById('quiz-options-grid');
  grid.innerHTML = '';
  grid.style.display = state.quizHideOptions ? 'none' : '';

  const letters = ['A', 'B', 'C', 'D'];
  q.options.forEach((optText, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiz-opt-btn';
    btn.innerHTML = `<span class="opt-letter">${letters[idx]}</span><span>${escapeHtml(optText)}</span>`;
    btn.addEventListener('click', () => revealQuizAnswer(idx));
    grid.appendChild(btn);
  });

  document.getElementById('quiz-reveal-box').classList.remove('show');
}

function revealQuizAnswer(pickedIdx) {
  const q = state.quizDeck[state.quizIdx];
  if (!q) return;

  const btns = document.querySelectorAll('#quiz-options-grid .quiz-opt-btn');
  btns.forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === q.ans) btn.classList.add('is-correct');
    else if (pickedIdx === idx) btn.classList.add('is-wrong');
  });

  if (pickedIdx === null) {
    sfx.play('correct');
  } else if (pickedIdx === q.ans) {
    sfx.play('correct');
    burstConfetti(45);
  } else {
    sfx.play('wrong');
  }

  const letters = ['A', 'B', 'C', 'D'];
  document.getElementById('quiz-reveal-ans').textContent = `✅ 正確答案：(${letters[q.ans]}) ${q.options[q.ans]}`;
  document.getElementById('quiz-reveal-fact').textContent = `💡 ${q.fact}`;
  renderQuizAwardButtons();
  document.getElementById('quiz-reveal-box').classList.add('show');
  state.quizAnswered = true;
}

function renderQuizAwardButtons() {
  const row = document.getElementById('quiz-award-row');
  if (!row) return;
  row.innerHTML = '<span style="font-weight:800;font-size:0.85rem;color:var(--pine-dark);">哪隊答對？點一下加分：</span>';
  state.teams.forEach((team, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-btn';
    btn.style.background = team.color;
    btn.style.color = '#FFF';
    btn.textContent = `+1 ${team.name}`;
    btn.addEventListener('click', () => {
      updateTeamScore(idx, 1, true);
      showToast(`🎉 ${team.name} +1 分！`);
    });
    row.appendChild(btn);
  });
}

function renderBuzzerPads() {
  const grid = document.getElementById('buzzer-grid');
  if (!grid) return;
  grid.innerHTML = '';
  const activeTeams = state.teams.slice(0, 4);
  activeTeams.forEach((team, idx) => {
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.className = 'buzzer-pad';
    pad.style.background = team.color;
    pad.dataset.idx = String(idx);
    pad.innerHTML = `
      <span>${escapeHtml(team.name)}</span>
      <span class="buzzer-key">拍這裡搶答（鍵盤 ${team.key || BUZZER_KEYS[idx]}）</span>
    `;
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      triggerBuzz(idx);
    });
    grid.appendChild(pad);
  });
}

function triggerBuzz(idx) {
  if (state.buzzerLockedTeamIdx !== null) return;
  const team = state.teams[idx];
  if (!team) return;
  state.buzzerLockedTeamIdx = idx;
  sfx.play('buzzin');

  const banner = document.getElementById('buzzer-status');
  banner.textContent = `🔔 【${team.name}】搶先拍鈴！請作答！`;
  banner.classList.add('locked');

  document.querySelectorAll('#buzzer-grid .buzzer-pad').forEach((pad) => {
    const pIdx = Number(pad.dataset.idx);
    pad.classList.toggle('winner', pIdx === idx);
    pad.classList.toggle('dimmed', pIdx !== idx);
  });

  document.getElementById('buzzer-judge-row').style.display = 'flex';
}

function resetBuzzer() {
  state.buzzerLockedTeamIdx = null;
  const banner = document.getElementById('buzzer-status');
  banner.textContent = '🟢 準備就緒！主持人唸完題目就用力拍！';
  banner.classList.remove('locked');
  document.querySelectorAll('#buzzer-grid .buzzer-pad').forEach((pad) => {
    pad.classList.remove('winner', 'dimmed');
  });
  document.getElementById('buzzer-judge-row').style.display = 'none';
}

// =========================================================
// TAB 3: 命運大轉盤 (Spinning Wheel)
// =========================================================
let wheelInstance = null;

function initWheel() {
  const canvas = document.getElementById('wheel-canvas');
  const pointer = document.getElementById('wheel-pointer');
  const textarea = document.getElementById('wheel-items-input');
  const resultText = document.getElementById('wheel-result-text');
  const removeBtn = document.getElementById('btn-wheel-remove-winner');

  wheelInstance = new SpinningWheel(
    canvas,
    pointer,
    () => sfx.play('tick'),
    (winnerText, winnerIdx) => {
      state.wheelLastWinnerIdx = winnerIdx;
      resultText.textContent = `🎉 ${winnerText}`;
      sfx.play('fanfare');
      burstConfetti(70);

      const noRepeat = document.getElementById('chk-wheel-no-repeat').checked;
      if (noRepeat) {
        const lines = getWheelLines();
        if (lines.length > 1) {
          lines.splice(winnerIdx, 1);
          textarea.value = lines.join('\n');
          syncWheelFromTextarea();
          showToast(`已抽出「${winnerText}」並從轉盤移出！`);
        }
        removeBtn.hidden = true;
      } else {
        removeBtn.hidden = getWheelLines().length <= 1;
      }
    }
  );

  // Render preset chips
  const presetWrap = document.getElementById('wheel-presets');
  WHEEL_PRESETS.forEach((preset) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `pack-chip${preset.id === state.wheelPresetId ? ' selected' : ''}`;
    chip.textContent = preset.name;
    chip.addEventListener('click', () => {
      state.wheelPresetId = preset.id;
      presetWrap.querySelectorAll('.pack-chip').forEach((c) => c.classList.toggle('selected', c === chip));
      textarea.value = preset.items.join('\n');
      removeBtn.hidden = true;
      resultText.textContent = '按中間「轉！」試試手氣';
      syncWheelFromTextarea();
    });
    presetWrap.appendChild(chip);
  });

  // Load initial preset
  textarea.value = WHEEL_PRESETS[0].items.join('\n');
  syncWheelFromTextarea();

  textarea.addEventListener('input', syncWheelFromTextarea);

  const spinAction = () => {
    if (wheelInstance.spinning) return;
    removeBtn.hidden = true;
    resultText.textContent = '🌀 命運轉動中…緊張緊張！';
    wheelInstance.spin();
  };

  document.getElementById('btn-wheel-spin').addEventListener('click', spinAction);
  document.getElementById('btn-wheel-spin-big').addEventListener('click', spinAction);

  removeBtn.addEventListener('click', () => {
    if (state.wheelLastWinnerIdx === null) return;
    const lines = getWheelLines();
    if (lines.length <= 1) return;
    const removed = lines.splice(state.wheelLastWinnerIdx, 1);
    textarea.value = lines.join('\n');
    state.wheelLastWinnerIdx = null;
    removeBtn.hidden = true;
    syncWheelFromTextarea();
    showToast(`已移除「${removed[0]}」`);
  });

  document.getElementById('btn-gen-seats').addEventListener('click', () => {
    const count = Math.max(2, Math.min(45, Number(document.getElementById('seat-count-input').value) || 28));
    const seats = Array.from({ length: count }, (_, i) => `${i + 1} 號`);
    textarea.value = seats.join('\n');
    document.getElementById('chk-wheel-no-repeat').checked = true;
    presetWrap.querySelectorAll('.pack-chip').forEach((c) => c.classList.remove('selected'));
    syncWheelFromTextarea();
    showToast(`🔢 已建立 1～${count} 號班級抽籤轉盤！`);
  });

  document.getElementById('btn-wheel-shuffle').addEventListener('click', () => {
    const shuffled = shuffle(getWheelLines());
    textarea.value = shuffled.join('\n');
    syncWheelFromTextarea();
    showToast('🔀 已重新打亂轉盤格順序');
  });
}

function getWheelLines() {
  return document
    .getElementById('wheel-items-input')
    .value.split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function syncWheelFromTextarea() {
  const items = getWheelLines();
  document.getElementById('wheel-count-label').textContent = `共 ${items.length} 格`;
  wheelInstance.setItems(items);
}

// =========================================================
// TAB 4: 爆笑綜藝音效牆 (Soundboard)
// =========================================================
function initSoundboard() {
  const grid = document.getElementById('sfx-grid');
  grid.innerHTML = '';

  SFX_LIST.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sfx-pad';
    btn.dataset.sfxId = item.id;
    btn.innerHTML = `
      <span class="sfx-key">${item.key}</span>
      <span class="sfx-emoji">${item.emoji}</span>
      <span class="sfx-name">${item.name}</span>
      <span class="sfx-sub">${item.sub}</span>
    `;
    btn.addEventListener('click', () => triggerSfxPad(item.id, btn));
    grid.appendChild(btn);
  });

  const vol = document.getElementById('sfx-volume');
  const volNum = document.getElementById('sfx-vol-num');
  vol.addEventListener('input', () => {
    const v = Number(vol.value);
    volNum.textContent = `${v}%`;
    sfx.setVolume(v / 100);
  });
}

function triggerSfxPad(id, btnEl) {
  sfx.play(id);
  const el = btnEl || document.querySelector(`.sfx-pad[data-sfx-id="${id}"]`);
  if (el) {
    el.classList.add('playing');
    setTimeout(() => el.classList.remove('playing'), 220);
  }
}

// =========================================================
// Global Keyboard Shortcuts (Classroom Presenter Friendly)
// =========================================================
function initKeyboard() {
  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;

    // Charades live controls
    if (state.charadesRunning) {
      if (e.code === 'Space' || e.key === 'ArrowRight') {
        e.preventDefault();
        judgeCharades(true);
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        judgeCharades(false);
      }
      return;
    }

    // Buzzer controls
    if (state.activeTab === 'quiz' && state.quizSubMode === 'buzzer') {
      if (e.code === 'Space') {
        e.preventDefault();
        resetBuzzer();
        return;
      }
      const k = e.key.toUpperCase();
      const idx = state.teams.slice(0, 4).findIndex((t, i) => (t.key || BUZZER_KEYS[i]) === k);
      if (idx !== -1) {
        e.preventDefault();
        triggerBuzz(idx);
      }
      return;
    }

    // Soundboard number keys
    if (state.activeTab === 'sfx') {
      const match = SFX_LIST.find((s) => s.key === e.key);
      if (match) {
        e.preventDefault();
        triggerSfxPad(match.id);
      }
    }
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =========================================================
// Register Service Worker & Boot
// =========================================================
function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function boot() {
  initNavigation();
  initScoreboardControls();
  renderScoreboard();
  initCharades();
  initQuiz();
  initWheel();
  initSoundboard();
  initKeyboard();
  registerSW();
}

boot();
