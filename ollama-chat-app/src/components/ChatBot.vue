<template>
  <div class="nx-chat" :class="{ 'nx-is-empty': visibleMessages.length === 0 }">
    <Teleport to="#nexora-sidebar-actions">
      <button type="button" class="nx-new-chat" :disabled="isLoading || uploading" @click="newChat">
        <span><i class="bi bi-plus-lg"></i> Nueva conversación</span>
        <i class="bi bi-arrow-up-right new-arrow"></i>
      </button>
    </Teleport>

    <Teleport to="#nexora-sidebar-chat">
      <section class="nx-history" aria-label="Historial">
        <button type="button" class="nx-history-toggle" @click="historyOpen = !historyOpen" :aria-expanded="historyOpen" aria-controls="nx-history-list">
          <span>Conversaciones</span><i :class="historyOpen ? 'bi bi-chevron-up' : 'bi bi-chevron-down'"></i>
        </button>
        <div v-if="historyOpen" id="nx-history-list" class="nx-history-list">
          <label class="nx-history-search">
            <i class="bi bi-search"></i>
            <input v-model="historyQuery" type="search" placeholder="Buscar conversaciones" aria-label="Buscar conversaciones"/>
          </label>
          <p v-if="!filteredConversations.length" class="nx-history-empty">
            {{ historyQuery ? 'No se encontraron conversaciones.' : 'Tus conversaciones aparecerán aquí.' }}
          </p>
          <div v-for="conversation in filteredConversations" :key="conversation.id" class="nx-history-entry">
            <div class="nx-history-row" :class="{ 'is-current': activeId === conversation.id }">
              <button type="button" class="nx-history-link" :title="conversation.title" :disabled="isLoading || uploading" @click="openChat(conversation); menuId = null">
                <i :class="conversation.pinned ? 'bi bi-pin-angle-fill nx-pin-icon' : 'bi bi-chat-left'"></i>
                <span>{{ conversation.title }}</span>
              </button>
              <button type="button" class="nx-history-more" :aria-label="'Opciones de ' + conversation.title"
                :aria-expanded="menuId === conversation.id" @click="menuId = menuId === conversation.id ? null : conversation.id" :disabled="isLoading">
                <i class="bi bi-three-dots"></i>
              </button>
            </div>
            <div v-if="menuId === conversation.id" class="nx-history-menu">
              <button type="button" @click="openRename(conversation)"><i class="bi bi-pencil"></i> Cambiar nombre</button>
              <button type="button" @click="togglePin(conversation)"><i class="bi bi-pin-angle"></i> {{ conversation.pinned ? 'Desfijar' : 'Fijar conversación' }}</button>
              <button type="button" @click="exportConversation(conversation)"><i class="bi bi-download"></i> Exportar Markdown</button>
              <button type="button" class="nx-danger-action" @click="menuId = null; removeChat(conversation.id)"><i class="bi bi-trash"></i> Eliminar</button>
            </div>
          </div>
        </div>
      </section>
    </Teleport>

    <Teleport to=".nexora-layout">
      <div v-if="renameId" class="nx-dialog-overlay" @click.self="renameId = null" @keydown.esc="renameId = null">
        <form class="nx-dialog" role="dialog" aria-modal="true" aria-label="Cambiar nombre de conversación" @submit.prevent="confirmRename">
          <h2>Cambiar nombre</h2>
          <label for="nx-rename-input">Nombre de la conversación</label>
          <input id="nx-rename-input" ref="renameInput" v-model="renameDraft" maxlength="80" required/>
          <div class="nx-dialog-actions">
            <button type="button" class="nx-secondary-button" @click="renameId = null">Cancelar</button>
            <button type="submit" class="nx-primary-button" :disabled="!renameDraft.trim()">Guardar</button>
          </div>
        </form>
      </div>
    </Teleport>

    <div ref="messagesContainer" class="nx-stage" @scroll="handleScroll">
      <div v-if="visibleMessages.length === 0" class="nx-welcome">
        <div class="nx-welcome-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <path d="M12 35V13L36 35V13" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M12 35L36 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".48"/>
          </svg>
        </div>
        
        <h1>¿Qué vamos a<br class="nx-title-break"/> <span>crear hoy?</span></h1>
        <p>Tu asistente local para pensar, aprender y crear.</p>


      </div>

      <div v-else class="nx-messages">
        <div class="nx-thread-heading">
          <div class="nx-thread-label"><i class="bi bi-chat-dots"></i><span>{{ activeTitle }}</span></div>
          <span>{{ appStore.modelId || 'Sin modelo' }}</span>
        </div>
        <article v-for="(message, index) in visibleMessages" :key="index" class="nx-message" :class="message.role === 'user' ? 'nx-user' : 'nx-assistant'">
          <div class="nx-avatar" :aria-label="message.role === 'user' ? 'Tú' : 'Nexora AI'">
            <i v-if="message.role === 'user'" class="bi bi-person"></i>
            <svg v-else viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <path d="M11 28V12L29 28V12" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M11 28L29 12" stroke="currentColor" stroke-width="1.4" opacity=".5"/>
            </svg>
          </div>
          <div class="nx-message-body">
            <div class="nx-message-name">{{ message.role === 'user' ? 'Tú' : 'Nexora AI' }}</div>
            <div class="nx-message-content">
              <template v-if="message.role === 'assistant'">
                <div v-if="renderMainContent(message.content)" class="nx-markdown" v-html="renderMainContent(message.content)"></div>
                <div v-else-if="isLoading && index === visibleMessages.length - 1" class="nx-thinking" aria-label="Generando respuesta">
                  <span></span><span></span><span></span>
                </div>
                <details v-if="renderThinkSection(message.content)" class="nx-thought">
                  <summary><i class="bi bi-lightbulb"></i> Detalles del razonamiento del modelo</summary>
                  <div class="nx-markdown" v-html="renderThinkSection(message.content)"></div>
                </details>
              </template>
              <template v-else>
                <div class="nx-user-text">{{ message.content }}</div>
                <div v-if="message.images && message.images.length" class="nx-message-images">
                  <img v-for="(image, imageIndex) in message.images" :key="imageIndex" :src="getImageURL(image)" alt="Imagen adjunta al mensaje"/>
                </div>
              </template>
            </div>
            <div v-if="message.content" class="nx-message-tools">
              <button type="button" class="nx-copy" @click="copyToClipboard(message.role === 'assistant' ? plainMainContent(message.content) : message.content, index)">
                <i :class="copiedIndex === index ? 'bi bi-check2' : 'bi bi-clipboard'"></i>
                {{ copiedIndex === index ? 'Copiado' : 'Copiar' }}
              </button>
              <button v-if="index === visibleMessages.length - 1 && canRetry" type="button" class="nx-copy" @click="retryLastAnswer">
                <i class="bi bi-arrow-clockwise"></i>{{ message.role === 'assistant' ? 'Regenerar' : 'Reintentar' }}
              </button>
            </div>
          </div>
        </article>
        <div v-if="isLoading" class="nx-generating" role="status"><span class="nx-spinner"></span> Nexora está generando la respuesta...</div>
      </div>
    </div>

    <footer class="nx-composer-area">
      <div v-if="errorMessage" class="nx-error" role="alert">
        <i class="bi bi-exclamation-circle"></i><span>{{ errorMessage }}</span>
        <button type="button" class="nx-attach-remove" @click="errorMessage = ''" aria-label="Cerrar aviso"><i class="bi bi-x-lg"></i></button>
      </div>
      <div class="nx-composer">
        <div v-if="attachments.length" class="nx-attachments">
          <div v-for="(attachment, index) in attachments" :key="index" class="nx-attachment">
            <img :src="attachment.preview" :alt="attachment.name"/>
            <span>{{ attachment.name }}</span>
            <button type="button" class="nx-attach-remove" @click="attachments.splice(index, 1)" :aria-label="'Quitar ' + attachment.name"><i class="bi bi-x"></i></button>
          </div>
          <small>Las imágenes requieren un modelo compatible con visión.</small>
        </div>
        <textarea ref="userInputField" v-model="userInput" rows="2" placeholder="¿Qué tienes en mente?" aria-label="Escribe tu mensaje" @keydown="handleKeydown"></textarea>
        <div class="nx-composer-toolbar">
          <div class="nx-composer-options">
            <input ref="imageInput" type="file" accept="image/*" multiple hidden @change="handleImageUpload"/>
            <button type="button" class="nx-attachment-button" :disabled="isLoading || uploading" @click="imageInput?.click()" title="Adjuntar imagen (modelo con visión)">
              <i class="bi bi-paperclip"></i><span>{{ uploading ? 'Preparando...' : 'Adjuntar' }}</span>
            </button>
            <label class="nx-profile-selector">
              <i class="bi bi-sliders"></i>
              <select v-model="currentMode" @change="applyMode" :disabled="isLoading" aria-label="Perfil del asistente" title="Perfil del asistente">
                <option v-for="option in modeOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
              </select>
            </label>
          </div>
          <button v-if="isLoading" type="button" class="nx-send nx-stop" :disabled="stopRequested" @click="stopButton" aria-label="Detener respuesta">
            <i class="bi bi-stop-fill"></i><span>Detener</span>
          </button>
          <button v-else type="button" class="nx-send" :disabled="!canSend" @click="sendMessage()" aria-label="Enviar mensaje">
            <span>Enviar</span><i class="bi bi-arrow-up"></i>
          </button>
        </div>
      </div>
      
      <div class="nx-composer-note">Nexora puede cometer errores. Verifica la información importante.<span v-if="storageWarning">{{ storageWarning }}</span></div>
    </footer>
    <section v-if="visibleMessages.length === 0" class="nx-launchers" aria-label="Sugerencias de inicio">
        <div class="nx-suggestion-heading">Accesos rápidos</div>
        <div class="nx-suggestions">
          <button v-for="suggestion in suggestions" :key="suggestion.title" type="button" class="nx-suggestion" :disabled="isLoading" @click="useSuggestion(suggestion.prompt)">
            <span class="nx-suggestion-icon" :class="suggestion.color"><i :class="suggestion.icon"></i></span>
            <span class="nx-suggestion-text"><strong>{{ suggestion.title }}</strong><small>{{ suggestion.description }}</small></span>
            <i class="bi bi-arrow-up-right nx-suggestion-arrow"></i>
          </button>
        </div>
      </section>
  </div>
</template>

<script setup lang="ts">
import MarkdownIt from 'markdown-it';
import type { AbortableAsyncIterator, ChatResponse, Message } from 'ollama';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef } from 'vue';
import { sendMessageToBot } from '../services/ollamaApi';
import { useChatAppStore } from '../stores/app_store';

const appStore = useChatAppStore();
const md = new MarkdownIt({ html: false, linkify: true, breaks: true });

const STORAGE_KEY = 'nexora-ai-conversations-v1';
type ChatMode = 'general' | 'code' | 'study' | 'writing';
const modeOptions: { id: ChatMode; label: string; instruction: string }[] = [
  { id: 'general', label: 'General', instruction: 'Responde de forma clara y útil.' },
  { id: 'code', label: 'Programación', instruction: 'Explica problemas de programación paso a paso, con código cuando sea útil. Menciona errores comunes y cómo verificar las soluciones.' },
  { id: 'study', label: 'Estudio', instruction: 'Actúa como tutor. Usa explicaciones sencillas, ejemplos y preguntas de práctica cuando corresponda.' },
  { id: 'writing', label: 'Redacción', instruction: 'Ayuda a redactar y revisar textos con claridad, organización y el tono solicitado.' }
];
function validMode(value: unknown): ChatMode {
  return modeOptions.some(option => option.id === value) ? value as ChatMode : 'general';
}

type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
  pinned?: boolean;
  customTitle?: string;
  mode?: ChatMode;
};

type Attachment = {
  name: string;
  preview: string;
  base64: string;
};

const newSystemMessage = (mode: ChatMode = 'general'): Message => ({
  role: 'system',
  content: 'Eres Nexora AI, un asistente útil, claro y respetuoso. Responde en español por defecto y adapta la respuesta al idioma que solicite el usuario. ' + (modeOptions.find(option => option.id === mode)?.instruction || '')
});

const createId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
const cloneMessages = (messages: Message[]): Message[] => JSON.parse(JSON.stringify(messages));

function loadHistory(): { activeId: string; conversations: Conversation[] } {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (Array.isArray(data.conversations)) {
      const valid = data.conversations.filter((chat: Conversation) =>
        typeof chat.id === 'string' && typeof chat.title === 'string' && Array.isArray(chat.messages)
      );
      return { activeId: typeof data.activeId === 'string' ? data.activeId : '', conversations: valid };
    }
  } catch {
    // El chat sigue funcionando si el almacenamiento local no está disponible.
  }
  return { activeId: '', conversations: [] };
}

const saved = loadHistory();
const conversations = ref<Conversation[]>(saved.conversations);
const initialChat = saved.conversations.find(chat => chat.id === saved.activeId);
const activeId = ref(initialChat?.id || createId());
const currentMode = ref<ChatMode>(validMode(initialChat?.mode));
const historyQuery = ref('');
const menuId = ref<string | null>(null);
const renameId = ref<string | null>(null);
const renameDraft = ref('');
const renameInput = ref<HTMLInputElement | null>(null);
let retryBackup: Message | undefined;
const chatMessages = ref<Message[]>(initialChat ? cloneMessages(initialChat.messages) : [newSystemMessage()]);

const userInput = ref('');
const errorMessage = ref('');
const storageWarning = ref('');
const isLoading = ref(false);
const stopRequested = ref(false);
const uploading = ref(false);
const historyOpen = ref(true);
const attachments = ref<Attachment[]>([]);
const totalTokenCount = ref(0);
const copiedIndex = ref<number | null>(null);
const chatHook = shallowRef<AbortableAsyncIterator<ChatResponse> | null>(null);
const messagesContainer = ref<HTMLElement | null>(null);
const userInputField = ref<HTMLTextAreaElement | null>(null);
const imageInput = ref<HTMLInputElement | null>(null);
let autoScroll = true;
let copyTimer: ReturnType<typeof setTimeout> | undefined;
let disposed = false;

const suggestions = [
  {
    title: 'Explorar un tema',
    description: 'Aprende paso a paso.',
    icon: 'bi bi-book',
    color: 'blue',
    prompt: 'Explícame un concepto de programación con un ejemplo sencillo.'
  },
  {
    title: 'Ayuda con código',
    description: 'Resuelve problemas de programación.',
    icon: 'bi bi-code-slash',
    color: 'purple',
    prompt: 'Enséñame a crear un componente básico con Vue.js y explica cada parte.'
  },
  {
    title: 'Desarrollar ideas',
    description: 'Encuentra nuevas posibilidades.',
    icon: 'bi bi-lightbulb',
    color: 'amber',
    prompt: 'Dame tres ideas de proyectos web sencillos que pueda desarrollar con Vue.js.'
  },
  {
    title: 'Escribir un texto',
    description: 'Redacta y organiza información.',
    icon: 'bi bi-pencil-square',
    color: 'mint',
    prompt: 'Ayúdame a organizar un plan de estudio de una semana para desarrollo web.'
  }
];

const visibleMessages = computed(() => chatMessages.value.filter(message => message.role !== 'system'));
const filteredConversations = computed(() => {
  const term = historyQuery.value.trim().toLocaleLowerCase();
  return [...conversations.value]
    .filter(item => !term || item.title.toLocaleLowerCase().includes(term) ||
      item.messages.some(message => message.role !== 'system' && message.content.toLocaleLowerCase().includes(term)))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt);
});
const activeTitle = computed(() => {
  const storedTitle = conversations.value.find(item => item.id === activeId.value)?.customTitle;
  if (storedTitle) return storedTitle;
  const first = chatMessages.value.find(message => message.role === 'user');
  return first ? first.content.replace(/\s+/g, ' ').trim().slice(0, 50) || 'Conversación' : 'Nueva conversación';
});

const canSend = computed(() =>
  !isLoading.value && !uploading.value &&
  Boolean(userInput.value.trim() || attachments.value.length) && Boolean(appStore.modelId)
);

const canRetry = computed(() => !isLoading.value && !uploading.value &&
  Boolean(appStore.modelId) && chatMessages.value.some(message => message.role === 'user'));

function persistHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      activeId: activeId.value,
      conversations: conversations.value
    }));
    storageWarning.value = '';
  } catch {
    storageWarning.value = 'No se pudo guardar el historial en este navegador.';
  }
}

function saveActive() {
  if (!chatMessages.value.some(message => message.role === 'user')) return;
  const existing = conversations.value.find(item => item.id === activeId.value);
  const entry: Conversation = {
    ...(existing || {}),
    id: activeId.value,
    mode: currentMode.value,
    title: activeTitle.value,
    updatedAt: Date.now(),
    messages: cloneMessages(chatMessages.value.filter(message => message.role !== 'assistant' || message.content.trim()))
  };
  conversations.value = [entry, ...conversations.value.filter(chat => chat.id !== entry.id)];
  persistHistory();
}

function applyMode() {
  const message = newSystemMessage(currentMode.value);
  const index = chatMessages.value.findIndex(item => item.role === 'system');
  if (index === -1) chatMessages.value.unshift(message);
  else chatMessages.value[index] = message;
  saveActive();
}

function openRename(conversation: Conversation) {
  menuId.value = null;
  renameId.value = conversation.id;
  renameDraft.value = conversation.title;
  nextTick(() => { renameInput.value?.focus(); renameInput.value?.select(); });
}

function confirmRename() {
  const title = renameDraft.value.trim().slice(0, 80);
  if (!title || !renameId.value) return;
  const entry = conversations.value.find(item => item.id === renameId.value);
  if (entry) {
    entry.title = title;
    entry.customTitle = title;
    persistHistory();
  }
  renameId.value = null;
}

function togglePin(conversation: Conversation) {
  conversation.pinned = !conversation.pinned;
  menuId.value = null;
  persistHistory();
}

function exportConversation(conversation: Conversation) {
  menuId.value = null;
  const messages = conversation.id === activeId.value ? chatMessages.value : conversation.messages;
  const lines = ['# ' + conversation.title, '', 'Exportado desde Nexora AI', ''];
  for (const message of messages) {
    if (message.role === 'system') continue;
    lines.push('## ' + (message.role === 'user' ? 'Tú' : 'Nexora AI'), '');
    lines.push(message.role === 'assistant' ? plainMainContent(message.content) : message.content, '');
    if (message.images?.length) lines.push('[' + message.images.length + ' imagen(es) adjunta(s) no incluidas en la exportación de texto]', '');
  }
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = (conversation.title.replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ _-]/g, '').trim().slice(0, 60) || 'conversacion') + '.md';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetComposer() {
  userInput.value = '';
  attachments.value = [];
  errorMessage.value = '';
  copiedIndex.value = null;
  autoScroll = true;
}

function newChat() {
  if (isLoading.value || uploading.value) return;
  saveActive();
  activeId.value = createId();
  currentMode.value = 'general';
  chatMessages.value = [newSystemMessage()];
  resetComposer();
  historyOpen.value = true;
  persistHistory();
  nextTick(() => userInputField.value?.focus());
}

function openChat(conversation: Conversation) {
  if (isLoading.value || uploading.value) return;
  if (conversation.id !== activeId.value) {
    saveActive();
    activeId.value = conversation.id;
    currentMode.value = validMode(conversation.mode);
    chatMessages.value = cloneMessages(conversation.messages);
    resetComposer();
    persistHistory();
  }
  historyOpen.value = true;
  scrollToBottom(true);
}

function removeChat(id: string) {
  if (isLoading.value || uploading.value || !window.confirm('¿Eliminar esta conversación guardada?')) return;
  conversations.value = conversations.value.filter(chat => chat.id !== id);
  if (activeId.value === id) {
    activeId.value = createId();
    currentMode.value = 'general';
    chatMessages.value = [newSystemMessage()];
    resetComposer();
  }
  persistHistory();
}


function handleScroll() {
  const el = messagesContainer.value;
  if (el) autoScroll = el.scrollHeight - el.scrollTop - el.clientHeight < 110;
}

function scrollToBottom(force = false) {
  nextTick(() => {
    const el = messagesContainer.value;
    if (el && (force || autoScroll)) el.scrollTop = el.scrollHeight;
  });
}

const renderThinkSection = (text: string) => {
  const matches = Array.from(text.matchAll(/<think>([\s\S]*?)<\/think>/gi));
  return matches.length ? md.render(matches.map(match => match[1]).join('\n\n').trim()) : '';
};

const plainMainContent = (text: string) =>
  text.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<think>[\s\S]*$/i, '').trim();

const renderMainContent = (text: string) => {
  const content = plainMainContent(text);
  return content ? md.render(content) : '';
};

async function copyToClipboard(text: string, index: number) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      // Compatible con el HTTP de la máquina virtual.
      const field = document.createElement('textarea');
      field.value = text;
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      if (!copied) throw new Error('No se pudo copiar.');
    }
    copiedIndex.value = index;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copiedIndex.value = null; }, 1800);
  } catch {
    errorMessage.value = 'No se pudo copiar el mensaje. Puedes seleccionarlo y copiarlo manualmente.';
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (canSend.value) void sendMessage();
  }
}

function useSuggestion(prompt: string) {
  userInput.value = prompt;
  nextTick(() => userInputField.value?.focus());
}

function stopButton() {
  if (!isLoading.value) return;
  stopRequested.value = true;
  chatHook.value?.abort();
}

function estimateTokenCount(str: string): number {
  // Aproximación para mantener el cálculo de contexto del proyecto original.
  return str.trim() ? str.trim().split(/\s+/).length : 0;
}

async function sendMessage() {
  if (!canSend.value) return;
  const content = userInput.value.trim() || 'Describe la imagen adjunta.';
  const images = attachments.value.map(image => image.base64);
  userInput.value = '';
  attachments.value = [];
  const userMessage: Message = { role: 'user', content };
  if (images.length) userMessage.images = images;
  chatMessages.value.push(userMessage);
  saveActive();
  await generateReply();
}

async function retryLastAnswer() {
  if (!canRetry.value) return;
  const last = chatMessages.value[chatMessages.value.length - 1];
  if (last?.role === 'assistant') retryBackup = chatMessages.value.pop();
  await generateReply();
}

function restoreRetry() {
  if (!retryBackup) return;
  if (chatMessages.value[chatMessages.value.length - 1]?.role === 'assistant') chatMessages.value.pop();
  chatMessages.value.push(retryBackup);
  retryBackup = undefined;
}

async function generateReply() {
  const model = appStore.modelId;
  if (isLoading.value || !model) { restoreRetry(); return; }
  errorMessage.value = '';
  stopRequested.value = false;
  isLoading.value = true;
  autoScroll = true;
  const requestMessages = cloneMessages(chatMessages.value);
  totalTokenCount.value = requestMessages.reduce((count, message) => count + estimateTokenCount(message.content), 500);
  chatMessages.value.push({ role: 'assistant', content: '' });
  const assistantMessage = chatMessages.value[chatMessages.value.length - 1];
  scrollToBottom(true);
  let failed = false;

  try {
    await sendMessageToBot(
      requestMessages,
      model,
      totalTokenCount.value,
      (message: Message) => {
        if (disposed || stopRequested.value) return;
        assistantMessage.content += message.content || '';
        scrollToBottom();
      },
      (cancelHook: AbortableAsyncIterator<ChatResponse>) => {
        chatHook.value = cancelHook;
        if (disposed || stopRequested.value) cancelHook.abort();
      }
    );
  } catch (error) {
    failed = true;
    if (!stopRequested.value && !disposed) {
      console.error('Error de Ollama:', error);
      errorMessage.value = 'No se pudo obtener una respuesta: ' + (error instanceof Error ? error.message : String(error));
    }
  } finally {
    if (!disposed) {
      if (retryBackup && (failed || stopRequested.value || !assistantMessage.content.trim())) {
        restoreRetry();
      } else {
        retryBackup = undefined;
        if (!assistantMessage.content.trim()) {
          const index = chatMessages.value.indexOf(assistantMessage);
          if (index !== -1) chatMessages.value.splice(index, 1);
        }
      }
    }
    isLoading.value = false;
    stopRequested.value = false;
    chatHook.value = null;
    if (!disposed) {
      saveActive();
      scrollToBottom();
      nextTick(() => userInputField.value?.focus());
    }
  }
}

function getImageURL(image: string | Uint8Array): string {
  if (typeof image !== 'string') return '';
  return image.startsWith('data:') ? image : 'data:image/png;base64,' + image;
}

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const reader = new FileReader();
    image.onload = () => {
      const scale = Math.min(1, 1024 / image.width, 1024 / image.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d');
      if (!context) { reject(new Error('No se pudo preparar la imagen.')); return; }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => reject(new Error('No se pudo abrir la imagen.'));
    reader.onload = () => {
      if (typeof reader.result === 'string') image.src = reader.result;
      else reject(new Error('Imagen no válida.'));
    };
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

async function handleImageUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  if (isLoading.value || !input.files?.length) return;
  uploading.value = true;
  errorMessage.value = '';
  try {
    for (const file of Array.from(input.files)) {
      if (attachments.value.length >= 4) {
        errorMessage.value = 'Puedes adjuntar hasta cuatro imágenes por mensaje.';
        break;
      }
      if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
        errorMessage.value = 'Selecciona imágenes válidas de hasta 10 MB.';
        continue;
      }
      const preview = await resizeImageFile(file);
      attachments.value.push({ name: file.name, preview, base64: preview.split(',')[1] });
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'No se pudo adjuntar la imagen.';
  } finally {
    input.value = '';
    uploading.value = false;
  }
}

onBeforeUnmount(() => {
  disposed = true;
  if (isLoading.value) stopButton();
  if (copyTimer) clearTimeout(copyTimer);
  restoreRetry();
  saveActive();
});
</script>

<style scoped>
.nx-chat {
  display:flex; flex-direction:column; flex:1; min-width:0; min-height:0;
  width:100%; height:100%; color:var(--nx-text); background:var(--nx-main);
  overflow:hidden; font-family:var(--nx-font);
}
button:disabled { opacity:.45; cursor:not-allowed; }
.nx-new-chat {
  width:100%; display:flex; justify-content:space-between; align-items:center; gap:6px;
  border:1px solid var(--nx-border); background:var(--nx-surface);
  color:var(--nx-text); font-size:13px; font-weight:650; border-radius:10px; padding:12px 11px;
  cursor:pointer; transition:background .18s,border-color .18s;
}
.nx-new-chat span { display:flex; align-items:center; gap:9px; }
.nx-new-chat span i { color:var(--nx-accent); font-size:16px; }
.nx-new-chat .new-arrow { font-size:12px; color:var(--nx-faint); }
.nx-new-chat:hover:not(:disabled) { background:var(--nx-surface-hover); border-color:var(--nx-accent-strong); }
.nx-history-toggle {
  width:100%; display:flex; align-items:center; justify-content:space-between; padding:4px 8px 10px;
  font-size:10px; font-weight:700; letter-spacing:1px; background:none; color:var(--nx-faint); border:0; cursor:pointer;
}
.nx-history-list { max-height:40vh; overflow-y:auto; scrollbar-width:thin; }
.nx-history-empty { font-size:12px; color:var(--nx-faint); padding:8px; line-height:1.6; }
.nx-history-row { display:flex; align-items:center; border-radius:8px; margin-bottom:3px; padding:0 4px; transition:background .15s; }
.nx-history-row:hover { background:var(--nx-surface-hover); }
.nx-history-row.is-current { background:var(--nx-surface-hover); }
.nx-history-link {
  flex:1; min-width:0; display:flex; gap:10px; align-items:center; padding:11px 6px;
  border:0; background:transparent; color:var(--nx-muted); font-size:13px; text-align:left; cursor:pointer;
}
.nx-history-row.is-current .nx-history-link { color:var(--nx-text); font-weight:650; }
.nx-history-link i { color:var(--nx-faint); font-size:13px; flex:none; }
.nx-history-link span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.nx-delete { color:var(--nx-faint); background:none; border:0; border-radius:6px; cursor:pointer; font-size:12px; padding:6px; opacity:0; }
.nx-history-row:hover .nx-delete, .nx-delete:focus-visible, .nx-history-row.is-current .nx-delete { opacity:1; }
.nx-delete:hover:not(:disabled) { color:var(--nx-danger); background:var(--nx-surface); }
.nx-stage { flex:1; min-width:0; min-height:0; overflow:auto; padding:36px 24px 24px; scrollbar-color:var(--nx-border) transparent; scrollbar-width:thin; }
.nx-welcome {
  width:min(100%,760px); margin:auto; min-height:100%;
  display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center;
  padding:10px 0 36px;
}
.nx-welcome-mark {
  width:66px; height:66px; display:grid; place-items:center; border-radius:20px;
  color:#fff; background:linear-gradient(145deg,#587fe7,#7467ca);
  box-shadow:0 10px 28px #526ac632,inset 0 1px 0 #ffffff4a; margin-bottom:22px;
}
.nx-welcome-mark svg { width:48px; height:48px; }
.nx-welcome-label { display:flex; align-items:center; gap:7px; color:var(--nx-muted); font-size:10px; font-weight:700; letter-spacing:2px; }
.nx-welcome-label span { width:6px; height:6px; border-radius:50%; background:var(--nx-accent-strong); }
.nx-welcome h1 { font-size:clamp(30px,3.1vw,46px); font-weight:730; letter-spacing:-1.9px; line-height:1.12; margin:13px 0 12px; color:var(--nx-text); }
.nx-welcome h1 span { color:var(--nx-accent); }
.nx-welcome > p { font-size:15px; line-height:1.7; color:var(--nx-muted); margin:0; max-width:490px; }
.nx-suggestion-heading { align-self:stretch; text-align:left; color:var(--nx-faint); font-size:10px; font-weight:750; letter-spacing:1.1px; margin:43px 0 12px; }
.nx-suggestions { width:100%; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.nx-suggestion {
  min-width:0; display:flex; align-items:center; gap:12px; text-align:left; border:1px solid var(--nx-border-soft);
  border-radius:12px; padding:16px; background:var(--nx-surface); color:var(--nx-text); cursor:pointer;
  transition:border-color .18s,background .18s,transform .18s;
}
.nx-suggestion:hover:not(:disabled) { background:var(--nx-surface-hover); border-color:var(--nx-accent-strong); transform:translateY(-2px); }
.nx-suggestion-icon { width:38px; height:38px; border-radius:10px; display:grid; place-items:center; font-size:17px; flex:none; }
.nx-suggestion-icon.blue { background:#759bff23; color:#91b5ff; }
.nx-suggestion-icon.purple { background:#a78bfa24; color:#b4a1ff; }
.nx-suggestion-icon.amber { background:#f6c56f22; color:#efc681; }
.nx-suggestion-icon.mint { background:#57c6ac24; color:#7ddbc4; }
.theme-light .nx-suggestion-icon.blue { color:#3859c0; }
.theme-light .nx-suggestion-icon.purple { color:#7552bf; }
.theme-light .nx-suggestion-icon.amber { color:#a36414; }
.theme-light .nx-suggestion-icon.mint { color:#167d66; }
.nx-suggestion-text { flex:1; min-width:0; display:flex; flex-direction:column; gap:4px; }
.nx-suggestion-text strong { font-size:14px; font-weight:650; }
.nx-suggestion-text small { font-size:12px; color:var(--nx-muted); line-height:1.35; }
.nx-suggestion-arrow { color:var(--nx-faint); align-self:flex-start; font-size:12px; flex:none; }
.nx-messages { max-width:790px; margin:0 auto; display:flex; flex-direction:column; gap:27px; }
.nx-thread-heading {
  display:flex; justify-content:space-between; align-items:center; gap:12px;
  color:var(--nx-faint); font-size:12px; border-bottom:1px solid var(--nx-border-soft);
  padding-bottom:13px; margin-bottom:0;
}
.nx-thread-heading > span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:55%; }
.nx-thread-label { display:flex; align-items:center; gap:6px; font-size:10px; letter-spacing:.8px; font-weight:700; }
.nx-message { display:flex; align-items:flex-start; gap:13px; min-width:0; }
.nx-message.nx-user { flex-direction:row-reverse; }
.nx-avatar { width:34px; height:34px; flex:none; border:1px solid var(--nx-border); border-radius:10px; color:var(--nx-accent); display:grid; place-items:center; background:var(--nx-surface); margin-top:1px; font-size:17px; }
.nx-avatar svg { width:27px; height:27px; }
.nx-user .nx-avatar { background:var(--nx-accent-bg); color:var(--nx-accent); }
.nx-message-body { min-width:0; max-width:calc(100% - 47px); }
.nx-user .nx-message-body { max-width:74%; }
.nx-message-name { margin:0 0 6px; display:flex; align-items:center; color:var(--nx-text); font-size:13px; font-weight:680; }
.nx-user .nx-message-name { justify-content:flex-end; margin-right:3px; }
.nx-message-content { color:var(--nx-text); font-size:16px; line-height:1.72; overflow-wrap:anywhere; padding:2px 0; }
.nx-user .nx-message-content { background:var(--nx-user); padding:12px 16px; border-radius:15px 3px 15px 15px; }
.nx-user-text { white-space:pre-wrap; }
.nx-message-images { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
.nx-message-images img { max-width:100%; max-height:260px; object-fit:contain; border-radius:10px; border:1px solid var(--nx-border); }
.nx-message-tools { display:flex; margin-top:5px; }
.nx-user .nx-message-tools { justify-content:flex-end; }
.nx-copy { border:0; background:transparent; color:var(--nx-faint); padding:5px 6px; font-size:11px; border-radius:6px; display:flex; gap:6px; align-items:center; cursor:pointer; }
.nx-copy:hover { background:var(--nx-surface-hover); color:var(--nx-text); }
.nx-markdown :deep(p:last-child), .nx-markdown :deep(ul:last-child), .nx-markdown :deep(ol:last-child) { margin-bottom:0; }
.nx-markdown :deep(p) { margin:0 0 12px; }
.nx-markdown :deep(h1), .nx-markdown :deep(h2), .nx-markdown :deep(h3) { font-size:1.25em; line-height:1.4; color:var(--nx-text); margin:16px 0 9px; font-weight:700; }
.nx-markdown :deep(pre) { max-width:100%; overflow:auto; padding:16px; background:var(--nx-code); border:1px solid var(--nx-border-soft); border-radius:10px; color:var(--nx-text); white-space:pre; }
.nx-markdown :deep(code) { padding:2px 4px; border-radius:4px; background:var(--nx-surface-hover); color:var(--nx-accent); }
.nx-markdown :deep(pre code) { background:transparent; padding:0; color:inherit; }
.nx-markdown :deep(blockquote) { border-left:3px solid var(--nx-accent-strong); padding-left:12px; color:var(--nx-muted); }
.nx-markdown :deep(a) { color:var(--nx-accent); }
.nx-markdown :deep(table) { display:block; max-width:100%; overflow-x:auto; border-collapse:collapse; }
.nx-markdown :deep(th), .nx-markdown :deep(td) { border:1px solid var(--nx-border); padding:8px 11px; }
.nx-markdown :deep(img) { max-width:100%; }
.nx-thought { border-top:1px solid var(--nx-border-soft); margin-top:12px; padding-top:10px; color:var(--nx-muted); font-size:13px; }
.nx-thought summary { cursor:pointer; color:var(--nx-accent); }
.nx-thought .nx-markdown { margin-top:8px; }
.nx-thinking { display:flex; gap:5px; align-items:center; min-height:24px; }
.nx-thinking span { width:7px; height:7px; border-radius:50%; background:var(--nx-accent); animation:nx-pulse 1.2s infinite; }
.nx-thinking span:nth-child(2) { animation-delay:.15s; }
.nx-thinking span:nth-child(3) { animation-delay:.3s; }
@keyframes nx-pulse { 0%,60%,100%{opacity:.45;transform:translateY(0)}30%{opacity:1;transform:translateY(-4px)} }
.nx-generating { display:flex; gap:8px; align-items:center; padding-left:47px; color:var(--nx-muted); font-size:12px; }
.nx-spinner { width:14px; height:14px; border:2px solid var(--nx-border); border-top-color:var(--nx-accent); border-radius:50%; animation:nx-spin .8s linear infinite; }
@keyframes nx-spin { to { transform:rotate(360deg) } }
.nx-composer-area { width:100%; flex:none; padding:12px 24px 18px; background:var(--nx-main); }
.nx-composer { max-width:790px; width:100%; margin:0 auto; padding:11px 13px 12px; border:1px solid var(--nx-border); border-radius:17px; background:var(--nx-surface); box-shadow:0 6px 25px var(--nx-shadow); }
.nx-composer:focus-within { border-color:var(--nx-accent-strong); box-shadow:0 0 0 2px var(--nx-accent-bg); }
.nx-composer textarea { display:block; width:100%; min-height:55px; max-height:180px; resize:vertical; border:0; outline:none; background:transparent; color:var(--nx-text); font:inherit; font-size:15px; line-height:1.55; padding:6px 6px 3px; }
.nx-composer textarea::placeholder { color:var(--nx-faint); }
.nx-composer-toolbar, .nx-composer-options { display:flex; align-items:center; gap:10px; }
.nx-composer-toolbar { justify-content:space-between; margin-top:7px; }
.nx-attachment-button { padding:8px 9px; border:1px solid transparent; border-radius:8px; display:flex; align-items:center; gap:6px; background:transparent; color:var(--nx-muted); font-size:12px; cursor:pointer; }
.nx-attachment-button i { font-size:16px; }
.nx-attachment-button:hover:not(:disabled) { background:var(--nx-surface-hover); color:var(--nx-text); }
.nx-keyboard-hint { font-size:10px; color:var(--nx-faint); }
.nx-send { display:flex; align-items:center; gap:10px; padding:10px 14px; border:0; border-radius:10px; background:#5a73db; color:#fff; font-size:13px; font-weight:650; cursor:pointer; }
.nx-send:hover:not(:disabled) { background:#6883f1; }
.nx-send:disabled { opacity:.48; }
.nx-stop { background:#9e5262; }
.nx-stop:hover:not(:disabled) { background:#b96173; }
.nx-composer-note { text-align:center; font-size:11px; line-height:1.5; color:var(--nx-faint); margin:11px auto 0; max-width:790px; }
.nx-composer-note > span { display:block; color:var(--nx-danger); margin-top:4px; }
.nx-error { max-width:790px; margin:0 auto 10px; padding:10px; border:1px solid var(--nx-danger); border-radius:10px; color:var(--nx-danger); display:flex; align-items:center; gap:8px; font-size:13px; }
.nx-error > span { flex:1; overflow-wrap:anywhere; }
.nx-attach-remove { border:0; background:none; color:var(--nx-muted); padding:4px; border-radius:6px; cursor:pointer; }
.nx-attach-remove:hover { background:var(--nx-surface-hover); color:var(--nx-text); }
.nx-attachments { display:flex; gap:7px; flex-wrap:wrap; margin-bottom:6px; }
.nx-attachments > small { width:100%; color:var(--nx-faint); font-size:11px; }
.nx-attachment { display:flex; align-items:center; gap:7px; max-width:230px; padding:5px; background:var(--nx-surface-hover); border:1px solid var(--nx-border-soft); border-radius:8px; }
.nx-attachment img { width:30px; height:30px; object-fit:cover; border-radius:5px; }
.nx-attachment span { font-size:11px; max-width:130px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
@media(max-width:820px) {
  .nx-stage { padding:22px 16px 16px; }
  .nx-composer-area { padding:8px 12px 12px; }
  .nx-welcome { padding-bottom:20px; }
  .nx-welcome-mark { width:56px; height:56px; margin-bottom:15px; }
  .nx-welcome-mark svg { width:40px; height:40px; }
  .nx-suggestion-heading { margin-top:25px; }
  .nx-keyboard-hint { display:none; }
  .nx-suggestion { padding:13px; gap:9px; }
  .nx-message-content { font-size:15px; }
  .nx-user .nx-message-body { max-width:85%; }
  .nx-delete { opacity:1; }
  .nx-composer-note { font-size:10px; }
}
@media(max-width:520px) {
  .nx-suggestions { grid-template-columns:1fr; gap:8px; }
  .nx-suggestion { padding:10px 12px; }
  .nx-suggestion-icon { width:32px; height:32px; }
  .nx-welcome h1 { font-size:29px; letter-spacing:-.9px; }
  .nx-welcome > p { font-size:13px; }
  .nx-welcome-label { font-size:9px; letter-spacing:1px; }
  .nx-welcome-mark { margin-top:9px; }
  .nx-message { gap:9px; }
  .nx-avatar { width:30px; height:30px; }
  .nx-message-body { max-width:calc(100% - 39px); }
  .nx-thread-heading { font-size:11px; }
}
@media(prefers-reduced-motion:reduce) {
  *,*::before,*::after { animation-duration:.01ms!important; transition:none!important; }
}

/* NEXORA_BLACK */

.nx-chat.nx-empty {
  justify-content:center;
}

.nx-empty .nx-stage {
  flex:0 0 auto;
  padding:16px 24px 6px;
}

.nx-empty .nx-welcome {
  min-height:0;
  padding:0 0 10px;
}

.nx-welcome h1 {
  font-size:clamp(28px,2.7vw,39px);
  letter-spacing:-1.3px;
}

.nx-welcome h1 span {
  color:var(--nx-text);
}

.nx-welcome-mark {
  width:52px;
  height:52px;
  margin-bottom:15px;
  border-radius:15px;
}

.nx-welcome-mark svg {
  width:38px;
  height:38px;
}

.nx-welcome-label {
  letter-spacing:1.3px;
  font-size:9px;
}

.nx-welcome > p {
  font-size:14px;
}

.nx-empty .nx-composer-area {
  padding-top:8px;
}

.nx-empty-suggestions {
  max-width:700px;
  margin:18px auto 0;
}

.nx-empty-suggestions .nx-suggestion-heading {
  margin:0 0 10px;
}

.nx-empty-suggestions .nx-suggestions {
  gap:9px;
}

.nx-empty-suggestions .nx-suggestion {
  padding:12px 13px;
  background:transparent;
  border-color:var(--nx-border);
}

.nx-empty-suggestions .nx-suggestion:hover {
  background:var(--nx-surface-hover);
}

.nx-empty-suggestions .nx-suggestion-icon {
  width:31px;
  height:31px;
}

.nx-empty-suggestions .nx-suggestion-text strong {
  font-size:13px;
}

.nx-empty-suggestions .nx-suggestion-text small {
  font-size:11px;
}

.nx-composer {
  max-width:760px;
  border-radius:19px;
}

.nx-messages {
  max-width:760px;
  gap:24px;
}

.nx-thread-heading {
  display:none;
}

.nx-message-content {
  font-size:16px;
  line-height:1.75;
}

.nx-user .nx-message-content {
  border-radius:16px;
}

.nx-new-chat { font-size:13px; }
.nx-delete { opacity:.7; }

@media(max-height:700px) {
  .nx-chat.nx-empty {
    justify-content:flex-start;
    overflow:auto;
  }
}

@media(max-width:520px) {
  .nx-empty .nx-stage {
    padding:24px 16px 6px;
  }
  .nx-empty-suggestions .nx-suggestions {
    grid-template-columns:1fr 1fr;
  }
  .nx-empty-suggestions .nx-suggestion {
    padding:9px;
    gap:6px;
  }
  .nx-empty-suggestions .nx-suggestion-text small,
  .nx-empty-suggestions .nx-suggestion-arrow {
    display:none;
  }
  .nx-empty-suggestions .nx-suggestion-icon {
    width:26px;
    height:26px;
  }
  .nx-empty-suggestions .nx-suggestion-text strong {
    font-size:11px;
  }
  .nx-message-content {
    font-size:15px;
  }
}


/* NEXORA_STUDIO_V2 */
.nx-new-chat { background:var(--nx-accent-bg); color:var(--nx-accent); border:1px solid var(--nx-border); box-shadow:none; }
.nx-new-chat:hover:not(:disabled) { background:var(--nx-surface-hover); color:var(--nx-text); }
.nx-welcome-mark { background:var(--nx-accent-bg); color:var(--nx-accent); border:1px solid var(--nx-border); box-shadow:none; }
.nx-welcome-label { display:none; }
.nx-welcome h1 { font-weight:650; font-size:clamp(29px,3vw,43px); letter-spacing:-1.5px; }
.nx-welcome h1 span { color:var(--nx-text); }
.nx-suggestion-heading { letter-spacing:.4px; font-weight:600; }
.nx-suggestion { box-shadow:none; border-radius:12px; }
.nx-suggestion-icon { border:1px solid var(--nx-border); color:var(--nx-accent); background:var(--nx-accent-bg); }
.nx-suggestion-icon.blue,.nx-suggestion-icon.purple,.nx-suggestion-icon.amber,.nx-suggestion-icon.mint { color:var(--nx-accent); background:var(--nx-accent-bg); }
.nx-assistant .nx-avatar { background:var(--nx-accent-bg); color:var(--nx-accent); box-shadow:none; }
.nx-composer { border-radius:18px; box-shadow:none; }
.nx-send { background:var(--nx-accent); color:#10271b; }
.nx-send:hover:not(:disabled) { background:var(--nx-accent-strong); color:#10271b; }
.nx-stop,.nx-stop:hover:not(:disabled) { background:var(--nx-elevated); color:var(--nx-text); border:1px solid var(--nx-border); }
:global(.theme-light) .nx-send:not(.nx-stop) { background:var(--nx-accent); color:white; }
.nx-history-search { display:flex; align-items:center; gap:8px; padding:8px 9px; margin:0 2px 10px; border:1px solid var(--nx-border); border-radius:9px; color:var(--nx-faint); background:var(--nx-surface); font-size:13px; }
.nx-history-search input { width:100%; min-width:0; color:var(--nx-text); background:transparent; border:0; outline:none; font:inherit; font-size:12px; }
.nx-history-search input::placeholder { color:var(--nx-faint); }
.nx-history-search:focus-within { border-color:var(--nx-accent-strong); }
.nx-history-list { scrollbar-width:thin; }
.nx-history-entry { margin-bottom:3px; min-width:0; }
.nx-history-row { margin-bottom:0; }
.nx-history-more { background:none; border:0; color:var(--nx-muted); border-radius:6px; cursor:pointer; padding:6px 8px; font-size:14px; }
.nx-history-more:hover { background:var(--nx-surface); color:var(--nx-text); }
.nx-pin-icon { color:var(--nx-accent)!important; }
.nx-history-menu { display:flex; flex-direction:column; gap:2px; padding:5px; margin:4px 3px 7px; border:1px solid var(--nx-border); border-radius:9px; background:var(--nx-elevated); }
.nx-history-menu button { display:flex; align-items:center; gap:8px; border:0; border-radius:5px; background:none; text-align:left; padding:8px 9px; color:var(--nx-text); font-size:12px; cursor:pointer; }
.nx-history-menu button:hover { background:var(--nx-surface-hover); }
.nx-history-menu button i { color:var(--nx-muted); }
.nx-history-menu button.nx-danger-action, .nx-history-menu button.nx-danger-action i { color:var(--nx-danger); }
.nx-message-tools { gap:8px; }
.nx-profile-selector { display:flex; align-items:center; gap:5px; border:1px solid var(--nx-border); background:var(--nx-elevated); padding:5px 8px; border-radius:8px; color:var(--nx-muted); }
.nx-profile-selector select { background:transparent; color:var(--nx-text); border:0; outline:none; font:inherit; font-size:12px; max-width:145px; cursor:pointer; }
.nx-profile-selector select option { background:var(--nx-elevated); color:var(--nx-text); }
.nx-dialog-overlay { position:fixed; inset:0; z-index:100; background:#0008; display:grid; place-items:center; padding:20px; }
.nx-dialog { width:min(100%,420px); padding:24px; background:var(--nx-elevated); border:1px solid var(--nx-border); color:var(--nx-text); border-radius:16px; box-shadow:0 20px 80px #0005; }
.nx-dialog h2 { font-size:20px; margin:0 0 18px; font-weight:680; }
.nx-dialog label { display:block; color:var(--nx-muted); font-size:12px; margin-bottom:7px; }
.nx-dialog input { width:100%; background:var(--nx-main); color:var(--nx-text); padding:10px 12px; border:1px solid var(--nx-border); border-radius:9px; font-size:14px; outline:none; }
.nx-dialog input:focus { border-color:var(--nx-accent-strong); }
.nx-dialog-actions { display:flex; gap:8px; justify-content:flex-end; margin-top:20px; }
.nx-secondary-button,.nx-primary-button { border:1px solid var(--nx-border); border-radius:8px; background:var(--nx-surface); color:var(--nx-text); padding:9px 14px; font-size:13px; font-weight:650; cursor:pointer; }
.nx-primary-button { background:var(--nx-text); color:var(--nx-main); border-color:var(--nx-text); }
.nx-secondary-button:hover { background:var(--nx-surface-hover); }
@media(max-width:520px) {
  .nx-composer-options { gap:4px; }
  .nx-profile-selector { padding:5px; }
  .nx-profile-selector select { max-width:105px; font-size:11px; }
  .nx-attachment-button span { display:none; }
}


/* NEXORA_INTERFACE_3 */
.nx-new-chat { padding:12px 13px; border-radius:10px; color:var(--nx-accent); background:var(--nx-accent-bg); border-color:var(--nx-accent-bg); font-size:13px; box-shadow:none; }
.nx-new-chat:hover:not(:disabled) { border-color:var(--nx-accent); }
.nx-new-chat .new-arrow { color:var(--nx-accent); }
.nx-history-toggle { text-transform:none; letter-spacing:0; font-size:12px; font-weight:600; color:var(--nx-muted); padding:8px 9px; }
.nx-history-list { max-height:45vh; }
.nx-history-search { height:36px; border-color:var(--nx-border); border-radius:9px; background:var(--nx-main); padding:8px 10px; }
.nx-history-row { border:1px solid transparent; padding:0 6px; border-radius:9px; }
.nx-history-row.is-current { border-color:var(--nx-border); background:var(--nx-surface-hover); }
.nx-history-link { padding:10px 4px; font-size:12.5px; }
.nx-history-more { color:var(--nx-faint); }
.nx-history-menu { box-shadow:0 12px 30px #0002; }
.nx-chat { position:relative; }
.nx-chat.nx-is-empty { overflow-y:auto; overflow-x:hidden; scrollbar-width:thin; padding:clamp(28px,9vh,110px) 26px 32px; align-items:center; background:radial-gradient(ellipse 43% 40% at 50% 10%,color-mix(in srgb,var(--nx-accent-bg) 48%,transparent),transparent 76%),var(--nx-main); }
.nx-is-empty .nx-stage { padding:0; width:100%; flex:0 0 auto; overflow:visible; }
.nx-welcome { width:min(100%,820px); min-height:0; padding:0; margin:0 auto 28px; text-align:center; }
.nx-welcome-mark {
  width:80px; height:80px; border-radius:24px; margin:12px 0 25px; position:relative;
  background:linear-gradient(145deg,var(--nx-accent-bg),var(--nx-surface));
  border:1px solid var(--nx-border); color:var(--nx-accent);
  box-shadow:0 15px 55px -15px var(--nx-accent-strong),inset 0 1px 0 #fff2;
}
.nx-welcome-mark:before,.nx-welcome-mark:after { content:''; position:absolute; pointer-events:none; border:1px solid var(--nx-accent); opacity:.15; border-radius:50%; transform:rotate(-24deg); }
.nx-welcome-mark:before { width:132px; height:55px; }
.nx-welcome-mark:after { width:108px;height:108px; opacity:.10; transform:none; }
.nx-welcome-mark svg { width:52px;height:52px;position:relative;z-index:1; }
.nx-welcome h1 { margin:0; font-size:clamp(35px,4.1vw,62px);font-weight:680;letter-spacing:-.055em;line-height:1.045;color:var(--nx-text); }
.nx-welcome h1 span { color:var(--nx-accent); }
.nx-title-break { display:none; }
.nx-welcome > p { margin:17px auto 0; color:var(--nx-muted); font-size:15px; line-height:1.55; max-width:500px; }
.nx-is-empty .nx-composer-area { width:min(100%,790px); flex:0 0 auto; background:transparent; padding:0; }
.nx-composer { border-radius:20px; border:1px solid var(--nx-border); background:var(--nx-surface); box-shadow:0 16px 42px var(--nx-shadow); padding:16px 16px 12px; }
.nx-composer:focus-within { border-color:var(--nx-accent-strong); box-shadow:0 0 0 2px var(--nx-accent-bg); }
.nx-composer textarea { min-height:54px; font-size:16px; padding:3px 5px 7px; line-height:1.5; }
.nx-composer-toolbar { border-top:1px solid var(--nx-border-soft); padding-top:10px; margin-top:5px; gap:8px; }
.nx-composer-options { gap:8px; }
.nx-profile-selector { border-radius:8px; border-color:var(--nx-border); background:var(--nx-elevated); padding:8px 9px; }
.nx-profile-selector select { font-weight:550; }
.nx-attachment-button { color:var(--nx-muted); border:1px solid var(--nx-border); background:var(--nx-elevated); font-size:12px; border-radius:8px; padding:8px 10px; }
.nx-send { color:#11271b; background:var(--nx-accent); min-height:39px; padding:10px 15px; border-radius:10px; font-size:13px; gap:9px; }
.nx-send:not(.nx-stop):disabled { opacity:.55; }
.nx-send:hover:not(:disabled) { color:#11271b; background:var(--nx-accent-strong); }
.nx-stop,.nx-stop:hover:not(:disabled) { color:var(--nx-text); background:var(--nx-elevated); border:1px solid var(--nx-border); }
:global(.theme-light) .nx-send:not(.nx-stop) { color:#fff; }
.nx-composer-note { font-size:11px; margin-top:12px; }
.nx-launchers { width:min(100%,790px); margin:28px auto 0; flex:none; }
.nx-suggestion-heading { margin:0 0 12px; width:100%; font-size:12px; font-weight:620; letter-spacing:0; text-transform:none; color:var(--nx-muted); text-align:left; }
.nx-suggestions { width:100%; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }
.nx-suggestion { position:relative; background:var(--nx-surface); border:1px solid var(--nx-border); color:var(--nx-text); border-radius:13px; padding:14px 12px; min-height:130px; display:flex; flex-direction:column; align-items:flex-start; justify-content:flex-start; gap:10px; text-align:left; box-shadow:none; transition:background .18s, border-color .18s,transform .18s; }
.nx-suggestion:hover:not(:disabled) { background:var(--nx-elevated); border-color:var(--nx-accent-strong); transform:translateY(-2px); }
.nx-suggestion-icon { width:34px;height:34px; border-radius:9px; color:var(--nx-accent); background:var(--nx-accent-bg); border:1px solid var(--nx-border); }
.nx-suggestion-icon.blue,.nx-suggestion-icon.purple,.nx-suggestion-icon.amber,.nx-suggestion-icon.mint { color:var(--nx-accent); background:var(--nx-accent-bg); }
.nx-suggestion-text { flex:0; gap:6px; width:100%; min-width:0; }
.nx-suggestion-text strong { font-size:13px; font-weight:650; letter-spacing:-.2px; }
.nx-suggestion-text small { font-size:11.5px; line-height:1.4; color:var(--nx-muted); }
.nx-suggestion-arrow { position:absolute; top:16px;right:12px; color:var(--nx-faint); font-size:11px; }
.nx-chat:not(.nx-is-empty) .nx-stage { padding:28px clamp(18px,4vw,60px) 20px; }
.nx-messages { max-width:850px; gap:29px; }
.nx-thread-heading { border-bottom:1px solid var(--nx-border); padding:0 0 16px; }
.nx-thread-heading > span { padding:4px 8px; border:1px solid var(--nx-border); border-radius:6px; color:var(--nx-muted); background:var(--nx-surface); font-size:11px; }
.nx-thread-label { min-width:0; font-size:14px; color:var(--nx-text); letter-spacing:-.15px; font-weight:650; }
.nx-thread-label span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.nx-message { gap:12px; }
.nx-avatar { width:37px;height:37px;border-radius:11px; }
.nx-assistant .nx-avatar { border:1px solid var(--nx-border); background:var(--nx-accent-bg); color:var(--nx-accent); }
.nx-user .nx-avatar { background:var(--nx-surface); color:var(--nx-muted); }
.nx-message-name { font-size:12px; font-weight:650; margin-bottom:8px; letter-spacing:.1px; }
.nx-message-content { font-size:15px; line-height:1.75; }
.nx-user .nx-message-content { border:1px solid var(--nx-border); border-radius:16px 5px 16px 16px; padding:13px 17px; }
.nx-message-tools { margin-top:8px; gap:7px; }
.nx-copy { font-size:11.5px; padding:6px 9px; border:1px solid transparent; }
.nx-copy:hover { border-color:var(--nx-border); }
.nx-markdown :deep(pre) { padding:18px; border-radius:12px; background:var(--nx-code); border:1px solid var(--nx-border); line-height:1.65; font-size:13px; }
.nx-markdown :deep(th) { background:var(--nx-surface-hover); }
.nx-chat:not(.nx-is-empty) .nx-composer-area { padding-top:12px; }
@media(max-width:1150px) {
  .nx-suggestions { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .nx-suggestion { min-height:88px; padding:13px 12px; flex-direction:row; gap:11px; align-items:center; }
  .nx-suggestion-text { padding-right:14px; }
  .nx-title-break { display:block; }
  .nx-chat.nx-is-empty { padding-top:clamp(22px,6vh,64px); }
}
@media(max-width:820px) {
  .nx-chat.nx-is-empty { padding:32px 14px 24px; }
  .nx-welcome { margin-bottom:23px; }
  .nx-welcome-mark { width:64px;height:64px; margin-bottom:21px; }
  .nx-welcome-mark svg { width:44px;height:44px; }
  .nx-welcome h1 { font-size:clamp(29px,5.5vw,45px); letter-spacing:-.045em; }
  .nx-welcome > p { font-size:13px;margin-top:13px; }
  .nx-composer { padding:12px; border-radius:15px; }
  .nx-composer textarea { font-size:15px; }
  .nx-launchers { margin-top:24px; }
  .nx-chat:not(.nx-is-empty) .nx-stage { padding:19px 14px; }
  .nx-thread-heading > span { max-width:45%; }
  .nx-message-content { font-size:14px; }
}
@media(max-width:440px) {
  .nx-suggestions { grid-template-columns:1fr; gap:8px; }
  .nx-suggestion { min-height:65px; }
  .nx-suggestion-text strong { font-size:12px; }
  .nx-composer-toolbar { gap:5px; }
  .nx-composer-options { gap:5px; }
  .nx-attachment-button { padding:7px; }
  .nx-profile-selector { padding:7px; }
  .nx-send { padding:9px 11px; }
}
@media(prefers-reduced-motion:reduce) { .nx-suggestion { transition:none; } }

</style>
