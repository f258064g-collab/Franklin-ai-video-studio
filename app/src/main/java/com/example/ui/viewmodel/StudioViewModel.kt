package com.example.ui.viewmodel

import android.app.DownloadManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.ai.PromptAssistantRepository
import com.example.data.firestore.StudioRepository
import com.example.data.model.AppSettings
import com.example.data.model.AspectRatioOption
import com.example.data.model.CameraMovement
import com.example.data.model.GenerationMode
import com.example.data.model.GenerationStatus
import com.example.data.model.PromptEnhancementResult
import com.example.data.model.QualityPreset
import com.example.data.model.UserProfile
import com.example.data.model.UserReport
import com.example.data.model.VideoGeneration
import com.example.data.model.VideoProviderType
import com.example.data.model.VisualStyle
import com.example.data.video.LocalProviderConfig
import com.example.data.video.ProviderConfigStore
import com.example.data.video.VideoGenerationEngine
import com.example.data.video.VideoGenerationRequest
import com.example.data.video.VideoSubmissionResult
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream

private const val TAG = "StudioViewModel"
private const val STOP_TIMEOUT_MS = 5000L

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

sealed interface PromptAssistUiState {
    data object Idle : PromptAssistUiState
    data object Loading : PromptAssistUiState
    data class Success(val result: PromptEnhancementResult) : PromptAssistUiState
    data class Error(val message: String) : PromptAssistUiState
}

data class SelectedReferenceImage(
    val uriString: String,
    val bitmap: Bitmap,
    val base64Payload: String
)

data class WorkspaceUiState(
    val mode: GenerationMode = GenerationMode.TEXT_TO_VIDEO,
    val prompt: String = "",
    val enhancedPromptApplied: String? = null,
    val motionInstruction: String = "",
    val referenceImages: List<SelectedReferenceImage> = emptyList(),
    val durationSeconds: Int = 5,
    val aspectRatio: AspectRatioOption = AspectRatioOption.RATIO_16_9,
    val quality: QualityPreset = QualityPreset.HIGH,
    val cameraMovement: CameraMovement = CameraMovement.CINEMATIC_CAMERA,
    val visualStyle: VisualStyle = VisualStyle.CINEMATIC,
    val motionIntensity: Int = 65,
    val showAdvancedSettings: Boolean = false,
    val isSubmitting: Boolean = false,
    val activePreviewGenerationId: String? = null,
    val bannerMessage: String? = null,
    val errorMessage: String? = null
)

class StudioViewModel(
    private val repository: StudioRepository,
    private val promptAssistant: PromptAssistantRepository,
    private val videoEngine: VideoGenerationEngine,
    private val providerConfigStore: ProviderConfigStore,
    val currentUserId: String,
    val currentUserEmail: String,
    val currentUserName: String,
    val currentUserPhotoUrl: String?,
    val isEmailVerified: Boolean
) : ViewModel() {

    private var activePollingJob: Job? = null

    val userProfile: StateFlow<UserProfile?> = repository.observeUserProfile(currentUserId)
        .catch { error ->
            unwrapFirestoreError(error, "observe profile")?.let {
                Log.w(TAG, "Profile stream error: $it")
            }
            emit(null)
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), null)

    val isAdmin: StateFlow<Boolean> = repository.observeIsAdmin(
        uid = currentUserId,
        email = currentUserEmail,
        emailVerified = isEmailVerified
    ).stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), false)

    val studioSettings: StateFlow<AppSettings> = repository.observeStudioSettings()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), AppSettings())

    val localProviderConfig: StateFlow<LocalProviderConfig> = providerConfigStore.configFlow
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), LocalProviderConfig())

    val generationsState: StateFlow<UiState<List<VideoGeneration>>> =
        repository.observeUserGenerations(currentUserId)
            .map<List<VideoGeneration>, UiState<List<VideoGeneration>>> { UiState.Success(it) }
            .catch { error ->
                val msg = unwrapFirestoreError(error, "Failed to load generations")
                    ?: return@catch
                emit(UiState.Error(msg))
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), UiState.Loading)

    val reportsState: StateFlow<UiState<List<UserReport>>> =
        repository.observeUserReports(currentUserId)
            .map<List<UserReport>, UiState<List<UserReport>>> { UiState.Success(it) }
            .catch { error ->
                val msg = unwrapFirestoreError(error, "Failed to load support reports")
                    ?: return@catch
                emit(UiState.Error(msg))
            }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), UiState.Loading)

    private val _workspace = MutableStateFlow(WorkspaceUiState())
    val workspace: StateFlow<WorkspaceUiState> = _workspace.asStateFlow()

    private val _promptAssistState = MutableStateFlow<PromptAssistUiState>(PromptAssistUiState.Idle)
    val promptAssistState: StateFlow<PromptAssistUiState> = _promptAssistState.asStateFlow()

    init {
        viewModelScope.launch {
            repository.ensureUserProfileExists(
                uid = currentUserId,
                displayName = currentUserName,
                email = currentUserEmail,
                photoUrl = currentUserPhotoUrl
            )
        }
    }

    private fun unwrapFirestoreError(error: Throwable, fallback: String): String? {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, fallback, rootError)
        return rootError.localizedMessage ?: fallback
    }

    fun setMode(mode: GenerationMode) {
        _workspace.update { it.copy(mode = mode, errorMessage = null) }
    }

    fun setPrompt(text: String) {
        _workspace.update { it.copy(prompt = text, errorMessage = null) }
    }

    fun setMotionInstruction(text: String) {
        _workspace.update { it.copy(motionInstruction = text, errorMessage = null) }
    }

    fun setDuration(seconds: Int) {
        _workspace.update { it.copy(durationSeconds = seconds) }
    }

    fun setAspectRatio(ratio: AspectRatioOption) {
        _workspace.update { it.copy(aspectRatio = ratio) }
    }

    fun setQuality(quality: QualityPreset) {
        _workspace.update { it.copy(quality = quality) }
    }

    fun setCameraMovement(camera: CameraMovement) {
        _workspace.update { it.copy(cameraMovement = camera) }
    }

    fun setVisualStyle(style: VisualStyle) {
        _workspace.update { it.copy(visualStyle = style) }
    }

    fun setMotionIntensity(intensity: Int) {
        _workspace.update { it.copy(motionIntensity = intensity.coerceIn(1, 100)) }
    }

    fun toggleAdvancedSettings() {
        _workspace.update { it.copy(showAdvancedSettings = !it.showAdvancedSettings) }
    }

    fun setActivePreviewGeneration(id: String?) {
        _workspace.update { it.copy(activePreviewGenerationId = id) }
    }

    fun clearBanner() {
        _workspace.update { it.copy(bannerMessage = null, errorMessage = null) }
    }

    fun applyExamplePrompt(prompt: String, style: VisualStyle, camera: CameraMovement) {
        _workspace.update {
            it.copy(
                mode = GenerationMode.TEXT_TO_VIDEO,
                prompt = prompt,
                visualStyle = style,
                cameraMovement = camera,
                errorMessage = null
            )
        }
    }

    fun addReferenceImages(context: Context, uris: List<Uri>) {
        if (uris.isEmpty()) return
        viewModelScope.launch {
            val decoded = withContext(Dispatchers.IO) {
                uris.take(4).mapNotNull { uri ->
                    runCatching {
                        val rawBitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                            ImageDecoder.decodeBitmap(
                                ImageDecoder.createSource(context.contentResolver, uri)
                            ) { decoder, _, _ ->
                                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                            }
                        } else {
                            @Suppress("DEPRECATION")
                            MediaStore.Images.Media.getBitmap(context.contentResolver, uri)
                        }
                        val scaled = scaleBitmap(rawBitmap, 768)
                        val out = ByteArrayOutputStream()
                        scaled.compress(Bitmap.CompressFormat.JPEG, 82, out)
                        val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
                        SelectedReferenceImage(
                            uriString = uri.toString(),
                            bitmap = scaled,
                            base64Payload = "data:image/jpeg;base64,$b64"
                        )
                    }.getOrNull()
                }
            }
            _workspace.update { state ->
                val merged = (state.referenceImages + decoded).take(4)
                state.copy(
                    mode = GenerationMode.IMAGE_TO_VIDEO,
                    referenceImages = merged,
                    errorMessage = null
                )
            }
        }
    }

    fun removeReferenceImage(uriString: String) {
        _workspace.update { state ->
            state.copy(referenceImages = state.referenceImages.filterNot { it.uriString == uriString })
        }
    }

    fun runPromptAssistant() {
        val current = _workspace.value
        if (!studioSettings.value.promptAssistantEnabled) {
            _promptAssistState.value = PromptAssistUiState.Error(
                "AI Prompt Assistant is currently disabled by studio administrators."
            )
            return
        }
        if (current.mode == GenerationMode.TEXT_TO_VIDEO && current.prompt.trim().length < 3) {
            _promptAssistState.value = PromptAssistUiState.Error(
                "Enter a short scene idea (at least 3 characters) for the AI Prompt Assistant to expand."
            )
            return
        }
        if (current.mode == GenerationMode.IMAGE_TO_VIDEO && current.referenceImages.isEmpty() && current.prompt.trim().length < 3) {
            _promptAssistState.value = PromptAssistUiState.Error(
                "Upload a reference image or describe the animation first."
            )
            return
        }

        viewModelScope.launch {
            _promptAssistState.value = PromptAssistUiState.Loading
            val result = if (current.mode == GenerationMode.IMAGE_TO_VIDEO && current.referenceImages.isNotEmpty()) {
                val leadImage = current.referenceImages.first().bitmap
                val instruction = buildString {
                    if (current.prompt.isNotBlank()) append(current.prompt.trim()).append(". ")
                    if (current.motionInstruction.isNotBlank()) append(current.motionInstruction.trim())
                }
                promptAssistant.enhanceImageToVideoPrompt(
                    bitmap = leadImage,
                    motionInstruction = instruction,
                    style = current.visualStyle,
                    camera = current.cameraMovement,
                    durationSeconds = current.durationSeconds,
                    motionIntensity = current.motionIntensity
                )
            } else {
                promptAssistant.enhanceTextPrompt(
                    rawPrompt = current.prompt.trim(),
                    style = current.visualStyle,
                    camera = current.cameraMovement,
                    durationSeconds = current.durationSeconds,
                    aspectRatio = current.aspectRatio.wireValue,
                    motionIntensity = current.motionIntensity
                )
            }

            result.onSuccess { enhancement ->
                _promptAssistState.value = PromptAssistUiState.Success(enhancement)
                repository.incrementPromptAssistCount()
            }.onFailure { err ->
                _promptAssistState.value = PromptAssistUiState.Error(
                    err.localizedMessage ?: "Unable to enhance prompt right now."
                )
            }
        }
    }

    fun applyEnhancedPrompt(result: PromptEnhancementResult) {
        _workspace.update {
            it.copy(
                prompt = result.enhancedPrompt,
                enhancedPromptApplied = result.enhancedPrompt,
                visualStyle = result.recommendedStyle,
                cameraMovement = result.recommendedCamera,
                durationSeconds = result.recommendedDuration.coerceAtMost(studioSettings.value.maxDurationSeconds.toInt()),
                bannerMessage = "Cinematic prompt and camera direction applied."
            )
        }
    }

    fun dismissPromptAssistant() {
        _promptAssistState.value = PromptAssistUiState.Idle
    }

    fun submitGeneration(
        parentGenerationId: String? = null,
        extendFromVideoUrl: String? = null,
        variationHint: String? = null
    ) {
        val current = _workspace.value
        val profile = userProfile.value
        val settings = studioSettings.value
        val localConfig = localProviderConfig.value

        if (profile?.status == "suspended") {
            _workspace.update {
                it.copy(errorMessage = "Your creator account is currently suspended. Contact studio support.")
            }
            return
        }
        if (settings.maintenanceMode && !isAdmin.value) {
            _workspace.update {
                it.copy(errorMessage = "Franklin Studio is in scheduled maintenance mode. Please check back shortly.")
            }
            return
        }

        val effectivePrompt = buildString {
            append(current.prompt.trim())
            if (!variationHint.isNullOrBlank()) {
                append(" (").append(variationHint).append(")")
            }
        }.ifBlank {
            if (current.mode == GenerationMode.IMAGE_TO_VIDEO) {
                current.motionInstruction.trim().ifBlank { "Animate reference image with natural cinematic motion" }
            } else ""
        }

        if (effectivePrompt.length < 3) {
            _workspace.update { it.copy(errorMessage = "Please enter a video prompt (at least 3 characters).") }
            return
        }
        if (current.mode == GenerationMode.IMAGE_TO_VIDEO && current.referenceImages.isEmpty() && extendFromVideoUrl.isNullOrBlank()) {
            _workspace.update { it.copy(errorMessage = "Upload at least one reference image for Image-to-Video.") }
            return
        }

        val cappedDuration = current.durationSeconds.coerceAtMost(settings.maxDurationSeconds.toInt())
        val (provider, _) = videoEngine.resolveProvider(settings, localConfig)

        viewModelScope.launch {
            _workspace.update { it.copy(isSubmitting = true, errorMessage = null, bannerMessage = null) }

            val draft = VideoGeneration(
                userId = currentUserId,
                userEmail = currentUserEmail,
                mode = current.mode.wireValue,
                prompt = effectivePrompt,
                enhancedPrompt = current.enhancedPromptApplied,
                motionInstruction = current.motionInstruction.takeIf { it.isNotBlank() },
                sourceImagePreview = current.referenceImages.firstOrNull()?.uriString,
                durationSeconds = cappedDuration.toLong(),
                aspectRatio = current.aspectRatio.wireValue,
                quality = current.quality.wireValue,
                cameraMovement = current.cameraMovement.wireValue,
                visualStyle = current.visualStyle.wireValue,
                motionIntensity = current.motionIntensity.toLong(),
                providerName = provider.providerType.displayName,
                status = GenerationStatus.QUEUED.wireValue,
                progressPercent = 5L,
                parentGenerationId = parentGenerationId
            )

            val createResult = repository.createGeneration(draft)
            val generationId = createResult.getOrElse { err ->
                _workspace.update {
                    it.copy(
                        isSubmitting = false,
                        errorMessage = err.localizedMessage ?: "Failed to create generation job."
                    )
                }
                return@launch
            }

            _workspace.update { it.copy(activePreviewGenerationId = generationId) }

            val request = VideoGenerationRequest(
                mode = current.mode,
                prompt = effectivePrompt,
                motionInstruction = current.motionInstruction.takeIf { it.isNotBlank() },
                referenceImagesBase64 = current.referenceImages.map { it.base64Payload },
                durationSeconds = cappedDuration,
                aspectRatio = current.aspectRatio.wireValue,
                quality = current.quality.wireValue,
                cameraMovement = current.cameraMovement.wireValue,
                visualStyle = current.visualStyle.wireValue,
                motionIntensity = current.motionIntensity,
                extendFromVideoUrl = extendFromVideoUrl
            )

            when (val outcome = videoEngine.submit(settings, localConfig, request)) {
                is VideoSubmissionResult.Submitted -> {
                    repository.updateGenerationProgress(
                        generationId = generationId,
                        status = outcome.initialStatus,
                        progressPercent = outcome.progressPercent,
                        providerJobId = outcome.providerJobId,
                        videoUrl = outcome.immediateVideoUrl
                    )
                    _workspace.update {
                        it.copy(
                            isSubmitting = false,
                            bannerMessage = "Submitted to ${outcome.providerName} (Job ${outcome.providerJobId})."
                        )
                    }
                    if (outcome.initialStatus == GenerationStatus.QUEUED || outcome.initialStatus == GenerationStatus.PROCESSING) {
                        startPollingJob(
                            generationId = generationId,
                            providerName = outcome.providerName,
                            providerJobId = outcome.providerJobId
                        )
                    }
                }
                is VideoSubmissionResult.ConfigurationRequired -> {
                    repository.updateGenerationProgress(
                        generationId = generationId,
                        status = GenerationStatus.CONFIG_REQUIRED,
                        progressPercent = 0,
                        errorMessage = outcome.reason
                    )
                    _workspace.update {
                        it.copy(
                            isSubmitting = false,
                            errorMessage = outcome.reason
                        )
                    }
                }
                is VideoSubmissionResult.Failed -> {
                    repository.updateGenerationProgress(
                        generationId = generationId,
                        status = GenerationStatus.FAILED,
                        progressPercent = 0,
                        errorMessage = outcome.errorMessage
                    )
                    _workspace.update {
                        it.copy(
                            isSubmitting = false,
                            errorMessage = outcome.errorMessage
                        )
                    }
                }
            }
        }
    }

    private fun startPollingJob(
        generationId: String,
        providerName: String,
        providerJobId: String
    ) {
        activePollingJob?.cancel()
        activePollingJob = viewModelScope.launch {
            repeat(40) {
                if (!isActive) return@launch
                delay(3000L)
                val statusResult = videoEngine.poll(
                    studioSettings = studioSettings.value,
                    localConfig = localProviderConfig.value,
                    providerName = providerName,
                    jobId = providerJobId
                )
                repository.updateGenerationProgress(
                    generationId = generationId,
                    status = statusResult.status,
                    progressPercent = statusResult.progressPercent,
                    providerJobId = providerJobId,
                    videoUrl = statusResult.videoUrl,
                    errorMessage = statusResult.errorMessage
                )
                if (statusResult.status == GenerationStatus.COMPLETED ||
                    statusResult.status == GenerationStatus.FAILED ||
                    statusResult.status == GenerationStatus.CONFIG_REQUIRED
                ) {
                    return@launch
                }
            }
        }
    }

    fun reusePromptInWorkspace(item: VideoGeneration) {
        _workspace.update {
            it.copy(
                mode = GenerationMode.fromWire(item.mode),
                prompt = item.prompt,
                enhancedPromptApplied = item.enhancedPrompt,
                motionInstruction = item.motionInstruction.orEmpty(),
                durationSeconds = item.durationSeconds.toInt().coerceIn(5, 15),
                aspectRatio = AspectRatioOption.fromWire(item.aspectRatio),
                quality = QualityPreset.fromWire(item.quality),
                cameraMovement = CameraMovement.fromWire(item.cameraMovement),
                visualStyle = VisualStyle.fromWire(item.visualStyle),
                motionIntensity = item.motionIntensity.toInt().coerceIn(1, 100),
                activePreviewGenerationId = item.id,
                bannerMessage = "Loaded prompt and camera parameters into Studio."
            )
        }
    }

    fun regenerateItem(item: VideoGeneration, variationHint: String? = null, extend: Boolean = false) {
        reusePromptInWorkspace(item)
        submitGeneration(
            parentGenerationId = item.id,
            extendFromVideoUrl = if (extend) item.videoUrl else null,
            variationHint = variationHint
        )
    }

    fun deleteGeneration(generationId: String) {
        viewModelScope.launch {
            repository.deleteGeneration(generationId).onSuccess {
                _workspace.update { state ->
                    state.copy(
                        activePreviewGenerationId = if (state.activePreviewGenerationId == generationId) null else state.activePreviewGenerationId,
                        bannerMessage = "Generation removed from your library."
                    )
                }
            }.onFailure { err ->
                _workspace.update { it.copy(errorMessage = err.localizedMessage ?: "Delete failed.") }
            }
        }
    }

    fun downloadVideo(context: Context, videoUrl: String, titleHint: String) {
        try {
            val safeName = titleHint.replace(Regex("[^a-zA-Z0-9_-]"), "_").take(32).ifBlank { "franklin_video" }
            val request = DownloadManager.Request(Uri.parse(videoUrl))
                .setTitle("Franklin Studio · $safeName")
                .setDescription("Downloading AI generated video")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_MOVIES, "FranklinStudio_${safeName}.mp4")
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            _workspace.update { it.copy(bannerMessage = "Download started in system Downloads/Movies.") }
        } catch (e: Exception) {
            _workspace.update { it.copy(errorMessage = "Download failed: ${e.localizedMessage ?: "Invalid URL"}") }
        }
    }

    fun saveUserPreferences(
        displayName: String,
        preferredStyle: VisualStyle,
        preferredQuality: QualityPreset,
        preferredAspectRatio: AspectRatioOption
    ) {
        viewModelScope.launch {
            repository.updateUserPreferences(
                displayName = displayName,
                preferredStyle = preferredStyle.wireValue,
                preferredQuality = preferredQuality.wireValue,
                preferredAspectRatio = preferredAspectRatio.wireValue
            ).onSuccess {
                _workspace.update { it.copy(bannerMessage = "Studio profile preferences saved.") }
            }.onFailure { err ->
                _workspace.update { it.copy(errorMessage = err.localizedMessage ?: "Failed to save profile.") }
            }
        }
    }

    fun saveLocalProviderConfig(endpointOverride: String, apiToken: String, providerType: VideoProviderType) {
        viewModelScope.launch {
            providerConfigStore.saveConfig(
                endpointOverride = endpointOverride,
                apiToken = apiToken,
                providerId = providerType.wireValue
            )
            _workspace.update { it.copy(bannerMessage = "Local video engine credentials updated securely on device.") }
        }
    }

    fun submitUserReport(category: String, description: String, generationId: String? = null) {
        viewModelScope.launch {
            repository.submitReport(category, description, generationId).onSuccess {
                _workspace.update { it.copy(bannerMessage = "Support report submitted to studio admins.") }
            }.onFailure { err ->
                _workspace.update { it.copy(errorMessage = err.localizedMessage ?: "Failed to submit report.") }
            }
        }
    }

    private fun scaleBitmap(bitmap: Bitmap, maxDim: Int): Bitmap {
        val w = bitmap.width
        val h = bitmap.height
        if (w <= maxDim && h <= maxDim) return bitmap
        val ratio = minOf(maxDim.toFloat() / w, maxDim.toFloat() / h)
        return Bitmap.createScaledBitmap(
            bitmap,
            (w * ratio).toInt().coerceAtLeast(1),
            (h * ratio).toInt().coerceAtLeast(1),
            true
        )
    }
}
