<template>
  <div class="pt-10">
    <MempoolState
      kind="missing"
      :title="t('mp.notFound.title')"
      :text="t('mp.notFound.text')"
    >
      <MempoolLink
        to="/"
        class="mt-2 rounded-md bg-(--mp-raised) px-4 py-2 text-sm font-medium text-(--mp-text) transition-colors duration-150 hover:bg-[#2e3661]"
      >
        {{ t("mp.notFound.home") }}
      </MempoolLink>
    </MempoolState>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n();
</script>
