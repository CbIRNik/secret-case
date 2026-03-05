export default defineEventHandler(() => {
  return {
    providers: [
      { id: 'google', enabled: true, required: true },
      { id: 'github', enabled: true, required: true },
      { id: 'yandex', enabled: false, required: false },
      { id: 'telegram', enabled: false, required: false },
    ],
  };
});
