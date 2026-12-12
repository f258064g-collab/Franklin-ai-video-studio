package com.example.data.ai

import android.graphics.Bitmap
import android.util.Log
import com.example.data.model.CameraMovement
import com.example.data.model.PromptEnhancementResult
import com.example.data.model.VisualStyle
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

private const val TAG = "PromptAssistantRepo"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
)

class PromptAssistantRepository {

    private val promptSchema = Schema.obj(
        properties = mapOf(
            "enhancedPrompt" to Schema.string(
                description = "A rich, cohesive master prompt ready for a high-end AI video generator combining scene, motion, camera, lighting, environment, and VFX."
            ),
            "sceneDescription" to Schema.string(description = "Detailed visual composition and setting."),
            "subjectMovement" to Schema.string(description = "Specific subject actions, expressions, and body or object physics."),
            "cameraDirection" to Schema.string(description = "Lens choice, framing, angle, and camera motion path."),
            "lightingMood" to Schema.string(description = "Key light, rim light, color temperature, shadows, and atmosphere."),
            "environmentDetails" to Schema.string(description = "Background motion, weather, textures, and ambient particles."),
            "visualEffects" to Schema.string(description = "Depth of field, motion blur, reflections, lens flares, or stylization."),
            "cinematicNotes" to Schema.string(description = "Color grade, pacing, and director notes."),
            "recommendedStyle" to Schema.enumeration(
                values = VisualStyle.entries.map { it.wireValue },
                description = "Best matching visual style preset."
            ),
            "recommendedCamera" to Schema.enumeration(
                values = CameraMovement.entries.map { it.wireValue },
                description = "Best matching camera movement preset."
            ),
            "recommendedDuration" to Schema.integer(
                description = "Recommended clip duration in seconds: 5, 8, 10, or 15."
            )
        )
    )

    private fun buildSystemInstruction() = content {
        text(
            "You are the Lead AI Cinematographer & Prompt Director for Franklin AI Video Studio. " +
                "Transform concise user ideas or image-animation requests into production-ready, cinematic AI video prompts. " +
                "Always preserve the recognizable identity of any subject in uploaded images while specifying realistic micro-expressions, " +
                "natural physics, camera choreography, volumetric lighting, and environmental motion."
        )
    }

    private fun buildConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = promptSchema
        maxOutputTokens = 4096
        thinkingConfig = thinkingConfig {
            thinkingLevel = level
        }
    }

    private val primaryModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-hydrogen",
            generationConfig = buildConfig(ThinkingLevel.LOW),
            systemInstruction = buildSystemInstruction()
        )
    }

    private val fallbackModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-3.5-flash-lite",
            generationConfig = buildConfig(ThinkingLevel.MINIMAL),
            systemInstruction = buildSystemInstruction()
        )
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) return true
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primaryModel) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) throw e
            Log.w(TAG, "Primary model hit transient failure; falling back", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallbackModel) }
    }

    suspend fun enhanceTextPrompt(
        rawPrompt: String,
        style: VisualStyle,
        camera: CameraMovement,
        durationSeconds: Int,
        aspectRatio: String,
        motionIntensity: Int
    ): Result<PromptEnhancementResult> {
        return try {
            val userInstruction = """
                Expand and elevate this video concept into a cinema-grade AI video generation prompt.
                User concept: "$rawPrompt"
                Target visual style: ${style.wireValue}
                Target camera movement: ${camera.wireValue}
                Target duration: ${durationSeconds}s
                Aspect ratio: $aspectRatio
                Motion intensity: $motionIntensity / 100
            """.trimIndent()

            val jsonString = runWithFallback { model ->
                val buffer = StringBuilder()
                model.generateContentStream(userInstruction).collect { chunk ->
                    buffer.append(chunk.text.orEmpty())
                }
                buffer.toString()
            }

            if (jsonString.isBlank()) {
                return Result.failure(IllegalStateException("AI Prompt Assistant returned an empty response."))
            }
            Result.success(parseEnhancementJson(jsonString, style, camera, durationSeconds))
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Prompt enhancement timed out after fallback", e)
            Result.failure(Exception("AI Prompt Assistant timed out. Please try again."))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Prompt enhancement failed", e)
            Result.failure(e)
        }
    }

    suspend fun enhanceImageToVideoPrompt(
        bitmap: Bitmap,
        motionInstruction: String,
        style: VisualStyle,
        camera: CameraMovement,
        durationSeconds: Int,
        motionIntensity: Int
    ): Result<PromptEnhancementResult> {
        return try {
            val scaledBitmap = scaleBitmapForInlinePayload(bitmap, maxDim = 1024)
            val multimodalPrompt = content {
                image(scaledBitmap)
                text(
                    """
                    Analyze this reference image and craft an Image-to-Video animation prompt that strictly preserves the subject's recognizable appearance, outfit, and key features.
                    User animation instruction: "${motionInstruction.ifBlank { "Bring this scene to life with subtle natural movement and cinematic camera parallax." }}"
                    Target visual style: ${style.wireValue}
                    Target camera movement: ${camera.wireValue}
                    Duration: ${durationSeconds}s
                    Motion intensity: $motionIntensity / 100
                    """.trimIndent()
                )
            }

            val jsonString = runWithFallback { model ->
                val buffer = StringBuilder()
                model.generateContentStream(multimodalPrompt).collect { chunk ->
                    buffer.append(chunk.text.orEmpty())
                }
                buffer.toString()
            }

            if (jsonString.isBlank()) {
                return Result.failure(IllegalStateException("AI Prompt Assistant returned an empty response."))
            }
            Result.success(parseEnhancementJson(jsonString, style, camera, durationSeconds))
        } catch (e: TimeoutCancellationException) {
            Log.e(TAG, "Image-to-Video prompt analysis timed out", e)
            Result.failure(Exception("Image analysis timed out. Please try again."))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Image-to-Video prompt analysis failed", e)
            Result.failure(e)
        }
    }

    private fun parseEnhancementJson(
        jsonString: String,
        fallbackStyle: VisualStyle,
        fallbackCamera: CameraMovement,
        fallbackDuration: Int
    ): PromptEnhancementResult {
        val json = JSONObject(jsonString)
        val rawDuration = json.optInt("recommendedDuration", fallbackDuration)
        val normalizedDuration = listOf(5, 8, 10, 15).minByOrNull { kotlin.math.abs(it - rawDuration) } ?: fallbackDuration
        return PromptEnhancementResult(
            enhancedPrompt = json.optString("enhancedPrompt").ifBlank { json.optString("sceneDescription") },
            sceneDescription = json.optString("sceneDescription"),
            subjectMovement = json.optString("subjectMovement"),
            cameraDirection = json.optString("cameraDirection"),
            lightingMood = json.optString("lightingMood"),
            environmentDetails = json.optString("environmentDetails"),
            visualEffects = json.optString("visualEffects"),
            cinematicNotes = json.optString("cinematicNotes"),
            recommendedStyle = VisualStyle.entries.firstOrNull {
                it.wireValue == json.optString("recommendedStyle")
            } ?: fallbackStyle,
            recommendedCamera = CameraMovement.entries.firstOrNull {
                it.wireValue == json.optString("recommendedCamera")
            } ?: fallbackCamera,
            recommendedDuration = normalizedDuration
        )
    }

    private fun scaleBitmapForInlinePayload(bitmap: Bitmap, maxDim: Int): Bitmap {
        val width = bitmap.width
        val height = bitmap.height
        if (width <= maxDim && height <= maxDim) return bitmap
        val ratio = minOf(maxDim.toFloat() / width, maxDim.toFloat() / height)
        val targetW = (width * ratio).toInt().coerceAtLeast(1)
        val targetH = (height * ratio).toInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
    }
}
