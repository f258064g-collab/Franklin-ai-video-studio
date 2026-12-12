package com.example.ui.screens

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.model.AppSettings
import com.example.data.model.GenerationStatus
import com.example.data.model.QualityPreset
import com.example.data.model.ReportStatus
import com.example.data.model.UserProfile
import com.example.data.model.UserReport
import com.example.data.model.VideoGeneration
import com.example.data.model.VideoProviderType
import com.example.ui.components.GenerationStatusBadge
import com.example.ui.components.GradientPrimaryButton
import com.example.ui.components.ReportStatusBadge
import com.example.ui.components.StudioGlassCard
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricViolet
import com.example.ui.theme.LuminousCyan
import com.example.ui.theme.StatusError
import com.example.ui.theme.StatusSuccess
import com.example.ui.theme.StatusWarning
import com.example.ui.theme.StudioBorder
import com.example.ui.theme.StudioCharcoal
import com.example.ui.theme.StudioObsidian
import com.example.ui.theme.StudioSurfaceElevated
import com.example.ui.theme.StudioTextPrimary
import com.example.ui.theme.StudioTextSecondary
import com.example.ui.viewmodel.AdminViewModel
import com.example.ui.viewmodel.UiState

@kotlin.OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AdminDashboardScreen(
    adminViewModel: AdminViewModel,
    onBack: () -> Unit
) {
    BackHandler { onBack() }

    val metrics by adminViewModel.metrics.collectAsStateWithLifecycle()
    val usersState by adminViewModel.allUsersState.collectAsStateWithLifecycle()
    val generationsState by adminViewModel.allGenerationsState.collectAsStateWithLifecycle()
    val reportsState by adminViewModel.allReportsState.collectAsStateWithLifecycle()
    val settings by adminViewModel.studioSettings.collectAsStateWithLifecycle()
    val banner by adminViewModel.adminBanner.collectAsStateWithLifecycle()

    var selectedTab by remember { mutableIntStateOf(0) }
    var reportToEdit by remember { mutableStateOf<UserReport?>(null) }

    Scaffold(
        containerColor = StudioObsidian,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = StudioCharcoal),
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("admin_back_button")) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = StudioTextPrimary)
                    }
                },
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Rounded.AdminPanelSettings, contentDescription = null, tint = LuminousCyan)
                        Text("Studio Admin Console", style = MaterialTheme.typography.titleLarge)
                    }
                }
            )
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentAlignment = Alignment.TopCenter
        ) {
            Column(
                modifier = Modifier
                    .widthIn(max = 960.dp)
                    .fillMaxSize()
            ) {
                TabRow(
                    selectedTabIndex = selectedTab,
                    containerColor = StudioCharcoal,
                    contentColor = StudioTextPrimary
                ) {
                    Tab(selected = selectedTab == 0, onClick = { selectedTab = 0 }, text = { Text("Overview") })
                    Tab(selected = selectedTab == 1, onClick = { selectedTab = 1 }, text = { Text("Users") })
                    Tab(selected = selectedTab == 2, onClick = { selectedTab = 2 }, text = { Text("Jobs") })
                    Tab(selected = selectedTab == 3, onClick = { selectedTab = 3 }, text = { Text("Settings") })
                }

                if (banner != null) {
                    Surface(
                        color = StatusSuccess.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, StatusSuccess.copy(alpha = 0.45f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(banner.orEmpty(), style = MaterialTheme.typography.bodySmall, color = StatusSuccess)
                            TextButton(onClick = { adminViewModel.clearBanner() }) {
                                Text("OK", color = LuminousCyan)
                            }
                        }
                    }
                }

                when (selectedTab) {
                    0 -> AdminOverviewTab(
                        metrics = metrics,
                        reportsState = reportsState,
                        generationsState = generationsState,
                        onTriageReport = { reportToEdit = it }
                    )
                    1 -> AdminUsersTab(
                        usersState = usersState,
                        onToggleSuspend = { u ->
                            val nextStatus = if (u.status == "active") "suspended" else "active"
                            adminViewModel.updateUserRoleAndStatus(u, u.role, nextStatus)
                        },
                        onToggleAdmin = { u ->
                            val nextRole = if (u.role == "admin") "creator" else "admin"
                            adminViewModel.updateUserRoleAndStatus(u, nextRole, u.status)
                        }
                    )
                    2 -> AdminJobsTab(generationsState = generationsState)
                    3 -> AdminSettingsTab(
                        settings = settings,
                        onSaveSettings = { adminViewModel.saveStudioSettings(it) }
                    )
                }
            }
        }
    }

    if (reportToEdit != null) {
        val target = reportToEdit!!
        var status by remember(target.id) { mutableStateOf(ReportStatus.fromWire(target.status)) }
        var notes by remember(target.id) { mutableStateOf(target.adminNotes.orEmpty()) }
        AlertDialog(
            onDismissRequest = { reportToEdit = null },
            containerColor = StudioSurfaceElevated,
            title = { Text("Triage User Report") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("${target.userEmail} · ${target.category}", style = MaterialTheme.typography.labelMedium, color = LuminousCyan)
                    Text(target.description, style = MaterialTheme.typography.bodySmall, color = StudioTextSecondary)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        ReportStatus.entries.forEach { st ->
                            FilterChip(
                                selected = status == st,
                                onClick = { status = st },
                                label = { Text(st.label) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        label = { Text("Admin Resolution Notes") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        adminViewModel.updateReport(target.id, status, notes)
                        reportToEdit = null
                    }
                ) {
                    Text("Save", color = LuminousCyan)
                }
            },
            dismissButton = {
                TextButton(onClick = { reportToEdit = null }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun AdminOverviewTab(
    metrics: com.example.ui.viewmodel.AdminMetrics,
    reportsState: UiState<List<UserReport>>,
    generationsState: UiState<List<VideoGeneration>>,
    onTriageReport: (UserReport) -> Unit
) {
    val reports = (reportsState as? UiState.Success)?.data.orEmpty()
    val generations = (generationsState as? UiState.Success)?.data.orEmpty()
    val providerBreakdown = generations.groupingBy { it.providerName }.eachCount()

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AdminKpiCard("Registered Users", "${metrics.totalUsers}", ElectricViolet, Modifier.weight(1f))
                AdminKpiCard("Total Requests", "${metrics.totalRequests}", ElectricBlue, Modifier.weight(1f))
            }
        }
        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AdminKpiCard("Success Rate", "${metrics.successRatePercent}%", StatusSuccess, Modifier.weight(1f))
                AdminKpiCard("Failures", "${metrics.failedCount}", StatusError, Modifier.weight(1f))
                AdminKpiCard("Open Reports", "${metrics.openReportsCount}", StatusWarning, Modifier.weight(1f))
            }
        }
        item {
            StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                Text("API Provider Usage", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                Spacer(Modifier.height(6.dp))
                if (providerBreakdown.isEmpty()) {
                    Text("No API requests recorded yet.", style = MaterialTheme.typography.bodySmall, color = StudioTextSecondary)
                } else {
                    providerBreakdown.forEach { (provider, count) ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(provider, style = MaterialTheme.typography.bodySmall, color = StudioTextPrimary)
                            Text("$count requests", style = MaterialTheme.typography.labelMedium, color = LuminousCyan)
                        }
                    }
                }
            }
        }
        item {
            Text("User Reports Queue", style = MaterialTheme.typography.titleMedium, color = StudioTextPrimary)
        }
        if (reports.isEmpty()) {
            item {
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Text("All clear — no user reports filed.", style = MaterialTheme.typography.bodySmall, color = StudioTextSecondary)
                }
            }
        } else {
            items(reports, key = { it.id }) { report ->
                StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("${report.category} · ${report.userEmail}", style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary, modifier = Modifier.weight(1f))
                        ReportStatusBadge(status = ReportStatus.fromWire(report.status))
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(report.description, style = MaterialTheme.typography.bodySmall, color = StudioTextSecondary)
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(onClick = { onTriageReport(report) }) {
                        Text("Update Status / Notes")
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminUsersTab(
    usersState: UiState<List<UserProfile>>,
    onToggleSuspend: (UserProfile) -> Unit,
    onToggleAdmin: (UserProfile) -> Unit
) {
    when (usersState) {
        is UiState.Loading -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Loading users...", color = StudioTextSecondary)
        }
        is UiState.Error -> Box(Modifier.fillMaxSize().padding(16.dp)) {
            Text(usersState.message, color = StatusError)
        }
        is UiState.Success -> {
            LazyColumn(
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(usersState.data, key = { it.userId }) { user ->
                    StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(user.displayName, style = MaterialTheme.typography.titleSmall, color = StudioTextPrimary)
                                Text(user.email, style = MaterialTheme.typography.bodySmall, color = StudioTextSecondary)
                                Text(
                                    text = "Role: ${user.role} · Status: ${user.status} · Renders: ${user.totalGenerations}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = LuminousCyan
                                )
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { onToggleSuspend(user) }) {
                                Text(if (user.status == "active") "Suspend" else "Reactivate")
                            }
                            OutlinedButton(onClick = { onToggleAdmin(user) }) {
                                Text(if (user.role == "admin") "Revoke Admin" else "Grant Admin")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AdminJobsTab(generationsState: UiState<List<VideoGeneration>>) {
    var onlyFailures by remember { mutableStateOf(false) }
    val items = ((generationsState as? UiState.Success)?.data.orEmpty()).filter {
        !onlyFailures || it.status == GenerationStatus.FAILED.wireValue || it.status == GenerationStatus.CONFIG_REQUIRED.wireValue
    }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = !onlyFailures, onClick = { onlyFailures = false }, label = { Text("All Requests") })
                FilterChip(selected = onlyFailures, onClick = { onlyFailures = true }, label = { Text("Failures & Config") })
            }
        }
        items(items, key = { it.id }) { gen ->
            StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(gen.userEmail, style = MaterialTheme.typography.labelSmall, color = LuminousCyan)
                    GenerationStatusBadge(status = GenerationStatus.fromWire(gen.status))
                }
                Spacer(Modifier.height(4.dp))
                Text(gen.prompt, style = MaterialTheme.typography.bodySmall, color = StudioTextPrimary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(
                    text = "${gen.providerName} · ${gen.durationSeconds}s · ${gen.quality} · ${gen.aspectRatio}",
                    style = MaterialTheme.typography.labelSmall,
                    color = StudioTextSecondary
                )
                if (!gen.errorMessage.isNullOrBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Text(gen.errorMessage, style = MaterialTheme.typography.bodySmall, color = StatusError)
                }
            }
        }
    }
}

@kotlin.OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AdminSettingsTab(
    settings: AppSettings,
    onSaveSettings: (AppSettings) -> Unit
) {
    var providerType by remember { mutableStateOf(VideoProviderType.fromWire(settings.providerType)) }
    var endpointUrl by remember { mutableStateOf(settings.apiEndpointUrl) }
    var defaultQuality by remember { mutableStateOf(QualityPreset.fromWire(settings.defaultQuality)) }
    var maxDuration by remember { mutableIntStateOf(settings.maxDurationSeconds.toInt().coerceIn(5, 15)) }
    var promptAssistEnabled by remember { mutableStateOf(settings.promptAssistantEnabled) }
    var maintenanceMode by remember { mutableStateOf(settings.maintenanceMode) }
    var banner by remember { mutableStateOf(settings.announcementBanner) }

    LaunchedEffect(settings) {
        providerType = VideoProviderType.fromWire(settings.providerType)
        endpointUrl = settings.apiEndpointUrl
        defaultQuality = QualityPreset.fromWire(settings.defaultQuality)
        maxDuration = settings.maxDurationSeconds.toInt().coerceIn(5, 15)
        promptAssistEnabled = settings.promptAssistantEnabled
        maintenanceMode = settings.maintenanceMode
        banner = settings.announcementBanner
    }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            StudioGlassCard(modifier = Modifier.fillMaxWidth()) {
                Text("Global Video Engine & App Settings", style = MaterialTheme.typography.titleMedium, color = StudioTextPrimary)
                Spacer(Modifier.height(10.dp))
                Text("Default Provider", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    VideoProviderType.entries.forEach { p ->
                        FilterChip(
                            selected = providerType == p,
                            onClick = { providerType = p },
                            label = { Text(p.displayName) }
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = endpointUrl,
                    onValueChange = { endpointUrl = it },
                    label = { Text("Global Video Backend Proxy URL") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(10.dp))
                Text("Max Clip Duration", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(5, 8, 10, 15).forEach { sec ->
                        FilterChip(
                            selected = maxDuration == sec,
                            onClick = { maxDuration = sec },
                            label = { Text("${sec}s") }
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Text("Default Quality", style = MaterialTheme.typography.labelLarge, color = StudioTextPrimary)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    QualityPreset.entries.forEach { q ->
                        FilterChip(
                            selected = defaultQuality == q,
                            onClick = { defaultQuality = q },
                            label = { Text(q.wireValue) }
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Enable AI Prompt Assistant", color = StudioTextPrimary)
                    Switch(checked = promptAssistEnabled, onCheckedChange = { promptAssistEnabled = it })
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Studio Maintenance Mode", color = StudioTextPrimary)
                    Switch(checked = maintenanceMode, onCheckedChange = { maintenanceMode = it })
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = banner,
                    onValueChange = { banner = it },
                    label = { Text("Studio Announcement Banner") },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(14.dp))
                GradientPrimaryButton(
                    text = "Save Global Studio Settings",
                    onClick = {
                        onSaveSettings(
                            AppSettings(
                                providerType = providerType.wireValue,
                                apiEndpointUrl = endpointUrl.trim(),
                                defaultQuality = defaultQuality.wireValue,
                                maxDurationSeconds = maxDuration.toLong(),
                                promptAssistantEnabled = promptAssistEnabled,
                                maintenanceMode = maintenanceMode,
                                announcementBanner = banner.trim()
                            )
                        )
                    },
                    modifier = Modifier.fillMaxWidth(),
                    testTag = "admin_save_settings_button"
                )
            }
        }
    }
}

@Composable
private fun AdminKpiCard(
    label: String,
    value: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = StudioSurfaceElevated,
        border = BorderStroke(1.dp, StudioBorder)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = StudioTextSecondary)
            Spacer(Modifier.height(4.dp))
            Text(value, style = MaterialTheme.typography.headlineSmall, color = accent, fontWeight = FontWeight.Bold)
        }
    }
}
