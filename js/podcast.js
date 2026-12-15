// js/podcast.js
// Real-time Weakness Analyzer & Google NotebookLM Deep Briefing Source + Custom Prompt Generator

(function (global) {
  'use strict';

  const listeners = new Set();

  const studioState = {
    mode: 'focus', // 'focus' | 'allReview' | 'brief'
    episode: null,
    lastDataSignature: '',
    autoUpdatedAt: ''
  };

  function emit() {
    listeners.forEach((fn) => {
      try {
        fn(studioState);
      } catch (e) {
        console.error('Podcast listener error:', e);
      }
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return studioState;
  }

  function computeDataSignature(exam) {
    if (!exam) return '';
    const notesSig = (exam.wrongNotes || [])
      .map((n) => `${n.id}:${n.wrongCount}:${n.mastery}:${n.domainId}:${(n.question || '').length}:${(n.correctAnswer || '').length}:${(n.myWrongAnswer || '').length}:${(n.keyPoint || '').length}`)
      .join('|');
    const dumpsSig = (exam.practiceTests || [])
      .map((t) => `${t.id}:${(t.rounds || []).join(',')}`)
      .join('|');
    return `${exam.id}#${studioState.mode}#${exam.targetDateTime || ''}#${exam.targetPassRate || 90}#${notesSig}#${dumpsSig}`;
  }

  // ==================== 1. WEAKNESS ANALYSIS ENGINE ====================
  function analyzeWeaknesses(exam) {
    const stats = global.CertStore.computeExamStats(exam);
    const notes = exam.wrongNotes || [];
    const domains = exam.domains || [];

    const domainAnalysis = domains.map((d, idx) => {
      const domNotes = notes.filter((n) => n.domainId === d.id);
      const unmastered = domNotes.filter((n) => n.mastery !== 'mastered');
      const doubleWrongs = domNotes.filter((n) => (n.wrongCount || 1) >= 2);
      const totalMistakes = domNotes.reduce((sum, n) => sum + (n.wrongCount || 1), 0);
      const weight = Number(d.weight) || 0;

      // Risk score prioritizes repeated mistakes (2중 오답), unmastered count, and exam weight
      const riskScore =
        doubleWrongs.length * 4.5 +
        unmastered.length * 2.0 +
        totalMistakes * 0.8 +
        (domNotes.length > 0 ? weight * 0.08 : 0);

      let severity = 'safe';
      if (doubleWrongs.length >= 2 || riskScore >= 12) severity = 'critical';
      else if (doubleWrongs.length >= 1 || unmastered.length >= 3 || riskScore >= 6) severity = 'warning';
      else if (unmastered.length >= 1) severity = 'watch';

      return {
        id: d.id,
        number: d.number || idx + 1,
        name: d.name,
        weight,
        totalNotes: domNotes.length,
        unmasteredCount: unmastered.length,
        doubleWrongCount: doubleWrongs.length,
        totalMistakes,
        riskScore: Math.round(riskScore * 10) / 10,
        severity
      };
    });

    const rankedDomains = domainAnalysis
      .slice()
      .sort((a, b) => b.riskScore - a.riskScore || b.weight - a.weight);

    const weakDomains = rankedDomains.filter((d) => d.totalNotes > 0);

    // Mistake pattern diagnosis
    const trapNotes = notes.filter((n) => (n.myWrongAnswer || '').trim().length > 0);
    const multiSelectNotes = notes.filter((n) =>
      /select\s*\d|2가지|3가지|놓친 정답/i.test(`${n.question} ${n.myWrongAnswer} ${n.correctAnswer}`)
    );
    const apiRoleNotes = notes.filter((n) =>
      /role|역할|api|메서드|method|프로퍼티|property|플러그인|plugin|테이블|table|`[^`]+`/i.test(
        `${n.question} ${n.correctAnswer}`
      )
    );

    const patterns = [];
    if (trapNotes.length > 0) {
      patterns.push({
        id: 'trap',
        title: '유사 용어·함정 보기 혼동',
        count: trapNotes.length,
        advice: '정답과 비슷해 보이는 오답 보기(예: 비슷한 API/Role명)를 나란히 비교해 소거하는 훈련이 필요합니다.'
      });
    }
    if (multiSelectNotes.length > 0) {
      patterns.push({
        id: 'multi',
        title: '복수 선택(Select 2·3) 부분 누락',
        count: multiSelectNotes.length,
        advice: '확실한 오답부터 먼저 지우고, 선택해야 할 개수(2개/3개)를 끝까지 대조하는 소거법이 효과적입니다.'
      });
    }
    if (apiRoleNotes.length > 0) {
      patterns.push({
        id: 'memorize',
        title: '정확한 명칭(Role · API · 프로퍼티) 암기',
        count: apiRoleNotes.length,
        advice: '스펠링 하나 차이로 갈리는 핵심 명칭은 팟캐스트 반복 청취와 플래시카드로 고착화하세요.'
      });
    }

    // Priority focus notes sorted by: unmastered first -> highest wrongCount -> double wrong -> weakest domain
    const domRiskMap = new Map(domainAnalysis.map((d) => [d.id, d.riskScore]));
    const prioritizedNotes = notes.slice().sort((a, b) => {
      const aUnm = a.mastery !== 'mastered' ? 1 : 0;
      const bUnm = b.mastery !== 'mastered' ? 1 : 0;
      if (bUnm !== aUnm) return bUnm - aUnm; // 아직 외우지 못한(미암기) 문제 우선
      if ((b.wrongCount || 1) !== (a.wrongCount || 1)) return (b.wrongCount || 1) - (a.wrongCount || 1); // 틀렸음 횟수가 많은 순
      const aDouble = (a.wrongCount || 1) >= 2 ? 1 : 0;
      const bDouble = (b.wrongCount || 1) >= 2 ? 1 : 0;
      if (bDouble !== aDouble) return bDouble - aDouble;
      return (domRiskMap.get(b.domainId) || 0) - (domRiskMap.get(a.domainId) || 0);
    });

    return {
      stats,
      domainAnalysis,
      rankedDomains,
      weakDomains,
      patterns,
      prioritizedNotes
    };
  }

  function cleanCodeDisplay(str) {
    return String(str || '').replace(/`/g, '').replace(/\s+/g, ' ').trim();
  }

  function getModeLabel(mode) {
    if (mode === 'brief') return '시험 직전 초압축 브리핑';
    if (mode === 'allReview') return '미암기 오답 전체 총정리';
    return '최우선 취약점 집중 공략';
  }

  function selectNotesForMode(prioritizedNotes, mode) {
    let selectedNotes = [];
    if (mode === 'brief') {
      // 미암기 위주, 오답 많은 순 5문항
      selectedNotes = prioritizedNotes.filter((n) => n.mastery !== 'mastered').slice(0, 5);
      if (selectedNotes.length === 0) selectedNotes = prioritizedNotes.slice(0, 4);
    } else if (mode === 'allReview') {
      // 미암기 오답 전체 (외웠음 표시된 문제 제외)
      selectedNotes = prioritizedNotes.filter((n) => n.mastery !== 'mastered');
      if (selectedNotes.length === 0) selectedNotes = prioritizedNotes.slice(0, 10);
    } else {
      // 'focus' mode: 외웠음 미표시(unmastered) 문제를 최우선으로 하고, 그중 틀렸음 횟수가 많은 순서대로 최대 10문항 선별 (이미 외운 문제 배제)
      const unmasteredNotes = prioritizedNotes.filter((n) => n.mastery !== 'mastered');
      selectedNotes = unmasteredNotes.slice(0, 10);
      // 만약 미암기 문항이 6개 미만이면 남은 공간을 기존 오답 중에서 채움
      if (selectedNotes.length < 6 && prioritizedNotes.length > selectedNotes.length) {
        const remaining = prioritizedNotes.filter((n) => !selectedNotes.includes(n));
        selectedNotes = selectedNotes.concat(remaining.slice(0, 6 - selectedNotes.length));
      }
      if (selectedNotes.length === 0) selectedNotes = prioritizedNotes.slice(0, 6);
    }
    return selectedNotes;
  }

  // ==================== 2. GOOGLE NOTEBOOKLM PROMPT & SOURCE GENERATOR ====================
  function buildNotebookLmPrompt(exam) {
    if (!exam) return '';
    const cd = global.CertUtils.getCountdownParts(exam.targetDateTime);
    const targetRate = exam.targetPassRate || 90;
    const examName = exam.fullName && exam.fullName !== exam.title
      ? `${exam.title} (${exam.fullName})`
      : exam.title;

    return [
      `한국어 2인 전문가 대담 형식으로 [${examName}] 시험 합격 대비 오답 집중 팟캐스트를 진행해 주세요. (현재 시험일까지 ${cd.dDayLabel})`,
      '',
      '[진행 역할 & 톤]',
      '- 진행자 A(학습 페이스메이커): 응시자 입장에서 헷갈리는 포인트를 짚고 질문을 던지며 흐름을 이끕니다.',
      '- 진행자 B(시니어 자격증 코치): 정답의 근거, 함정 오답과의 결정적 차이, 실전 소거법을 명쾌하게 해설합니다.',
      '',
      '[에피소드 구성 지침]',
      `1. 오프닝(30초): 현재 ${cd.dDayLabel}, 덤프 평균 정답률과 목표 합격선(${targetRate}%)의 차이, 그리고 취약 영역 위험도 랭킹 1~2순위를 먼저 브리핑해 주세요.`,
      `2. 미암기 및 오답 집중 해부: 소스에서 이미 '외웠음'으로 표시된 문제는 제외하거나 최소화하고, 아직 외우지 못한(미암기) 상태이면서 '틀렸음' 횟수(오답 횟수)가 많은 문항들을 최우선으로 집중 깊게 다뤄 주세요. 각 문항마다 [질문 핵심 → 내가 고른 함정 오답이 왜 틀렸는지 → 정답이 맞는 이유 → 한 줄 암기 공식] 순서로 해설해 주세요.`,
      '3. 영문 기술 용어 발음: API, 메서드, Role, 테이블명, 프로퍼티 등 영어 원문 용어는 정확히 영어로 발음하되 개념은 자연스러운 한국어로 풀어 주세요.',
      '4. 마무리 스피드 리콜(1분): 마지막에 핵심 문항 3~5개를 빠르게 질문하고 1초 쉬었다가 정답과 함정 포인트를 복창하며 마무리해 주세요.'
    ].join('\n');
  }

  function buildNotebookLmSource(exam, modeOverride, precomputedAnalysis) {
    if (!exam) return '';
    const mode = modeOverride || studioState.mode || 'focus';
    const modeLabel = getModeLabel(mode);
    const analysis = precomputedAnalysis || analyzeWeaknesses(exam);
    const { stats, rankedDomains, patterns, prioritizedNotes } = analysis;
    const selectedNotes = selectNotesForMode(prioritizedNotes, mode);

    const cd = global.CertUtils.getCountdownParts(exam.targetDateTime);
    const targetRate = exam.targetPassRate || 90;
    const nowText = new Date().toLocaleString('ko-KR');

    const domainMap = {};
    (exam.domains || []).forEach((d, idx) => {
      domainMap[d.id] = { ...d, number: d.number || idx + 1 };
    });

    const lines = [];
    lines.push(`# [${exam.badge || 'CERT'}] ${exam.title} — NotebookLM 심층 취약점 브리핑`);
    lines.push('');
    lines.push(`- **자격증:** ${exam.fullName || exam.title}`);
    lines.push(`- **시험 D-Day:** ${cd.dDayLabel} (${global.CertUtils.formatTargetDateTime(exam.targetDateTime) || exam.targetDateTime || '-'})`);
    lines.push(`- **브리핑 모드:** ${modeLabel}`);
    lines.push(`- **생성 시각:** ${nowText}`);
    lines.push('');

    lines.push('## 1. 현재 성적 및 합격선 진단');
    if (stats.avgDumpPct !== null) {
      const gap = (targetRate - stats.avgDumpPct).toFixed(1);
      const statusTxt =
        stats.avgDumpPct >= targetRate
          ? `목표 합격선(${targetRate}%) 이상 도달 (+${Math.abs(Number(gap)).toFixed(1)}%p 여유)`
          : `목표 합격선(${targetRate}%)까지 ${gap}%p 추가 향상 필요`;
      lines.push(`- **덤프 평균 정답률:** ${stats.avgDumpPct}% (${statusTxt})`);
    } else {
      lines.push(`- **덤프 평균 정답률:** 미기록 (목표 합격선 ${targetRate}%)`);
    }
    lines.push(`- **덤프 진행 현황:** 총 ${stats.totalTestsCount}세트 중 ${stats.recordedTestsCount}세트 응시 (목표 달성 ${stats.passedTestsCount}세트)`);
    lines.push(`- **누적 오답 노트:** 총 ${stats.totalWrongNotes}문항 (🔥 2중 이상 반복 오답 ${stats.doubleWrongCount}건 · 암기 완료 ${stats.masteredCount}건 / 암기율 ${stats.masteryPct}%)`);
    lines.push(`- **이번 브리핑 선별 문항:** ${selectedNotes.length}문항`);
    lines.push('');

    lines.push('## 2. 취약 영역 위험도 랭킹');
    if (rankedDomains.length > 0) {
      lines.push('| 순위 | 영역 | 출제 비중 | 누적 오답 | 미암기 | 2중 오답 | 위험도 | 상태 |');
      lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |');
      rankedDomains.forEach((d, idx) => {
        const sevLabel =
          d.severity === 'critical'
            ? '🔴 집중 보완'
            : d.severity === 'warning'
            ? '🟠 주의'
            : d.severity === 'watch'
            ? '🔵 점검'
            : '🟢 양호';
        lines.push(
          `| ${idx + 1} | 영역 ${d.number}. ${cleanCodeDisplay(d.name)} | ${d.weight}% | ${d.totalNotes}건 | ${d.unmasteredCount}건 | ${d.doubleWrongCount}건 | ${d.riskScore} | ${sevLabel} |`
        );
      });
    } else {
      lines.push('- 등록된 시험 영역 정보가 없습니다.');
    }
    lines.push('');

    lines.push('## 3. 실수 패턴 정밀 진단');
    if (patterns.length > 0) {
      patterns.forEach((p, idx) => {
        lines.push(`${idx + 1}. **${p.title} (${p.count}문항)**`);
        lines.push(`   - 처방: ${p.advice}`);
      });
    } else {
      lines.push('- 아직 누적된 오답 패턴이 충분하지 않습니다. 오답이 쌓이면 함정 보기/복수 선택/명칭 암기 패턴이 자동 분석됩니다.');
    }
    lines.push('');

    lines.push(`## 4. 선택된 핵심 오답 문항 심층 분석 (${selectedNotes.length}문항)`);
    if (selectedNotes.length > 0) {
      selectedNotes.forEach((note, idx) => {
        const dom = domainMap[note.domainId];
        const domLabel = dom ? `영역 ${dom.number}. ${cleanCodeDisplay(dom.name)}` : '핵심 영역';
        const wrongCount = note.wrongCount || 1;
        const priorityTag = wrongCount >= 2 ? `🔥 ${wrongCount}중 오답 (최우선 집중)` : `${wrongCount}회 오답`;
        const masteryTag = note.mastery === 'mastered' ? '암기 완료' : '미암기';

        lines.push(`### 문항 ${idx + 1}. [${domLabel}] ${priorityTag} · ${masteryTag}`);
        lines.push(`- **질문:** ${cleanCodeDisplay(note.question)}`);
        lines.push(`- **정답:** ${cleanCodeDisplay(note.correctAnswer)}`);
        if ((note.myWrongAnswer || '').trim()) {
          lines.push(`- **내가 고른 함정 오답:** ${cleanCodeDisplay(note.myWrongAnswer)}`);
        }
        if ((note.keyPoint || '').trim()) {
          lines.push(`- **핵심 암기 포인트:** ${cleanCodeDisplay(note.keyPoint)}`);
        }
        if ((note.source || '').trim()) {
          lines.push(`- **출처:** ${cleanCodeDisplay(note.source)}`);
        }
        lines.push(`- **오답 횟수:** ${wrongCount}회`);
        lines.push('');
      });
    } else {
      lines.push('- 현재 등록된 오답 문항이 없습니다. 유데미 풀이를 붙여넣거나 오답을 등록하면 맞춤형 딥다이브 소스가 자동 생성됩니다.');
      lines.push('');
    }

    if (selectedNotes.length > 0) {
      lines.push('## 5. 마무리 스피드 리콜 퀴즈용 정답표');
      selectedNotes.slice(0, 6).forEach((note, idx) => {
        const qShort = cleanCodeDisplay(note.question);
        const qPreview = qShort.length > 85 ? `${qShort.slice(0, 82)}...` : qShort;
        const trap = (note.myWrongAnswer || '').trim() ? ` (함정: ${cleanCodeDisplay(note.myWrongAnswer)})` : '';
        lines.push(`${idx + 1}. **Q:** ${qPreview} → **정답:** ${cleanCodeDisplay(note.correctAnswer)}${trap}`);
      });
      lines.push('');
    }

    return lines.join('\n');
  }

  function generateEpisode(exam, modeOverride) {
    const mode = modeOverride || studioState.mode || 'focus';
    const analysis = analyzeWeaknesses(exam);
    const selectedNotes = selectNotesForMode(analysis.prioritizedNotes, mode);
    const cd = global.CertUtils.getCountdownParts(exam.targetDateTime);
    const modeLabel = getModeLabel(mode);
    const notebookPrompt = buildNotebookLmPrompt(exam);
    const notebookSource = buildNotebookLmSource(exam, mode, analysis);

    return {
      examId: exam.id,
      examTitle: exam.title,
      examBadge: exam.badge || 'CERT',
      dDayLabel: cd.dDayLabel,
      mode,
      modeLabel,
      generatedAt: new Date().toISOString(),
      featuredCount: selectedNotes.length,
      analysis,
      selectedNotes,
      notebookPrompt,
      notebookSource
    };
  }

  function ensureFreshEpisode(exam, force) {
    const sig = computeDataSignature(exam);
    if (force || !studioState.episode || studioState.lastDataSignature !== sig) {
      const wasUpdated = Boolean(studioState.lastDataSignature && studioState.lastDataSignature !== sig);
      studioState.episode = generateEpisode(exam, studioState.mode);
      studioState.lastDataSignature = sig;
      studioState.autoUpdatedAt = studioState.episode.generatedAt;
      emit();
      return { episode: studioState.episode, updated: wasUpdated };
    }
    return { episode: studioState.episode, updated: false };
  }

  function setMode(mode) {
    if (!['focus', 'allReview', 'brief'].includes(mode)) return;
    studioState.mode = mode;
    const exam = global.CertStore.getActiveExam();
    ensureFreshEpisode(exam, true);
  }

  function init() {
    // No-op: NotebookLM Studio generates sources on demand without browser TTS voices
  }

  global.CertPodcast = {
    init,
    getState,
    subscribe,
    analyzeWeaknesses,
    buildNotebookLmPrompt,
    buildNotebookLmSource,
    ensureFreshEpisode,
    setMode
  };
})(window);
