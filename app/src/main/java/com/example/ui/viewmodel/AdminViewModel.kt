package com.example.ui.viewmodel

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.firestore.StudioRepository
import com.example.data.model.AppSettings
import com.example.data.model.GenerationStatus
import com.example.data.model.ReportStatus
import com.example.data.model.UserProfile
import com.example.data.model.UserReport
import com.example.data.model.VideoGeneration
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

private const val TAG = "AdminViewModel"
private const val STOP_TIMEOUT_MS = 5000L

data class AdminMetrics(
    val totalUsers: Int = 0,
    val suspendedUsers: Int = 0,
    val totalRequests: Int = 0,
    val completedCount: Int = 0,
    val failedCount: Int = 0,
    val configRequiredCount: Int = 0,
    val activeCount: Int = 0,
    val openReportsCount: Int = 0,
    val successRatePercent: Int = 0
)

class AdminViewModel(
    private val repository: StudioRepository
) : ViewModel() {

    val allUsersState: StateFlow<UiState<List<UserProfile>>> = repository.observeAllUsers()
        .map<List<UserProfile>, UiState<List<UserProfile>>> { UiState.Success(it) }
        .catch { error ->
            val msg = unwrapError(error, "Failed to load users") ?: return@catch
            emit(UiState.Error(msg))
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), UiState.Loading)

    val allGenerationsState: StateFlow<UiState<List<VideoGeneration>>> = repository.observeAllGenerations()
        .map<List<VideoGeneration>, UiState<List<VideoGeneration>>> { UiState.Success(it) }
        .catch { error ->
            val msg = unwrapError(error, "Failed to load generation telemetry") ?: return@catch
            emit(UiState.Error(msg))
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), UiState.Loading)

    val allReportsState: StateFlow<UiState<List<UserReport>>> = repository.observeAllReports()
        .map<List<UserReport>, UiState<List<UserReport>>> { UiState.Success(it) }
        .catch { error ->
            val msg = unwrapError(error, "Failed to load user reports") ?: return@catch
            emit(UiState.Error(msg))
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), UiState.Loading)

    val studioSettings: StateFlow<AppSettings> = repository.observeStudioSettings()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), AppSettings())

    val metrics: StateFlow<AdminMetrics> = combine(
        allUsersState,
        allGenerationsState,
        allReportsState
    ) { usersRes, gensRes, repsRes ->
        val users = (usersRes as? UiState.Success)?.data.orEmpty()
        val gens = (gensRes as? UiState.Success)?.data.orEmpty()
        val reps = (repsRes as? UiState.Success)?.data.orEmpty()

        val completed = gens.count { it.status == GenerationStatus.COMPLETED.wireValue }
        val failed = gens.count { it.status == GenerationStatus.FAILED.wireValue }
        val configReq = gens.count { it.status == GenerationStatus.CONFIG_REQUIRED.wireValue }
        val active = gens.count {
            it.status == GenerationStatus.QUEUED.wireValue || it.status == GenerationStatus.PROCESSING.wireValue
        }
        val finished = completed + failed
        val rate = if (finished > 0) (completed * 100) / finished else 100

        AdminMetrics(
            totalUsers = users.size,
            suspendedUsers = users.count { it.status == "suspended" },
            totalRequests = gens.size,
            completedCount = completed,
            failedCount = failed,
            configRequiredCount = configReq,
            activeCount = active,
            openReportsCount = reps.count { it.status != ReportStatus.RESOLVED.wireValue },
            successRatePercent = rate
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(STOP_TIMEOUT_MS), AdminMetrics())

    private val _adminBanner = MutableStateFlow<String?>(null)
    val adminBanner: StateFlow<String?> = _adminBanner.asStateFlow()

    fun clearBanner() {
        _adminBanner.value = null
    }

    fun updateUserRoleAndStatus(user: UserProfile, newRole: String, newStatus: String) {
        viewModelScope.launch {
            repository.adminUpdateUserStatusAndRole(
                targetUserId = user.userId,
                role = newRole,
                status = newStatus,
                email = user.email
            ).onSuccess {
                _adminBanner.value = "Updated ${user.displayName} ($newRole · $newStatus)."
            }.onFailure { err ->
                _adminBanner.value = err.localizedMessage ?: "Failed to update user."
            }
        }
    }

    fun updateReport(reportId: String, status: ReportStatus, notes: String) {
        viewModelScope.launch {
            repository.adminUpdateReport(reportId, status, notes).onSuccess {
                _adminBanner.value = "Report marked ${status.label}."
            }.onFailure { err ->
                _adminBanner.value = err.localizedMessage ?: "Failed to update report."
            }
        }
    }

    fun saveStudioSettings(settings: AppSettings) {
        viewModelScope.launch {
            repository.adminSaveStudioSettings(settings).onSuccess {
                _adminBanner.value = "Global studio engine settings saved."
            }.onFailure { err ->
                _adminBanner.value = err.localizedMessage ?: "Failed to save studio settings."
            }
        }
    }

    private fun unwrapError(error: Throwable, fallback: String): String? {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, fallback, rootError)
        return rootError.localizedMessage ?: fallback
    }
}
