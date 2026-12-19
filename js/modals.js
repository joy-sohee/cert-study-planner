// js/modals.js
// Reusable Modals: Exam Manager (Add New Cert / Edit Settings / Domain Editor), Wrong Note CRUD, Day Editor, JSON Backup/Restore

(function (global) {
  'use strict';

  const { escapeHtml, safeUrl, generateId, generateScheduleRange, getTodayDateStr, icon, showToast } = global.CertUtils;

  const modalBackdrop = () => document.getElementById('modal-backdrop');
  const modalDialog = () => document.getElementById('modal-dialog');

  function openModal(html, opts) {
    const bd = modalBackdrop();
    const dlg = modalDialog();
    if (!bd || !dlg) return;
    dlg.className = `modal-dialog ${opts && opts.wide ? 'wide' : ''}`;
    dlg.innerHTML = html;
    bd.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    const bd = modalBackdrop();
    if (!bd) return;
    bd.hidden = true;
    document.body.style.overflow = '';
  }

  // ==================== 1. WRONG NOTE MODAL ====================
  function openWrongNoteModal(exam, existingNoteId) {
    const note = existingNoteId ? exam.wrongNotes.find((n) => n.id === existingNoteId) : null;
    const isEdit = Boolean(note);

    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? '오답 노트 수정' : '새 오답 노트 등록'}</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
      </div>
      <form id="wrong-note-form" data-note-id="${isEdit ? escapeHtml(note.id) : ''}">
        <div class="modal-body">
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">시험 영역</label>
              <select class="select" name="domainId" required>
                ${exam.domains
                  .map(
                    (d, idx) => `
                      <option value="${escapeHtml(d.id)}" ${note && note.domainId === d.id ? 'selected' : ''}>
                        영역 ${d.number || idx + 1}. ${escapeHtml(d.name)} (${d.weight}%)
                      </option>
                    `
                  )
                  .join('')}
              </select>
            </div>
            <div class="form-row-2" style="gap:8px;">
              <div class="form-group">
                <label class="form-label">오답 횟수 (2회↑ 자동 2중 오답)</label>
                <input type="number" class="input" name="wrongCount" min="1" max="99" value="${note ? note.wrongCount : 1}" required />
              </div>
              <div class="form-group">
                <label class="form-label">출처 태그 (선택)</label>
                <input type="text" class="input" name="source" placeholder="예: 2회차, 모의고사" value="${note ? escapeHtml(note.source || '') : ''}" />
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">문제 / 질문 (백틱 \`코드\` 강조 지원)</label>
            <textarea class="textarea" name="question" required placeholder="예: 서버 측에서 현재 로그인 사용자 sys_id 조회 메서드는?">${note ? escapeHtml(note.question) : ''}</textarea>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">정답 (Correct Answer)</label>
              <textarea class="textarea" name="correctAnswer" required placeholder="예: \`gs.getUserID()\`">${note ? escapeHtml(note.correctAnswer) : ''}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">내가 선택한 오답 / 주의 함정 (선택)</label>
              <textarea class="textarea" name="myWrongAnswer" placeholder="예: \`gs.getUserSysID()\`">${note ? escapeHtml(note.myWrongAnswer || '') : ''}</textarea>
            </div>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">핵심 암기 포인트 (한 줄 요약)</label>
            <input type="text" class="input" name="keyPoint" placeholder="시험 직전 이것만 봐도 떠오르는 한 줄 요약" value="${note ? escapeHtml(note.keyPoint || '') : ''}" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="close-modal">취소</button>
          <button type="submit" class="btn btn-primary">${isEdit ? '수정 저장' : '오답 등록'}</button>
        </div>
      </form>
    `);
  }

  // ==================== 2. SCHEDULE DAY EDITOR MODAL ====================
  function openDayModal(exam, dayId) {
    const day = dayId ? exam.schedule.find((d) => d.id === dayId) : null;
    const isEdit = Boolean(day);
    const maxWeek = exam.schedule.reduce((m, d) => Math.max(m, d.week || 1), 1);

    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">${isEdit ? '학습 일정 편집' : '새 학습 일정 추가'}</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
      </div>
      <form id="day-editor-form" data-day-id="${isEdit ? escapeHtml(day.id) : ''}">
        <div class="modal-body">
          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">날짜</label>
              <input type="date" class="input" name="date" required value="${day ? day.date : getTodayDateStr()}" />
            </div>
            <div class="form-group">
              <label class="form-label">주차 (Week)</label>
              <input type="number" class="input" name="week" min="1" max="52" required value="${day ? day.week : maxWeek}" />
            </div>
            <div class="form-group">
              <label class="form-label">목표 시간 표기</label>
              <input type="text" class="input" name="hoursLabel" placeholder="예: 2h, 4~5h, 휴무" value="${day ? escapeHtml(day.hoursLabel) : '2h'}" />
            </div>
          </div>

          <div class="form-row-2">
            <label style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-surface-2);cursor:pointer;">
              <input type="checkbox" name="isOffDay" ${day && day.isOffDay ? 'checked' : ''} />
              <span style="font-size:13px;font-weight:700;">🌿 휴무일 (공부 제외)</span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:var(--radius-sm);background:var(--bg-surface-2);cursor:pointer;">
              <input type="checkbox" name="isExamDay" ${day && day.isExamDay ? 'checked' : ''} />
              <span style="font-size:13px;font-weight:700;">🎯 D-Day 시험 당일</span>
            </label>
          </div>

          <div class="form-group" style="margin-top:14px;">
            <label class="form-label">휴무 사유 (휴무일 체크 시 표시)</label>
            <input type="text" class="input" name="offReason" placeholder="예: 가족 일정 — 공부 제외" value="${day ? escapeHtml(day.offReason || '') : ''}" />
          </div>

          ${
            !isEdit
              ? `
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">세부 할 일 (줄바꿈으로 구분)</label>
                  <textarea class="textarea" name="tasksText" placeholder="실전 테스트 1회차 풀이&#10;영역 1 핵심 이론 정리"></textarea>
                </div>
              `
              : ''
          }
        </div>
        <div class="modal-footer" style="justify-content:space-between;">
          <div>
            ${
              isEdit
                ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete-day-confirm" data-day-id="${escapeHtml(day.id)}">${icon('trash', 'sm')} 날짜 삭제</button>`
                : ''
            }
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">취소</button>
            <button type="submit" class="btn btn-primary">저장</button>
          </div>
        </div>
      </form>
    `);
  }

  // ==================== 3. EXAM MANAGER & SETTINGS MODAL ====================
  function toDateTimeLocalValue(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day}T${hh}:${mm}`;
  }

  function renderDomainEditorRows(domains) {
    return domains
      .map(
        (d, idx) => `
          <div class="domain-editor-row" data-domain-row>
            <span class="domain-num">${idx + 1}</span>
            <input type="hidden" name="domId" value="${escapeHtml(d.id || generateId('dom'))}" />
            <input type="text" class="input" name="domName" placeholder="영역명 입력" value="${escapeHtml(d.name)}" required />
            <input type="number" class="input" name="domWeight" min="0" max="100" value="${Number(d.weight) || 0}" placeholder="%" required />
            <button type="button" class="icon-btn" data-action="remove-domain-row" title="영역 삭제" style="color:var(--danger)">${icon('trash', 'sm')}</button>
          </div>
        `
      )
      .join('');
  }

  function openExamManagerModal(initialTab) {
    const state = global.CertStore.getState();
    const exam = global.CertStore.getActiveExam();
    const activeTab = initialTab || 'settings'; // 'settings' | 'create' | 'list'
    const presets = global.CertSeed.THEME_PRESETS;

    let bodyHtml = '';
    if (activeTab === 'settings') {
      const totalWeight = exam.domains.reduce((s, d) => s + (Number(d.weight) || 0), 0);
      bodyHtml = `
        <form id="exam-settings-form">
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">자격증 짧은 이름</label>
              <input type="text" class="input" name="title" required value="${escapeHtml(exam.title)}" placeholder="예: ServiceNow CAD, AWS SAA" />
            </div>
            <div class="form-row-2" style="gap:8px;">
              <div class="form-group">
                <label class="form-label">배지 코드 (2~5자)</label>
                <input type="text" class="input" name="badge" maxlength="6" required value="${escapeHtml(exam.badge || '')}" placeholder="CAD" />
              </div>
              <div class="form-group">
                <label class="form-label">목표 합격률 (%)</label>
                <input type="number" class="input" name="targetPassRate" min="50" max="100" required value="${exam.targetPassRate || 90}" />
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">정식 명칭 (대시보드 타이틀)</label>
            <input type="text" class="input" name="fullName" value="${escapeHtml(exam.fullName || exam.title)}" />
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">시험 일시 (D-Day 카운트다운 기준)</label>
              <input type="datetime-local" class="input" name="targetDateTime" required value="${toDateTimeLocalValue(exam.targetDateTime)}" />
            </div>
            <div class="form-group">
              <label class="form-label">한 줄 목표 / 학습 조건</label>
              <input type="text" class="input" name="description" value="${escapeHtml(exam.description || '')}" placeholder="예: 평일 2시간 · 주말 4시간" />
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">실전 모의고사 문항 수 / 제한 시간(분)</label>
              <div class="form-row-2" style="gap:8px;">
                <input type="number" class="input" name="mockQuestionCount" min="5" max="300" value="${exam.mockQuestionCount || 60}" title="문항 수" />
                <input type="number" class="input" name="mockDurationMin" min="5" max="360" value="${exam.mockDurationMin || 90}" title="제한 시간(분)" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">루틴 타이머 프리셋 (1단계분 / 2단계분)</label>
              <div class="form-row-2" style="gap:8px;">
                <input type="number" class="input" name="routinePhase1Min" min="5" max="240" value="${exam.routinePhase1Min || 50}" title="1단계(문제 풀이) 분" />
                <input type="number" class="input" name="routinePhase2Min" min="5" max="240" value="${exam.routinePhase2Min || 70}" title="2단계(오답·암기) 분" />
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">브랜드 컬러 테마</label>
            <div class="theme-swatch-row">
              ${presets
                .map(
                  (p) => `
                    <label class="theme-swatch ${exam.themeId === p.id ? 'active' : ''}" data-theme-swatch>
                      <input type="radio" name="themeId" value="${p.id}" ${exam.themeId === p.id ? 'checked' : ''} style="display:none;" />
                      <span class="swatch-dots">
                        <span class="swatch-dot" style="background:${p.primary}"></span>
                        <span class="swatch-dot" style="background:${p.accentBright}"></span>
                      </span>
                      <span>${escapeHtml(p.name)}</span>
                    </label>
                  `
                )
                .join('')}
            </div>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
              <label class="form-label" style="margin:0;">시험 영역 및 출제 비중(%) — 합계 <span id="domain-weight-sum">${totalWeight}</span>%</label>
              <button type="button" class="btn btn-xs btn-secondary" data-action="add-domain-row">${icon('plus', 'sm')} 영역 추가</button>
            </div>
            <div id="domain-editor-list">
              ${renderDomainEditorRows(exam.domains)}
            </div>
          </div>

          <div class="modal-footer" style="margin:18px -22px -20px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
            <button type="submit" class="btn btn-primary">변경 사항 저장</button>
          </div>
        </form>
      `;
    } else if (activeTab === 'create') {
      const todayStr = getTodayDateStr();
      const targetDefault = new Date();
      targetDefault.setDate(targetDefault.getDate() + 21);
      const endY = targetDefault.getFullYear();
      const endM = String(targetDefault.getMonth() + 1).padStart(2, '0');
      const endD = String(targetDefault.getDate()).padStart(2, '0');
      const endDateStr = `${endY}-${endM}-${endD}`;

      bodyHtml = `
        <form id="create-exam-form">
          <p class="page-subtitle" style="margin-top:0;margin-bottom:14px;">
            ServiceNow CAD 외에도 AWS, CSA, CIS, PMP, 정보처리기사 등 어떤 자격증이든 독립된 스터디 공간으로 추가해 계속 사용할 수 있습니다.
          </p>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">새 자격증 이름 *</label>
              <input type="text" class="input" name="title" required placeholder="예: AWS SAA-C03, ServiceNow CSA" />
            </div>
            <div class="form-row-2" style="gap:8px;">
              <div class="form-group">
                <label class="form-label">배지 코드</label>
                <input type="text" class="input" name="badge" maxlength="6" placeholder="SAA" />
              </div>
              <div class="form-group">
                <label class="form-label">목표 합격률(%)</label>
                <input type="number" class="input" name="targetPassRate" min="50" max="100" value="85" />
              </div>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">학습 시작일</label>
              <input type="date" class="input" name="startDate" required value="${todayStr}" />
            </div>
            <div class="form-group">
              <label class="form-label">시험 날짜 및 시간</label>
              <input type="datetime-local" class="input" name="targetDateTime" required value="${endDateStr}T10:00" />
            </div>
          </div>

          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">모의고사 문항 수</label>
              <input type="number" class="input" name="mockQuestionCount" value="65" min="5" max="300" />
            </div>
            <div class="form-group">
              <label class="form-label">모의고사 시간(분)</label>
              <input type="number" class="input" name="mockDurationMin" value="130" min="5" max="360" />
            </div>
            <div class="form-group">
              <label class="form-label">초기 덤프 회차 수</label>
              <input type="number" class="input" name="dumpCount" value="6" min="1" max="20" />
            </div>
          </div>

          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label">평일 공부 시간</label>
              <input type="text" class="input" name="weekdayHours" value="2h" />
            </div>
            <div class="form-group">
              <label class="form-label">주말 공부 시간</label>
              <input type="text" class="input" name="weekendHours" value="4h" />
            </div>
            <div class="form-group">
              <label class="form-label">휴무일 (YYYY-MM-DD, 쉼표)</label>
              <input type="text" class="input" name="offDates" placeholder="예: 2026-12-25" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">시험 영역 (줄마다 "영역명, 비중%" 형식)</label>
            <textarea class="textarea" name="domainsText">Domain 1 · 핵심 개념 및 설계, 30
Domain 2 · 구현 및 운영, 30
Domain 3 · 보안 및 트러블슈팅, 20
Domain 4 · 통합 및 관리, 20</textarea>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">컬러 테마</label>
            <div class="theme-swatch-row">
              ${presets
                .map(
                  (p, i) => `
                    <label class="theme-swatch ${i === 1 ? 'active' : ''}" data-theme-swatch>
                      <input type="radio" name="themeId" value="${p.id}" ${i === 1 ? 'checked' : ''} style="display:none;" />
                      <span class="swatch-dots">
                        <span class="swatch-dot" style="background:${p.primary}"></span>
                        <span class="swatch-dot" style="background:${p.accentBright}"></span>
                      </span>
                      <span>${escapeHtml(p.name)}</span>
                    </label>
                  `
                )
                .join('')}
            </div>
          </div>

          <div class="modal-footer" style="margin:18px -22px -20px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">취소</button>
            <button type="submit" class="btn btn-accent">새 자격증 플랜 생성 →</button>
          </div>
        </form>
      `;
    } else {
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${state.exams
            .map((e) => {
              const isCurrent = e.id === state.activeExamId;
              const stats = global.CertStore.computeExamStats(e);
              const cd = global.CertUtils.getCountdownParts(e.targetDateTime);
              return `
                <div class="card" style="padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;${isCurrent ? 'border-color:var(--brand-accent);' : ''}">
                  <div>
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span class="exam-badge sm">${escapeHtml(e.badge || 'CERT')}</span>
                      <strong>${escapeHtml(e.title)}</strong>
                      <span class="badge badge-primary">${escapeHtml(cd.dDayLabel)}</span>
                      ${isCurrent ? '<span class="badge badge-success">현재 선택됨</span>' : ''}
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">
                      진도율 ${stats.taskProgressPct}% · 오답 ${stats.totalWrongNotes}문항 (2중 오답 ${stats.doubleWrongCount}건)
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;">
                    ${
                      !isCurrent
                        ? `<button type="button" class="btn btn-xs btn-primary" data-action="switch-exam-modal" data-exam-id="${escapeHtml(e.id)}">전환</button>`
                        : ''
                    }
                    ${
                      state.exams.length > 1
                        ? `<button type="button" class="btn btn-xs btn-danger" data-action="delete-exam-modal" data-exam-id="${escapeHtml(e.id)}">삭제</button>`
                        : ''
                    }
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
        <div style="margin-top:16px;text-align:right;">
          <button type="button" class="btn btn-accent" data-action="exam-modal-tab" data-tab="create">${icon('plus', 'sm')} 새 자격증 추가하기</button>
        </div>
      `;
    }

    openModal(
      `
        <div class="modal-header">
          <h2 class="modal-title">자격증 관리 &amp; 시험 설정</h2>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
        </div>
        <div class="modal-body">
          <div class="pill-tabs" style="margin-bottom:16px;">
            <button type="button" class="pill-tab ${activeTab === 'settings' ? 'active' : ''}" data-action="exam-modal-tab" data-tab="settings">현재 시험 설정</button>
            <button type="button" class="pill-tab ${activeTab === 'list' ? 'active' : ''}" data-action="exam-modal-tab" data-tab="list">내 자격증 목록 (${state.exams.length})</button>
            <button type="button" class="pill-tab ${activeTab === 'create' ? 'active' : ''}" data-action="exam-modal-tab" data-tab="create">+ 새 자격증 추가</button>
          </div>
          ${bodyHtml}
        </div>
      `,
      { wide: true }
    );
  }

  // ==================== 4. JSON BACKUP & RESTORE MODAL ====================
  function openBackupModal() {
    const exam = global.CertStore.getActiveExam();
    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">데이터 백업 / 복원 (JSON)</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
      </div>
      <div class="modal-body">
        <p class="page-subtitle" style="margin-top:0;margin-bottom:16px;">
          모든 학습 기록은 브라우저 <code>localStorage</code>에 자동 저장됩니다. PC ↔ 모바일 이동이나 안전한 보관을 위해 JSON 백업을 활용해 보세요.
        </p>

        <div class="card" style="background:var(--bg-surface-2);margin-bottom:14px;">
          <h3 style="margin:0 0 10px;font-size:14.5px;">내보내기 (Export)</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-action="export-all-json">
              ${icon('backup', 'sm')} 전체 자격증 백업 다운로드
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="export-single-json">
              현재 시험만 내보내기 (${escapeHtml(exam.badge || exam.title)})
            </button>
          </div>
        </div>

        <div class="card" style="background:var(--bg-surface-2);margin-bottom:14px;">
          <h3 style="margin:0 0 8px;font-size:14.5px;">가져오기 (Import)</h3>
          <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-muted);">
            내보낸 JSON 파일을 선택하면 전체 복원하거나, 단일 자격증 파일을 현재 목록에 추가할 수 있습니다.
          </p>
          <input type="file" id="json-import-file" accept=".json,application/json" class="input" style="padding:7px;" />
          <div style="margin-top:10px;">
            <button type="button" class="btn btn-accent btn-sm" data-action="import-json-file">선택한 JSON 불러오기</button>
          </div>
        </div>

        <div class="card" style="border-color:rgba(239,68,68,0.25);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <strong style="font-size:13.5px;">ServiceNow CAD 기본 초기 데이터 복구</strong>
              <div style="font-size:12px;color:var(--text-muted);">CAD 3주 일정과 16개 기본 오답 카드를 초기 상태로 되돌립니다.</div>
            </div>
            <button type="button" class="btn btn-danger btn-xs" data-action="restore-cad-seed">CAD 초기값 복구</button>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
      </div>
    `);
  }

  // ==================== 5. PWA & DESKTOP APP INSTALL MODAL ====================
  function openInstallModal(deferredPrompt) {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

    openModal(`
      <div class="modal-header">
        <h2 class="modal-title">앱으로 설치 &amp; 실행 가이드 (PC · 모바일)</h2>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
      </div>
      <div class="modal-body">
        ${
          isStandalone
            ? `<div class="mission-off-banner" style="background:var(--success-soft);margin-bottom:14px;">
                 <span>✅</span>
                 <div>현재 <strong>독립 앱 모드(Standalone)</strong>로 실행 중입니다! 오프라인에서도 바로 학습할 수 있어요.</div>
               </div>`
            : deferredPrompt
            ? `<div class="card" style="background:var(--brand-soft);border-color:var(--brand-accent);margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                 <div>
                   <strong style="font-size:14.5px;">지금 바로 앱으로 설치 가능!</strong>
                   <div style="font-size:12.5px;color:var(--text-secondary);">브라우저 주소창 없이 바탕화면/홈 화면 아이콘으로 실행됩니다.</div>
                 </div>
                 <button type="button" class="btn btn-accent" data-action="trigger-pwa-install">지금 앱 설치하기</button>
               </div>`
            : ''
        }

        <div class="card" style="background:var(--bg-surface-2);margin-bottom:12px;">
          <h3 style="margin:0 0 6px;font-size:14.5px;">💻 Windows PC 단독 실행 앱 (.exe)</h3>
          <p style="margin:0;font-size:13px;color:var(--text-secondary);">
            프로젝트 폴더의 <code>CertPrepStudio.exe</code>를 더블 클릭하면 브라우저 주소창 없이 독립 앱 창으로 즉시 실행됩니다. (<code>바탕화면_바로가기_만들기.bat</code>로 바탕화면 아이콘도 만들 수 있습니다.)
          </p>
        </div>

        <div class="card" style="background:var(--bg-surface-2);margin-bottom:12px;">
          <h3 style="margin:0 0 6px;font-size:14.5px;">📱 스마트폰(iOS / Android) 앱처럼 설치하기 (PWA)</h3>
          <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-secondary);display:flex;flex-direction:column;gap:5px;">
            <li><strong>iPhone (Safari)</strong>: 하단 <strong>공유(□↑)</strong> 버튼 → <strong>'홈 화면에 추가'</strong> 선택</li>
            <li><strong>Android (Chrome)</strong>: 우측 상단 <strong>⋮ 메뉴</strong> → <strong>'앱 설치'</strong> 또는 <strong>'홈 화면에 추가'</strong> 선택</li>
            <li><strong>외부/이동 중 사용 팁</strong>: 폴더를 Netlify Drop(<code>app.netlify.com/drop</code>)이나 GitHub Pages에 올려두면 언제 어디서나 스마트폰 앱으로 실행·오프라인 복습이 가능합니다.</li>
          </ul>
        </div>

        <div class="card" style="background:var(--bg-surface-2);">
          <h3 style="margin:0 0 6px;font-size:14.5px;">🔄 PC ↔ 모바일 데이터 동기화 팁</h3>
          <p style="margin:0;font-size:13px;color:var(--text-secondary);">
            PC에서 오답 노트를 정리한 뒤 <strong>JSON 백업 / 복원</strong>으로 내보내어 모바일에서 불러오면 이동 중 플래시카드 암기를 바로 이어서 할 수 있습니다.
          </p>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
      </div>
    `);
  }

  // ==================== 6. GITHUB GIST CLOUD SYNC MODAL ====================
  function formatSyncTime(iso) {
    if (!iso) return '아직 기록 없음';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${m}/${day} ${hh}:${mm}:${ss}`;
  }

  function openCloudSyncModal() {
    const syncInfo = global.CertCloudSync.getStatus();
    const cfg = syncInfo.config;
    const connected = Boolean(cfg.enabled && cfg.token && cfg.gistId);

    const statusBadge =
      syncInfo.state === 'synced'
        ? '<span class="badge badge-success">● 연결됨 · 동기화 완료</span>'
        : syncInfo.state === 'syncing'
        ? '<span class="badge badge-primary">⟳ 동기화 중...</span>'
        : syncInfo.state === 'offline'
        ? '<span class="badge badge-warning">오프라인 대기</span>'
        : syncInfo.state === 'error'
        ? '<span class="badge badge-danger">오류 발생</span>'
        : '<span class="badge badge-neutral">미연결</span>';

    openModal(
      `
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <h2 class="modal-title">GitHub 클라우드 자동 동기화</h2>
            ${statusBadge}
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
        </div>
        <div class="modal-body">
          <p class="page-subtitle" style="margin-top:0;margin-bottom:14px;">
            내 GitHub 계정의 <strong>비공개(Secret) Gist</strong>에 학습 데이터를 자동 저장하여 <strong>회사 PC · 개인 PC · 스마트폰 앱</strong> 3곳에서 항상 같은 데이터로 이어서 공부할 수 있습니다.
          </p>

          ${
            syncInfo.lastError
              ? `<div class="card" style="background:var(--danger-soft);border-color:rgba(239,68,68,0.3);padding:11px 14px;margin-bottom:14px;font-size:12.5px;color:var(--danger);font-weight:600;">
                   ⚠️ ${escapeHtml(syncInfo.lastError)}
                 </div>`
              : ''
          }

          ${
            connected
              ? `
                <div class="card" style="background:var(--bg-surface-2);margin-bottom:14px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
                    <div>
                      <div style="font-size:14px;font-weight:800;">GitHub 계정: <code>@${escapeHtml(cfg.username || 'connected')}</code></div>
                      <div style="font-size:12px;color:var(--text-muted);margin-top:3px;">
                        비공개 Gist ID: <code>${escapeHtml(cfg.gistId)}</code> · 마지막 동기화: <strong>${escapeHtml(formatSyncTime(cfg.lastSyncedAt))}</strong>
                      </div>
                    </div>
                    <a href="https://gist.github.com/${escapeHtml(cfg.gistId)}" target="_blank" rel="noopener" class="btn btn-xs btn-secondary">GitHub에서 보기 ↗</a>
                  </div>

                  <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer;margin-bottom:12px;">
                    <input type="checkbox" data-action="toggle-auto-sync" ${cfg.autoSync ? 'checked' : ''} />
                    <span>체크·오답 입력 시 자동 업로드 &amp; 앱 열 때 자동 불러오기</span>
                  </label>

                  <div style="display:flex;gap:8px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-accent btn-sm" data-action="cloud-sync-now">🔄 지금 동기화</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="cloud-force-push">⬆️ 이 기기 → 클라우드 덮어쓰기</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="cloud-force-pull">⬇️ 클라우드 → 이 기기 내려받기</button>
                  </div>
                </div>

                <div class="card" style="background:var(--brand-soft);border-color:var(--brand-accent);margin-bottom:14px;">
                  <strong style="font-size:13.5px;">💻 회사 PC · 📱 스마트폰에 똑같이 연결하는 법</strong>
                  <p style="margin:6px 0 0;font-size:12.5px;color:var(--text-secondary);">
                    다른 기기에서도 이 <strong>GitHub 동기화</strong> 창을 열고 <strong>같은 GitHub 토큰</strong>만 붙여 넣으세요. 앱이 <code>certprep-studio-data.json</code> 비공개 Gist를 자동으로 찾아 바로 동기화해 줍니다!
                  </p>
                </div>

                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                  <span style="font-size:12px;color:var(--text-muted);">토큰은 이 기기 브라우저에만 저장되며 JSON 백업 파일에는 포함되지 않습니다.</span>
                  <button type="button" class="btn btn-danger btn-xs" data-action="cloud-disconnect">연결 해제 (토큰 삭제)</button>
                </div>
              `
              : `
                <div class="card" style="background:var(--bg-surface-2);margin-bottom:14px;">
                  <strong style="font-size:13.5px;display:block;margin-bottom:6px;">🔑 30초 설정 가이드 (무료 · 1회만 발급)</strong>
                  <ol style="margin:0;padding-left:18px;font-size:12.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:5px;">
                    <li>
                      <a href="https://github.com/settings/tokens/new?scopes=gist&description=CertPrep-Studio-Sync" target="_blank" rel="noopener" style="color:var(--brand-accent);font-weight:700;text-decoration:underline;">
                        GitHub 토큰 발급 페이지 열기 (gist 권한 자동 체크됨) ↗
                      </a>
                    </li>
                    <li>Expiration(만료 기간)은 보안을 위해 <strong>30일 또는 90일 등 짧은 기간</strong>으로 설정하고, 권한은 <strong><code>gist</code>만</strong> 최소 권한으로 유지한 뒤 <strong>Generate token</strong> 클릭</li>
                    <li>생성된 <code>ghp_...</code> 토큰을 복사해 아래에 붙여 넣고 <strong>연결 및 동기화 시작</strong> 클릭!</li>
                  </ol>
                </div>

                <form id="github-sync-form">
                  <div class="form-group">
                    <label class="form-label">GitHub Personal Access Token (gist 권한) *</label>
                    <input type="password" class="input" name="token" required placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" autocomplete="off" />
                  </div>
                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">기존 Gist ID (선택 — 비워두면 자동 탐색 또는 새로 생성)</label>
                    <input type="text" class="input" name="gistId" placeholder="비워두셔도 자동으로 찾아 연결합니다" autocomplete="off" />
                  </div>
                  <div class="modal-footer" style="margin:18px -22px -20px;">
                    <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
                    <button type="submit" class="btn btn-accent" id="github-connect-submit">☁️ 연결 및 동기화 시작</button>
                  </div>
                </form>
              `
          }
        </div>
        ${
          connected
            ? `<div class="modal-footer">
                 <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
               </div>`
            : ''
        }
      `,
      { wide: true }
    );
  }

  // ==================== 7. DAILY ALARM (07:00 / 19:00) MODAL ====================
  function openReminderModal() {
    const exam = global.CertStore.getActiveExam();
    const cfg = global.CertReminder.getConfig();
    const perm = global.CertReminder.getPermissionState();

    const permBadge =
      perm === 'granted'
        ? '<span class="badge badge-success">브라우저 알림 허용됨</span>'
        : perm === 'denied'
        ? '<span class="badge badge-danger">브라우저 알림 차단됨</span>'
        : perm === 'unsupported'
        ? '<span class="badge badge-neutral">브라우저 미지원</span>'
        : '<span class="badge badge-warning">알림 권한 필요</span>';

    openModal(
      `
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <h2 class="modal-title">🔔 매일 학습 알람 (PC · 스마트폰)</h2>
            ${permBadge}
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
        </div>
        <div class="modal-body">
          <!-- In-App Alarm Config -->
          <div class="card" style="background:var(--bg-surface-2);margin-bottom:14px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <strong style="font-size:14.5px;">1. 앱 실행 중 실시간 알람 시간</strong>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${
                  perm !== 'granted' && perm !== 'unsupported'
                    ? '<button type="button" class="btn btn-xs btn-accent" data-action="reminder-request-perm">알림 권한 허용</button>'
                    : ''
                }
                <button type="button" class="btn btn-xs btn-secondary" data-action="reminder-test">🔔 테스트 알람</button>
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
              ${cfg.times
                .map(
                  (t) => `
                    <span class="badge badge-navy" style="padding:5px 10px;font-size:13px;">
                      ⏰ ${escapeHtml(t)}
                      <button type="button" data-action="reminder-remove-time" data-time="${escapeHtml(t)}" style="color:#FFFFFF;opacity:0.8;margin-left:4px;font-weight:800;" title="삭제">×</button>
                    </span>
                  `
                )
                .join('')}
            </div>

            <form id="reminder-add-time-form" style="display:flex;gap:8px;align-items:center;margin-bottom:12px;max-width:260px;">
              <input type="time" class="input" name="newTime" value="21:00" required />
              <button type="submit" class="btn btn-xs btn-primary">시간 추가</button>
            </form>

            <div style="display:flex;flex-direction:column;gap:7px;font-size:13px;">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" data-action="reminder-toggle-enabled" ${cfg.enabled ? 'checked' : ''} />
                <span>매일 설정된 시각에 D-Day · 오늘의 미션 알람 켜기</span>
              </label>
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" data-action="reminder-toggle-skip-off" ${cfg.skipOffDays ? 'checked' : ''} />
                <span>휴무일(예: 12/5, 12/11)에는 알람 건너뛰기</span>
              </label>
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                <input type="checkbox" data-action="reminder-toggle-sound" ${cfg.soundEnabled ? 'checked' : ''} />
                <span>알람 시 부드러운 알림음 재생</span>
              </label>
            </div>
          </div>

          <!-- Guaranteed Background Alarms (App Closed) -->
          <div class="card" style="background:var(--brand-soft);border-color:var(--brand-accent);margin-bottom:14px;">
            <strong style="font-size:14.5px;display:block;margin-bottom:6px;">2. 📱 폰 + 💻 PC 앱이 꺼져 있어도 100% 울리는 알람 (추천)</strong>
            <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-secondary);">
              현재 자격증(<strong>${escapeHtml(exam.title)}</strong>) 전체 일정에 대해 <strong>${escapeHtml(cfg.times.join(', '))}</strong> 알람이 포함된 캘린더 파일(<code>.ics</code>)을 내려받으세요. iPhone 캘린더 · Google 캘린더 · 회사 PC Outlook에 1번만 넣으면 앱이 꺼져 있어도 정각에 오늘의 미션과 함께 알람이 울립니다!
            </p>
            <button type="button" class="btn btn-accent btn-sm" data-action="reminder-download-ics">
              📅 폰·PC 캘린더 알람 (.ics) 다운로드
            </button>
          </div>

          <!-- Windows Task Scheduler + GitHub Actions Push -->
          <div class="card" style="background:var(--bg-surface-2);">
            <strong style="font-size:14px;display:block;margin-bottom:6px;">3. 자동 백그라운드 푸시 옵션 (PC 전용 &amp; GitHub 클라우드)</strong>
            <ul style="margin:0;padding-left:18px;font-size:12.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:5px;">
              <li><strong>Windows PC 백그라운드 알람</strong>: 폴더 안의 <code>PC_알람_등록.bat</code>를 실행하면 Windows 작업 스케줄러에 매일 07:00 / 19:00 알림이 등록되어 앱이 꺼져 있어도 Windows 알림이 뜹니다. (<code>PC_알람_해제.bat</code>로 언제든 해제)</li>
              <li><strong>GitHub Actions 실시간 스마트폰·PC 푸시</strong>: 저장소에 포함된 <code>.github/workflows/daily-study-alarm.yml</code>에 <code>NTFY_TOPIC</code> 시크릿만 넣으면 매일 오전/오후 7시(KST)에 GitHub가 비공개 Gist의 실제 진도를 읽어 스마트폰(<code>ntfy</code> 앱)과 PC로 맞춤 푸시를 자동 발송합니다.</li>
            </ul>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
        </div>
      `,
      { wide: true }
    );
  }

  // ==================== 8. UDEMY HISTORY ANALYZER & BULK IMPORT MODAL ====================
  const udemySession = {
    step: 'input', // 'input' | 'review'
    rawText: '',
    parsed: null,
    showOnlyWrong: true,
    recordDump: true,
    testId: '',
    roundIdx: 0,
    sourceTag: 'Udemy 실전'
  };

  function openUdemyAnalyzerModal(reset) {
    const exam = global.CertStore.getActiveExam();
    if (reset) {
      udemySession.step = 'input';
      udemySession.rawText = '';
      udemySession.parsed = null;
      udemySession.showOnlyWrong = true;
      udemySession.recordDump = true;
      udemySession.testId = exam.practiceTests[0] ? exam.practiceTests[0].id : '__new__';
      udemySession.roundIdx = 0;
      udemySession.sourceTag = exam.practiceTests[0] ? `Udemy ${exam.practiceTests[0].name}` : 'Udemy 풀이';
    }
    renderUdemyModalBody(exam);
  }

  function renderUdemyModalBody(exam) {
    const courses = Array.isArray(exam.udemyCourses) ? exam.udemyCourses : [];

    if (udemySession.step === 'input' || !udemySession.parsed) {
      openModal(
        `
          <div class="modal-header">
            <div>
              <h2 class="modal-title">📥 유데미(Udemy) 풀이 히스토리 자동 분석기</h2>
            </div>
            <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
          </div>
          <div class="modal-body">
            ${
              courses.length > 0
                ? `
                  <div class="udemy-course-strip">
                    <span class="udemy-strip-label">구매한 Udemy 강의 바로가기</span>
                    <div class="udemy-course-links">
                      ${courses
                        .map(
                          (c, idx) => `
                            <a href="${safeUrl(c.url)}" target="_blank" rel="noopener noreferrer" class="udemy-course-chip">
                              <span>🎓 강의 ${idx + 1}:</span>
                              <span>${escapeHtml(c.title)}</span>
                              <span>↗</span>
                            </a>
                          `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                : ''
            }

            <p class="page-subtitle" style="margin-top:0;margin-bottom:10px;">
              유데미 연습 테스트 결과 화면에서 <strong>질문 1 ~ 마지막 질문 전체를 드래그 복사(<code>Ctrl+C</code>)</strong>해 그대로 붙여넣으세요.<br />
              정답률·영역별 취약점 분석, 덤프 트래커 점수 기록, <strong>오답 자동 추출 + 기존 오답 중복 감지(2중 오답 승격)</strong>까지 한 번에 정리합니다!
            </p>

            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">유데미 풀이 히스토리 붙여넣기 (한국어 / 영어 UI 모두 지원)</label>
              <textarea class="textarea udemy-paste-area" id="udemy-raw-input" placeholder="예시:&#10;질문 1정답How can a developer extract data...&#10;선택이 옳습니다&#10;Use the XMLDocument2 API...&#10;전반적인 설명...&#10;질문 4오답Which role is required...">${escapeHtml(udemySession.rawText)}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-action="close-modal">닫기</button>
            <button type="button" class="btn btn-accent" data-action="udemy-run-analyze">🔍 풀이 결과 자동 분석하기</button>
          </div>
        `,
        { wide: true }
      );
      return;
    }

    // Step 2: Analysis Report & Interactive Import Preview
    const { items, summary } = udemySession.parsed;
    const targetRate = exam.targetPassRate || 90;
    const passed = summary.accuracyPct >= targetRate;
    const roundCount = Math.max(3, exam.roundCount || 3);

    const visibleItems = udemySession.showOnlyWrong ? items.filter((it) => !it.isCorrect) : items;
    const selectedCount = items.filter((it) => it.includeInImport).length;

    openModal(
      `
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <h2 class="modal-title">📊 유데미 풀이 자동 분석 리포트</h2>
            <span class="badge ${passed ? 'badge-success' : 'badge-warning'}">
              ${summary.correctCount} / ${summary.total} (${summary.accuracyPct}%) · ${passed ? '목표 달성 🏆' : `목표 ${targetRate}%`}
            </span>
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="닫기">${icon('close')}</button>
        </div>

        <div class="modal-body">
          <!-- 1. Score & Repeat Wrong Summary -->
          <div class="udemy-kpi-row">
            <div class="udemy-kpi-box">
              <span>정답률</span>
              <strong style="color:${passed ? 'var(--success)' : 'var(--warning)'}">${summary.accuracyPct}%</strong>
              <small>${summary.correctCount}정답 / ${summary.wrongCount}오답</small>
            </div>
            <div class="udemy-kpi-box">
              <span>신규 오답</span>
              <strong>${summary.newWrongCount}건</strong>
              <small>오답 노트에 새로 추가</small>
            </div>
            <div class="udemy-kpi-box hot">
              <span>🔥 기존 오답 재틀림</span>
              <strong style="color:var(--danger)">${summary.repeatWrongCount}건</strong>
              <small>${summary.relapsedWrongCount > 0 ? `⚠️ 암기 후 재오답 ${summary.relapsedWrongCount}건 포함` : '오답 +1 (2중 오답 승격)'}</small>
            </div>
            <div class="udemy-kpi-box">
              <span>가장 취약한 영역</span>
              <strong style="font-size:14px;">${summary.weakDomains[0] ? `영역 ${summary.weakDomains[0].number}` : '없음 🎉'}</strong>
              <small>${summary.weakDomains[0] ? `오답 ${summary.weakDomains[0].wrong}건 (${summary.weakDomains[0].pct}%)` : '전 영역 완벽!'}</small>
            </div>
          </div>

          <!-- 2. Domain Breakdown -->
          <div class="card" style="background:var(--bg-surface-2);padding:14px 16px;margin-bottom:14px;">
            <strong style="font-size:13.5px;display:block;margin-bottom:10px;">영역별 정답률 분석</strong>
            <div class="udemy-domain-grid">
              ${summary.domainBreakdown
                .filter((d) => d.total > 0)
                .map((d) => {
                  const isWeak = d.pct !== null && d.pct < targetRate;
                  return `
                    <div class="udemy-domain-pill ${isWeak ? 'weak' : 'ok'}">
                      <div style="display:flex;justify-content:space-between;gap:6px;font-size:12px;font-weight:700;">
                        <span>영역 ${d.number}. ${escapeHtml(d.name)}</span>
                        <span style="color:${isWeak ? 'var(--danger)' : 'var(--success)'}">${d.correct}/${d.total} (${d.pct}%)</span>
                      </div>
                      <div class="progress-track" style="height:6px;margin-top:5px;">
                        <div class="progress-fill" style="width:${d.pct}%;background:${isWeak ? 'var(--danger)' : 'var(--success)'}"></div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <!-- 3. Dump Tracker Auto-Record Options -->
          <div class="card" style="background:var(--bg-surface-2);padding:14px 16px;margin-bottom:14px;">
            <label style="display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;cursor:pointer;margin-bottom:10px;">
              <input type="checkbox" data-action="udemy-toggle-dump" ${udemySession.recordDump ? 'checked' : ''} />
              <span>덤프 트래커에 이번 점수(${summary.correctCount}/${summary.total}) 자동 기록하기</span>
            </label>
            <div class="form-row-3">
              <div>
                <label class="form-label">기록할 테스트 회차</label>
                <select class="select" data-action="udemy-select-test" ${!udemySession.recordDump ? 'disabled' : ''}>
                  ${exam.practiceTests
                    .map(
                      (pt) => `<option value="${escapeHtml(pt.id)}" ${udemySession.testId === pt.id ? 'selected' : ''}>${escapeHtml(pt.name)}</option>`
                    )
                    .join('')}
                  <option value="__new__" ${udemySession.testId === '__new__' ? 'selected' : ''}>+ 새 테스트 회차로 추가</option>
                </select>
              </div>
              <div>
                <label class="form-label">회독 선택</label>
                <select class="select" data-action="udemy-select-round" ${!udemySession.recordDump ? 'disabled' : ''}>
                  ${Array.from({ length: roundCount }, (_, i) => `<option value="${i}" ${udemySession.roundIdx === i ? 'selected' : ''}>${i + 1}회독</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="form-label">오답 출처 태그</label>
                <input type="text" class="input" data-action="udemy-source-tag" value="${escapeHtml(udemySession.sourceTag)}" placeholder="예: Udemy 1회차" />
              </div>
            </div>
          </div>

          <!-- 4. Parsed Questions Preview -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
            <strong style="font-size:14px;">오답 노트 반영 미리보기 (선택됨 ${selectedCount}건)</strong>
            <div class="pill-tabs">
              <button type="button" class="pill-tab ${udemySession.showOnlyWrong ? 'active' : ''}" data-action="udemy-filter-items" data-only-wrong="true">
                오답만 보기 (${summary.wrongCount})
              </button>
              <button type="button" class="pill-tab ${!udemySession.showOnlyWrong ? 'active' : ''}" data-action="udemy-filter-items" data-only-wrong="false">
                전체 문항 (${summary.total})
              </button>
            </div>
          </div>

          <div class="udemy-preview-list">
            ${
              visibleItems.length > 0
                ? visibleItems
                    .map((it) => {
                      const isRepeat = Boolean(it.matchedNoteId);
                      return `
                        <div class="udemy-item-card ${!it.isCorrect ? (isRepeat ? 'repeat' : 'wrong') : 'correct'}">
                          <div class="udemy-item-head">
                            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:800;font-size:13px;">
                              <input type="checkbox" data-action="udemy-item-include" data-uid="${escapeHtml(it.uid)}" ${it.includeInImport ? 'checked' : ''} />
                              <span>Q${it.number}</span>
                              <span class="badge ${it.isCorrect ? 'badge-success' : 'badge-danger'}">${it.isCorrect ? '정답' : '오답'}</span>
                              ${
                                isRepeat
                                  ? `<span class="badge badge-danger">🔥 기존 오답 매칭 → ${it.matchedNoteWrongCount + 1}중 오답 승격</span>${
                                      it.matchedNoteMastered ? '<span class="badge badge-warning">⚠️ 암기 후 재오답</span>' : ''
                                    }`
                                  : !it.isCorrect
                                  ? '<span class="badge badge-primary">✨ 신규 오답</span>'
                                  : ''
                              }
                            </label>
                            <select class="select" style="width:auto;padding:4px 8px;font-size:12px;" data-action="udemy-item-domain" data-uid="${escapeHtml(it.uid)}">
                              ${exam.domains
                                .map(
                                  (d, idx) => `<option value="${escapeHtml(d.id)}" ${it.domainId === d.id ? 'selected' : ''}>영역 ${d.number || idx + 1}. ${escapeHtml(d.name)}</option>`
                                )
                                .join('')}
                            </select>
                          </div>

                          <div class="udemy-item-q">${global.CertUtils.formatRichText(it.question)}</div>

                          ${
                            isRepeat
                              ? `<div style="font-size:11.5px;color:var(--danger);margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                                   <span>매칭된 기존 노트: <strong>${escapeHtml(it.matchedNoteTitle)}</strong></span>
                                   <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;color:var(--text-secondary);">
                                     <input type="checkbox" data-action="udemy-item-merge" data-uid="${escapeHtml(it.uid)}" ${it.mergeWithExisting ? 'checked' : ''} />
                                     <span>중복 병합(+1)</span>
                                   </label>
                                 </div>`
                              : ''
                          }

                          <div class="udemy-item-ans-row">
                            <div class="udemy-ans-chip ok"><strong>정답:</strong> ${global.CertUtils.formatRichText(it.formattedCorrect)}</div>
                            ${
                              it.formattedWrong
                                ? `<div class="udemy-ans-chip err"><strong>내 오답:</strong> ${global.CertUtils.formatRichText(it.formattedWrong)}</div>`
                                : ''
                            }
                          </div>

                          <input type="text" class="input" style="font-size:12px;padding:6px 9px;margin-top:6px;"
                            data-action="udemy-item-keypoint" data-uid="${escapeHtml(it.uid)}"
                            value="${escapeHtml(it.keyPoint)}"
                            placeholder="핵심 암기 포인트 (한 줄 요약)" />
                        </div>
                      `;
                    })
                    .join('')
                : '<p class="page-subtitle" style="text-align:center;padding:18px;">오답이 하나도 없습니다! 완벽해요 🎉</p>'
            }
          </div>
        </div>

        <div class="modal-footer" style="justify-content:space-between;">
          <button type="button" class="btn btn-secondary" data-action="udemy-back-input">← 다시 붙여넣기</button>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-secondary" data-action="close-modal">취소</button>
            <button type="button" class="btn btn-accent" data-action="udemy-apply-import">
              ✅ 분석 결과 반영 (${selectedCount}건 저장${udemySession.recordDump ? ' + 덤프 기록' : ''})
            </button>
          </div>
        </div>
      `,
      { wide: true }
    );
  }

  function runUdemyAnalyze() {
    const inputEl = document.getElementById('udemy-raw-input');
    const raw = inputEl ? inputEl.value : udemySession.rawText;
    udemySession.rawText = raw;

    const exam = global.CertStore.getActiveExam();
    const parsed = global.CertUdemyParser.parseUdemyText(raw, exam);
    if (!parsed.items || parsed.items.length === 0) {
      showToast('유데미 질문 형식("질문 1정답..." 또는 "Question 1...")을 찾지 못했습니다. 전체 결과를 복사해 붙여넣어 주세요.', 'warning');
      return;
    }

    udemySession.parsed = parsed;

    // Smart auto-select matching Practice Test & next unrecorded round by question count (29, 44, 60, 80, 124)
    const totalQ = parsed.summary.total;
    const exactTests = (exam.practiceTests || []).filter((pt) => pt.totalQuestions === totalQ);
    if (exactTests.length > 0) {
      let chosenTest = exactTests[0];
      let chosenRound = 0;
      const maxRounds = Math.max(3, exam.roundCount || 3);
      let foundEmpty = false;
      for (let r = 0; r < maxRounds && !foundEmpty; r++) {
        for (let i = 0; i < exactTests.length; i++) {
          const val = exactTests[i].rounds && exactTests[i].rounds[r];
          if (val === null || val === undefined) {
            chosenTest = exactTests[i];
            chosenRound = r;
            foundEmpty = true;
            break;
          }
        }
      }
      udemySession.testId = chosenTest.id;
      udemySession.roundIdx = chosenRound;
      udemySession.sourceTag = `${chosenTest.name} (${chosenRound + 1}회독)`;
    }

    udemySession.step = 'review';
    renderUdemyModalBody(exam);
  }

  function updateUdemySessionItem(uid, updater) {
    if (!udemySession.parsed) return;
    const item = udemySession.parsed.items.find((it) => it.uid === uid);
    if (item) updater(item);
  }

  function applyUdemySessionImport() {
    if (!udemySession.parsed) return;
    const { items, summary } = udemySession.parsed;
    const weakNote =
      summary.weakDomains.length > 0
        ? `취약: ${summary.weakDomains
            .slice(0, 2)
            .map((d) => `영역${d.number}(${d.pct}%)`)
            .join(', ')}`
        : '전 영역 목표 달성';

    const res = global.CertStore.applyUdemyImport({
      recordDump: udemySession.recordDump,
      testId: udemySession.testId,
      roundIdx: udemySession.roundIdx,
      totalQuestions: summary.total,
      correctCount: summary.correctCount,
      sourceTag: udemySession.sourceTag,
      weakSummary: weakNote,
      items
    });

    closeModal();
    if (global.CertPodcast) {
      global.CertPodcast.ensureFreshEpisode(global.CertStore.getActiveExam(), true);
    }
    const msgParts = [];
    if (res.dumpRecorded) msgParts.push(`덤프 ${summary.correctCount}/${summary.total}(${summary.accuracyPct}%) 기록`);
    if (res.added > 0) msgParts.push(`신규 오답 ${res.added}건 등록`);
    if (res.incremented > 0) msgParts.push(`기존 오답 ${res.incremented}건 +1${res.promotedDouble > 0 ? `(🔥 2중 오답 ${res.promotedDouble}건 승격!)` : ''}`);
    if (res.relapsedCount > 0) msgParts.push(`⚠️ 암기 후 재오답 ${res.relapsedCount}문항 감지`);
    msgParts.push('🎙️ NotebookLM 취약점 소스 자동 업데이트!');
    showToast(`✅ 반영 완료: ${msgParts.join(' · ')}`, 'success');
  }

  function downloadJsonFile(filename, content) {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Handle form submissions inside modals
  function handleModalSubmit(e) {
    const form = e.target;
    if (!form) return;

    if (form.id === 'reminder-add-time-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const newTime = String(fd.get('newTime') || '').trim();
      if (newTime) {
        global.CertReminder.addTime(newTime);
        openReminderModal();
        showToast(`⏰ ${newTime} 알람을 추가했습니다.`, 'success');
      }
      return;
    }

    if (form.id === 'github-sync-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const token = String(fd.get('token') || '').trim();
      const gistId = String(fd.get('gistId') || '').trim();
      const btn = document.getElementById('github-connect-submit');
      if (btn) {
        btn.disabled = true;
        btn.textContent = '연결 확인 중...';
      }
      global.CertCloudSync.connect(token, gistId)
        .then((res) => {
          showToast(res.message, 'success');
          openCloudSyncModal();
        })
        .catch((err) => {
          showToast(err.message || 'GitHub 연결에 실패했습니다.', 'error');
          openCloudSyncModal();
        });
      return;
    }

    if (form.id === 'wrong-note-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const noteId = form.dataset.noteId || null;
      global.CertStore.upsertWrongNote({
        id: noteId || undefined,
        domainId: fd.get('domainId'),
        question: String(fd.get('question') || '').trim(),
        correctAnswer: String(fd.get('correctAnswer') || '').trim(),
        myWrongAnswer: String(fd.get('myWrongAnswer') || '').trim(),
        keyPoint: String(fd.get('keyPoint') || '').trim(),
        wrongCount: Number(fd.get('wrongCount')) || 1,
        source: String(fd.get('source') || '').trim()
      });
      closeModal();
      showToast(noteId ? '오답 노트를 수정했습니다.' : '새 오답 노트를 등록했습니다.', 'success');
      return;
    }

    if (form.id === 'day-editor-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const dayId = form.dataset.dayId || '';
      const isOffDay = fd.get('isOffDay') === 'on';
      const isExamDay = fd.get('isExamDay') === 'on';
      const payload = {
        id: dayId || generateId('day'),
        date: String(fd.get('date')),
        week: Math.max(1, Number(fd.get('week')) || 1),
        hoursLabel: String(fd.get('hoursLabel') || (isOffDay ? '휴무' : '2h')).trim(),
        isOffDay,
        isExamDay,
        offReason: String(fd.get('offReason') || '').trim()
      };
      if (!dayId) {
        const rawTasks = String(fd.get('tasksText') || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        payload.tasks = isOffDay
          ? []
          : rawTasks.map((text) => ({ id: generateId('t'), text, done: false }));
        payload.memo = '';
      }
      global.CertStore.upsertScheduleDay(payload);
      closeModal();
      showToast(dayId ? '일정을 수정했습니다.' : '새 학습 일정을 추가했습니다.', 'success');
      return;
    }

    if (form.id === 'exam-settings-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const exam = global.CertStore.getActiveExam();

      const domRows = form.querySelectorAll('[data-domain-row]');
      const domains = [];
      domRows.forEach((row, idx) => {
        const id = row.querySelector('[name="domId"]').value || generateId('dom');
        const name = row.querySelector('[name="domName"]').value.trim();
        const weight = Number(row.querySelector('[name="domWeight"]').value) || 0;
        if (name) {
          domains.push({ id, number: idx + 1, name, weight });
        }
      });

      const dtLocal = String(fd.get('targetDateTime') || '');
      const targetIso = dtLocal ? new Date(dtLocal).toISOString() : exam.targetDateTime;

      global.CertStore.updateExam(exam.id, (target) => {
        target.title = String(fd.get('title') || target.title).trim();
        target.fullName = String(fd.get('fullName') || target.title).trim();
        target.badge = String(fd.get('badge') || 'CERT').trim().toUpperCase();
        target.description = String(fd.get('description') || '').trim();
        target.targetDateTime = targetIso;
        target.targetPassRate = Math.max(50, Math.min(100, Number(fd.get('targetPassRate')) || 90));
        target.mockQuestionCount = Math.max(5, Number(fd.get('mockQuestionCount')) || 60);
        target.mockDurationMin = Math.max(5, Number(fd.get('mockDurationMin')) || 90);
        target.routinePhase1Min = Math.max(5, Number(fd.get('routinePhase1Min')) || 50);
        target.routinePhase2Min = Math.max(5, Number(fd.get('routinePhase2Min')) || 70);
        target.themeId = String(fd.get('themeId') || 'servicenow');
        if (domains.length > 0) target.domains = domains;
      });

      global.CertTimer.syncFromExam(global.CertStore.getActiveExam(), false);
      closeModal();
      showToast('시험 설정을 저장했습니다.', 'success');
      return;
    }

    if (form.id === 'create-exam-form') {
      e.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim();
      if (!title) return;

      const badge = String(fd.get('badge') || title.replace(/[^A-Za-z0-9가-힣]/g, '').slice(0, 4) || 'CERT').toUpperCase();
      const startDate = String(fd.get('startDate'));
      const dtLocal = String(fd.get('targetDateTime'));
      const endDate = dtLocal ? dtLocal.slice(0, 10) : startDate;
      const targetDateTime = dtLocal ? new Date(dtLocal).toISOString() : new Date().toISOString();
      const mockQ = Math.max(5, Number(fd.get('mockQuestionCount')) || 60);
      const mockMin = Math.max(5, Number(fd.get('mockDurationMin')) || 90);
      const dumpCount = Math.max(1, Math.min(20, Number(fd.get('dumpCount')) || 6));
      const offDates = String(fd.get('offDates') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const domains = String(fd.get('domainsText') || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const parts = line.split(',');
          const name = (parts[0] || '').trim();
          const weight = parseInt(parts[1], 10) || 0;
          return { id: generateId('dom'), number: idx + 1, name, weight };
        });

      const { schedule, weekTitles } = generateScheduleRange({
        startDate,
        endDate,
        weekdayHours: String(fd.get('weekdayHours') || '2h').trim(),
        weekendHours: String(fd.get('weekendHours') || '4h').trim(),
        offDates,
        examTitle: title
      });

      const practiceTests = Array.from({ length: dumpCount }, (_, i) => ({
        id: generateId('pt'),
        name: `실전 테스트 ${i + 1}회차`,
        totalQuestions: mockQ,
        rounds: [null, null, null],
        note: ''
      }));

      const newExam = {
        id: generateId('exam'),
        title,
        fullName: title,
        badge,
        description: `평일 ${fd.get('weekdayHours') || '2h'} · 주말 ${fd.get('weekendHours') || '4h'} 맞춤 합격 플랜`,
        targetDateTime,
        startDate,
        endDate,
        targetPassRate: Math.max(50, Math.min(100, Number(fd.get('targetPassRate')) || 85)),
        mockQuestionCount: mockQ,
        mockDurationMin: mockMin,
        routinePhase1Label: '문제 풀이',
        routinePhase1Min: 50,
        routinePhase2Label: '오답·이론 암기',
        routinePhase2Min: 70,
        roundCount: 3,
        themeId: String(fd.get('themeId') || 'emerald'),
        domains: domains.length > 0 ? domains : [{ id: generateId('dom'), number: 1, name: '전체 범위', weight: 100 }],
        weekTitles,
        schedule,
        practiceTests,
        wrongNotes: []
      };

      global.CertStore.addExam(newExam);
      global.CertTimer.syncFromExam(newExam, true);
      closeModal();
      showToast(`'${newExam.title}' 자격증 플랜을 생성했습니다!`, 'success');
    }
  }

  global.CertModals = {
    openModal,
    closeModal,
    openWrongNoteModal,
    openDayModal,
    openExamManagerModal,
    openBackupModal,
    openInstallModal,
    openCloudSyncModal,
    openReminderModal,
    openUdemyAnalyzerModal,
    renderUdemyModalBody,
    runUdemyAnalyze,
    updateUdemySessionItem,
    applyUdemySessionImport,
    udemySession,
    downloadJsonFile,
    handleModalSubmit
  };
})(window);
