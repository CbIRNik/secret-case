import type { ICoreRegistry } from '../contract';

declare module '#app' {
  interface NuxtApp {
    $core: ICoreRegistry;
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $core: ICoreRegistry;
  }
}

export {};
