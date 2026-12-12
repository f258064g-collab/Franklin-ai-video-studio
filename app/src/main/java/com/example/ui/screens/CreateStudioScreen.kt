package com.example.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.MovieCreation
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.VideoCall
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.data.model.AppSettings
import com.example.data.model.AspectRatioOption
import com.example.data.model.CameraMovement
import com.example.data.model.GenerationMode
import com.example.data.model.GenerationStatus
import com.example.data.model.PromptEnhancementResult
import com.example.data.model.QualityPreset
import com.example.data.model.VideoGeneration
import com.example.data.model.VisualStyle
import com.example.ui.components.GenerationStatusBadge
import com.example.ui.components.GradientPrimaryButton
import com.example.ui.components.StudioGlassCard
import com.example.ui.components.StudioVideoPreviewPlayer
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricViolet
import com.example.ui.theme.LuminousCyan
import com.example.ui.theme.StatusError
import com.example.ui.theme.StatusSuccess
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioObsidian
import com.example.ui.theme.StudioSurface
import com.example.ui.theme.StudioSurfaceElevated
import com.example.ui.theme.StudioTextPrimary
import com.example.ui.theme.StudioTextSecondary
import com.example.ui.viewmodel.PromptAssistUiState
import com.example.ui.viewmodel.StudioViewModel
import com.example.ui.viewmodel.UiState
import com.example.ui.viewmodel.WorkspaceUiState
import kotlin.math.roundToInt

@kotlin.OptIn(ExperimentalLayoutApi::class)
@Composable
fun CreateStudioScreen(
    workspace: WorkspaceUiState,
    promptAssistState: PromptAssistUiState,
    studioSettings: AppSettings,
    generationsState: UiState<List<VideoGeneration>>,
    viewModel: StudioViewModel,
    onOpenSettings: () -> Unit
) {
    val context = LocalContext.current
    val generations = (generationsState as? UiState.Success)?.data.orEmpty()
    val activeGeneration = generations.firstOrNull { it.id == workspace.activePreviewGenerationId }

    val multiPhotoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(maxItems = 4)
    ) { uris ->
        if (uris.isNotEmpty()) {
            viewModel.addReferenceImages(context, uris)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(StudioObsidian),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = 920.dp)
                .fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "Creation Workspace",
                            style = MaterialTheme.typography.headlineSmall,
                            color = StudioTextPrimary
                        )
                        Text(
                            text = "Direct realistic scenes & motion choreography",
                            style = MaterialTheme.typography.bodySmall,
                            color = StudioTextSecondary
                        )
                    }
                    if (activeGeneration != null) {
                        GenerationStatusBadge(status = GenerationStatus.fromWire(activeGeneration.status))
                    }
                }
            }

            // 1. Text-to-Video & Image-to-Video Mode Tabs
            item {
                val selectedTab = if (workspace.mode == GenerationMode.TEXT_TO_VIDEO) 0 else 1
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = StudioSurface,
                    border = BorderStroke(1.dp, StudioBorder)
                ) {
                    TabRow(
                        selectedTabIndex = selectedTab,
                        containerColor = Color.Transparent,
                        contentColor = StudioTextPrimary
                    ) {
                        Tab(
                            selected = selectedTab == 0,
                            onClick = { viewModel.setMode(GenerationMode.TEXT_TO_VIDEO) },
                            text = { Text("Text-to-Video") },
                            modifier = Modifier.testTag("tab_text_to_video")
                        )
                        Tab(
                            selected = selectedTab == 1,
                            onClick = { viewModel.setMode(GenerationMode.IMAGE_TO_VIDEO) },
                            text = { Text("Image-to-Video") },
                            modifier = Modifier.testTag("tab_image_to_video")
                        )
                    }
                }
            }

            // 2. Video Preview Area
            item {
                StudioVideoPreviewPlayer(
                    generation = activeGeneration,
                    isSubmitting = workspace.isSubmitting,
                    onOpenSettings = onOpenSettings
                )
            }

            // Quick Post-Generation Actions (Regenerate / Variation / Extend / Download)
            if (activeGeneration != null) {
                item {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { viewModel.regenerateItem(activeGeneration) },
                            modifier = Modifier.testTag("preview_regenerate_button")
                        ) {
                            Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Regenerate")
                        }
                        OutlinedButton(
                            onClick = {
                                viewModel.regenerateItem(
                                    activeGeneration,
                                    variationHint = "alternative camera angle and dynamic lighting variation"
                                )
                            }
                        ) {
                            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Alt Version")
                        }
                        if (!activeGeneration.videoUrl.isNullOrBlank()) {
                            OutlinedButton(
                                onClick = {
                                    viewModel.regenerateItem(
                                        activeGeneration,
                                        variationHint = "seamless temporal continuation extending scene",
                                        extend = true
                                    )
                                }
                            ) {
                                Icon(Icons.Rounded.VideoCall, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Extend")
                            }
                            OutlinedButton(
                                onClick = {
                                    viewModel.downloadVideo(
                                        context,
                                        activeGeneration.videoUrl,
                                        activeGeneration.prompt
                                    )
                                }
                            ) {
                                Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Download")
                            }
                        }
                    }
                }
            }

            // Feedback / Error Banner
            if (workspace.bannerMessage != null || workspace.errorMessage != null) {
                item {
                    val isError = workspace.errorMessage != null
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = (if (isError) StatusError else StatusSuccess).copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, (if (isError) StatusError else StatusSuccess).copy(alpha = 0.45f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = workspace.errorMessage ?: workspace.bannerMessage.orEmpty(),
                                style = MaterialTheme.typography.bodySmall,
                                color = if (isError) StatusError else StatusSuccess,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(onClick = { viewModel.clearBanner() }) {
                                Icon(Icons.Rounded.Close, contentDescription = "Dismiss message", tint = StudioTextSecondary)
                            }
                        }
                    }
                }
            }

            // 3. Image Upload Area (Visible in Image-to-Video mode)
            if (workspace.mode == GenerationMode.IMAGE_TO_VIDEO) {
                item {
                    StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Reference Frames (${workspace.referenceImages.size}/4)",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = StudioTextPrimary
                                )
                                Text(
                                    text = "Subject identity & appearance are preserved during animation.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = StudioTextSecondary
                                )
                            }
                            OutlinedButton(
                                onClick = {
                                    multiPhotoPicker.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                },
                                modifier = Modifier.testTag("upload_reference_image_button")
                            ) {
                                Icon(Icons.Rounded.AddPhotoAlternate, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Add Image")
                            }
                        }

                        if (workspace.referenceImages.isNotEmpty()) {
                            Spacer(Modifier.height(12.dp))
                            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                items(workspace.referenceImages, key = { it.uriString }) { img ->
                                    Box(
                                        modifier = Modifier
                                            .size(88.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                    ) {
                                        Image(
                                            bitmap = img.bitmap.asImageBitmap(),
                                            contentDescription = "Reference frame",
                                            modifier = Modifier.fillMaxSize(),
                                            contentScale = ContentScale.Crop
                                        )
                                        IconButton(
                                            onClick = { viewModel.removeReferenceImage(img.uriString) },
                                            modifier = Modifier
                                                .align(Alignment.TopEnd)
                                                .padding(4.dp)
                                                .size(24.dp)
                                                .background(StudioObsidian.copy(alpha = 0.78f), CircleShape)
                                        ) {
                                            Icon(
                                                Icons.Rounded.Close,
                                                contentDescription = "Remove reference image",
                                                tint = Color.White,
                                                modifier = Modifier.size(14.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        Spacer(Modifier.height(12.dp))
                        OutlinedTextField(
                            value = workspace.motionInstruction,
                            onValueChange = { viewModel.setMotionInstruction(it) },
                            label = { Text("How should this image animate?") },
                            placeholder = { Text("e.g., Gentle breeze in hair, subtle smile, slow dolly push-in, drifting fog") },
                            minLines = 2,
                            maxLines = 4,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("image_motion_instruction_input")
                        )
                    }
                }
            }

            // 4. Text Prompt Input + AI Prompt Assistant
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (workspace.mode == GenerationMode.TEXT_TO_VIDEO) "Scene Prompt" else "Scene Context & Style Prompt",
                            style = MaterialTheme.typography.titleSmall,
                            color = StudioTextPrimary
                        )
                        TextButton(
                            onClick = { viewModel.runPromptAssistant() },
                            enabled = promptAssistState !is PromptAssistUiState.Loading,
                            modifier = Modifier.testTag("ai_prompt_assistant_button")
                        ) {
                            if (promptAssistState is PromptAssistUiState.Loading) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(16.dp),
                                    color = LuminousCyan,
                                    strokeWidth = 2.dp
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("Directing...", color = LuminousCyan)
                            } else {
                                Icon(
                                    Icons.Rounded.AutoAwesome,
                                    contentDescription = "AI Prompt Assistant",
                                    tint = LuminousCyan,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("AI Prompt Assistant", color = LuminousCyan)
                            }
                        }
                    }

                    OutlinedTextField(
                        value = workspace.prompt,
                        onValueChange = { viewModel.setPrompt(it) },
                        label = { Text("Describe your video scene") },
                        placeholder = { Text("Describe subjects, action, camera angle, lighting, and atmosphere...") },
                        minLines = 3,
                        maxLines = 6,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("video_prompt_input")
                    )

                    when (promptAssistState) {
                        is PromptAssistUiState.Success -> {
                            Spacer(Modifier.height(12.dp))
                            PromptAssistantBreakdownCard(
                                result = promptAssistState.result,
                                onApply = { viewModel.applyEnhancedPrompt(promptAssistState.result) },
                                onDismiss = { viewModel.dismissPromptAssistant() }
                            )
                        }
                        is PromptAssistUiState.Error -> {
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = promptAssistState.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = StatusError
                            )
                        }
                        else -> Unit
                    }
                }
            }

            // 5. Duration, Aspect Ratio, Quality
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Duration", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                    Spacer(Modifier.height(8.dp))
                    val maxAllowed = studioSettings.maxDurationSeconds.toInt().coerceIn(5, 15)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(5, 8, 10, 15).forEach { sec ->
                            val enabled = sec <= maxAllowed
                            FilterChip(
                                selected = workspace.durationSeconds == sec,
                                onClick = { if (enabled) viewModel.setDuration(sec) },
                                enabled = enabled,
                                label = { Text("${sec}s") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricViolet.copy(alpha = 0.28f),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }

                    Spacer(Modifier.height(14.dp))
                    Text("Aspect Ratio", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                    Spacer(Modifier.height(8.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        AspectRatioOption.entries.forEach { ratio ->
                            FilterChip(
                                selected = workspace.aspectRatio == ratio,
                                onClick = { viewModel.setAspectRatio(ratio) },
                                label = { Text(ratio.label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricBlue.copy(alpha = 0.28f),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }

                    Spacer(Modifier.height(14.dp))
                    Text("Render Quality", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                    Spacer(Modifier.height(8.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        QualityPreset.entries.forEach { q ->
                            FilterChip(
                                selected = workspace.quality == q,
                                onClick = { viewModel.setQuality(q) },
                                label = { Text("${q.wireValue} (${q.specBadge})") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricViolet.copy(alpha = 0.28f),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }
                }
            }

            // 6. Visual Style Selector
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Visual Style", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                    Spacer(Modifier.height(8.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        VisualStyle.entries.forEach { style ->
                            FilterChip(
                                selected = workspace.visualStyle == style,
                                onClick = { viewModel.setVisualStyle(style) },
                                label = { Text(style.wireValue) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricViolet.copy(alpha = 0.28f),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = workspace.visualStyle.tagline,
                        style = MaterialTheme.typography.bodySmall,
                        color = StudioTextSecondary
                    )
                }
            }

            // 7. Advanced Settings (Camera Movements & Motion Intensity)
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { viewModel.toggleAdvancedSettings() }
                            .padding(vertical = 4.dp)
                            .testTag("advanced_settings_toggle"),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Tune, contentDescription = null, tint = LuminousCyan)
                            Column {
                                Text("Advanced Camera & Motion", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                                Text(
                                    text = "${workspace.cameraMovement.wireValue} · Motion ${workspace.motionIntensity}%",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = StudioTextSecondary
                                )
                            }
                        }
                        Icon(
                            imageVector = if (workspace.showAdvancedSettings) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                            contentDescription = "Toggle advanced settings",
                            tint = StudioTextSecondary
                        )
                    }

                    AnimatedVisibility(visible = workspace.showAdvancedSettings) {
                        Column(modifier = Modifier.padding(top = 12.dp)) {
                            Text("Camera Movement", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                            Spacer(Modifier.height(8.dp))
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                CameraMovement.entries.forEach { cam ->
                                    FilterChip(
                                        selected = workspace.cameraMovement == cam,
                                        onClick = { viewModel.setCameraMovement(cam) },
                                        label = { Text(cam.wireValue) },
                                        colors = FilterChipDefaults.filterChipColors(
                                            selectedContainerColor = ElectricBlue.copy(alpha = 0.28f),
                                            selectedLabelColor = Color.White
                                        )
                                    )
                                }
                            }

                            Spacer(Modifier.height(14.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text("Motion Intensity", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                                Text(
                                    "${workspace.motionIntensity}%",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = LuminousCyan
                                )
                            }
                            Slider(
                                value = workspace.motionIntensity.toFloat(),
                                onValueChange = { viewModel.setMotionIntensity(it.roundToInt()) },
                                valueRange = 1f..100f,
                                colors = SliderDefaults.colors(
                                    thumbColor = LuminousCyan,
                                    activeTrackColor = ElectricViolet
                                )
                            )
                        }
                    }
                }
            }

            // 8. Generate Video Button
            item {
                GradientPrimaryButton(
                    text = if (workspace.mode == GenerationMode.TEXT_TO_VIDEO) "Generate AI Video" else "Animate Reference Image",
                    onClick = { viewModel.submitGeneration() },
                    isLoading = workspace.isSubmitting,
                    icon = {
                        Icon(
                            imageVector = Icons.Rounded.MovieCreation,
                            contentDescription = null,
                            tint = Color.White
                        )
                    },
                    modifier = Modifier.fillMaxWidth(),
                    testTag = "generate_video_button"
                )
                Spacer(Modifier.height(16.dp))
            }
        }
    }
}

@Composable
private fun PromptAssistantBreakdownCard(
    result: PromptEnhancementResult,
    onApply: () -> Unit,
    onDismiss: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = StudioSurfaceElevated,
        border = BorderStroke(1.dp, LuminousCyan.copy(alpha = 0.45f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "AI Director Proposal",
                    style = MaterialTheme.typography.titleSmall,
                    color = LuminousCyan
                )
                Text(
                    text = "${result.recommendedStyle.wireValue} · ${result.recommendedCamera.wireValue} · ${result.recommendedDuration}s",
                    style = MaterialTheme.typography.labelSmall,
                    color = StudioTextSecondary
                )
            }
            Text(
                text = result.enhancedPrompt,
                style = MaterialTheme.typography.bodySmall,
                color = StudioTextPrimary
            )
            DirectorDetailLine("Scene", result.sceneDescription)
            DirectorDetailLine("Subject Motion", result.subjectMovement)
            DirectorDetailLine("Camera", result.cameraDirection)
            DirectorDetailLine("Lighting", result.lightingMood)
            DirectorDetailLine("Environment", result.environmentDetails)
            DirectorDetailLine("VFX & Grade", "${result.visualEffects} — ${result.cinematicNotes}")

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End
            ) {
                TextButton(onClick = onDismiss) {
                    Text("Dismiss", color = StudioTextSecondary)
                }
                Spacer(Modifier.width(8.dp))
                GradientPrimaryButton(
                    text = "Apply to Studio",
                    onClick = onApply,
                    modifier = Modifier.widthIn(min = 148.dp),
                    testTag = "apply_enhanced_prompt_button"
                )
            }
        }
    }
}

@Composable
private fun DirectorDetailLine(label: String, value: String) {
    if (value.isBlank()) return
    Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = LuminousCyan
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodySmall,
            color = StudioTextSecondary
        )
    }
}
