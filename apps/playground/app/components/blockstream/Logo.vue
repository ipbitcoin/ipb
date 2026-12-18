<template>
  <!-- Blockstream's current logo, from its media kit. A trademark of
       Blockstream; the playground is not affiliated with it. -->
  <img
    :src="emblem ? '/blockstream/emblem.svg' : '/blockstream/logo-on-dark.svg'"
    alt="Blockstream"
    draggable="false"
    class="select-none"
  />
</template>

<script setup lang="ts">
withDefaults(defineProps<{ emblem?: boolean }>(), { emblem: false });
</script>
