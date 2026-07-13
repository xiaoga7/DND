import { ref } from 'vue';

const isDMmode = ref(false);

export function useDMmode() {
  const toggleDMmode = () => {
    isDMmode.value = !isDMmode.value;
  };

  const setDMmode = (value: boolean) => {
    isDMmode.value = value;
  };

  return {
    isDMmode,
    toggleDMmode,
    setDMmode,
  };
}
