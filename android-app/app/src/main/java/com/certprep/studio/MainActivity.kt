@file:OptIn(ExperimentalMaterial3Api::class)

package com.certprep.studio

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.util.UUID

class MainActivity : ComponentActivity() {
    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            AlarmReceiver.scheduleDailyAlarms(this)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                AlarmReceiver.scheduleDailyAlarms(this)
            }
        } else {
            AlarmReceiver.scheduleDailyAlarms(this)
        }

        val repo = CertRepository(this)
        setContent {
            MaterialTheme {
                CertPrepAndroidApp(repo)
            }
        }
    }
}

@Composable
fun CertPrepAndroidApp(repo: CertRepository) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()

    var appData by remember { mutableStateOf(repo.loadLocal()) }
    var activeTab by remember { mutableIntStateOf(0) }
    var syncStatus by remember { mutableStateOf(if (repo.isSyncEnabled()) "연결됨 ✓" else "미연결") }

    // Bottom sheets visibility
    var showUdemySheet by remember { mutableStateOf(false) }
    var showSyncSheet by remember { mutableStateOf(false) }
    var showAlarmSheet by remember { mutableStateOf(false) }
    var showAddNoteSheet by remember { mutableStateOf(false) }
    var showExamSheet by remember { mutableStateOf(false) }

    // NotebookLM Podcast Studio mode
    var podcastMode by remember { mutableStateOf("focus") }

    // Auto-sync on startup if connected
    LaunchedEffect(Unit) {
        if (repo.isSyncEnabled()) {
            try {
                syncStatus = "동기화 중..."
                val (msg, updated) = repo.syncNow(appData)
                appData = updated
                syncStatus = msg
            } catch (_: Exception) {
                syncStatus = "오프라인"
            }
        }
    }

    val isDark = appData.themeMode == "dark"
    val palette = appPalette(isDark)
    val activeExam = appData.exams.firstOrNull { it.id == appData.activeExamId } ?: appData.exams.first()
    val stats = remember(activeExam) { computeStats(activeExam) }

    fun updateActiveExam(transform: (ExamData) -> ExamData) {
        val nextExams = appData.exams.map { if (it.id == activeExam.id) transform(it) else it }
        val saved = repo.saveLocal(appData.copy(exams = nextExams), stampTime = true)
        appData = saved
        scope.launch { repo.pushIfConnected(saved) }
    }

    val navItems = listOf(
        Pair("🏠", "홈"),
        Pair("📅", "일정"),
        Pair("📊", "덤프"),
        Pair("🔥", "오답"),
        Pair("🃏", "카드"),
        Pair("🎙️", "팟캐스트")
    )

    Scaffold(
        containerColor = palette.bg,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = NavyPrimary, titleContentColor = Color.White),
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.clickable { showExamSheet = true }
                    ) {
                        PillTag(activeExam.badge, DuoGreen, NavyPrimary)
                        Spacer(Modifier.width(8.dp))
                        Text(activeExam.title, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = Color.White)
                        Text(" ▾", fontSize = 14.sp, color = Color(0xFFB8D4E3))
                    }
                },
                actions = {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), modifier = Modifier.padding(end = 8.dp)) {
                        TopIconPill("🔔") { showAlarmSheet = true }
                        TopIconPill(if (repo.isSyncEnabled()) "☁️" else "☁️") { showSyncSheet = true }
                        TopIconPill(if (isDark) "☀️" else "🌙") {
                            val nextMode = if (isDark) "light" else "dark"
                            val saved = repo.saveLocal(appData.copy(themeMode = nextMode), stampTime = true)
                            appData = saved
                        }
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = palette.card) {
                navItems.forEachIndexed { idx, (emoji, label) ->
                    NavigationBarItem(
                        selected = activeTab == idx,
                        onClick = { activeTab = idx },
                        icon = { Text(emoji, fontSize = 18.sp) },
                        label = { Text(label, fontSize = 10.sp, fontWeight = if (activeTab == idx) FontWeight.ExtraBold else FontWeight.Medium) }
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(innerPadding).background(palette.bg)) {
            when (activeTab) {
                0 -> HomeScreen(
                    exam = activeExam,
                    stats = stats,
                    palette = palette,
                    onToggleTask = { dayId, taskId ->
                        updateActiveExam { ex ->
                            ex.copy(schedule = ex.schedule.map { d ->
                                if (d.id == dayId) d.copy(tasks = d.tasks.map { t -> if (t.id == taskId) t.copy(done = !t.done) else t }) else d
                            })
                        }
                    },
                    onOpenUdemy = { showUdemySheet = true },
                    onGoTab = { activeTab = it }
                )

                1 -> ScheduleScreen(
                    exam = activeExam,
                    palette = palette,
                    onToggleTask = { dayId, taskId ->
                        updateActiveExam { ex ->
                            ex.copy(schedule = ex.schedule.map { d ->
                                if (d.id == dayId) d.copy(tasks = d.tasks.map { t -> if (t.id == taskId) t.copy(done = !t.done) else t }) else d
                            })
                        }
                    }
                )

                2 -> DumpsScreen(
                    exam = activeExam,
                    palette = palette,
                    onUpdateScore = { testId, rIdx, score ->
                        updateActiveExam { ex ->
                            ex.copy(practiceTests = ex.practiceTests.map { pt ->
                                if (pt.id == testId) {
                                    val mutable = pt.rounds.toMutableList()
                                    while (mutable.size <= rIdx) mutable.add(null)
                                    mutable[rIdx] = score
                                    pt.copy(rounds = mutable)
                                } else pt
                            })
                        }
                    },
                    onOpenUdemy = { showUdemySheet = true }
                )

                3 -> WrongNotesScreen(
                    exam = activeExam,
                    palette = palette,
                    onAdjustCount = { noteId, delta ->
                        updateActiveExam { ex ->
                            ex.copy(wrongNotes = ex.wrongNotes.map { n ->
                                if (n.id == noteId) n.copy(wrongCount = (n.wrongCount + delta).coerceAtLeast(1), mastery = if (delta > 0) "review" else n.mastery) else n
                            })
                        }
                    },
                    onToggleMastery = { noteId ->
                        updateActiveExam { ex ->
                            ex.copy(wrongNotes = ex.wrongNotes.map { n ->
                                if (n.id == noteId) n.copy(mastery = if (n.mastery == "mastered") "review" else "mastered") else n
                            })
                        }
                    },
                    onDeleteNote = { noteId ->
                        updateActiveExam { ex -> ex.copy(wrongNotes = ex.wrongNotes.filterNot { it.id == noteId }) }
                    },
                    onOpenAddNote = { showAddNoteSheet = true },
                    onOpenUdemy = { showUdemySheet = true }
                )

                4 -> FlashcardsScreen(
                    exam = activeExam,
                    palette = palette,
                    onMarkMastered = { id ->
                        updateActiveExam { ex -> ex.copy(wrongNotes = ex.wrongNotes.map { if (it.id == id) it.copy(mastery = "mastered") else it }) }
                    },
                    onMarkAgain = { id ->
                        updateActiveExam { ex -> ex.copy(wrongNotes = ex.wrongNotes.map { if (it.id == id) it.copy(mastery = "review") else it }) }
                    },
                    onMarkWrongPlus = { id ->
                        updateActiveExam { ex -> ex.copy(wrongNotes = ex.wrongNotes.map { if (it.id == id) it.copy(wrongCount = it.wrongCount + 1, mastery = "review") else it }) }
                    },
                    onResetAll = {
                        updateActiveExam { ex -> ex.copy(wrongNotes = ex.wrongNotes.map { it.copy(mastery = "review") }) }
                    }
                )

                5 -> PodcastScreen(
                    exam = activeExam,
                    stats = stats,
                    palette = palette,
                    podcastMode = podcastMode,
                    onChangeMode = { podcastMode = it }
                )
            }
        }
    }

    // Bottom Sheets
    if (showUdemySheet) {
        UdemyImportSheet(
            exam = activeExam,
            palette = palette,
            onDismiss = { showUdemySheet = false },
            onApply = { res ->
                updateActiveExam { ex ->
                    val updatedTests = ex.practiceTests.map { pt ->
                        if (pt.id == res.suggestedTestId) {
                            val r = pt.rounds.toMutableList()
                            while (r.size <= res.suggestedRoundIdx) r.add(null)
                            r[res.suggestedRoundIdx] = res.correctCount.coerceAtMost(pt.totalQuestions)
                            pt.copy(rounds = r)
                        } else pt
                    }
                    val notesMutable = ex.wrongNotes.toMutableList()
                    res.items.filter { !it.isCorrect }.forEach { it ->
                        val existingIdx = notesMutable.indexOfFirst { n -> n.id == it.matchedNoteId }
                        if (existingIdx >= 0) {
                            val old = notesMutable[existingIdx]
                            val oldOpts = (old.options as List<WrongOption>?) ?: emptyList()
                            val nextOpts = if (oldOpts.isEmpty() && it.options.isNotEmpty()) it.options else oldOpts
                            notesMutable[existingIdx] = old.copy(wrongCount = old.wrongCount + 1, mastery = "review", options = nextOpts)
                        } else {
                            notesMutable.add(
                                0,
                                WrongNote(
                                    id = "wn-${UUID.randomUUID().toString().take(8)}",
                                    domainId = it.domainId,
                                    question = it.question,
                                    correctAnswer = it.correctAnswer,
                                    myWrongAnswer = it.wrongAnswer,
                                    keyPoint = it.keyPoint,
                                    options = it.options,
                                    wrongCount = 1,
                                    mastery = "review",
                                    source = "Udemy 분석",
                                    createdAt = nowIsoUtc()
                                )
                            )
                        }
                    }
                    ex.copy(practiceTests = updatedTests, wrongNotes = notesMutable)
                }
                Toast.makeText(ctx, "✅ 덤프 기록 + 오답 정리 + 팟캐스트 자동 업데이트 완료!", Toast.LENGTH_LONG).show()
            }
        )
    }

    if (showSyncSheet) {
        GitHubSyncSheet(
            repo = repo,
            palette = palette,
            syncStatus = syncStatus,
            onDismiss = { showSyncSheet = false },
            onConnect = { token ->
                scope.launch {
                    try {
                        syncStatus = "연결 중..."
                        val (msg, updated) = repo.connectGitHub(token, appData)
                        appData = updated
                        syncStatus = msg
                        Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()
                        showSyncSheet = false
                    } catch (e: Exception) {
                        syncStatus = "오류: ${e.message}"
                        Toast.makeText(ctx, e.message ?: "연결 실패", Toast.LENGTH_LONG).show()
                    }
                }
            },
            onSyncNow = {
                scope.launch {
                    try {
                        syncStatus = "동기화 중..."
                        val (msg, updated) = repo.syncNow(appData)
                        appData = updated
                        syncStatus = msg
                        Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show()
                    } catch (e: Exception) {
                        syncStatus = "오류"
                    }
                }
            },
            onDisconnect = {
                repo.disconnectGitHub()
                syncStatus = "미연결"
            }
        )
    }

    if (showAlarmSheet) {
        AlarmSettingsSheet(repo = repo, palette = palette, onDismiss = { showAlarmSheet = false })
    }

    if (showAddNoteSheet) {
        AddNoteSheet(
            exam = activeExam,
            palette = palette,
            onDismiss = { showAddNoteSheet = false },
            onSave = { note -> updateActiveExam { ex -> ex.copy(wrongNotes = listOf(note) + ex.wrongNotes) } }
        )
    }

    if (showExamSheet) {
        ExamSwitcherSheet(
            appData = appData,
            palette = palette,
            onDismiss = { showExamSheet = false },
            onSelectExam = { id ->
                val saved = repo.saveLocal(appData.copy(activeExamId = id), stampTime = true)
                appData = saved
            },
            onAddExam = { title, badge ->
                val ne = ExamData(
                    id = "exam-${UUID.randomUUID().toString().take(8)}",
                    title = title,
                    fullName = title,
                    badge = badge,
                    description = "개인 맞춤형 자격증 합격 플랜",
                    targetDateTime = "${LocalDate.now().plusDays(30)}T10:00:00+09:00",
                    domains = listOf(
                        DomainItem("d1", 1, "Domain 1 · 핵심 개념", 50),
                        DomainItem("d2", 2, "Domain 2 · 실전 응용", 50)
                    ),
                    practiceTests = listOf(PracticeTest("pt1", "", "실전 테스트 1회차", 60))
                )
                val saved = repo.saveLocal(appData.copy(activeExamId = ne.id, exams = appData.exams + ne), stampTime = true)
                appData = saved
                scope.launch { repo.pushIfConnected(saved) }
            }
        )
    }
}

@Composable
private fun TopIconPill(emoji: String, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = Color(0x26FFFFFF),
        modifier = Modifier.clickable { onClick() }
    ) {
        Text(emoji, fontSize = 15.sp, modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp))
    }
}
