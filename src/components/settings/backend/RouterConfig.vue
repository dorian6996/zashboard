<template>
  <div class="flex flex-col gap-3">
    <p
      v-if="source"
      class="text-xs break-all"
    >
      {{ t('yamlRouter') }} · <code>{{ source }}</code>
    </p>
    <p
      v-else
      class="text-base-content/70 text-xs"
    >
      {{ t('yamlHint') }}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="btn btn-sm"
        @click="open"
      >
        {{ t('openYaml') }}
      </button>
      <button
        v-if="routerInfo?.validate"
        type="button"
        class="btn btn-sm"
        :disabled="!config || checking"
        @click="checkCore"
      >
        {{ t('yamlCheck') }}
      </button>
      <input
        ref="picker"
        class="hidden"
        type="file"
        accept=".yaml,.yml"
        @change="importFile"
      />
      <button
        class="btn btn-sm"
        :disabled="!config"
        @click="download"
      >
        {{ t('downloadYaml') }}
      </button>
      <button
        v-if="handle"
        class="btn btn-sm"
        :disabled="!config || original === text || saving"
        @click="save"
      >
        {{ t('saveYaml') }}
      </button>
    </div>
    <div
      v-if="message"
      role="status"
      class="text-sm"
    >
      {{ message }}
    </div>
    <label class="flex flex-col gap-1 text-sm"
      >{{ t('configPayload') }}
      <textarea
        v-model="text"
        ref="editor"
        :aria-invalid="!!problem"
        wrap="off"
        rows="9"
        class="textarea w-full font-mono text-xs leading-5"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="config.yaml"
        @input="clearFeedback"
      />
    </label>
    <div
      v-if="problem"
      role="alert"
    >
      <button
        class="text-error text-left text-sm underline"
        type="button"
        @click="selectRange(problem.start, problem.end)"
      >
        {{ t('yamlLocation', problem) }} · {{ t(problem.key) }}
      </button>
    </div>
    <template v-if="config">
      <section class="bg-base-200/50 rounded-box flex flex-col gap-2 p-3">
        <h3 class="font-semibold">
          {{ t('yamlSubscriptions') }} · {{ config.subscriptions.length }}
        </h3>
        <div
          v-for="item in config.subscriptions"
          :key="item"
          class="flex items-center justify-between gap-2"
        >
          <span
            class="truncate"
            :title="item"
            >{{ item }}</span
          >
          <button
            class="btn btn-xs btn-ghost text-error"
            :aria-label="t('delete') + ' ' + item"
            @click="remove(item)"
          >
            {{ t('delete') }}
          </button>
        </div>
        <input
          class="input input-sm w-full"
          v-model="name"
          :placeholder="t('yamlName')"
          :aria-label="t('yamlName')"
          maxlength="64"
        />
        <input
          class="input input-sm w-full"
          type="password"
          v-model="url"
          placeholder="https://…"
          autocomplete="off"
          :aria-label="t('yamlURL')"
        />
        <details v-if="config.groupNames.length">
          <summary class="cursor-pointer text-xs">
            {{ t('yamlGroups') }} · {{ selected.length }}
          </summary>
          <div class="mt-2 flex max-h-36 flex-wrap gap-3 overflow-y-auto">
            <label
              v-for="(group, index) in config.groupNames"
              :key="index"
              class="flex items-center gap-1 text-sm"
              ><input
                v-model="selected"
                type="checkbox"
                class="checkbox checkbox-xs"
                :value="index"
              />{{ group }}</label
            >
          </div>
        </details>
        <button
          class="btn btn-sm"
          :disabled="!name.trim() || !url"
          @click="add"
        >
          {{ t('daeAddSubscription') }}
        </button>
      </section>
      <details open>
        <summary class="cursor-pointer font-semibold">
          {{ t('rules') }} · {{ config.rules.length }}
        </summary>
        <p class="my-2 text-xs opacity-70">{{ t('yamlRules') }}</p>
        <input
          class="input input-sm mb-2 w-full"
          type="search"
          v-model="search"
          :aria-label="t('search')"
          :placeholder="t('search')"
        />
        <ul class="max-h-44 overflow-auto font-mono text-xs">
          <li
            v-for="{ rule, index } in matches"
            :key="index"
            class="py-1 break-all"
          >
            <button
              type="button"
              class="block min-h-9 w-full text-left hover:underline"
              @click="edit(index)"
            >
              {{ rule }}
            </button>
          </li>
        </ul>
      </details>
    </template>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { changeSubscription, parseConfig, ConfigIssue } from '@/helper/router-yaml'
import { routerInfo } from '@/assembly/version'
import { validateRouterConfig } from '@/assembly/config'
defineProps<{ source?: string }>()
const emit = defineEmits<{ local: [] }>()
const editor = ref<HTMLTextAreaElement>()
const checking = ref(false)
const { t } = useI18n()
const text = defineModel<string>({ required: true })
const name = ref(''),
  url = ref(''),
  message = ref(''),
  search = ref('')
const selected = ref<number[]>([])
const picker = ref<HTMLInputElement>()
const handle = shallowRef<FileSystemFileHandle>()
const original = ref('')
const saving = ref(false)
const result = computed(() => {
  if (!text.value) return {}
  try {
    return { config: parseConfig(text.value, true) }
  } catch (e) {
    const error = e instanceof ConfigIssue ? e : new ConfigIssue('yamlInvalid')
    const before = text.value.slice(0, error.offset)
    const start = before.lastIndexOf('\n') + 1
    const end = text.value.indexOf('\n', error.offset)
    return {
      problem: {
        key: error.message,
        line: before.split('\n').length,
        column: before.length - start + 1,
        start,
        end: end < 0 ? text.value.length : end,
      },
    }
  }
})
const config = computed(() => result.value.config)
const problem = computed(() => result.value.problem)
async function checkCore() {
  const payload = text.value
  checking.value = true
  message.value = ''
  try {
    await validateRouterConfig({ payload })
    if (text.value === payload) message.value = t('yamlChecked')
  } catch {
    if (text.value === payload) message.value = t('yamlRejected')
  } finally {
    checking.value = false
  }
}
defineExpose({ valid: computed(() => !!config.value) })
const matches = computed(() =>
  config.value?.rules
    .map((rule, index) => ({ rule, index }))
    .filter(({ rule }) => rule.toLowerCase().includes(search.value.toLowerCase()))
    .slice(0, 200),
)
function selectRange(start: number, end: number) {
  const area = editor.value
  if (!area) return
  area.focus()
  area.setSelectionRange(start, end)
  const line = text.value.slice(0, start).split('\n').length - 1
  area.scrollTop = line * parseFloat(getComputedStyle(area).lineHeight) - area.clientHeight / 2
  area.scrollIntoView({ block: 'center' })
}
function edit(index: number) {
  const range = config.value?.entries[index]?.range
  if (range) selectRange(range[0], range[1])
}
function change(key: string, link?: string) {
  try {
    text.value = changeSubscription(text.value, key, link, selected.value)
    name.value = url.value = ''
    selected.value = []
    message.value = ''
  } catch {
    message.value = t('yamlChangeError')
  }
}
function clearFeedback() {
  message.value = ''
  selected.value = []
}
function add() {
  change(name.value.trim(), url.value.trim())
}
function remove(key: string) {
  if (window.confirm(t('yamlRemove', { name: key }))) change(key)
}
async function read(file: File, source?: FileSystemFileHandle) {
  if (file.size > 2000000 || !file.name.match(/\.ya?ml$/i)) throw new Error()
  const content = await file.text()
  emit('local')
  text.value = original.value = content.replace(/\r\n?/g, '\n')
  original.value = content
  handle.value = source
  selected.value = []
  name.value = url.value = search.value = ''
  message.value = file.name
}
async function open() {
  if (text.value && text.value !== original.value && !window.confirm(t('yamlReplace'))) return
  const pick = (window as Window & { showOpenFilePicker?: () => Promise<FileSystemFileHandle[]> })
    .showOpenFilePicker
  if (!pick) return picker.value?.click()
  try {
    const [source] = await pick.call(window)
    await read(await source.getFile(), source)
  } catch (e) {
    if (!(e instanceof DOMException && e.name === 'AbortError')) message.value = t('yamlInvalid')
  }
}
async function importFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file)
    try {
      await read(file)
    } catch {
      message.value = t('yamlInvalid')
    }
}
function download() {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text.value], { type: 'application/yaml' }))
  a.download = 'config.yaml'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
async function save() {
  const file = handle.value
  const content = text.value
  if (
    !file ||
    !config.value ||
    saving.value ||
    !window.confirm(t('yamlOverwrite', { name: file.name }))
  )
    return
  saving.value = true
  try {
    if (
      (await (await file.getFile()).text()) !== original.value ||
      original.value.includes('PRIVATE KEY-----')
    )
      throw new Error()
    const stream = await file.createWritable()
    await stream.write(content)
    await stream.close()
    original.value = content
    message.value = t('yamlSaved')
  } catch {
    message.value = t('yamlConflict')
  } finally {
    saving.value = false
  }
}
</script>
