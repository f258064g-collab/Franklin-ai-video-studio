package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.VideoCall
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.model.GenerationMode
import com.example.data.model.GenerationStatus
import com.example.data.model.VideoGeneration
import com.example.ui.components.GenerationStatusBadge
import com.example.ui.components.GradientPrimaryButton
import com.example.ui.components.ReportIssueDialog
import com.example.ui.components.StudioGlassCard
import com.example.ui.components.StudioVideoPreviewPlayer
import com.example.ui.theme.ElectricViolet
import com.example.ui.theme.LuminousCyan
import com.example.ui.theme.StatusError
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioObsidian
import com.example.ui.theme.StudioSurfaceElevated
import com.example.ui.theme.StudioTextPrimary
import com.example.ui.theme.StudioTextSecondary
import com.example.ui.viewmodel.StudioViewModel
import com.example.ui.viewmodel.UiState

private enum class GalleryFilter(val label: String) {
    ALL("All"),
    READY("Ready"),
    TEXT("Text-to-Video"),
    IMAGE("Image-to-Video"),
    ATTENTION("Needs Setup / Failed")
}

@kotlin.OptIn(ExperimentalLayoutApi::class)
@Composable
fun GalleryHistoryScreen(
    generationsState: UiState<List<VideoGeneration>>,
    viewModel: StudioViewModel,
    onNavigateToCreate: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val context = LocalContext.current
    var selectedFilter by remember { mutableStateOf(GalleryFilter.ALL) }
    var previewModalItem by remember { mutableStateOf<VideoGeneration?>(null) }
    var reportTargetId by remember { mutableStateOf<String?>(null) }
    var showReportDialog by remember { mutableStateOf(false) }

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
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Text(
                    text = "Video Gallery & History",
                    style = MaterialTheme.typography.headlineSmall,
                    color = StudioTextPrimary
                )
                Text(
                    text = "Preview, download, remix, extend, or delete your private generations.",
                    style = MaterialTheme.typography.bodySmall,
                    color = StudioTextSecondary
                )
            }

            item {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    GalleryFilter.entries.forEach { filter ->
                        FilterChip(
                            selected = selectedFilter == filter,
                            onClick = { selectedFilter = filter },
                            label = { Text(filter.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = ElectricViolet.copy(alpha = 0.28f),
                                selectedLabelColor = Color.White
                            )
                        )
                    }
                }
            }

            when (generationsState) {
                is UiState.Loading -> {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(40.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(color = LuminousCyan)
                        }
                    }
                }
                is UiState.Error -> {
                    item {
                        StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                            Text(
                                text = generationsState.message,
                                style = MaterialTheme.typography.bodyMedium,
                                color = StatusError
                            )
                        }
                    }
                }
                is UiState.Success -> {
                    val filtered = generationsState.data.filter { item ->
                        when (selectedFilter) {
                            GalleryFilter.ALL -> true
                            GalleryFilter.READY -> item.status == GenerationStatus.COMPLETED.wireValue
                            GalleryFilter.TEXT -> item.mode == GenerationMode.TEXT_TO_VIDEO.wireValue
                            GalleryFilter.IMAGE -> item.mode == GenerationMode.IMAGE_TO_VIDEO.wireValue
                            GalleryFilter.ATTENTION ->
                                item.status == GenerationStatus.FAILED.wireValue ||
                                    item.status == GenerationStatus.CONFIG_REQUIRED.wireValue
                        }
                    }

                    if (filtered.isEmpty()) {
                        item {
                            StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(16.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Image(
                                        painter = painterResource(id = R.drawable.img_empty_reel),
                                        contentDescription = "Empty gallery reel",
                                        modifier = Modifier
                                            .size(140.dp)
                                            .clip(RoundedCornerShape(18.dp)),
                                        contentScale = ContentScale.Crop
                                    )
                                    Text(
                                        text = "No videos in this view yet",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = StudioTextPrimary
                                    )
                                    Text(
                                        text = "Generate your first cinematic clip in the Studio workspace.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = StudioTextSecondary
                                    )
                                    GradientPrimaryButton(
                                        text = "Open Studio Workspace",
                                        onClick = onNavigateToCreate,
                                        modifier = Modifier.widthIn(min = 210.dp),
                                        testTag = "empty_gallery_create_button"
                                    )
                                }
                            }
                        }
                    } else {
                        items(filtered, key = { it.id }) { gen ->
                            GalleryGenerationCard(
                                gen = gen,
                                onPreview = { previewModalItem = gen },
                                onReusePrompt = {
                                    viewModel.reusePromptInWorkspace(gen)
                                    onNavigateToCreate()
                                },
                                onRegenerate = {
                                    viewModel.regenerateItem(gen)
                                    onNavigateToCreate()
                                },
                                onSimilar = {
                                    viewModel.regenerateItem(
                                        gen,
                                        variationHint = "similar visual theme with fresh composition"
                                    )
                                    onNavigateToCreate()
                                },
                                onExtend = {
                                    viewModel.regenerateItem(
                                        gen,
                                        variationHint = "seamless temporal extension",
                                        extend = true
                                    )
                                    onNavigateToCreate()
                                },
                                onDownload = { url ->
                                    viewModel.downloadVideo(context, url, gen.prompt)
                                },
                                onReport = {
                                    reportTargetId = gen.id
                                    showReportDialog = true
                                },
                                onDelete = { viewModel.deleteGeneration(gen.id) }
                            )
                        }
                    }
                }
            }
        }
    }

    if (previewModalItem != null) {
        val item = previewModalItem!!
        AlertDialog(
            onDismissRequest = { previewModalItem = null },
            containerColor = StudioSurfaceElevated,
            title = {
                Text(
                    text = "Video Preview",
                    style = MaterialTheme.typography.titleLarge,
                    color = StudioTextPrimary
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    StudioVideoPreviewPlayer(
                        generation = item,
                        isSubmitting = false,
                        onOpenSettings = {
                            previewModalItem = null
                            onOpenSettings()
                        }
                    )
                    Text(
                        text = item.prompt,
                        style = MaterialTheme.typography.bodySmall,
                        color = StudioTextPrimary
                    )
                    Text(
                        text = "${item.durationSeconds}s · ${item.aspectRatio} · ${item.quality} · ${item.visualStyle} · ${item.cameraMovement}",
                        style = MaterialTheme.typography.labelSmall,
                        color = LuminousCyan
                    )
                }
            },
            confirmButton = {
                if (!item.videoUrl.isNullOrBlank()) {
                    TextButton(onClick = { viewModel.downloadVideo(context, item.videoUrl, item.prompt) }) {
                        Text("Download MP4", color = LuminousCyan)
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = { previewModalItem = null }) {
                    Text("Close")
                }
            }
        )
    }

    if (showReportDialog) {
        ReportIssueDialog(
            generationId = reportTargetId,
            onDismiss = { showReportDialog = false },
            onSubmit = { cat, desc ->
                viewModel.submitUserReport(cat, desc, reportTargetId)
            }
        )
    }
}

@kotlin.OptIn(ExperimentalLayoutApi::class)
@Composable
private fun GalleryGenerationCard(
    gen: VideoGeneration,
    onPreview: () -> Unit,
    onReusePrompt: () -> Unit,
    onRegenerate: () -> Unit,
    onSimilar: () -> Unit,
    onExtend: () -> Unit,
    onDownload: (String) -> Unit,
    onReport: () -> Unit,
    onDelete: () -> Unit
) {
    val status = GenerationStatus.fromWire(gen.status)
    StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "${GenerationMode.fromWire(gen.mode).label} · ${gen.providerName}",
                style = MaterialTheme.typography.labelSmall,
                color = LuminousCyan
            )
            GenerationStatusBadge(status = status)
        }

        Spacer(Modifier.height(8.dp))
        Text(
            text = gen.prompt,
            style = MaterialTheme.typography.titleSmall,
            color = StudioTextPrimary,
            maxLines = 3,
            overflow = TextOverflow.Ellipsis
        )

        Spacer(Modifier.height(6.dp))
        Text(
            text = "${gen.durationSeconds}s · ${gen.aspectRatio} · ${gen.quality} · ${gen.visualStyle} · ${gen.cameraMovement} (${gen.motionIntensity}% motion)",
            style = MaterialTheme.typography.labelSmall,
            color = StudioTextSecondary
        )

        if (!gen.errorMessage.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = StudioSurfaceElevated,
                border = BorderStroke(1.dp, StudioBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = gen.errorMessage,
                    style = MaterialTheme.typography.bodySmall,
                    color = StudioTextSecondary,
                    modifier = Modifier.padding(10.dp)
                )
            }
        }

        Spacer(Modifier.height(12.dp))
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedButton(onClick = onPreview) {
                Icon(Icons.Rounded.PlayArrow, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text("Preview")
            }
            if (!gen.videoUrl.isNullOrBlank()) {
                OutlinedButton(onClick = { onDownload(gen.videoUrl) }) {
                    Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Download")
                }
                OutlinedButton(onClick = onExtend) {
                    Icon(Icons.Rounded.VideoCall, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Extend")
                }
            }
            OutlinedButton(onClick = onReusePrompt) {
                Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text("Reuse Prompt")
            }
            OutlinedButton(onClick = onRegenerate) {
                Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text("Regenerate")
            }
            OutlinedButton(onClick = onSimilar) {
                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(4.dp))
                Text("Similar")
            }
            IconButton(
                onClick = onReport,
                modifier = Modifier.testTag("report_generation_${gen.id}")
            ) {
                Icon(Icons.Rounded.Flag, contentDescription = "Report issue", tint = StudioTextSecondary)
            }
            IconButton(
                onClick = onDelete,
                modifier = Modifier.testTag("delete_generation_${gen.id}")
            ) {
                Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete generation", tint = StatusError)
            }
        }
    }
}
