<template>
  <div class="lore-wiki">
    <div v-if="loading" class="loading">載入中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="lore-layout">
      <aside class="lore-sidebar">
        <div class="sidebar-head">
          <button type="button" class="btn btn-secondary" @click="goBack">← 回到世界</button>
          <template v-if="isDM">
            <button type="button" class="btn btn-secondary" @click="openCategoryMdImport">Markdown 匯入類別</button>
            <button type="button" class="btn btn-primary" @click="openCreateCategory">+ 新增類別</button>
          </template>
        </div>
        <h2>百科類別</h2>
        <p v-if="!isDM" class="sidebar-hint">僅顯示對玩家揭露的條目</p>
        <div v-if="categories.length === 0" class="empty-sidebar">
          {{ isDM ? '尚無類別，請新增或匯入。' : '尚無可閱讀的百科內容。' }}
        </div>
        <ul v-else class="category-list">
          <li
            v-for="c in categories"
            :key="c.id"
            :class="{ active: c.id === selectedCategoryId }"
            @click="selectedCategoryId = c.id"
          >
            <span class="cat-name">{{ c.name }}</span>
            <span class="cat-count">{{ c.entries?.length ?? 0 }}</span>
          </li>
        </ul>
      </aside>

      <main class="lore-main">
        <div v-if="!selectedCategory" class="empty-main">
          <p>請從左側選擇一個類別</p>
        </div>
        <template v-else>
          <header class="main-header">
            <div>
              <h1>{{ selectedCategory.name }}</h1>
              <p v-if="selectedCategory.description" class="cat-desc">{{ selectedCategory.description }}</p>
            </div>
            <div v-if="isDM" class="main-actions">
              <button type="button" class="btn btn-secondary" @click="openEditCategory">編輯類別</button>
              <button type="button" class="btn btn-secondary" @click="openEntriesMdImport">Markdown 匯入條目</button>
              <button type="button" class="btn btn-primary" @click="openCreateEntry">+ 新增條目</button>
              <button type="button" class="btn btn-danger" @click="deleteCurrentCategory">刪除類別</button>
            </div>
          </header>

          <div v-if="!selectedCategory.entries?.length" class="empty-entries">
            此類別尚無條目
          </div>
          <article
            v-for="entry in selectedCategory.entries"
            :key="entry.id"
            class="lore-entry-card"
            :class="{ 'entry-hidden': isDM && !entry.isRevealed }"
          >
            <div class="entry-card-head">
              <h3>{{ entry.title }}</h3>
              <div class="entry-card-actions">
                <button
                  v-if="isDM"
                  type="button"
                  class="btn-reveal"
                  :class="{ 'is-revealed': entry.isRevealed }"
                  :title="entry.isRevealed ? '對玩家隱藏' : '向玩家揭露'"
                  @click="toggleEntryReveal(entry)"
                >
                  {{ entry.isRevealed ? '👁 已揭露' : '🔒 未揭露' }}
                </button>
                <button v-if="isDM" type="button" class="btn btn-secondary btn-sm" @click="openEditEntry(entry)">
                  編輯
                </button>
                <button v-if="isDM" type="button" class="btn btn-danger btn-sm" @click="deleteEntry(entry)">
                  刪除
                </button>
              </div>
            </div>
            <div v-if="entry.body" class="entry-body">{{ entry.body }}</div>
            <div v-else class="entry-body muted">（無內文）</div>
          </article>
        </template>
      </main>
    </div>

    <MarkdownImportModal
      v-model:show="showCategoryMdModal"
      v-model:text="categoryMdText"
      title="Markdown 匯入（新建百科類別）"
      hint="建立一個新類別。套用後會開啟「新增類別」表單供確認。"
      :example-text="LORE_CATEGORY_MARKDOWN_EXAMPLE"
      example-filename="lore-category-example.md"
      :error="categoryMdError"
      placeholder="# 類別名稱&#10;&#10;描述: …"
      @apply="applyCategoryMd"
    />

    <MarkdownImportModal
      v-model:show="showEntriesMdModal"
      v-model:text="entriesMdText"
      title="Markdown 匯入（條目，目前類別）"
      hint="需先選取左側類別。可一次匯入多則：以 ## 條目標題 分段；每段開頭可用「對玩家揭露: 是/否」。"
      :example-text="LORE_ENTRIES_MARKDOWN_EXAMPLE"
      example-filename="lore-entries-bulk-example.md"
      :error="entriesMdError"
      placeholder="## 條目標題&#10;&#10;對玩家揭露: 是&#10;&#10;內文…"
      @apply="applyEntriesMd"
    />

    <div v-if="showCategoryModal" class="modal-overlay" @click="showCategoryModal = false">
      <div class="modal" @click.stop>
        <h2>{{ categoryModalEditId ? '編輯類別' : '新增類別' }}</h2>
        <form @submit.prevent="submitCategoryModal">
          <div class="form-group">
            <label for="lore-cat-name">名稱 *</label>
            <input id="lore-cat-name" v-model="categoryForm.name" type="text" required />
          </div>
          <div class="form-group">
            <label for="lore-cat-desc">描述</label>
            <textarea id="lore-cat-desc" v-model="categoryForm.description" rows="3"></textarea>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" @click="showCategoryModal = false">取消</button>
            <button type="submit" class="btn btn-primary" :disabled="savingCategory">{{ savingCategory ? '儲存中…' : '儲存' }}</button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="showEntryModal" class="modal-overlay" @click="showEntryModal = false">
      <div class="modal modal-wide" @click.stop>
        <h2>{{ entryModalEditId ? '編輯條目' : '新增條目' }}</h2>
        <form @submit.prevent="submitEntryModal">
          <div class="form-group">
            <label for="lore-entry-title">標題 *</label>
            <input id="lore-entry-title" v-model="entryForm.title" type="text" required />
          </div>
          <div class="form-group">
            <label for="lore-entry-body">內文（Markdown）</label>
            <textarea id="lore-entry-body" v-model="entryForm.body" rows="12" class="mono-textarea"></textarea>
          </div>
          <div class="form-group">
            <label>
              <input v-model="entryForm.isRevealed" type="checkbox" />
              對玩家揭露
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" @click="showEntryModal = false">取消</button>
            <button type="submit" class="btn btn-primary" :disabled="savingEntry">{{ savingEntry ? '儲存中…' : '儲存' }}</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { api } from '../services/api';
import { useAuth } from '../composables/useAuth';
import type { LoreCategory, LoreEntry } from '@dnd/shared';
import MarkdownImportModal from '../components/MarkdownImportModal.vue';
import { parseLoreCategoryMarkdown, parseLoreEntriesMarkdown } from '../lib/parseLoreMarkdown';
import { LORE_CATEGORY_MARKDOWN_EXAMPLE, LORE_ENTRIES_MARKDOWN_EXAMPLE } from '../lib/loreMarkdownExamples';

const router = useRouter();
const route = useRoute();
const worldId = route.params.id as string;
const { isDM } = useAuth();

const loading = ref(true);
const error = ref<string | null>(null);
const categories = ref<LoreCategory[]>([]);
const selectedCategoryId = ref<string | null>(null);

const showCategoryMdModal = ref(false);
const categoryMdText = ref('');
const categoryMdError = ref<string | null>(null);
const showEntriesMdModal = ref(false);
const entriesMdText = ref('');
const entriesMdError = ref<string | null>(null);

const showCategoryModal = ref(false);
const categoryModalEditId = ref<string | null>(null);
const categoryForm = ref({ name: '', description: '' });
const savingCategory = ref(false);

const showEntryModal = ref(false);
const entryModalEditId = ref<string | null>(null);
const entryForm = ref({ title: '', body: '', isRevealed: false });
const savingEntry = ref(false);

const selectedCategory = computed(() => {
  if (!selectedCategoryId.value) return null;
  return categories.value.find((c) => c.id === selectedCategoryId.value) ?? null;
});

async function loadCategories() {
  loading.value = true;
  error.value = null;
  try {
    categories.value = await api.getWorldLoreCategories(worldId);
    if (categories.value.length && !selectedCategoryId.value) {
      selectedCategoryId.value = categories.value[0].id;
    }
    if (
      selectedCategoryId.value &&
      !categories.value.some((c) => c.id === selectedCategoryId.value)
    ) {
      selectedCategoryId.value = categories.value[0]?.id ?? null;
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : '載入百科失敗';
  } finally {
    loading.value = false;
  }
}

function goBack() {
  router.push(`/worlds/${worldId}`);
}

function openCategoryMdImport() {
  categoryMdError.value = null;
  categoryMdText.value = '';
  showCategoryMdModal.value = true;
}

function applyCategoryMd() {
  categoryMdError.value = null;
  const raw = categoryMdText.value.trim();
  if (!raw) {
    categoryMdError.value = '請貼上 Markdown';
    return;
  }
  const parsed = parseLoreCategoryMarkdown(raw);
  if (!parsed.name?.trim()) {
    categoryMdError.value = '請提供類別名稱（# 標題或 名稱:）';
    return;
  }
  categoryModalEditId.value = null;
  categoryForm.value = {
    name: parsed.name.trim(),
    description: (parsed.description ?? '').trim(),
  };
  showCategoryMdModal.value = false;
  showCategoryModal.value = true;
}

function openEntriesMdImport() {
  if (!selectedCategoryId.value) {
    error.value = '請先從左側選擇一個類別，再匯入條目。';
    return;
  }
  entriesMdError.value = null;
  entriesMdText.value = '';
  showEntriesMdModal.value = true;
}

async function applyEntriesMd() {
  entriesMdError.value = null;
  const cid = selectedCategoryId.value;
  if (!cid) {
    entriesMdError.value = '請先選擇類別';
    return;
  }
  const raw = entriesMdText.value.trim();
  if (!raw) {
    entriesMdError.value = '請貼上 Markdown';
    return;
  }
  const parsed = parseLoreEntriesMarkdown(raw);
  if (parsed.length === 0) {
    entriesMdError.value = '無法解析條目，請使用 ## 標題 或 # 單一標題';
    return;
  }
  try {
    for (const p of parsed) {
      await api.createLoreEntry(cid, {
        title: p.title,
        body: p.body,
        isRevealed: p.isRevealed,
      });
    }
    showEntriesMdModal.value = false;
    await loadCategories();
    selectedCategoryId.value = cid;
  } catch (e) {
    entriesMdError.value = e instanceof Error ? e.message : '匯入失敗';
  }
}

function openCreateCategory() {
  categoryModalEditId.value = null;
  categoryForm.value = { name: '', description: '' };
  showCategoryModal.value = true;
}

function openEditCategory() {
  const c = selectedCategory.value;
  if (!c) return;
  categoryModalEditId.value = c.id;
  categoryForm.value = {
    name: c.name,
    description: c.description ?? '',
  };
  showCategoryModal.value = true;
}

async function submitCategoryModal() {
  savingCategory.value = true;
  try {
    if (categoryModalEditId.value) {
      await api.updateLoreCategory(categoryModalEditId.value, {
        name: categoryForm.value.name.trim(),
        description: categoryForm.value.description.trim() || null,
      });
    } else {
      const created = await api.createLoreCategory(worldId, {
        name: categoryForm.value.name.trim(),
        description: categoryForm.value.description.trim() || undefined,
      });
      selectedCategoryId.value = created.id;
    }
    showCategoryModal.value = false;
    await loadCategories();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '儲存類別失敗';
  } finally {
    savingCategory.value = false;
  }
}

async function deleteCurrentCategory() {
  const c = selectedCategory.value;
  if (!c || !isDM.value) return;
  if (!confirm(`確定刪除類別「${c.name}」及其所有條目？`)) return;
  try {
    await api.deleteLoreCategory(c.id);
    selectedCategoryId.value = null;
    await loadCategories();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '刪除失敗';
  }
}

function openCreateEntry() {
  if (!selectedCategoryId.value) return;
  entryModalEditId.value = null;
  entryForm.value = { title: '', body: '', isRevealed: false };
  showEntryModal.value = true;
}

function openEditEntry(entry: LoreEntry) {
  entryModalEditId.value = entry.id;
  entryForm.value = {
    title: entry.title,
    body: entry.body,
    isRevealed: entry.isRevealed,
  };
  showEntryModal.value = true;
}

async function submitEntryModal() {
  const cid = selectedCategoryId.value;
  if (!cid) return;
  savingEntry.value = true;
  try {
    if (entryModalEditId.value) {
      await api.updateLoreEntry(entryModalEditId.value, {
        title: entryForm.value.title.trim(),
        body: entryForm.value.body,
        isRevealed: entryForm.value.isRevealed,
      });
    } else {
      await api.createLoreEntry(cid, {
        title: entryForm.value.title.trim(),
        body: entryForm.value.body,
        isRevealed: entryForm.value.isRevealed,
      });
    }
    showEntryModal.value = false;
    await loadCategories();
    selectedCategoryId.value = cid;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '儲存條目失敗';
  } finally {
    savingEntry.value = false;
  }
}

async function toggleEntryReveal(entry: LoreEntry) {
  try {
    await api.updateLoreEntry(entry.id, { isRevealed: !entry.isRevealed });
    await loadCategories();
  } catch (e) {
    error.value = e instanceof Error ? e.message : '更新失敗';
  }
}

async function deleteEntry(entry: LoreEntry) {
  if (!confirm(`確定刪除條目「${entry.title}」？`)) return;
  const cid = selectedCategoryId.value;
  try {
    await api.deleteLoreEntry(entry.id);
    await loadCategories();
    if (cid) selectedCategoryId.value = cid;
  } catch (e) {
    error.value = e instanceof Error ? e.message : '刪除失敗';
  }
}

onMounted(() => {
  loadCategories();
});
</script>

<style scoped>
.lore-wiki {
  min-height: 100vh;
  background: #f5f6f8;
}

.loading,
.error {
  text-align: center;
  padding: 3rem;
}

.error {
  color: #e74c3c;
}

.lore-layout {
  display: flex;
  max-width: 1400px;
  margin: 0 auto;
  min-height: 100vh;
}

.lore-sidebar {
  width: 300px;
  flex-shrink: 0;
  background: #fff;
  border-right: 1px solid #e0e0e0;
  padding: 1.25rem;
}

.sidebar-head {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.sidebar-head .btn {
  width: 100%;
}

.lore-sidebar h2 {
  font-size: 1.15rem;
  margin: 0 0 0.5rem 0;
  color: #2c3e50;
}

.sidebar-hint {
  font-size: 0.8rem;
  color: #888;
  margin: 0 0 0.75rem 0;
}

.empty-sidebar {
  color: #999;
  font-size: 0.9rem;
}

.category-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.category-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.65rem 0.75rem;
  border-radius: 6px;
  cursor: pointer;
  margin-bottom: 0.35rem;
  border: 1px solid transparent;
}

.category-list li:hover {
  background: #f0f4f2;
}

.category-list li.active {
  background: #e8f5ef;
  border-color: #42b983;
}

.cat-name {
  font-weight: 500;
  color: #2c3e50;
}

.cat-count {
  font-size: 0.75rem;
  color: #888;
  background: #eee;
  padding: 0.15rem 0.45rem;
  border-radius: 10px;
}

.lore-main {
  flex: 1;
  padding: 1.5rem 2rem;
  overflow-y: auto;
}

.empty-main,
.empty-entries {
  color: #888;
  padding: 2rem;
  text-align: center;
}

.main-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #ddd;
}

.main-header h1 {
  margin: 0 0 0.35rem 0;
  font-size: 1.5rem;
  color: #2c3e50;
}

.cat-desc {
  margin: 0;
  color: #666;
  max-width: 560px;
}

.main-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: flex-start;
}

.lore-entry-card {
  background: #fff;
  border-radius: 8px;
  padding: 1.25rem;
  margin-bottom: 1rem;
  border: 1px solid #e8e8e8;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.lore-entry-card.entry-hidden {
  border-left: 4px solid #bbb;
  opacity: 0.92;
}

.entry-card-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.entry-card-head h3 {
  margin: 0;
  font-size: 1.15rem;
  color: #2c3e50;
}

.entry-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
}

.btn-sm {
  padding: 0.35rem 0.65rem;
  font-size: 0.85rem;
}

.btn-reveal {
  background: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 0.35rem 0.6rem;
  cursor: pointer;
  font-size: 0.8rem;
}

.btn-reveal.is-revealed {
  border-color: #42b983;
  color: #2d8a5c;
}

.entry-body {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  color: #333;
  font-size: 0.95rem;
}

.entry-body.muted {
  color: #aaa;
  font-style: italic;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: #fff;
  border-radius: 8px;
  padding: 1.75rem;
  max-width: 480px;
  width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-wide {
  max-width: 640px;
}

.modal h2 {
  margin: 0 0 1rem 0;
  color: #2c3e50;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.35rem;
  font-weight: 500;
  color: #2c3e50;
}

.form-group input[type='text'],
.form-group textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.65rem;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 1rem;
}

.mono-textarea {
  font-family: ui-monospace, 'Cascadia Code', monospace;
  font-size: 0.88rem;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.25rem;
}

.btn {
  padding: 0.6rem 1.1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.95rem;
}

.btn-primary {
  background: #42b983;
  color: #fff;
}

.btn-secondary {
  background: #6c757d;
  color: #fff;
}

.btn-danger {
  background: #e74c3c;
  color: #fff;
}
</style>
