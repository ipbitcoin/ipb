<template>
  <component :is="mark" class="[stroke-width:1.75]" />
</template>

<script setup lang="ts">
import type { Component } from "vue";

import {
  IconBook,
  IconCalendar,
  IconDiscord,
  IconDocument,
  IconGitHub,
  IconGlobe,
  IconHeadphones,
  IconHeart,
  IconInstagram,
  IconLink,
  IconLinkedIn,
  IconMail,
  IconNostr,
  IconPlay,
  IconSpotify,
  IconSubstack,
  IconTelegram,
  IconTikTok,
  IconWhatsApp,
  IconX,
  IconYouTube,
} from "#components";

const props = defineProps<{ name?: string | null }>();

// Keyed by LINK_ICONS in @ipb/backend/lib.
const MARKS: Record<string, Component> = {
  book: IconBook,
  calendar: IconCalendar,
  discord: IconDiscord,
  document: IconDocument,
  email: IconMail,
  github: IconGitHub,
  heart: IconHeart,
  instagram: IconInstagram,
  link: IconLink,
  linkedin: IconLinkedIn,
  nostr: IconNostr,
  podcast: IconHeadphones,
  spotify: IconSpotify,
  substack: IconSubstack,
  telegram: IconTelegram,
  tiktok: IconTikTok,
  video: IconPlay,
  website: IconGlobe,
  whatsapp: IconWhatsApp,
  x: IconX,
  youtube: IconYouTube,
};

const mark = computed(() => (props.name && MARKS[props.name]) || IconLink);
</script>
