package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Collections
import androidx.compose.material.icons.rounded.MovieCreation
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.VideoLibrary
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.model.AppSettings
import com.example.data.model.CameraMovement
import com.example.data.model.GenerationStatus
import com.example.data.model.UserProfile
import com.example.data.model.VideoGeneration
import com.example.data.model.VideoProviderType
import com.example.data.model.VisualStyle
import com.example.data.video.LocalProviderConfig
import com.example.ui.components.FranklinStudioLogo
import com.example.ui.components.GenerationStatusBadge
import com.example.ui.components.GradientPrimaryButton
import com.example.ui.components.StudioGlassCard
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricViolet
import com.example.ui.theme.LuminousCyan
import com.example.ui.theme.StatusInfo
import com.example.ui.theme.StatusWarning
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioObsidian
import com.example.ui.theme.StudioSurface
import com.example.ui.theme.StudioSurfaceElevated
import com.example.ui.theme.StudioTextPrimary
import com.example.ui.theme.StudioTextSecondary
import com.example.ui.viewmodel.UiState

data class PromptStarter(
    val title: String,
    val prompt: String,
    val style: VisualStyle,
    val camera: CameraMovement
)

private val STUDIO_STARTERS = listOf(
    PromptStarter(
        title = "Cyberpunk Tokyo Rain",
        prompt = "Sleek futuristic street in Shibuya at midnight during neon rain, wet asphalt reflections, holographic billboards, lone traveler with glowing umbrella",
        style = VisualStyle.CINEMATIC,
        camera = CameraMovement.TRACKING_SHOT
    ),
    PromptStarter(
        title = "Luxury Watch Commercial",
        prompt = "Macro studio shot of a brushed titanium tourbillon timepiece rotating slowly through dramatic volumetric light beams and floating dust motes",
        style = VisualStyle.COMMERCIAL,
        camera = CameraMovement.ZOOM_IN
    ),
    PromptStarter(
        title = "Alpine Documentary",
        prompt = "Golden hour drone glide over misty Dolomites ridge as clouds cascade through emerald pine valleys in crisp natural light",
        style = VisualStyle.DOCUMENTARY,
        camera = CameraMovement.PAN
    ),
    PromptStarter(
        title = "Stylized 3D Mech",
        prompt = "Playful miniature ceramic robot tending a bioluminescent indoor greenhouse, soft subsurface scattering and warm rim lighting",
        style = VisualStyle.ANIMATION_3D,
        camera = CameraMovement.CINEMATIC_CAMERA
    )
)

@Composable
fun DashboardScreen(
    userProfile: UserProfile?,
    studioSettings: AppSettings,
    localConfig: LocalProviderConfig,
    generationsState: UiState<List<VideoGeneration>>,
    onNavigateCreate: () -> Unit,
    onNavigateGallery: () -> Unit,
    onNavigateSettings: () -> Unit,
    onUseStarter: (PromptStarter) -> Unit,
    onOpenGeneration: (VideoGeneration) -> Unit
) {
    val generations = (generationsState as? UiState.Success)?.data.orEmpty()
    val endpointConfigured = localConfig.customEndpointOverride.isNotBlank() || studioSettings.apiEndpointUrl.isNotBlank()
    val activeProvider = VideoProviderType.fromWire(studioSettings.providerType.ifBlank { localConfig.preferredProviderId })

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
                    FranklinStudioLogo(compact = true)
                    TextButton(
                        onClick = onNavigateSettings,
                        modifier = Modifier.testTag("dashboard_settings_button")
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = "Settings",
                            tint = StudioTextSecondary,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Studio Setup", color = StudioTextSecondary)
                    }
                }
            }

            if (studioSettings.announcementBanner.isNotBlank() || studioSettings.maintenanceMode) {
                item {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = if (studioSettings.maintenanceMode) StatusWarning.copy(alpha = 0.14f) else StatusInfo.copy(alpha = 0.14f),
                        border = BorderStroke(
                            1.dp,
                            if (studioSettings.maintenanceMode) StatusWarning.copy(alpha = 0.45f) else StatusInfo.copy(alpha = 0.45f)
                        ),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Campaign,
                                contentDescription = null,
                                tint = if (studioSettings.maintenanceMode) StatusWarning else StatusInfo
                            )
                            Text(
                                text = if (studioSettings.maintenanceMode) {
                                    "Maintenance Mode Active: New renders are temporarily paused by studio admins."
                                } else {
                                    studioSettings.announcementBanner
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = StudioTextPrimary
                            )
                        }
                    }
                }
            }

            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(22.dp))
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.img_studio_hero),
                        contentDescription = "Franklin AI Studio Hero",
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(220.dp),
                        contentScale = ContentScale.Crop
                    )
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .background(
                                Brush.verticalGradient(
                                    colors = listOf(
                                        StudioObsidian.copy(alpha = 0.25f),
                                        StudioObsidian.copy(alpha = 0.92f)
                                    )
                                )
                            )
                    )
                    Column(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "Welcome back, ${userProfile?.displayName?.substringBefore(" ") ?: "Director"}",
                            style = MaterialTheme.typography.labelMedium,
                            color = LuminousCyan
                        )
                        Text(
                            text = "Create Cinema-Grade AI Video",
                            style = MaterialTheme.typography.headlineMedium,
                            color = StudioTextPrimary,
                            fontWeight = FontWeight.Bold
                        )
                        GradientPrimaryButton(
                            text = "Create Video",
                            onClick = onNavigateCreate,
                            icon = {
                                Icon(
                                    imageVector = Icons.Rounded.MovieCreation,
                                    contentDescription = null,
                                    tint = Color.White
                                )
                            },
                            modifier = Modifier.fillMaxWidth(),
                            testTag = "dashboard_create_video_button"
                        )
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    StudioMetricTile(
                        label = "Renders",
                        value = "${generations.size}",
                        accent = ElectricViolet,
                        modifier = Modifier.weight(1f)
                    )
                    StudioMetricTile(
                        label = "AI Prompts",
                        value = "${userProfile?.totalPromptAssists ?: 0}",
                        accent = ElectricBlue,
                        modifier = Modifier.weight(1f)
                    )
                    StudioMetricTile(
                        label = "Engine",
                        value = if (endpointConfigured) "Online" else "Needs URL",
                        accent = if (endpointConfigured) LuminousCyan else StatusWarning,
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Active Provider: ${activeProvider.displayName}",
                                style = MaterialTheme.typography.titleSmall,
                                color = StudioTextPrimary
                            )
                            Text(
                                text = if (endpointConfigured) {
                                    "Connected to configured video API endpoint."
                                } else {
                                    "AI Prompt Assistant is live. Add a video API URL in Studio Setup to dispatch live renders."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = StudioTextSecondary
                            )
                        }
                        TextButton(onClick = onNavigateSettings) {
                            Text("Configure", color = LuminousCyan)
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.AutoAwesome,
                            contentDescription = null,
                            tint = LuminousCyan,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Director Prompt Starters",
                            style = MaterialTheme.typography.titleMedium,
                            color = StudioTextPrimary
                        )
                    }
                }
            }

            item {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(STUDIO_STARTERS) { starter ->
                        Surface(
                            modifier = Modifier
                                .width(236.dp)
                                .clickable { onUseStarter(starter) }
                                .testTag("starter_${starter.title}"),
                            shape = RoundedCornerShape(16.dp),
                            color = StudioSurface,
                            border = BorderStroke(1.dp, StudioBorder)
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = "${starter.style.wireValue} · ${starter.camera.wireValue}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = LuminousCyan
                                )
                                Text(
                                    text = starter.title,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = StudioTextPrimary
                                )
                                Text(
                                    text = starter.prompt,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = StudioTextSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.VideoLibrary,
                            contentDescription = null,
                            tint = ElectricViolet,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Recent Generations",
                            style = MaterialTheme.typography.titleMedium,
                            color = StudioTextPrimary
                        )
                    }
                    TextButton(onClick = onNavigateGallery) {
                        Text("View Gallery", color = LuminousCyan)
                    }
                }
            }

            if (generations.isEmpty()) {
                item {
                    StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.img_empty_reel),
                                contentDescription = "No generations yet",
                                modifier = Modifier
                                    .size(72.dp)
                                    .clip(RoundedCornerShape(12.dp)),
                                contentScale = ContentScale.Crop
                            )
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = "Your cinema reel is ready",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = StudioTextPrimary
                                )
                                Text(
                                    text = "Start with Text-to-Video or animate an image in the Studio workspace.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = StudioTextSecondary
                                )
                            }
                        }
                    }
                }
            } else {
                items(generations.take(5), key = { it.id }) { gen ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenGeneration(gen) },
                        shape = RoundedCornerShape(16.dp),
                        color = StudioSurface,
                        border = BorderStroke(1.dp, StudioBorder)
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(StudioSurfaceElevated),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = if (gen.status == GenerationStatus.COMPLETED.wireValue) {
                                        Icons.Rounded.PlayArrow
                                    } else {
                                        Icons.Rounded.Collections
                                    },
                                    contentDescription = null,
                                    tint = LuminousCyan
                                )
                            }
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = gen.prompt,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = StudioTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${gen.durationSeconds}s · ${gen.aspectRatio} · ${gen.visualStyle} · ${gen.quality}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = StudioTextSecondary
                                )
                            }
                            GenerationStatusBadge(status = GenerationStatus.fromWire(gen.status))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StudioMetricTile(
    label: String,
    value: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = StudioSurface,
        border = BorderStroke(1.dp, StudioBorder)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = StudioTextSecondary
            )
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                color = accent,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
