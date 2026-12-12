package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AdminPanelSettings
import android.content.Intent
import androidx.compose.material.icons.rounded.BugReport
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.SettingsEthernet
import androidx.compose.material.icons.rounded.Share
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import coil.compose.AsyncImage
import com.example.data.auth.signOutUser
import com.example.data.model.AppSettings
import com.example.data.model.AspectRatioOption
import com.example.data.model.QualityPreset
import com.example.data.model.ReportStatus
import com.example.data.model.UserProfile
import com.example.data.model.UserReport
import com.example.data.model.VideoProviderType
import com.example.data.model.VisualStyle
import com.example.data.video.LocalProviderConfig
import com.example.ui.components.GradientPrimaryButton
import com.example.ui.components.ReportIssueDialog
import com.example.ui.components.ReportStatusBadge
import com.example.ui.components.StudioGlassCard
import com.example.ui.theme.ElectricBlue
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

@kotlin.OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileSettingsScreen(
    userProfile: UserProfile?,
    isAdmin: Boolean,
    studioSettings: AppSettings,
    localConfig: LocalProviderConfig,
    reportsState: UiState<List<UserReport>>,
    viewModel: StudioViewModel,
    onOpenAdminDashboard: () -> Unit,
    onSignedOut: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }

    var displayName by remember { mutableStateOf(userProfile?.displayName ?: viewModel.currentUserName) }
    var preferredStyle by remember { mutableStateOf(VisualStyle.fromWire(userProfile?.preferredStyle)) }
    var preferredQuality by remember { mutableStateOf(QualityPreset.fromWire(userProfile?.preferredQuality)) }
    var preferredAspect by remember { mutableStateOf(AspectRatioOption.fromWire(userProfile?.preferredAspectRatio)) }

    var selectedProvider by remember { mutableStateOf(VideoProviderType.fromWire(localConfig.preferredProviderId)) }
    var endpointInput by remember { mutableStateOf(localConfig.customEndpointOverride) }
    var apiTokenInput by remember { mutableStateOf(localConfig.apiToken) }
    var showReportDialog by remember { mutableStateOf(false) }

    LaunchedEffect(userProfile) {
        if (userProfile != null) {
            displayName = userProfile.displayName
            preferredStyle = VisualStyle.fromWire(userProfile.preferredStyle)
            preferredQuality = QualityPreset.fromWire(userProfile.preferredQuality)
            preferredAspect = AspectRatioOption.fromWire(userProfile.preferredAspectRatio)
        }
    }

    LaunchedEffect(localConfig) {
        selectedProvider = VideoProviderType.fromWire(localConfig.preferredProviderId)
        endpointInput = localConfig.customEndpointOverride
        apiTokenInput = localConfig.apiToken
    }

    val reports = (reportsState as? UiState.Success)?.data.orEmpty()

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
                Text(
                    text = "Profile & Studio Settings",
                    style = MaterialTheme.typography.headlineSmall,
                    color = StudioTextPrimary
                )
            }

            // Account Header Card
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        val photo = userProfile?.photoUrl ?: viewModel.currentUserPhotoUrl
                        if (!photo.isNullOrBlank()) {
                            AsyncImage(
                                model = photo,
                                contentDescription = "Profile avatar",
                                modifier = Modifier
                                    .size(56.dp)
                                    .clip(CircleShape),
                                contentScale = ContentScale.Crop
                            )
                        } else {
                            Box(
                                modifier = Modifier
                                    .size(56.dp)
                                    .clip(CircleShape)
                                    .background(ElectricViolet.copy(alpha = 0.25f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Rounded.Person, contentDescription = null, tint = LuminousCyan)
                            }
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = userProfile?.displayName ?: viewModel.currentUserName.ifBlank { "Creator" },
                                style = MaterialTheme.typography.titleMedium,
                                color = StudioTextPrimary
                            )
                            Text(
                                text = viewModel.currentUserEmail,
                                style = MaterialTheme.typography.bodySmall,
                                color = StudioTextSecondary
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = if (isAdmin) "ROLE: STUDIO ADMIN" else "ROLE: CREATOR",
                                style = MaterialTheme.typography.labelSmall,
                                color = LuminousCyan
                            )
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Generations: ${userProfile?.totalGenerations ?: 0}",
                            style = MaterialTheme.typography.labelMedium,
                            color = StudioTextSecondary
                        )
                        Text(
                            text = "AI Assists: ${userProfile?.totalPromptAssists ?: 0}",
                            style = MaterialTheme.typography.labelMedium,
                            color = StudioTextSecondary
                        )
                    }
                }
            }

            // Role-Based Admin Dashboard Entry (ONLY visible when isAdmin == true)
            if (isAdmin) {
                item {
                    StudioGlassCard(
                        modifier = Modifier.fillMaxWidth(),
                        borderColor = ElectricViolet.copy(alpha = 0.6f)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(
                                    Icons.Rounded.AdminPanelSettings,
                                    contentDescription = "Admin console",
                                    tint = LuminousCyan
                                )
                                Column {
                                    Text(
                                        text = "Admin Console",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = StudioTextPrimary
                                    )
                                    Text(
                                        text = "Manage users, API usage, failures, reports, and studio settings.",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = StudioTextSecondary
                                    )
                                }
                            }
                            GradientPrimaryButton(
                                text = "Open",
                                onClick = onOpenAdminDashboard,
                                testTag = "open_admin_dashboard_button"
                            )
                        }
                    }
                }
            }

            // Studio Preferences Card
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("Creator Preferences", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = displayName,
                        onValueChange = { displayName = it },
                        label = { Text("Display Name") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("profile_display_name_input")
                    )

                    Spacer(Modifier.height(12.dp))
                    Text("Default Visual Style", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                    Spacer(Modifier.height(6.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        VisualStyle.entries.forEach { style ->
                            FilterChip(
                                selected = preferredStyle == style,
                                onClick = { preferredStyle = style },
                                label = { Text(style.wireValue) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricViolet.copy(alpha = 0.28f),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Text("Default Quality", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                    Spacer(Modifier.height(6.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        QualityPreset.entries.forEach { q ->
                            FilterChip(
                                selected = preferredQuality == q,
                                onClick = { preferredQuality = q },
                                label = { Text(q.wireValue) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = ElectricBlue.copy(alpha = 0.28f),
                                    selectedLabelColor = Color.White
                                )
                            )
                        }
                    }

                    Spacer(Modifier.height(12.dp))
                    Text("Default Aspect Ratio", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                    Spacer(Modifier.height(6.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        AspectRatioOption.entries.forEach { ratio ->
                            FilterChip(
                                selected = preferredAspect == ratio,
                                onClick = { preferredAspect = ratio },
                                label = { Text(ratio.wireValue) }
                            )
                        }
                    }

                    Spacer(Modifier.height(14.dp))
                    OutlinedButton(
                        onClick = {
                            viewModel.saveUserPreferences(
                                displayName = displayName,
                                preferredStyle = preferredStyle,
                                preferredQuality = preferredQuality,
                                preferredAspectRatio = preferredAspect
                            )
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("save_preferences_button")
                    ) {
                        Icon(Icons.Rounded.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Save Profile Preferences")
                    }
                }
            }

            // Video Engine Connection (On-Device Local Config)
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Rounded.SettingsEthernet, contentDescription = null, tint = LuminousCyan)
                        Text(
                            text = "Video Engine Connection (Device-Local)",
                            style = MaterialTheme.typography.titleSmall,
                            color = StudioTextPrimary
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Studio global endpoint: ${studioSettings.apiEndpointUrl.ifBlank { "Not configured" }}. " +
                            "You may set a personal proxy URL & bearer token stored locally on this device.",
                        style = MaterialTheme.typography.bodySmall,
                        color = StudioTextSecondary
                    )
                    Spacer(Modifier.height(10.dp))

                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        VideoProviderType.entries.forEach { provider ->
                            FilterChip(
                                selected = selectedProvider == provider,
                                onClick = { selectedProvider = provider },
                                label = { Text(provider.displayName) }
                            )
                        }
                    }

                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = endpointInput,
                        onValueChange = { endpointInput = it },
                        label = { Text("Video Proxy Base URL (https://...)") },
                        placeholder = { Text("https://your-video-proxy.example.com/v1") },
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("local_endpoint_input")
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = apiTokenInput,
                        onValueChange = { apiTokenInput = it },
                        label = { Text("Provider Bearer Token (kept local)") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("local_token_input")
                    )
                    Spacer(Modifier.height(10.dp))
                    OutlinedButton(
                        onClick = {
                            viewModel.saveLocalProviderConfig(
                                endpointOverride = endpointInput,
                                apiToken = apiTokenInput,
                                providerType = selectedProvider
                            )
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("save_engine_config_button")
                    ) {
                        Text("Save Local Engine Config")
                    }
                }
            }

            // Direct App Links Card
            item {
                val clipboard = LocalClipboardManager.current
                val directLinks = listOf(
                    "Open Studio Home" to "franklinstudio://open",
                    "Open Create Workspace" to "franklinstudio://create",
                    "Open Video Gallery" to "franklinstudio://gallery"
                )
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Rounded.Link, contentDescription = null, tint = LuminousCyan)
                        Text("Direct App Links", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Tap or share these links on a device with Franklin Studio installed to launch directly into a screen.",
                        style = MaterialTheme.typography.bodySmall,
                        color = StudioTextSecondary
                    )
                    Spacer(Modifier.height(10.dp))
                    directLinks.forEach { (label, url) ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(label, style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                                Text(url, style = MaterialTheme.typography.labelSmall, color = LuminousCyan)
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                OutlinedButton(
                                    onClick = { clipboard.setText(AnnotatedString(url)) },
                                    modifier = Modifier.testTag("copy_link_$label")
                                ) {
                                    Icon(Icons.Rounded.ContentCopy, contentDescription = "Copy $label", modifier = Modifier.size(16.dp))
                                }
                                OutlinedButton(
                                    onClick = {
                                        val share = Intent(Intent.ACTION_SEND).apply {
                                            type = "text/plain"
                                            putExtra(Intent.EXTRA_TEXT, url)
                                        }
                                        context.startActivity(Intent.createChooser(share, "Share Franklin Studio Link"))
                                    }
                                ) {
                                    Icon(Icons.Rounded.Share, contentDescription = "Share $label", modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }
            }

            // Support Reports Section
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.BugReport, contentDescription = null, tint = LuminousCyan)
                            Text("Support & Issue Reports", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                        }
                        OutlinedButton(
                            onClick = { showReportDialog = true },
                            modifier = Modifier.testTag("open_report_dialog_button")
                        ) {
                            Text("New Report")
                        }
                    }

                    if (reports.isEmpty()) {
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text = "No submitted reports yet.",
                            style = MaterialTheme.typography.bodySmall,
                            color = StudioTextSecondary
                        )
                    }
                }
            }

            items(reports, key = { it.id }) { report ->
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = StudioSurfaceElevated,
                    border = BorderStroke(1.dp, StudioBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(report.category, style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                            ReportStatusBadge(status = ReportStatus.fromWire(report.status))
                        }
                        Text(report.description, style = MaterialTheme.typography.bodySmall, color = StudioTextSecondary)
                        if (!report.adminNotes.isNullOrBlank()) {
                            Text(
                                text = "Admin response: ${report.adminNotes}",
                                style = MaterialTheme.typography.bodySmall,
                                color = LuminousCyan
                            )
                        }
                    }
                }
            }

            // Sign Out
            item {
                Button(
                    onClick = {
                        signOutUser(
                            credentialManager = credentialManager,
                            scope = scope,
                            onSignOutComplete = onSignedOut
                        )
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = StatusError.copy(alpha = 0.16f),
                        contentColor = StatusError
                    ),
                    border = BorderStroke(1.dp, StatusError.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .testTag("sign_out_button")
                ) {
                    Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Sign Out")
                }
                Spacer(Modifier.height(16.dp))
            }
        }
    }

    if (showReportDialog) {
        ReportIssueDialog(
            generationId = null,
            onDismiss = { showReportDialog = false },
            onSubmit = { cat, desc ->
                viewModel.submitUserReport(cat, desc, null)
            }
        )
    }
}
