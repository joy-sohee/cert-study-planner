// js/store.js
// Multi-certification persistent state store with localStorage + JSON Backup/Import

(function (global) {
  'use strict';

  const STORAGE_KEY = 'certprep_studio_state_v1';
  const listeners = new Set();
  let state = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.exams) && parsed.exams.length > 0) {
          if (!parsed.exams.some((e) => e.id === parsed.activeExamId)) {
            parsed.activeExamId = parsed.exams[0].id;
          }
          // Migrate ServiceNow CAD to the real 11-set (604q) x 3-round Udemy plan while preserving ALL wrongNotes!
          const cad = parsed.exams.find((e) => e.id === 'exam-servicenow-cad');
          if (cad) {
            const freshCad = global.CertSeed.createCadSeedExam();
            if (!Array.isArray(cad.udemyCourses) || cad.udemyCourses.length === 0) {
              cad.udemyCourses = freshCad.udemyCourses;
            }
            if ((cad.cadPlanVersion || 1) < 3) {
              cad.cadPlanVersion = 3;
              cad.startDate = freshCad.startDate;
              cad.description = freshCad.description;
              cad.udemyCourses = freshCad.udemyCourses;
              if (!cad.practiceTests || cad.practiceTests.length < 11) {
                cad.practiceTests = freshCad.practiceTests;
              }
              cad.weekTitles = freshCad.weekTitles;
              cad.schedule = freshCad.schedule;
              if (Array.isArray(cad.wrongNotes)) {
                cad.wrongNotes = cad.wrongNotes.filter((n) => n.source !== '기본 필수 암기');
              }
              saveState(parsed);
            }
          }
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load state from localStorage, using seed data:', e);
    }
    const seed = global.CertSeed.createInitialAppData();
    seed.updatedAt = '2026-11-30T00:00:00.000Z';
    saveState(seed);
    return seed;
  }

  function saveState(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }

  function notify(fromRemote) {
    if (!fromRemote) {
      state.updatedAt = new Date().toISOString();
    }
    saveState(state);
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (e) {
        console.error('Store listener error:', e);
      }
    });
    if (!fromRemote && global.CertCloudSync) {
      global.CertCloudSync.scheduleAutoPush();
    }
  }

  function applyRemoteState(remoteState) {
    if (!remoteState || !Array.isArray(remoteState.exams) || remoteState.exams.length === 0) return;
    const prevTheme = state ? state.themeMode : 'light';
    state = {
      schemaVersion: 1,
      themeMode: remoteState.themeMode || prevTheme || 'light',
      activeExamId: remoteState.exams.some((e) => e.id === remoteState.activeExamId)
        ? remoteState.activeExamId
        : remoteState.exams[0].id,
      updatedAt: remoteState.updatedAt || new Date().toISOString(),
      exams: remoteState.exams
    };
    notify(true);
    if (global.CertTimer) {
      global.CertTimer.syncFromExam(getActiveExam(), false);
    }
  }

  function init() {
    state = loadState();
    return state;
  }

  function getState() {
    if (!state) init();
    return state;
  }

  function getActiveExam() {
    const s = getState();
    return s.exams.find((e) => e.id === s.activeExamId) || s.exams[0];
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Theme Mode
  function toggleThemeMode() {
    const s = getState();
    s.themeMode = s.themeMode === 'dark' ? 'light' : 'dark';
    notify();
  }

  // Exam Management
  function setActiveExam(examId) {
    const s = getState();
    if (s.exams.some((e) => e.id === examId)) {
      s.activeExamId = examId;
      notify();
    }
  }

  function addExam(examData) {
    const s = getState();
    s.exams.push(examData);
    s.activeExamId = examData.id;
    notify();
  }

  function updateExam(examId, updater) {
    const s = getState();
    const idx = s.exams.findIndex((e) => e.id === examId);
    if (idx === -1) return;
    if (typeof updater === 'function') {
      updater(s.exams[idx]);
    } else {
      s.exams[idx] = { ...s.exams[idx], ...updater };
    }
    notify();
  }

  function deleteExam(examId) {
    const s = getState();
    if (s.exams.length <= 1) return false;
    s.exams = s.exams.filter((e) => e.id !== examId);
    if (s.activeExamId === examId) {
      s.activeExamId = s.exams[0].id;
    }
    notify();
    return true;
  }

  function updateActiveExam(updater) {
    const exam = getActiveExam();
    if (!exam) return;
    updater(exam);
    notify();
  }

  // Schedule Actions
  function toggleTask(dayId, taskId) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day) return;
      const task = day.tasks.find((t) => t.id === taskId);
      if (task) task.done = !task.done;
    });
  }

  function toggleAllDayTasks(dayId) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day || !day.tasks.length) return;
      const allDone = day.tasks.every((t) => t.done);
      day.tasks.forEach((t) => {
        t.done = !allDone;
      });
    });
  }

  function addTaskToDay(dayId, text) {
    const trimmed = (text || '').trim();
    if (!trimmed) return;
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day) return;
      day.tasks.push({ id: global.CertUtils.generateId('t'), text: trimmed, done: false });
    });
  }

  function deleteTaskFromDay(dayId, taskId) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (!day) return;
      day.tasks = day.tasks.filter((t) => t.id !== taskId);
    });
  }

  function updateDayMemo(dayId, memo) {
    updateActiveExam((exam) => {
      const day = exam.schedule.find((d) => d.id === dayId);
      if (day) day.memo = memo;
    });
  }

  function upsertScheduleDay(dayPayload) {
    updateActiveExam((exam) => {
      const idx = exam.schedule.findIndex((d) => d.id === dayPayload.id);
      if (idx >= 0) {
        exam.schedule[idx] = { ...exam.schedule[idx], ...dayPayload };
      } else {
        exam.schedule.push(dayPayload);
      }
      exam.schedule.sort((a, b) => a.date.localeCompare(b.date));
      if (!exam.weekTitles) exam.weekTitles = {};
      if (!exam.weekTitles[dayPayload.week]) {
        exam.weekTitles[dayPayload.week] = `${dayPayload.week}주차 학습 플랜`;
      }
    });
  }

  function deleteScheduleDay(dayId) {
    updateActiveExam((exam) => {
      exam.schedule = exam.schedule.filter((d) => d.id !== dayId);
    });
  }

  // Practice Tests (Dumps) Actions
  function updatePracticeScore(testId, roundIdx, scoreValue) {
    updateActiveExam((exam) => {
      const test = exam.practiceTests.find((t) => t.id === testId);
      if (!test) return;
      while (test.rounds.length <= roundIdx) test.rounds.push(null);
      if (scoreValue === '' || scoreValue === null || isNaN(Number(scoreValue))) {
        test.rounds[roundIdx] = null;
      } else {
        const clamped = Math.max(0, Math.min(test.totalQuestions || exam.mockQuestionCount || 60, Math.round(Number(scoreValue))));
        test.rounds[roundIdx] = clamped;
      }
    });
  }

  function updatePracticeNote(testId, note) {
    updateActiveExam((exam) => {
      const test = exam.practiceTests.find((t) => t.id === testId);
      if (test) test.note = note;
    });
  }

  function addPracticeTest(name, totalQuestions) {
    updateActiveExam((exam) => {
      const nextNum = exam.practiceTests.length + 1;
      const rounds = Array.from({ length: exam.roundCount || 3 }, () => null);
      exam.practiceTests.push({
        id: global.CertUtils.generateId('pt'),
        name: (name || '').trim() || `실전 테스트 ${nextNum}회차`,
        totalQuestions: Number(totalQuestions) || exam.mockQuestionCount || 60,
        rounds,
        note: ''
      });
    });
  }

  function deletePracticeTest(testId) {
    updateActiveExam((exam) => {
      exam.practiceTests = exam.practiceTests.filter((t) => t.id !== testId);
    });
  }

  function addPracticeRound() {
    updateActiveExam((exam) => {
      exam.roundCount = (exam.roundCount || 3) + 1;
      exam.practiceTests.forEach((t) => {
        while (t.rounds.length < exam.roundCount) t.rounds.push(null);
      });
    });
  }

  // Wrong Notes & Flashcards Actions
  function upsertWrongNote(noteData) {
    updateActiveExam((exam) => {
      const idx = exam.wrongNotes.findIndex((n) => n.id === noteData.id);
      if (idx >= 0) {
        exam.wrongNotes[idx] = { ...exam.wrongNotes[idx], ...noteData };
      } else {
        exam.wrongNotes.unshift({
          id: global.CertUtils.generateId('wn'),
          domainId: noteData.domainId || (exam.domains[0] ? exam.domains[0].id : ''),
          question: noteData.question || '',
          correctAnswer: noteData.correctAnswer || '',
          myWrongAnswer: noteData.myWrongAnswer || '',
          keyPoint: noteData.keyPoint || '',
          options: Array.isArray(noteData.options) ? noteData.options : [],
          wrongCount: Math.max(1, Number(noteData.wrongCount) || 1),
          mastery: noteData.mastery || 'review',
          source: noteData.source || '',
          createdAt: new Date().toISOString()
        });
      }
    });
  }

  function applyUdemyImport(payload) {
    const result = { added: 0, incremented: 0, promotedDouble: 0, dumpRecorded: false };
    updateActiveExam((exam) => {
      // 1. Record score into Dump Tracker if enabled
      if (payload.recordDump && payload.totalQuestions > 0) {
        const roundIdx = Math.max(0, Number(payload.roundIdx) || 0);
        if (roundIdx + 1 > (exam.roundCount || 3)) {
          exam.roundCount = roundIdx + 1;
          exam.practiceTests.forEach((t) => {
            while (t.rounds.length < exam.roundCount) t.rounds.push(null);
          });
        }
        let targetTest = null;
        if (payload.testId === '__new__') {
          const nextNum = exam.practiceTests.length + 1;
          const rounds = Array.from({ length: exam.roundCount || 3 }, () => null);
          targetTest = {
            id: global.CertUtils.generateId('pt'),
            name: payload.sourceTag || `실전 테스트 ${nextNum}회차`,
            totalQuestions: payload.totalQuestions,
            rounds,
            note: ''
          };
          exam.practiceTests.push(targetTest);
        } else {
          targetTest = exam.practiceTests.find((t) => t.id === payload.testId);
        }
        if (targetTest) {
          // If the pasted set is a subset or matches test length, update totalQuestions if test has no scores yet
          const hasAnyScore = (targetTest.rounds || []).some((v) => v !== null && v !== undefined);
          if (!hasAnyScore && payload.totalQuestions > 0) {
            targetTest.totalQuestions = payload.totalQuestions;
          }
          while (targetTest.rounds.length <= roundIdx) targetTest.rounds.push(null);
          targetTest.rounds[roundIdx] = Math.min(targetTest.totalQuestions, payload.correctCount);
          if (payload.weakSummary) {
            targetTest.note = payload.weakSummary;
          }
          result.dumpRecorded = true;
        }
      }

      // 2. Import / Merge selected wrong notes
      (payload.items || []).forEach((item) => {
        if (!item.includeInImport) return;
        if (item.mergeWithExisting && item.matchedNoteId) {
          const existing = exam.wrongNotes.find((n) => n.id === item.matchedNoteId);
          if (existing) {
            const prev = existing.wrongCount || 1;
            existing.wrongCount = prev + 1;
            existing.mastery = 'review';
            if (item.formattedWrong && !existing.myWrongAnswer) {
              existing.myWrongAnswer = item.formattedWrong;
            }
            if ((!Array.isArray(existing.options) || existing.options.length === 0) && Array.isArray(item.options) && item.options.length > 0) {
              existing.options = item.options.map((o) => ({ ...o }));
            }
            if (payload.sourceTag && !(existing.source || '').includes(payload.sourceTag)) {
              existing.source = existing.source ? `${existing.source}, ${payload.sourceTag}` : payload.sourceTag;
            }
            result.incremented++;
            if (prev === 1 && existing.wrongCount >= 2) result.promotedDouble++;
            return;
          }
        }

        exam.wrongNotes.unshift({
          id: global.CertUtils.generateId('wn'),
          domainId: item.domainId || (exam.domains[0] ? exam.domains[0].id : ''),
          question: item.question,
          correctAnswer: item.formattedCorrect,
          myWrongAnswer: item.formattedWrong || '',
          keyPoint: item.keyPoint || '',
          options: Array.isArray(item.options) ? item.options.map((o) => ({ ...o })) : [],
          wrongCount: 1,
          mastery: 'review',
          source: payload.sourceTag || 'Udemy',
          createdAt: new Date().toISOString()
        });
        result.added++;
      });
    });
    return result;
  }

  function deleteWrongNote(noteId) {
    updateActiveExam((exam) => {
      exam.wrongNotes = exam.wrongNotes.filter((n) => n.id !== noteId);
    });
  }

  function adjustWrongCount(noteId, delta) {
    updateActiveExam((exam) => {
      const note = exam.wrongNotes.find((n) => n.id === noteId);
      if (!note) return;
      note.wrongCount = Math.max(1, (note.wrongCount || 1) + delta);
      if (delta > 0) {
        note.mastery = 'review';
      }
    });
  }

  function setNoteMastery(noteId, mastery) {
    updateActiveExam((exam) => {
      const note = exam.wrongNotes.find((n) => n.id === noteId);
      if (note) note.mastery = mastery;
    });
  }

  function resetAllMastery() {
    updateActiveExam((exam) => {
      exam.wrongNotes.forEach((n) => {
        n.mastery = 'review';
      });
    });
  }

  // Statistics Helpers
  function computeExamStats(exam) {
    const totalTasks = exam.schedule.reduce((acc, d) => acc + (d.tasks ? d.tasks.length : 0), 0);
    const doneTasks = exam.schedule.reduce(
      (acc, d) => acc + (d.tasks ? d.tasks.filter((t) => t.done).length : 0),
      0
    );
    const taskProgressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    // Practice test averages
    const allScoresPct = [];
    const latestScoresPct = [];
    let passedTestsCount = 0;
    const targetRate = exam.targetPassRate || 90;

    exam.practiceTests.forEach((pt) => {
      const totalQ = pt.totalQuestions || exam.mockQuestionCount || 60;
      let latest = null;
      let maxPct = 0;
      (pt.rounds || []).forEach((score) => {
        if (score !== null && score !== undefined && !isNaN(score)) {
          const pct = (score / totalQ) * 100;
          allScoresPct.push(pct);
          latest = pct;
          if (pct > maxPct) maxPct = pct;
        }
      });
      if (latest !== null) latestScoresPct.push(latest);
      if (maxPct >= targetRate) passedTestsCount++;
    });

    const avgDumpPct =
      latestScoresPct.length > 0
        ? Math.round((latestScoresPct.reduce((a, b) => a + b, 0) / latestScoresPct.length) * 10) / 10
        : null;

    const totalWrongNotes = exam.wrongNotes.length;
    const doubleWrongCount = exam.wrongNotes.filter((n) => (n.wrongCount || 1) >= 2).length;
    const masteredCount = exam.wrongNotes.filter((n) => n.mastery === 'mastered').length;
    const masteryPct = totalWrongNotes > 0 ? Math.round((masteredCount / totalWrongNotes) * 100) : 0;

    const domainCounts = {};
    const domainDoubleCounts = {};
    exam.domains.forEach((d) => {
      domainCounts[d.id] = 0;
      domainDoubleCounts[d.id] = 0;
    });
    exam.wrongNotes.forEach((n) => {
      if (domainCounts[n.domainId] !== undefined) {
        domainCounts[n.domainId]++;
        if ((n.wrongCount || 1) >= 2) domainDoubleCounts[n.domainId]++;
      }
    });

    return {
      totalTasks,
      doneTasks,
      taskProgressPct,
      avgDumpPct,
      recordedTestsCount: latestScoresPct.length,
      totalTestsCount: exam.practiceTests.length,
      passedTestsCount,
      totalWrongNotes,
      doubleWrongCount,
      masteredCount,
      masteryPct,
      domainCounts,
      domainDoubleCounts
    };
  }

  // Backup & Import
  function exportAllJson() {
    return JSON.stringify(getState(), null, 2);
  }

  function exportActiveExamJson() {
    return JSON.stringify({ type: 'single_exam', schemaVersion: 1, exam: getActiveExam() }, null, 2);
  }

  function importJson(jsonText, mode) {
    const parsed = JSON.parse(jsonText);
    if (parsed && parsed.type === 'single_exam' && parsed.exam && parsed.exam.title) {
      const s = getState();
      const importedExam = { ...parsed.exam };
      // Ensure unique ID if merging
      if (s.exams.some((e) => e.id === importedExam.id)) {
        if (mode === 'replace_same') {
          s.exams = s.exams.map((e) => (e.id === importedExam.id ? importedExam : e));
        } else {
          importedExam.id = global.CertUtils.generateId('exam');
          importedExam.title = `${importedExam.title} (가져옴)`;
          s.exams.push(importedExam);
        }
      } else {
        s.exams.push(importedExam);
      }
      s.activeExamId = importedExam.id;
      notify();
      return { ok: true, message: `'${importedExam.title}' 자격증 데이터를 가져왔습니다.` };
    }

    if (parsed && Array.isArray(parsed.exams) && parsed.exams.length > 0) {
      state = {
        schemaVersion: 1,
        themeMode: parsed.themeMode || state.themeMode || 'light',
        activeExamId: parsed.activeExamId || parsed.exams[0].id,
        exams: parsed.exams
      };
      notify();
      return { ok: true, message: `전체 백업(${parsed.exams.length}개 자격증)을 복원했습니다.` };
    }

    throw new Error('올바른 스터디 플래너 JSON 백업 파일 형식이 아닙니다.');
  }

  function restoreCadSeedExam() {
    const s = getState();
    const freshCad = global.CertSeed.createCadSeedExam();
    const existingIdx = s.exams.findIndex((e) => e.id === freshCad.id);
    if (existingIdx >= 0) {
      s.exams[existingIdx] = freshCad;
    } else {
      s.exams.unshift(freshCad);
    }
    s.activeExamId = freshCad.id;
    notify();
  }

  global.CertStore = {
    init,
    getState,
    getActiveExam,
    subscribe,
    toggleThemeMode,
    setActiveExam,
    addExam,
    updateExam,
    deleteExam,
    updateActiveExam,
    toggleTask,
    toggleAllDayTasks,
    addTaskToDay,
    deleteTaskFromDay,
    updateDayMemo,
    upsertScheduleDay,
    deleteScheduleDay,
    updatePracticeScore,
    updatePracticeNote,
    addPracticeTest,
    deletePracticeTest,
    addPracticeRound,
    upsertWrongNote,
    applyUdemyImport,
    deleteWrongNote,
    adjustWrongCount,
    setNoteMastery,
    resetAllMastery,
    computeExamStats,
    exportAllJson,
    exportActiveExamJson,
    importJson,
    restoreCadSeedExam,
    applyRemoteState
  };
})(window);
