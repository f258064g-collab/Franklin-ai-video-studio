package com.example.data.model

import androidx.annotation.Keep
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.IgnoreExtraProperties

enum class GenerationMode(val wireValue: String, val label: String) {
    TEXT_TO_VIDEO("TEXT_TO_VIDEO", "Text to Video"),
    IMAGE_TO_VIDEO("IMAGE_TO_VIDEO", "Image to Video");

    companion object {
        fun fromWire(raw: String?): GenerationMode =
            entries.firstOrNull { it.wireValue == raw } ?: TEXT_TO_VIDEO
    }
}

enum class AspectRatioOption(val wireValue: String, val label: String, val widthRatio: Float, val heightRatio: Float) {
    RATIO_16_9("16:9", "16:9 Landscape", 16f, 9f),
    RATIO_9_16("9:16", "9:16 Vertical", 9f, 16f),
    RATIO_1_1("1:1", "1:1 Square", 1f, 1f);

    companion object {
        fun fromWire(raw: String?): AspectRatioOption =
            entries.firstOrNull { it.wireValue == raw } ?: RATIO_16_9
    }
}

enum class QualityPreset(val wireValue: String, val specBadge: String) {
    STANDARD("Standard", "720p · 24fps"),
    HIGH("High", "1080p · 30fps"),
    ULTRA("Ultra", "4K Master · 60fps");

    companion object {
        fun fromWire(raw: String?): QualityPreset =
            entries.firstOrNull { it.wireValue == raw } ?: HIGH
    }
}

enum class CameraMovement(val wireValue: String) {
    STATIC("Static"),
    ZOOM_IN("Zoom In"),
    ZOOM_OUT("Zoom Out"),
    PAN("Pan"),
    TRACKING_SHOT("Tracking Shot"),
    CINEMATIC_CAMERA("Cinematic Camera");

    companion object {
        fun fromWire(raw: String?): CameraMovement =
            entries.firstOrNull { it.wireValue == raw } ?: CINEMATIC_CAMERA
    }
}

enum class VisualStyle(val wireValue: String, val tagline: String) {
    REALISTIC("Realistic", "Photoreal natural physics"),
    CINEMATIC("Cinematic", "Anamorphic film grading"),
    ANIMATION_3D("3D Animation", "Stylized CG render"),
    CARTOON("Cartoon", "Expressive 2D cel motion"),
    DOCUMENTARY("Documentary", "Handheld authentic lens"),
    COMMERCIAL("Commercial", "Crisp studio product sheen");

    companion object {
        fun fromWire(raw: String?): VisualStyle =
            entries.firstOrNull { it.wireValue == raw } ?: CINEMATIC
    }
}

enum class GenerationStatus(val wireValue: String, val label: String) {
    QUEUED("QUEUED", "Queued"),
    PROCESSING("PROCESSING", "Rendering"),
    COMPLETED("COMPLETED", "Ready"),
    FAILED("FAILED", "Failed"),
    CONFIG_REQUIRED("CONFIG_REQUIRED", "Engine Setup Required");

    companion object {
        fun fromWire(raw: String?): GenerationStatus =
            entries.firstOrNull { it.wireValue == raw } ?: QUEUED
    }
}

enum class ReportStatus(val wireValue: String, val label: String) {
    OPEN("OPEN", "Open"),
    IN_REVIEW("IN_REVIEW", "In Review"),
    RESOLVED("RESOLVED", "Resolved");

    companion object {
        fun fromWire(raw: String?): ReportStatus =
            entries.firstOrNull { it.wireValue == raw } ?: OPEN
    }
}

enum class VideoProviderType(val wireValue: String, val displayName: String) {
    RUNWAY("RUNWAY", "Runway Gen-3 Turbo"),
    KLING("KLING", "Kling AI v1.6 Pro"),
    CUSTOM_PROXY("CUSTOM_PROXY", "Custom Studio Engine");

    companion object {
        fun fromWire(raw: String?): VideoProviderType =
            entries.firstOrNull { it.wireValue == raw } ?: RUNWAY
    }
}

@Keep
@IgnoreExtraProperties
data class UserProfile(
    @DocumentId val id: String = "",
    val userId: String = "",
    val displayName: String = "",
    val email: String = "",
    val photoUrl: String? = null,
    val role: String = "creator",
    val status: String = "active",
    val preferredStyle: String = VisualStyle.CINEMATIC.wireValue,
    val preferredQuality: String = QualityPreset.HIGH.wireValue,
    val preferredAspectRatio: String = AspectRatioOption.RATIO_16_9.wireValue,
    val totalGenerations: Long = 0L,
    val totalPromptAssists: Long = 0L,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
) {
    fun toCreateMap(): Map<String, Any> {
        val raw = mutableMapOf<String, Any?>(
            "userId" to userId,
            "displayName" to displayName.take(80).ifBlank { "Creator" },
            "email" to email.take(160),
            "photoUrl" to photoUrl?.take(500)?.takeIf { it.isNotBlank() },
            "role" to "creator",
            "status" to "active",
            "preferredStyle" to preferredStyle,
            "preferredQuality" to preferredQuality,
            "preferredAspectRatio" to preferredAspectRatio,
            "totalGenerations" to 0L,
            "totalPromptAssists" to 0L,
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        @Suppress("UNCHECKED_CAST")
        return raw.filterValues { it != null } as Map<String, Any>
    }
}

@Keep
@IgnoreExtraProperties
data class VideoGeneration(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userEmail: String = "",
    val mode: String = GenerationMode.TEXT_TO_VIDEO.wireValue,
    val prompt: String = "",
    val enhancedPrompt: String? = null,
    val motionInstruction: String? = null,
    val sourceImagePreview: String? = null,
    val durationSeconds: Long = 5L,
    val aspectRatio: String = AspectRatioOption.RATIO_16_9.wireValue,
    val quality: String = QualityPreset.HIGH.wireValue,
    val cameraMovement: String = CameraMovement.CINEMATIC_CAMERA.wireValue,
    val visualStyle: String = VisualStyle.CINEMATIC.wireValue,
    val motionIntensity: Long = 65L,
    val providerName: String = VideoProviderType.RUNWAY.displayName,
    val providerJobId: String? = null,
    val status: String = GenerationStatus.QUEUED.wireValue,
    val progressPercent: Long = 0L,
    val videoUrl: String? = null,
    val errorMessage: String? = null,
    val parentGenerationId: String? = null,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
) {
    fun toCreateMap(): Map<String, Any> {
        val raw = mutableMapOf<String, Any?>(
            "userId" to userId,
            "userEmail" to userEmail.take(160).ifBlank { "creator@studio" },
            "mode" to mode,
            "prompt" to prompt.trim().take(2000),
            "enhancedPrompt" to enhancedPrompt?.trim()?.take(3000)?.takeIf { it.isNotBlank() },
            "motionInstruction" to motionInstruction?.trim()?.take(1000)?.takeIf { it.isNotBlank() },
            "sourceImagePreview" to sourceImagePreview?.take(1000)?.takeIf { it.isNotBlank() },
            "durationSeconds" to durationSeconds,
            "aspectRatio" to aspectRatio,
            "quality" to quality,
            "cameraMovement" to cameraMovement,
            "visualStyle" to visualStyle,
            "motionIntensity" to motionIntensity.coerceIn(1L, 100L),
            "providerName" to providerName.take(60),
            "providerJobId" to providerJobId?.take(128)?.takeIf { it.isNotBlank() },
            "status" to status,
            "progressPercent" to progressPercent.coerceIn(0L, 100L),
            "videoUrl" to videoUrl?.take(1000)?.takeIf { it.isNotBlank() },
            "errorMessage" to errorMessage?.take(600)?.takeIf { it.isNotBlank() },
            "parentGenerationId" to parentGenerationId?.take(128)?.takeIf { it.isNotBlank() },
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        @Suppress("UNCHECKED_CAST")
        return raw.filterValues { it != null } as Map<String, Any>
    }
}

@Keep
@IgnoreExtraProperties
data class UserReport(
    @DocumentId val id: String = "",
    val userId: String = "",
    val userEmail: String = "",
    val generationId: String? = null,
    val category: String = "Generation Failure",
    val description: String = "",
    val status: String = ReportStatus.OPEN.wireValue,
    val adminNotes: String? = null,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
) {
    fun toCreateMap(): Map<String, Any> {
        val raw = mutableMapOf<String, Any?>(
            "userId" to userId,
            "userEmail" to userEmail.take(160).ifBlank { "creator@studio" },
            "generationId" to generationId?.take(128)?.takeIf { it.isNotBlank() },
            "category" to category.take(60),
            "description" to description.trim().take(1000),
            "status" to ReportStatus.OPEN.wireValue,
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )
        @Suppress("UNCHECKED_CAST")
        return raw.filterValues { it != null } as Map<String, Any>
    }
}

@Keep
@IgnoreExtraProperties
data class AppSettings(
    @DocumentId val id: String = "",
    val providerType: String = VideoProviderType.RUNWAY.wireValue,
    val apiEndpointUrl: String = "",
    val defaultQuality: String = QualityPreset.HIGH.wireValue,
    val maxDurationSeconds: Long = 15L,
    val promptAssistantEnabled: Boolean = true,
    val maintenanceMode: Boolean = false,
    val announcementBanner: String = "",
    val updatedBy: String = "",
    val updatedAt: Timestamp? = null
) {
    fun toWriteMap(adminUid: String): Map<String, Any> = mapOf(
        "providerType" to providerType,
        "apiEndpointUrl" to apiEndpointUrl.trim().take(300),
        "defaultQuality" to defaultQuality,
        "maxDurationSeconds" to maxDurationSeconds.coerceIn(5L, 15L),
        "promptAssistantEnabled" to promptAssistantEnabled,
        "maintenanceMode" to maintenanceMode,
        "announcementBanner" to announcementBanner.trim().take(240),
        "updatedBy" to adminUid.take(128),
        "updatedAt" to FieldValue.serverTimestamp()
    )
}

data class PromptEnhancementResult(
    val enhancedPrompt: String,
    val sceneDescription: String,
    val subjectMovement: String,
    val cameraDirection: String,
    val lightingMood: String,
    val environmentDetails: String,
    val visualEffects: String,
    val cinematicNotes: String,
    val recommendedStyle: VisualStyle,
    val recommendedCamera: CameraMovement,
    val recommendedDuration: Int
)
