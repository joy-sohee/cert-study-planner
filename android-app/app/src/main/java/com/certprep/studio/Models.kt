package com.certprep.studio

import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit

// Exact JSON schema shared 100% with Windows WPF App & GitHub Private Gist (certprep-studio-data.json)
data class AppData(
    val schemaVersion: Int = 1,
    val themeMode: String = "light",
    val activeExamId: String = "exam-servicenow-cad",
    val updatedAt: String = "2026-11-30T00:00:00.000Z",
    val exams: List<ExamData> = listOf(SeedData.createCadExam())
)

data class ExamData(
    val id: String = "",
    val cadPlanVersion: Int = 2,
    val title: String = "",
    val fullName: String = "",
    val badge: String = "CERT",
    val description: String = "",
    val targetDateTime: String = "2026-12-21T10:00:00+09:00",
    val startDate: String = "2026-11-30",
    val endDate: String = "2026-12-21",
    val targetPassRate: Int = 90,
    val mockQuestionCount: Int = 60,
    val mockDurationMin: Int = 90,
    val routinePhase1Label: String = "문제 풀이",
    val routinePhase1Min: Int = 50,
    val routinePhase2Label: String = "오답·이론 암기",
    val routinePhase2Min: Int = 70,
    val roundCount: Int = 3,
    val themeId: String = "servicenow",
    val domains: List<DomainItem> = emptyList(),
    val weekTitles: Map<String, String> = emptyMap(),
    val schedule: List<ScheduleDay> = emptyList(),
    val practiceTests: List<PracticeTest> = emptyList(),
    val wrongNotes: List<WrongNote> = emptyList(),
    val udemyCourses: List<UdemyCourse> = emptyList()
)

data class DomainItem(
    val id: String = "",
    val number: Int = 1,
    val name: String = "",
    val weight: Int = 0
)

data class ScheduleDay(
    val id: String = "",
    val date: String = "",
    val week: Int = 1,
    val hoursLabel: String = "2h",
    val isOffDay: Boolean = false,
    val isExamDay: Boolean = false,
    val offReason: String = "",
    val memo: String = "",
    val tasks: List<StudyTask> = emptyList()
)

data class StudyTask(
    val id: String = "",
    val text: String = "",
    val done: Boolean = false
)

data class PracticeTest(
    val id: String = "",
    val courseGroup: String = "",
    val name: String = "",
    val totalQuestions: Int = 60,
    val rounds: List<Int?> = listOf(null, null, null),
    val note: String = ""
)

data class WrongOption(
    val text: String = "",
    val isCorrect: Boolean = false,
    val wasSelected: Boolean = false,
    val explanation: String = ""
)

data class WrongNote(
    val id: String = "",
    val domainId: String = "",
    val question: String = "",
    val correctAnswer: String = "",
    val myWrongAnswer: String = "",
    val keyPoint: String = "",
    val options: List<WrongOption> = emptyList(),
    val wrongCount: Int = 1,
    val mastery: String = "review",
    val source: String = "",
    val createdAt: String = ""
)

data class UdemyCourse(
    val id: String = "",
    val title: String = "",
    val url: String = ""
)

data class ExamStats(
    val totalTasks: Int,
    val doneTasks: Int,
    val taskProgressPct: Int,
    val avgDumpPct: Double?,
    val recordedTests: Int,
    val totalTests: Int,
    val passedTests: Int,
    val totalWrongNotes: Int,
    val doubleWrongCount: Int,
    val masteredCount: Int,
    val masteryPct: Int,
    val domainCounts: Map<String, Int>,
    val domainDoubleCounts: Map<String, Int>
)

fun computeDDayLabel(targetIso: String): String {
    return try {
        val kst = ZoneId.of("Asia/Seoul")
        val targetDate = OffsetDateTime.parse(targetIso).atZoneSameInstant(kst).toLocalDate()
        val today = LocalDate.now(kst)
        val diff = ChronoUnit.DAYS.between(today, targetDate)
        when {
            diff > 0 -> "D-$diff"
            diff == 0L -> "D-Day"
            else -> "D+${-diff}"
        }
    } catch (_: Exception) {
        "D-Day"
    }
}

fun computeStats(exam: ExamData): ExamStats {
    val totalTasks = exam.schedule.sumOf { it.tasks.size }
    val doneTasks = exam.schedule.sumOf { d -> d.tasks.count { it.done } }
    val taskPct = if (totalTasks > 0) ((doneTasks * 100.0) / totalTasks).toInt() else 0

    val target = if (exam.targetPassRate > 0) exam.targetPassRate else 90
    val latestPcts = mutableListOf<Double>()
    var passed = 0
    exam.practiceTests.forEach { pt ->
        val tq = if (pt.totalQuestions > 0) pt.totalQuestions else 60
        var latest: Double? = null
        var best = 0.0
        pt.rounds.forEach { r ->
            if (r != null) {
                val pct = r * 100.0 / tq
                latest = pct
                if (pct > best) best = pct
            }
        }
        if (latest != null) latestPcts.add(latest!!)
        if (best >= target) passed++
    }

    val avg = if (latestPcts.isNotEmpty()) Math.round(latestPcts.average() * 10.0) / 10.0 else null
    val totalWrong = exam.wrongNotes.size
    val doubleWrong = exam.wrongNotes.count { it.wrongCount >= 2 }
    val mastered = exam.wrongNotes.count { it.mastery == "mastered" }
    val masteryPct = if (totalWrong > 0) ((mastered * 100.0) / totalWrong).toInt() else 0

    val dCounts = exam.domains.associate { it.id to exam.wrongNotes.count { n -> n.domainId == it.id } }
    val dDouble = exam.domains.associate { it.id to exam.wrongNotes.count { n -> n.domainId == it.id && n.wrongCount >= 2 } }

    return ExamStats(
        totalTasks = totalTasks,
        doneTasks = doneTasks,
        taskProgressPct = taskPct,
        avgDumpPct = avg,
        recordedTests = latestPcts.size,
        totalTests = exam.practiceTests.size,
        passedTests = passed,
        totalWrongNotes = totalWrong,
        doubleWrongCount = doubleWrong,
        masteredCount = mastered,
        masteryPct = masteryPct,
        domainCounts = dCounts,
        domainDoubleCounts = dDouble
    )
}

object SeedData {
    fun createCadExam(): ExamData {
        val nowIso = "2026-11-30T09:00:00+09:00"
        val domains = listOf(
            DomainItem("dom-1", 1, "Designing and Creating an Application", 20),
            DomainItem("dom-2", 2, "Application User Interface", 20),
            DomainItem("dom-3", 3, "Security and Restricting Access", 20),
            DomainItem("dom-4", 4, "Application Automation", 20),
            DomainItem("dom-5", 5, "Working with External Data", 10),
            DomainItem("dom-6", 6, "Managing Applications", 10)
        )

        val tests = listOf(
            PracticeTest("pt-a1", "강의 A · CAD 12/2026", "[강의A] Exam 1: Practice Test", 29),
            PracticeTest("pt-a2", "강의 A · CAD 12/2026", "[강의A] Exam 2: Practice Test", 29),
            PracticeTest("pt-a3", "강의 A · CAD 12/2026", "[강의A] Exam 3: Practice Test", 29),
            PracticeTest("pt-a4", "강의 A · CAD 12/2026", "[강의A] Exam 4: Practice Test", 29),
            PracticeTest("pt-a5", "강의 A · CAD 12/2026", "[강의A] Exam 5: Practice Test", 80),
            PracticeTest("pt-a6", "강의 A · CAD 12/2026", "[강의A] Exam 6: Practice Test", 124),
            PracticeTest("pt-b1", "강의 B · 280+ Mock & Zurich", "[강의B] Real Exam 1", 60),
            PracticeTest("pt-b2", "강의 B · 280+ Mock & Zurich", "[강의B] Real Exam 2", 60),
            PracticeTest("pt-b3", "강의 B · 280+ Mock & Zurich", "[강의B] Real Exam 3", 60),
            PracticeTest("pt-b4", "강의 B · 280+ Mock & Zurich", "[강의B] Additional 1 (JAN 2026 Zurich)", 60),
            PracticeTest("pt-b5", "강의 B · 280+ Mock & Zurich", "[강의B] Additional 2 (NOV 2026 Zurich)", 44)
        )

        val schedule = listOf(
            day("2026-12-03", 1, "1~2h", false, false, "", "[강의A] Exam 1 (29문항) 1회독 — 딱 20분 컷으로 가볍게 시작!", "유데미 분석기 붙여넣기 → 자동 영역 분류 & 오답 복습"),
            day("2026-12-04", 1, "2h", false, false, "", "[강의A] Exam 2 (29) + Exam 3 (29) 1회독 (58문항)", "유데미 분석기 반영 & 취약점 팟캐스트 청취"),
            day("2026-12-05", 1, "휴무", true, false, "시댁 일정 — 공부 제외"),
            day("2026-12-06", 1, "3~4h", false, false, "", "[강의A] Exam 4 (29) + Exam 5 (80) 1회독 (109문항)", "[강의B] Real Exam 1 (60문항) 1회독 — 90분 실전 감각"),
            day("2026-12-07", 1, "2h", false, false, "", "[강의B] Real Exam 2 (60문항) 1회독 + 자동 분석", "오답 복습 & 플래시카드 스캔"),
            day("2026-12-08", 1, "2h", false, false, "", "[강의B] Real Exam 3 (60문항) 1회독 + 자동 분석", "취약 영역 팟캐스트 청취"),
            day("2026-12-09", 1, "2h", false, false, "", "[강의A] Exam 6 (124문항) 전반부 60문항 1회독", "오답 정리"),
            day("2026-12-10", 2, "2h", false, false, "", "[강의A] Exam 6 후반부 64문항 1회독 마무리", "[강의B] Additional 2: NOV 2026 Zurich (44문항) 1회독"),
            day("2026-12-11", 2, "휴무", true, false, "친구 일정 — 공부 제외"),
            day("2026-12-12", 2, "3~4h", false, false, "", "[강의B] Additional 1: JAN 2026 Zurich (60문항) 1회독 (★604문항 1회독 완주!)", "[강의A] Exam 1~4 (116문항) 2회독 속도전"),
            day("2026-12-13", 2, "3~4h", false, false, "", "[강의A] Exam 5 (80) + [강의B] Real Exam 1 (60) 2회독", "2중 오답 플래시카드 전체 회독 & 팟캐스트"),
            day("2026-12-14", 2, "2h", false, false, "", "[강의B] Real Exam 2 (60문항) 2회독 + 2중 오답 복습"),
            day("2026-12-15", 2, "2h", false, false, "", "[강의B] Real Exam 3 (60문항) 2회독 + 2중 오답 복습"),
            day("2026-12-16", 2, "2h", false, false, "", "[강의A] Exam 6 (124문항) 2회독 (속도전) + 오답 정리"),
            day("2026-12-17", 3, "2h", false, false, "", "[강의B] Additional 1: JAN 2026 Zurich (60문항) 2회독", "단순 암기 총정리 (Role · API · 프로퍼티 · Zurich)"),
            day("2026-12-18", 3, "2h", false, false, "", "[강의B] Additional 2: NOV 2026 Zurich (44문항) 2회독 (★604문항 2회독 완주!)", "전 세트 정답률 90% 이상 도달 확인"),
            day("2026-12-19", 3, "3~4h", false, false, "", "오전 10:00 맞춰 최종 리허설 ([강의B] 최저점 60문항 90분 엄수)", "최우선 2중·3중 오답 전체 3회독 완전 소거 & 팟캐스트"),
            day("2026-12-20", 3, "2h", false, false, "", "새 문제 금지 — 2중 오답 노트·플래시카드 2회 스캔 + 팟캐스트", "시험 환경·신분증 점검"),
            day("2026-12-21", 3, "D-Day", false, true, "", "08:30~09:20 플래시카드 & 1분 초압축 팟캐스트 워밍업", "10:00~11:30 ServiceNow CAD 시험 응시")
        )

        val notes = emptyList<WrongNote>()

        return ExamData(
            id = "exam-servicenow-cad",
            cadPlanVersion = 3,
            title = "ServiceNow CAD",
            fullName = "ServiceNow Certified Application Developer",
            badge = "CAD",
            description = "12/3 리셋 플랜 · 유데미 11세트(604문항) 2회독 + 2중 오답 3회독",
            targetDateTime = "2026-12-21T10:00:00+09:00",
            startDate = "2026-12-03",
            domains = domains,
            weekTitles = mapOf(
                "1" to "1주차 (12/3~12/9) · 가벼운 스타트 & 1회독 파트 1",
                "2" to "2주차 (12/10~12/16) · 1회독 완주(604문항) & 2회독 진입",
                "3" to "3주차 (12/17~12/21) · 2회독 완성(90%+) & 2중 오답 3회독"
            ),
            schedule = schedule,
            practiceTests = tests,
            wrongNotes = notes,
            udemyCourses = listOf(
                UdemyCourse("udemy-cad-1", "Pass ServiceNow CAD 12/2026 (320문항)", "https://www.udemy.com/course-dashboard-redirect/?course_id=5473998"),
                UdemyCourse("udemy-cad-2", "Pass ServiceNow CAD 2026 | 280+ Mock & Zurich (284문항)", "https://www.udemy.com/course-dashboard-redirect/?course_id=5678586")
            )
        )
    }

    private fun day(date: String, week: Int, hours: String, off: Boolean, exam: Boolean, offReason: String, vararg tasks: String): ScheduleDay {
        return ScheduleDay(
            id = "day-$date",
            date = date,
            week = week,
            hoursLabel = hours,
            isOffDay = off,
            isExamDay = exam,
            offReason = offReason,
            tasks = tasks.mapIndexed { i, t -> StudyTask("t-${date.replace("-", "")}-${i + 1}", t, false) }
        )
    }
}

fun nowIsoUtc(): String = Instant.now().toString()
