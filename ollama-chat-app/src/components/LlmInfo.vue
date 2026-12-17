<template>
  <div class="nx-info">
    <p v-if="loading" class="nx-info-status">Consultando detalles del modelo...</p>
    <p v-else-if="error" class="nx-info-status">{{ error }}</p>
    <template v-else-if="modelInfo">
      <div class="nx-info-grid">
        <div v-for="item in summary" :key="item.label" class="nx-info-tile"><small>{{ item.label }}</small><strong>{{ item.value || 'No disponible' }}</strong></div>
      </div>
      <details v-if="Object.keys(modelInfo.model_info || {}).length" class="nx-info-technical">
        <summary>Información técnica del modelo</summary>
        <dl><template v-for="(value, key) in modelInfo.model_info" :key="key"><dt>{{ key }}</dt><dd>{{ format(value) }}</dd></template></dl>
      </details>
    </template>
  </div>
</template>
<script setup lang="ts">
import type { ShowResponse } from 'ollama';
import { computed, onMounted, onBeforeUnmount, ref } from 'vue';
import { getModelInfo } from '../services/ollamaApi';
import { useChatAppStore } from '../stores/app_store';
const props = defineProps<{modelId?:string}>();
const appStore = useChatAppStore();
const modelInfo = ref<ShowResponse>();
const loading = ref(true);
const error = ref('');
let disposed = false;
const summary = computed(() => [
  {label:'Formato',value:modelInfo.value?.details?.format},
  {label:'Parámetros',value:modelInfo.value?.details?.parameter_size},
  {label:'Cuantización',value:modelInfo.value?.details?.quantization_level},
  {label:'Familia',value:modelInfo.value?.details?.family}
]);
function format(value:unknown):string { if (typeof value === 'object' && value !== null) return JSON.stringify(value) || ''; return String(value ?? ''); }
onMounted(async () => {
  try { const response=await getModelInfo(props.modelId || appStore.modelId); if(!disposed) modelInfo.value=response; }
  catch { if(!disposed) error.value='No se pudo obtener la información del modelo.'; }
  finally { if(!disposed) loading.value=false; }
});
onBeforeUnmount(() => { disposed=true; });
</script>
<style scoped>
.nx-info-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.nx-info-tile{display:flex;flex-direction:column;gap:7px;padding:13px;border:1px solid var(--nx-border);border-radius:11px;background:var(--nx-surface)}
.nx-info-tile small{font-size:12px;color:var(--nx-muted)}.nx-info-tile strong{font-size:14px;color:var(--nx-text);overflow-wrap:anywhere}
.nx-info-technical{margin-top:16px;border:1px solid var(--nx-border);border-radius:10px;padding:12px;background:var(--nx-surface)}
.nx-info-technical summary{font-size:13px;font-weight:600;color:var(--nx-accent);cursor:pointer}
.nx-info-technical dl{margin:13px 0 0;font-size:12px;line-height:1.5}
.nx-info-technical dt{color:var(--nx-muted);overflow-wrap:anywhere;font-weight:500}
.nx-info-technical dd{color:var(--nx-text);overflow-wrap:anywhere;margin:2px 0 12px}
.nx-info-status{font-size:13px;color:var(--nx-muted);margin:0}
</style>
