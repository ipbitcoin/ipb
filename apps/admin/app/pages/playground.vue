<template>
  <div class="flex flex-col gap-8">
    <header class="flex flex-wrap items-end gap-x-4 gap-y-3">
      <div class="flex flex-col gap-1">
        <h1 class="text-3xl font-light">Playground</h1>
        <a
          :href="playgroundUrl"
          target="_blank"
          rel="noopener"
          class="focus-ring group/site flex w-fit items-center gap-1 rounded text-sm text-neutral-500 transition-colors duration-150 hover:text-neutral-900"
        >
          {{ hostOf(playgroundUrl) }}
          <IconArrow
            class="size-3.5 -rotate-45 transition-[translate] duration-150 ease-out group-hover/site:translate-x-px group-hover/site:-translate-y-px"
          />
        </a>
      </div>
      <div v-if="chain" class="ml-auto flex flex-wrap items-center gap-2">
        <UiButton
          size="sm"
          variant="outline"
          :loading="busy === 'mine'"
          :disabled="busy !== null"
          @click="run('mine')"
        >
          Minerar bloco
        </UiButton>
        <UiButton
          size="sm"
          variant="outline"
          :loading="busy === 'pause' || busy === 'resume'"
          :disabled="busy !== null"
          @click="run(chain.paused ? 'resume' : 'pause')"
        >
          {{ chain.paused ? "Retomar mineração" : "Pausar mineração" }}
        </UiButton>
        <UiButton
          size="sm"
          variant="danger"
          :loading="busy === 'reset'"
          :disabled="busy !== null"
          @click="reset"
        >
          Reiniciar cadeia
        </UiButton>
      </div>
    </header>

    <p
      v-if="loadError"
      class="rounded-2xl bg-white p-4 text-sm text-neutral-600 shadow-border"
    >
      {{ fetchErrorMessage(loadError) ?? "Não foi possível ler o playground." }}
    </p>

    <template v-else>
      <div class="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <template v-if="chain">
          <div
            v-for="stat in stats"
            :key="stat.label"
            class="flex flex-col gap-1 rounded-2xl bg-white p-4 shadow-border"
          >
            <div class="text-2xl font-light tabular-nums">{{ stat.value }}</div>
            <div class="text-sm text-neutral-500">{{ stat.label }}</div>
            <div v-if="stat.hint" class="text-xs text-neutral-400 tabular-nums">
              {{ stat.hint }}
            </div>
          </div>
        </template>
        <template v-else>
          <div
            v-for="n in 6"
            :key="n"
            class="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-border"
          >
            <div class="h-7 w-16 animate-pulse rounded bg-neutral-100" />
            <div class="h-3 w-24 animate-pulse rounded bg-neutral-100" />
          </div>
        </template>
      </div>

      <form v-if="draft" class="flex flex-col gap-6" @submit.prevent="save">
        <section
          v-for="group in GROUPS"
          :key="group.title"
          class="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-border"
          :aria-labelledby="`group-${group.key}`"
        >
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 :id="`group-${group.key}`" class="text-xl font-light">
                {{ group.title }}
              </h2>
              <p class="text-sm text-neutral-500">{{ group.description }}</p>
            </div>
            <label
              v-if="group.toggle"
              class="flex cursor-pointer items-center gap-2 text-sm font-medium"
            >
              <input
                v-model="draft[group.toggle]"
                type="checkbox"
                class="size-4 accent-neutral-900"
              />
              {{ group.toggleLabel }}
            </label>
          </div>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AdminField
              v-for="field in group.fields"
              :key="field.key"
              :label="field.label"
              :hint="field.unit"
              :html-for="`setting-${field.key}`"
            >
              <input
                :id="`setting-${field.key}`"
                v-model.number="draft[field.key]"
                type="number"
                inputmode="numeric"
                step="1"
                :min="SETTING_LIMITS[field.key].min"
                :max="SETTING_LIMITS[field.key].max"
                class="field-input tabular-nums"
              />
            </AdminField>
          </div>
        </section>

        <div class="sticky bottom-4 flex items-center justify-end gap-3">
          <span
            v-if="changedKeys.length > 0"
            class="text-sm text-neutral-500 tabular-nums"
          >
            {{ changedKeys.length }}
            {{ changedKeys.length === 1 ? "alteração" : "alterações" }}
          </span>
          <UiButton
            type="button"
            variant="outline"
            :disabled="changedKeys.length === 0 || saving"
            @click="discard"
          >
            Descartar
          </UiButton>
          <UiButton
            type="submit"
            :loading="saving"
            :disabled="changedKeys.length === 0"
            >Guardar</UiButton
          >
        </div>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { api } from "@ipb/playground-backend/api";
import { SETTING_LIMITS } from "@ipb/playground-backend/shared/limits";
import type { NumericSetting } from "@ipb/playground-backend/shared/limits";
import type { FunctionReturnType } from "convex/server";
import { toast } from "vue-sonner";

type Overview = FunctionReturnType<typeof api.admin.overview>;
type Settings = Overview["settings"];
type Action = "mine" | "pause" | "resume" | "reset";

interface Group {
  key: string;
  title: string;
  description: string;
  toggle?: "bankFrozen" | "faucetEnabled" | "trafficEnabled";
  toggleLabel?: string;
  fields: { key: NumericSetting; label: string; unit?: string }[];
}

const GROUPS: Group[] = [
  {
    description:
      "Intervalo aleatório (exponencial) entre blocos e tamanho máximo.",
    fields: [
      { key: "meanIntervalSec", label: "Intervalo médio", unit: "s" },
      { key: "minIntervalSec", label: "Intervalo mínimo", unit: "s" },
      { key: "maxBlockVsize", label: "Tamanho máximo", unit: "vB" },
      { key: "maxBlockTxs", label: "Transações por bloco" },
    ],
    key: "blocks",
    title: "Blocos",
  },
  {
    description:
      "Mineração no navegador: cada partilha aceite aproxima o próximo bloco.",
    fields: [
      { key: "shareBits", label: "Dificuldade da partilha", unit: "bits" },
      { key: "shareBonusSec", label: "Bónus por partilha", unit: "s" },
      {
        key: "maxSharesPerRound",
        label: "Partilhas por endereço",
        unit: "por bloco",
      },
      { key: "faucetCutPct", label: "Parte da faucet", unit: "%" },
    ],
    key: "mining",
    title: "Mineração",
  },
  {
    description:
      "Moedas grátis, protegidas por prova de trabalho e intervalos.",
    fields: [
      { key: "faucetAmount", label: "Montante", unit: "sats" },
      {
        key: "faucetAddressCooldownSec",
        label: "Intervalo por endereço",
        unit: "s",
      },
      {
        key: "faucetDeviceCooldownSec",
        label: "Intervalo por dispositivo",
        unit: "s",
      },
      { key: "faucetBits", label: "Prova de trabalho", unit: "bits" },
      { key: "faucetHourlyCap", label: "Limite por hora", unit: "pedidos" },
    ],
    key: "faucet",
    title: "Faucet",
    toggle: "faucetEnabled",
    toggleLabel: "Ativa",
  },
  {
    description:
      "Transações de bots para encher a mempool e criar um mercado de taxas.",
    fields: [
      { key: "trafficTxPerMin", label: "Transações", unit: "por minuto" },
      { key: "trafficMinFeeRate", label: "Taxa mínima", unit: "sat/vB" },
      { key: "trafficMaxFeeRate", label: "Taxa máxima", unit: "sat/vB" },
      {
        key: "trafficMempoolCap",
        label: "Parar acima de",
        unit: "txs na mempool",
      },
    ],
    key: "traffic",
    title: "Tráfego sintético",
    toggle: "trafficEnabled",
    toggleLabel: "Ativo",
  },
  {
    description:
      "O banco a brincar. Congelar os levantamentos mostra o que é ter bitcoin à guarda de outros.",
    fields: [
      { key: "bankTopUpLimit", label: "Euros a brincar", unit: "€ por dia" },
    ],
    key: "bank",
    title: "Bevolut",
    toggle: "bankFrozen",
    toggleLabel: "Congelar levantamentos",
  },
];

const config = useRuntimeConfig();
const playgroundUrl = String(config.public.PLAYGROUND_URL);
const { confirm } = useConfirm();

const {
  data,
  error: loadError,
  refresh,
} = useFetch<Overview>("/api/playground/overview");
const chain = computed(() => data.value?.chain ?? null);

// The chain moves on its own: read it again every few seconds.
const timer = setInterval(() => {
  if (!document.hidden) {
    void refresh();
  }
}, 5000);
onBeforeUnmount(() => clearInterval(timer));

const now = ref(Date.now());
const clock = setInterval(() => {
  now.value = Date.now();
}, 1000);
onBeforeUnmount(() => clearInterval(clock));

function btc(sats: number): string {
  return (sats / 100_000_000).toLocaleString("pt-PT", {
    maximumFractionDigits: 4,
  });
}

function countdown(until: number): string {
  const total = Math.max(0, Math.round((until - now.value) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

const stats = computed(() => {
  const value = chain.value;
  if (!value) {
    return [];
  }
  return [
    {
      hint: `partilhas na ronda: ${value.roundShares}`,
      label: "Altura",
      value: value.tipHeight.toLocaleString("pt-PT"),
    },
    {
      hint: value.trafficRunning ? "tráfego sintético ativo" : "",
      label: "Próximo bloco",
      value: value.paused ? "Em pausa" : countdown(value.nextBlockAt),
    },
    {
      hint: `${value.mempool.vsize.toLocaleString("pt-PT")} vB`,
      label: "Mempool",
      value: `${value.mempool.count} txs`,
    },
    {
      hint: `${value.txsToday} transações`,
      label: "Blocos (24 h)",
      value: String(value.blocksToday),
    },
    {
      hint: `${btc(value.faucet.immature)} a maturar`,
      label: "Faucet (BTC)",
      value: btc(value.faucet.spendable),
    },
    {
      hint: `${btc(value.bot.immature)} a maturar`,
      label: "Bots (BTC)",
      value: btc(value.bot.spendable),
    },
  ];
});

const busy = ref<Action | null>(null);

async function run(action: Action) {
  busy.value = action;
  try {
    await $fetch("/api/playground/action", {
      body: { action },
      method: "POST",
    });
    await refresh();
  } catch (error) {
    toast.error(fetchErrorMessage(error) ?? "A ação falhou.");
  } finally {
    busy.value = null;
  }
}

async function reset() {
  const confirmed = await confirm({
    confirmLabel: "Reiniciar",
    danger: true,
    description:
      "Apaga todos os blocos, transações e moedas e começa uma cadeia nova. As carteiras dos utilizadores ficam com saldo zero. As definições mantêm-se.",
    title: "Reiniciar a cadeia do playground?",
    typed: "reiniciar",
  });
  if (confirmed) {
    await run("reset");
  }
}

/** The server's settings when the form last caught up, and the form. */
const base = ref<Settings | null>(null);
const draft = ref<Settings | null>(null);
const saving = ref(false);

/** Only what this admin edited, so a save never reverts another's change. */
const changedKeys = computed(() => {
  const start = base.value;
  const edited = draft.value;
  if (!start || !edited) {
    return [];
  }
  return Object.keys(start).filter(
    (key) => Reflect.get(start, key) !== Reflect.get(edited, key)
  );
});

// Fields left alone follow the server; edited ones keep the admin's value.
watch(
  () => data.value?.settings,
  (settings) => {
    if (!settings) {
      return;
    }
    const edited = draft.value;
    const next = { ...settings };
    if (edited) {
      for (const key of changedKeys.value) {
        Reflect.set(next, key, Reflect.get(edited, key));
      }
    }
    base.value = { ...settings };
    draft.value = next;
  },
  { immediate: true }
);

function discard() {
  if (data.value) {
    base.value = { ...data.value.settings };
    draft.value = { ...data.value.settings };
  }
}

async function save() {
  const edited = draft.value;
  if (!edited) {
    return;
  }
  const patch = Object.fromEntries(
    changedKeys.value.map((key) => [key, Reflect.get(edited, key)])
  );
  saving.value = true;
  try {
    await $fetch("/api/playground/settings", {
      body: { patch },
      method: "PUT",
    });
    await refresh();
    toast.success("Definições guardadas.");
  } catch (error) {
    toast.error(fetchErrorMessage(error) ?? "Não foi possível guardar.");
  } finally {
    saving.value = false;
  }
}
</script>
