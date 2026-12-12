package com.example.data.video

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.studioPrefsDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "franklin_studio_provider_prefs"
)

data class LocalProviderConfig(
    val customEndpointOverride: String = "",
    val apiToken: String = "",
    val preferredProviderId: String = "RUNWAY"
)

class ProviderConfigStore(private val context: Context) {
    private val keyEndpoint = stringPreferencesKey("custom_endpoint_override")
    private val keyApiToken = stringPreferencesKey("api_token")
    private val keyProviderId = stringPreferencesKey("preferred_provider_id")

    val configFlow: Flow<LocalProviderConfig> = context.studioPrefsDataStore.data.map { prefs ->
        LocalProviderConfig(
            customEndpointOverride = prefs[keyEndpoint].orEmpty(),
            apiToken = prefs[keyApiToken].orEmpty(),
            preferredProviderId = prefs[keyProviderId] ?: "RUNWAY"
        )
    }

    suspend fun currentConfig(): LocalProviderConfig = configFlow.first()

    suspend fun saveConfig(
        endpointOverride: String,
        apiToken: String,
        providerId: String
    ) {
        context.studioPrefsDataStore.edit { prefs ->
            prefs[keyEndpoint] = endpointOverride.trim()
            prefs[keyApiToken] = apiToken.trim()
            prefs[keyProviderId] = providerId
        }
    }

    suspend fun clearToken() {
        context.studioPrefsDataStore.edit { prefs ->
            prefs.remove(keyApiToken)
        }
    }
}
