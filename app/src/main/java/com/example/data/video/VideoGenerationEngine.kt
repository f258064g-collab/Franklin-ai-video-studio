package com.example.data.video

import com.example.data.model.AppSettings
import com.example.data.model.GenerationMode
import com.example.data.model.GenerationStatus
import com.example.data.model.VideoProviderType
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class VideoGenerationRequest(
    val mode: GenerationMode,
    val prompt: String,
    val motionInstruction: String?,
    val referenceImagesBase64: List<String>,
    val durationSeconds: Int,
    val aspectRatio: String,
    val quality: String,
    val cameraMovement: String,
    val visualStyle: String,
    val motionIntensity: Int,
    val extendFromVideoUrl: String? = null
)

sealed interface VideoSubmissionResult {
    data class Submitted(
        val providerName: String,
        val providerJobId: String,
        val initialStatus: GenerationStatus,
        val progressPercent: Int,
        val immediateVideoUrl: String? = null
    ) : VideoSubmissionResult

    data class ConfigurationRequired(
        val providerName: String,
        val reason: String
    ) : VideoSubmissionResult

    data class Failed(
        val providerName: String,
        val errorMessage: String
    ) : VideoSubmissionResult
}

data class VideoJobStatusResult(
    val status: GenerationStatus,
    val progressPercent: Int,
    val videoUrl: String? = null,
    val errorMessage: String? = null
)

interface VideoGenerationProvider {
    val providerType: VideoProviderType
    suspend fun submitJob(
        endpointBaseUrl: String,
        apiKey: String,
        request: VideoGenerationRequest
    ): VideoSubmissionResult

    suspend fun pollJob(
        endpointBaseUrl: String,
        apiKey: String,
        jobId: String
    ): VideoJobStatusResult
}

class StandardRestVideoProvider(
    override val providerType: VideoProviderType,
    private val client: OkHttpClient
) : VideoGenerationProvider {

    override suspend fun submitJob(
        endpointBaseUrl: String,
        apiKey: String,
        request: VideoGenerationRequest
    ): VideoSubmissionResult = withContext(Dispatchers.IO) {
        val normalizedBase = endpointBaseUrl.trim().trimEnd('/')
        if (normalizedBase.isBlank() || (!normalizedBase.startsWith("https://") && !normalizedBase.startsWith("http://"))) {
            return@withContext VideoSubmissionResult.ConfigurationRequired(
                providerName = providerType.displayName,
                reason = "No live AI video backend URL is configured for ${providerType.displayName}. " +
                    "Configure your studio video proxy endpoint in Settings (or Admin Engine Config) to render real MP4 outputs. " +
                    "Franklin AI never simulates fake videos."
            )
        }

        try {
            val payload = JSONObject().apply {
                put("provider", providerType.wireValue)
                put("mode", request.mode.wireValue)
                put("prompt", request.prompt)
                request.motionInstruction?.takeIf { it.isNotBlank() }?.let { put("motionInstruction", it) }
                put("durationSeconds", request.durationSeconds)
                put("aspectRatio", request.aspectRatio)
                put("quality", request.quality)
                put("cameraMovement", request.cameraMovement)
                put("visualStyle", request.visualStyle)
                put("motionIntensity", request.motionIntensity)
                request.extendFromVideoUrl?.takeIf { it.isNotBlank() }?.let { put("extendFromVideoUrl", it) }
                if (request.referenceImagesBase64.isNotEmpty()) {
                    put("referenceImages", JSONArray(request.referenceImagesBase64))
                }
            }

            val reqBuilder = Request.Builder()
                .url("$normalizedBase/videos/generate")
                .post(payload.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
                .header("Accept", "application/json")
            if (apiKey.isNotBlank()) {
                reqBuilder.header("Authorization", "Bearer $apiKey")
            }

            client.newCall(reqBuilder.build()).execute().use { response ->
                val bodyText = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    return@withContext VideoSubmissionResult.Failed(
                        providerName = providerType.displayName,
                        errorMessage = "Provider HTTP ${response.code}: ${bodyText.take(240).ifBlank { response.message }}"
                    )
                }
                val json = JSONObject(bodyText)
                val jobId = json.optString("jobId").ifBlank { json.optString("id") }
                if (jobId.isBlank()) {
                    return@withContext VideoSubmissionResult.Failed(
                        providerName = providerType.displayName,
                        errorMessage = "Video backend response did not include a jobId."
                    )
                }
                val rawStatus = json.optString("status", "PROCESSING").uppercase()
                val mappedStatus = when (rawStatus) {
                    "COMPLETED", "SUCCEEDED", "READY" -> GenerationStatus.COMPLETED
                    "FAILED", "ERROR" -> GenerationStatus.FAILED
                    "QUEUED" -> GenerationStatus.QUEUED
                    else -> GenerationStatus.PROCESSING
                }
                val videoUrl = json.optString("videoUrl").takeIf { it.isNotBlank() }
                val progress = json.optInt("progressPercent", if (mappedStatus == GenerationStatus.COMPLETED) 100 else 15)
                VideoSubmissionResult.Submitted(
                    providerName = providerType.displayName,
                    providerJobId = jobId,
                    initialStatus = mappedStatus,
                    progressPercent = progress.coerceIn(0, 100),
                    immediateVideoUrl = videoUrl
                )
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            VideoSubmissionResult.Failed(
                providerName = providerType.displayName,
                errorMessage = "Unable to reach video backend ($normalizedBase): ${e.localizedMessage ?: "Network error"}"
            )
        }
    }

    override suspend fun pollJob(
        endpointBaseUrl: String,
        apiKey: String,
        jobId: String
    ): VideoJobStatusResult = withContext(Dispatchers.IO) {
        val normalizedBase = endpointBaseUrl.trim().trimEnd('/')
        if (normalizedBase.isBlank()) {
            return@withContext VideoJobStatusResult(
                status = GenerationStatus.CONFIG_REQUIRED,
                progressPercent = 0,
                errorMessage = "Video endpoint URL is missing."
            )
        }
        try {
            val reqBuilder = Request.Builder()
                .url("$normalizedBase/videos/jobs/$jobId")
                .get()
                .header("Accept", "application/json")
            if (apiKey.isNotBlank()) {
                reqBuilder.header("Authorization", "Bearer $apiKey")
            }

            client.newCall(reqBuilder.build()).execute().use { response ->
                val bodyText = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    return@withContext VideoJobStatusResult(
                        status = GenerationStatus.FAILED,
                        progressPercent = 0,
                        errorMessage = "Polling failed (HTTP ${response.code}): ${bodyText.take(200)}"
                    )
                }
                val json = JSONObject(bodyText)
                val rawStatus = json.optString("status", "PROCESSING").uppercase()
                val mappedStatus = when (rawStatus) {
                    "COMPLETED", "SUCCEEDED", "READY" -> GenerationStatus.COMPLETED
                    "FAILED", "ERROR" -> GenerationStatus.FAILED
                    "QUEUED" -> GenerationStatus.QUEUED
                    else -> GenerationStatus.PROCESSING
                }
                val progress = json.optInt("progressPercent", if (mappedStatus == GenerationStatus.COMPLETED) 100 else 45)
                val videoUrl = json.optString("videoUrl").takeIf { it.isNotBlank() }
                val err = json.optString("errorMessage").takeIf { it.isNotBlank() }
                VideoJobStatusResult(
                    status = mappedStatus,
                    progressPercent = progress.coerceIn(0, 100),
                    videoUrl = videoUrl,
                    errorMessage = err
                )
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            VideoJobStatusResult(
                status = GenerationStatus.FAILED,
                progressPercent = 0,
                errorMessage = "Status check failed: ${e.localizedMessage ?: "Network error"}"
            )
        }
    }
}

class VideoGenerationEngine {
    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(45, TimeUnit.SECONDS)
        .build()

    private val providers: Map<VideoProviderType, VideoGenerationProvider> = mapOf(
        VideoProviderType.RUNWAY to StandardRestVideoProvider(VideoProviderType.RUNWAY, httpClient),
        VideoProviderType.KLING to StandardRestVideoProvider(VideoProviderType.KLING, httpClient),
        VideoProviderType.CUSTOM_PROXY to StandardRestVideoProvider(VideoProviderType.CUSTOM_PROXY, httpClient)
    )

    fun resolveProvider(
        studioSettings: AppSettings?,
        localConfig: LocalProviderConfig
    ): Pair<VideoGenerationProvider, String> {
        val providerType = VideoProviderType.fromWire(
            studioSettings?.providerType?.takeIf { it.isNotBlank() } ?: localConfig.preferredProviderId
        )
        val endpoint = localConfig.customEndpointOverride.takeIf { it.isNotBlank() }
            ?: studioSettings?.apiEndpointUrl.orEmpty()
        return (providers[providerType] ?: providers.getValue(VideoProviderType.CUSTOM_PROXY)) to endpoint
    }

    suspend fun submit(
        studioSettings: AppSettings?,
        localConfig: LocalProviderConfig,
        request: VideoGenerationRequest
    ): VideoSubmissionResult {
        val (provider, endpoint) = resolveProvider(studioSettings, localConfig)
        return provider.submitJob(
            endpointBaseUrl = endpoint,
            apiKey = localConfig.apiToken,
            request = request
        )
    }

    suspend fun poll(
        studioSettings: AppSettings?,
        localConfig: LocalProviderConfig,
        providerName: String,
        jobId: String
    ): VideoJobStatusResult {
        val matchedType = VideoProviderType.entries.firstOrNull { it.displayName == providerName }
            ?: VideoProviderType.fromWire(studioSettings?.providerType ?: localConfig.preferredProviderId)
        val endpoint = localConfig.customEndpointOverride.takeIf { it.isNotBlank() }
            ?: studioSettings?.apiEndpointUrl.orEmpty()
        val provider = providers[matchedType] ?: providers.getValue(VideoProviderType.CUSTOM_PROXY)
        return provider.pollJob(
            endpointBaseUrl = endpoint,
            apiKey = localConfig.apiToken,
            jobId = jobId
        )
    }
}
