// js/app.js
// Main Application Controller: Navigation, Exam Switcher, Dynamic Theme, Global Event Delegation

(function (global) {
  'use strict';

  const { escapeHtml, formatSeconds, getCountdownParts, icon, showToast } = global.CertUtils;

  const NAV_ITEMS = [
    { id: 'dashboard', label: '대시보드', shortLabel: '대시보드', icon: 'dashboard' },
    { id: 'schedule', label: '학습 일정 & 타이머', shortLabel: '일정', icon: 'calendar' },
    { id: 'dumps', label: '덤프 트래커', shortLabel: '덤프', icon: 'chart' },
    { id: 'wrongNotes', label: '오답 노트', shortLabel: '오답', icon: 'notes' },
    { id: 'flashcards', label: '플래시카드', shortLabel: '카드', icon: 'cards' },
    { id: 'podcast', label: 'NotebookLM 팟캐스트', shortLabel: '팟캐스트', icon: 'headphones' }
  ];

  let activeTab = 'dashboard';
  let countdownInterval = null;
  let deferredInstallPrompt = null;

  function applyTheme(state, exam) {
    document.documentElement.setAttribute('data-theme', state.themeMode || 'light');

    const preset =
      global.CertSeed.THEME_PRESETS.find((p) => p.id === (exam && exam.themeId)) ||
      global.CertSeed.THEME_PRESETS[0];

    const root = document.documentElement.style;
    root.setProperty('--brand-primary', preset.primary);
    root.setProperty('--brand-accent', preset.accent);
    root.setProperty('--brand-accent-bright', preset.accentBright);
    root.setProperty('--brand-soft', preset.soft);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', preset.primary);

    const isDark = state.themeMode === 'dark';
    const desktopThemeBtn = document.getElementById('desktop-theme-btn');
    const desktopThemeLabel = document.getElementById('desktop-theme-label');
    if (desktopThemeBtn && desktopThemeLabel) {
      desktopThemeBtn.querySelector('.util-icon').innerHTML = icon(isDark ? 'sun' : 'moon');
      desktopThemeLabel.textContent = isDark ? '라이트 모드' : '다크 모드';
    }

    const mobileThemeBtn = document.getElementById('mobile-theme-btn');
    if (mobileThemeBtn) {
      mobileThemeBtn.innerHTML = icon(isDark ? 'sun' : 'moon');
    }
  }

  function renderStaticShellIcons() {
    document.querySelectorAll('.util-icon[data-icon]').forEach((el) => {
      el.innerHTML = icon(el.dataset.icon);
    });
    const chev = document.getElementById('sidebar-chevron');
    if (chev) chev.innerHTML = icon('chevronDown', 'sm');

    const mobileSettingsBtn = document.querySelector('.mobile-header [data-action="open-exam-settings"]');
    if (mobileSettingsBtn) mobileSettingsBtn.innerHTML = icon('settings');
    const mobileBackupBtn = document.querySelector('.mobile-header [data-action="open-backup-modal"]');
    if (mobileBackupBtn) mobileBackupBtn.innerHTML = icon('backup');
    const mobileReminderBtn = document.getElementById('mobile-reminder-btn');
    if (mobileReminderBtn) mobileReminderBtn.innerHTML = icon('bell');
  }

  function renderReminderIndicator(cfg) {
    const c = cfg || (global.CertReminder ? global.CertReminder.getConfig() : { enabled: false, times: [] });
    const pill = document.getElementById('desktop-reminder-pill');
    if (pill) {
      if (c.enabled && c.times.length > 0) {
        pill.className = 'sync-pill synced';
        pill.textContent = c.times.slice(0, 2).join('·') + (c.times.length > 2 ? '+' : '');
      } else {
        pill.className = 'sync-pill disconnected';
        pill.textContent = '꺼짐';
      }
    }
  }

  function renderSyncIndicator(syncInfo) {
    const info = syncInfo || (global.CertCloudSync ? global.CertCloudSync.getStatus() : { state: 'disconnected', message: '미연결' });
    const pill = document.getElementById('desktop-sync-pill');
    if (pill) {
      pill.className = `sync-pill ${info.state}`;
      pill.textContent =
        info.state === 'synced'
          ? '동기화 ✓'
          : info.state === 'syncing'
          ? '동기화 중...'
          : info.state === 'offline'
          ? '오프라인'
          : info.state === 'error'
          ? '오류'
          : '미연결';
    }
    const mobileBtn = document.getElementById('mobile-sync-btn');
    if (mobileBtn) {
      mobileBtn.innerHTML = `${icon('cloud')}<span class="mobile-sync-dot ${info.state}"></span>`;
    }
  }

  function renderExamSwitcher(state, exam) {
    const cd = getCountdownParts(exam.targetDateTime);

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setTxt('sidebar-exam-badge', exam.badge || 'CERT');
    setTxt('sidebar-exam-title', exam.title);
    setTxt('sidebar-exam-dday', cd.dDayLabel);
    setTxt('mobile-exam-badge', exam.badge || 'CERT');
    setTxt('mobile-exam-title', exam.title);
    setTxt('mobile-exam-dday', cd.dDayLabel);

    const dd = document.getElementById('exam-dropdown');
    if (dd) {
      dd.innerHTML = `
        ${state.exams
          .map((e) => {
            const ecd = getCountdownParts(e.targetDateTime);
            const isActive = e.id === exam.id;
            return `
              <button type="button" class="exam-dropdown-item ${isActive ? 'active' : ''}" data-action="select-exam" data-exam-id="${escapeHtml(e.id)}">
                <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="exam-badge sm">${escapeHtml(e.badge || 'CERT')}</span>
                  <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(e.title)}</span>
                </span>
                <span style="font-size:11px;font-weight:700;color:var(--text-muted);">${escapeHtml(ecd.dDayLabel)}</span>
              </button>
            `;
          })
          .join('')}
        <div class="exam-dropdown-divider"></div>
        <button type="button" class="exam-dropdown-add" data-action="open-create-exam">
          ${icon('plus', 'sm')} 새 자격증 플랜 추가
        </button>
      `;
    }
  }

  function renderNavigation(exam) {
    const stats = global.CertStore.computeExamStats(exam);

    const sidebarNav = document.getElementById('sidebar-nav');
    if (sidebarNav) {
      sidebarNav.innerHTML = NAV_ITEMS.map((item) => {
        let badgeHtml = '';
        if (item.id === 'wrongNotes' && stats.doubleWrongCount > 0) {
          badgeHtml = `<span class="nav-badge danger">🔥 ${stats.doubleWrongCount}</span>`;
        } else if (item.id === 'flashcards' && stats.totalWrongNotes > 0) {
          const rem = stats.totalWrongNotes - stats.masteredCount;
          if (rem > 0) badgeHtml = `<span class="nav-badge">${rem}</span>`;
        }
        return `
          <button type="button" class="nav-item ${activeTab === item.id ? 'active' : ''}" data-nav="${item.id}">
            <span class="nav-item-left">
              ${icon(item.icon)}
              <span>${item.label}</span>
            </span>
            ${badgeHtml}
          </button>
        `;
      }).join('');
    }

    const mobileNav = document.getElementById('mobile-bottom-nav');
    if (mobileNav) {
      mobileNav.innerHTML = NAV_ITEMS.map((item) => {
        const showDot = item.id === 'wrongNotes' && stats.doubleWrongCount > 0;
        return `
          <button type="button" class="mobile-tab-btn ${activeTab === item.id ? 'active' : ''}" data-nav="${item.id}">
            ${icon(item.icon)}
            <span>${item.shortLabel}</span>
            ${showDot ? `<span class="mobile-tab-dot">${stats.doubleWrongCount}</span>` : ''}
          </button>
        `;
      }).join('');
    }
  }

  function renderFloatingTimer() {
    const bar = document.getElementById('floating-timer-bar');
    if (!bar) return;
    const ts = global.CertTimer.getState();

    if (ts.running && activeTab !== 'schedule') {
      bar.hidden = false;
      const isRoutine = ts.mode === 'routine';
      const sec = isRoutine ? ts.routineRemainingSec : ts.mockRemainingSec;
      const label = isRoutine
        ? `루틴 ${ts.routinePhase}단계 · ${ts.routinePhase === 1 ? ts.routinePhase1Label : ts.routinePhase2Label}`
        : `실전 모의고사 (${ts.mockSolvedCount}/${ts.mockTotalQuestions}문항)`;

      bar.innerHTML = `
        <div class="floating-timer-left">
          <span class="floating-dot"></span>
          <span>${escapeHtml(label)}</span>
          <span class="floating-timer-time">${formatSeconds(sec)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="btn btn-xs btn-accent" data-nav="schedule">타이머 보기</button>
          <button type="button" class="btn btn-xs btn-secondary" data-action="timer-toggle">일시정지</button>
        </div>
      `;
      return;
    }

    bar.hidden = true;
  }

  function copyTextWithFallback(text, onSuccess, onFail) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess).catch(() => {
        fallbackCopy(text, onSuccess, onFail);
      });
    } else {
      fallbackCopy(text, onSuccess, onFail);
    }
  }

  function fallbackCopy(text, onSuccess, onFail) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) onSuccess();
      else onFail();
    } catch (e) {
      onFail();
    }
  }

  function renderActiveView() {
    const state = global.CertStore.getState();
    const exam = global.CertStore.getActiveExam();
    applyTheme(state, exam);
    renderExamSwitcher(state, exam);
    renderNavigation(exam);
    renderFloatingTimer();

    const root = document.getElementById('view-root');
    if (!root) return;

    let html = '';
    switch (activeTab) {
      case 'dashboard':
        html = global.ViewDashboard.render(exam);
        break;
      case 'schedule':
        html = global.ViewSchedule.render(exam);
        break;
      case 'dumps':
        html = global.ViewDumps.render(exam);
        break;
      case 'wrongNotes':
        html = global.ViewWrongNotes.render(exam);
        break;
      case 'flashcards':
        html = global.ViewFlashcards.render(exam);
        break;
      case 'podcast':
        html = global.ViewPodcast.render(exam);
        break;
      default:
        html = global.ViewDashboard.render(exam);
    }

    // Preserve search input focus if currently typing in wrong note search
    const activeEl = document.activeElement;
    const preserveSearch = activeEl && activeEl.id === 'wrong-note-search';
    const selStart = preserveSearch ? activeEl.selectionStart : null;

    root.innerHTML = html;

    if (preserveSearch) {
      const searchEl = document.getElementById('wrong-note-search');
      if (searchEl) {
        searchEl.focus();
        if (selStart !== null) searchEl.setSelectionRange(selStart, selStart);
      }
    }
  }

  function setTab(tabId) {
    if (!NAV_ITEMS.some((n) => n.id === tabId)) return;
    activeTab = tabId;
    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeExamDropdown() {
    const dd = document.getElementById('exam-dropdown');
    const trig = document.getElementById('exam-switcher-trigger');
    if (dd) dd.hidden = true;
    if (trig) trig.setAttribute('aria-expanded', 'false');
  }

  // ==================== GLOBAL EVENT DELEGATION ====================
  function setupEventListeners() {
    // Click delegation
    document.addEventListener('click', (e) => {
      const target = e.target;

      // Close exam dropdown on outside click
      if (!target.closest('#desktop-exam-switcher')) {
        closeExamDropdown();
      }

      // Close modal if clicking backdrop directly
      if (target.id === 'modal-backdrop') {
        global.CertModals.closeModal();
        return;
      }

      // Exam switcher toggle
      if (target.closest('#exam-switcher-trigger')) {
        const dd = document.getElementById('exam-dropdown');
        const trig = document.getElementById('exam-switcher-trigger');
        if (dd && trig) {
          const nextHidden = !dd.hidden;
          dd.hidden = nextHidden;
          trig.setAttribute('aria-expanded', String(!nextHidden));
        }
        return;
      }

      // Theme swatch visual active state inside modals
      const swatch = target.closest('[data-theme-swatch]');
      if (swatch) {
        const container = swatch.closest('.theme-swatch-row');
        if (container) {
          container.querySelectorAll('[data-theme-swatch]').forEach((s) => s.classList.remove('active'));
          swatch.classList.add('active');
        }
      }

      // Navigation buttons
      const navBtn = target.closest('[data-nav]');
      if (navBtn) {
        setTab(navBtn.dataset.nav);
        return;
      }

      // Action buttons
      const actionEl = target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      const exam = global.CertStore.getActiveExam();

      switch (action) {
        case 'toggle-theme':
          global.CertStore.toggleThemeMode();
          break;

        case 'select-exam':
          global.CertStore.setActiveExam(actionEl.dataset.examId);
          global.CertTimer.syncFromExam(global.CertStore.getActiveExam(), true);
          global.ViewSchedule.viewState.selectedWeek = 'all';
          global.ViewWrongNotes.viewState.domainId = 'all';
          global.ViewWrongNotes.resetInteractiveState();
          global.ViewFlashcards.resetPosition();
          closeExamDropdown();
          showToast(`'${global.CertStore.getActiveExam().title}'으로 전환했습니다.`, 'info');
          break;

        case 'open-exam-settings':
          global.CertModals.openExamManagerModal('settings');
          break;

        case 'open-exam-switcher-mobile':
          global.CertModals.openExamManagerModal('list');
          break;

        case 'open-create-exam':
          closeExamDropdown();
          global.CertModals.openExamManagerModal('create');
          break;

        case 'exam-modal-tab':
          global.CertModals.openExamManagerModal(actionEl.dataset.tab);
          break;

        case 'switch-exam-modal':
          global.CertStore.setActiveExam(actionEl.dataset.examId);
          global.CertTimer.syncFromExam(global.CertStore.getActiveExam(), true);
          global.ViewWrongNotes.resetInteractiveState();
          global.ViewFlashcards.resetPosition();
          global.CertModals.closeModal();
          showToast(`'${global.CertStore.getActiveExam().title}'으로 전환했습니다.`, 'success');
          break;

        case 'delete-exam-modal':
          if (confirm('이 자격증의 모든 일정·덤프·오답 기록을 삭제할까요?')) {
            global.CertStore.deleteExam(actionEl.dataset.examId);
            global.CertTimer.syncFromExam(global.CertStore.getActiveExam(), true);
            global.CertModals.openExamManagerModal('list');
            showToast('자격증을 삭제했습니다.', 'info');
          }
          break;

        case 'add-domain-row': {
          const list = document.getElementById('domain-editor-list');
          if (list) {
            const count = list.querySelectorAll('[data-domain-row]').length;
            const div = document.createElement('div');
            div.className = 'domain-editor-row';
            div.setAttribute('data-domain-row', '');
            div.innerHTML = `
              <span class="domain-num">${count + 1}</span>
              <input type="hidden" name="domId" value="${global.CertUtils.generateId('dom')}" />
              <input type="text" class="input" name="domName" placeholder="새 시험 영역명" required />
              <input type="number" class="input" name="domWeight" min="0" max="100" value="10" required />
              <button type="button" class="icon-btn" data-action="remove-domain-row" style="color:var(--danger)">${icon('trash', 'sm')}</button>
            `;
            list.appendChild(div);
            updateDomainWeightSum();
          }
          break;
        }

        case 'remove-domain-row': {
          const row = actionEl.closest('[data-domain-row]');
          const list = document.getElementById('domain-editor-list');
          if (row && list && list.querySelectorAll('[data-domain-row]').length > 1) {
            row.remove();
            list.querySelectorAll('[data-domain-row] .domain-num').forEach((n, i) => {
              n.textContent = String(i + 1);
            });
            updateDomainWeightSum();
          }
          break;
        }

        case 'open-backup-modal':
          global.CertModals.openBackupModal();
          break;

        case 'open-cloud-sync':
          global.CertModals.openCloudSyncModal();
          break;

        case 'open-reminder-modal':
          global.CertModals.openReminderModal();
          break;

        case 'reminder-request-perm':
          global.CertReminder.requestPermission().then(() => {
            global.CertModals.openReminderModal();
          });
          break;

        case 'reminder-test':
          global.CertReminder.fireNotification('07:00', true);
          break;

        case 'reminder-remove-time':
          global.CertReminder.removeTime(actionEl.dataset.time);
          global.CertModals.openReminderModal();
          break;

        case 'reminder-download-ics':
          global.CertReminder.downloadIcsFile(exam);
          showToast('📅 폰·PC 캘린더 알람(.ics) 파일을 다운로드했습니다!', 'success');
          break;

        // Udemy Analyzer actions
        case 'open-udemy-analyzer':
          global.CertModals.openUdemyAnalyzerModal(true);
          break;

        case 'udemy-run-analyze':
          global.CertModals.runUdemyAnalyze();
          break;

        case 'udemy-back-input':
          global.CertModals.udemySession.step = 'input';
          global.CertModals.renderUdemyModalBody(exam);
          break;

        case 'udemy-filter-items':
          global.CertModals.udemySession.showOnlyWrong = actionEl.dataset.onlyWrong === 'true';
          global.CertModals.renderUdemyModalBody(exam);
          break;

        case 'udemy-apply-import':
          global.CertModals.applyUdemySessionImport();
          break;

        // NotebookLM Podcast Studio actions
        case 'podcast-mode':
          global.CertPodcast.setMode(actionEl.dataset.mode);
          renderActiveView();
          break;

        case 'podcast-copy-source': {
          const { episode } = global.CertPodcast.ensureFreshEpisode(exam, false);
          copyTextWithFallback(
            episode.notebookSource || '',
            () => showToast('📋 NotebookLM 심층 취약점 소스를 클립보드에 복사했습니다!', 'success'),
            () => showToast('클립보드 복사가 차단되었습니다. .md 파일 저장을 이용해 주세요.', 'warning')
          );
          break;
        }

        case 'podcast-download-md': {
          const { episode } = global.CertPodcast.ensureFreshEpisode(exam, false);
          const blob = new Blob([episode.notebookSource || ''], { type: 'text/markdown;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const slug = (exam.badge || 'cert').toLowerCase().replace(/[^a-z0-9_-]/g, '');
          a.href = url;
          a.download = `certprep-${slug || 'cert'}-notebooklm-${global.CertUtils.getTodayDateStr()}.md`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          showToast('💾 NotebookLM 업로드용 .md 파일을 저장했습니다!', 'success');
          break;
        }

        case 'podcast-copy-prompt': {
          const { episode } = global.CertPodcast.ensureFreshEpisode(exam, false);
          copyTextWithFallback(
            episode.notebookPrompt || '',
            () => showToast('✨ 오디오 오버뷰 맞춤 프롬프트를 복사했습니다! NotebookLM Customize에 붙여넣으세요.', 'success'),
            () => showToast('클립보드 복사가 차단되었습니다. 미리보기에서 직접 복사해 주세요.', 'warning')
          );
          break;
        }

        case 'cloud-sync-now':
          global.CertCloudSync.syncNow({ silent: false }).then(() => {
            global.CertModals.openCloudSyncModal();
          });
          break;

        case 'cloud-force-push':
          if (confirm('현재 기기의 데이터로 GitHub 클라우드 데이터를 덮어쓸까요?')) {
            global.CertCloudSync.forcePush()
              .then(() => global.CertModals.openCloudSyncModal())
              .catch((err) => showToast(err.message, 'error'));
          }
          break;

        case 'cloud-force-pull':
          if (confirm('GitHub 클라우드의 데이터로 현재 기기 데이터를 덮어쓸까요?')) {
            global.CertCloudSync.forcePull()
              .then(() => global.CertModals.openCloudSyncModal())
              .catch((err) => showToast(err.message, 'error'));
          }
          break;

        case 'cloud-disconnect':
          if (confirm('이 기기에서 GitHub 동기화 연결을 해제하고 토큰을 삭제할까요? (로컬 데이터와 GitHub Gist는 유지됩니다)')) {
            global.CertCloudSync.disconnect();
            global.CertModals.openCloudSyncModal();
            showToast('GitHub 동기화 연결을 해제했습니다.', 'info');
          }
          break;

        case 'open-install-modal':
          global.CertModals.openInstallModal(deferredInstallPrompt);
          break;

        case 'trigger-pwa-install':
          if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            deferredInstallPrompt.userChoice.then((choice) => {
              if (choice && choice.outcome === 'accepted') {
                showToast('CertPrep Studio 앱 설치를 시작합니다!', 'success');
              }
              deferredInstallPrompt = null;
              global.CertModals.closeModal();
            });
          }
          break;

        case 'export-all-json': {
          const today = global.CertUtils.getTodayDateStr();
          global.CertModals.downloadJsonFile(`certprep-all-backup-${today}.json`, global.CertStore.exportAllJson());
          showToast('전체 자격증 백업 JSON 파일을 다운로드했습니다.', 'success');
          break;
        }

        case 'export-single-json': {
          const today = global.CertUtils.getTodayDateStr();
          const slug = (exam.badge || 'exam').toLowerCase();
          global.CertModals.downloadJsonFile(`certprep-${slug}-${today}.json`, global.CertStore.exportActiveExamJson());
          showToast(`'${exam.title}' 백업 JSON 파일을 다운로드했습니다.`, 'success');
          break;
        }

        case 'import-json-file': {
          const fileInput = document.getElementById('json-import-file');
          const file = fileInput && fileInput.files && fileInput.files[0];
          if (!file) {
            showToast('먼저 JSON 백업 파일을 선택해 주세요.', 'warning');
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const res = global.CertStore.importJson(String(reader.result || ''), 'merge');
              global.CertTimer.syncFromExam(global.CertStore.getActiveExam(), true);
              global.CertModals.closeModal();
              showToast(res.message, 'success');
            } catch (err) {
              showToast(err.message || 'JSON 불러오기에 실패했습니다.', 'error');
            }
          };
          reader.readAsText(file, 'utf-8');
          break;
        }

        case 'restore-cad-seed':
          if (confirm('ServiceNow CAD 일정과 16개 기본 오답 노트를 초기 상태로 복구할까요?')) {
            global.CertStore.restoreCadSeedExam();
            global.CertTimer.syncFromExam(global.CertStore.getActiveExam(), true);
            global.CertModals.closeModal();
            showToast('ServiceNow CAD 초기 데이터를 복구했습니다.', 'success');
          }
          break;

        case 'close-modal':
          global.CertModals.closeModal();
          break;

        // Dashboard quick actions
        case 'start-routine-timer':
          global.CertTimer.setMode('routine');
          global.ViewSchedule.viewState.timerExpanded = true;
          setTab('schedule');
          global.CertTimer.start();
          break;

        case 'start-mock-timer':
          global.CertTimer.setMode('mock');
          global.ViewSchedule.viewState.timerExpanded = true;
          setTab('schedule');
          global.CertTimer.start();
          break;

        case 'filter-domain-notes':
          global.ViewWrongNotes.viewState.tab = 'all';
          global.ViewWrongNotes.viewState.domainId = actionEl.dataset.domainId;
          setTab('wrongNotes');
          break;

        // Timer controls
        case 'timer-mode':
          global.CertTimer.setMode(actionEl.dataset.mode);
          renderActiveView();
          break;

        case 'timer-toggle':
          global.CertTimer.toggle();
          renderActiveView();
          break;

        case 'timer-reset':
          global.CertTimer.resetCurrent();
          renderActiveView();
          break;

        case 'timer-routine-phase':
          global.CertTimer.setRoutinePhase(Number(actionEl.dataset.phase));
          renderActiveView();
          break;

        case 'toggle-timer-panel':
          global.ViewSchedule.viewState.timerExpanded = !global.ViewSchedule.viewState.timerExpanded;
          renderActiveView();
          break;

        case 'mock-q-dot':
          global.CertTimer.cycleQuestionState(Number(actionEl.dataset.qIndex));
          renderActiveView();
          break;

        case 'mock-q-quick':
          global.CertTimer.adjustSolvedQuick(Number(actionEl.dataset.delta));
          renderActiveView();
          break;

        // Schedule actions
        case 'schedule-week':
          global.ViewSchedule.viewState.selectedWeek = actionEl.dataset.week;
          renderActiveView();
          break;

        case 'schedule-status':
          global.ViewSchedule.viewState.statusFilter = actionEl.dataset.status;
          renderActiveView();
          break;

        case 'toggle-day-all':
          global.CertStore.toggleAllDayTasks(actionEl.dataset.dayId);
          break;

        case 'delete-task':
          global.CertStore.deleteTaskFromDay(actionEl.dataset.dayId, actionEl.dataset.taskId);
          break;

        case 'add-day':
          global.CertModals.openDayModal(exam, null);
          break;

        case 'edit-day':
          global.CertModals.openDayModal(exam, actionEl.dataset.dayId);
          break;

        case 'delete-day-confirm':
          if (confirm('이 날짜의 학습 일정을 삭제할까요?')) {
            global.CertStore.deleteScheduleDay(actionEl.dataset.dayId);
            global.CertModals.closeModal();
            showToast('일정을 삭제했습니다.', 'info');
          }
          break;

        // Dumps actions
        case 'dump-chart-mode':
          global.ViewDumps.viewState.chartMode = actionEl.dataset.mode;
          renderActiveView();
          break;

        case 'add-practice-test': {
          const nextNum = exam.practiceTests.length + 1;
          global.CertStore.addPracticeTest(`실전 테스트 ${nextNum}회차`, exam.mockQuestionCount || 60);
          showToast(`실전 테스트 ${nextNum}회차를 추가했습니다.`, 'success');
          break;
        }

        case 'add-practice-round':
          global.CertStore.addPracticeRound();
          showToast('회독 열을 추가했습니다.', 'success');
          break;

        case 'delete-practice-test':
          if (confirm('이 테스트 회차의 점수 기록을 삭제할까요?')) {
            global.CertStore.deletePracticeTest(actionEl.dataset.testId);
          }
          break;

        // Wrong Notes actions
        case 'open-note-modal':
          global.CertModals.openWrongNoteModal(exam, null);
          break;

        case 'edit-note':
          global.CertModals.openWrongNoteModal(exam, actionEl.dataset.noteId);
          break;

        case 'delete-note':
          if (confirm('이 오답 노트를 삭제할까요?')) {
            global.CertStore.deleteWrongNote(actionEl.dataset.noteId);
            showToast('오답 노트를 삭제했습니다.', 'info');
          }
          break;

        case 'note-tab':
          global.ViewWrongNotes.viewState.tab = actionEl.dataset.tab;
          renderActiveView();
          break;

        case 'note-select-option':
          global.ViewWrongNotes.toggleChoice(
            actionEl.dataset.noteId,
            Number(actionEl.dataset.optionIdx),
            actionEl.dataset.multi === 'true'
          );
          renderActiveView();
          break;

        case 'note-reveal-answer':
          global.ViewWrongNotes.revealNote(actionEl.dataset.noteId);
          renderActiveView();
          break;

        case 'note-hide-answer':
          global.ViewWrongNotes.hideNote(actionEl.dataset.noteId);
          renderActiveView();
          break;

        case 'note-count': {
          const delta = Number(actionEl.dataset.delta);
          const before = exam.wrongNotes.find((n) => n.id === actionEl.dataset.noteId);
          const prevCount = before ? before.wrongCount || 1 : 1;
          const wasMastered = before ? before.mastery === 'mastered' : false;
          global.CertStore.adjustWrongCount(actionEl.dataset.noteId, delta);
          if (delta > 0 && wasMastered) {
            showToast('⚠️ 암기 후 재오답으로 체크되었습니다!', 'warning');
          } else if (delta > 0 && prevCount === 1) {
            showToast('🔥 2중 오답(최우선 암기) 탭에 자동 분류되었습니다!', 'warning');
          }
          break;
        }

        case 'toggle-note-mastery': {
          const targetNote = exam.wrongNotes.find((n) => n.id === actionEl.dataset.noteId);
          if (targetNote) {
            const wasMastered = targetNote.mastery === 'mastered';
            const next = wasMastered ? 'review' : 'mastered';
            global.CertStore.setNoteMastery(targetNote.id, next);
            if (wasMastered && next === 'review') {
              showToast('⚠️ 암기 후 재오답으로 기록되었습니다.', 'warning');
            }
          }
          break;
        }

        case 'jump-flashcards-double':
          global.ViewFlashcards.viewState.queueMode = 'double';
          global.ViewFlashcards.resetPosition();
          setTab('flashcards');
          break;

        // Flashcard actions
        case 'fc-queue':
          global.ViewFlashcards.viewState.queueMode = actionEl.dataset.mode;
          global.ViewFlashcards.resetPosition();
          renderActiveView();
          break;

        case 'fc-select-choice':
          e.stopPropagation();
          global.ViewFlashcards.toggleChoice(
            Number(actionEl.dataset.optionIdx),
            actionEl.dataset.multi === 'true'
          );
          renderActiveView();
          break;

        case 'fc-flip':
          if (actionEl.classList.contains('flip-scene') && target.closest('[data-no-flip="true"]')) {
            return;
          }
          global.ViewFlashcards.toggleFlip();
          break;

        case 'fc-prev':
          global.ViewFlashcards.stepCard(exam, -1);
          renderActiveView();
          break;

        case 'fc-next':
          global.ViewFlashcards.stepCard(exam, 1);
          renderActiveView();
          break;

        case 'fc-shuffle':
          global.ViewFlashcards.shuffleDeck(exam);
          renderActiveView();
          showToast('카드 순서를 무작위로 섞었습니다.', 'info');
          break;

        case 'fc-reset-mastery':
          if (confirm('모든 플래시카드를 "다시 보기" 상태로 초기화할까요?')) {
            global.CertStore.resetAllMastery();
            global.ViewFlashcards.viewState.queueMode = 'review';
            global.ViewFlashcards.resetPosition();
            showToast('전체 복습 큐를 초기화했습니다. 워밍업 시작!', 'success');
          }
          break;

        case 'fc-toggle-relapsed':
          e.stopPropagation();
          global.CertStore.toggleNoteRelapsed(actionEl.dataset.noteId);
          break;

        case 'fc-mark-again': {
          const before = exam.wrongNotes.find((n) => n.id === actionEl.dataset.noteId);
          const wasMastered = before ? before.mastery === 'mastered' : false;
          global.CertStore.setNoteMastery(actionEl.dataset.noteId, 'review');
          global.ViewFlashcards.stepCard(global.CertStore.getActiveExam(), 1);
          renderActiveView();
          if (wasMastered) {
            showToast('⚠️ 암기 후 재오답으로 기록되었습니다.', 'warning');
          }
          break;
        }

        case 'fc-mark-wrong': {
          const before = exam.wrongNotes.find((n) => n.id === actionEl.dataset.noteId);
          const wasMastered = before ? before.mastery === 'mastered' : false;
          global.CertStore.adjustWrongCount(actionEl.dataset.noteId, 1);
          global.ViewFlashcards.stepCard(global.CertStore.getActiveExam(), 1);
          renderActiveView();
          showToast(
            wasMastered ? '⚠️ 암기 후 재오답 +1 (최우선 암기에 반영)' : '🔥 오답 횟수 +1 (2중 오답 우선 암기에 반영)',
            'warning'
          );
          break;
        }

        case 'fc-mark-mastered':
          global.ViewFlashcards.viewState.flipped = false;
          global.ViewFlashcards.clearSelection();
          global.CertStore.setNoteMastery(actionEl.dataset.noteId, 'mastered');
          if (global.ViewFlashcards.viewState.queueMode !== 'review') {
            global.ViewFlashcards.stepCard(global.CertStore.getActiveExam(), 1);
            renderActiveView();
          }
          break;
      }
    });

    // Change & Input delegation
    document.addEventListener('change', (e) => {
      const target = e.target;
      const action = target.dataset.action;

      if (target.name === 'domWeight') {
        updateDomainWeightSum();
        return;
      }

      if (!action) return;

      switch (action) {
        case 'toggle-task':
          global.CertStore.toggleTask(target.dataset.dayId, target.dataset.taskId);
          break;
        case 'toggle-auto-sync':
          global.CertCloudSync.toggleAutoSync(target.checked);
          showToast(target.checked ? '자동 동기화를 켰습니다.' : '자동 동기화를 껐습니다.', 'info');
          break;
        case 'reminder-toggle-enabled':
          global.CertReminder.updateConfig({ enabled: target.checked });
          break;
        case 'reminder-toggle-skip-off':
          global.CertReminder.updateConfig({ skipOffDays: target.checked });
          break;
        case 'reminder-toggle-sound':
          global.CertReminder.updateConfig({ soundEnabled: target.checked });
          break;
        case 'udemy-toggle-dump':
          global.CertModals.udemySession.recordDump = target.checked;
          global.CertModals.renderUdemyModalBody(global.CertStore.getActiveExam());
          break;
        case 'udemy-select-test':
          global.CertModals.udemySession.testId = target.value;
          break;
        case 'udemy-select-round':
          global.CertModals.udemySession.roundIdx = Number(target.value) || 0;
          break;
        case 'udemy-item-include':
          global.CertModals.updateUdemySessionItem(target.dataset.uid, (it) => {
            it.includeInImport = target.checked;
          });
          global.CertModals.renderUdemyModalBody(global.CertStore.getActiveExam());
          break;
        case 'udemy-item-merge':
          global.CertModals.updateUdemySessionItem(target.dataset.uid, (it) => {
            it.mergeWithExisting = target.checked;
          });
          break;
        case 'udemy-item-domain':
          global.CertModals.updateUdemySessionItem(target.dataset.uid, (it) => {
            it.domainId = target.value;
          });
          break;
        case 'day-memo':
          global.CertStore.updateDayMemo(target.dataset.dayId, target.value);
          break;
        case 'practice-score':
          global.CertStore.updatePracticeScore(target.dataset.testId, Number(target.dataset.roundIdx), target.value);
          break;
        case 'practice-note':
          global.CertStore.updatePracticeNote(target.dataset.testId, target.value);
          break;
        case 'note-domain-filter':
          global.ViewWrongNotes.viewState.domainId = target.value;
          renderActiveView();
          break;
        case 'note-sort':
          global.ViewWrongNotes.viewState.sort = target.value;
          renderActiveView();
          break;
        case 'toggle-note-relapsed':
          global.CertStore.setNoteRelapsed(target.dataset.noteId, target.checked);
          break;
        case 'fc-domain-filter':
          global.ViewFlashcards.viewState.domainId = target.value;
          global.ViewFlashcards.resetPosition();
          renderActiveView();
          break;
        case 'podcast-toggle-exclude-mastered':
          global.CertPodcast.setExcludeMastered(target.checked);
          renderActiveView();
          break;
      }
    });

    document.addEventListener('input', (e) => {
      const target = e.target;
      if (target.name === 'domWeight') {
        updateDomainWeightSum();
        return;
      }
      if (target.dataset.action === 'note-search') {
        global.ViewWrongNotes.viewState.search = target.value;
        renderActiveView();
      } else if (target.dataset.action === 'udemy-source-tag') {
        global.CertModals.udemySession.sourceTag = target.value;
      } else if (target.dataset.action === 'udemy-item-keypoint') {
        global.CertModals.updateUdemySessionItem(target.dataset.uid, (it) => {
          it.keyPoint = target.value;
        });
      }
    });

    // Submit delegation
    document.addEventListener('submit', (e) => {
      const form = e.target;
      if (form.dataset.action === 'add-task-form') {
        e.preventDefault();
        const input = form.querySelector('input[name="taskText"]');
        if (input && input.value.trim()) {
          global.CertStore.addTaskToDay(form.dataset.dayId, input.value);
          input.value = '';
        }
        return;
      }
      global.CertModals.handleModalSubmit(e);
    });

    // Keyboard shortcuts (Flashcards + Escape modal)
    document.addEventListener('keydown', (e) => {
      const bd = document.getElementById('modal-backdrop');
      if (bd && !bd.hidden) {
        if (e.key === 'Escape') global.CertModals.closeModal();
        return;
      }

      if (activeTab !== 'flashcards') return;
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      const exam = global.CertStore.getActiveExam();
      const deck = global.ViewFlashcards.getDeck(exam);
      if (!deck.length) return;
      const curCard = deck[global.ViewFlashcards.viewState.currentIndex];

      if (e.code === 'Space') {
        e.preventDefault();
        global.ViewFlashcards.toggleFlip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        global.ViewFlashcards.stepCard(exam, 1);
        renderActiveView();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        global.ViewFlashcards.stepCard(exam, -1);
        renderActiveView();
      } else if (e.key === '1' && curCard) {
        const wasMastered = curCard.mastery === 'mastered';
        global.CertStore.setNoteMastery(curCard.id, 'review');
        global.ViewFlashcards.stepCard(global.CertStore.getActiveExam(), 1);
        renderActiveView();
        if (wasMastered) {
          showToast('⚠️ 암기 후 재오답으로 기록되었습니다.', 'warning');
        }
      } else if (e.key === '2' && curCard) {
        global.ViewFlashcards.viewState.flipped = false;
        global.ViewFlashcards.clearSelection();
        global.CertStore.setNoteMastery(curCard.id, 'mastered');
      } else if (e.key === '3' && curCard) {
        const wasMastered = curCard.mastery === 'mastered';
        global.CertStore.adjustWrongCount(curCard.id, 1);
        global.ViewFlashcards.stepCard(global.CertStore.getActiveExam(), 1);
        renderActiveView();
        if (wasMastered) {
          showToast('⚠️ 암기 후 재오답 +1 (최우선 암기에 반영)', 'warning');
        }
      }
    });
  }

  function updateDomainWeightSum() {
    const sumEl = document.getElementById('domain-weight-sum');
    if (!sumEl) return;
    let total = 0;
    document.querySelectorAll('#domain-editor-list [name="domWeight"]').forEach((inp) => {
      total += Number(inp.value) || 0;
    });
    sumEl.textContent = String(total);
    sumEl.style.color = total === 100 ? 'var(--success)' : 'var(--warning)';
  }

  function registerPwaSupport() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const lbl = document.getElementById('desktop-install-label');
      if (lbl) lbl.textContent = '앱으로 설치 (바로 설치 가능)';
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      showToast('CertPrep Studio 앱이 설치되었습니다!', 'success');
    });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || refreshing) return;
        const reloadKey = 'certprep_sw_reloaded_v21';
        try {
          if (sessionStorage.getItem(reloadKey)) return;
          sessionStorage.setItem(reloadKey, '1');
        } catch (e) {
          // ignore sessionStorage restrictions
        }
        refreshing = true;
        window.location.reload();
      });

      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          if (reg && typeof reg.update === 'function') {
            reg.update().catch(() => {});
          }
        })
        .catch((err) => {
          console.warn('ServiceWorker registration skipped:', err);
        });
    }
  }

  function init() {
    global.CertStore.init();
    const activeExam = global.CertStore.getActiveExam();
    global.CertTimer.syncFromExam(activeExam, true);

    // Support PWA shortcut hashes (#dashboard, #wrongNotes, #flashcards)
    const initialHash = (location.hash || '').replace('#', '');
    if (NAV_ITEMS.some((n) => n.id === initialHash)) {
      activeTab = initialHash;
    }

    renderStaticShellIcons();
    setupEventListeners();
    registerPwaSupport();

    if (global.CertCloudSync) {
      global.CertCloudSync.subscribe((info) => {
        renderSyncIndicator(info);
      });
      global.CertCloudSync.init();
      renderSyncIndicator();
    }

    if (global.CertReminder) {
      global.CertReminder.subscribe((cfg) => {
        renderReminderIndicator(cfg);
      });
      global.CertReminder.init();
      renderReminderIndicator();
    }

    global.CertStore.subscribe(() => {
      if (global.CertPodcast) {
        global.CertPodcast.ensureFreshEpisode(global.CertStore.getActiveExam(), false);
      }
      renderActiveView();
    });

    if (global.CertPodcast) {
      global.CertPodcast.init();
      global.CertPodcast.ensureFreshEpisode(activeExam, true);
    }

    global.CertTimer.subscribe(() => {
      renderFloatingTimer();
      if (activeTab === 'schedule') {
        global.ViewSchedule.updateTimerDisplayOnly();
      }
    });

    // Real-time D-Day 1-second tick
    countdownInterval = setInterval(() => {
      if (activeTab === 'dashboard') {
        global.ViewDashboard.updateLiveCountdown(global.CertStore.getActiveExam());
      }
    }, 1000);

    renderActiveView();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
