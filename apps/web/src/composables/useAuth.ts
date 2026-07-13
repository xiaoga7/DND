import { computed, ref } from 'vue';

export type AuthUser = {
  id: string;
  username: string;
  role: 'DM' | 'PLAYER';
};

function readStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem('dnd_user');
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function readStoredToken(): string | null {
  return localStorage.getItem('dnd_token');
}

/** Shared reactive auth state (localStorage alone is not reactive). */
const token = ref<string | null>(readStoredToken());
const user = ref<AuthUser | null>(readStoredUser());

export function setAuth(newToken: string, newUser: AuthUser) {
  localStorage.setItem('dnd_token', newToken);
  localStorage.setItem('dnd_user', JSON.stringify(newUser));
  token.value = newToken;
  user.value = newUser;
}

export function clearAuth() {
  localStorage.removeItem('dnd_token');
  localStorage.removeItem('dnd_user');
  token.value = null;
  user.value = null;
}

export function useAuth() {
  const currentUser = computed(() => user.value);
  const userRole = computed(() => currentUser.value?.role ?? 'PLAYER');
  const isDM = computed(() => userRole.value === 'DM');
  const isPlayer = computed(() => userRole.value === 'PLAYER');
  const isAuthenticated = computed(() => !!token.value);

  return {
    currentUser,
    userRole,
    isDM,
    isPlayer,
    isAuthenticated,
    setAuth,
    clearAuth,
  };
}
