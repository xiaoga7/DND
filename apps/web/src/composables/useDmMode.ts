import { ref } from 'vue';

const isDmMode = ref(false);

export function useDmMode() {
  const toggleDmMode = () => {
    isDmMode.value = !isDmMode.value;
  };

  const setDmMode = (value: boolean) => {
    isDmMode.value = value;
  };

  return {
    isDmMode,
    toggleDmMode,
    setDmMode,
  };
}
