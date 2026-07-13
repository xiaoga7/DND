<template>
  <div class="login-view">
    <div class="login-card">
      <div class="login-header">
        <h1>DND Assistant</h1>
        <p>{{ isRegister ? '建立您的冒險者帳號' : '歡迎回來，地下城主' }}</p>
      </div>

      <form @submit.prevent="handleAuth" class="login-form">
        <div class="form-group">
          <label for="username">用戶名</label>
          <input
            id="username"
            v-model="form.username"
            type="text"
            required
            placeholder="輸入用戶名"
          />
        </div>

        <div class="form-group">
          <label for="password">密碼</label>
          <input
            id="password"
            v-model="form.password"
            type="password"
            required
            placeholder="輸入密碼"
          />
        </div>

        <div v-if="isRegister" class="form-group">
          <label for="role">角色</label>
          <select id="role" v-model="form.role" class="role-select">
            <option value="PLAYER">冒險者 (Player)</option>
            <option value="DM">地下城主 (DM)</option>
          </select>
        </div>

        <div v-if="error" class="error-message">
          {{ error }}
        </div>

        <button type="submit" class="btn btn-primary btn-block" :disabled="loading">
          {{ loading ? '處理中...' : (isRegister ? '註冊' : '登錄') }}
        </button>
      </form>

      <div class="login-footer">
        <button @click="isRegister = !isRegister" class="btn-link">
          {{ isRegister ? '已有帳號？立即登錄' : '還沒有帳號？立即註冊' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../services/api';
import { setAuth } from '../composables/useAuth';

const router = useRouter();
const isRegister = ref(false);
const loading = ref(false);
const error = ref<string | null>(null);

const form = ref({
  username: '',
  password: '',
  role: 'PLAYER',
});

const handleAuth = async () => {
  loading.value = true;
  error.value = null;

  try {
    const response = isRegister.value
      ? await api.register(form.value)
      : await api.login({ username: form.value.username, password: form.value.password });

    setAuth(response.token, response.user);
    router.push(response.user.role === 'DM' ? '/worlds' : '/player/dashboard');
  } catch (err: any) {
    error.value = err.message || '認證失敗';
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.login-view {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80vh;
}

.login-card {
  background: white;
  padding: 2.5rem;
  border-radius: 16px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
}

.login-header {
  text-align: center;
  margin-bottom: 2rem;
}

.login-header h1 {
  font-size: 2rem;
  color: #2c3e50;
  margin-bottom: 0.5rem;
}

.login-header p {
  color: #666;
  font-size: 0.95rem;
}

.form-group {
  margin-bottom: 1.5rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  color: #2c3e50;
  font-weight: 500;
  font-size: 0.9rem;
}

.form-group input, .role-select {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 1rem;
  transition: border-color 0.2s;
}

.form-group input:focus, .role-select:focus {
  outline: none;
  border-color: #42b983;
}

.error-message {
  background: #fee2e2;
  color: #dc2626;
  padding: 0.75rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
  font-size: 0.9rem;
  text-align: center;
}

.btn-block {
  width: 100%;
  padding: 0.8rem;
  font-size: 1.1rem;
  font-weight: 600;
  border-radius: 8px;
  background: #42b983;
  color: white;
  border: none;
  cursor: pointer;
}

.btn-block:hover:not(:disabled) {
  background: #35a372;
}

.login-footer {
  margin-top: 1.5rem;
  text-align: center;
}

.btn-link {
  background: none;
  border: none;
  color: #6366f1;
  cursor: pointer;
  font-size: 0.9rem;
  text-decoration: underline;
}

.btn-link:hover {
  color: #4f46e5;
}
</style>
