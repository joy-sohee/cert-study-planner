// js/views/wrongNotes.js
// Wrong Notes CRUD, +1/-1 Wrong Count, Auto 2중 오답 (Double-Wrong) Tab, Search & Domain Filter

(function (global) {
  'use strict';

  const { escapeHtml, formatRichText, icon } = global.CertUtils;

  const viewState = {
    tab: 'all', // 'all' | 'double' | 'relapsed' | 'review' | 'mastered'
    domainId: 'all',
    search: '',
    sort: 'wrongDesc', // 'wrongDesc' | 'newest' | 'domain'
    revealedIds: new Set(),
    selectedChoices: new Map() // noteId -> Set<number>
  };

  function toggleChoice(noteId, optIdx, isMulti) {
    if (viewState.revealedIds.has(noteId)) return;
    let picked = viewState.selectedChoices.get(noteId);
    if (!picked) {
      picked = new Set();
      viewState.selectedChoices.set(noteId, picked);
    }
    if (isMulti) {
      if (picked.has(optIdx)) picked.delete(optIdx);
      else picked.add(optIdx);
    } else {
      picked.clear();
      picked.add(optIdx);
    }
  }

  function revealNote(noteId) {
    viewState.revealedIds.add(noteId);
  }

  function hideNote(noteId) {
    viewState.revealedIds.delete(noteId);
    viewState.selectedChoices.delete(noteId);
  }

  function resetInteractiveState() {
    viewState.revealedIds.clear();
    viewState.selectedChoices.clear();
  }

  function getDomainMap(exam) {
    const map = {};
    exam.domains.forEach((d, idx) => {
      map[d.id] = { ...d, number: d.number || idx + 1 };
    });
    return map;
  }

  function filterAndSortNotes(exam) {
    const domainMap = getDomainMap(exam);
    const q = (viewState.search || '').trim().toLowerCase();

    const filtered = exam.wrongNotes.filter((n) => {
      if (viewState.tab === 'double' && (n.wrongCount || 1) < 2) return false;
      if (viewState.tab === 'relapsed' && !n.relapsedAfterMastery) return false;
      if (viewState.tab === 'review' && n.mastery === 'mastered') return false;
      if (viewState.tab === 'mastered' && n.mastery !== 'mastered') return false;
      if (viewState.domainId !== 'all' && n.domainId !== viewState.domainId) return false;

      if (q) {
        const domName = domainMap[n.domainId] ? domainMap[n.domainId].name : '';
        const optText = Array.isArray(n.options) ? n.options.map((o) => `${o.text} ${o.explanation || ''}`).join(' ') : '';
        const haystack = [n.question, n.correctAnswer, n.myWrongAnswer, n.keyPoint, n.source, domName, optText]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (viewState.sort === 'wrongDesc') {
        const diff = (b.wrongCount || 1) - (a.wrongCount || 1);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      if (viewState.sort === 'domain') {
        const da = domainMap[a.domainId] ? domainMap[a.domainId].number : 999;
        const db = domainMap[b.domainId] ? domainMap[b.domainId].number : 999;
        if (da !== db) return da - db;
        return (b.wrongCount || 1) - (a.wrongCount || 1);
      }
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

    return filtered;
  }

  function render(exam) {
    const domainMap = getDomainMap(exam);
    const totalCount = exam.wrongNotes.length;
    const doubleCount = exam.wrongNotes.filter((n) => (n.wrongCount || 1) >= 2).length;
    const relapsedCount = exam.wrongNotes.filter((n) => Boolean(n.relapsedAfterMastery)).length;
    const reviewCount = exam.wrongNotes.filter((n) => n.mastery !== 'mastered').length;
    const masteredCount = exam.wrongNotes.filter((n) => n.mastery === 'mastered').length;

    const list = filterAndSortNotes(exam);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">오답 노트 &amp; 2중 오답 관리</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 오답 횟수가 2회 이상이면 자동으로 '최우선 암기(2중 오답)' 탭에 분류됩니다.</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-accent" data-action="open-udemy-analyzer">
            📥 유데미 풀이 분석
          </button>
          <button type="button" class="btn btn-secondary" data-action="jump-flashcards-double">
            ${icon('cards', 'sm')} 2중 오답 플래시카드
          </button>
          <button type="button" class="btn btn-primary" data-action="open-note-modal">
            ${icon('plus', 'sm')} 새 오답 등록
          </button>
        </div>
      </div>

      <!-- Tabs -->
      <div class="filter-toolbar">
        <div class="pill-tabs">
          <button type="button" class="pill-tab ${viewState.tab === 'all' ? 'active' : ''}" data-action="note-tab" data-tab="all">
            전체 오답 <span class="badge badge-neutral">${totalCount}</span>
          </button>
          <button type="button" class="pill-tab danger ${viewState.tab === 'double' ? 'active' : ''}" data-action="note-tab" data-tab="double">
            🔥 최우선 암기 (2중 오답) <span class="badge ${viewState.tab === 'double' ? 'badge-navy' : 'badge-danger'}">${doubleCount}</span>
          </button>
          <button type="button" class="pill-tab warning ${viewState.tab === 'relapsed' ? 'active' : ''}" data-action="note-tab" data-tab="relapsed">
            ⚠️ 암기 후 재오답 <span class="badge ${viewState.tab === 'relapsed' ? 'badge-navy' : 'badge-warning'}">${relapsedCount}</span>
          </button>
          <button type="button" class="pill-tab ${viewState.tab === 'review' ? 'active' : ''}" data-action="note-tab" data-tab="review">
            미암기 <span class="badge badge-neutral">${reviewCount}</span>
          </button>
          <button type="button" class="pill-tab ${viewState.tab === 'mastered' ? 'active' : ''}" data-action="note-tab" data-tab="mastered">
            암기 완료 <span class="badge badge-success">${masteredCount}</span>
          </button>
        </div>
      </div>

      <!-- Search, Domain Filter, Sort -->
      <div class="filter-toolbar" style="margin-top:-4px;">
        <div class="search-box">
          ${icon('search', 'sm')}
          <input type="search" class="input" id="wrong-note-search" placeholder="키워드, API, 프로퍼티, 정답 검색..." value="${escapeHtml(viewState.search)}" data-action="note-search" />
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <select class="select" style="width:auto;min-width:190px;" data-action="note-domain-filter" aria-label="영역 필터">
            <option value="all" ${viewState.domainId === 'all' ? 'selected' : ''}>모든 영역 (${exam.domains.length}개)</option>
            ${exam.domains
              .map(
                (d, idx) => `
                  <option value="${escapeHtml(d.id)}" ${viewState.domainId === d.id ? 'selected' : ''}>
                    영역 ${d.number || idx + 1}. ${escapeHtml(d.name)}
                  </option>
                `
              )
              .join('')}
          </select>

          <select class="select" style="width:auto;" data-action="note-sort" aria-label="정렬 기준">
            <option value="wrongDesc" ${viewState.sort === 'wrongDesc' ? 'selected' : ''}>오답 횟수 높은순</option>
            <option value="domain" ${viewState.sort === 'domain' ? 'selected' : ''}>영역 번호순</option>
            <option value="newest" ${viewState.sort === 'newest' ? 'selected' : ''}>최신 등록순</option>
          </select>
        </div>
      </div>

      <!-- Notes List -->
      ${
        list.length > 0
          ? `
            <div class="notes-list">
              ${list
                .map((note) => {
                  const dom = domainMap[note.domainId];
                  const wc = note.wrongCount || 1;
                  const isDouble = wc >= 2;
                  const isRelapsed = Boolean(note.relapsedAfterMastery);
                  const relapseCnt = Number(note.relapseCount) || 0;
                  const isMastered = note.mastery === 'mastered';
                  const options = Array.isArray(note.options) ? note.options : [];
                  const hasOptions = options.length > 0;
                  const isRevealed = viewState.revealedIds.has(note.id);
                  const pickedSet = viewState.selectedChoices.get(note.id) || new Set();
                  const correctCount = options.filter((o) => o.isCorrect).length;
                  const isMulti = correctCount > 1;

                  let bodyHtml = '';
                  if (hasOptions) {
                    if (!isRevealed) {
                      bodyHtml = `
                        <div class="note-options-hint">
                          ${isMulti ? `복수 선택 (${correctCount}개 선택) · 보기를 고른 뒤 정답 확인을 눌러 주세요.` : '정답을 바로 보지 않고 보기를 선택한 뒤 정답을 확인해 보세요.'}
                        </div>
                        <div class="note-options-list">
                          ${options
                            .map((opt, idx) => {
                              const isPicked = pickedSet.has(idx);
                              const markerChar = isMulti ? (isPicked ? '☑' : '☐') : (isPicked ? '●' : '○');
                              return `
                                <button type="button"
                                  class="note-option-card interactive ${isPicked ? 'selected' : ''}"
                                  data-action="note-select-option"
                                  data-note-id="${escapeHtml(note.id)}"
                                  data-option-idx="${idx}"
                                  data-multi="${isMulti}">
                                  <span class="note-option-indicator ${isMulti ? 'square' : 'circle'} ${isPicked ? 'checked' : ''}">${markerChar}</span>
                                  <span class="note-option-text">${formatRichText(opt.text)}</span>
                                </button>
                              `;
                            })
                            .join('')}
                        </div>
                        <div class="note-reveal-bar">
                          <button type="button" class="btn btn-sm ${pickedSet.size > 0 ? 'btn-primary' : 'btn-secondary'}" data-action="note-reveal-answer" data-note-id="${escapeHtml(note.id)}">
                            ${pickedSet.size > 0 ? '✓ 정답 확인' : '👁️ 정답 · 해설 바로 보기'}
                          </button>
                        </div>
                      `;
                    } else {
                      bodyHtml = `
                        <div class="note-options-list">
                          ${options
                            .map((opt, idx) => {
                              const isPicked = pickedSet.has(idx);
                              let stateCls = 'neutral';
                              let statusBadge = '';
                              let indHtml = `<span class="note-option-indicator ${isMulti ? 'square' : 'circle'}">${isMulti ? '☐' : '○'}</span>`;

                              if (opt.isCorrect) {
                                stateCls = 'correct';
                                indHtml = '<span class="note-option-indicator-badge ok">✓</span>';
                                statusBadge = isPicked
                                  ? '<span class="note-opt-badge ok">답변이 옳습니다</span>'
                                  : '<span class="note-opt-badge ok">정답</span>';
                              } else if (isPicked) {
                                stateCls = 'wrong';
                                indHtml = '<span class="note-option-indicator-badge err">✕</span>';
                                statusBadge = '<span class="note-opt-badge err">답변이 틀립니다</span>';
                              } else if (opt.wasSelected) {
                                stateCls = 'wrong';
                                indHtml = '<span class="note-option-indicator-badge err">✕</span>';
                                statusBadge = '<span class="note-opt-badge err-prev">이전 내 오답</span>';
                              }

                              return `
                                <div class="note-option-card revealed ${stateCls}">
                                  <div class="note-option-row">
                                    ${indHtml}
                                    <div class="note-option-main">
                                      ${statusBadge ? `<div class="note-opt-status-row">${statusBadge}</div>` : ''}
                                      <div class="note-option-text">${formatRichText(opt.text)}</div>
                                      ${
                                        opt.explanation
                                          ? `
                                            <div class="note-option-exp">
                                              <span class="note-option-exp-label">설명</span>
                                              <div class="note-option-exp-body">${formatRichText(opt.explanation)}</div>
                                            </div>
                                          `
                                          : ''
                                      }
                                    </div>
                                  </div>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>
                        ${
                          note.keyPoint
                            ? `
                              <div class="note-keypoint">
                                <strong>핵심 암기 포인트:</strong> ${formatRichText(note.keyPoint)}
                              </div>
                            `
                            : ''
                        }
                        <div class="note-reveal-bar">
                          <button type="button" class="btn btn-sm btn-secondary" data-action="note-hide-answer" data-note-id="${escapeHtml(note.id)}">
                            ↺ 다시 풀기 (가리기)
                          </button>
                        </div>
                      `;
                    }
                  } else if (!isRevealed) {
                    bodyHtml = `
                      <div class="note-reveal-bar">
                        <button type="button" class="btn btn-sm btn-secondary" data-action="note-reveal-answer" data-note-id="${escapeHtml(note.id)}">
                          👁️ 정답 · 해설 보기
                        </button>
                      </div>
                    `;
                  } else {
                    bodyHtml = `
                      <div class="note-answers-grid">
                        <div class="note-answer-box correct">
                          <span class="note-box-label">정답 (Correct Answer)</span>
                          <div>${formatRichText(note.correctAnswer)}</div>
                        </div>
                        ${
                          note.myWrongAnswer
                            ? `
                              <div class="note-answer-box wrong">
                                <span class="note-box-label">내가 선택한 오답 / 주의 함정</span>
                                <div>${formatRichText(note.myWrongAnswer)}</div>
                              </div>
                            `
                            : ''
                        }
                      </div>
                      ${
                        note.keyPoint
                          ? `
                            <div class="note-keypoint">
                              <strong>핵심 암기 포인트:</strong> ${formatRichText(note.keyPoint)}
                            </div>
                          `
                          : ''
                      }
                      <div class="note-reveal-bar">
                        <button type="button" class="btn btn-sm btn-secondary" data-action="note-hide-answer" data-note-id="${escapeHtml(note.id)}">
                          🙈 정답 · 해설 가리기
                        </button>
                      </div>
                    `;
                  }

                  return `
                    <article class="note-card ${isDouble ? 'double-wrong' : ''} ${isRelapsed ? 'relapsed-wrong' : ''} ${isMastered ? 'mastered' : ''}">
                      <div class="note-card-top">
                        <div class="note-badges">
                          <span class="badge badge-navy">${dom ? `영역 ${dom.number} · ${escapeHtml(dom.name)}` : '미분류'}</span>
                          ${isDouble ? `<span class="badge badge-danger">🔥 ${wc}중 오답 · 최우선 암기</span>` : ''}
                          ${isRelapsed ? `<span class="badge badge-warning">⚠️ 암기 후 재오답${relapseCnt > 1 ? ` (${relapseCnt}회)` : ''}</span>` : ''}
                          ${note.source ? `<span class="badge badge-neutral">${escapeHtml(note.source)}</span>` : ''}
                          ${isMastered ? '<span class="badge badge-success">✅ 암기 완료</span>' : ''}
                        </div>

                        <div class="note-counter-group" title="같은 문제를 다시 틀릴 때마다 +1">
                          <button type="button" class="counter-btn" data-action="note-count" data-note-id="${escapeHtml(note.id)}" data-delta="-1" aria-label="오답 횟수 감소">−</button>
                          <span class="counter-val ${isDouble ? 'hot' : ''}">오답 ${wc}회</span>
                          <button type="button" class="counter-btn plus" data-action="note-count" data-note-id="${escapeHtml(note.id)}" data-delta="1" aria-label="오답 횟수 증가">+1</button>
                        </div>
                      </div>

                      <h3 class="note-question">${formatRichText(note.question)}</h3>

                      ${bodyHtml}

                      <div class="note-footer">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-xs ${isMastered ? 'btn-secondary' : 'btn-accent'}" data-action="toggle-note-mastery" data-note-id="${escapeHtml(note.id)}">
                            ${isMastered ? '다시 복습으로 전환' : '✓ 암기 완료 표시'}
                          </button>
                          <label class="relapse-toggle-label ${isRelapsed ? 'active' : ''}" title="암기('외웠음') 후 다시 틀린 문제로 체크">
                            <input type="checkbox" data-action="toggle-note-relapsed" data-note-id="${escapeHtml(note.id)}" ${isRelapsed ? 'checked' : ''} />
                            <span>⚠️ 암기 후 재오답</span>
                          </label>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;">
                          <button type="button" class="btn btn-xs btn-ghost" data-action="edit-note" data-note-id="${escapeHtml(note.id)}">
                            ${icon('edit', 'sm')} 수정
                          </button>
                          <button type="button" class="btn btn-xs btn-ghost" style="color:var(--danger)" data-action="delete-note" data-note-id="${escapeHtml(note.id)}">
                            ${icon('trash', 'sm')} 삭제
                          </button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
          : `
            <div class="empty-state">
              <h3>${
                viewState.tab === 'double'
                  ? '아직 2중 오답 항목이 없습니다!'
                  : viewState.tab === 'relapsed'
                  ? '아직 암기 후 재오답 항목이 없습니다!'
                  : '조건에 맞는 오답 노트가 없습니다'
              }</h3>
              <p>${
                viewState.tab === 'double'
                  ? '오답 카드의 +1 버튼을 눌러 같은 문제를 2회 이상 틀리면 이곳에 자동으로 모입니다.'
                  : viewState.tab === 'relapsed'
                  ? "'외웠음' 표시했던 문제를 다시 틀리거나 카드 하단의 '⚠️ 암기 후 재오답'을 체크하면 이곳에 모입니다."
                  : '검색어나 필터를 초기화하거나 새 오답 노트를 등록해 보세요.'
              }</p>
              <button type="button" class="btn btn-primary" data-action="open-note-modal">${icon('plus', 'sm')} 새 오답 등록</button>
            </div>
          `
      }
    `;
  }

  global.ViewWrongNotes = {
    viewState,
    toggleChoice,
    revealNote,
    hideNote,
    resetInteractiveState,
    render
  };
})(window);
