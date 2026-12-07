// js/views/dashboard.js
// Dashboard view: Real-time D-Day countdown, Today's Mission, KPIs, Domain weights & wrong-note breakdown

(function (global) {
  'use strict';

  const { escapeHtml, safeUrl, formatDateKorean, formatTargetDateTime, getCountdownParts, getTodayDateStr, icon } = global.CertUtils;

  function findTodayOrNextDay(exam) {
    const todayStr = getTodayDateStr();
    const exact = exam.schedule.find((d) => d.date === todayStr);
    if (exact) return { day: exact, relation: 'today' };
    const upcoming = exam.schedule.find((d) => d.date > todayStr);
    if (upcoming) return { day: upcoming, relation: 'upcoming' };
    const last = exam.schedule[exam.schedule.length - 1] || null;
    return { day: last, relation: 'past' };
  }

  function renderMissionCard(exam) {
    const { day, relation } = findTodayOrNextDay(exam);
    if (!day) {
      return `
        <section class="card mission-card">
          <div class="card-header">
            <h2 class="card-title">${icon('calendar')} 오늘의 미션</h2>
            <button type="button" class="btn btn-sm btn-secondary" data-nav="schedule">일정 만들기</button>
          </div>
          <p class="page-subtitle">등록된 학습 일정이 없습니다. 학습 일정 탭에서 일정을 추가하거나 자동 생성해 보세요.</p>
        </section>
      `;
    }

    const relationBadge =
      relation === 'today'
        ? '<span class="badge badge-primary">TODAY</span>'
        : relation === 'upcoming'
        ? '<span class="badge badge-neutral">다가오는 일정</span>'
        : '<span class="badge badge-neutral">마지막 일정</span>';

    const doneCount = day.tasks.filter((t) => t.done).length;
    const totalCount = day.tasks.length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

    return `
      <section class="card mission-card ${day.isOffDay ? 'off-day' : ''}">
        <div class="card-header">
          <div>
            <h2 class="card-title">
              ${icon('calendar')}
              <span>오늘의 미션</span>
              ${relationBadge}
              <span class="badge ${day.isOffDay ? 'badge-warning' : day.isExamDay ? 'badge-navy' : 'badge-neutral'}">${escapeHtml(day.hoursLabel || '학습')}</span>
            </h2>
            <p class="page-subtitle">${escapeHtml(formatDateKorean(day.date))} · ${escapeHtml((exam.weekTitles && exam.weekTitles[day.week]) || `${day.week}주차`)}</p>
          </div>
          <div class="header-actions">
            <button type="button" class="btn btn-sm btn-primary" data-action="open-udemy-analyzer">
              📥 유데미 풀이 분석
            </button>
            ${
              !day.isOffDay
                ? `
                  <button type="button" class="btn btn-sm btn-accent" data-action="start-routine-timer">
                    ${icon('timer', 'sm')} 루틴 타이머 (${exam.routinePhase1Min}+${exam.routinePhase2Min}분)
                  </button>
                  <button type="button" class="btn btn-sm btn-secondary" data-action="start-mock-timer">
                    모의고사 (${exam.mockDurationMin}분)
                  </button>
                `
                : ''
            }
          </div>
        </div>

        ${
          day.isOffDay
            ? `
              <div class="mission-off-banner">
                <span>🌿</span>
                <div>
                  <div>오늘은 공식 휴무일입니다 — ${escapeHtml(day.offReason || '충분히 쉬고 내일 다시 달려요!')}</div>
                  <div style="font-size:12px;font-weight:500;color:var(--text-muted);margin-top:2px;">휴식도 합격 전략의 일부입니다. 가볍게 이동 중 플래시카드만 원하시면 둘러보세요.</div>
                </div>
              </div>
            `
            : `
              <div class="task-list">
                ${
                  day.tasks.length > 0
                    ? day.tasks
                        .map(
                          (t) => `
                            <label class="task-item ${t.done ? 'done' : ''}">
                              <input type="checkbox" class="task-checkbox" data-action="toggle-task" data-day-id="${escapeHtml(day.id)}" data-task-id="${escapeHtml(t.id)}" ${t.done ? 'checked' : ''} />
                              <span class="task-text">${escapeHtml(t.text)}</span>
                            </label>
                          `
                        )
                        .join('')
                    : '<p class="page-subtitle">할 일이 비어 있습니다. 일정 탭에서 세부 목표를 추가해 보세요.</p>'
                }
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:200px;">
                  <div class="progress-track" style="max-width:220px;"><div class="progress-fill" style="width:${pct}%"></div></div>
                  <span style="font-size:12.5px;font-weight:700;color:var(--text-secondary);">${doneCount} / ${totalCount} 완료 (${pct}%)</span>
                </div>
                <button type="button" class="btn btn-xs btn-ghost" data-nav="schedule">전체 일정 보기 →</button>
              </div>
            `
        }
      </section>
    `;
  }

  function render(exam) {
    const stats = global.CertStore.computeExamStats(exam);
    const cd = getCountdownParts(exam.targetDateTime);
    const targetRate = exam.targetPassRate || 90;
    const dumpPassOk = stats.avgDumpPct !== null && stats.avgDumpPct >= targetRate;

    const totalWeight = exam.domains.reduce((sum, d) => sum + (Number(d.weight) || 0), 0);

    return `
      <!-- Hero Banner with Live D-Day Countdown -->
      <section class="hero-banner">
        <div class="hero-left">
          <div class="hero-eyebrow">
            <span>${escapeHtml(exam.badge || 'CERT')}</span>
            <span>·</span>
            <span>시험 일시: ${escapeHtml(formatTargetDateTime(exam.targetDateTime))}</span>
          </div>
          <h1 class="hero-title">${escapeHtml(exam.fullName || exam.title)}</h1>
          <p class="hero-desc">${escapeHtml(exam.description || '합격 목표 달성까지 매일 한 걸음씩 완성해 보세요.')}</p>
        </div>

        <div class="countdown-box" aria-live="polite">
          <span class="countdown-dday-pill" id="dday-badge">${escapeHtml(cd.dDayLabel)}</span>
          <div class="countdown-units">
            <div class="countdown-unit">
              <span class="countdown-val" id="dday-days">${String(cd.days).padStart(2, '0')}</span>
              <span class="countdown-lbl">일</span>
            </div>
            <div class="countdown-unit">
              <span class="countdown-val" id="dday-hours">${String(cd.hours).padStart(2, '0')}</span>
              <span class="countdown-lbl">시간</span>
            </div>
            <div class="countdown-unit">
              <span class="countdown-val" id="dday-mins">${String(cd.minutes).padStart(2, '0')}</span>
              <span class="countdown-lbl">분</span>
            </div>
            <div class="countdown-unit">
              <span class="countdown-val" id="dday-secs">${String(cd.seconds).padStart(2, '0')}</span>
              <span class="countdown-lbl">초</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Today's Mission -->
      ${renderMissionCard(exam)}

      ${
        Array.isArray(exam.udemyCourses) && exam.udemyCourses.length > 0
          ? `
            <section class="udemy-course-strip" style="margin-bottom:20px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                <span class="udemy-strip-label" style="margin:0;">🎓 유데미(Udemy) 문제 풀이 바로가기 · 완료 후 결과 붙여넣기</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-xs btn-secondary" data-nav="podcast">🎙️ NotebookLM 팟캐스트</button>
                  <button type="button" class="btn btn-xs btn-accent" data-action="open-udemy-analyzer">📥 풀이 히스토리 분석·정리</button>
                </div>
              </div>
              <div class="udemy-course-links">
                ${exam.udemyCourses
                  .map(
                    (c, idx) => `
                      <a href="${safeUrl(c.url)}" target="_blank" rel="noopener noreferrer" class="udemy-course-chip">
                        <span>강의 ${idx + 1}:</span>
                        <span>${escapeHtml(c.title)}</span>
                        <span>↗</span>
                      </a>
                    `
                  )
                  .join('')}
              </div>
            </section>
          `
          : ''
      }

      <!-- KPI Summary Cards -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span>전체 학습 진도율</span>
            ${icon('calendar', 'sm')}
          </div>
          <div class="kpi-value">${stats.taskProgressPct}%</div>
          <div class="progress-track"><div class="progress-fill" style="width:${stats.taskProgressPct}%"></div></div>
          <div class="kpi-sub">${stats.doneTasks} / ${stats.totalTasks} 태스크 완료</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span>덤프 평균 정답률</span>
            ${icon('chart', 'sm')}
          </div>
          <div class="kpi-value" style="color:${stats.avgDumpPct === null ? 'var(--text-muted)' : dumpPassOk ? 'var(--success)' : 'var(--warning)'}">
            ${stats.avgDumpPct !== null ? `${stats.avgDumpPct}%` : '미기록'}
          </div>
          <div>
            <span class="badge ${dumpPassOk ? 'badge-success' : 'badge-neutral'}">
              목표 ${targetRate}% 이상 ${dumpPassOk ? '달성 🏆' : ''}
            </span>
          </div>
          <div class="kpi-sub">${stats.recordedTestsCount} / ${stats.totalTestsCount}회차 기록 · ${stats.passedTestsCount}회차 합격선</div>
        </div>

        <div class="kpi-card" style="cursor:pointer" data-nav="wrongNotes">
          <div class="kpi-top">
            <span>오답 노트 · 2중 오답</span>
            ${icon('flame', 'sm')}
          </div>
          <div class="kpi-value">
            ${stats.totalWrongNotes}<span style="font-size:15px;font-weight:700;color:var(--text-muted);margin-left:3px;">문항</span>
          </div>
          <div>
            <span class="badge ${stats.doubleWrongCount > 0 ? 'badge-danger' : 'badge-neutral'}">
              🔥 최우선 암기(2중 오답) ${stats.doubleWrongCount}건
            </span>
          </div>
          <div class="kpi-sub">클릭하여 오답 노트 바로가기</div>
        </div>

        <div class="kpi-card" style="cursor:pointer" data-nav="flashcards">
          <div class="kpi-top">
            <span>플래시카드 암기율</span>
            ${icon('cards', 'sm')}
          </div>
          <div class="kpi-value">${stats.masteryPct}%</div>
          <div class="progress-track"><div class="progress-fill" style="width:${stats.masteryPct}%"></div></div>
          <div class="kpi-sub">${stats.masteredCount} / ${stats.totalWrongNotes} 카드 암기 완료</div>
        </div>
      </section>

      <!-- Exam Domains Weight & Wrong Note Summary -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${icon('award')} 시험 영역별 출제 비중 &amp; 오답 누적 현황</h2>
            <p class="page-subtitle">영역을 클릭하면 해당 영역의 오답 노트로 바로 필터링됩니다. (총 비중 ${totalWeight}%)</p>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-action="open-exam-settings">영역 편집</button>
        </div>

        <div class="domain-list">
          ${
            exam.domains.length > 0
              ? exam.domains
                  .map((dom, idx) => {
                    const count = stats.domainCounts[dom.id] || 0;
                    const doubleCount = stats.domainDoubleCounts[dom.id] || 0;
                    const weight = Number(dom.weight) || 0;
                    return `
                      <div class="domain-row" data-action="filter-domain-notes" data-domain-id="${escapeHtml(dom.id)}" role="button" tabindex="0">
                        <div class="domain-name-wrap">
                          <span class="domain-num">${dom.number || idx + 1}</span>
                          <span class="domain-title">${escapeHtml(dom.name)}</span>
                        </div>
                        <div class="domain-weight-meta">
                          <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, weight * 2.5)}%"></div></div>
                          <span class="domain-weight-label">${weight}%</span>
                        </div>
                        <div class="domain-counts">
                          <span class="badge ${count > 0 ? 'badge-primary' : 'badge-neutral'}">오답 ${count}건</span>
                          ${doubleCount > 0 ? `<span class="badge badge-danger">🔥 2중 ${doubleCount}</span>` : ''}
                        </div>
                      </div>
                    `;
                  })
                  .join('')
              : '<p class="page-subtitle">등록된 시험 영역이 없습니다. 시험 설정에서 영역을 추가해 보세요.</p>'
          }
        </div>
      </section>
    `;
  }

  function updateLiveCountdown(exam) {
    const cd = getCountdownParts(exam.targetDateTime);
    const badgeEl = document.getElementById('dday-badge');
    const daysEl = document.getElementById('dday-days');
    const hoursEl = document.getElementById('dday-hours');
    const minsEl = document.getElementById('dday-mins');
    const secsEl = document.getElementById('dday-secs');

    if (badgeEl) badgeEl.textContent = cd.dDayLabel;
    if (daysEl) daysEl.textContent = String(cd.days).padStart(2, '0');
    if (hoursEl) hoursEl.textContent = String(cd.hours).padStart(2, '0');
    if (minsEl) minsEl.textContent = String(cd.minutes).padStart(2, '0');
    if (secsEl) secsEl.textContent = String(cd.seconds).padStart(2, '0');
  }

  global.ViewDashboard = {
    render,
    updateLiveCountdown
  };
})(window);
