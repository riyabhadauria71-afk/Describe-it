const $ = (id) => document.getElementById(id);
const status = (msg) => ($("status").textContent = msg);

const DEFAULT_MODES = {
  alt_text: { label: "Alt text for a website", prompt: "Write concise alt text (under 125 characters) for this image for a screen reader user." },
  explain: { label: "Explain a label or receipt", prompt: "Read this label or receipt and explain it in plain language. List key items, amounts and any warnings." },
  detail: { label: "Full description", prompt: "Describe this image in detail: subjects, setting, colors, and any visible text." }
};
let modes = DEFAULT_MODES;
let model = null, db = null, uid = null, fb = {}, initError = "";

// ---------- UI first, so the page works even if Firebase setup fails ----------
const fillModes = () => {
  $("mode").innerHTML = "";
  for (const [key, m] of Object.entries(modes)) $("mode").add(new Option(m.label, key));
};
fillModes();

let file = null;
const pick = (f) => {
  if (!f || !f.type.startsWith("image/")) return status("Choose an image file (PNG, JPG, WebP).");
  speechSynthesis.cancel(); setSpeakLabel(false); resetAsk();
  file = f; status("");
  if ($("preview").src) URL.revokeObjectURL($("preview").src);
  $("preview").src = URL.createObjectURL(f);
  $("preview").hidden = false; $("dropText").hidden = true; $("actions").hidden = false;
  $("go").disabled = false; $("result").hidden = true; $("output").textContent = "";
};
const clearImage = () => {
  if ($("preview").src) URL.revokeObjectURL($("preview").src);
  speechSynthesis.cancel(); setSpeakLabel(false); resetAsk();
  file = null; $("preview").removeAttribute("src");
  $("preview").hidden = true; $("actions").hidden = true; $("dropText").hidden = false;
  $("go").disabled = true; $("result").hidden = true; $("output").textContent = ""; status("");
};
$("pick").onclick = () => $("file").click();
$("file").onchange = (e) => { pick(e.target.files[0]); e.target.value = ""; };
$("change").onclick = () => $("file").click();
$("remove").onclick = clearImage;
$("drop").ondragover = (e) => { e.preventDefault(); $("drop").classList.add("over"); };
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = (e) => { e.preventDefault(); $("drop").classList.remove("over"); pick(e.dataTransfer.files[0]); };
const setSpeakLabel = (on) => {
  $("speak").textContent = on ? "⏹ Stop" : "🔊 Read aloud";
  $("speak").setAttribute("aria-pressed", String(on));
};
$("speak").onclick = () => {
  if (!("speechSynthesis" in window)) return status("Read aloud isn't supported in this browser.");
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); return setSpeakLabel(false); }
  const text = $("output").textContent.replace(/[*#_`>|~-]{1,}/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = document.documentElement.lang || "en";
  u.onend = u.onerror = () => setSpeakLabel(false);
  setSpeakLabel(true);
  speechSynthesis.speak(u);
};
let chat = [];
const SYSTEM = "You are a friendly, knowledgeable assistant answering a person's questions about the picture they uploaded. " +
  "Answer every question helpfully, whether or not the answer is visible in the picture. " +
  "Use the picture first. When the picture does not show the answer, use your general knowledge about the object, product, place or topic, " +
  "and say so in a few words, for example: This isn't shown in the picture, but generally... " +
  "If you are not sure, say so instead of guessing, and never invent specific details such as ingredients, prices or numbers. " +
  "For questions about medicines, supplements, food safety, allergies or side effects: give general information and anything printed on the label, " +
  "but say clearly that you cannot judge whether it is safe for this particular person, never say something is definitely safe, " +
  "never give a dose that is not printed on the label, and suggest asking a pharmacist or doctor, " +
  "especially for children, pregnancy, allergies or other medicines. " +
  "Keep answers short, in plain text with no markdown or symbols.";
const addMsg = (role, text) => {
  const d = document.createElement("div");
  d.className = "msg " + role; d.textContent = text;
  $("chat").append(d); d.scrollIntoView({ block: "nearest" });
  return d;
};
const resetAsk = () => { chat = []; $("chat").innerHTML = ""; $("q").value = ""; };
const askQuestion = async (preset) => {
  const q = (preset || $("q").value).trim();
  if (!q || !file) return;
  if (!model) return status("AI isn't ready: " + (initError || "still starting up, try again in a moment."));
  $("q").value = ""; status(""); $("ask").disabled = true;
  addMsg("user", q);
  const pending = addMsg("bot", "Thinking…");
  try {
    const transcript = chat.slice(-8).map((m) => (m.role === "user" ? "User: " : "Assistant: ") + m.text).join("\n");
    const prompt = SYSTEM + "\nEarlier description of the image: " + $("output").textContent +
      (transcript ? "\nConversation so far:\n" + transcript : "") + "\nUser question: " + q;
    const result = await model.generateContent([prompt, await toPart(file)]);
    const answer = result.response.text();
    pending.textContent = answer;
    chat.push({ role: "user", text: q }, { role: "bot", text: answer });
  } catch (e) {
    console.error(e); pending.remove();
    status("Couldn't answer that: " + e.message + (navigator.onLine ? "" : " You're offline and the on-device model isn't ready."));
  } finally { $("ask").disabled = false; }
};
$("ask").onclick = () => askQuestion();
$("q").onkeydown = (e) => { if (e.key === "Enter") askQuestion(); };
document.querySelectorAll(".chip-q").forEach((b) => (b.onclick = () => askQuestion(b.dataset.q)));
$("copy").onclick = async () => { await navigator.clipboard.writeText($("output").textContent); status("Copied."); };

const toPart = async (f) => {
  const data = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(f);
  });
  return { inlineData: { data, mimeType: f.type } };
};

$("go").onclick = async () => {
  if (!model) return status("AI isn't ready: " + (initError || "still starting up, try again in a moment."));
  const key = $("mode").value;
  $("go").disabled = true; status("Describing…");
  try {
    const result = await model.generateContent([modes[key].prompt, await toPart(file)]);
    const text = result.response.text();
    speechSynthesis.cancel(); setSpeakLabel(false); resetAsk();
    $("output").textContent = text;
    $("source").textContent = "Generated " + (result.response.inferenceSource === "on_device" ? "on your device" : "in the cloud (on-device model unavailable)");
    $("result").hidden = false; status("");
    if (uid && db) {
      fb.addDoc(fb.collection(db, "users", uid, "descriptions"), { mode: key, text, createdAt: fb.serverTimestamp() }).catch((e) => console.error("History save failed", e));
    }
  } catch (e) {
    console.error(e);
    status("Couldn't describe this image: " + e.message + (navigator.onLine ? "" : " You're offline and the on-device model isn't ready."));
  } finally { $("go").disabled = false; }
};

// ---------- Camera ----------
let stream = null;
const stopCam = () => {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null; $("cam").srcObject = null;
  if ($("camDlg").open) $("camDlg").close();
};
const openCam = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return status("The camera isn't available in this browser.");
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    $("cam").srcObject = stream; $("camDlg").showModal();
  } catch (e) {
    status("Couldn't open the camera: " + (e.name === "NotAllowedError" ? "access was blocked. Allow the camera in the address bar and try again." : e.message));
  }
};
$("camera").onclick = openCam;
$("retake").onclick = openCam;
$("camClose").onclick = stopCam;
$("camDlg").addEventListener("close", stopCam);
$("snap").onclick = () => {
  const v = $("cam");
  if (!v.videoWidth) return;
  const c = document.createElement("canvas");
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext("2d").drawImage(v, 0, 0);
  c.toBlob((b) => { if (b) pick(new File([b], "photo.jpg", { type: "image/jpeg" })); stopCam(); }, "image/jpeg", 0.92);
};

// ---------- Large text ----------
const setLarge = (on) => {
  document.documentElement.classList.toggle("large", on);
  $("big").setAttribute("aria-pressed", String(on));
  try { localStorage.setItem("large", on ? "1" : "0"); } catch {}
};
let savedLarge = false;
try { savedLarge = localStorage.getItem("large") === "1"; } catch {}
setLarge(savedLarge);
$("big").onclick = () => setLarge(!document.documentElement.classList.contains("large"));

// ---------- Offline ----------
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Offline cache unavailable", e));
const updateNet = () => { $("net").hidden = navigator.onLine; };
addEventListener("online", updateNet); addEventListener("offline", updateNet); updateNet();

// ---------- Firebase setup, each stage isolated ----------
(async () => {
  const base = "https://www.gstatic.com/firebasejs/12.5.0";
  let app, firebaseConfig, RECAPTCHA_SITE_KEY, APPCHECK_DEBUG_TOKEN;
  try {
    ({ firebaseConfig, RECAPTCHA_SITE_KEY, APPCHECK_DEBUG_TOKEN } = await import("./firebase-config.js"));
  } catch (e) { initError = "firebase-config.js has a typo (check quotes and commas): " + e.message; console.error(e); status(initError); return; }
  try {
    const { initializeApp } = await import(`${base}/firebase-app.js`);
    app = initializeApp(firebaseConfig);
  } catch (e) { initError = "Firebase app failed: " + e.message; console.error(e); status(initError); return; }

  try {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import(`${base}/firebase-app-check.js`);
    if (APPCHECK_DEBUG_TOKEN && location.hostname === "localhost") self.FIREBASE_APPCHECK_DEBUG_TOKEN = APPCHECK_DEBUG_TOKEN;
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
  } catch (e) { console.error("App Check failed", e); status("App Check problem: " + e.message); }

  try {
    const { getAuth, signInAnonymously } = await import(`${base}/firebase-auth.js`);
    uid = (await signInAnonymously(getAuth(app))).user.uid;
  } catch (e) { console.error("Auth failed", e); status("Sign-in problem: " + e.message); }

  try {
    const fs = await import(`${base}/firebase-firestore.js`);
    fb = fs;
    try { db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache() }); }
    catch { db = fs.getFirestore(app); }
    if (uid) {
      fs.onSnapshot(fs.query(fs.collection(db, "users", uid, "descriptions"), fs.orderBy("createdAt", "desc"), fs.limit(10)), (snap) => {
        const ul = $("history"); ul.innerHTML = "";
        if (snap.empty) { ul.innerHTML = '<li class="empty">Nothing yet. Describe an image and it will show up here.</li>'; return; }
        snap.forEach((d) => {
          const { mode, text, createdAt } = d.data();
          const li = document.createElement("li");
          const p = document.createElement("p");
          p.className = "txt"; p.textContent = text;
          li.title = "Click to expand or collapse";
          li.onclick = () => li.classList.toggle("open");
          const small = document.createElement("small");
          small.textContent = (modes[mode]?.label ?? mode) + (createdAt ? " · " + createdAt.toDate().toLocaleString() : "");
          li.append(p, small); ul.append(li);
        });
      }, (e) => console.error("History listen failed", e));
    }
  } catch (e) { console.error("Firestore failed", e); }

  try {
    const { getRemoteConfig, fetchAndActivate, getValue } = await import(`${base}/firebase-remote-config.js`);
    const rc = getRemoteConfig(app);
    rc.settings.minimumFetchIntervalMillis = 3600000;
    rc.defaultConfig = { modes: JSON.stringify(DEFAULT_MODES) };
    await fetchAndActivate(rc);
    modes = JSON.parse(getValue(rc, "modes").asString());
    fillModes();
  } catch (e) { console.warn("Remote Config unavailable, using defaults", e); }

  try {
    const { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } = await import(`${base}/firebase-ai.js`);
    const ai = getAI(app, { backend: new GoogleAIBackend() });
    model = getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE, inCloudParams: { model: "gemini-3.5-flash-lite" } });
  } catch (e) { initError = "AI Logic failed: " + e.message; console.error(e); status(initError); }
})();