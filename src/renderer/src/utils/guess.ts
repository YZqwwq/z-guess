import { readJsonSync } from './fileLoader'
// 浏览器预览（非 Electron 环境）回退：静态导入以支持 open_preview
import cordDataDev from '../recource/cord.json'
import card2DataDev from '../recource/card2.json'

const isDevRun = import.meta.env?.DEV === true

// 卡牌接口定义
interface Card {
  name: string
  race: string
  cost: number
  amount: number
  CE: number
}

// 卡牌信息接口定义
interface CardInfo {
  amount: number
  CE: number
}

type CardJson = Record<string, Record<string, Record<string, CardInfo>>>

// 将JSON数据转换为卡牌数组（使用card2.json，用于正面牌、负面牌和推荐）
export function getAllCards(): Card[] {
  const cards: Card[] = []
  const card2Data = (isDevRun
    ? (card2DataDev as CardJson)
    : (readJsonSync('card2.json') as CardJson))
  
  Object.entries(card2Data).forEach(([race, costs]) => {
    const costsObj = costs as Record<string, Record<string, CardInfo>>
    Object.entries(costsObj).forEach(([cost, cardList]) => {
      const cardListObj = cardList as Record<string, CardInfo>
      Object.entries(cardListObj).forEach(([cardName, cardInfo]) => {
        const info = cardInfo as CardInfo
        cards.push({
          name: cardName,
          race: race,
          cost: parseInt(cost),
          amount: info.amount,
          CE: info.CE
        })
      })
    })
  })
  
  return cards
}

// 获取cord.json的卡牌数组（用于可能区计算）
export function getCordCards(): Card[] {
  const cards: Card[] = []
  const cordData = (isDevRun
    ? (cordDataDev as CardJson)
    : (readJsonSync('cord.json') as CardJson))
  
  Object.entries(cordData).forEach(([race, costs]) => {
    const costsObj = costs as Record<string, Record<string, CardInfo>>
    Object.entries(costsObj).forEach(([cost, cardList]) => {
      const cardListObj = cardList as Record<string, CardInfo>
      Object.entries(cardListObj).forEach(([cardName, cardInfo]) => {
        const info = cardInfo as CardInfo
        cards.push({
          name: cardName,
          race: race,
          cost: parseInt(cost),
          amount: info.amount,
          CE: info.CE
        })
      })
    })
  })
  
  return cards
}

// 判断两张卡牌是否匹配（正向关系）
function isPositiveMatch(card1: Card, card2: Card): boolean {
  // 相同种族
  if (card1.race === card2.race) {
    return true
  }
  
  // CE差值 <= 200
  if (Math.abs(card1.CE - card2.CE) <= 200) {
    return true
  }
  
  // amount 相同
  if (card1.amount === card2.amount) {
    return true
  }
  
  return false
}

// 匹配条件分析结果接口
export interface MatchAnalysis {
  possibleRaces: string[]
  ceRange: { min: number; max: number } | null
  ceRanges: { min: number; max: number }[]
  possibleAmounts: number[]
}

// 根据正向和负向卡牌计算可能的卡牌（可能区使用cord.json）
export function calculatePossibleCards(
  positiveCardNames: string[],
  negativeCardNames: string[]
): string[] {
  const allCards = getAllCards() // card2.json的所有卡牌
  const cordCards = getCordCards() // cord.json的卡牌（用于可能区）
  
  // 将卡牌名称转换为卡牌对象（从card2.json中查找）
  const positiveCards = allCards.filter(card => positiveCardNames.includes(card.name))
  const negativeCards = allCards.filter(card => negativeCardNames.includes(card.name))
  
  // 过滤出可能的卡牌（从cord.json中筛选）
  const possibleCards = cordCards.filter(targetCard => {
    // 只排除负面区的卡牌，正面区的卡牌仍可能是目标
    if (negativeCardNames.includes(targetCard.name)) {
      return false
    }
    
    // 如果有正向卡牌，目标卡牌必须与所有正向卡牌都匹配
    if (positiveCards.length > 0) {
      const matchesAllPositive = positiveCards.every(positiveCard => 
        isPositiveMatch(targetCard, positiveCard)
      )
      if (!matchesAllPositive) {
        return false
      }
    }
    
    // 如果有负向卡牌，目标卡牌不能与任何负向卡牌匹配
    if (negativeCards.length > 0) {
      const matchesAnyNegative = negativeCards.some(negativeCard => 
        isPositiveMatch(targetCard, negativeCard)
      )
      if (matchesAnyNegative) {
        return false
      }
    }
    
    return true
  })
  
  return possibleCards.map(card => card.name)
}

// 获取卡牌详细信息
export function getCardInfo(cardName: string): Card | null {
  const allCards = getAllCards()
  return allCards.find(card => card.name === cardName) || null
}

// 获取所有卡牌名称
export function getAllCardNames(): string[] {
  return getAllCards().map(card => card.name)
}

// 分析匹配条件
export function analyzeMatchConditions(
  positiveCardNames: string[],
  negativeCardNames: string[]
): MatchAnalysis {
  const allCards = getAllCards() // card2.json的所有卡牌
  const cordCards = getCordCards() // cord.json的卡牌（用于可能区）
  const positiveCards = allCards.filter(card => positiveCardNames.includes(card.name))
  const negativeCards = allCards.filter(card => negativeCardNames.includes(card.name))
  
  if (positiveCards.length === 0 && negativeCards.length === 0) {
    return {
      possibleRaces: [],
      ceRange: null,
      ceRanges: [],
      possibleAmounts: []
    }
  }
  
  // 使用calculatePossibleCards来获取所有可能的目标卡牌
  const possibleCardNames = calculatePossibleCards(positiveCardNames, negativeCardNames)
  const possibleCards = cordCards.filter(card => possibleCardNames.includes(card.name))
  
  if (possibleCards.length === 0) {
    return {
      possibleRaces: [],
      ceRange: null,
      ceRanges: [],
      possibleAmounts: []
    }
  }
  
  // 从可能的卡牌中提取种族、CE范围和amount值
  const possibleRaces = new Set<string>()
  const possibleAmounts = new Set<number>()
  let ceMin = Infinity
  let ceMax = -Infinity
  
  // 先计算基本的CE范围
  possibleCards.forEach(card => {
    possibleRaces.add(card.race)
    possibleAmounts.add(card.amount)
    ceMin = Math.min(ceMin, card.CE)
    ceMax = Math.max(ceMax, card.CE)
  })
  
  // 计算CE区间 - 从全局CE范围开始，根据约束条件缩小或分割
  const ceRanges: { min: number; max: number }[] = []
  
  if (possibleCards.length > 0) {
    // 获取所有卡牌的全局CE范围（使用cord.json）
    const globalCEMin = Math.min(...cordCards.map(card => card.CE))
    const globalCEMax = Math.max(...cordCards.map(card => card.CE))
    
    // 如果没有任何约束条件，显示全局CE范围
    if (positiveCards.length === 0 && negativeCards.length === 0) {
      ceRanges.push({ min: globalCEMin, max: globalCEMax })
    } else {
      // 有约束条件时，基于可能的卡牌CE值来确定区间
      const possibleCEValues = [...new Set(possibleCards.map(card => card.CE))].sort((a, b) => a - b)
      
      if (possibleCEValues.length === 0) {
        // 没有可能的卡牌
        return {
          possibleRaces: [],
          ceRange: null,
          ceRanges: [],
          possibleAmounts: []
        }
      }
      
      // 寻找CE值中的大间隔（超过200的间隔）来分割区间
      const gaps: { index: number; gap: number }[] = []
      for (let i = 1; i < possibleCEValues.length; i++) {
        const gap = possibleCEValues[i] - possibleCEValues[i-1]
        if (gap > 200) {
          gaps.push({ index: i, gap })
        }
      }
      
      if (gaps.length === 0) {
        // 没有大间隔，显示单一连续区间
        ceRanges.push({ min: possibleCEValues[0], max: possibleCEValues[possibleCEValues.length - 1] })
      } else {
        // 有大间隔，分割成多个区间
        let startIndex = 0
        
        for (const gapInfo of gaps) {
          // 添加当前区间
          ceRanges.push({
            min: possibleCEValues[startIndex],
            max: possibleCEValues[gapInfo.index - 1]
          })
          startIndex = gapInfo.index
        }
        
        // 添加最后一个区间
        ceRanges.push({
          min: possibleCEValues[startIndex],
          max: possibleCEValues[possibleCEValues.length - 1]
        })
      }
    }
   }
   
   return {
    possibleRaces: Array.from(possibleRaces),
    ceRange: ceMin !== Infinity && ceMax !== -Infinity ? { min: ceMin, max: ceMax } : null,
    ceRanges: ceRanges,
    possibleAmounts: Array.from(possibleAmounts).sort((a, b) => a - b)
  }
}
