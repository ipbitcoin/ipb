<template>
  <div
    ref="root"
    lang="en"
    class="relative h-[170px] w-[320px] overflow-hidden bg-black select-none"
    :class="flipped && 'rotate-180'"
    :style="{ filter: `brightness(${light})` }"
  >
    <!-- Screen off: nothing at all. -->
    <template v-if="view.kind === 'off'" />

    <div
      v-else-if="view.kind === 'splash'"
      class="grid size-full place-items-center"
    >
      <img
        src="/jade/splash.png"
        alt="Blockstream Jade"
        width="198"
        height="62"
        class="[image-rendering:pixelated]"
        draggable="false"
      />
    </div>

    <!-- Home: status bar, two tiles of the carousel, status line. -->
    <div v-else-if="view.kind === 'home'" class="flex size-full flex-col">
      <div class="flex h-[44px] px-[2px]">
        <div class="flex w-[190px] items-center">
          <img
            src="/jade/statusbar_large.png"
            alt=""
            width="134"
            height="42"
            class="[image-rendering:pixelated]"
            draggable="false"
          />
        </div>
        <div class="flex flex-1 flex-col">
          <div class="flex h-[22px] items-center pr-[4px] pl-[2px]">
            <span class="flex w-[36px] justify-center">
              <JadeGlyph v-if="usb" set="s16" char="C" label="USB connected" />
            </span>
            <span class="flex w-[36px] justify-center">
              <JadeGlyph
                set="s16"
                :char="ble ? 'Q' : 'E'"
                :color="ble ? '#ffffff' : '#7b7d7b'"
                :label="ble ? 'Bluetooth connected' : 'Bluetooth'"
              />
            </span>
            <span class="flex flex-1 justify-end">
              <JadeGlyph set="s32" char="4" label="Battery 80%" />
            </span>
          </div>
          <div class="flex h-[22px] items-center justify-end pr-[2px]">
            <JadeText :text="view.name" font="title" />
          </div>
        </div>
      </div>
      <div class="flex h-[94px] py-[8px]">
        <div
          class="flex w-[208px] flex-col border-r-4 border-black pl-[8px]"
          :style="{ backgroundColor: highlight }"
        >
          <div class="flex h-[43px] items-center">
            <JadeGlyph set="s24" :char="view.tiles[0].icon" />
          </div>
          <JadeText :text="view.tiles[0].label" font="big" />
        </div>
        <div
          class="flex w-[112px] flex-col overflow-hidden border-l-6 border-black bg-[#4a494a] pl-[8px]"
        >
          <div class="flex h-[43px] items-center">
            <JadeGlyph set="s24" :char="view.tiles[1].icon" />
          </div>
          <JadeText :text="view.tiles[1].label" font="big" />
        </div>
      </div>
      <div class="flex h-[32px] items-center">
        <span class="flex w-[29px] justify-start pl-[2px]">
          <JadeGlyph
            set="s16"
            :char="view.light === 'clock' ? 'N' : 'J'"
            :color="lightColour"
          />
        </span>
        <span class="flex w-[141px]">
          <JadeText :text="view.status" font="title" />
        </span>
        <span class="flex flex-1 justify-end pr-[2px]">
          <JadeText :text="view.footer" font="title" />
        </span>
      </div>
    </div>

    <!-- Every screen with a title bar. -->
    <div v-else class="flex size-full flex-col">
      <div v-if="header" class="flex h-[34px] shrink-0">
        <JadeKey
          v-if="header.left || header.right"
          class="w-[48px]"
          :borders="header.left ? 'trbl' : ''"
          :highlight="highlight"
          :selected="header.left !== null && is(header.left.id)"
        >
          <JadeHeaderButton v-if="header.left" :button="header.left" />
        </JadeKey>
        <div class="flex min-w-0 flex-1 items-center justify-center">
          <JadeText :text="header.title" font="title" />
        </div>
        <JadeKey
          v-if="header.left || header.right"
          class="w-[48px]"
          :borders="header.right ? 'trbl' : ''"
          :highlight="highlight"
          :selected="header.right !== null && is(header.right.id)"
        >
          <JadeHeaderButton v-if="header.right" :button="header.right" />
        </JadeKey>
      </div>

      <!-- Menu: up to four rows with thin separators. -->
      <div
        v-if="view.kind === 'menu'"
        class="flex flex-col"
        :class="view.items.length <= 2 && 'pt-[12px]'"
        :style="{ height: `${menuHeight(view.items.length)}px` }"
      >
        <JadeKey
          v-for="(item, index) in view.items"
          :key="item.id"
          class="flex-1"
          :borders="index === 0 ? 'tb' : 'b'"
          :highlight="highlight"
          :selected="is(item.id)"
        >
          <JadeScroll
            :text="item.label"
            :width="310"
            :active="is(item.id)"
            class="flex justify-center"
          />
        </JadeKey>
      </div>

      <!-- Message lines and footer buttons. -->
      <template v-else-if="view.kind === 'message'">
        <div class="flex flex-1 flex-col items-center justify-center">
          <div
            v-for="(line, index) in messageLines(view.lines)"
            :key="index"
            class="flex h-[22px] items-center justify-center"
          >
            <JadeText :text="line" />
          </div>
        </div>
        <div v-if="view.footer.length" class="flex h-[42px] shrink-0">
          <JadeKey
            v-for="(button, index) in view.footer"
            :key="button.id"
            class="flex-1"
            :borders="footerBorders(index, view.footer.length)"
            :highlight="highlight"
            :selected="is(button.id)"
          >
            <JadeText :text="button.label" />
          </JadeKey>
        </div>
      </template>

      <!-- Carousel: ◀ value ▶ on a highlight bar. -->
      <div v-else-if="view.kind === 'carousel'" class="flex flex-1 flex-col">
        <div
          class="flex items-center justify-center"
          :class="view.label ? 'h-[54px]' : 'h-[34px]'"
        >
          <JadeText v-if="view.label" :text="view.label" />
        </div>
        <div
          class="flex h-[47px] items-center"
          :style="{ backgroundColor: highlight }"
        >
          <span class="flex w-[32px] justify-center"
            ><JadeGlyph set="s16" char="H"
          /></span>
          <span class="flex flex-1 justify-center">
            <JadeText
              :text="view.value"
              :font="view.value === '|' || view.big ? 'big' : 'body'"
            />
          </span>
          <span class="flex w-[32px] justify-center"
            ><JadeGlyph set="s16" char="I"
          /></span>
        </div>
      </div>

      <!-- Digit entry: six cells, ▲ value ▼ in the current one. -->
      <div v-else-if="view.kind === 'digits'" class="flex flex-1 flex-col">
        <div
          class="flex items-center justify-center"
          :class="view.message ? 'h-[34px]' : 'h-[13px]'"
        >
          <JadeText v-if="view.message" :text="view.message" />
        </div>
        <div class="flex justify-center pt-[12px] pb-[20px]">
          <div
            v-for="(cell, index) in view.cells"
            :key="index"
            class="flex h-[70px] w-[35px] flex-col items-center"
            :style="{
              backgroundColor: cell.state === 'selected' ? highlight : '#000',
              border: `2px solid ${cell.state === 'empty' ? '#c6c3c6' : highlight}`,
            }"
          >
            <span class="flex h-[16px] items-center">
              <JadeGlyph v-if="cell.state === 'selected'" set="s16" char="K" />
            </span>
            <span class="flex flex-1 items-center">
              <JadeText v-if="cell.value === '⌫'" text="|" font="big" />
              <JadeText v-else-if="cell.value === '✓'" text="~" font="big" />
              <JadeText v-else :text="cell.value" font="big" />
            </span>
            <span class="flex h-[16px] items-center">
              <JadeGlyph v-if="cell.state === 'selected'" set="s16" char="L" />
            </span>
          </div>
        </div>
      </div>

      <!-- Recovery phrase: four numbered words. -->
      <div
        v-else-if="view.kind === 'phrase'"
        class="flex flex-1 flex-col justify-around pt-[4px] pr-[12px] pb-[14px] pl-[32px]"
      >
        <div v-for="row in view.rows" :key="row" class="whitespace-pre">
          <JadeText :text="row" />
        </div>
      </div>

      <!-- Backup check: the group of three, the asked word on a bar. -->
      <div v-else-if="view.kind === 'confirmWord'" class="flex flex-1 flex-col">
        <div
          v-for="(row, index) in view.rows"
          :key="index"
          class="flex items-center"
          :class="row ? 'h-[41px]' : 'h-[54px]'"
          :style="row ? undefined : { backgroundColor: highlight }"
        >
          <template v-if="row">
            <span class="flex w-[96px] justify-end pr-[10px]">
              <JadeText :text="String(row.index)" />
            </span>
            <span class="flex w-[128px] justify-center">
              <JadeText :text="row.word" />
            </span>
          </template>
          <template v-else>
            <span class="flex w-[32px] justify-center"
              ><JadeGlyph set="s16" char="H"
            /></span>
            <span class="flex flex-1 justify-center"
              ><JadeText :text="view.candidate"
            /></span>
            <span class="flex w-[32px] justify-center"
              ><JadeGlyph set="s16" char="I"
            /></span>
          </template>
        </div>
      </div>

      <!-- Keyboards: letters (word entry) or four pages (passphrase). -->
      <div v-else-if="view.kind === 'keyboard'" class="flex flex-1 flex-col">
        <div class="flex h-[34px] items-center justify-center">
          <JadeText :text="view.typed" font="title" />
        </div>
        <div
          v-for="(row, rowIndex) in view.rows"
          :key="rowIndex"
          class="flex h-[34px]"
          :style="{
            paddingLeft: `${keyOffset(row.length, rowIndex, view.wide)}px`,
          }"
        >
          <div
            v-for="key in row"
            :key="key.id"
            class="m-[2px] flex w-[28px] items-center justify-center"
            :style="{
              backgroundColor: is(key.id) ? highlight : '#000',
              border: key.active
                ? '1px solid #18189c'
                : '1px solid transparent',
            }"
          >
            <JadeText v-if="key.id === 'erase'" text="|" font="big" />
            <JadeGlyph v-else-if="key.id === 'page'" set="s16" char=">" />
            <JadeGlyph v-else-if="key.id === 'done'" set="tick" char="S" />
            <JadeText
              v-else
              :text="key.label"
              font="title"
              :color="key.active ? '#ffffff' : '#7b7d7b'"
            />
          </div>
        </div>
      </div>

      <!-- An output to confirm before signing. -->
      <div
        v-else-if="view.kind === 'output'"
        class="flex flex-col"
        :class="!view.verified && 'pt-[12px]'"
        :style="{ height: `${view.verified ? 136 : 100}px` }"
      >
        <JadeKey
          class="flex-1"
          borders="tb"
          :highlight="highlight"
          :selected="is('to')"
        >
          <span class="flex w-[64px] justify-end"
            ><JadeText text="To: "
          /></span>
          <JadeScroll :text="view.to" :width="252" :active="is('to')" />
        </JadeKey>
        <JadeKey
          class="flex-1"
          borders="b"
          :highlight="highlight"
          :selected="is('amount')"
        >
          <span class="flex w-[208px] justify-center"
            ><JadeText :text="view.amount"
          /></span>
          <span class="flex w-[112px] justify-center"
            ><JadeText text="BTC"
          /></span>
        </JadeKey>
        <template v-if="view.verified">
          <div class="flex flex-1 items-center justify-center">
            <JadeText text="Verified wallet output" />
          </div>
          <div class="flex-1" />
        </template>
      </div>

      <!-- The fee, and the final tick. -->
      <div
        v-else-if="view.kind === 'fee'"
        class="flex flex-col pt-[12px]"
        style="height: 100px"
      >
        <JadeKey
          class="flex-1"
          borders="tb"
          :highlight="highlight"
          :selected="is('fee')"
        >
          <span class="flex w-[57px] justify-center"
            ><JadeText text="Fee:"
          /></span>
          <span class="flex w-[192px] justify-center"
            ><JadeText :text="view.fee"
          /></span>
          <span class="flex w-[71px] justify-center"
            ><JadeText text="BTC"
          /></span>
        </JadeKey>
        <div class="flex flex-1 items-center justify-center">
          <JadeText v-if="view.warning" :text="view.warning" />
        </div>
      </div>

      <!-- An address in four-character cells, four to a row. -->
      <div
        v-else-if="view.kind === 'address'"
        class="grid grid-cols-4 content-start pt-[4px] pl-[4px]"
      >
        <span
          v-for="(chunk, index) in view.chunks"
          :key="index"
          class="h-[22px]"
        >
          <JadeText :text="chunk" />
        </span>
      </div>

      <!-- A single value, top left. -->
      <div
        v-else-if="view.kind === 'value'"
        class="flex flex-col pt-[24px] pl-[4px]"
      >
        <div
          v-for="(line, index) in wrapText(view.value, 'body', 312)"
          :key="index"
        >
          <JadeText :text="line" />
        </div>
      </div>

      <!-- Searching the wallet's addresses for a scanned one. -->
      <div v-else-if="view.kind === 'search'" class="flex flex-1 flex-col">
        <div class="flex h-[34px] items-center px-[16px] py-[4px]">
          <div class="size-full border-2 border-white">
            <div
              class="h-full"
              :style="{
                backgroundColor: highlight,
                width: `${view.progress * 100}%`,
              }"
            />
          </div>
        </div>
        <div class="flex h-[34px] items-center gap-[8px] pl-[8px]">
          <JadeText text="Checking Index:" />
          <JadeText :text="String(view.index)" />
        </div>
        <div class="flex h-[34px] items-center gap-[8px] pl-[8px]">
          <JadeText text="Root:" />
          <JadeText :text="view.root" />
        </div>
        <div class="flex h-[34px]">
          <JadeKey
            class="flex-1"
            borders="tr"
            :highlight="highlight"
            :selected="is('skip')"
          >
            <JadeText text="Skip" />
          </JadeKey>
          <JadeKey
            class="flex-1"
            borders="tl"
            :highlight="highlight"
            :selected="is('edit')"
          >
            <JadeText text="Edit Root" />
          </JadeKey>
        </div>
      </div>
    </div>

    <!-- Screens split into a text side and a QR side. -->
    <div v-if="view.kind === 'qr'" class="absolute inset-0 flex bg-black">
      <div class="flex w-[140px] flex-col">
        <div class="flex h-[34px]">
          <JadeKey
            class="w-[48px]"
            borders="trbl"
            :highlight="highlight"
            :selected="is(view.exit.id)"
          >
            <JadeHeaderButton :button="view.exit" />
          </JadeKey>
          <div class="flex-1" />
          <JadeKey
            class="w-[48px]"
            borders="trbl"
            :highlight="highlight"
            :selected="is('brightness')"
          >
            <JadeGlyph set="s16" char="P" />
          </JadeKey>
        </div>
        <template v-if="view.xpub">
          <div class="flex h-[51px] items-center pl-[4px]">
            <JadeText :text="view.xpub.wallet" />
          </div>
          <div class="flex h-[42px] items-start pl-[4px]">
            <JadeText :text="view.xpub.path" font="small" />
          </div>
        </template>
        <div v-else class="flex h-[95px] flex-col items-center justify-center">
          <div
            v-for="line in view.lines"
            :key="line"
            class="flex h-[22px] items-center"
          >
            <JadeText :text="line" />
          </div>
        </div>
        <JadeKey
          class="flex-1"
          borders="t"
          :highlight="highlight"
          :selected="is('options')"
        >
          <JadeText text="Options" />
        </JadeKey>
      </div>
      <div
        class="grid flex-1 place-items-center"
        :style="{ backgroundColor: qrBackground }"
      >
        <JadeAnimatedQr
          :key="view.parts.join('|') + view.interval"
          :parts="view.parts"
          :interval="view.interval"
          :label="view.label"
        />
      </div>
    </div>

    <div v-if="view.kind === 'qrSide'" class="absolute inset-0 flex bg-black">
      <div class="flex w-[179px] flex-col">
        <div class="flex h-[34px]">
          <JadeKey
            class="w-[48px]"
            borders="trbl"
            :highlight="highlight"
            :selected="is('back')"
          >
            <JadeGlyph set="s16" char="=" label="Back" />
          </JadeKey>
          <div class="flex-1" />
          <JadeKey
            class="w-[48px]"
            borders="trbl"
            :highlight="highlight"
            :selected="is('brightness')"
          >
            <JadeGlyph set="s16" char="P" label="QR brightness" />
          </JadeKey>
        </div>
        <div
          class="flex flex-1 flex-col"
          :class="
            view.footer ? 'items-center justify-center' : 'pt-[12px] pl-[12px]'
          "
        >
          <div
            v-for="line in sideLines(view)"
            :key="line"
            class="flex h-[22px] items-center"
          >
            <JadeText :text="line" />
          </div>
        </div>
        <JadeKey
          v-if="view.footer"
          class="h-[42px]"
          borders="t"
          :highlight="highlight"
          :selected="is(view.footer.id)"
        >
          <JadeText :text="view.footer.label" />
        </JadeKey>
      </div>
      <div
        class="grid flex-1 place-items-center"
        :style="{ backgroundColor: qrBackground }"
      >
        <JadeQr :text="view.url" :max="130" :label="view.url" />
      </div>
    </div>

    <!-- SeedQR drawing: the whole code, or one magnified tile. -->
    <div v-if="view.kind === 'seedQr'" class="absolute inset-0 flex bg-black">
      <div class="flex w-[144px] flex-col">
        <div class="flex h-[34px]">
          <JadeKey
            class="w-[48px]"
            borders="trbl"
            :highlight="highlight"
            :selected="is('back')"
          >
            <JadeGlyph set="s16" char="=" label="Back" />
          </JadeKey>
          <div class="flex-1" />
          <JadeKey
            v-if="view.next"
            class="w-[48px]"
            borders="trbl"
            :highlight="highlight"
            :selected="is('next')"
          >
            <JadeGlyph set="s16" char=">" label="Next" />
          </JadeKey>
        </div>
        <div v-if="view.tile" class="flex h-[30px] items-center justify-center">
          <JadeText :text="view.tile" />
        </div>
        <div class="flex flex-1 flex-col items-center justify-center">
          <div
            v-for="line in view.lines"
            :key="line"
            class="flex h-[22px] items-center"
          >
            <JadeText :text="line" />
          </div>
        </div>
        <JadeKey
          v-if="view.footer"
          class="h-[42px]"
          borders="t"
          :highlight="highlight"
          :selected="is(view.footer.id)"
        >
          <JadeText :text="view.footer.label" />
        </JadeKey>
      </div>
      <div class="grid flex-1 place-items-center bg-[#4a494a]">
        <div v-if="view.tile" class="bg-white p-[2px]">
          <svg
            :width="tileSize(view.modules)"
            :height="tileSize(view.modules)"
            :viewBox="`0 0 ${view.modules.length} ${view.modules.length}`"
            shape-rendering="crispEdges"
            role="img"
            :aria-label="view.tile"
          >
            <template v-for="(line, y) in view.modules" :key="y">
              <rect
                v-for="(dark, x) in line"
                :key="x"
                :x="x"
                :y="y"
                width="1"
                height="1"
                :fill="dark ? '#000' : '#fff'"
                stroke="#7b7d7b"
                stroke-width="0.04"
              />
            </template>
          </svg>
        </div>
        <div v-else class="bg-white p-[4px]">
          <JadeQr :modules="view.modules" :max="150" label="CompactSeedQR" />
        </div>
      </div>
    </div>

    <!-- The camera: what it sees, a guide, a label and progress. -->
    <div v-if="view.kind === 'camera'" class="absolute inset-0 bg-black">
      <div
        class="absolute inset-y-0 left-[48px] w-[224px] overflow-hidden bg-[#3b3b3b]"
      >
        <div
          v-if="aimed"
          class="absolute inset-0 grid place-items-center [filter:grayscale(1)_contrast(0.8)_brightness(0.95)]"
        >
          <div class="bg-[#d8d8d8] p-[8px]">
            <JadeAnimatedQr
              :key="aimed.id"
              :parts="aimed.parts"
              :max="128"
              :interval="140"
              :label="aimed.label"
            />
          </div>
        </div>
      </div>
      <!-- Corner guides around the central square. -->
      <span class="absolute top-[5px] left-[80px] h-[2px] w-[30px] bg-white" />
      <span class="absolute top-[5px] left-[80px] h-[30px] w-[2px] bg-white" />
      <span class="absolute top-[5px] left-[210px] h-[2px] w-[30px] bg-white" />
      <span class="absolute top-[5px] left-[238px] h-[30px] w-[2px] bg-white" />
      <span
        class="absolute top-[163px] left-[80px] h-[2px] w-[30px] bg-white"
      />
      <span
        class="absolute top-[135px] left-[80px] h-[30px] w-[2px] bg-white"
      />
      <span
        class="absolute top-[163px] left-[210px] h-[2px] w-[30px] bg-white"
      />
      <span
        class="absolute top-[135px] left-[238px] h-[30px] w-[2px] bg-white"
      />
      <div class="absolute inset-x-0 top-0 flex h-[34px]">
        <JadeKey
          class="w-[48px]"
          borders="trbl"
          :highlight="highlight"
          :selected="is('back')"
        >
          <JadeGlyph set="s16" char="=" label="Back" />
        </JadeKey>
        <div class="flex-1" />
        <JadeKey
          v-if="view.help"
          class="w-[48px]"
          borders="trbl"
          :highlight="highlight"
          :selected="is('help')"
        >
          <JadeText text="?" font="title" />
        </JadeKey>
      </div>
      <div
        class="absolute inset-x-0 top-[34px] flex h-[102px] items-center justify-center"
      >
        <JadeText v-if="view.label" :text="view.label" />
      </div>
      <div
        class="absolute inset-x-0 bottom-0 h-[34px] px-[12px] pt-[12px] pb-[4px]"
      >
        <div class="size-full border border-[#7b7d7b]">
          <div
            class="h-full"
            :style="{
              backgroundColor: highlight,
              width: `${Math.min(cameraProgress, 1) * 100}%`,
            }"
          />
        </div>
      </div>
    </div>

    <!-- Bluetooth pairing, over whatever was on screen. -->
    <div
      v-if="overlayView && overlayView.kind === 'message'"
      class="absolute inset-0 flex flex-col bg-black"
    >
      <div class="flex h-[34px] items-center justify-center">
        <JadeText text="Pair Device" font="title" />
      </div>
      <div class="flex flex-1 flex-col items-center justify-center">
        <div
          v-for="line in overlayView.lines"
          :key="line"
          class="flex h-[22px] items-center"
        >
          <JadeText :text="line" />
        </div>
      </div>
      <div class="flex h-[42px]">
        <JadeKey
          v-for="(button, index) in overlayView.footer"
          :key="button.id"
          class="flex-1"
          :borders="footerBorders(index, overlayView.footer.length)"
          :highlight="highlight"
          :selected="overlaySelected === button.id"
        >
          <JadeText :text="button.label" />
        </JadeKey>
      </div>
    </div>

    <!-- Each new screen's text once, then the selection as it moves. -->
    <p class="sr-only" aria-live="polite" data-live>{{ described }}</p>
    <p class="sr-only" aria-live="polite" data-live>{{ spoken }}</p>
  </div>
</template>

<script setup lang="ts">
import { wrapText } from "~/utils/jadeText";
import type { Header, View } from "~/utils/jadeViews";

/**
 * Jade's 320×170 screen, drawn from the current view. Screen readers
 * get each text, and a live line saying what is selected.
 */
const screens = useJadeScreens();
const store = usePlaygroundStore();
const jade = useJade();

const view = computed(() => screens.screen.value);
const root = useTemplateRef<HTMLDivElement>("root");

/** The text of the screen just shown, read from what screen readers get. */
const described = ref("");
watch(
  () => screens.shown.value,
  async () => {
    await nextTick();
    const texts = [
      ...(root.value?.querySelectorAll(".sr-only:not([data-live])") ?? []),
    ].map((node) => node.textContent?.trim() ?? "");
    described.value = texts.filter(Boolean).join(". ");
  }
);
const highlight = computed(() => screens.highlight.value);
const flipped = computed(() => store.value.jade.flipped);
const cameraProgress = computed(() => screens.cameraProgress.value);
const aimed = computed(() =>
  screens.realCamera.value ? null : screens.aim.aimed.value
);
const overlayView = computed(() => screens.overlay.value?.view ?? null);
const overlaySelected = computed(() => screens.overlaySelected.value);
const usb = computed(() => jade.link.value?.transport === "usb");
const ble = computed(() => jade.link.value?.transport === "bluetooth");

const QR_BACKGROUNDS = ["#101410", "#4a494a", "#7b7d7b", "#c6c3c6", "#ffffff"];
const qrBackground = computed(
  () => QR_BACKGROUNDS[screens.qrColour.value] ?? "#ffffff"
);

/** Backlight: five levels, and dim after a minute and a half idle. */
const light = computed(() => {
  const levels = [0.45, 0.6, 0.75, 0.88, 1];
  if (screens.dimmed.value) {
    return 0.4;
  }
  return levels[store.value.jade.brightness - 1] ?? 1;
});

const lightColour = computed(() => {
  const current = view.value;
  if (current.kind !== "home") {
    return "#ffffff";
  }
  if (current.light === "grey") {
    return "#212021";
  }
  if (current.light === "lightgrey") {
    return "#c6c3c6";
  }
  return current.light === "clock" ? "#ffffff" : highlight.value;
});

const header = computed<Header | null>(() => {
  const current = view.value;
  if (
    current.kind === "menu" ||
    current.kind === "phrase" ||
    current.kind === "address" ||
    current.kind === "value"
  ) {
    return current.header;
  }
  if (current.kind === "message") {
    return current.header;
  }
  if (
    current.kind === "carousel" ||
    current.kind === "digits" ||
    current.kind === "confirmWord" ||
    current.kind === "keyboard"
  ) {
    return { left: null, right: null, title: current.title };
  }
  if (current.kind === "output") {
    return {
      left: { id: "reject", text: "X" },
      right: { glyph: { char: ">", set: "s16" }, id: "next" },
      title: current.title,
    };
  }
  if (current.kind === "fee") {
    return {
      left: { id: "reject", text: "X" },
      right: { glyph: { char: "S", set: "tick" }, id: "tick" },
      title: "Sign Transaction",
    };
  }
  if (current.kind === "search") {
    return {
      left: { glyph: { char: "=", set: "s16" }, id: "back" },
      right: null,
      title: "Verify Address",
    };
  }
  return null;
});

function is(id: string): boolean {
  return screens.selected.value === id && !screens.overlay.value;
}

function menuHeight(count: number): number {
  if (count === 1) {
    return 12 + 48;
  }
  return count === 2 ? 12 + 88 : 136;
}

function footerBorders(index: number, count: number): string {
  if (count === 1) {
    return "t";
  }
  return index === 0 ? "tr" : "tl";
}

function messageLines(lines: string[]): string[] {
  return lines.flatMap((line) => wrapText(line, "body", 316));
}

function sideLines(current: Extract<View, { kind: "qrSide" }>): string[] {
  if (current.footer) {
    return current.lines;
  }
  // Help: "Learn more:" and the URL, broken after its last slash.
  const slash = current.url.lastIndexOf("/");
  return [
    ...current.lines,
    current.url.slice(0, slash + 1),
    current.url.slice(slash + 1),
  ];
}

function keyOffset(length: number, row: number, wide?: boolean): number {
  if (wide) {
    return ((10 - length) * 32) / 2;
  }
  return [0, 10, 21][row] ?? 0;
}

function tileSize(modules: boolean[][]): number {
  return Math.floor(150 / Math.max(1, modules.length)) * modules.length;
}

const NAMES: Record<string, string> = {
  amount: "Amount",
  back: "Back",
  brightness: "QR brightness",
  edit: "Edit Root",
  erase: "Erase",
  fee: "Fee",
  help: "Help",
  next: "Next",
  options: "Options",
  page: "Next keyboard",
  reject: "Reject",
  skip: "Skip",
  space: "Space",
  tick: "Confirm",
  to: "Address",
};

/** What a screen reader hears as the selection moves. */
const spoken = computed(() => {
  // The pairing prompt sits over the screen and takes the buttons.
  const current = overlayView.value ?? view.value;
  const id = overlayView.value
    ? screens.overlaySelected.value
    : screens.selected.value;
  if (current.kind === "home") {
    return `${current.tiles[0].label}`;
  }
  if (current.kind === "carousel") {
    return current.value === "|" ? "Erase" : current.value;
  }
  if (current.kind === "confirmWord") {
    return `${current.title}: ${current.candidate}`;
  }
  if (current.kind === "digits") {
    const cell = current.cells.find((entry) => entry.state === "selected");
    return `${current.title}: ${cell?.value === "⌫" ? "Erase" : (cell?.value ?? "")}`;
  }
  if (!id) {
    return "";
  }
  if (current.kind === "menu") {
    const item = current.items.find((entry) => entry.id === id);
    if (item) {
      return item.label;
    }
  }
  if (current.kind === "message") {
    const button = current.footer.find((entry) => entry.id === id);
    if (button) {
      return button.label;
    }
  }
  if (
    (current.kind === "qrSide" || current.kind === "seedQr") &&
    current.footer?.id === id
  ) {
    return current.footer.label;
  }
  if (current.kind === "keyboard" && id.startsWith("k")) {
    return id.slice(1);
  }
  if (current.kind === "keyboard" && id.length === 1) {
    return id;
  }
  return NAMES[id] ?? id;
});
</script>
