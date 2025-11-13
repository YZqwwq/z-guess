<template>
  <div class="manage-container">
    <div class="header">
      <h2 style="color: black;">管理卡库（card2.json）</h2>
      <button class="back-btn" @click="$router.push('/choice')">返回</button>
    </div>

    <!-- <p class="note">
      提示：开发环境直接写入项目目录；生产环境（win-unpacked）默认直接读写 <code>exe/resources/app-resources</code>。
      如需自定义路径可设置 <code>CARDS_DIR</code>。当前读写目录：<code>{{ baseDir || '未知' }}</code>。预览环境不支持写入，仅展示界面。
    </p> -->

    <div class="form">
      <div class="row">
        <label>卡名</label>
        <input v-model="form.name" placeholder="如：飞龙骑脸" />
      </div>
      <div class="row">
        <label>种族</label>
        <input v-model="form.race" placeholder="如：虫族/人族/星灵/中立" />
      </div>
      <div class="row">
        <label>费用</label>
        <input v-model.number="form.cost" type="number" min="0" />
      </div>
      <div class="row">
        <label>数量</label>
        <input v-model.number="form.amount" type="number" min="1" />
      </div>
      <div class="row">
        <label>CE</label>
        <input v-model.number="form.CE" type="number" />
      </div>

      <div class="actions">
        <button @click="addCard" :disabled="!canWrite">添加/更新</button>
        <button @click="deleteCard" :disabled="!canWrite">删除</button>
        <span v-if="!canWrite" class="warn">当前为预览环境，无法写入文件。</span>
      </div>
    </div>

    <h3 style="color: black;">当前条目</h3>
    <div class="groups">
      <div class="group">
        <div class="group-title">种族</div>
        <div class="tags">
          <span class="tag" v-for="race in raceKeys" :key="race" :class="{ selected: race === selectedRace }" @click="selectRace(race)">{{ race }}</span>
        </div>
      </div>
      <div class="group">
        <div class="group-title">卡牌等级</div>
        <div class="tags">
          <span class="tag" v-for="cost in costKeys" :key="cost" :class="{ selected: cost === selectedCost }" @click="selectCost(cost)">{{ cost }}</span>
        </div>
      </div>
      <div class="group">
        <div class="group-title">名称</div>
        <div class="tags">
          <span class="tag" v-for="name in nameKeys" :key="name" :class="{ selected: name === selectedName }" @click="selectName(name)">{{ name }}</span>
        </div>
      </div>
      <div v-if="raceKeys.length === 0" class="empty">暂无条目</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, computed, onMounted, ref } from 'vue'
import { readJsonSync, writeJsonSync, hasBridge } from '../utils/fileLoader'

type CardInfo = { amount: number; CE: number }
type CardJson = Record<string, Record<string, Record<string, CardInfo>>>

// 写入仅在注入了主进程桥（window.api）时启用
const canWrite = hasBridge()

const form = reactive({
  name: '',
  race: '',
  cost: 0,
  amount: 1,
  CE: 0
})

// 直接使用 fileLoader 的 fs 逻辑，无需 preload 桥或额外路径函数

const card2Obj = ref<CardJson>({})
const baseDir = ref<string>('')

const selectedRace = ref<string>('')
const selectedCost = ref<string>('')
const selectedName = ref<string>('')

function loadCard2() {
  try {
    card2Obj.value = (readJsonSync('card2.json') as CardJson) || {}
  } catch (e) {
    card2Obj.value = {}
  }
}

function writeCard2() {
  if (!canWrite) return
  try {
    writeJsonSync('card2.json', card2Obj.value)
    ;(window as any).api?.emitJsonChanged?.('card2.json')
  } catch (e) {
    console.warn('写入失败：', e)
  }
}

function addCard() {
  if (!form.name || !form.race || !Number.isFinite(form.cost)) return
  const data = card2Obj.value
  if (!data[form.race]) data[form.race] = {}
  const costs = data[form.race]
  const costKey = String(form.cost)
  if (!costs[costKey]) costs[costKey] = {}
  costs[costKey][form.name] = { amount: form.amount, CE: form.CE }
  writeCard2()
}

function deleteCard() {
  if (!form.name || !form.race || !Number.isFinite(form.cost)) return
  const data = card2Obj.value
  const costs = data[form.race]
  const costKey = String(form.cost)
  if (costs && costs[costKey] && costs[costKey][form.name]) {
    delete costs[costKey][form.name]
    // 清理空对象
    if (Object.keys(costs[costKey]).length === 0) delete costs[costKey]
    if (Object.keys(costs).length === 0) delete data[form.race]
    writeCard2()
  }
}

const raceKeys = computed(() => Object.keys(card2Obj.value))
const costKeys = computed(() => selectedRace.value ? Object.keys(card2Obj.value[selectedRace.value] || {}) : [])
const nameKeys = computed(() => (selectedRace.value && selectedCost.value) ? Object.keys((card2Obj.value[selectedRace.value]?.[selectedCost.value]) || {}) : [])

function selectRace(r: string) {
  selectedRace.value = r
  selectedCost.value = ''
  selectedName.value = ''
  form.race = r
}

function selectCost(c: string) {
  selectedCost.value = c
  selectedName.value = ''
  form.cost = Number(c)
}

function selectName(n: string) {
  selectedName.value = n
  form.name = n
  const info = card2Obj.value[selectedRace.value]?.[selectedCost.value]?.[n]
  if (info) {
    form.amount = info.amount
    form.CE = info.CE
  }
}

onMounted(() => {
  loadCard2()
  // 诊断：显示当前读写目录
  ;(window as any).api?.getBaseDir?.().then((dir: string) => {
    baseDir.value = dir
  }).catch(() => {})
})
</script>

<style scoped>
.manage-container {
  padding: 16px;
  /* 统一本页文字为深色，避免全局白色文本影响可读性 */
  color: #333;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.back-btn {
  background: #777;
  color: #fff;
  border: none;
  padding: 6px 10px;
  border-radius: 4px;
  cursor: pointer;
}

.back-btn:hover {
  background: #666;
}

.note {
  font-size: 12px;
  color: #666;
}

.form {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  background: #fafafa;
}

.row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.row label {
  width: 64px;
}

.row input {
  flex: 1;
  padding: 6px 8px;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.warn {
  color: #c0392b;
  font-size: 12px;
}

.list {
  margin-top: 12px;
}

.item {
  padding: 8px;
  border-bottom: 1px solid #eee;
}

.title {
  font-weight: 600;
  color: #222;
}

.meta {
  color: #555;
}

.empty {
  color: #888;
  font-style: italic;
}

.groups {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.group-title {
  font-weight: 600;
  color: #222;
  margin-bottom: 6px;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  display: inline-block;
  padding: 4px 8px;
  border: 1px solid #ddd;
  border-radius: 12px;
  cursor: pointer;
  background: #fff;
  color: #333;
}

.tag.selected {
  background: #333;
  color: #fff;
  border-color: #333;
}
</style>
