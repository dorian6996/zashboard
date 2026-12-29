<template>
  <div class="text-sm">
    <template v-if="hasVisibleDisplayItems">
      <div class="settings-section-label">{{ $t('settingsSectionConnectionDisplay') }}</div>
      <div class="settings-grid">
        <SettingItem :setting-key="k.connectionStyle">
          <div class="setting-item-label">{{ $t('connectionStyle') }}</div>
          <SelectInput
            v-model="connectionDisplayStyle"
            class="select select-sm min-w-24"
            :options="[
              { value: CONNECTION_DISPLAY_STYLE.AUTO, label: $t('auto') },
              { value: CONNECTION_DISPLAY_STYLE.CARD, label: $t('card') },
              { value: CONNECTION_DISPLAY_STYLE.TABLE, label: $t('table') },
            ]"
          />
        </SettingItem>
        <SettingItem :setting-key="k.proxyChainDirection">
          <div class="setting-item-label">{{ $t('proxyChainDirection') }}</div>
          <SelectInput
            v-model="proxyChainDirection"
            class="select select-sm w-24"
            :options="
              Object.values(PROXY_CHAIN_DIRECTION).map((value) => ({
                value,
                label: $t(value),
              }))
            "
          />
        </SettingItem>
        <SettingItem
          :setting-key="k.tableWidthMode"
          :when="!isConnectionCard"
        >
          <div class="setting-item-label">{{ $t('tableWidthMode') }}</div>
          <SelectInput
            v-model="tableWidthMode"
            class="select select-sm min-w-24"
            :options="Object.values(TABLE_WIDTH_MODE).map((value) => ({ value, label: $t(value) }))"
          />
        </SettingItem>
        <SettingItem
          :setting-key="k.tableSize"
          :when="!isConnectionCard"
        >
          <div class="setting-item-label">{{ $t('tableSize') }}</div>
          <SelectInput
            v-model="tableSize"
            class="select select-sm min-w-24"
            :options="Object.values(TABLE_SIZE).map((value) => ({ value, label: $t(value) }))"
          />
        </SettingItem>
      </div>
    </template>

    <template v-if="hasVisibleIdentityItems">
      <div class="settings-section-label">{{ $t('settingsSectionClientIdentity') }}</div>
      <div class="settings-grid">
        <SettingItem :setting-key="k.resolveClientHostname">
          <div class="setting-item-label">{{ $t('resolveClientHostname') }}</div>
          <input
            v-model="resolveClientHostname"
            type="checkbox"
            class="toggle"
          />
        </SettingItem>
        <SettingItem
          :setting-key="k.clientSync"
          :when="!!syncMode || legacySync"
        >
          <div class="setting-item-label">
            {{ $t('clientSync') }}
            <div class="text-xs font-normal opacity-70">
              {{ $t(syncMode ? 'clientSyncHint' : 'clientSyncLegacy') }}
            </div>
            <span
              v-if="syncFailed"
              role="alert"
              class="text-error text-xs"
              >{{ $t('clientSyncError') }}</span
            >
          </div>
          <SelectInput
            v-if="syncMode"
            :model-value="syncMode"
            :placeholder="$t('clientSyncDaily')"
            :aria-label="$t('clientSync')"
            :disabled="syncSaving"
            class="select select-sm w-40 shrink-0"
            :options="[
              { value: 'live', label: $t('clientSyncLive') },
              { value: '12h', label: $t('clientSyncHalfDay') },
              { value: 'off', label: $t('clientSyncOff') },
            ]"
            @update:model-value="setSyncMode"
          />
        </SettingItem>
        <SourceIPLabels :setting-key="k.sourceIPLabels" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { legacySync, syncMode, syncSaving, syncFailed, setSyncMode } from '@/helper/router-clients'
import SelectInput from '@/components/common/SelectInput.vue'
import SourceIPLabels from '@/components/settings/connections/SourceIPLabels.vue'
import SettingItem from '@/components/settings/SettingItem.vue'
import { useIsSettingVisible } from '@/composables/use-setting-visibility'
import { CONNECTIONS_ITEM_KEYS } from '@/config/settings-items'
import {
  CONNECTION_DISPLAY_STYLE,
  PROXY_CHAIN_DIRECTION,
  TABLE_SIZE,
  TABLE_WIDTH_MODE,
} from '@/constant'
import {
  connectionDisplayStyle,
  isConnectionCard,
  proxyChainDirection,
  resolveClientHostname,
  tableSize,
  tableWidthMode,
} from '@/store/settings'
import { computed } from 'vue'

const k = CONNECTIONS_ITEM_KEYS
const isVisibleConnectionStyle = useIsSettingVisible(k.connectionStyle)
const isVisibleProxyChain = useIsSettingVisible(k.proxyChainDirection)
const isVisibleTableWidth = useIsSettingVisible(k.tableWidthMode)
const isVisibleTableSize = useIsSettingVisible(k.tableSize)
const isVisibleResolveHostname = useIsSettingVisible(k.resolveClientHostname)
const isVisibleSync = useIsSettingVisible(k.clientSync)
const isVisibleSourceLabels = useIsSettingVisible(k.sourceIPLabels)

const hasVisibleDisplayItems = computed(
  () =>
    isVisibleConnectionStyle.value ||
    isVisibleProxyChain.value ||
    (!isConnectionCard.value && (isVisibleTableWidth.value || isVisibleTableSize.value)),
)
const hasVisibleIdentityItems = computed(
  () =>
    (isVisibleSync.value && (!!syncMode.value || legacySync.value)) ||
    isVisibleResolveHostname.value ||
    isVisibleSourceLabels.value,
)
</script>
