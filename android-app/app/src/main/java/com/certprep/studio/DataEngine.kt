package com.certprep.studio

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit

// ==================== LOCAL REPOSITORY + GITHUB GIST SYNC ====================
class CertRepository(private val context: Context) {
    private val gson = Gson()
    private val prefs: SharedPreferences = createEncryptedPrefs(context)
    private val dataFile = File(context.filesDir, "certprep-data.json")
    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    companion object {
        const val GIST_FILE = "certprep-studio-data.json"
        private const val LEGACY_PREFS_NAME = "certprep_sync_prefs"
        private const val ENCRYPTED_PREFS_NAME = "certprep_sync_prefs_enc"
        private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()

        private fun createEncryptedPrefs(context: Context): SharedPreferences {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            val encPrefs = EncryptedSharedPreferences.create(
                context,
                ENCRYPTED_PREFS_NAME,
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )

            // One-time migration from legacy plaintext SharedPreferences -> EncryptedSharedPreferences
            val legacy = context.getSharedPreferences(LEGACY_PREFS_NAME, Context.MODE_PRIVATE)
            if (legacy.all.isNotEmpty()) {
                val editor = encPrefs.edit()
                if (!encPrefs.contains("token") && legacy.contains("token")) {
                    editor.putString("token", legacy.getString("token", "") ?: "")
                }
                if (!encPrefs.contains("gistId") && legacy.contains("gistId")) {
                    editor.putString("gistId", legacy.getString("gistId", "") ?: "")
                }
                if (!encPrefs.contains("username") && legacy.contains("username")) {
                    editor.putString("username", legacy.getString("username", "") ?: "")
                }
                if (!encPrefs.contains("enabled") && legacy.contains("enabled")) {
                    editor.putBoolean("enabled", legacy.getBoolean("enabled", false))
                }
                if (!encPrefs.contains("alarm0700") && legacy.contains("alarm0700")) {
                    editor.putBoolean("alarm0700", legacy.getBoolean("alarm0700", true))
                }
                if (!encPrefs.contains("alarm1900") && legacy.contains("alarm1900")) {
                    editor.putBoolean("alarm1900", legacy.getBoolean("alarm1900", true))
                }
                if (!encPrefs.contains("skipOffDays") && legacy.contains("skipOffDays")) {
                    editor.putBoolean("skipOffDays", legacy.getBoolean("skipOffDays", true))
                }
                editor.apply()
                legacy.edit().clear().apply()
                context.deleteSharedPreferences(LEGACY_PREFS_NAME)
            }
            return encPrefs
        }
    }

    fun loadLocal(): AppData {
        return try {
            if (dataFile.exists()) {
                val parsed = gson.fromJson(dataFile.readText(Charsets.UTF_8), AppData::class.java)
                if (parsed != null && parsed.exams.isNotEmpty()) {
                    val cad = parsed.exams.firstOrNull { it.id == "exam-servicenow-cad" }
                    if (cad != null && cad.cadPlanVersion < 3) {
                        val fresh = SeedData.createCadExam()
                        val cleanedNotes = cad.wrongNotes.filterNot { it.source == "기본 필수 암기" }
                        val upgradedExams = parsed.exams.map { ex ->
                            if (ex.id == "exam-servicenow-cad") {
                                ex.copy(
                                    cadPlanVersion = 3,
                                    startDate = fresh.startDate,
                                    description = fresh.description,
                                    weekTitles = fresh.weekTitles,
                                    schedule = fresh.schedule,
                                    wrongNotes = cleanedNotes
                                )
                            } else ex
                        }
                        saveLocal(parsed.copy(exams = upgradedExams), stampTime = true)
                    } else {
                        parsed
                    }
                } else AppData()
            } else {
                AppData().also { saveLocal(it, stampTime = false) }
            }
        } catch (_: Exception) {
            AppData()
        }
    }

    fun saveLocal(data: AppData, stampTime: Boolean = true): AppData {
        val next = if (stampTime) data.copy(updatedAt = nowIsoUtc()) else data
        dataFile.writeText(gson.toJson(next), Charsets.UTF_8)
        return next
    }

    fun getToken(): String = prefs.getString("token", "") ?: ""
    fun getGistId(): String = prefs.getString("gistId", "") ?: ""
    fun getUsername(): String = prefs.getString("username", "") ?: ""
    fun isSyncEnabled(): Boolean = prefs.getBoolean("enabled", false) && getToken().isNotBlank() && getGistId().isNotBlank()
    fun isAlarm0700(): Boolean = prefs.getBoolean("alarm0700", true)
    fun isAlarm1900(): Boolean = prefs.getBoolean("alarm1900", true)
    fun isSkipOffDays(): Boolean = prefs.getBoolean("skipOffDays", true)

    fun saveAlarmPrefs(a07: Boolean, a19: Boolean, skipOff: Boolean) {
        prefs.edit().putBoolean("alarm0700", a07).putBoolean("alarm1900", a19).putBoolean("skipOffDays", skipOff).apply()
    }

    fun disconnectGitHub() {
        prefs.edit().putBoolean("enabled", false).putString("token", "").putString("gistId", "").putString("username", "").apply()
    }

    private fun ghReq(method: String, path: String, token: String, bodyJson: String? = null): String {
        val builder = Request.Builder()
            .url("https://api.github.com$path")
            .header("Accept", "application/vnd.github+json")
            .header("Authorization", "Bearer $token")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .header("User-Agent", "CertPrepStudio-Android/1.0")
        when (method) {
            "GET" -> builder.get()
            "POST" -> builder.post((bodyJson ?: "{}").toRequestBody(JSON_MEDIA))
            "PATCH" -> builder.patch((bodyJson ?: "{}").toRequestBody(JSON_MEDIA))
        }
        http.newCall(builder.build()).execute().use { res ->
            val str = res.body?.string() ?: ""
            if (!res.isSuccessful) {
                if (res.code == 401) throw Exception("GitHub 토큰이 유효하지 않습니다. (gist 권한 확인)")
                throw Exception("GitHub API 오류 (${res.code})")
            }
            return str
        }
    }

    suspend fun connectGitHub(rawToken: String, localData: AppData): Pair<String, AppData> = withContext(Dispatchers.IO) {
        val token = rawToken.trim()
        if (token.isBlank()) throw Exception("GitHub 토큰을 입력해 주세요.")

        val userObj = JsonParser.parseString(ghReq("GET", "/user", token)).asJsonObject
        val username = userObj.get("login")?.asString ?: "user"

        // Auto-discover existing certprep-studio-data.json Secret Gist
        var gistId = ""
        val gistsArr = JsonParser.parseString(ghReq("GET", "/gists?per_page=100", token)).asJsonArray
        for (el in gistsArr) {
            val g = el.asJsonObject
            val files = g.getAsJsonObject("files")
            if (files != null && files.has(GIST_FILE)) {
                gistId = g.get("id").asString
                break
            }
        }

        var createdNew = false
        if (gistId.isBlank()) {
            val payload = JsonObject().apply {
                addProperty("description", "CertPrep Studio — 자격증 스터디 플래너 자동 동기화 (Private)")
                addProperty("public", false)
                add("files", JsonObject().apply {
                    add(GIST_FILE, JsonObject().apply {
                        addProperty("content", gson.toJson(localData))
                    })
                })
            }
            val created = JsonParser.parseString(ghReq("POST", "/gists", token, payload.toString())).asJsonObject
            gistId = created.get("id").asString
            createdNew = true
        }

        prefs.edit()
            .putBoolean("enabled", true)
            .putString("token", token)
            .putString("gistId", gistId)
            .putString("username", username)
            .apply()

        if (createdNew) {
            Pair("@$username 비공개 Gist 생성 및 연결 완료!", localData)
        } else {
            syncNow(localData)
        }
    }

    suspend fun syncNow(localData: AppData): Pair<String, AppData> = withContext(Dispatchers.IO) {
        if (!isSyncEnabled()) return@withContext Pair("미연결", localData)
        val token = getToken()
        val gistId = getGistId()
        val encodedGistId = Uri.encode(gistId)
        val gistObj = JsonParser.parseString(ghReq("GET", "/gists/$encodedGistId", token)).asJsonObject
        val fileObj = gistObj.getAsJsonObject("files")?.getAsJsonObject(GIST_FILE)
        var remoteContent = fileObj?.get("content")?.asString ?: ""
        if (fileObj?.get("truncated")?.asBoolean == true) {
            val rawUrl = fileObj.get("raw_url")?.asString
            if (!rawUrl.isNullOrBlank()) {
                http.newCall(Request.Builder().url(rawUrl).build()).execute().use { r ->
                    if (r.isSuccessful) remoteContent = r.body?.string() ?: remoteContent
                }
            }
        }

        val remoteData = try {
            if (remoteContent.isNotBlank()) gson.fromJson(remoteContent, AppData::class.java) else null
        } catch (_: Exception) { null }

        val localMs = parseEpoch(localData.updatedAt)
        val remoteMs = if (remoteData != null) parseEpoch(remoteData.updatedAt) else 0L

        if (remoteData == null || remoteData.exams.isEmpty() || localMs > remoteMs) {
            pushRemote(token, gistId, localData)
            Pair("클라우드에 최신 데이터 저장 완료 ✓", localData)
        } else if (remoteMs > localMs) {
            val saved = saveLocal(remoteData, stampTime = false)
            Pair("클라우드 최신 데이터 불러옴 ✓", saved)
        } else {
            Pair("이미 최신 상태입니다 ✓", localData)
        }
    }

    suspend fun pushIfConnected(localData: AppData) = withContext(Dispatchers.IO) {
        if (!isSyncEnabled()) return@withContext
        try {
            pushRemote(getToken(), getGistId(), localData)
        } catch (_: Exception) { }
    }

    private fun pushRemote(token: String, gistId: String, data: AppData) {
        val payload = JsonObject().apply {
            addProperty("description", "CertPrep Studio — 자격증 스터디 플래너 자동 동기화 (Private)")
            add("files", JsonObject().apply {
                add(GIST_FILE, JsonObject().apply {
                    addProperty("content", gson.toJson(data))
                })
            })
        }
        val encodedGistId = Uri.encode(gistId)
        ghReq("PATCH", "/gists/$encodedGistId", token, payload.toString())
    }

    private fun parseEpoch(iso: String?): Long = try {
        if (iso.isNullOrBlank()) 0L else Instant.parse(iso).toEpochMilli()
    } catch (_: Exception) { 0L }
}

// ==================== UDEMY HISTORY PARSER ====================
data class ParsedUdemyItem(
    val number: Int,
    val isCorrect: Boolean,
    val question: String,
    val options: List<WrongOption>,
    val correctAnswer: String,
    val wrongAnswer: String,
    val keyPoint: String,
    val domainId: String,
    val matchedNoteId: String?
)

data class UdemyAnalysisResult(
    val items: List<ParsedUdemyItem>,
    val total: Int,
    val correctCount: Int,
    val wrongCount: Int,
    val accuracyPct: Double,
    val newWrongCount: Int,
    val repeatWrongCount: Int,
    val suggestedTestId: String?,
    val suggestedRoundIdx: Int
)

object UdemyParser {
    private val markers = mapOf(
        "답변이 옳습니다" to Pair(true, true),
        "선택이 옳습니다" to Pair(true, true),
        "정답" to Pair(true, false),
        "선택 수정" to Pair(true, false),
        "올바른 선택" to Pair(true, false),
        "답변이 틀립니다" to Pair(false, true),
        "선택이 틀립니다" to Pair(false, true),
        "your answer is correct" to Pair(true, true),
        "your selection is correct" to Pair(true, true),
        "correct answer" to Pair(true, false),
        "correct selection" to Pair(true, false),
        "your answer is incorrect" to Pair(false, true),
        "your selection is incorrect" to Pair(false, true)
    )

    private fun normalizeMarker(line: String): String =
        line.trim().lowercase().trimEnd(':', '.', '!').trim()

    private fun parseOptExpHeader(line: String): String? {
        val m = Regex("""^(?:설명|explanation)(?:\s*[:：]\s*(.*))?$""", RegexOption.IGNORE_CASE).matchEntire(line.trim())
            ?: return null
        return m.groupValues[1].trim()
    }

    private fun isQuestionEndLine(line: String): Boolean =
        Regex("""(?:\?|？|:|\((?:select|choose)\s+[^)]+\)|(?:개\s*선택|고르시오)\.?)\s*$""", RegexOption.IGNORE_CASE)
            .containsMatchIn(line.trim())

    private fun splitBlockExplanation(block: String): Pair<String, String> {
        val overallMatch = Regex("""(?:^|\n)\s*(?:전반적인\s*설명|Overall\s+explanation)\s*[:：]?\s*(?=\n|$)""", RegexOption.IGNORE_CASE)
            .find(block)
        if (overallMatch != null) {
            val bodyPart = block.substring(0, overallMatch.range.first).trim()
            val expPart = block.substring(overallMatch.range.last + 1).trim()
            return Pair(bodyPart, expPart)
        }

        val rawLines = block.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
        val expIndices = rawLines.indices.filter { parseOptExpHeader(rawLines[it]) != null }
        if (expIndices.size == 1) {
            val expIdx = expIndices.first()
            val isEnglishExp = rawLines[expIdx].startsWith("explanation", ignoreCase = true)
            val hasMarkerAfter = rawLines.drop(expIdx + 1).any { markers.containsKey(normalizeMarker(it)) }
            if (isEnglishExp && !hasMarkerAfter && expIdx >= 2) {
                val inline = parseOptExpHeader(rawLines[expIdx]) ?: ""
                val rest = rawLines.drop(expIdx + 1).toMutableList()
                if (inline.isNotEmpty()) rest.add(0, inline)
                return Pair(rawLines.take(expIdx).joinToString("\n"), rest.joinToString("\n").trim())
            }
        }
        return Pair(block.trim(), "")
    }

    private fun parseQuestionBody(bodyPart: String): Pair<String, List<WrongOption>> {
        val bodyLines = bodyPart.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
        if (bodyLines.isEmpty()) return Pair("", emptyList())

        val firstMarkerIdx = bodyLines.indexOfFirst { markers.containsKey(normalizeMarker(it)) }
        val firstExpIdx = bodyLines.indexOfFirst { parseOptExpHeader(it) != null }

        var qEndIdx = 0
        if (bodyLines.size > 1) {
            qEndIdx = when {
                firstExpIdx >= 0 && (firstMarkerIdx < 0 || firstExpIdx < firstMarkerIdx) ->
                    if (firstExpIdx >= 2) firstExpIdx - 2 else 0
                firstMarkerIdx == 1 -> 0
                firstMarkerIdx > 1 -> {
                    var found = -1
                    for (j in (firstMarkerIdx - 1) downTo 0) {
                        if (isQuestionEndLine(bodyLines[j])) {
                            found = j
                            break
                        }
                    }
                    if (found >= 0) found else 0
                }
                else -> 0
            }
        }

        val qText = bodyLines.take(qEndIdx + 1).joinToString("\n")
        val options = mutableListOf<WrongOption>()
        var pending: Pair<Boolean, Boolean>? = null
        var hasCurrent = false
        var inExplanation = false
        val expBuffer = mutableListOf<String>()

        fun flushExplanation() {
            if (hasCurrent && inExplanation && options.isNotEmpty()) {
                val lastIdx = options.lastIndex
                options[lastIdx] = options[lastIdx].copy(explanation = expBuffer.joinToString("\n").trim())
            }
            inExplanation = false
            expBuffer.clear()
        }

        for (i in (qEndIdx + 1) until bodyLines.size) {
            val line = bodyLines[i]
            val mk = markers[normalizeMarker(line)]
            if (mk != null) {
                flushExplanation()
                pending = mk
                continue
            }

            val inlineExp = parseOptExpHeader(line)
            if (inlineExp != null) {
                if (inExplanation) {
                    if (expBuffer.isNotEmpty()) {
                        val nextOptText = expBuffer.removeAt(expBuffer.lastIndex)
                        if (hasCurrent && options.isNotEmpty()) {
                            val lastIdx = options.lastIndex
                            options[lastIdx] = options[lastIdx].copy(explanation = expBuffer.joinToString("\n").trim())
                        }
                        options.add(WrongOption(text = nextOptText, isCorrect = false, wasSelected = false, explanation = ""))
                        hasCurrent = true
                    }
                    expBuffer.clear()
                    if (inlineExp.isNotEmpty()) expBuffer.add(inlineExp)
                    inExplanation = true
                    continue
                }
                if (hasCurrent) {
                    inExplanation = true
                    expBuffer.clear()
                    if (inlineExp.isNotEmpty()) expBuffer.add(inlineExp)
                    continue
                }
            }

            if (Regex("""^(?:도메인|domain)\s*[:：]?$""", RegexOption.IGNORE_CASE).matches(line) && options.size >= 2) {
                flushExplanation()
                break
            }

            if (inExplanation) {
                expBuffer.add(line)
            } else {
                options.add(
                    WrongOption(
                        text = line,
                        isCorrect = pending?.first == true,
                        wasSelected = pending?.second == true,
                        explanation = ""
                    )
                )
                hasCurrent = true
                pending = null
            }
        }

        flushExplanation()
        return Pair(qText, options)
    }

    private val cadKeywords = mapOf(
        "designing and creating" to listOf("application scope", "guided application creator", "sys_metadata", "application file", "base table", "task", "cmdb", "studio", "protects applications", "app engine studio", "table builder", "zurich"),
        "user interface" to listOf("form designer", "client script", "ui policy", "ui action", "g_form", "\$m.do", "mobile", "ux", "business rule", "gs.getuserid", "gs.getproperty", "log_point", "glidesession", "getcurrentdomainid", "child table", "ui builder"),
        "security and restricting" to listOf("acl", "access control", "allow configuration", "application access", "cross-scope", "sn_g_app_creator", "role is required", "security"),
        "automation" to listOf("event", "eventqueue", "event registry", "inbound action", "email notification", "script action", "flow designer", "workflow", "scheduled script", "current and email"),
        "external data" to listOf("rest", "soap", "import set", "transform map", "coalesce", "xmldocument2", "json api", "response body", "web service"),
        "managing applications" to listOf("source control", "git", "repository", "branch", "stash", "commit", "update set", "publish", "source_control", "atf")
    )

    fun parse(rawText: String, exam: ExamData): UdemyAnalysisResult {
        val text = rawText.replace("\r\n", "\n").trim()
        val headerRegex = Regex("""(?:^|\n)\s*(?:질문|Question)\s*(\d+)\s*(정답|오답|건너뜀|생략됨|미답변|Correct|Incorrect|Skipped)\s*""", RegexOption.IGNORE_CASE)
        val matches = headerRegex.findAll(text).toList()
        if (matches.isEmpty()) {
            return UdemyAnalysisResult(emptyList(), 0, 0, 0, 0.0, 0, 0, null, 0)
        }

        val items = matches.mapIndexed { idx, m ->
            val start = m.range.last + 1
            val end = if (idx + 1 < matches.size) matches[idx + 1].range.first else text.length
            val block = text.substring(start, end).trim()
            val num = m.groupValues[1].toIntOrNull() ?: (idx + 1)
            val statusLower = m.groupValues[2].trim().lowercase()
            val isCorrect = statusLower == "정답" || statusLower == "correct"

            val (bodyPart, expText) = splitBlockExplanation(block)
            val (qText, options) = parseQuestionBody(bodyPart)

            val correctAns = options.filter { it.isCorrect }.map { it.text }
            val wrongSel = options.filter { !it.isCorrect && it.wasSelected }.map { it.text }
            val missed = options.filter { it.isCorrect && !it.wasSelected }.map { it.text }

            val fallbackExp = expText.ifBlank {
                options.filter { it.isCorrect && it.explanation.isNotBlank() }.joinToString("\n") { it.explanation }
            }

            val domId = classifyDomain(exam, qText, correctAns, fallbackExp)
            val keyPt = extractKeyPoint(fallbackExp, correctAns)
            val matched = if (!isCorrect) findDuplicate(exam, qText, correctAns) else null

            var wrongStr = wrongSel.joinToString(", ")
            if (missed.isNotEmpty() && correctAns.size > 1) {
                val mStr = "놓친 정답: ${missed.joinToString(", ")}"
                wrongStr = if (wrongStr.isBlank()) mStr else "$wrongStr ($mStr)"
            }

            ParsedUdemyItem(
                number = num,
                isCorrect = isCorrect,
                question = qText,
                options = options,
                correctAnswer = if (correctAns.isNotEmpty()) correctAns.joinToString(", ") else "(해설 참조)",
                wrongAnswer = wrongStr,
                keyPoint = keyPt,
                domainId = domId,
                matchedNoteId = matched?.id
            )
        }

        val total = items.size
        val correctCnt = items.count { it.isCorrect }
        val wrongCnt = total - correctCnt
        val acc = if (total > 0) Math.round(correctCnt * 1000.0 / total) / 10.0 else 0.0
        val repeatCnt = items.count { !it.isCorrect && it.matchedNoteId != null }
        val newCnt = items.count { !it.isCorrect && it.matchedNoteId == null }

        // Auto-match by exact question count (29, 44, 60, 80, 124)
        val exactTests = exam.practiceTests.filter { it.totalQuestions == total }
        var sugTestId = exactTests.firstOrNull()?.id ?: exam.practiceTests.firstOrNull()?.id
        var sugRound = 0
        if (exactTests.isNotEmpty()) {
            val maxR = maxOf(3, exam.roundCount)
            outer@ for (r in 0 until maxR) {
                for (pt in exactTests) {
                    if (pt.rounds.getOrNull(r) == null) {
                        sugTestId = pt.id
                        sugRound = r
                        break@outer
                    }
                }
            }
        }

        return UdemyAnalysisResult(items, total, correctCnt, wrongCnt, acc, newCnt, repeatCnt, sugTestId, sugRound)
    }

    private fun classifyDomain(exam: ExamData, q: String, ans: List<String>, exp: String): String {
        if (exam.domains.isEmpty()) return ""
        val combined = "$q ${ans.joinToString(" ")} ${exp.take(380)}".lowercase()
        val qa = "$q ${ans.joinToString(" ")}".lowercase()
        var bestId = exam.domains.first().id
        var bestScore = -1.0
        for (d in exam.domains) {
            var score = 0.0
            val dn = d.name.lowercase()
            cadKeywords.forEach { (k, list) ->
                if (dn.contains(k)) {
                    list.forEach { kw ->
                        if (combined.contains(kw)) score += if (kw.length >= 10) 4.0 else 2.0
                        if (qa.contains(kw)) score += 3.0
                    }
                }
            }
            if (score > bestScore) {
                bestScore = score
                bestId = d.id
            }
        }
        return bestId
    }

    private fun extractKeyPoint(exp: String, ans: List<String>): String {
        val lines = exp.split("\n").map { it.trim() }.filter { it.isNotEmpty() && !it.startsWith("Source:", true) }
        val idx = lines.indexOfFirst { Regex("""^(how to remember|mnemonic)""", RegexOption.IGNORE_CASE).containsMatchIn(it) }
        if (idx >= 0) {
            val sb = StringBuilder()
            val first = lines[idx].replace(Regex("""^(how to remember|mnemonic)[:?\s]*""", RegexOption.IGNORE_CASE), "").trim()
            if (first.isNotEmpty()) sb.append(first).append(" ")
            for (i in (idx + 1) until lines.size) {
                if (Regex("""^(incorrect|correct|example|output|source)""", RegexOption.IGNORE_CASE).containsMatchIn(lines[i])) break
                sb.append(lines[i]).append(" ")
                if (sb.length > 160) break
            }
            val s = sb.toString().trim()
            if (s.length >= 10) return s.take(190)
        }
        return lines.firstOrNull { it.length > 18 }?.take(190) ?: "핵심 정답: ${ans.joinToString(", ")}"
    }

    private fun findDuplicate(exam: ExamData, q: String, ans: List<String>): WrongNote? {
        val ql = q.lowercase()
        val al = ans.joinToString(" ").lowercase()
        val codes = Regex("""[a-z0-9_$]+\.[a-z0-9_]+|xmldocument2|sys_metadata|eventqueue""", RegexOption.IGNORE_CASE)
            .findAll("$al $ql").map { it.value.lowercase() }.distinct().toList()
        var best: WrongNote? = null
        var bestScore = 0
        for (n in exam.wrongNotes) {
            val nq = n.question.lowercase()
            val na = n.correctAnswer.lowercase().replace("`", "")
            var sc = 0
            if (nq.trim() == ql.trim()) sc += 100
            codes.forEach { c ->
                if (na.contains(c)) sc += 35 else if (nq.contains(c)) sc += 20
            }
            val parts = al.split(Regex("""\band\b|,""")).map { it.trim() }.filter { it.length >= 4 }
            if (parts.size >= 2 && parts.all { na.contains(it) }) sc += 34
            if (sc >= 30 && sc > bestScore) {
                bestScore = sc
                best = n
            }
        }
        return best
    }
}

// ==================== WEAKNESS ANALYZER & NOTEBOOKLM BRIEFING GENERATOR ====================
data class DomainRisk(
    val domainId: String,
    val number: Int,
    val name: String,
    val weight: Int,
    val total: Int,
    val unmastered: Int,
    val doubleWrong: Int,
    val riskScore: Double,
    val level: String
)

data class MistakePattern(
    val id: String,
    val title: String,
    val count: Int,
    val advice: String
)

data class PodcastEpisode(
    val mode: String,
    val modeLabel: String,
    val title: String,
    val dDayLabel: String,
    val featuredCount: Int,
    val rankedDomains: List<DomainRisk>,
    val patterns: List<MistakePattern>,
    val notebookPrompt: String,
    val notebookSource: String
)

object PodcastBuilder {
    private fun cleanText(str: String?): String {
        return (str ?: "").replace("`", "").replace(Regex("""\s+"""), " ").trim()
    }

    private fun getModeLabel(mode: String): String = when (mode) {
        "brief" -> "시험 직전 초압축 브리핑"
        "all" -> "미암기 오답 전체 총정리"
        else -> "최우선 취약점 집중 공략"
    }

    fun buildPrompt(exam: ExamData, dDayLabel: String): String {
        val targetRate = if (exam.targetPassRate > 0) exam.targetPassRate else 90
        val examName = if (exam.fullName.isNotBlank() && exam.fullName != exam.title) {
            "${exam.title} (${exam.fullName})"
        } else {
            exam.title
        }
        return listOf(
            "한국어 2인 전문가 대담 형식으로 [$examName] 시험 합격 대비 오답 집중 팟캐스트를 진행해 주세요. (현재 시험일까지 $dDayLabel)",
            "",
            "[진행 역할 & 톤]",
            "- 진행자 A(학습 페이스메이커): 응시자 입장에서 헷갈리는 포인트를 짚고 질문을 던지며 흐름을 이끕니다.",
            "- 진행자 B(시니어 자격증 코치): 정답의 근거, 함정 오답과의 결정적 차이, 실전 소거법을 명쾌하게 해설합니다.",
            "",
            "[에피소드 구성 지침]",
            "1. 오프닝(30초): 현재 $dDayLabel, 덤프 평균 정답률과 목표 합격선(${targetRate}%)의 차이, 그리고 취약 영역 위험도 랭킹 1~2순위를 먼저 브리핑해 주세요.",
            "2. 2중 오답 집중 해부: 소스에서 '🔥 2중 오답' 또는 오답 횟수가 높은 문항부터 최우선으로 깊게 다뤄 주세요. 각 문항마다 [질문 핵심 -> 내가 고른 함정 오답이 왜 틀렸는지 -> 정답이 맞는 이유 -> 한 줄 암기 공식] 순서로 설명해 주세요.",
            "3. 영문 기술 용어 발음: API, 메서드, Role, 테이블명, 프로퍼티 등 영어 원문 용어는 정확히 영어로 발음하되 개념은 자연스러운 한국어로 풀어 주세요.",
            "4. 마무리 스피드 리콜(1분): 마지막에 핵심 문항 3~5개를 빠르게 질문하고 1초 쉬었다가 정답과 함정 포인트를 복창하며 마무리해 주세요."
        ).joinToString("\n")
    }

    fun build(exam: ExamData, stats: ExamStats, mode: String): PodcastEpisode {
        val dDay = computeDDayLabel(exam.targetDateTime)
        val modeLabel = getModeLabel(mode)
        val targetRate = if (exam.targetPassRate > 0) exam.targetPassRate else 90

        val ranked = exam.domains.map { d ->
            val dn = exam.wrongNotes.filter { it.domainId == d.id }
            val unm = dn.count { it.mastery != "mastered" }
            val dbl = dn.count { it.wrongCount >= 2 }
            val risk = dbl * 4.5 + unm * 2.0 + dn.sumOf { maxOf(1, it.wrongCount) } * 0.8 + if (dn.isNotEmpty()) d.weight * 0.08 else 0.0
            val lvl = when {
                dbl >= 2 || risk >= 12 -> "critical"
                dbl >= 1 || unm >= 3 || risk >= 6 -> "warning"
                unm >= 1 -> "watch"
                else -> "safe"
            }
            DomainRisk(
                domainId = d.id,
                number = d.number,
                name = d.name,
                weight = d.weight,
                total = dn.size,
                unmastered = unm,
                doubleWrong = dbl,
                riskScore = Math.round(risk * 10.0) / 10.0,
                level = lvl
            )
        }.sortedWith(compareByDescending<DomainRisk> { it.riskScore }.thenByDescending { it.weight })

        val patterns = mutableListOf<MistakePattern>()
        val trapCnt = exam.wrongNotes.count { it.myWrongAnswer.isNotBlank() }
        val multiCnt = exam.wrongNotes.count {
            Regex("""select\s*\d|2가지|3가지|놓친 정답""", RegexOption.IGNORE_CASE)
                .containsMatchIn("${it.question} ${it.myWrongAnswer} ${it.correctAnswer}")
        }
        val apiCnt = exam.wrongNotes.count {
            Regex("""role|역할|api|메서드|method|프로퍼티|property|플러그인|plugin|테이블|table|`[^`]+`""", RegexOption.IGNORE_CASE)
                .containsMatchIn("${it.question} ${it.correctAnswer}")
        }
        if (trapCnt > 0) {
            patterns.add(MistakePattern("trap", "유사 용어·함정 보기 혼동", trapCnt, "정답과 비슷해 보이는 오답 보기(예: 비슷한 API/Role명)를 나란히 비교해 소거하는 훈련이 필요합니다."))
        }
        if (multiCnt > 0) {
            patterns.add(MistakePattern("multi", "복수 선택(Select 2·3) 부분 누락", multiCnt, "확실한 오답부터 먼저 지우고, 선택해야 할 개수(2개/3개)를 끝까지 대조하는 소거법이 효과적입니다."))
        }
        if (apiCnt > 0) {
            patterns.add(MistakePattern("memorize", "정확한 명칭(Role · API · 프로퍼티) 암기", apiCnt, "스펠링 하나 차이로 갈리는 핵심 명칭은 팟캐스트 반복 청취와 플래시카드로 고착화하세요."))
        }

        val riskMap = ranked.associate { it.domainId to it.riskScore }
        val prioritized = exam.wrongNotes.sortedWith(
            compareByDescending<WrongNote> { it.wrongCount >= 2 }
                .thenByDescending { it.wrongCount }
                .thenByDescending { it.mastery != "mastered" }
                .thenByDescending { riskMap[it.domainId] ?: 0.0 }
        )

        val featured = when (mode) {
            "brief" -> prioritized.filter { it.mastery != "mastered" }.take(5).ifEmpty { prioritized.take(4) }
            "all" -> prioritized.filter { it.mastery != "mastered" }.ifEmpty { prioritized.take(10) }
            else -> {
                val doubles = prioritized.filter { it.wrongCount >= 2 }
                val others = prioritized.filter { it.wrongCount < 2 && it.mastery != "mastered" }
                val targetLen = maxOf(6, doubles.size + 3)
                (doubles + others).take(minOf(10, targetLen)).ifEmpty { prioritized.take(6) }
            }
        }

        val epTitle = "${exam.title} · $modeLabel"
        val prompt = buildPrompt(exam, dDay)
        val domMap = exam.domains.associate { it.id to "영역 ${it.number}. ${cleanText(it.name)}" }
        val nowStr = ZonedDateTime.now(ZoneId.of("Asia/Seoul")).format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"))
        val badge = exam.badge.ifBlank { "CERT" }

        val sb = StringBuilder()
        sb.appendLine("# [$badge] ${exam.title} — NotebookLM 심층 취약점 브리핑")
        sb.appendLine()
        sb.appendLine("- **자격증:** ${exam.fullName.ifBlank { exam.title }}")
        sb.appendLine("- **시험 D-Day:** $dDay (${exam.targetDateTime.ifBlank { "-" }})")
        sb.appendLine("- **브리핑 모드:** $modeLabel")
        sb.appendLine("- **생성 시각:** $nowStr")
        sb.appendLine()

        sb.appendLine("## 1. 현재 성적 및 합격선 진단")
        val avg = stats.avgDumpPct
        if (avg != null) {
            val gap = Math.round((targetRate - avg) * 10.0) / 10.0
            val statusTxt = if (avg >= targetRate) {
                "목표 합격선(${targetRate}%) 이상 도달 (+${Math.abs(gap)}%p 여유)"
            } else {
                "목표 합격선(${targetRate}%)까지 ${gap}%p 추가 향상 필요"
            }
            sb.appendLine("- **덤프 평균 정답률:** ${avg}% ($statusTxt)")
        } else {
            sb.appendLine("- **덤프 평균 정답률:** 미기록 (목표 합격선 ${targetRate}%)")
        }
        sb.appendLine("- **덤프 진행 현황:** 총 ${stats.totalTests}세트 중 ${stats.recordedTests}세트 응시 (목표 달성 ${stats.passedTests}세트)")
        sb.appendLine("- **누적 오답 노트:** 총 ${stats.totalWrongNotes}문항 (🔥 2중 이상 반복 오답 ${stats.doubleWrongCount}건 · 암기 완료 ${stats.masteredCount}건 / 암기율 ${stats.masteryPct}%)")
        sb.appendLine("- **이번 브리핑 선별 문항:** ${featured.size}문항")
        sb.appendLine()

        sb.appendLine("## 2. 취약 영역 위험도 랭킹")
        if (ranked.isNotEmpty()) {
            sb.appendLine("| 순위 | 영역 | 출제 비중 | 누적 오답 | 미암기 | 2중 오답 | 위험도 | 상태 |")
            sb.appendLine("| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |")
            ranked.forEachIndexed { idx, d ->
                val sev = when (d.level) {
                    "critical" -> "🔴 집중 보완"
                    "warning" -> "🟠 주의"
                    "watch" -> "🔵 점검"
                    else -> "🟢 양호"
                }
                sb.appendLine("| ${idx + 1} | 영역 ${d.number}. ${cleanText(d.name)} | ${d.weight}% | ${d.total}건 | ${d.unmastered}건 | ${d.doubleWrong}건 | ${d.riskScore} | $sev |")
            }
        } else {
            sb.appendLine("- 등록된 시험 영역 정보가 없습니다.")
        }
        sb.appendLine()

        sb.appendLine("## 3. 실수 패턴 정밀 진단")
        if (patterns.isNotEmpty()) {
            patterns.forEachIndexed { idx, p ->
                sb.appendLine("${idx + 1}. **${p.title} (${p.count}문항)**")
                sb.appendLine("   - 처방: ${p.advice}")
            }
        } else {
            sb.appendLine("- 아직 누적된 오답 패턴이 충분하지 않습니다. 오답이 쌓이면 자동 분석됩니다.")
        }
        sb.appendLine()

        sb.appendLine("## 4. 선택된 핵심 오답 문항 심층 분석 (${featured.size}문항)")
        if (featured.isNotEmpty()) {
            featured.forEachIndexed { idx, n ->
                val dl = domMap[n.domainId] ?: "핵심 영역"
                val wc = maxOf(1, n.wrongCount)
                val pTag = if (wc >= 2) "🔥 ${wc}중 오답 (최우선 집중)" else "${wc}회 오답"
                val mTag = if (n.mastery == "mastered") "암기 완료" else "미암기"

                sb.appendLine("### 문항 ${idx + 1}. [$dl] $pTag · $mTag")
                sb.appendLine("- **질문:** ${cleanText(n.question)}")
                sb.appendLine("- **정답:** ${cleanText(n.correctAnswer)}")
                if (n.myWrongAnswer.isNotBlank()) {
                    sb.appendLine("- **내가 고른 함정 오답:** ${cleanText(n.myWrongAnswer)}")
                }
                if (n.keyPoint.isNotBlank()) {
                    sb.appendLine("- **핵심 암기 포인트:** ${cleanText(n.keyPoint)}")
                }
                if (n.source.isNotBlank()) {
                    sb.appendLine("- **출처:** ${cleanText(n.source)}")
                }
                sb.appendLine("- **오답 횟수:** ${wc}회")
                sb.appendLine()
            }

            sb.appendLine("## 5. 마무리 스피드 리콜 퀴즈용 정답표")
            featured.take(6).forEachIndexed { idx, n ->
                val qClean = cleanText(n.question)
                val qShort = if (qClean.length > 85) qClean.take(82) + "..." else qClean
                val trap = if (n.myWrongAnswer.isNotBlank()) " (함정: ${cleanText(n.myWrongAnswer)})" else ""
                sb.appendLine("${idx + 1}. **Q:** $qShort -> **정답:** ${cleanText(n.correctAnswer)}$trap")
            }
        } else {
            sb.appendLine("- 현재 등록된 오답 문항이 없습니다. 유데미 풀이를 붙여넣거나 오답을 등록하면 자동 생성됩니다.")
        }

        return PodcastEpisode(
            mode = mode,
            modeLabel = modeLabel,
            title = epTitle,
            dDayLabel = dDay,
            featuredCount = featured.size,
            rankedDomains = ranked,
            patterns = patterns,
            notebookPrompt = prompt,
            notebookSource = sb.toString()
        )
    }
}
