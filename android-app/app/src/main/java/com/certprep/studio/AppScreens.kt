@file:OptIn(ExperimentalMaterial3Api::class)

package com.certprep.studio

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID
import kotlin.math.roundToInt

// Toss + Duolingo + ServiceNow Color Tokens
val NavyPrimary = Color(0xFF032D42)
val NavyLight = Color(0xFF0A4766)
val DuoGreen = Color(0xFF58CC02)
val DuoGreenEdge = Color(0xFF46A302)
val Emerald = Color(0xFF10B981)
val EmeraldSoft = Color(0xFFE8FBF3)
val Coral = Color(0xFFFF4B4B)
val CoralSoft = Color(0xFFFFF0F0)
val Amber = Color(0xFFFF9600)
val AmberSoft = Color(0xFFFFF7E6)
val Sky = Color(0xFF1CB0F6)
val SkySoft = Color(0xFFEAF7FF)

data class AppPalette(
    val bg: Color,
    val card: Color,
    val cardAlt: Color,
    val text: Color,
    val textSub: Color,
    val border: Color
)

fun appPalette(isDark: Boolean) = if (isDark) {
    AppPalette(Color(0xFF0B141E), Color(0xFF132230), Color(0xFF1A2E40), Color(0xFFF2F6FA), Color(0xFFA2B8CC), Color(0xFF233C52))
} else {
    AppPalette(Color(0xFFF2F4F8), Color(0xFFFFFFFF), Color(0xFFF7F9FC), Color(0xFF191F28), Color(0xFF6B7684), Color(0xFFE5E8EB))
}

// Duolingo-style Chunky Tactile Button with Haptics
@Composable
fun DuoButton(
    text: String,
    fill: Color,
    edge: Color,
    textColor: Color = Color.White,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(edge)
            .clickable {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                onClick()
            }
            .padding(bottom = 4.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(15.dp))
                .background(fill)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(text = text, color = textColor, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
fun TossCard(
    palette: AppPalette,
    modifier: Modifier = Modifier,
    borderColor: Color = palette.border,
    bg: Color = palette.card,
    onClick: (() -> Unit)? = null,
    content: @Composable () -> Unit
) {
    Card(
        modifier = modifier
            .fillMaxWidth()
            .let { if (onClick != null) it.clickable { onClick() } else it },
        shape = RoundedCornerShape(22.dp),
        colors = CardDefaults.cardColors(containerColor = bg),
        border = BorderStroke(1.dp, borderColor),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Box(modifier = Modifier.padding(18.dp)) { content() }
    }
}

@Composable
fun PillTag(text: String, bg: Color, fg: Color) {
    Surface(shape = RoundedCornerShape(999.dp), color = bg) {
        Text(
            text = text,
            color = fg,
            fontSize = 11.5.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
        )
    }
}

// ==================== 1. HOME SCREEN ====================
@Composable
fun HomeScreen(
    exam: ExamData,
    stats: ExamStats,
    palette: AppPalette,
    onToggleTask: (String, String) -> Unit,
    onOpenUdemy: () -> Unit,
    onGoTab: (Int) -> Unit
) {
    val ctx = LocalContext.current
    val haptic = LocalHapticFeedback.current
    val todayStr = remember { LocalDate.now(ZoneId.of("Asia/Seoul")).toString() }
    val todayDay = remember(exam, todayStr) {
        exam.schedule.firstOrNull { it.date == todayStr }
            ?: exam.schedule.firstOrNull { it.date >= todayStr }
            ?: exam.schedule.lastOrNull()
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(palette.bg),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Hero D-Day Banner
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(26.dp))
                    .background(Brush.linearGradient(listOf(NavyPrimary, NavyLight)))
                    .padding(22.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        PillTag("${exam.badge} · 목표 ${exam.targetPassRate}%", Color(0x33FFFFFF), DuoGreen)
                        PillTag(computeDDayLabel(exam.targetDateTime), DuoGreen, NavyPrimary)
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(exam.fullName.ifBlank { exam.title }, color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.ExtraBold, lineHeight = 27.sp)
                    Spacer(Modifier.height(4.dp))
                    Text(exam.description, color = Color(0xFFBBD6E4), fontSize = 12.5.sp)
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        DuoButton("📥 유데미 분석", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.weight(1f)) { onOpenUdemy() }
                        DuoButton("🎙️ 오답 팟캐스트", Color(0xFF155473), Color(0xFF0A3449), Color.White, Modifier.weight(1f)) { onGoTab(5) }
                    }
                }
            }
        }

        // Today's Mission Card
        if (todayDay != null) {
            item {
                TossCard(palette = palette, borderColor = if (todayDay.isOffDay) Amber else DuoGreen) {
                    Column {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("🎯 오늘의 미션", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                            PillTag("${todayDay.date.drop(5)} · ${todayDay.hoursLabel}", if (todayDay.isOffDay) AmberSoft else EmeraldSoft, if (todayDay.isOffDay) Amber else Emerald)
                        }
                        Spacer(Modifier.height(12.dp))
                        if (todayDay.isOffDay) {
                            Surface(shape = RoundedCornerShape(14.dp), color = AmberSoft, modifier = Modifier.fillMaxWidth()) {
                                Text("🌿 공식 휴무일 — ${todayDay.offReason}", color = Color(0xFF92400E), fontWeight = FontWeight.Bold, fontSize = 13.5.sp, modifier = Modifier.padding(14.dp))
                            }
                        } else {
                            todayDay.tasks.forEach { task ->
                                Surface(
                                    shape = RoundedCornerShape(14.dp),
                                    color = if (task.done) EmeraldSoft else palette.cardAlt,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(bottom = 8.dp)
                                        .clickable {
                                            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                            onToggleTask(todayDay.id, task.id)
                                        }
                                ) {
                                    Row(modifier = Modifier.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                                        Text(if (task.done) "✅" else "⬜", fontSize = 16.sp)
                                        Spacer(Modifier.width(10.dp))
                                        Text(
                                            text = task.text,
                                            color = if (task.done) palette.textSub else palette.text,
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            textDecoration = if (task.done) TextDecoration.LineThrough else TextDecoration.None
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2x2 Big Toss Metric Tiles
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricTile(palette, "전체 진도율", "${stats.taskProgressPct}%", "${stats.doneTasks}/${stats.totalTasks} 완료", DuoGreen, Modifier.weight(1f)) { onGoTab(1) }
                    MetricTile(palette, "덤프 평균", stats.avgDumpPct?.let { "${it}%" } ?: "미기록", "${stats.recordedTests}/${stats.totalTests}세트", Sky, Modifier.weight(1f)) { onGoTab(2) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MetricTile(palette, "🔥 2중 오답", "${stats.doubleWrongCount}건", "전체 오답 ${stats.totalWrongNotes}건", Coral, Modifier.weight(1f)) { onGoTab(3) }
                    MetricTile(palette, "카드 암기율", "${stats.masteryPct}%", "${stats.masteredCount}/${stats.totalWrongNotes} 암기", Emerald, Modifier.weight(1f)) { onGoTab(4) }
                }
            }
        }

        // Udemy Course Quick Links
        if (exam.udemyCourses.isNotEmpty()) {
            item {
                TossCard(palette = palette) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("🎓 구매한 유데미 강의 바로가기", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                        exam.udemyCourses.forEachIndexed { i, c ->
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = palette.cardAlt,
                                modifier = Modifier.fillMaxWidth().clickable {
                                    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(c.url)))
                                }
                            ) {
                                Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                    Text("강의 ${i + 1}", color = DuoGreenEdge, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
                                    Spacer(Modifier.width(8.dp))
                                    Text(c.title, color = palette.text, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text("↗", color = palette.textSub, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }
        }

        // 6 Domains Overview
        item {
            TossCard(palette = palette) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("📌 시험 영역별 비중 & 오답 현황", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 15.5.sp)
                    exam.domains.forEach { d ->
                        val cnt = stats.domainCounts[d.id] ?: 0
                        val dbl = stats.domainDoubleCounts[d.id] ?: 0
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(palette.cardAlt)
                                .clickable { onGoTab(3) }
                                .padding(12.dp)
                        ) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("${d.number}. ${d.name}", color = palette.text, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Spacer(Modifier.width(6.dp))
                                Text("${d.weight}%", color = palette.textSub, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            }
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                PillTag("오답 ${cnt}건", if (cnt > 0) EmeraldSoft else palette.card, if (cnt > 0) Emerald else palette.textSub)
                                if (dbl > 0) PillTag("🔥 2중 ${dbl}건", CoralSoft, Coral)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MetricTile(palette: AppPalette, title: String, value: String, sub: String, accent: Color, modifier: Modifier, onClick: () -> Unit) {
    TossCard(palette = palette, modifier = modifier, onClick = onClick) {
        Column {
            Text(title, color = palette.textSub, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(value, color = accent, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(Modifier.height(2.dp))
            Text(sub, color = palette.textSub, fontSize = 11.5.sp)
        }
    }
}

// ==================== 2. SCHEDULE & BUILT-IN TIMER SCREEN ====================
@Composable
fun ScheduleScreen(
    exam: ExamData,
    palette: AppPalette,
    onToggleTask: (String, String) -> Unit
) {
    var selectedWeek by remember { mutableIntStateOf(0) }
    var isMock by remember { mutableStateOf(false) }
    var routinePhase by remember { mutableIntStateOf(1) }
    var running by remember { mutableStateOf(false) }
    var remainSec by remember(exam.id) { mutableIntStateOf(exam.routinePhase1Min * 60) }
    var mockSolved by remember { mutableIntStateOf(0) }

    LaunchedEffect(running) {
        while (running && remainSec > 0) {
            delay(1000L)
            remainSec--
            if (remainSec == 0 && !isMock && routinePhase == 1) {
                routinePhase = 2
                remainSec = exam.routinePhase2Min * 60
            } else if (remainSec == 0) {
                running = false
            }
        }
    }

    val weeks = remember(exam) { exam.schedule.map { it.week }.distinct().sorted() }
    val todayStr = remember { LocalDate.now(ZoneId.of("Asia/Seoul")).toString() }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(palette.bg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Dual Timer Card
        item {
            TossCard(palette = palette, bg = NavyPrimary, borderColor = NavyPrimary) {
                Column {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        DuoButton(
                            "루틴 ${exam.routinePhase1Min}+${exam.routinePhase2Min}분",
                            if (!isMock) DuoGreen else NavyLight,
                            if (!isMock) DuoGreenEdge else NavyPrimary,
                            if (!isMock) NavyPrimary else Color.White,
                            Modifier.weight(1f)
                        ) {
                            running = false; isMock = false; routinePhase = 1; remainSec = exam.routinePhase1Min * 60
                        }
                        DuoButton(
                            "모의 ${exam.mockDurationMin}분·${exam.mockQuestionCount}Q",
                            if (isMock) DuoGreen else NavyLight,
                            if (isMock) DuoGreenEdge else NavyPrimary,
                            if (isMock) NavyPrimary else Color.White,
                            Modifier.weight(1f)
                        ) {
                            running = false; isMock = true; remainSec = exam.mockDurationMin * 60; mockSolved = 0
                        }
                    }
                    Spacer(Modifier.height(16.dp))
                    val hrs = remainSec / 3600
                    val mins = (remainSec % 3600) / 60
                    val secs = remainSec % 60
                    val clockText = if (hrs > 0) "%02d:%02d:%02d".format(hrs, mins, secs) else "%02d:%02d".format(mins, secs)
                    Text(clockText, color = Color.White, fontSize = 42.sp, fontWeight = FontWeight.ExtraBold, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Center)
                    Text(
                        text = if (isMock) "실전 모의고사 · 완료 $mockSolved / ${exam.mockQuestionCount}문항" else "${routinePhase}단계 · ${if (routinePhase == 1) exam.routinePhase1Label else exam.routinePhase2Label}",
                        color = Color(0xFFB8D4E3),
                        fontSize = 13.sp,
                        modifier = Modifier.fillMaxWidth(),
                        textAlign = TextAlign.Center
                    )
                    Spacer(Modifier.height(14.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        DuoButton(if (running) "⏸ 일시정지" else "▶ 시작", if (running) Amber else DuoGreen, if (running) Color(0xFFD97B00) else DuoGreenEdge, if (running) Color.White else NavyPrimary, Modifier.weight(1f)) {
                            running = !running
                        }
                        DuoButton("↺ 초기화", NavyLight, NavyPrimary, Color.White, Modifier.weight(0.7f)) {
                            running = false
                            remainSec = if (isMock) exam.mockDurationMin * 60 else (if (routinePhase == 1) exam.routinePhase1Min else exam.routinePhase2Min) * 60
                            mockSolved = 0
                        }
                        if (isMock) {
                            DuoButton("+1Q", Sky, Color(0xFF0E8AC7), Color.White, Modifier.weight(0.6f)) {
                                mockSolved = (mockSolved + 1).coerceAtMost(exam.mockQuestionCount)
                            }
                        }
                    }
                }
            }
        }

        // Week Filter Chips
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    PillFilterChip("전체 주차", selectedWeek == 0, palette) { selectedWeek = 0 }
                }
                items(weeks) { w ->
                    PillFilterChip("${w}주차", selectedWeek == w, palette) { selectedWeek = w }
                }
            }
        }

        val days = exam.schedule.filter { selectedWeek == 0 || it.week == selectedWeek }
        items(days, key = { it.id }) { day ->
            TossCard(
                palette = palette,
                bg = if (day.isOffDay) AmberSoft else palette.card,
                borderColor = if (day.date == todayStr) DuoGreen else palette.border
            ) {
                Column {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(day.date, color = if (day.isOffDay) Color(0xFF78350F) else palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            if (day.date == todayStr) PillTag("TODAY", EmeraldSoft, Emerald)
                            PillTag(if (day.isOffDay) "🌿 휴무" else day.hoursLabel, if (day.isOffDay) Color.White else palette.cardAlt, if (day.isOffDay) Amber else palette.textSub)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    if (day.isOffDay) {
                        Text(day.offReason, color = Color(0xFF92400E), fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    } else {
                        day.tasks.forEach { t ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable { onToggleTask(day.id, t.id) }
                                    .padding(vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(if (t.done) "✅" else "⬜", fontSize = 15.sp)
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    t.text,
                                    color = if (t.done) palette.textSub else palette.text,
                                    fontSize = 13.5.sp,
                                    textDecoration = if (t.done) TextDecoration.LineThrough else TextDecoration.None
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PillFilterChip(label: String, selected: Boolean, palette: AppPalette, onClick: () -> Unit) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = if (selected) NavyPrimary else palette.card,
        border = BorderStroke(1.dp, if (selected) NavyPrimary else palette.border),
        modifier = Modifier.clickable { onClick() }
    ) {
        Text(
            label,
            color = if (selected) Color.White else palette.text,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
        )
    }
}

// ==================== 3. DUMP TRACKER SCREEN (11 SETS · 604 QUESTIONS) ====================
@Composable
fun DumpsScreen(
    exam: ExamData,
    palette: AppPalette,
    onUpdateScore: (String, Int, Int?) -> Unit,
    onOpenUdemy: () -> Unit
) {
    val totalQ = remember(exam) { exam.practiceTests.sumOf { it.totalQuestions } }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(palette.bg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("덤프 회독 트래커", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                    Text("${exam.practiceTests.size}세트 (${totalQ}문항) · 목표 ${exam.targetPassRate}%", color = palette.textSub, fontSize = 12.5.sp)
                }
                DuoButton("📥 자동 기록", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.width(120.dp)) { onOpenUdemy() }
            }
        }

        items(exam.practiceTests, key = { it.id }) { pt ->
            val bestPct = pt.rounds.filterNotNull().maxOfOrNull { it * 100.0 / pt.totalQuestions.coerceAtLeast(1) }
            val passed = bestPct != null && bestPct >= exam.targetPassRate

            TossCard(palette = palette, borderColor = if (passed) DuoGreen else palette.border) {
                Column {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            if (pt.courseGroup.isNotBlank()) {
                                Text(pt.courseGroup, color = palette.textSub, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                            Text(pt.name, color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 14.5.sp)
                            Text("${pt.totalQuestions}문항 기준", color = palette.textSub, fontSize = 11.5.sp)
                        }
                        PillTag(
                            text = when {
                                bestPct == null -> "미응시"
                                passed -> "달성 🏆"
                                else -> "최고 ${bestPct.roundToInt()}%"
                            },
                            bg = if (passed) EmeraldSoft else palette.cardAlt,
                            fg = if (passed) Emerald else palette.textSub
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (rIdx in 0 until 3) {
                            val currentVal = pt.rounds.getOrNull(rIdx)
                            var textVal by remember(pt.id, rIdx, currentVal) { mutableStateOf(currentVal?.toString() ?: "") }
                            val pct = currentVal?.let { (it * 100.0 / pt.totalQuestions.coerceAtLeast(1)).roundToInt() }

                            Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                                Text("${rIdx + 1}회독", color = palette.textSub, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                Spacer(Modifier.height(4.dp))
                                OutlinedTextField(
                                    value = textVal,
                                    onValueChange = { raw ->
                                        val digits = raw.filter { it.isDigit() }.take(3)
                                        textVal = digits
                                        val parsed = digits.toIntOrNull()?.coerceIn(0, pt.totalQuestions)
                                        onUpdateScore(pt.id, rIdx, parsed)
                                    },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    placeholder = { Text("-", fontSize = 12.sp) },
                                    shape = RoundedCornerShape(12.dp),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Text(
                                    pct?.let { "$it%" } ?: "-",
                                    color = when {
                                        pct == null -> palette.textSub
                                        pct >= exam.targetPassRate -> Emerald
                                        else -> Amber
                                    },
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

// ==================== 4. WRONG NOTES & 2중 오답 SCREEN ====================
@Composable
fun WrongNotesScreen(
    exam: ExamData,
    palette: AppPalette,
    onAdjustCount: (String, Int) -> Unit,
    onToggleMastery: (String) -> Unit,
    onDeleteNote: (String) -> Unit,
    onOpenAddNote: () -> Unit,
    onOpenUdemy: () -> Unit
) {
    var tab by remember { mutableStateOf("all") }
    var search by remember { mutableStateOf("") }
    var revealedIds by remember { mutableStateOf(setOf<String>()) }
    var selectedChoices by remember { mutableStateOf(mapOf<String, Set<Int>>()) }
    val domMap = remember(exam) { exam.domains.associate { it.id to "영역 ${it.number}" } }
    val dblCnt = remember(exam) { exam.wrongNotes.count { it.wrongCount >= 2 } }

    val list = remember(exam, tab, search) {
        val q = search.trim().lowercase()
        exam.wrongNotes.filter { n ->
            val opts = (n.options as List<WrongOption>?) ?: emptyList()
            val optAll = opts.joinToString(" ") { "${it.text} ${it.explanation}" }
            when (tab) {
                "double" -> n.wrongCount >= 2
                "review" -> n.mastery != "mastered"
                "mastered" -> n.mastery == "mastered"
                else -> true
            } && (q.isBlank() || "${n.question} ${n.correctAnswer} ${n.keyPoint} $optAll".lowercase().contains(q))
        }.sortedByDescending { it.wrongCount }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(palette.bg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("오답 노트", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    DuoButton("📥 유데미", NavyPrimary, Color(0xFF021D2B), Color.White, Modifier.width(98.dp)) { onOpenUdemy() }
                    DuoButton("+ 추가", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.width(86.dp)) { onOpenAddNote() }
                }
            }
        }

        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item { PillFilterChip("전체 (${exam.wrongNotes.size})", tab == "all", palette) { tab = "all" } }
                item { PillFilterChip("🔥 2중 오답 ($dblCnt)", tab == "double", palette) { tab = "double" } }
                item { PillFilterChip("미암기", tab == "review", palette) { tab = "review" } }
                item { PillFilterChip("암기 완료", tab == "mastered", palette) { tab = "mastered" } }
            }
        }

        item {
            OutlinedTextField(
                value = search,
                onValueChange = { search = it },
                placeholder = { Text("키워드, API, 프로퍼티 검색...") },
                singleLine = true,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        items(list, key = { it.id }) { n ->
            val isDbl = n.wrongCount >= 2
            TossCard(palette = palette, borderColor = if (isDbl) Coral else palette.border) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            PillTag(domMap[n.domainId] ?: "핵심", NavyPrimary, Color.White)
                            if (isDbl) PillTag("🔥 ${n.wrongCount}중 오답", CoralSoft, Coral)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Surface(shape = CircleShape, color = palette.cardAlt, modifier = Modifier.size(30.dp).clickable { onAdjustCount(n.id, -1) }) {
                                Box(contentAlignment = Alignment.Center) { Text("−", fontWeight = FontWeight.Bold, color = palette.text) }
                            }
                            Text("${n.wrongCount}회", fontWeight = FontWeight.ExtraBold, fontSize = 12.5.sp, color = if (isDbl) Coral else palette.textSub)
                            Surface(shape = CircleShape, color = CoralSoft, modifier = Modifier.size(30.dp).clickable { onAdjustCount(n.id, 1) }) {
                                Box(contentAlignment = Alignment.Center) { Text("+1", fontWeight = FontWeight.ExtraBold, fontSize = 11.sp, color = Coral) }
                            }
                        }
                    }

                    Text(n.question.replace("`", ""), color = palette.text, fontWeight = FontWeight.Bold, fontSize = 15.sp, lineHeight = 21.sp)

                    val options = (n.options as List<WrongOption>?) ?: emptyList()
                    val isRevealed = revealedIds.contains(n.id)
                    val pickedSet = selectedChoices[n.id] ?: emptySet()

                    if (options.isNotEmpty()) {
                        OptionChoiceList(
                            options = options,
                            pickedSet = pickedSet,
                            isRevealed = isRevealed,
                            palette = palette,
                            onToggleChoice = { idx, isMulti ->
                                val next = if (isMulti) {
                                    if (pickedSet.contains(idx)) pickedSet - idx else pickedSet + idx
                                } else {
                                    setOf(idx)
                                }
                                selectedChoices = selectedChoices + (n.id to next)
                            }
                        )

                        if (!isRevealed) {
                            DuoButton(
                                text = if (pickedSet.isNotEmpty()) "✓ 정답 확인" else "👁️ 정답 · 해설 바로 보기",
                                fill = if (pickedSet.isNotEmpty()) NavyPrimary else palette.cardAlt,
                                edge = if (pickedSet.isNotEmpty()) Color(0xFF021D2B) else palette.border,
                                textColor = if (pickedSet.isNotEmpty()) Color.White else palette.text
                            ) {
                                revealedIds = revealedIds + n.id
                            }
                        } else {
                            if (n.keyPoint.isNotBlank()) {
                                Text("💡 ${n.keyPoint.replace("`", "")}", color = palette.textSub, fontSize = 12.5.sp)
                            }
                            DuoButton("↺ 다시 풀기 (가리기)", palette.cardAlt, palette.border, palette.text) {
                                revealedIds = revealedIds - n.id
                                selectedChoices = selectedChoices - n.id
                            }
                        }
                    } else if (!isRevealed) {
                        DuoButton("👁️ 정답 · 해설 보기", palette.cardAlt, palette.border, palette.text) {
                            revealedIds = revealedIds + n.id
                        }
                    } else {
                        Surface(shape = RoundedCornerShape(12.dp), color = EmeraldSoft, modifier = Modifier.fillMaxWidth()) {
                            Text("✅ 정답: ${n.correctAnswer.replace("`", "")}", color = Color(0xFF065F46), fontWeight = FontWeight.Bold, fontSize = 13.5.sp, modifier = Modifier.padding(10.dp))
                        }

                        if (n.myWrongAnswer.isNotBlank()) {
                            Surface(shape = RoundedCornerShape(12.dp), color = CoralSoft, modifier = Modifier.fillMaxWidth()) {
                                Text("❌ 내 오답: ${n.myWrongAnswer.replace("`", "")}", color = Color(0xFF991B1B), fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp, modifier = Modifier.padding(9.dp))
                            }
                        }

                        if (n.keyPoint.isNotBlank()) {
                            Text("💡 ${n.keyPoint.replace("`", "")}", color = palette.textSub, fontSize = 12.5.sp)
                        }

                        DuoButton("🙈 정답 · 해설 가리기", palette.cardAlt, palette.border, palette.text) {
                            revealedIds = revealedIds - n.id
                        }
                    }

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Button(
                            onClick = { onToggleMastery(n.id) },
                            colors = ButtonDefaults.buttonColors(containerColor = if (n.mastery == "mastered") palette.cardAlt else DuoGreen),
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Text(if (n.mastery == "mastered") "✅ 암기 완료 (탭해 해제)" else "✓ 외웠음 표시", color = if (n.mastery == "mastered") palette.text else NavyPrimary, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                        Text("삭제", color = Coral, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { onDeleteNote(n.id) }.padding(6.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun OptionChoiceList(
    options: List<WrongOption>,
    pickedSet: Set<Int>,
    isRevealed: Boolean,
    palette: AppPalette,
    onToggleChoice: ((Int, Boolean) -> Unit)? = null
) {
    val correctCount = options.count { it.isCorrect }
    val isMulti = correctCount > 1

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (!isRevealed) {
            Text(
                text = if (isMulti) "복수 선택 (${correctCount}개 선택) · 보기를 고른 뒤 정답 확인을 눌러 보세요." else "정답을 바로 보지 않고 보기를 선택한 뒤 정답을 확인해 보세요.",
                color = palette.textSub,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.SemiBold
            )
        }

        options.forEachIndexed { idx, opt ->
            val isPicked = pickedSet.contains(idx)
            val bgColor = when {
                !isRevealed -> if (isPicked) SkySoft else palette.cardAlt
                opt.isCorrect -> EmeraldSoft
                isPicked || opt.wasSelected -> CoralSoft
                else -> palette.cardAlt
            }
            val borderColor = when {
                !isRevealed -> if (isPicked) NavyPrimary else palette.border
                opt.isCorrect -> Emerald
                isPicked || opt.wasSelected -> Coral
                else -> palette.border
            }

            Surface(
                shape = RoundedCornerShape(12.dp),
                color = bgColor,
                border = BorderStroke(if (isPicked || (isRevealed && (opt.isCorrect || opt.wasSelected))) 1.5.dp else 1.dp, borderColor),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .then(
                        if (!isRevealed && onToggleChoice != null) {
                            Modifier.clickable { onToggleChoice(idx, isMulti) }
                        } else {
                            Modifier
                        }
                    )
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    if (isRevealed) {
                        when {
                            opt.isCorrect -> Surface(shape = CircleShape, color = Emerald, modifier = Modifier.size(22.dp)) {
                                Box(contentAlignment = Alignment.Center) { Text("✓", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp) }
                            }
                            isPicked || opt.wasSelected -> Surface(shape = CircleShape, color = Coral, modifier = Modifier.size(22.dp)) {
                                Box(contentAlignment = Alignment.Center) { Text("✕", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp) }
                            }
                            else -> Text(if (isMulti) "☐" else "○", color = palette.textSub, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                        }
                    } else {
                        val symbol = if (isMulti) (if (isPicked) "☑" else "☐") else (if (isPicked) "●" else "○")
                        Text(symbol, color = if (isPicked) NavyPrimary else palette.textSub, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    }

                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        if (isRevealed) {
                            when {
                                opt.isCorrect && isPicked -> PillTag("답변이 옳습니다", Emerald, Color.White)
                                opt.isCorrect -> PillTag("정답", Emerald, Color.White)
                                isPicked -> PillTag("답변이 틀립니다", Coral, Color.White)
                                opt.wasSelected -> PillTag("이전 내 오답", Coral, Color.White)
                            }
                        }
                        Text(
                            text = opt.text.replace("`", ""),
                            color = palette.text,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 13.5.sp,
                            lineHeight = 19.sp
                        )
                        if (isRevealed && opt.explanation.isNotBlank()) {
                            Spacer(Modifier.height(2.dp))
                            Text("설명", color = palette.textSub, fontWeight = FontWeight.ExtraBold, fontSize = 10.5.sp)
                            Text(
                                text = opt.explanation.replace("`", ""),
                                color = palette.textSub,
                                fontSize = 12.sp,
                                lineHeight = 17.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

// ==================== 5. SWIPEABLE 3D FLIP FLASHCARDS (DUOLINGO FEEL!) ====================
@Composable
fun FlashcardsScreen(
    exam: ExamData,
    palette: AppPalette,
    onMarkMastered: (String) -> Unit,
    onMarkAgain: (String) -> Unit,
    onMarkWrongPlus: (String) -> Unit,
    onResetAll: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    val density = LocalDensity.current.density
    var queue by remember { mutableStateOf("review") }
    var index by remember { mutableIntStateOf(0) }
    var flipped by remember { mutableStateOf(false) }
    var selectedIndices by remember { mutableStateOf(emptySet<Int>()) }
    var dragX by remember { mutableFloatStateOf(0f) }

    val deck = remember(exam, queue) {
        when (queue) {
            "double" -> exam.wrongNotes.filter { it.wrongCount >= 2 }
            "review" -> exam.wrongNotes.filter { it.mastery != "mastered" }
            else -> exam.wrongNotes
        }
    }
    if (index >= deck.size) index = (deck.size - 1).coerceAtLeast(0)

    val flipRotation by animateFloatAsState(targetValue = if (flipped) 180f else 0f, animationSpec = tween(380), label = "flip")
    val animDragX by animateFloatAsState(targetValue = dragX, animationSpec = tween(120), label = "drag")

    Column(
        modifier = Modifier.fillMaxSize().background(palette.bg).padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            PillFilterChip("🔁 다시 보기", queue == "review", palette) { queue = "review"; index = 0; flipped = false; selectedIndices = emptySet() }
            PillFilterChip("🔥 2중 오답", queue == "double", palette) { queue = "double"; index = 0; flipped = false; selectedIndices = emptySet() }
            PillFilterChip("전체", queue == "all", palette) { queue = "all"; index = 0; flipped = false; selectedIndices = emptySet() }
        }

        Spacer(Modifier.height(14.dp))

        if (deck.isEmpty()) {
            Spacer(Modifier.weight(1f))
            TossCard(palette = palette) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth().padding(16.dp)) {
                    Text("🎉", fontSize = 48.sp)
                    Spacer(Modifier.height(10.dp))
                    Text("이 큐의 모든 카드를 외웠어요!", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 19.sp)
                    Spacer(Modifier.height(14.dp))
                    DuoButton("🔄 전체 복습 초기화 (아침 워밍업)", DuoGreen, DuoGreenEdge, NavyPrimary) {
                        onResetAll()
                        queue = "review"; index = 0; flipped = false; selectedIndices = emptySet()
                    }
                }
            }
            Spacer(Modifier.weight(1f))
            return
        }

        val card = deck[index]
        LaunchedEffect(card.id) {
            selectedIndices = emptySet()
        }
        val options = (card.options as List<WrongOption>?) ?: emptyList()
        val hasOptions = options.isNotEmpty()

        LinearProgressIndicator(
            progress = { (index + 1f) / deck.size.coerceAtLeast(1) },
            color = DuoGreen,
            trackColor = palette.border,
            modifier = Modifier.fillMaxWidth().height(9.dp).clip(RoundedCornerShape(99.dp))
        )
        Spacer(Modifier.height(6.dp))
        Text("${index + 1} / ${deck.size}  ·  좌우 스와이프 또는 탭해서 뒤집기", color = palette.textSub, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)

        Spacer(Modifier.height(16.dp))

        // Swipeable 3D Flip Card
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .offset { IntOffset(animDragX.roundToInt(), 0) }
                .graphicsLayer {
                    rotationY = flipRotation
                    rotationZ = animDragX / 36f
                    cameraDistance = 14f * density
                }
                .pointerInput(card.id, deck.size) {
                    detectHorizontalDragGestures(
                        onDragEnd = {
                            if (dragX > 180f) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                flipped = false
                                selectedIndices = emptySet()
                                onMarkMastered(card.id)
                            } else if (dragX < -180f) {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                flipped = false
                                selectedIndices = emptySet()
                                onMarkAgain(card.id)
                                index = (index + 1) % deck.size.coerceAtLeast(1)
                            }
                            dragX = 0f
                        },
                        onDragCancel = { dragX = 0f },
                        onHorizontalDrag = { _, dragAmount -> dragX += dragAmount }
                    )
                }
                .clickable {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    flipped = !flipped
                }
        ) {
            val showingBack = flipRotation > 90f
            val swipeHintColor = when {
                animDragX > 60f -> DuoGreen
                animDragX < -60f -> Amber
                showingBack -> DuoGreen
                else -> palette.border
            }

            Card(
                modifier = Modifier.fillMaxSize(),
                shape = RoundedCornerShape(28.dp),
                colors = CardDefaults.cardColors(containerColor = palette.card),
                border = BorderStroke(if (animDragX > 60f || animDragX < -60f || showingBack) 2.5.dp else 1.dp, swipeHintColor),
                elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer { if (showingBack) rotationY = 180f }
                        .padding(20.dp),
                    verticalArrangement = Arrangement.SpaceBetween,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        PillTag(
                            if (showingBack) (if (hasOptions) "ANSWER · 채점 결과" else "ANSWER · 정답") else "QUESTION",
                            if (showingBack) EmeraldSoft else SkySoft,
                            if (showingBack) Emerald else Sky
                        )
                        if (card.wrongCount >= 2) PillTag("🔥 ${card.wrongCount}중 오답", CoralSoft, Coral)
                    }

                    Spacer(Modifier.height(10.dp))

                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState()),
                        horizontalAlignment = if (hasOptions) Alignment.Start else Alignment.CenterHorizontally,
                        verticalArrangement = if (hasOptions) Arrangement.Top else Arrangement.Center
                    ) {
                        if (!showingBack) {
                            if (hasOptions) {
                                Text(
                                    card.question.replace("`", ""),
                                    color = palette.text,
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    lineHeight = 23.sp
                                )
                                Spacer(Modifier.height(12.dp))
                                OptionChoiceList(
                                    options = options,
                                    pickedSet = selectedIndices,
                                    isRevealed = false,
                                    palette = palette,
                                    onToggleChoice = { idx, isMulti ->
                                        selectedIndices = if (isMulti) {
                                            if (selectedIndices.contains(idx)) selectedIndices - idx else selectedIndices + idx
                                        } else {
                                            setOf(idx)
                                        }
                                    }
                                )
                                Spacer(Modifier.height(14.dp))
                                DuoButton(
                                    text = "✓ 정답 확인 (뒤집기)",
                                    fill = if (selectedIndices.isNotEmpty()) NavyPrimary else palette.cardAlt,
                                    edge = if (selectedIndices.isNotEmpty()) Color(0xFF021D2B) else palette.border,
                                    textColor = if (selectedIndices.isNotEmpty()) Color.White else palette.text
                                ) {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    flipped = true
                                }
                            } else {
                                Text(
                                    card.question.replace("`", ""),
                                    color = palette.text,
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    textAlign = TextAlign.Center,
                                    lineHeight = 28.sp
                                )
                            }
                        } else {
                            if (hasOptions) {
                                OptionChoiceList(
                                    options = options,
                                    pickedSet = selectedIndices,
                                    isRevealed = true,
                                    palette = palette
                                )
                                if (card.keyPoint.isNotBlank()) {
                                    Spacer(Modifier.height(12.dp))
                                    Surface(shape = RoundedCornerShape(14.dp), color = palette.cardAlt, modifier = Modifier.fillMaxWidth()) {
                                        Text("💡 핵심 포인트: ${card.keyPoint.replace("`", "")}", color = palette.text, fontSize = 13.sp, modifier = Modifier.padding(13.dp))
                                    }
                                }
                            } else {
                                Text(
                                    card.correctAnswer.replace("`", ""),
                                    color = Emerald,
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    textAlign = TextAlign.Center,
                                    lineHeight = 28.sp
                                )
                                if (card.keyPoint.isNotBlank()) {
                                    Spacer(Modifier.height(14.dp))
                                    Surface(shape = RoundedCornerShape(14.dp), color = palette.cardAlt, modifier = Modifier.fillMaxWidth()) {
                                        Text("💡 ${card.keyPoint.replace("`", "")}", color = palette.text, fontSize = 13.5.sp, modifier = Modifier.padding(13.dp))
                                    }
                                }
                                if (card.myWrongAnswer.isNotBlank()) {
                                    Spacer(Modifier.height(8.dp))
                                    Text("⚠️ 함정 오답: ${card.myWrongAnswer.replace("`", "")}", color = Coral, fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(10.dp))

                    Text(
                        when {
                            animDragX > 60f -> "➡️ 놓으면 ✅ 외웠음!"
                            animDragX < -60f -> "⬅️ 놓으면 🔁 다시 보기!"
                            else -> "탭해서 뒤집기 · 오른쪽 스와이프(외웠음)"
                        },
                        color = if (animDragX > 60f) DuoGreenEdge else if (animDragX < -60f) Amber else palette.textSub,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            DuoButton("🔁 다시", Amber, Color(0xFFD97B00), Color.White, Modifier.weight(1f)) {
                flipped = false; selectedIndices = emptySet(); onMarkAgain(card.id); index = (index + 1) % deck.size.coerceAtLeast(1)
            }
            DuoButton("🔥 +1", Coral, Color(0xFFD93636), Color.White, Modifier.weight(0.85f)) {
                flipped = false; selectedIndices = emptySet(); onMarkWrongPlus(card.id); index = (index + 1) % deck.size.coerceAtLeast(1)
            }
            DuoButton("✅ 외웠음", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.weight(1.15f)) {
                flipped = false; selectedIndices = emptySet(); onMarkMastered(card.id)
            }
        }
    }
}

// ==================== 6. NOTEBOOKLM PODCAST STUDIO SCREEN ====================
@Composable
fun PodcastScreen(
    exam: ExamData,
    stats: ExamStats,
    palette: AppPalette,
    podcastMode: String,
    onChangeMode: (String) -> Unit
) {
    val ctx = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val episode = remember(exam, stats, podcastMode) { PodcastBuilder.build(exam, stats, podcastMode) }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(palette.bg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(26.dp))
                    .background(Brush.linearGradient(listOf(NavyPrimary, Color(0xFF0C4F4A))))
                    .padding(20.dp)
            ) {
                Column {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        PillTag("✨ 오답 반영 자동 최신화", Color(0x3362D84E), DuoGreen)
                        PillTag(episode.dDayLabel, Color(0x28FFFFFF), Color.White)
                        PillTag("${episode.featuredCount}문항", Color(0x28FFFFFF), Color.White)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text("🎙️ NotebookLM 팟캐스트", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.ExtraBold)
                    Text(episode.title, color = DuoGreen, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(4.dp))
                    Text("1) 소스 복사/공유 → 2) NotebookLM 열기 → 3) 오디오 오버뷰 + 맞춤 프롬프트 붙여넣기", color = Color(0xFFBBD6E4), fontSize = 11.5.sp, lineHeight = 16.sp)
                    Spacer(Modifier.height(12.dp))

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("focus" to "🔥 취약집중", "all" to "📚 전체", "brief" to "⚡ 1분압축").forEach { (m, lbl) ->
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = if (podcastMode == m) DuoGreen else Color(0x28FFFFFF),
                                modifier = Modifier.clickable { onChangeMode(m) }
                            ) {
                                Text(lbl, color = if (podcastMode == m) NavyPrimary else Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp, modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp))
                            }
                        }
                    }

                    Spacer(Modifier.height(14.dp))

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        DuoButton("📋 소스 복사", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.weight(1f)) {
                            clipboard.setText(AnnotatedString(episode.notebookSource))
                            Toast.makeText(ctx, "📋 NotebookLM 심층 소스를 복사했습니다!", Toast.LENGTH_SHORT).show()
                        }
                        DuoButton("✨ 프롬프트 복사", Sky, Color(0xFF0E8AC7), Color.White, Modifier.weight(1f)) {
                            clipboard.setText(AnnotatedString(episode.notebookPrompt))
                            Toast.makeText(ctx, "✨ 오디오 오버뷰 맞춤 프롬프트를 복사했습니다!", Toast.LENGTH_SHORT).show()
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        DuoButton("📤 텍스트 공유", Color(0xFF17535E), Color(0xFF0A3340), Color.White, Modifier.weight(1f)) {
                            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_SUBJECT, "${exam.title} NotebookLM 취약점 브리핑")
                                putExtra(Intent.EXTRA_TEXT, episode.notebookSource)
                            }
                            ctx.startActivity(Intent.createChooser(sendIntent, "NotebookLM 소스 공유"))
                        }
                        DuoButton("🎧 NotebookLM 열기 ↗", Color.White, Color(0xFFCBD5E1), NavyPrimary, Modifier.weight(1f)) {
                            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://notebooklm.google.com/")))
                        }
                    }
                }
            }
        }

        // Weakness Ranking Card
        item {
            TossCard(palette = palette) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("🎯 취약 영역 위험도 랭킹", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 15.5.sp)
                    episode.rankedDomains.forEach { d ->
                        Row(
                            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(palette.cardAlt).padding(11.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("영역 ${d.number}. ${d.name}", color = palette.text, fontWeight = FontWeight.Bold, fontSize = 12.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text("오답 ${d.total} · 미암기 ${d.unmastered} · 2중 ${d.doubleWrong} · 비중 ${d.weight}%", color = palette.textSub, fontSize = 11.sp)
                            }
                            PillTag(
                                when (d.level) {
                                    "critical" -> "🔴 집중보완"
                                    "warning" -> "🟠 주의"
                                    "watch" -> "🔵 점검"
                                    else -> "🟢 양호"
                                },
                                when (d.level) {
                                    "critical" -> CoralSoft
                                    "warning" -> AmberSoft
                                    "watch" -> SkySoft
                                    else -> EmeraldSoft
                                },
                                when (d.level) {
                                    "critical" -> Coral
                                    "warning" -> Amber
                                    "watch" -> Sky
                                    else -> Emerald
                                }
                            )
                        }
                    }
                }
            }
        }

        // Mistake Pattern Card
        if (episode.patterns.isNotEmpty()) {
            item {
                TossCard(palette = palette) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("🧠 실수 패턴 정밀 진단", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 15.5.sp)
                        episode.patterns.forEach { p ->
                            Surface(shape = RoundedCornerShape(12.dp), color = palette.cardAlt, modifier = Modifier.fillMaxWidth()) {
                                Column(modifier = Modifier.padding(11.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                        Text(p.title, color = palette.text, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.weight(1f))
                                        PillTag("${p.count}문항", AmberSoft, Amber)
                                    }
                                    Text(p.advice, color = palette.textSub, fontSize = 11.5.sp, lineHeight = 16.sp)
                                }
                            }
                        }
                    }
                }
            }
        }

        // NotebookLM Prompt & Markdown Source Preview Card
        item {
            TossCard(palette = palette) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("📄 NotebookLM 심층 브리핑 소스 미리보기", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 15.5.sp, modifier = Modifier.weight(1f))
                        PillTag("${episode.notebookSource.length}자", palette.cardAlt, palette.textSub)
                    }
                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = palette.cardAlt,
                        border = BorderStroke(1.dp, palette.border),
                        modifier = Modifier.fillMaxWidth().heightIn(min = 160.dp, max = 380.dp)
                    ) {
                        Column(modifier = Modifier.verticalScroll(rememberScrollState()).padding(12.dp)) {
                            Text(
                                text = episode.notebookSource,
                                color = palette.text,
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.5.sp,
                                lineHeight = 17.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

// ==================== NATIVE MATERIAL 3 BOTTOM SHEETS ====================
@Composable
fun UdemyImportSheet(
    exam: ExamData,
    palette: AppPalette,
    onDismiss: () -> Unit,
    onApply: (UdemyAnalysisResult) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var rawText by remember { mutableStateOf("") }
    var parsed by remember { mutableStateOf<UdemyAnalysisResult?>(null) }
    val ctx = LocalContext.current

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState, containerColor = palette.card) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp).padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("📥 유데미 풀이 자동 분석기", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 19.sp)
            if (parsed == null) {
                Text("유데미 결과 화면에서 전체 복사 후 붙여넣으세요. 정답률·영역 자동 분류·2중 오답 승격·덤프 기록·팟캐스트 갱신까지 한 번에 끝납니다!", color = palette.textSub, fontSize = 12.5.sp)
                OutlinedTextField(
                    value = rawText,
                    onValueChange = { rawText = it },
                    placeholder = { Text("질문 1정답... 전체 붙여넣기") },
                    modifier = Modifier.fillMaxWidth().height(200.dp),
                    shape = RoundedCornerShape(16.dp)
                )
                DuoButton("🔍 풀이 결과 분석하기", DuoGreen, DuoGreenEdge, NavyPrimary) {
                    val res = UdemyParser.parse(rawText, exam)
                    if (res.total == 0) {
                        Toast.makeText(ctx, "유데미 질문 형식을 찾지 못했습니다.", Toast.LENGTH_SHORT).show()
                    } else {
                        parsed = res
                    }
                }
            } else {
                val r = parsed!!
                Surface(shape = RoundedCornerShape(16.dp), color = EmeraldSoft, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("분석 완료: ${r.correctCount} / ${r.total} (${r.accuracyPct}%)", color = NavyPrimary, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
                        Text("• 신규 오답: ${r.newWrongCount}건", color = Color(0xFF065F46), fontSize = 13.sp)
                        Text("• 🔥 기존 오답 재틀림 (2중 오답 승격): ${r.repeatWrongCount}건", color = Coral, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    DuoButton("다시 붙여넣기", palette.cardAlt, palette.border, palette.text, Modifier.weight(1f)) { parsed = null }
                    DuoButton("✅ 일괄 반영", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.weight(1.3f)) {
                        onApply(r)
                        onDismiss()
                    }
                }
            }
        }
    }
}

@Composable
fun GitHubSyncSheet(
    repo: CertRepository,
    palette: AppPalette,
    syncStatus: String,
    onDismiss: () -> Unit,
    onConnect: (String) -> Unit,
    onSyncNow: () -> Unit,
    onDisconnect: () -> Unit
) {
    val ctx = LocalContext.current
    var tokenInput by remember { mutableStateOf(repo.getToken()) }
    val connected = repo.isSyncEnabled()

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = palette.card) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("☁️ GitHub 클라우드 동기화", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 19.sp)
            Text("Windows 앱(.exe)과 같은 GitHub 토큰(gist 권한)을 넣으면 회사 PC·개인 PC·폰 3곳이 자동 동기화됩니다.", color = palette.textSub, fontSize = 12.5.sp)
            Text("상태: $syncStatus", color = Emerald, fontWeight = FontWeight.Bold, fontSize = 13.sp)

            DuoButton("🔑 GitHub 토큰 발급 열기 (gist 자동체크) ↗", SkySoft, Sky, NavyPrimary) {
                ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/settings/tokens/new?scopes=gist&description=CertPrep-Studio-Sync")))
            }

            OutlinedTextField(
                value = tokenInput,
                onValueChange = { tokenInput = it },
                label = { Text("GitHub Token (ghp_...)") },
                visualTransformation = PasswordVisualTransformation(),
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )

            DuoButton(if (connected) "🔄 지금 동기화" else "☁️ 연결 및 동기화 시작", DuoGreen, DuoGreenEdge, NavyPrimary) {
                if (connected && tokenInput == repo.getToken()) onSyncNow() else onConnect(tokenInput)
            }

            if (connected) {
                DuoButton("연결 해제 (토큰 삭제)", CoralSoft, Coral, Coral) { onDisconnect(); onDismiss() }
            }
        }
    }
}

@Composable
fun AlarmSettingsSheet(
    repo: CertRepository,
    palette: AppPalette,
    onDismiss: () -> Unit
) {
    val ctx = LocalContext.current
    var a07 by remember { mutableStateOf(repo.isAlarm0700()) }
    var a19 by remember { mutableStateOf(repo.isAlarm1900()) }
    var skipOff by remember { mutableStateOf(repo.isSkipOffDays()) }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = palette.card) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("🔔 안드로이드 네이티브 매일 알람", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 19.sp)
            Text("앱이 완전히 꺼져 있어도 Android AlarmManager가 매일 정각에 잠금화면 알림을 띄워 드립니다.", color = palette.textSub, fontSize = 12.5.sp)

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("☀️ 매일 오전 07:00 워밍업 알람", color = palette.text, fontWeight = FontWeight.Bold)
                Switch(checked = a07, onCheckedChange = { a07 = it })
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("🌙 매일 오후 19:00 집중 공부 알람", color = palette.text, fontWeight = FontWeight.Bold)
                Switch(checked = a19, onCheckedChange = { a19 = it })
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text("🌿 휴무일(12/5, 12/11) 알람 건너뛰기", color = palette.text, fontWeight = FontWeight.Bold)
                Switch(checked = skipOff, onCheckedChange = { skipOff = it })
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                DuoButton("🔔 테스트 알림", AmberSoft, Amber, Color(0xFF92400E), Modifier.weight(1f)) {
                    AlarmReceiver.showNotificationNow(ctx, "07:00", isTest = true)
                }
                DuoButton("저장 & 등록", DuoGreen, DuoGreenEdge, NavyPrimary, Modifier.weight(1.2f)) {
                    repo.saveAlarmPrefs(a07, a19, skipOff)
                    AlarmReceiver.scheduleDailyAlarms(ctx)
                    Toast.makeText(ctx, "매일 07:00 / 19:00 안드로이드 알람이 등록되었습니다!", Toast.LENGTH_SHORT).show()
                    onDismiss()
                }
            }
        }
    }
}

@Composable
fun AddNoteSheet(
    exam: ExamData,
    palette: AppPalette,
    onDismiss: () -> Unit,
    onSave: (WrongNote) -> Unit
) {
    var question by remember { mutableStateOf("") }
    var answer by remember { mutableStateOf("") }
    var wrong by remember { mutableStateOf("") }
    var keyPoint by remember { mutableStateOf("") }
    var selDomId by remember { mutableStateOf(exam.domains.firstOrNull()?.id ?: "") }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = palette.card) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("+ 새 오답 노트 등록", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(exam.domains) { d ->
                    PillFilterChip("영역 ${d.number}", selDomId == d.id, palette) { selDomId = d.id }
                }
            }
            OutlinedTextField(value = question, onValueChange = { question = it }, label = { Text("문제 / 질문") }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            OutlinedTextField(value = answer, onValueChange = { answer = it }, label = { Text("정답") }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            OutlinedTextField(value = wrong, onValueChange = { wrong = it }, label = { Text("내가 고른 오답 (선택)") }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            OutlinedTextField(value = keyPoint, onValueChange = { keyPoint = it }, label = { Text("핵심 암기 포인트 (한 줄)") }, modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp))
            DuoButton("저장하기", DuoGreen, DuoGreenEdge, NavyPrimary) {
                if (question.isNotBlank() && answer.isNotBlank()) {
                    onSave(
                        WrongNote(
                            id = "wn-${UUID.randomUUID().toString().take(8)}",
                            domainId = selDomId,
                            question = question.trim(),
                            correctAnswer = answer.trim(),
                            myWrongAnswer = wrong.trim(),
                            keyPoint = keyPoint.trim(),
                            wrongCount = 1,
                            mastery = "review",
                            source = "모바일 등록",
                            createdAt = nowIsoUtc()
                        )
                    )
                    onDismiss()
                }
            }
        }
    }
}

@Composable
fun ExamSwitcherSheet(
    appData: AppData,
    palette: AppPalette,
    onDismiss: () -> Unit,
    onSelectExam: (String) -> Unit,
    onAddExam: (String, String) -> Unit
) {
    var newTitle by remember { mutableStateOf("") }
    var newBadge by remember { mutableStateOf("") }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = palette.card) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("🎓 내 자격증 관리", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
            appData.exams.forEach { ex ->
                val active = ex.id == appData.activeExamId
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = if (active) EmeraldSoft else palette.cardAlt,
                    border = BorderStroke(1.dp, if (active) DuoGreen else palette.border),
                    modifier = Modifier.fillMaxWidth().clickable { onSelectExam(ex.id); onDismiss() }
                ) {
                    Row(modifier = Modifier.padding(14.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("${ex.badge} · ${ex.title}", color = palette.text, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp)
                        PillTag(if (active) "선택됨 ✓" else computeDDayLabel(ex.targetDateTime), if (active) DuoGreen else palette.card, if (active) NavyPrimary else palette.textSub)
                    }
                }
            }
            Spacer(Modifier.height(6.dp))
            Text("+ 새 자격증 추가 (AWS, CIS, PMP 등)", color = palette.textSub, fontWeight = FontWeight.Bold, fontSize = 12.5.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = newTitle, onValueChange = { newTitle = it }, label = { Text("자격증명") }, singleLine = true, modifier = Modifier.weight(1.5f), shape = RoundedCornerShape(14.dp))
                OutlinedTextField(value = newBadge, onValueChange = { newBadge = it }, label = { Text("코드") }, singleLine = true, modifier = Modifier.weight(0.7f), shape = RoundedCornerShape(14.dp))
            }
            DuoButton("+ 새 자격증 생성", NavyPrimary, Color(0xFF021C2A), Color.White) {
                if (newTitle.isNotBlank()) {
                    onAddExam(newTitle.trim(), newBadge.trim().ifBlank { newTitle.take(4) }.uppercase())
                    onDismiss()
                }
            }
        }
    }
}
