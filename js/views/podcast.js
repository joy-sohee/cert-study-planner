// js/views/podcast.js
// Google NotebookLM Deep Weakness Source Studio View

(function (global) {
  'use strict';

  const { escapeHtml } = global.CertUtils;

  function formatUpdatedTime(iso) {
    if (!iso) return '방금 업데이트됨';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '방금 업데이트됨';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss} 최신 반영`;
  }

  function render(exam) {
    const { episode } = global.CertPodcast.ensureFreshEpisode(exam, false);
    const ps = global.CertPodcast.getState();
    const { analysis, notebookSource, notebookPrompt } = episode;
    const lineCount = notebookSource ? notebookSource.split('\n').length : 0;
    const charCount = notebookSource ? notebookSource.length : 0;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">🎙️ NotebookLM 팟캐스트</h1>
          <p class="page-subtitle">${escapeHtml(exam.title)} · 오답·덤프 데이터가 바뀔 때마다 Google NotebookLM AI 오디오 오버뷰용 심층 취약점 소스를 자동 생성합니다.</p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn btn-accent" data-action="open-udemy-analyzer">
            📥 유데미 풀이 분석 → 소스 갱신
          </button>
        </div>
      </div>

      <!-- NotebookLM Studio Hero Card -->
      <section class="podcast-hero">
        <div class="podcast-hero-top">
          <div>
            <div class="podcast-live-badges">
              <span class="badge" style="background:rgba(98,216,78,0.2);color:#62D84E;">✨ 자동 최신화 · ${escapeHtml(formatUpdatedTime(episode.generatedAt))}</span>
              <span class="badge" style="background:rgba(255,255,255,0.14);color:#FFFFFF;">${escapeHtml(episode.dDayLabel || 'D-Day')}</span>
              <span class="badge" style="background:rgba(255,255,255,0.14);color:#FFFFFF;">핵심 오답 ${episode.featuredCount}문항</span>
              <span class="badge" style="background:${episode.excludeMastered ? 'rgba(98,216,78,0.2)' : 'rgba(245,158,11,0.24)'};color:${episode.excludeMastered ? '#9EEB90' : '#FDE68A'};">${episode.excludeMastered ? `외웠음 ${episode.excludedMasteredCount}문항 제외` : `외웠음 ${episode.includedMasteredCount}문항 포함`}</span>
              <span class="badge" style="background:rgba(28,176,246,0.22);color:#93E2FF;">Google NotebookLM 전용</span>
            </div>
            <h2 class="podcast-ep-title">${escapeHtml(exam.title)} · ${escapeHtml(episode.modeLabel)}</h2>
            <p class="podcast-ep-sub">자연스러운 AI 2인 전문가 오디오 오버뷰를 위한 맞춤형 취약점 브리핑 소스 &amp; 맞춤 프롬프트 스튜디오</p>
          </div>
        </div>

        <!-- Mode Selector -->
        <div class="podcast-mode-row">
          <button type="button" class="podcast-mode-btn ${ps.mode === 'focus' ? 'active' : ''}" data-action="podcast-mode" data-mode="focus">
            🔥 최우선 취약점 집중
          </button>
          <button type="button" class="podcast-mode-btn ${ps.mode === 'allReview' ? 'active' : ''}" data-action="podcast-mode" data-mode="allReview">
            📚 ${episode.excludeMastered ? '미암기 오답 전체' : '전체 오답'}
          </button>
          <button type="button" class="podcast-mode-btn ${ps.mode === 'brief' ? 'active' : ''}" data-action="podcast-mode" data-mode="brief">
            ⚡ 시험 직전 초압축
          </button>
        </div>

        <!-- Exclude Mastered Toggle & Filter Counts -->
        <div class="podcast-filter-bar">
          <label class="podcast-exclude-toggle">
            <input type="checkbox" data-action="podcast-toggle-exclude-mastered" ${episode.excludeMastered ? 'checked' : ''} />
            <span>외웠음 문제 제외</span>
          </label>
          <div class="podcast-filter-counts">
            <span class="podcast-count-pill included">포함 미암기 <strong>${episode.includedUnmasteredCount}문항</strong>${episode.excludeMastered && episode.totalUnmasteredCount > episode.includedUnmasteredCount ? ` <span class="podcast-count-sub">(전체 미암기 ${episode.totalUnmasteredCount}문항 중)</span>` : ''}</span>
            ${
              episode.excludeMastered
                ? `<span class="podcast-count-pill excluded">제외된 외웠음 <strong>${episode.excludedMasteredCount}문항</strong></span>`
                : `<span class="podcast-count-pill included-mastered">포함 외웠음 <strong>${episode.includedMasteredCount}문항</strong> · 제외된 외웠음 <strong>${episode.excludedMasteredCount}문항</strong></span>`
            }
          </div>
        </div>
        ${
          episode.excludeMastered && episode.featuredCount === 0 && analysis.stats.totalWrongNotes > 0
            ? `<div class="podcast-empty-unmastered">🎉 현재 등록된 오답 ${analysis.stats.totalWrongNotes}문항이 모두 <strong>'외웠음'</strong> 상태라 제외되었습니다. 전체 문항으로 팟캐스트 소스를 만들려면 위 <strong>'외웠음 문제 제외'</strong> 체크를 해제해 주세요.</div>`
            : analysis.stats.totalWrongNotes === 0
            ? `<div class="podcast-empty-unmastered">📝 아직 등록된 오답 문항이 없습니다. 유데미 풀이를 분석하거나 오답을 추가하면 브리핑 소스가 자동 구성됩니다.</div>`
            : ''
        }

        <!-- 3-Step Guide -->
        <div class="nlm-steps-grid">
          <div class="nlm-step-card">
            <span class="nlm-step-num">STEP 1</span>
            <strong>소스 복사 또는 .md 저장</strong>
            <span>아래 버튼으로 취약점 브리핑을 복사하거나 Markdown 파일을 저장하세요.</span>
          </div>
          <div class="nlm-step-card">
            <span class="nlm-step-num">STEP 2</span>
            <strong>NotebookLM 열기</strong>
            <span>새 노트북을 만들고 복사한 텍스트를 붙여넣거나 .md 파일을 드래그 업로드하세요.</span>
          </div>
          <div class="nlm-step-card">
            <span class="nlm-step-num">STEP 3</span>
            <strong>오디오 오버뷰 + 맞춤 프롬프트</strong>
            <span>Studio → 오디오 오버뷰 맞춤 설정에 아래 맞춤 프롬프트를 붙여넣고 생성하세요!</span>
          </div>
        </div>

        <!-- 4 One-Click Action Buttons -->
        <div class="nlm-actions-row">
          <button type="button" class="nlm-action-btn nlm-primary-btn" data-action="podcast-copy-source">
            📋 전체 소스 복사
          </button>
          <button type="button" class="nlm-action-btn nlm-secondary-btn" data-action="podcast-download-md">
            💾 .md 파일 저장
          </button>
          <button type="button" class="nlm-action-btn nlm-secondary-btn" data-action="podcast-copy-prompt">
            ✨ 맞춤 프롬프트 복사
          </button>
          <a href="https://notebooklm.google.com/" target="_blank" rel="noopener noreferrer" class="nlm-action-btn nlm-open-btn">
            🎧 NotebookLM 열기 ↗
          </a>
        </div>
      </section>

      <!-- Weakness Diagnosis Section -->
      <section class="podcast-analysis-grid">
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">🎯 취약 영역 위험도 랭킹</h2>
            <span class="badge badge-neutral">2중 오답·미암기·비중 종합</span>
          </div>
          <div class="weakness-rank-list">
            ${analysis.rankedDomains
              .map((d) => {
                const sevBadge =
                  d.severity === 'critical'
                    ? '<span class="badge badge-danger">🔴 집중 보완</span>'
                    : d.severity === 'warning'
                    ? '<span class="badge badge-warning">🟠 주의</span>'
                    : d.severity === 'watch'
                    ? '<span class="badge badge-primary">🔵 점검</span>'
                    : '<span class="badge badge-success">🟢 양호</span>';
                return `
                  <div class="weakness-rank-item" data-action="filter-domain-notes" data-domain-id="${escapeHtml(d.id)}" role="button" tabindex="0">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                      <strong style="font-size:13px;">영역 ${d.number}. ${escapeHtml(d.name)} <span style="color:var(--text-muted);font-weight:600;">(${d.weight}%)</span></strong>
                      ${sevBadge}
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:4px;display:flex;gap:10px;flex-wrap:wrap;">
                      <span>누적 오답 <strong>${d.totalNotes}건</strong></span>
                      <span>미암기 <strong>${d.unmasteredCount}건</strong></span>
                      ${d.doubleWrongCount > 0 ? `<span style="color:var(--danger);font-weight:700;">🔥 2중 오답 ${d.doubleWrongCount}건</span>` : ''}
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2 class="card-title">🧠 실수 패턴 정밀 진단</h2>
            <span class="badge badge-primary">자동 패턴 감지</span>
          </div>
          ${
            analysis.patterns.length > 0
              ? `
                <div style="display:flex;flex-direction:column;gap:10px;">
                  ${analysis.patterns
                    .map(
                      (p) => `
                        <div class="pattern-card">
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
                            <strong style="font-size:13.5px;">${escapeHtml(p.title)}</strong>
                            <span class="badge badge-warning">${p.count}문항</span>
                          </div>
                          <p style="margin:0;font-size:12.5px;color:var(--text-secondary);">${escapeHtml(p.advice)}</p>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              `
              : '<p class="page-subtitle">오답 데이터가 쌓이면 자주 틀리는 실수 패턴(함정 보기, 복수 선택, 명칭 암기)을 자동으로 진단해 드립니다.</p>'
          }
          <div style="margin-top:14px;padding:11px 13px;border-radius:var(--radius-sm);background:var(--brand-soft);font-size:12.5px;color:var(--text-secondary);">
            💡 <strong>자동 업데이트 안내:</strong> 유데미 풀이를 붙여넣거나 오답 노트에서 <code>+1</code>·신규 등록을 할 때마다 위 취약점 분석과 아래 NotebookLM 심층 브리핑 소스가 즉시 새로 생성됩니다!
          </div>
          <div style="margin-top:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong style="font-size:12.5px;color:var(--text-primary);">✨ 맞춤 설정 프롬프트 미리보기</strong>
              <button type="button" class="btn btn-xs btn-secondary" data-action="podcast-copy-prompt">📋 복사</button>
            </div>
            <pre class="nlm-prompt-preview">${escapeHtml(notebookPrompt)}</pre>
          </div>
        </div>
      </section>

      <!-- Generated NotebookLM Markdown Source Preview -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">📄 NotebookLM 심층 브리핑 소스 미리보기</h2>
            <p class="page-subtitle">D-Day · 성적 격차 · 취약 영역 랭킹 · 실수 패턴 · 선택된 오답 문항(질문·정답·함정 오답·핵심 포인트)이 Markdown으로 구조화되어 있습니다.</p>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="badge badge-neutral">${lineCount}줄 · ${charCount.toLocaleString('ko-KR')}자</span>
            <button type="button" class="btn btn-sm btn-secondary" data-action="podcast-copy-source">📋 복사</button>
            <button type="button" class="btn btn-sm btn-accent" data-action="podcast-download-md">💾 .md 저장</button>
          </div>
        </div>

        <pre class="nlm-source-preview" id="nlm-source-preview">${escapeHtml(notebookSource)}</pre>
      </section>
    `;
  }

  global.ViewPodcast = {
    render
  };
})(window);
