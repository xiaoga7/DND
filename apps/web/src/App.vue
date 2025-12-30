<template>
  <div class="app">
    <nav class="navbar">
      <div class="container">
        <router-link
          to="/worlds"
          class="logo"
        >
          DND App
        </router-link>
        <div class="nav-links">
          <router-link to="/worlds">
            Worlds
          </router-link>
          <button
            class="mode-toggle"
            :class="{ 'dm-active': isDmMode }"
            @click="toggleDmMode"
          >
            {{ isDmMode ? 'DM Mode' : 'Player Mode' }}
          </button>
        </div>
      </div>
    </nav>
    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { useDmMode } from './composables/useDmMode';

const { isDmMode, toggleDmMode } = useDmMode();
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell,
    sans-serif;
  background-color: #f5f5f5;
}

.app {
  min-height: 100vh;
}

.navbar {
  background-color: #2c3e50;
  color: white;
  padding: 1rem 0;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.navbar .container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 2rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.logo {
  font-size: 1.5rem;
  font-weight: bold;
  color: white;
  text-decoration: none;
}

.nav-links {
  display: flex;
  gap: 1.5rem;
  align-items: center;
}

.nav-links a {
  color: white;
  text-decoration: none;
  transition: opacity 0.2s;
}

.nav-links a:hover {
  opacity: 0.8;
}

.mode-toggle {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.5);
  color: white;
  padding: 0.25rem 0.75rem;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s;
}

.mode-toggle:hover {
  background: rgba(255, 255, 255, 0.1);
}

.mode-toggle.dm-active {
  background: #e74c3c;
  border-color: #e74c3c;
}

.main-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}
</style>
