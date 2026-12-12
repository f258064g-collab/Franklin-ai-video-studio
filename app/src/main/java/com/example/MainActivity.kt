package com.example

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.core.configureAppCheck
import com.example.ui.navigation.StudioAppRoot
import com.example.ui.theme.FranklinStudioTheme
import kotlinx.coroutines.flow.MutableStateFlow

class MainActivity : ComponentActivity() {
    private val deepLinkUri = MutableStateFlow<Uri?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Configure Firebase App Check with launch intent before rendering UI or creating ViewModels
        configureAppCheck(this, intent)

        if (intent?.action == Intent.ACTION_VIEW) {
            deepLinkUri.value = intent.data
        }

        enableEdgeToEdge()
        setContent {
            FranklinStudioTheme {
                val incomingUri by deepLinkUri.collectAsStateWithLifecycle()
                StudioAppRoot(
                    deepLinkUri = incomingUri,
                    onDeepLinkConsumed = { deepLinkUri.value = null }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.action == Intent.ACTION_VIEW) {
            deepLinkUri.value = intent.data
        }
    }
}
