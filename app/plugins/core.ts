import { CoreRegistry } from "~~/core/registry";

export default defineNuxtPlugin(() => {
  return {
    provide: {
      core: CoreRegistry,
    },
  };
});
