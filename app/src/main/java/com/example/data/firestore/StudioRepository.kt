package com.example.data.firestore

import android.util.Log
import com.example.core.OperationType
import com.example.core.handleFirestoreError
import com.example.data.model.AppSettings
import com.example.data.model.GenerationStatus
import com.example.data.model.ReportStatus
import com.example.data.model.UserProfile
import com.example.data.model.UserReport
import com.example.data.model.VideoGeneration
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await

private const val TAG = "StudioRepository"
private const val BOOTSTRAP_ADMIN_EMAIL = "f258064g@gmail.com"
private const val STUDIO_SETTINGS_DOC_ID = "studio_config"

class StudioRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {

    private fun requireUserId(): String {
        return auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")
    }

    private fun handleStreamError(error: Throwable, op: OperationType, path: String, expectedUid: String? = null) {
        val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val exceptionToLog = firestoreError ?: (error as? Exception)
        if (exceptionToLog != null && (expectedUid == null || auth.currentUser?.uid == expectedUid)) {
            handleFirestoreError(exceptionToLog, op, path)
        }
    }

    suspend fun ensureUserProfileExists(
        uid: String,
        displayName: String,
        email: String,
        photoUrl: String?
    ): Result<Unit> {
        val path = "users/$uid"
        return try {
            val activeUid = requireUserId()
            check(activeUid == uid) { "Signed-in user changed." }
            val docRef = db.collection("users").document(uid)
            val snapshot = docRef.get().await()
            if (!snapshot.exists()) {
                val profile = UserProfile(
                    userId = uid,
                    displayName = displayName.ifBlank { email.substringBefore("@").ifBlank { "Creator" } },
                    email = email.ifBlank { "creator@franklinstudio.ai" },
                    photoUrl = photoUrl
                )
                docRef.set(profile.toCreateMap()).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    fun observeUserProfile(uid: String): Flow<UserProfile?> = flow {
        val path = "users/$uid"
        emitAll(
            db.collection("users").document(uid)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObject(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                }
                .catch { error ->
                    handleStreamError(error, OperationType.GET, path, uid)
                    throw error
                }
        )
    }

    fun observeIsAdmin(uid: String, email: String?, emailVerified: Boolean): Flow<Boolean> = flow {
        if (emailVerified && email == BOOTSTRAP_ADMIN_EMAIL) {
            emit(true)
            return@flow
        }
        val path = "admins/$uid"
        emitAll(
            db.collection("admins").document(uid)
                .snapshots()
                .map { snapshot -> snapshot.exists() }
                .catch { error ->
                    handleStreamError(error, OperationType.GET, path, uid)
                    emit(false)
                }
        )
    }

    fun observeUserGenerations(uid: String): Flow<List<VideoGeneration>> = flow {
        val path = "generations"
        emitAll(
            db.collection("generations")
                .whereEqualTo("userId", uid)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(VideoGeneration::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    handleStreamError(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeUserReports(uid: String): Flow<List<UserReport>> = flow {
        val path = "reports"
        emitAll(
            db.collection("reports")
                .whereEqualTo("userId", uid)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(UserReport::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    handleStreamError(error, OperationType.LIST, path, uid)
                    throw error
                }
        )
    }

    fun observeStudioSettings(): Flow<AppSettings> = flow {
        val path = "app_settings/$STUDIO_SETTINGS_DOC_ID"
        emitAll(
            db.collection("app_settings").document(STUDIO_SETTINGS_DOC_ID)
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        snapshot.toObject(AppSettings::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                            ?: AppSettings(id = STUDIO_SETTINGS_DOC_ID)
                    } else {
                        AppSettings(id = STUDIO_SETTINGS_DOC_ID)
                    }
                }
                .catch { error ->
                    handleStreamError(error, OperationType.GET, path)
                    emit(AppSettings(id = STUDIO_SETTINGS_DOC_ID))
                }
        )
    }

    // Admin-only real-time streams (collected ONLY when isAdmin == true)
    fun observeAllUsers(): Flow<List<UserProfile>> = flow {
        val path = "users"
        emitAll(
            db.collection("users")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(UserProfile::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    handleStreamError(error, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeAllGenerations(): Flow<List<VideoGeneration>> = flow {
        val path = "generations"
        emitAll(
            db.collection("generations")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(VideoGeneration::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    handleStreamError(error, OperationType.LIST, path)
                    throw error
                }
        )
    }

    fun observeAllReports(): Flow<List<UserReport>> = flow {
        val path = "reports"
        emitAll(
            db.collection("reports")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(UserReport::class.java, DocumentSnapshot.ServerTimestampBehavior.ESTIMATE)
                        .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                }
                .catch { error ->
                    handleStreamError(error, OperationType.LIST, path)
                    throw error
                }
        )
    }

    suspend fun createGeneration(generation: VideoGeneration): Result<String> {
        var docPath = "generations"
        return try {
            val uid = requireUserId()
            require(generation.prompt.trim().length >= 3) { "Prompt must be at least 3 characters." }
            val docRef = db.collection("generations").document()
            docPath = docRef.path
            val payload = generation.copy(userId = uid).toCreateMap()
            docRef.set(payload).await()

            // Increment user counter best-effort
            try {
                db.collection("users").document(uid).update(
                    mapOf(
                        "totalGenerations" to FieldValue.increment(1L),
                        "updatedAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } catch (counterErr: Exception) {
                Log.w(TAG, "Failed to increment totalGenerations counter", counterErr)
            }

            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateGenerationProgress(
        generationId: String,
        status: GenerationStatus,
        progressPercent: Int,
        providerJobId: String? = null,
        videoUrl: String? = null,
        errorMessage: String? = null
    ): Result<Unit> {
        val docPath = "generations/$generationId"
        return try {
            requireUserId()
            require(generationId.isNotBlank()) { "Generation ID required." }
            val updateMap = mutableMapOf<String, Any?>(
                "status" to status.wireValue,
                "progressPercent" to progressPercent.coerceIn(0, 100),
                "providerJobId" to providerJobId?.take(128)?.takeIf { it.isNotBlank() },
                "videoUrl" to videoUrl?.take(1000)?.takeIf { it.isNotBlank() },
                "errorMessage" to errorMessage?.take(600)?.takeIf { it.isNotBlank() },
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
            @Suppress("UNCHECKED_CAST")
            db.collection("generations").document(generationId).update(updateMap as Map<String, Any>).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun deleteGeneration(generationId: String): Result<Unit> {
        val docPath = "generations/$generationId"
        return try {
            requireUserId()
            require(generationId.isNotBlank()) { "Generation ID required." }
            db.collection("generations").document(generationId).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, docPath)
            Result.failure(e)
        }
    }

    suspend fun updateUserPreferences(
        displayName: String,
        preferredStyle: String,
        preferredQuality: String,
        preferredAspectRatio: String
    ): Result<Unit> {
        val uid = auth.currentUser?.uid ?: return Result.failure(IllegalStateException("Not signed in"))
        val docPath = "users/$uid"
        return try {
            require(displayName.trim().isNotEmpty()) { "Display name cannot be empty." }
            db.collection("users").document(uid).update(
                mapOf(
                    "displayName" to displayName.trim().take(80),
                    "preferredStyle" to preferredStyle,
                    "preferredQuality" to preferredQuality,
                    "preferredAspectRatio" to preferredAspectRatio,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun incrementPromptAssistCount(): Result<Unit> {
        val uid = auth.currentUser?.uid ?: return Result.failure(IllegalStateException("Not signed in"))
        val docPath = "users/$uid"
        return try {
            db.collection("users").document(uid).update(
                mapOf(
                    "totalPromptAssists" to FieldValue.increment(1L),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun submitReport(
        category: String,
        description: String,
        generationId: String? = null
    ): Result<Unit> {
        var docPath = "reports"
        return try {
            val uid = requireUserId()
            val email = auth.currentUser?.email ?: "creator@franklinstudio.ai"
            require(description.trim().length >= 5) { "Please provide at least 5 characters describing the issue." }
            val docRef = db.collection("reports").document()
            docPath = docRef.path
            val report = UserReport(
                userId = uid,
                userEmail = email,
                generationId = generationId,
                category = category,
                description = description.trim()
            )
            docRef.set(report.toCreateMap()).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateReport(
        reportId: String,
        newStatus: ReportStatus,
        adminNotes: String
    ): Result<Unit> {
        val docPath = "reports/$reportId"
        return try {
            requireUserId()
            val payload = mutableMapOf<String, Any?>(
                "status" to newStatus.wireValue,
                "adminNotes" to adminNotes.trim().take(500).takeIf { it.isNotBlank() },
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null }
            @Suppress("UNCHECKED_CAST")
            db.collection("reports").document(reportId).update(payload as Map<String, Any>).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminUpdateUserStatusAndRole(
        targetUserId: String,
        role: String,
        status: String,
        email: String
    ): Result<Unit> {
        val docPath = "users/$targetUserId"
        return try {
            val adminUid = requireUserId()
            db.collection("users").document(targetUserId).update(
                mapOf(
                    "role" to role,
                    "status" to status,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()

            val adminDocRef = db.collection("admins").document(targetUserId)
            if (role == "admin") {
                adminDocRef.set(
                    mapOf(
                        "userId" to targetUserId,
                        "email" to email.take(160),
                        "grantedBy" to adminUid,
                        "createdAt" to FieldValue.serverTimestamp()
                    )
                ).await()
            } else {
                val existingAdmin = adminDocRef.get().await()
                if (existingAdmin.exists()) {
                    adminDocRef.delete().await()
                }
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    suspend fun adminSaveStudioSettings(settings: AppSettings): Result<Unit> {
        val docPath = "app_settings/$STUDIO_SETTINGS_DOC_ID"
        return try {
            val adminUid = requireUserId()
            db.collection("app_settings").document(STUDIO_SETTINGS_DOC_ID)
                .set(settings.toWriteMap(adminUid))
                .await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, docPath)
            Result.failure(e)
        }
    }
}
