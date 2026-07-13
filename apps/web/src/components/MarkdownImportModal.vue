<template>
  <div v-if="show" class="modal-overlay" @click="emit('update:show', false)">
    <div class="modal modal-wide md-import-wrap" @click.stop>
      <h2>{{ title }}</h2>
      <p v-if="hint" class="import-hint">{{ hint }}</p>
      <details class="import-example">
        <summary class="import-example-summary">
          <span>範例格式</span>
          <button
            type="button"
            class="btn-download-example"
            @click.stop.prevent="downloadExample"
          >
            下載範例 .md
          </button>
        </summary>
        <pre class="import-pre">{{ exampleText }}</pre>
      </details>
      <div v-if="error" class="import-error">{{ error }}</div>
      <textarea
        :value="text"
        class="import-md-textarea"
        rows="14"
        :placeholder="placeholder"
        @input="onInput"
      ></textarea>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" @click="emit('update:show', false)">
          取消
        </button>
        <button type="button" class="btn btn-primary" @click="emit('apply')">
          {{ applyLabel }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    show: boolean;
    title: string;
    hint?: string;
    exampleText: string;
    text: string;
    error?: string | null;
    placeholder?: string;
    applyLabel?: string;
    /** 下載用檔名，預設 example.md */
    exampleFilename?: string;
  }>(),
  {
    hint: '',
    error: null,
    placeholder: '',
    applyLabel: '套用並開啟新建表單',
    exampleFilename: 'example.md',
  },
);

const emit = defineEmits<{
  'update:show': [boolean];
  'update:text': [string];
  apply: [];
}>();

function onInput(e: Event) {
  emit('update:text', (e.target as HTMLTextAreaElement).value);
}

function downloadExample() {
  const name = props.exampleFilename.endsWith('.md')
    ? props.exampleFilename
    : `${props.exampleFilename}.md`;
  const blob = new Blob([props.exampleText], {
    type: 'text/markdown;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 8px;
  padding: 2rem;
  max-width: 500px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal h2 {
  margin-bottom: 1rem;
  color: #2c3e50;
}

.btn {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
  transition: all 0.2s;
}

.btn-primary {
  background: #42b983;
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: #35a372;
}

.btn-secondary {
  background: #6c757d;
  color: white;
}

.btn-secondary:hover:not(:disabled) {
  background: #5a6268;
}

.modal-wide {
  max-width: 720px;
  width: 92vw;
}

.import-hint {
  color: #555;
  font-size: 0.9rem;
  margin: 0 0 1rem 0;
  line-height: 1.5;
}

.import-example {
  margin-bottom: 1rem;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  background: #fafafa;
}

.import-example-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  cursor: pointer;
  font-weight: 600;
  color: #2c3e50;
  list-style: none;
}

.import-example-summary::-webkit-details-marker {
  display: none;
}

.btn-download-example {
  flex-shrink: 0;
  padding: 0.35rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 500;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: #fff;
  color: #334155;
  cursor: pointer;
}

.btn-download-example:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}

.import-pre {
  margin: 0.75rem 0 0 0;
  font-size: 0.75rem;
  line-height: 1.45;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.import-error {
  color: #e74c3c;
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
}

.import-md-textarea {
  width: 100%;
  box-sizing: border-box;
  font-family: ui-monospace, monospace;
  font-size: 0.85rem;
  padding: 0.75rem;
  border: 1px solid #ccc;
  border-radius: 6px;
  margin-bottom: 1rem;
  resize: vertical;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}
</style>
