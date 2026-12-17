<template>
  <div class="nexora-layout" :data-bs-theme="theme" :class="{ 'theme-light': theme === 'light' }">
    <div v-if="sidebarOpen" class="sidebar-scrim" @click="sidebarOpen = false"></div>

    <aside class="nx-sidebar" :class="{ 'is-open': sidebarOpen }">
      <router-link to="/" class="nx-brand" @click="sidebarOpen = false">
        <span class="nx-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40" fill="none">
            <path d="M10 29V11L30 29V11" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M10 29L30 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".45" />
          </svg>
        </span>
        <span><strong>Nexora<span class="nx-ai">AI</span></strong><small>STUDIO</small></span>
      </router-link>
      <button class="nx-mobile-close nx-icon" type="button" @click="sidebarOpen = false" aria-label="Cerrar menú">
        <i class="bi bi-x-lg"></i>
      </button>

      <div id="nexora-sidebar-actions" class="nx-sidebar-actions"></div>

      <nav class="nx-navigation" aria-label="Herramientas">
        <p class="nx-section-label">Espacio de trabajo</p>
        <router-link to="/" exact-active-class="nx-active" @click="sidebarOpen = false">
          <i class="bi bi-chat-dots"></i><span>Asistente</span>
        </router-link>
        <router-link to="/ctxcal" exact-active-class="nx-active" @click="sidebarOpen = false">
          <i class="bi bi-calculator"></i><span>Calculadora de contexto</span>
        </router-link>
      </nav>

      <div id="nexora-sidebar-chat" class="nx-sidebar-chat"></div>

      <footer class="nx-sidebar-footer">
        <div class="nx-engine">
          <span class="nx-engine-icon"><i class="bi bi-cpu"></i></span>
          <div>
            <strong class="nx-service-status"><span :class="['nx-service-dot', apiStatus]"></span>{{ apiStatus === 'online' ? 'Ollama conectado' : apiStatus === 'offline' ? 'Ollama no disponible' : 'Comprobando Ollama' }}</strong>
            <small>{{ apiStatus === 'online' ? modelCount + (modelCount === 1 ? ' modelo local' : ' modelos locales') : 'Motor de Nexora AI' }}</small>
          </div>
        </div>
        <div class="nx-version"><span>NEXORA AI</span><span>v3.1</span></div>
      </footer>
    </aside>

    <main class="nx-main">
      <header class="nx-topbar">
        <div class="nx-topbar-left">
          <button type="button" class="nx-icon nx-menu-button" @click="sidebarOpen = !sidebarOpen" aria-label="Abrir menú">
            <i class="bi bi-list"></i>
          </button>
          <div class="nx-breadcrumb">
            <span class="nx-breadcrumb-primary">Nexora Studio</span>
            <i class="bi bi-chevron-right"></i>
            <strong>{{ route.path === '/ctxcal' ? 'Calculadora de contexto' : 'Asistente IA' }}</strong>
          </div>
        </div>
        <div class="nx-topbar-right">
          <div class="nx-model">
            
            <LlmSelector />
          </div>
          <button type="button" class="nx-icon nx-theme" @click="toggleTheme"
            :title="theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
            :aria-label="theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'">
            <i :class="theme === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars'"></i>
          </button>
        </div>
      </header>

      <section class="nx-content" :class="{ 'nx-chat-route': route.path === '/' }">
        <router-view />
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import LlmSelector from './components/LlmSelector.vue';

const route = useRoute();
const sidebarOpen = ref(false);

function readTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem('nexora-theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

const theme = ref<'dark' | 'light'>(readTheme());

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('nexora-theme', theme.value); } catch { /* Tema de sesión */ }
}

watch(() => route.path, () => { sidebarOpen.value = false; });

const apiStatus = ref<'checking' | 'online' | 'offline'>('checking');
const modelCount = ref(0);
let statusInterval: ReturnType<typeof setInterval> | undefined;
let statusController: AbortController | undefined;

async function checkOllama() {
  if (statusController) return;
  const controller = new AbortController();
  statusController = controller;
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch('/api/tags', { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('API no disponible');
    const result = await response.json();
    if (!Array.isArray(result.models)) throw new Error('Respuesta inválida');
    modelCount.value = result.models.length;
    apiStatus.value = 'online';
  } catch {
    if (statusController === controller) apiStatus.value = 'offline';
  } finally {
    clearTimeout(timeout);
    if (statusController === controller) statusController = undefined;
  }
}
onMounted(() => {
  document.title = 'Nexora AI — Asistente inteligente';
  void checkOllama();
  statusInterval = setInterval(checkOllama, 30000);
});
onBeforeUnmount(() => {
  if (statusInterval) clearInterval(statusInterval);
  statusController?.abort();
  statusController = undefined;
});
</script>

<style>
html, body, #app { margin:0; min-height:100%; }
* { box-sizing:border-box; }
body { font-family:Inter, 'Segoe UI', system-ui, sans-serif; }
.nexora-layout {
  --nx-main:#14181e;
  --nx-sidebar:#1a2029;
  --nx-surface:#202732;
  --nx-surface-hover:#283243;
  --nx-elevated:#252e3a;
  --nx-border:#323d4c;
  --nx-border-soft:#29323e;
  --nx-text:#eaf0f8;
  --nx-muted:#9eacc0;
  --nx-faint:#7f8fa7;
  --nx-accent:#a4b8ff;
  --nx-accent-strong:#607ce7;
  --nx-accent-bg:#293a64;
  --nx-user:#283952;
  --nx-code:#11161d;
  --nx-shadow:#04080f30;
  --nx-danger:#ef9b9b;
  --nx-font:Inter,'Segoe UI',system-ui,sans-serif;
  display:grid;
  grid-template-columns:268px minmax(0,1fr);
  min-height:100dvh;
  height:100dvh;
  background:var(--nx-main);
  color:var(--nx-text);
  font-family:var(--nx-font);
  color-scheme:dark;
  overflow:hidden;
}
.nexora-layout.theme-light {
  --nx-main:#f8fafc;
  --nx-sidebar:#eef2f7;
  --nx-surface:#ffffff;
  --nx-surface-hover:#e7edf6;
  --nx-elevated:#ffffff;
  --nx-border:#d5deeb;
  --nx-border-soft:#e1e7ee;
  --nx-text:#172133;
  --nx-muted:#53647b;
  --nx-faint:#64758c;
  --nx-accent:#3859c0;
  --nx-accent-strong:#4f67ce;
  --nx-accent-bg:#dbe6ff;
  --nx-user:#e0e9fb;
  --nx-code:#edf1f7;
  --nx-shadow:#24365012;
  --nx-danger:#a23939;
  color-scheme:light;
}
.nexora-layout button { font-family:inherit; }
.nexora-layout button:focus-visible, .nexora-layout a:focus-visible { outline:2px solid var(--nx-accent); outline-offset:2px; }
.nx-sidebar {
  position:relative; height:100dvh; display:flex; flex-direction:column;
  padding:24px 17px 16px; min-width:0; overflow:auto;
  background:var(--nx-sidebar); border-right:1px solid var(--nx-border-soft);
}
.nx-brand {
  display:flex; align-items:center; gap:11px;
  margin:0 5px 32px; color:var(--nx-text); text-decoration:none;
}
.nx-brand:hover { color:var(--nx-text); }
.nx-brand-mark {
  flex:none; display:grid; place-items:center; width:40px; height:40px;
  background:linear-gradient(145deg,#537de9,#7969cc); color:white;
  border-radius:12px; box-shadow:inset 0 1px 0 #ffffff30;
}
.nx-brand-mark svg { width:32px; height:32px; }
.nx-brand strong { display:block; line-height:1.05; font-size:22px; letter-spacing:-1px; font-weight:760; }
.nx-ai { font-size:13px; font-weight:700; color:var(--nx-accent); margin-left:4px; letter-spacing:-.3px; }
.nx-brand small { display:block; font-size:8px; font-weight:750; letter-spacing:1.1px; color:var(--nx-faint); margin-top:6px; }
.nx-sidebar-actions:not(:empty) { margin:0 0 28px; }
.nx-section-label { font-size:10px; font-weight:700; color:var(--nx-faint); letter-spacing:1.05px; margin:0 8px 10px; }
.nx-navigation { display:flex; flex-direction:column; gap:4px; }
.nx-navigation a {
  display:flex; align-items:center; gap:11px; padding:11px 10px; border-radius:9px;
  font-size:13px; color:var(--nx-muted); text-decoration:none; transition:background .15s;
}
.nx-navigation a i { width:18px; font-size:15px; }
.nx-navigation a:hover { background:var(--nx-surface-hover); color:var(--nx-text); }
.nx-navigation a.nx-active { background:var(--nx-accent-bg); color:var(--nx-accent); font-weight:650; }
.nx-sidebar-chat { margin:28px 0 20px; min-height:0; }
.nx-sidebar-footer { margin-top:auto; padding-top:14px; border-top:1px solid var(--nx-border-soft); flex:none; }
.nx-engine { display:flex; align-items:center; gap:10px; padding:8px 3px; }
.nx-engine-icon { display:grid; place-items:center; flex:none; width:34px; height:34px; border-radius:9px; border:1px solid var(--nx-border); color:var(--nx-accent); background:var(--nx-surface); }
.nx-engine strong { font-size:12px; display:block; color:var(--nx-text); font-weight:600; }
.nx-engine small { font-size:10px; color:var(--nx-faint); display:block; margin-top:2px; }
.nx-version { display:flex; justify-content:space-between; font-size:9px; color:var(--nx-faint); padding:11px 4px 0; letter-spacing:.6px; }
.nx-main { display:flex; flex-direction:column; min-width:0; min-height:0; height:100dvh; overflow:hidden; }
.nx-topbar {
  flex:none; height:66px; padding:0 26px; display:flex; align-items:center; justify-content:space-between;
  gap:16px; border-bottom:1px solid var(--nx-border-soft); background:var(--nx-main);
}
.nx-topbar-left, .nx-topbar-right, .nx-breadcrumb, .nx-model { display:flex; align-items:center; gap:10px; min-width:0; }
.nx-breadcrumb { font-size:13px; color:var(--nx-faint); overflow:hidden; }
.nx-breadcrumb i { font-size:11px; color:var(--nx-faint); }
.nx-breadcrumb strong { font-size:14px; font-weight:650; color:var(--nx-text); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.nx-model { gap:9px; }
.nx-model-label { font-size:10px; letter-spacing:.6px; color:var(--nx-faint); font-weight:700; white-space:nowrap; }
.nx-icon { border:1px solid var(--nx-border); width:36px; height:36px; border-radius:9px; background:var(--nx-surface); color:var(--nx-muted); display:grid; place-items:center; flex:none; cursor:pointer; font-size:16px; }
.nx-icon:hover { color:var(--nx-text); background:var(--nx-surface-hover); }
.nx-content { flex:1; min-height:0; min-width:0; overflow:auto; padding:24px; }
.nx-content.nx-chat-route { padding:0; overflow:hidden; display:flex; }
.nx-menu-button, .nx-mobile-close, .sidebar-scrim { display:none; }
.nexora-layout .form-select, .nexora-layout .form-control {
  background-color:var(--nx-surface); color:var(--nx-text); border-color:var(--nx-border); font-family:var(--nx-font);
}
.nexora-layout .form-select:focus, .nexora-layout .form-control:focus { border-color:var(--nx-accent-strong); box-shadow:0 0 0 2px var(--nx-accent-bg); }
.nexora-layout .form-control::placeholder { color:var(--nx-faint); }
.nexora-layout .btn-outline-secondary { color:var(--nx-muted); border-color:var(--nx-border); }
@media(max-width:820px) {
  .nexora-layout { grid-template-columns:minmax(0,1fr); }
  .nx-sidebar { position:fixed; left:0; top:0; width:min(290px,85vw); z-index:30; transform:translateX(-100%); transition:transform .2s; }
  .nx-sidebar.is-open { transform:translateX(0); }
  .sidebar-scrim { display:block; position:fixed; inset:0; background:#0007; z-index:29; }
  .nx-menu-button { display:grid; }
  .nx-mobile-close { display:grid; position:absolute; right:14px; top:25px; width:30px; height:30px; }
  .nx-brand { margin-right:35px; }
  .nx-topbar { padding:0 13px; height:60px; gap:8px; }
  .nx-breadcrumb-primary, .nx-breadcrumb i, .nx-model-label { display:none; }
  .nx-topbar-right { gap:6px; }
  .nx-breadcrumb strong { font-size:12px; }
  .nx-content { padding:14px; }
}
@media(max-width:480px) {
  .nx-breadcrumb strong { display:none; }
  .nx-topbar-right .nx-model { max-width:calc(100vw - 120px); }
  .nx-topbar-right .form-select { max-width:150px; }
}
@media(prefers-reduced-motion:reduce) {
  .nx-sidebar { transition:none; }
}

/* NEXORA_BLACK */

.nexora-layout:not(.theme-light) {
  --nx-main:#0c0c0c;
  --nx-sidebar:#151515;
  --nx-surface:#202020;
  --nx-surface-hover:#292929;
  --nx-elevated:#252525;
  --nx-border:#353535;
  --nx-border-soft:#252525;
  --nx-text:#f2f2f2;
  --nx-muted:#b5b5b5;
  --nx-faint:#8d8d8d;
  --nx-accent:#cfc7e7;
  --nx-accent-strong:#a9a0c0;
  --nx-accent-bg:#2b292f;
  --nx-user:#262626;
  --nx-code:#171717;
  --nx-shadow:#00000025;
}

.nexora-layout:not(.theme-light) .nx-brand-mark {
  background:#262626;
  border:1px solid #3d3d3d;
  box-shadow:none;
  color:#ece8f5;
}

.nexora-layout:not(.theme-light) .nx-navigation a.nx-active {
  background:#292929;
  color:#f1f1f1;
}

.nexora-layout:not(.theme-light) .nx-welcome-mark {
  background:#202020;
  border:1px solid #3c3c3c;
  box-shadow:none;
  color:#eeeaf7;
}

.nexora-layout:not(.theme-light) .nx-suggestion-icon {
  color:#c6c6c6;
  background:#222222;
}

.nexora-layout:not(.theme-light) .nx-send {
  background:#e8e8e8;
  color:#161616;
}

.nexora-layout:not(.theme-light) .nx-send:hover:not(:disabled) {
  background:#ffffff;
}

.nexora-layout:not(.theme-light) .nx-stop {
  background:#673e46;
  color:white;
}

.nx-topbar { height:62px; }
.nx-brand { margin-bottom:26px; }
.nx-sidebar { width:100%; }

.nexora-layout {
  grid-template-columns:258px minmax(0,1fr);
}

@media(max-width:820px) {
  .nexora-layout {
    grid-template-columns:minmax(0,1fr);
  }
  .nx-sidebar {
    width:min(290px,85vw);
  }
  .nx-topbar {
    height:60px;
  }
}


/* NEXORA_STUDIO_V2 */
.nexora-layout:not(.theme-light) {
  --nx-main:#101010; --nx-sidebar:#171717; --nx-surface:#1e1e1e;
  --nx-surface-hover:#292929; --nx-elevated:#252525; --nx-border:#393939;
  --nx-border-soft:#282828; --nx-text:#f1f1f1; --nx-muted:#b4b4b4;
  --nx-faint:#949494; --nx-accent:#a4ddbe; --nx-accent-strong:#81c8a2;
  --nx-accent-bg:#22382d; --nx-user:#262626; --nx-code:#121212; --nx-shadow:#0003;
}
.nexora-layout.theme-light {
  --nx-main:#fafaf9; --nx-sidebar:#f0f0ed; --nx-surface:#fff;
  --nx-surface-hover:#e7e9e6; --nx-elevated:#fff; --nx-border:#d6d9d5;
  --nx-border-soft:#e3e5e1; --nx-text:#202522; --nx-muted:#505c55;
  --nx-faint:#66736b; --nx-accent:#246d4b; --nx-accent-strong:#387c56;
  --nx-accent-bg:#e0efe4; --nx-user:#e7ece8; --nx-code:#f0f1ef; --nx-shadow:#0001;
}
.nx-brand-mark { background:var(--nx-accent-bg); color:var(--nx-accent); border:1px solid var(--nx-border); box-shadow:none; border-radius:12px; }
.nx-brand small { display:none; }
.nx-brand { margin-bottom:26px; }
.nx-topbar { height:64px; }
.nx-navigation a.nx-active { background:var(--nx-surface-hover); color:var(--nx-text); }
.nx-navigation a.nx-active i { color:var(--nx-accent); }
.nx-service-status { display:flex!important; align-items:center; gap:7px; }
.nx-service-dot { width:7px; height:7px; border-radius:50%; flex:none; background:var(--nx-faint); }
.nx-service-dot.online { background:#69c8a1; box-shadow:0 0 0 3px #69c8a11c; }
.nx-service-dot.offline { background:#e59595; }
.nx-sidebar-chat { min-height:0; }
.nx-brand strong { letter-spacing:-.7px; }
.nx-topbar { border-bottom-color:var(--nx-border-soft); }


/* NEXORA_INTERFACE_3 */
.nexora-layout:not(.theme-light) {
  --nx-main:#0a0a0a;
  --nx-sidebar:#111111;
  --nx-surface:#161616;
  --nx-surface-hover:#212121;
  --nx-elevated:#191919;
  --nx-border:#2b2b2b;
  --nx-border-soft:#202020;
  --nx-text:#f2f3f1;
  --nx-muted:#a7aaa6;
  --nx-faint:#888d87;
  --nx-accent:#a5e9c6;
  --nx-accent-strong:#81d4ad;
  --nx-accent-bg:#1e3328;
  --nx-user:#1d211f;
  --nx-code:#101010;
  --nx-shadow:#0005;
}
.nexora-layout.theme-light {
  --nx-main:#fdfdfc; --nx-sidebar:#f4f5f2; --nx-surface:#ffffff;
  --nx-surface-hover:#e9ede7; --nx-elevated:#ffffff; --nx-border:#dce2da;
  --nx-border-soft:#e6e9e3; --nx-text:#1b2520; --nx-muted:#59635c;
  --nx-faint:#68756c; --nx-accent:#246b48; --nx-accent-strong:#327b55;
  --nx-accent-bg:#e3f0e7; --nx-user:#e5ece8; --nx-code:#f2f4f1;
}
.nexora-layout { grid-template-columns:256px minmax(0,1fr); }
.nx-sidebar { padding:24px 16px 16px; }
.nx-brand { margin:0 4px 31px; gap:12px; min-height:44px; }
.nx-brand-mark { width:43px;height:43px; border-radius:13px; background:var(--nx-accent-bg); color:var(--nx-accent); border:1px solid var(--nx-border); box-shadow:inset 0 1px 0 #fff1; }
.nx-brand strong { font-size:23px; font-weight:740; letter-spacing:-1px; }
.nx-brand small { display:block; margin-top:4px; font-size:9px; font-weight:630; color:var(--nx-faint); letter-spacing:1.8px; }
.nx-ai { color:var(--nx-accent); font-size:13px; margin-left:4px; }
.nx-sidebar-actions:not(:empty) { margin:0 0 27px; }
.nx-section-label { font-size:11px; text-transform:none; letter-spacing:0; font-weight:600; margin:0 9px 8px; }
.nx-navigation { gap:4px; }
.nx-navigation a { border:1px solid transparent; border-radius:9px; font-size:13px; padding:10px 11px; position:relative; }
.nx-navigation a.nx-active { background:var(--nx-surface-hover); border-color:var(--nx-border); color:var(--nx-text); }
.nx-navigation a.nx-active:before { content:''; width:2px; height:18px; background:var(--nx-accent); position:absolute; left:-1px; border-radius:3px; }
.nx-sidebar-chat { margin:29px 0 18px; min-height:0; }
.nx-topbar { height:73px; padding:0 28px; background:var(--nx-main); border-bottom:1px solid var(--nx-border-soft); }
.nx-breadcrumb { font-size:13px; gap:11px; }
.nx-breadcrumb strong { font-size:14px; font-weight:630; }
.nx-model { background:var(--nx-surface); border:1px solid var(--nx-border); padding:5px 7px 5px 11px; border-radius:10px; gap:9px; }
.nx-model-label { letter-spacing:0; font-size:11px; font-weight:550; }
.nx-model .form-select { font-size:12px; background-color:var(--nx-elevated); border-color:var(--nx-border); border-radius:7px; }
.nx-icon { background:var(--nx-surface); border-radius:10px; width:39px; height:39px; }
.nx-sidebar-footer { border-top:0; padding-top:8px; }
.nx-engine { background:var(--nx-surface); border:1px solid var(--nx-border); padding:11px 9px; border-radius:11px; gap:10px; }
.nx-engine-icon { width:34px;height:34px;background:var(--nx-accent-bg);border:0; }
.nx-engine strong { font-size:11.5px; }
.nx-engine small { font-size:11px; }
.nx-version { font-size:9px; letter-spacing:.5px; padding:12px 4px 1px; }
@media(max-width:820px) {
  .nexora-layout { grid-template-columns:minmax(0,1fr); }
  .nx-topbar { height:60px; padding:0 12px; gap:7px; }
  .nx-model { padding:3px; gap:3px; }
  .nx-model-label { display:none; }
  .nx-brand { margin-right:40px; }
  .nx-icon { width:34px; height:34px; }
}


/* NEXORA_PICKER_31 */
.nx-topbar{position:relative;z-index:20}
.nx-model{border:0;background:transparent;padding:0;gap:0}
.nx-topbar-right{gap:10px}
.nx-topbar-right .nx-theme{min-width:39px}
@media(max-width:820px){.nx-topbar-right{gap:6px}.nx-topbar-right .nx-theme{min-width:34px}.nx-topbar-right .nx-model{max-width:calc(100vw - 96px)}}

</style>
