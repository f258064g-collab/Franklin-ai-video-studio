const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_creator_1";
const BOB_UID = "bob_creator_2";
const ADMIN_UID = "admin_franklin_0";
const ADMIN_EMAIL = "f258064g@gmail.com";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function pastTimestamp(offsetMs = 5000) {
  return new Date(Date.now() - offsetMs);
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated users are denied across all collections", async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauth.collection("users").doc(ALICE_UID).get());
  await assertFails(unauth.collection("generations").get());
  await assertFails(unauth.collection("reports").get());
  await assertFails(unauth.collection("app_settings").doc("studio_config").get());
  await assertFails(
    unauth.collection("generations").doc("gen_1").set({
      userId: ALICE_UID,
      userEmail: "alice@example.com",
      mode: "TEXT_TO_VIDEO",
      prompt: "Neon cyberpunk rain",
      durationSeconds: 5,
      aspectRatio: "16:9",
      quality: "High",
      cameraMovement: "Zoom In",
      visualStyle: "Cinematic",
      motionIntensity: 65,
      providerName: "Runway Gen-3",
      status: "QUEUED",
      progressPercent: 0,
      createdAt: pastTimestamp(),
      updatedAt: pastTimestamp(),
    })
  );
});

test("User profiles: valid create & self preference update succeed; role escalation & cross-user access fail", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID, {
    email: "alice@example.com",
    email_verified: true,
  }).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID, {
    email: "bob@example.com",
    email_verified: true,
  }).firestore();

  const ts = pastTimestamp();
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      userId: ALICE_UID,
      displayName: "Alice Director",
      email: "alice@example.com",
      role: "creator",
      status: "active",
      preferredStyle: "Cinematic",
      preferredQuality: "High",
      preferredAspectRatio: "16:9",
      totalGenerations: 0,
      totalPromptAssists: 0,
      createdAt: ts,
      updatedAt: ts,
    })
  );

  // Self preference update allowed
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      preferredStyle: "3D Animation",
      totalGenerations: 1,
      updatedAt: pastTimestamp(1000),
    })
  );

  // Self role escalation rejected
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      role: "admin",
      updatedAt: pastTimestamp(500),
    })
  );

  // Ghost field rejected
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      userId: BOB_UID,
      displayName: "Bob",
      email: "bob@example.com",
      role: "creator",
      status: "active",
      preferredStyle: "Cinematic",
      preferredQuality: "High",
      preferredAspectRatio: "16:9",
      totalGenerations: 0,
      totalPromptAssists: 0,
      isVerified: true,
      createdAt: ts,
      updatedAt: ts,
    })
  );

  // Cross-user profile read/list rejected
  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("users").get());
});

test("Email spoofing test: unverified admin email cannot access admin collections", async () => {
  const spoofedDb = testEnv.authenticatedContext("spoof_uid", {
    email: ADMIN_EMAIL,
    email_verified: false,
  }).firestore();

  await assertFails(spoofedDb.collection("users").get());
  await assertFails(
    spoofedDb.collection("app_settings").doc("studio_config").set({
      providerType: "RUNWAY",
      apiEndpointUrl: "https://api.example.com",
      defaultQuality: "High",
      maxDurationSeconds: 10,
      promptAssistantEnabled: true,
      maintenanceMode: false,
      announcementBanner: "",
      updatedBy: "spoof_uid",
      updatedAt: pastTimestamp(),
    })
  );
});

test("Generations: owner CRUD, filtered queries, terminal state lock, and isolation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const ts = pastTimestamp(10000);

  // Valid create (no @DocumentId `id` field)
  await assertSucceeds(
    aliceDb.collection("generations").doc("gen_alice_1").set({
      userId: ALICE_UID,
      userEmail: "alice@example.com",
      mode: "TEXT_TO_VIDEO",
      prompt: "Futuristic rain-soaked street in Tokyo with neon reflections",
      enhancedPrompt: "Anamorphic 35mm dolly shot through rain-soaked Tokyo...",
      durationSeconds: 8,
      aspectRatio: "16:9",
      quality: "Ultra",
      cameraMovement: "Tracking Shot",
      visualStyle: "Cinematic",
      motionIntensity: 75,
      providerName: "Runway Gen-3",
      status: "PROCESSING",
      progressPercent: 35,
      createdAt: ts,
      updatedAt: ts,
    })
  );

  // Reject create containing @DocumentId `id` field
  await assertFails(
    aliceDb.collection("generations").doc("gen_alice_bad").set({
      id: "gen_alice_bad",
      userId: ALICE_UID,
      userEmail: "alice@example.com",
      mode: "TEXT_TO_VIDEO",
      prompt: "Invalid id field test",
      durationSeconds: 5,
      aspectRatio: "16:9",
      quality: "Standard",
      cameraMovement: "Zoom In",
      visualStyle: "Realistic",
      motionIntensity: 50,
      providerName: "Kling AI",
      status: "QUEUED",
      progressPercent: 0,
      createdAt: ts,
      updatedAt: ts,
    })
  );

  // Filtered owner list succeeds; unfiltered list fails
  await assertSucceeds(
    aliceDb.collection("generations").where("userId", "==", ALICE_UID).get()
  );
  await assertFails(aliceDb.collection("generations").get());

  // Cross-user access fails
  await assertFails(bobDb.collection("generations").doc("gen_alice_1").get());
  await assertFails(
    bobDb.collection("generations").doc("gen_alice_1").update({
      progressPercent: 99,
      updatedAt: pastTimestamp(1000),
    })
  );
  await assertFails(bobDb.collection("generations").doc("gen_alice_1").delete());

  // Owner updates in-progress generation to COMPLETED
  await assertSucceeds(
    aliceDb.collection("generations").doc("gen_alice_1").update({
      status: "COMPLETED",
      progressPercent: 100,
      videoUrl: "https://cdn.example.com/render_1.mp4",
      updatedAt: pastTimestamp(1000),
    })
  );

  // Terminal state locking: owner cannot mutate COMPLETED generation
  await assertFails(
    aliceDb.collection("generations").doc("gen_alice_1").update({
      status: "FAILED",
      updatedAt: pastTimestamp(500),
    })
  );

  // Owner can delete their own generation
  await assertSucceeds(aliceDb.collection("generations").doc("gen_alice_1").delete());
});

test("Reports & Admin Dashboard RBAC: verified admin manages users, generations, reports, and app_settings", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const adminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
  const ts = pastTimestamp(8000);

  await assertSucceeds(
    aliceDb.collection("reports").doc("rep_1").set({
      userId: ALICE_UID,
      userEmail: "alice@example.com",
      generationId: "gen_alice_1",
      category: "Generation Failure",
      description: "Render stalled at 60% on Ultra quality.",
      status: "OPEN",
      createdAt: ts,
      updatedAt: ts,
    })
  );

  // Regular user cannot resolve their own report
  await assertFails(
    aliceDb.collection("reports").doc("rep_1").update({
      status: "RESOLVED",
      updatedAt: pastTimestamp(1000),
    })
  );

  // Admin can list all generations, reports, users, and update report status
  await assertSucceeds(adminDb.collection("generations").get());
  await assertSucceeds(adminDb.collection("reports").get());
  await assertSucceeds(adminDb.collection("users").get());
  await assertSucceeds(
    adminDb.collection("reports").doc("rep_1").update({
      status: "RESOLVED",
      adminNotes: "Provider timeout resolved; credits refunded.",
      updatedAt: pastTimestamp(1000),
    })
  );

  // Admin can write studio_config; regular user can get it but not write it
  await assertSucceeds(
    adminDb.collection("app_settings").doc("studio_config").set({
      providerType: "CUSTOM_PROXY",
      apiEndpointUrl: "https://studio-api.example.com/v1",
      defaultQuality: "High",
      maxDurationSeconds: 15,
      promptAssistantEnabled: true,
      maintenanceMode: false,
      announcementBanner: "Franklin Engine v2 Online",
      updatedBy: ADMIN_UID,
      updatedAt: pastTimestamp(1000),
    })
  );

  await assertSucceeds(
    aliceDb.collection("app_settings").doc("studio_config").get()
  );
  await assertFails(
    aliceDb.collection("app_settings").doc("studio_config").update({
      maintenanceMode: true,
      updatedBy: ALICE_UID,
      updatedAt: pastTimestamp(500),
    })
  );

  // Admin can grant Bob admin privileges via /admins/{uid}
  await assertSucceeds(
    adminDb.collection("admins").doc(BOB_UID).set({
      userId: BOB_UID,
      email: "bob@example.com",
      grantedBy: ADMIN_UID,
      createdAt: pastTimestamp(500),
    })
  );
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  await assertSucceeds(bobDb.collection("reports").get());
});
