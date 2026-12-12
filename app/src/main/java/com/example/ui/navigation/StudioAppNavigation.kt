package com.example.ui.navigation

import android.net.Uri
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.MovieCreation
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.VideoLibrary
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.MovieCreation
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.VideoLibrary
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.R
import com.example.data.ai.PromptAssistantRepository
import com.example.data.firestore.StudioRepository
import com.example.data.video.ProviderConfigStore
import com.example.data.video.VideoGenerationEngine
import com.example.ui.screens.AdminDashboardScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.CreateStudioScreen
import com.example.ui.screens.DashboardScreen
import com.example.ui.screens.GalleryHistoryScreen
import com.example.ui.screens.ProfileSettingsScreen
import com.example.ui.theme.ElectricViolet
import com.example.ui.theme.LuminousCyan
import com.example.ui.theme.StudioCharcoal
import com.example.ui.theme.StudioObsidian
import com.example.ui.theme.StudioSurfaceElevated
import com.example.ui.theme.StudioTextPrimary
import com.example.ui.theme.StudioTextSecondary
import com.example.ui.viewmodel.AdminViewModel
import com.example.ui.viewmodel.StudioViewModel
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.serialization.Serializable

@Serializable
data object DashboardRoute

@Serializable
data object CreateStudioRoute

@Serializable
data object GalleryRoute

@Serializable
data object ProfileSettingsRoute

@Serializable
data object AdminDashboardRoute

private data class TopLevelTab<T : Any>(
    val route: T,
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val testTag: String
)

private val TOP_TABS = listOf(
    TopLevelTab(DashboardRoute, "Home", Icons.Rounded.Home, Icons.Outlined.Home, "nav_home"),
    TopLevelTab(CreateStudioRoute, "Create", Icons.Rounded.MovieCreation, Icons.Outlined.MovieCreation, "nav_create"),
    TopLevelTab(GalleryRoute, "Gallery", Icons.Rounded.VideoLibrary, Icons.Outlined.VideoLibrary, "nav_gallery"),
    TopLevelTab(ProfileSettingsRoute, "Studio", Icons.Rounded.Person, Icons.Outlined.Person, "nav_studio")
)

@Composable
fun StudioAppRoot(
    deepLinkUri: Uri? = null,
    onDeepLinkConsumed: () -> Unit = {}
) {
    var currentUser by remember { mutableStateOf(Firebase.auth.currentUser) }

    DisposableEffect(Unit) {
        val listener = FirebaseAuth.AuthStateListener { auth ->
            currentUser = auth.currentUser
        }
        Firebase.auth.addAuthStateListener(listener)
        onDispose { Firebase.auth.removeAuthStateListener(listener) }
    }

    val user = currentUser
    if (user == null) {
        AuthScreen(
            onAuthSuccess = { currentUser = Firebase.auth.currentUser }
        )
    } else {
        key(user.uid) {
            AuthenticatedStudioShell(
                currentUserId = user.uid,
                currentUserEmail = user.email.orEmpty(),
                currentUserName = user.displayName.orEmpty(),
                currentUserPhotoUrl = user.photoUrl?.toString(),
                isEmailVerified = user.isEmailVerified,
                deepLinkUri = deepLinkUri,
                onDeepLinkConsumed = onDeepLinkConsumed,
                onSignedOut = { currentUser = null }
            )
        }
    }
}

@Composable
private fun AuthenticatedStudioShell(
    currentUserId: String,
    currentUserEmail: String,
    currentUserName: String,
    currentUserPhotoUrl: String?,
    isEmailVerified: Boolean,
    deepLinkUri: Uri?,
    onDeepLinkConsumed: () -> Unit,
    onSignedOut: () -> Unit
) {
    val studioViewModel: StudioViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY])
                val dbId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(dbId)
                StudioViewModel(
                    repository = StudioRepository(db),
                    promptAssistant = PromptAssistantRepository(),
                    videoEngine = VideoGenerationEngine(),
                    providerConfigStore = ProviderConfigStore(app),
                    currentUserId = currentUserId,
                    currentUserEmail = currentUserEmail,
                    currentUserName = currentUserName,
                    currentUserPhotoUrl = currentUserPhotoUrl,
                    isEmailVerified = isEmailVerified
                )
            }
        }
    )

    val userProfile by studioViewModel.userProfile.collectAsStateWithLifecycle()
    val isAdmin by studioViewModel.isAdmin.collectAsStateWithLifecycle()
    val studioSettings by studioViewModel.studioSettings.collectAsStateWithLifecycle()
    val localConfig by studioViewModel.localProviderConfig.collectAsStateWithLifecycle()
    val generationsState by studioViewModel.generationsState.collectAsStateWithLifecycle()
    val reportsState by studioViewModel.reportsState.collectAsStateWithLifecycle()
    val workspace by studioViewModel.workspace.collectAsStateWithLifecycle()
    val promptAssistState by studioViewModel.promptAssistState.collectAsStateWithLifecycle()

    val navController = rememberNavController()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination
    val isAdminRoute = currentDestination?.hasRoute<AdminDashboardRoute>() == true

    fun navigateTab(route: Any) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    LaunchedEffect(deepLinkUri) {
        val uri = deepLinkUri ?: return@LaunchedEffect
        val target = (uri.host ?: uri.path)?.lowercase().orEmpty()
        when {
            "create" in target -> navigateTab(CreateStudioRoute)
            "gallery" in target -> navigateTab(GalleryRoute)
            "studio" in target || "settings" in target -> navigateTab(ProfileSettingsRoute)
            else -> navigateTab(DashboardRoute)
        }
        onDeepLinkConsumed()
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useNavRail = maxWidth >= 720.dp

        Scaffold(
            containerColor = StudioObsidian,
            contentWindowInsets = WindowInsets.safeDrawing,
            bottomBar = {
                if (!useNavRail && !isAdminRoute) {
                    NavigationBar(
                        containerColor = StudioCharcoal,
                        contentColor = StudioTextPrimary
                    ) {
                        TOP_TABS.forEach { tab ->
                            val selected = currentDestination?.hasRoute(tab.route::class) == true
                            NavigationBarItem(
                                selected = selected,
                                onClick = { navigateTab(tab.route) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                        contentDescription = tab.label
                                    )
                                },
                                label = { Text(tab.label) },
                                modifier = Modifier.testTag(tab.testTag),
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = LuminousCyan,
                                    selectedTextColor = StudioTextPrimary,
                                    indicatorColor = ElectricViolet.copy(alpha = 0.24f),
                                    unselectedIconColor = StudioTextSecondary,
                                    unselectedTextColor = StudioTextSecondary
                                )
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useNavRail && !isAdminRoute) {
                    NavigationRail(
                        containerColor = StudioCharcoal,
                        contentColor = StudioTextPrimary,
                        modifier = Modifier.fillMaxHeight()
                    ) {
                        TOP_TABS.forEach { tab ->
                            val selected = currentDestination?.hasRoute(tab.route::class) == true
                            NavigationRailItem(
                                selected = selected,
                                onClick = { navigateTab(tab.route) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                        contentDescription = tab.label
                                    )
                                },
                                label = { Text(tab.label) },
                                modifier = Modifier.testTag(tab.testTag),
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = LuminousCyan,
                                    selectedTextColor = StudioTextPrimary,
                                    indicatorColor = ElectricViolet.copy(alpha = 0.24f),
                                    unselectedIconColor = StudioTextSecondary,
                                    unselectedTextColor = StudioTextSecondary
                                )
                            )
                        }
                    }
                }

                Box(modifier = Modifier.weight(1f).fillMaxSize()) {
                    NavHost(
                        navController = navController,
                        startDestination = DashboardRoute
                    ) {
                        composable<DashboardRoute> {
                            DashboardScreen(
                                userProfile = userProfile,
                                studioSettings = studioSettings,
                                localConfig = localConfig,
                                generationsState = generationsState,
                                onNavigateCreate = { navigateTab(CreateStudioRoute) },
                                onNavigateGallery = { navigateTab(GalleryRoute) },
                                onNavigateSettings = { navigateTab(ProfileSettingsRoute) },
                                onUseStarter = { starter ->
                                    studioViewModel.applyExamplePrompt(
                                        starter.prompt,
                                        starter.style,
                                        starter.camera
                                    )
                                    navigateTab(CreateStudioRoute)
                                },
                                onOpenGeneration = { gen ->
                                    studioViewModel.setActivePreviewGeneration(gen.id)
                                    navigateTab(CreateStudioRoute)
                                }
                            )
                        }

                        composable<CreateStudioRoute> {
                            CreateStudioScreen(
                                workspace = workspace,
                                promptAssistState = promptAssistState,
                                studioSettings = studioSettings,
                                generationsState = generationsState,
                                viewModel = studioViewModel,
                                onOpenSettings = { navigateTab(ProfileSettingsRoute) }
                            )
                        }

                        composable<GalleryRoute> {
                            GalleryHistoryScreen(
                                generationsState = generationsState,
                                viewModel = studioViewModel,
                                onNavigateToCreate = { navigateTab(CreateStudioRoute) },
                                onOpenSettings = { navigateTab(ProfileSettingsRoute) }
                            )
                        }

                        composable<ProfileSettingsRoute> {
                            ProfileSettingsScreen(
                                userProfile = userProfile,
                                isAdmin = isAdmin,
                                studioSettings = studioSettings,
                                localConfig = localConfig,
                                reportsState = reportsState,
                                viewModel = studioViewModel,
                                onOpenAdminDashboard = {
                                    if (isAdmin) {
                                        navController.navigate(AdminDashboardRoute) {
                                            launchSingleTop = true
                                        }
                                    }
                                },
                                onSignedOut = onSignedOut
                            )
                        }

                        composable<AdminDashboardRoute> {
                            if (isAdmin) {
                                val adminViewModel: AdminViewModel = viewModel(
                                    key = "${currentUserId}_admin",
                                    factory = viewModelFactory {
                                        initializer {
                                            val app = checkNotNull(this[APPLICATION_KEY])
                                            val dbId = app.getString(R.string.firestore_database_id)
                                            AdminViewModel(StudioRepository(FirebaseFirestore.getInstance(dbId)))
                                        }
                                    }
                                )
                                AdminDashboardScreen(
                                    adminViewModel = adminViewModel,
                                    onBack = { navController.popBackStack() }
                                )
                            } else {
                                navController.popBackStack()
                            }
                        }
                    }
                }
            }
        }
    }
}
