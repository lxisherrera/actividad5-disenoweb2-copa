<template>
  <div ref="picker" class="nx-model-picker" @keydown.esc.stop="closeMenu(true)">
    <button ref="infoButton" class="nx-picker-info-button" type="button" :disabled="!activeModel"
      title="Información del modelo" aria-label="Información del modelo" @click="openInfo">
      <i class="bi bi-info-circle"></i>
    </button>
    <div class="nx-picker-anchor">
      <button ref="trigger" type="button" class="nx-picker-trigger" aria-haspopup="dialog"
        aria-controls="nx-model-dropdown" :aria-expanded="open" @click="toggleMenu" @keydown.down.prevent="openMenu">
        <span class="nx-picker-icon"><i class="bi bi-cpu"></i></span>
        <span class="nx-picker-text">
          <strong>{{ activeModel?.name || activeModel?.model || (loading ? 'Cargando modelos' : 'Seleccionar modelo') }}</strong>
          <small>{{ error ? 'Sin conexión con Ollama' : 'Modelo local' }}</small>
        </span>
        <i class="bi bi-chevron-down nx-picker-chevron" :class="{ expanded: open }"></i>
      </button>
      <div v-if="open" id="nx-model-dropdown" class="nx-picker-menu" role="dialog" aria-label="Elegir modelo">
        <div class="nx-picker-head">
          <div><strong>Modelos de IA</strong><small>{{ models.length }} disponible{{ models.length === 1 ? '' : 's' }}</small></div>
          <button type="button" class="nx-picker-close" aria-label="Cerrar menú" @click="closeMenu(true)"><i class="bi bi-x-lg"></i></button>
        </div>
        <label class="nx-picker-search">
          <i class="bi bi-search"></i><input ref="search" v-model="query" type="search" placeholder="Buscar modelo..." aria-label="Buscar modelo"/>
        </label>
        <div class="nx-picker-options">
          <button v-for="model in filtered" :key="model.model" type="button" class="nx-picker-item"
            :class="{ selected: model.model === selectedModel }" :aria-pressed="model.model === selectedModel" @click="selectModel(model)">
            <span class="nx-picker-icon"><i class="bi bi-cpu"></i></span>
            <span class="nx-picker-text"><strong>{{ model.name || model.model }}</strong><small>{{ describe(model) }}</small></span>
            <i v-if="model.model === selectedModel" class="bi bi-check2 nx-picker-check" aria-label="Seleccionado"></i>
          </button>
          <p v-if="loading" class="nx-picker-empty">Consultando Ollama...</p>
          <div v-else-if="error" class="nx-picker-empty"><p>{{ error }}</p><button type="button" class="nx-picker-retry" @click="loadModels">Reintentar</button></div>
          <p v-else-if="!filtered.length" class="nx-picker-empty">{{ query ? 'No se encontraron coincidencias.' : 'No hay modelos instalados.' }}</p>
        </div>
        <div class="nx-picker-foot"><span></span> Ollama · ejecución local</div>
      </div>
    </div>
    <Teleport to=".nexora-layout">
      <div v-if="infoOpen && activeModel" class="nx-model-overlay" @click.self="closeInfo" @keydown.esc.stop="closeInfo" @keydown.tab="trapTab">
        <section ref="infoDialog" role="dialog" aria-modal="true" aria-labelledby="nx-model-info-title" class="nx-model-dialog" tabindex="-1">
          <header class="nx-model-dialog-head">
            <span class="nx-picker-icon"><i class="bi bi-cpu"></i></span>
            <div><h2 id="nx-model-info-title">{{ activeModel.name || activeModel.model }}</h2><p>Información del modelo local</p></div>
            <button type="button" class="nx-picker-close" aria-label="Cerrar información" @click="closeInfo"><i class="bi bi-x-lg"></i></button>
          </header>
          <div class="nx-model-dialog-body"><LlmInfo :key="selectedModel" :model-id="selectedModel"/></div>
          <footer class="nx-model-dialog-footer"><button class="nx-picker-retry" type="button" @click="closeInfo">Cerrar</button></footer>
        </section>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import type { ModelResponse } from 'ollama';
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue';
import { getListOfModels } from '../services/ollamaApi';
import { useChatAppStore } from '../stores/app_store';
import LlmInfo from './LlmInfo.vue';

/* NEXORA_PICKER_31: utiliza el API y el store originales. */
const appStore = useChatAppStore();
const models = ref<ModelResponse[]>([]);
const selectedModel = ref<string>(appStore.modelId || '');
const query = ref('');
const open = ref(false);
const infoOpen = ref(false);
const loading = ref(false);
const error = ref('');
const picker = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const search = ref<HTMLInputElement | null>(null);
const infoButton = ref<HTMLButtonElement | null>(null);
const infoDialog = ref<HTMLElement | null>(null);
let disposed = false;
const activeModel = computed(() => models.value.find(m => m.model === selectedModel.value));
const filtered = computed(() => {
  const term = query.value.trim().toLowerCase();
  return models.value.filter(m => ((m.name || '') + ' ' + m.model).toLowerCase().includes(term));
});
function describe(model: ModelResponse) {
  const details: string[] = [];
  if (model.details?.parameter_size) details.push(model.details.parameter_size);
  if (typeof model.size === 'number' && model.size > 0) details.push(model.size >= 1e9 ? (model.size / 1e9).toFixed(1) + ' GB' : Math.round(model.size / 1e6) + ' MB');
  if (model.details?.quantization_level) details.push(model.details.quantization_level);
  return details.join(' · ') || 'Modelo local';
}
async function loadModels() {
  if (loading.value) return;
  loading.value = true;
  error.value = '';
  try {
    const list = await getListOfModels();
    if (disposed) return;
    models.value = list;
    const model = list.find(m => m.model === selectedModel.value) || list[0];
    if (model) {
      selectedModel.value = model.model;
      appStore.update(model.model);
    } else {
      selectedModel.value = '';
      appStore.update('');
    }
  } catch {
    if (!disposed) error.value = 'No se pudieron consultar los modelos. Verifica que Ollama esté iniciado.';
  } finally {
    if (!disposed) loading.value = false;
  }
}
function selectModel(model: ModelResponse) {
  selectedModel.value = model.model;
  appStore.update(model.model);
  closeMenu(true);
}
function openMenu() { open.value = true; query.value = ''; nextTick(() => search.value?.focus()); }
function closeMenu(focus = false) { if (!open.value) return; open.value = false; if (focus) nextTick(() => trigger.value?.focus()); }
function toggleMenu() { if (open.value) closeMenu(true); else openMenu(); }
function openInfo() { if (!activeModel.value) return; closeMenu(); infoOpen.value = true; nextTick(() => infoDialog.value?.focus()); }
function closeInfo() { infoOpen.value = false; nextTick(() => infoButton.value?.focus()); }
function trapTab(event: KeyboardEvent) {
  const nodes = infoDialog.value?.querySelectorAll<HTMLElement>('button:not(:disabled), summary, [href], input:not(:disabled), [tabindex="0"]');
  if (!nodes?.length) return;
  const first = nodes[0], last = nodes[nodes.length-1];
  if (event.shiftKey && (document.activeElement === first || document.activeElement === infoDialog.value)) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
}
function outside(event: PointerEvent) { if (event.target instanceof Node && !picker.value?.contains(event.target)) closeMenu(); }
onMounted(() => { document.addEventListener('pointerdown',outside); void loadModels(); });
onBeforeUnmount(() => { disposed=true; document.removeEventListener('pointerdown',outside); });
</script>

<style scoped>
.nx-model-picker{display:flex;align-items:center;gap:7px;min-width:0}
.nx-picker-anchor{position:relative;min-width:0}
.nx-model-picker button,.nx-model-dialog button{font-family:inherit;cursor:pointer}
.nx-picker-info-button{display:grid;place-items:center;width:39px;height:39px;border:1px solid var(--nx-border);border-radius:10px;background:var(--nx-surface);color:var(--nx-muted)}
.nx-picker-info-button:hover:not(:disabled){color:var(--nx-accent);border-color:var(--nx-accent-strong)}
.nx-picker-info-button:disabled{opacity:.45;cursor:not-allowed}
.nx-picker-trigger{display:flex;align-items:center;gap:9px;min-width:190px;max-width:250px;padding:7px 10px;text-align:left;background:var(--nx-surface);border:1px solid var(--nx-border);border-radius:11px;color:var(--nx-text)}
.nx-picker-trigger:hover,.nx-picker-trigger[aria-expanded=true]{border-color:var(--nx-accent-strong)}
.nx-picker-icon{width:32px;height:32px;flex:none;display:grid;place-items:center;background:var(--nx-accent-bg);color:var(--nx-accent);border-radius:8px}
.nx-picker-text{display:flex;flex:1;flex-direction:column;gap:3px;min-width:0}
.nx-picker-text strong{font-size:13px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nx-picker-text small{font-size:11px;color:var(--nx-muted)}
.nx-picker-chevron{font-size:11px;color:var(--nx-faint);transition:transform .16s}.nx-picker-chevron.expanded{transform:rotate(180deg)}
.nx-picker-menu{position:absolute;top:calc(100% + 11px);right:0;width:min(350px,calc(100vw - 24px));max-height:calc(100dvh - 90px);overflow:auto;z-index:100;background:var(--nx-elevated);color:var(--nx-text);border:1px solid var(--nx-border);border-radius:15px;padding:13px;box-shadow:0 16px 45px #0007}
.nx-picker-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 2px 13px}
.nx-picker-head strong{display:block;font-size:14px;font-weight:680}.nx-picker-head small{display:block;font-size:11px;color:var(--nx-muted);margin-top:3px}
.nx-picker-close{padding:7px;border:0;background:none;color:var(--nx-muted);border-radius:7px}.nx-picker-close:hover{background:var(--nx-surface-hover);color:var(--nx-text)}
.nx-picker-search{display:flex;gap:8px;align-items:center;padding:9px 10px;border:1px solid var(--nx-border);border-radius:9px;background:var(--nx-main);font-size:13px;color:var(--nx-muted)}
.nx-picker-search:focus-within{border-color:var(--nx-accent-strong)}.nx-picker-search input{width:100%;min-width:0;background:transparent;color:var(--nx-text);border:0;outline:0;font:inherit}.nx-picker-search input::placeholder{color:var(--nx-faint)}
.nx-picker-options{display:grid;gap:5px;margin-top:10px;max-height:330px;overflow-y:auto;scrollbar-width:thin}
.nx-picker-item{display:flex;align-items:center;gap:10px;width:100%;min-width:0;padding:10px 8px;border:1px solid transparent;border-radius:10px;color:var(--nx-text);background:transparent;text-align:left}
.nx-picker-item:hover{background:var(--nx-surface-hover);border-color:var(--nx-border)}.nx-picker-item.selected{background:var(--nx-accent-bg);border-color:var(--nx-accent-strong)}.nx-picker-item.selected .nx-picker-icon{background:var(--nx-surface)}
.nx-picker-check{font-size:18px;color:var(--nx-accent);flex:none}
.nx-picker-empty{color:var(--nx-muted);font-size:12px;padding:13px 7px;margin:0}.nx-picker-empty p{margin:0 0 10px;line-height:1.5}
.nx-picker-foot{display:flex;align-items:center;gap:7px;margin-top:10px;padding:12px 3px 2px;border-top:1px solid var(--nx-border);font-size:11px;color:var(--nx-muted)}.nx-picker-foot span{width:6px;height:6px;border-radius:50%;background:var(--nx-accent)}
.nx-picker-retry{padding:8px 14px;border:1px solid var(--nx-border);border-radius:8px;background:var(--nx-accent-bg);color:var(--nx-accent);font-weight:600;font-size:13px}
.nx-model-overlay{position:fixed;inset:0;z-index:1100;display:grid;place-items:center;padding:16px;background:#0009}
.nx-model-dialog{width:min(530px,100%);max-height:85dvh;display:flex;flex-direction:column;overflow:hidden;background:var(--nx-elevated);color:var(--nx-text);border:1px solid var(--nx-border);border-radius:17px;outline:0;box-shadow:0 22px 80px #0008}
.nx-model-dialog-head{display:flex;gap:12px;align-items:center;padding:18px 20px;border-bottom:1px solid var(--nx-border)}
.nx-model-dialog-head .nx-picker-icon{width:40px;height:40px;font-size:19px}.nx-model-dialog-head div{flex:1;min-width:0}.nx-model-dialog-head h2{font-size:17px;font-weight:650;overflow:hidden;text-overflow:ellipsis;margin:0}.nx-model-dialog-head p{font-size:12px;color:var(--nx-muted);margin:4px 0 0}
.nx-model-dialog-body{padding:19px;overflow:auto;min-height:0}
.nx-model-dialog-footer{display:flex;justify-content:flex-end;padding:12px 19px;border-top:1px solid var(--nx-border)}
@media(max-width:820px){.nx-picker-trigger{min-width:0;max-width:190px;padding:5px 8px;gap:6px}.nx-picker-icon{width:27px;height:27px}.nx-picker-text strong{font-size:12px}.nx-picker-text small{font-size:10px}.nx-picker-menu{position:fixed;top:66px;right:11px}.nx-picker-info-button{width:32px;height:32px}}
@media(max-width:430px){.nx-picker-trigger{max-width:150px}.nx-picker-trigger .nx-picker-icon{display:none}}
@media(prefers-reduced-motion:reduce){.nx-picker-chevron{transition:none}}
</style>
