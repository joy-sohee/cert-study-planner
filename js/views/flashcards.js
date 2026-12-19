// js/views/flashcards.js
// Quick Review 3D Flip Flashcards with Review Queue, Mastered/Again/+1 Wrong, Keyboard Shortcuts

(function (global) {
  'use strict';

  const { escapeHtml, formatRichText, icon } = global.CertUtils;

  const viewState = {
    queueMode: 'review', // 'review' | 'double' | 'relapsed' | 'all' | 'mastered'
    domainId: 'all',
    currentIndex: 0,
    flipped: false,
    shuffledOrder: null, // null or array of note IDs
    selectedIndices: new Set()
  };

  function clearSelection() {
    viewState.selectedIndices.clear();
  }

  function toggleChoice(optIdx, isMulti) {
    if (viewState.flipped) return;
    if (isMulti) {
      if (viewState.selectedIndices.has(optIdx)) viewState.selectedIndices.delete(optIdx);
      else viewState.selectedIndices.add(optIdx);
    } else {
      viewState.selectedIndices.clear();
      viewState.selectedIndices.add(optIdx);
    }
  }

  function getReviewPriorityGroup(note) {
    if (note && note.relapsedAfterMastery) return 0;
    if ((note && note.wrongCount ? note.wrongCount : 1) >= 2) return 1;
    return 2;
  }

  function getDeck(exam) {
    let cards = exam.wrongNotes.filter((n) => {
      if (viewState.domainId !== 'all' && n.domainId !== viewState.domainId) return false;
      if (viewState.queueMode === 'review') return n.mastery !== 'mastered';
      if (viewState.queueMode === 'double') return (n.wrongCount || 1) >= 2;
      if (viewState.queueMode === 'relapsed') return Boolean(n.relapsedAfterMastery);
      if (viewState.queueMode === 'mastered') return n.mastery === 'mastered';
      return true;
    });

    if (Array.isArray(viewState.shuffledOrder)) {
      const orderMap = new Map(viewState.shuffledOrder.map((id, i) => [id, i]));
      cards = cards.slice().sort((a, b) => {
        if (viewState.queueMode === 'review') {
          const aGroup = getReviewPriorityGroup(a);
          const bGroup = getReviewPriorityGroup(b);
          if (aGroup !== bGroup) return aGroup - bGroup;
        }
        const ia = orderMap.has(a.id) ? orderMap.get(a.id) : 99999;
        const ib = orderMap.has(b.id) ? orderMap.get(b.id) : 99999;
        return ia - ib;
      });
    } else if (viewState.queueMode === 'review') {
      cards = cards.slice().sort((a, b) => {
        const aGroup = getReviewPriorityGroup(a);
        const bGroup = getReviewPriorityGroup(b);
        if (aGroup !== bGroup) return aGroup - bGroup;
        const aw = a.wrongCount || 1;
        const bw = b.wrongCount || 1;
        if (bw !== aw) return bw - aw;
        return (Number(b.relapseCount) || 0) - (Number(a.relapseCount) || 0);
      });
    }

    return cards;
  }

  function shuffleDeck(exam) {
    const ids = exam.wrongNotes.map((n) => n.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    viewState.shuffledOrder = ids;
    viewState.currentIndex = 0;
    viewState.flipped = false;
    viewState.selectedIndices.clear();
  }

  function resetPosition() {
    viewState.currentIndex = 0;
    viewState.flipped = false;
    viewState.selectedIndices.clear();
  }

  function toggleFlip() {
    viewState.flipped = !viewState.flipped;
    const cardEl = document.getElementById('flashcard-flip-card');
    if (cardEl) {
      cardEl.classList.toggle('flipped', viewState.flipped);
    }
  }

  function stepCard(exam, delta) {
    const deck = getDeck(exam);
    if (!deck.length) return;
    viewState.currentIndex = (viewState.currentIndex + delta + deck.length) % deck.length;
    viewState.flipped = false;
    viewState.selectedIndices.clear();
  }

  function render(exam) {
    const deck = getDeck(exam);
    if (viewState.currentIndex >= deck.length) {
      viewState.currentIndex = Math.max(0, deck.length - 1);
    }
    const card = deck[viewState.currentIndex] || null;

    const domainMap = {};
    exam.domains.forEach((d, idx) => {
      domainMap[d.id] = { ...d, number: d.number || idx + 1 };
    });

    const reviewCount = exam.wrongNotes.filter((n) => n.mastery !== 'mastered').length;
    const doubleCount = exam.wrongNotes.filter((n) => (n.wrongCount || 1) >= 2).length;
    const relapsedCount = exam.wrongNotes.filter((n) => Boolean(n.relapsedAfterMastery)).length;
    const masteredCount = exam.wrongNotes.filter((n) => n.mastery === 'mastered').length;
    const totalCount = exam.wrongNotes.length;

    const dom = card ? domainMap[card.domainId] : null;
    const wc = card ? card.wrongCount || 1 : 1;
    const isRelapsed = Boolean(card && card.relapsedAfterMastery);
    const relapseCnt = card ? Number(card.relapseCount) || 0 : 0;
    const options = card && Array.isArray(card.options) ? card.options : [];
    const hasOptions = options.length > 0;
    const correctCount = options.filter((o) => o.isCorrect).length;
    const isMulti = correctCount > 1;
    const pickedSet = viewState.selectedIndices;

    const frontOptionsHtml = hasOptions
      ? `
        <div class="fc-options-wrap" data-no-flip="true">
          <div class="note-options-hint" style="margin-top:14px;">
            ${isMulti ? `복수 선택 (${correctCount}개 선택) · 보기를 고른 뒤 정답 확인을 눌러 주세요.` : '보기를 선택한 뒤 [정답 확인 (뒤집기)] 또는 Space를 누르세요.'}
          </div>
          <div class="note-options-list">
            ${options
              .map((opt, idx) => {
                const isPicked = pickedSet.has(idx);
                const markerChar = isMulti ? (isPicked ? '☑' : '☐') : (isPicked ? '●' : '○');
                return `
                  <button type="button"
                    class="note-option-card interactive ${isPicked ? 'selected' : ''}"
                    data-action="fc-select-choice"
                    data-option-idx="${idx}"
                    data-multi="${isMulti}">
                    <span class="note-option-indicator ${isMulti ? 'square' : 'circle'} ${isPicked ? 'checked' : ''}">${markerChar}</span>
                    <span class="note-option-text">${formatRichText(opt.text)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        <div class="fc-flip-cta-row">
          <button type="button" class="btn ${pickedSet.size > 0 ? 'btn-primary' : 'btn-secondary'}" data-action="fc-flip">
            ✓ 정답 확인 (뒤집기)
          </button>
        </div>
      `
      : '';

    const backBodyHtml = hasOptions
      ? `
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
          card.keyPoint
            ? `<div class="flip-answer-keypoint" style="margin-top:12px;"><strong>핵심 포인트:</strong> ${formatRichText(card.keyPoint)}</div>`
            : ''
        }
      `
      : `
        <div class="flip-answer-main">${card ? formatRichText(card.correctAnswer) : ''}</div>
        ${
          card && card.keyPoint
            ? `<div class="flip-answer-keypoint"><strong>핵심 포인트:</strong> ${formatRichText(card.keyPoint)}</div>`
            : ''
        }
        ${
          card && card.myWrongAnswer
            ? `<div class="flip-answer-wrong">주의(헷갈린 오답): ${formatRichText(card.myWrongAnswer)}</div>`
            : ''
        }
      `;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">핵심 암기 플래시카드</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 카드를 클릭해 뒤집고 "외웠음 / 다시 보기"로 시험 직전까지 빠르게 회독하세요.</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-secondary" data-action="fc-shuffle">
            ${icon('shuffle', 'sm')} 순서 섞기
          </button>
          <button type="button" class="btn btn-secondary" data-action="fc-reset-mastery" title="모든 카드를 '다시 보기' 상태로 되돌립니다 (시험 당일 아침 워밍업용)">
            ${icon('rotate', 'sm')} 전체 복습 초기화
          </button>
        </div>
      </div>

      <!-- Queue Filter Bar -->
      <div class="filter-toolbar">
        <div class="pill-tabs">
          <button type="button" class="pill-tab ${viewState.queueMode === 'review' ? 'active' : ''}" data-action="fc-queue" data-mode="review">
            🔁 다시 보기 큐 <span class="badge badge-warning">${reviewCount}</span>
          </button>
          <button type="button" class="pill-tab danger ${viewState.queueMode === 'double' ? 'active' : ''}" data-action="fc-queue" data-mode="double">
            🔥 2중 오답 집중 <span class="badge ${viewState.queueMode === 'double' ? 'badge-navy' : 'badge-danger'}">${doubleCount}</span>
          </button>
          <button type="button" class="pill-tab warning ${viewState.queueMode === 'relapsed' ? 'active' : ''}" data-action="fc-queue" data-mode="relapsed">
            ⚠️ 암기 후 재오답 <span class="badge ${viewState.queueMode === 'relapsed' ? 'badge-navy' : 'badge-warning'}">${relapsedCount}</span>
          </button>
          <button type="button" class="pill-tab ${viewState.queueMode === 'all' ? 'active' : ''}" data-action="fc-queue" data-mode="all">
            전체 카드 <span class="badge badge-neutral">${totalCount}</span>
          </button>
          <button type="button" class="pill-tab ${viewState.queueMode === 'mastered' ? 'active' : ''}" data-action="fc-queue" data-mode="mastered">
            ✅ 외웠음 <span class="badge badge-success">${masteredCount}</span>
          </button>
        </div>

        <select class="select" style="width:auto;min-width:190px;" data-action="fc-domain-filter" aria-label="플래시카드 영역 필터">
          <option value="all" ${viewState.domainId === 'all' ? 'selected' : ''}>모든 영역</option>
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
      </div>

      ${
        card
          ? `
            <div class="flashcard-stage">
              <div class="flashcard-progress-bar">
                <span>카드 ${viewState.currentIndex + 1} / ${deck.length}</span>
                <div class="progress-track" style="flex:1;max-width:340px;">
                  <div class="progress-fill" style="width:${Math.round(((viewState.currentIndex + 1) / deck.length) * 100)}%"></div>
                </div>
                <span>전체 암기율 ${totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0}%</span>
              </div>

              <!-- 3D Flip Card -->
              <div class="flip-scene" data-action="fc-flip" role="button" tabindex="0" aria-label="플래시카드 뒤집기">
                <div class="flip-card ${viewState.flipped ? 'flipped' : ''}" id="flashcard-flip-card">
                  <!-- Front -->
                  <div class="flip-face front">
                    <div class="flip-face-top">
                      <span class="badge badge-navy">${dom ? `영역 ${dom.number} · ${escapeHtml(dom.name)}` : '핵심 암기'}</span>
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
                        ${wc >= 2 ? `<span class="badge badge-danger">🔥 ${wc}중 오답</span>` : ''}
                        ${isRelapsed ? `<span class="badge badge-warning">⚠️ 암기 후 재오답${relapseCnt > 1 ? ` (${relapseCnt}회)` : ''}</span>` : ''}
                        <button type="button" class="fc-relapse-toggle-btn ${isRelapsed ? 'active' : ''}" data-action="fc-toggle-relapsed" data-note-id="${escapeHtml(card.id)}" data-no-flip="true" title="암기 후 재오답 수동 체크/해제">
                          ${isRelapsed ? '☑ 재오답 해제' : '☐ ⚠️ 재오답 체크'}
                        </button>
                        <span class="badge ${card.mastery === 'mastered' ? 'badge-success' : 'badge-neutral'}">${card.mastery === 'mastered' ? '외웠음' : '복습 중'}</span>
                      </div>
                    </div>

                    <div class="flip-face-center">
                      <div class="flip-center-inner ${hasOptions ? 'has-options' : ''}">
                        <div class="flip-face-kicker">QUESTION</div>
                        <div class="flip-question-text ${hasOptions ? 'has-options' : ''}">${formatRichText(card.question)}</div>
                        ${frontOptionsHtml}
                      </div>
                    </div>

                    <div class="flip-face-hint">${hasOptions ? '보기 선택 후 [정답 확인 (뒤집기)] 또는 Space 키를 누르세요' : '카드를 클릭하거나 Space 키를 눌러 정답을 확인하세요'}</div>
                  </div>

                  <!-- Back -->
                  <div class="flip-face back">
                    <div class="flip-face-top">
                      <span class="badge badge-success">${hasOptions ? 'ANSWER · 채점 결과' : 'ANSWER · 핵심 정답'}</span>
                      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
                        ${wc >= 2 ? `<span class="badge badge-danger">🔥 ${wc}중 오답</span>` : ''}
                        ${isRelapsed ? `<span class="badge badge-warning">⚠️ 암기 후 재오답${relapseCnt > 1 ? ` (${relapseCnt}회)` : ''}</span>` : ''}
                        <button type="button" class="fc-relapse-toggle-btn ${isRelapsed ? 'active' : ''}" data-action="fc-toggle-relapsed" data-note-id="${escapeHtml(card.id)}" data-no-flip="true" title="암기 후 재오답 수동 체크/해제">
                          ${isRelapsed ? '☑ 재오답 해제' : '☐ ⚠️ 재오답 체크'}
                        </button>
                      </div>
                    </div>

                    <div class="flip-face-center">
                      <div class="flip-center-inner ${hasOptions ? 'has-options' : ''}">
                        ${backBodyHtml}
                      </div>
                    </div>

                    <div class="flip-face-hint">다시 클릭하면 앞면으로 돌아갑니다</div>
                  </div>
                </div>
              </div>

              <!-- Study Action Buttons -->
              <div class="flashcard-actions">
                <button type="button" class="fc-action-btn again" data-action="fc-mark-again" data-note-id="${escapeHtml(card.id)}">
                  🔁 다시 보기 (1)
                </button>
                <button type="button" class="fc-action-btn hot" data-action="fc-mark-wrong" data-note-id="${escapeHtml(card.id)}">
                  🔥 또 틀림 +1 (3)
                </button>
                <button type="button" class="fc-action-btn mastered" data-action="fc-mark-mastered" data-note-id="${escapeHtml(card.id)}">
                  ✅ 외웠음 (2)
                </button>
              </div>

              <div class="flashcard-nav-row">
                <button type="button" class="btn btn-sm btn-secondary" data-action="fc-prev">← 이전 카드</button>
                <button type="button" class="btn btn-sm btn-ghost" data-action="fc-flip">카드 뒤집기</button>
                <button type="button" class="btn btn-sm btn-secondary" data-action="fc-next">다음 카드 →</button>
              </div>

              <div class="kbd-hint">단축키: Space 뒤집기 · ← / → 이동 · 1 다시 보기 · 2 외웠음 · 3 또 틀림(+1)</div>
            </div>
          `
          : `
            <div class="empty-state" style="margin-top:16px;">
              <h3>${viewState.queueMode === 'review' && totalCount > 0 ? '🎉 복습 큐의 모든 카드를 외웠습니다!' : '표시할 플래시카드가 없습니다'}</h3>
              <p>${
                viewState.queueMode === 'review' && totalCount > 0
                  ? '시험 당일 아침 워밍업을 위해 전체 복습 초기화를 누르거나, 전체 카드 탭에서 다시 점검해 보세요.'
                  : '다른 큐 필터를 선택하거나 오답 노트에서 새 카드를 추가해 보세요.'
              }</p>
              <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-accent" data-action="fc-queue" data-mode="all">전체 카드 보기</button>
                ${
                  totalCount > 0
                    ? '<button type="button" class="btn btn-secondary" data-action="fc-reset-mastery">전체 복습 초기화</button>'
                    : '<button type="button" class="btn btn-primary" data-action="open-note-modal">오답 카드 등록</button>'
                }
              </div>
            </div>
          `
      }
    `;
  }

  global.ViewFlashcards = {
    viewState,
    getDeck,
    clearSelection,
    toggleChoice,
    shuffleDeck,
    resetPosition,
    toggleFlip,
    stepCard,
    render
  };
})(window);
