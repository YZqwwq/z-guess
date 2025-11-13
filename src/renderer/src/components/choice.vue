<template>
  <div class="choice-container">
    <div class="layout-grid">
      <!-- 正面区 -->
      <div class="section positive-section">
        <h3>正面区</h3>
        <div class="card-list">
          <div 
            v-for="card in positiveCards" 
            :key="card"
            class="card-tag positive"
            @click="removePositiveCard(card)"
          >
            {{ card }}
          </div>
        </div>
        <!-- 正面选择区 -->
        <div class="selection-area">
          <h4>选择卡牌</h4>
          <!-- 种族筛选 -->
          <div class="race-filter">
            <button 
              v-for="race in races" 
              :key="'pos-race-' + race"
              class="race-button"
              :class="{ active: selectedRaceForPositive === race }"
              @click="selectedRaceForPositive = race"
            >
              {{ race }}
            </button>
          </div>
          <div class="card-buttons">
            <button 
              v-for="card in availableCardsForPositive" 
              :key="'pos-' + card"
              class="card-button"
              :disabled="positiveCards.includes(card) || negativeCards.includes(card)"
              @click="addPositiveCard(card)"
            >
              {{ card }}
            </button>
          </div>
        </div>
      </div>

      <!-- 负面区 -->
      <div class="section negative-section">
        <h3>负面区</h3>
        <div class="card-list">
          <div 
            v-for="card in negativeCards" 
            :key="card"
            class="card-tag negative"
            @click="removeNegativeCard(card)"
          >
            {{ card }}
          </div>
        </div>
        <!-- 负面选择区 -->
        <div class="selection-area">
          <h4>选择卡牌</h4>
          <!-- 种族筛选 -->
          <div class="race-filter">
            <button 
              v-for="race in races" 
              :key="'neg-race-' + race"
              class="race-button"
              :class="{ active: selectedRaceForNegative === race }"
              @click="selectedRaceForNegative = race"
            >
              {{ race }}
            </button>
          </div>
          <div class="card-buttons">
            <button 
              v-for="card in availableCardsForNegative" 
              :key="'neg-' + card"
              class="card-button"
              :disabled="positiveCards.includes(card) || negativeCards.includes(card)"
              @click="addNegativeCard(card)"
            >
              {{ card }}
            </button>
          </div>
        </div>
      </div>

      <!-- 可能区 -->
      <div class="section possible-section">
        <h3>可能区</h3>
        <div class="possible-list">
          <div 
            v-for="card in possibleCards" 
            :key="card"
            class="card-tag possible"
          >
            {{ card }}
          </div>
        </div>

        <!-- 购牌推荐 -->
        <div v-if="showPurchaseAdvice" class="purchase-advice-container">
          <h4>购牌推荐</h4>
          <div class="advice-strategy">
            <div class="strategy-info">
              <span class="strategy-label">策略:</span>
              <span class="strategy-value">{{ purchaseAdvice.strategy }}</span>
            </div>
            <div class="strategy-reasoning">{{ purchaseAdvice.reasoning }}</div>
          </div>
          <div class="recommended-cards">
            <div 
              v-for="card in purchaseAdvice.recommendedCards" 
              :key="card.name"
              class="recommended-card"
              :class="`priority-${card.priority}`"
              @click="addRecommendedCard(card.name)"
            >
              <div class="card-name">{{ card.name }}</div>
              <div class="card-details">
                 <span class="card-amount">{{ card.amount }}个</span>
                 <span class="card-race">{{ card.race }}</span>
                 <span class="card-ce">CE:{{ card.CE }}</span>
               </div>
              <div class="card-reason">{{ card.reason }}</div>
            </div>
          </div>
        </div>
        
        <!-- 匹配条件分析框 -->
        <div v-if="showAnalysis" class="analysis-container">
          <h4>条件分析</h4>
          <div class="analysis-boxes">
            <div class="analysis-box">
              <h5>种族可能</h5>
              <div class="analysis-content">
                <span v-if="matchAnalysis.possibleRaces.length === 0" class="no-data">无</span>
                <span v-else class="race-list">{{ matchAnalysis.possibleRaces.join('、') }}</span>
              </div>
            </div>
            
            <div class="analysis-box">
              <h5>CE范围</h5>
              <div class="analysis-content">
                <span v-if="matchAnalysis.ceRanges.length === 0" class="no-data">无限制</span>
                <div v-else class="ce-ranges">
                  <span v-for="(range, index) in matchAnalysis.ceRanges" :key="index" class="ce-range">
                    {{ range.min }} - {{ range.max }}
                  </span>
                </div>
              </div>
            </div>
            
            <div class="analysis-box">
              <h5>amount可能</h5>
              <div class="analysis-content">
                <span v-if="matchAnalysis.possibleAmounts.length === 0" class="no-data">无</span>
                <span v-else class="amount-list">{{ matchAnalysis.possibleAmounts.join('、') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { calculatePossibleCards, analyzeMatchConditions, getAllCards } from '../utils/guess'
import { generatePurchaseAdvice } from '../utils/advice'

// 响应式数据
const positiveCards = ref<string[]>([])
const negativeCards = ref<string[]>([])
const selectedRaceForPositive = ref<string>('全部')
const selectedRaceForNegative = ref<string>('全部')

// 获取所有卡牌数据（可热更新）
const dataReloadTick = ref(0)
const allCardsRef = ref(getAllCards())
const allCardNamesRef = computed(() => allCardsRef.value.map(c => c.name))

// 种族列表
const races = ['全部', '人族', '虫族', '星灵', '中立']

// 根据种族筛选卡牌
const getCardsByRace = (race: string) => {
  if (race === '全部') {
    return allCardNamesRef.value
  }
  return allCardsRef.value.filter(card => card.race === race).map(card => card.name)
}

// 计算正面区可用的卡牌
const availableCardsForPositive = computed(() => {
  return getCardsByRace(selectedRaceForPositive.value)
})

// 计算负面区可用的卡牌
const availableCardsForNegative = computed(() => {
  return getCardsByRace(selectedRaceForNegative.value)
})



// 计算可能的卡牌（使用新的猜牌逻辑）
const possibleCards = computed(() => {
  // 依赖 dataReloadTick，文件变更时强制重算
  dataReloadTick.value
  return calculatePossibleCards(positiveCards.value, negativeCards.value)
})

// 计算匹配条件分析
const matchAnalysis = computed(() => {
  dataReloadTick.value
  return analyzeMatchConditions(positiveCards.value, negativeCards.value)
})

// 判断是否显示分析框
const showAnalysis = computed(() => {
  return positiveCards.value.length > 0 || negativeCards.value.length > 0
})

// 计算购牌推荐
const purchaseAdvice = computed(() => {
  dataReloadTick.value
  return generatePurchaseAdvice(positiveCards.value, negativeCards.value)
})

// 判断是否显示购牌推荐
const showPurchaseAdvice = computed(() => {
  return purchaseAdvice.value.recommendedCards.length > 0
})

// 添加正面卡牌
const addPositiveCard = (cardName: string): void => {
  if (cardName && !positiveCards.value.includes(cardName) && !negativeCards.value.includes(cardName)) {
    positiveCards.value.push(cardName)
  }
}

// 添加负面卡牌
const addNegativeCard = (cardName: string): void => {
  if (cardName && !negativeCards.value.includes(cardName) && !positiveCards.value.includes(cardName)) {
    negativeCards.value.push(cardName)
  }
}

// 移除正面卡牌
const removePositiveCard = (card: string): void => {
  const index = positiveCards.value.indexOf(card)
  if (index > -1) {
    positiveCards.value.splice(index, 1)
  }
}

// 移除负面卡牌
const removeNegativeCard = (card: string): void => {
  const index = negativeCards.value.indexOf(card)
  if (index > -1) {
    negativeCards.value.splice(index, 1)
  }
}

// 添加推荐卡牌（智能选择正面或负面）
const addRecommendedCard = (cardName: string): void => {
  if (!cardName || positiveCards.value.includes(cardName) || negativeCards.value.includes(cardName)) {
    return
  }
  
  // 默认添加到正面区，用户可以手动调整
  addPositiveCard(cardName)
}
// 监听主进程广播的 JSON 变更，刷新卡库
onMounted(() => {
  (window as any).api?.onJsonChanged?.((name: string) => {
    if (name === 'card2.json' || name === 'cord.json') {
      allCardsRef.value = getAllCards()
      dataReloadTick.value++
    }
  })
  ;(window as any).api?.getBaseDir?.().then((dir: string) => {
    console.log('当前读写目录：', dir)
  }).catch(() => {})
})
</script>

<style scoped>
.choice-container {
  width: 100%;
  height: 100%;
  padding: 15px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.layout-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 15px;
  flex: 1;
  min-height: 0;
  max-height: calc(100vh - 120px);
}

.section {
  background: #888;
  border-radius: 8px;
  padding: 15px;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}

.positive-section {
  grid-row: 1;
  grid-column: 1;
}

.negative-section {
  grid-row: 2;
  grid-column: 1;
}

.possible-section {
  grid-row: 1 / 3;
  grid-column: 2;
}

.section h3 {
  color: #333;
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  margin: 0 0 12px 0;
}

.selection-area {
  margin-top: 10px;
  padding: 12px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.selection-area h4 {
  margin: 0 0 10px 0;
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.race-filter {
  display: flex;
  gap: 4px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.race-button {
  padding: 4px 8px;
  background-color: #e9ecef;
  border: 1px solid #ced4da;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
  color: #495057;
}

.race-button:hover {
  background-color: #dee2e6;
  border-color: #adb5bd;
}

.race-button.active {
  background-color: #007bff;
  border-color: #007bff;
  color: white;
}

.race-button.active:hover {
  background-color: #0056b3;
  border-color: #0056b3;
}

.card-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  max-height: 150px;
  overflow-y: auto;
}

.card-button {
  padding: 4px 8px;
  background-color: #f0f0f0;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.card-button:hover:not(:disabled) {
  background-color: #e0e0e0;
  border-color: #999;
}

.card-button:disabled {
  background-color: #f9f9f9;
  color: #999;
  cursor: not-allowed;
  opacity: 0.6;
}

.card-input:focus {
  outline: none;
  border-color: #007bff;
}

.card-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 8px;
  min-height: 60px;
  padding: 10px;
  background-color: rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.possible-list {
  flex: 1;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
  align-content: start;
}

.card-tag {
  display: inline-block;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: normal;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
  white-space: nowrap;
}

.card-tag.positive {
  background: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.card-tag.positive:hover {
  background: #c3e6cb;
  transform: translateY(-1px);
}

.card-tag.negative {
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.card-tag.negative:hover {
  background: #f5c6cb;
  transform: translateY(-1px);
}

.card-tag.possible {
  background: #fff3cd;
  color: #856404;
  border: 1px solid #ffeaa7;
  cursor: default;
}

.card-tag.possible:hover {
  background: #ffeaa7;
  transform: none;
}

/* 分析框样式 */
.analysis-section {
  display: flex;
  gap: 15px;
  margin-top: 20px;
  margin-bottom: 20px;
  padding: 20px;
  justify-content: center;
  flex-shrink: 0;
  background-color: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
  min-height: 80px;
}

.analysis-container {
  margin-top: 15px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.3);
}

.analysis-container h4 {
  margin: 0 0 10px 0;
  font-size: 16px;
  color: #333;
  font-weight: 500;
  text-align: center;
}

.analysis-boxes {
  display: flex;
  flex-direction: row;
  gap: 10px;
}

.analysis-box {
  background: rgba(255, 255, 255, 0.9);
  border-radius: 6px;
  padding: 10px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  flex: 1;
  min-width: 0;
  text-align: center;
}

.analysis-box h5 {
  margin: 0 0 8px 0;
  font-size: 12px;
  color: #666;
  font-weight: 500;
}

.analysis-box h4 {
  margin: 0 0 8px 0;
  font-size: 14px;
  font-weight: 600;
  color: #495057;
}

.analysis-content {
  font-size: 13px;
  color: #6c757d;
}

.no-data {
  color: #adb5bd;
  font-style: italic;
}

.race-list, .amount-list {
  color: #28a745;
  font-weight: 500;
}

.ce-ranges {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 72px; /* 约3个CE范围的高度 */
  overflow-y: auto;
}

.ce-range {
  color: #007bff;
  font-weight: 500;
  padding: 2px 6px;
  background-color: rgba(0, 123, 255, 0.1);
  border-radius: 3px;
  border: 1px solid rgba(0, 123, 255, 0.2);
}

/* 购牌推荐样式 */
.purchase-advice-container {
  margin-top: 15px;
  padding: 12px;
  background-color: rgba(255, 255, 255, 0.95);
  border-radius: 8px;
  border: 1px solid rgba(0, 123, 255, 0.3);
}

.purchase-advice-container h4 {
  margin: 0 0 10px 0;
  font-size: 16px;
  color: #333;
  font-weight: 600;
  text-align: center;
}

.advice-strategy {
  margin-bottom: 12px;
  padding: 8px;
  background-color: rgba(0, 123, 255, 0.1);
  border-radius: 6px;
  border-left: 4px solid #007bff;
}

.strategy-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.strategy-label {
  font-size: 12px;
  font-weight: 600;
  color: #495057;
}

.strategy-value {
  font-size: 12px;
  font-weight: 500;
  color: #007bff;
  background-color: rgba(0, 123, 255, 0.1);
  padding: 2px 6px;
  border-radius: 3px;
}

.strategy-reasoning {
  font-size: 11px;
  color: #6c757d;
  line-height: 1.4;
}

.recommended-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
}

.recommended-card {
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
  background-color: #f8f9fa;
}

.recommended-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.recommended-card.priority-5 {
  background-color: #d1ecf1;
  border-color: #bee5eb;
}

.recommended-card.priority-5:hover {
  background-color: #bee5eb;
}

.recommended-card.priority-4 {
  background-color: #d4edda;
  border-color: #c3e6cb;
}

.recommended-card.priority-4:hover {
  background-color: #c3e6cb;
}

.recommended-card.priority-3 {
  background-color: #fff3cd;
  border-color: #ffeaa7;
}

.recommended-card.priority-3:hover {
  background-color: #ffeaa7;
}

.recommended-card.priority-2 {
  background-color: #f8d7da;
  border-color: #f5c6cb;
}

.recommended-card.priority-2:hover {
  background-color: #f5c6cb;
}

.recommended-card.priority-1 {
  background-color: #e2e3e5;
  border-color: #d6d8db;
}

.recommended-card.priority-1:hover {
  background-color: #d6d8db;
}

.card-name {
  font-size: 13px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
  text-align: center;
}

.card-details {
  display: flex;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 10px;
  color: #6c757d;
}

.card-amount {
  background-color: #ffc107;
  color: #212529;
  padding: 1px 4px;
  border-radius: 2px;
  font-weight: 500;
}

.card-race {
  background-color: #6c757d;
  color: white;
  padding: 1px 4px;
  border-radius: 2px;
  font-weight: 500;
}

.card-ce {
  background-color: #17a2b8;
  color: white;
  padding: 1px 4px;
  border-radius: 2px;
  font-weight: 500;
}

.card-reason {
  font-size: 10px;
  color: #495057;
  text-align: center;
  line-height: 1.3;
  font-style: italic;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .layout-grid {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr 1fr 1fr;
  }
  
  .positive-section {
    grid-row: 1;
    grid-column: 1;
  }
  
  .negative-section {
    grid-row: 2;
    grid-column: 1;
  }
  
  .possible-section {
    grid-row: 3;
    grid-column: 1;
  }
  
  .analysis-section {
    flex-direction: column;
    gap: 10px;
    margin-top: 15px;
  }
  
  .analysis-box {
    min-width: auto;
    padding: 10px;
  }
  
  .analysis-box h4 {
    font-size: 13px;
  }
  
  .analysis-content {
    font-size: 12px;
  }
  
  .purchase-advice-container {
    margin-top: 10px;
    padding: 10px;
  }
  
  .recommended-cards {
    grid-template-columns: 1fr;
    max-height: 150px;
  }
  
  .recommended-card {
    padding: 6px;
  }
  
  .card-name {
    font-size: 12px;
  }
  
  .card-details {
    font-size: 9px;
  }
  
  .card-reason {
    font-size: 9px;
  }
}
</style>
