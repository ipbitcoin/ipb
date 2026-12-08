<template>
  <main
    class="grid min-h-dvh place-items-center bg-white px-6 text-center font-brand"
  >
    <div class="flex flex-col items-center gap-3">
      <p
        class="font-mono text-[11px] font-medium tracking-[0.14em] text-neutral-500 uppercase"
      >
        {{ error?.statusCode ?? 500 }}
      </p>
      <h1 class="text-xl font-semibold tracking-tight text-neutral-950">
        {{
          error?.statusCode === 404
            ? "Página não encontrada."
            : "Os links estão indisponíveis de momento."
        }}
      </h1>
      <a
        href="/"
        class="mt-2 rounded-full bg-neutral-950 px-4 py-2 text-sm font-medium text-white shadow-button-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {{ error?.statusCode === 404 ? "Ver os links" : "Tentar de novo" }}
      </a>
    </div>
  </main>
</template>

<script setup lang="ts">
import type { NuxtError } from "#app";

defineProps<{ error: NuxtError | null }>();

useSeoMeta({ robots: "noindex", title: "Instituto Português de Bitcoin" });
</script>
