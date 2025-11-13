import { getAllCards, calculatePossibleCards, getCardInfo, getCordCards } from './guess'

// 卡牌接口定义
interface Card {
  name: string
  race: string
  cost: number
  amount: number
  CE: number
}

// 购牌推荐接口
export interface PurchaseAdvice {
  recommendedCards: RecommendedCard[]
  strategy: string
  reasoning: string
}

// 推荐卡牌接口
interface RecommendedCard {
  name: string
  priority: number // 1-5，5为最高优先级
  reason: string
  cost: number
  race: string
  CE: number
  amount: number
}

// 生成购牌推荐
export function generatePurchaseAdvice(
  positiveCards: string[],
  negativeCards: string[]
): PurchaseAdvice {
  const allCards = getAllCards()
  const possibleCardNames = calculatePossibleCards(positiveCards, negativeCards)
  
  // 如果没有任何约束条件
  if (positiveCards.length === 0 && negativeCards.length === 0) {
    return {
      recommendedCards: [],
      strategy: '探索阶段',
      reasoning: '当前没有任何线索，建议先购买一些不同种族和CE范围的卡牌来获取信息。'
    }
  }
  
  // 如果可能的卡牌数量很少（≤2张），进入确认阶段
  if (possibleCardNames.length <= 2 && possibleCardNames.length > 0) {
    const recommendedCards = possibleCardNames.map(cardName => {
      const card = getCardInfo(cardName)!
      return {
        name: cardName,
        priority: 5,
        reason: '高概率目标卡牌',
        cost: card.cost,
        race: card.race,
        CE: card.CE,
        amount: card.amount
      }
    })
    
    return {
      recommendedCards,
      strategy: '确认阶段',
      reasoning: `目标范围已缩小到${possibleCardNames.length}张卡牌，可以开始猜测。`
    }
  }
  
  // 如果没有可能的卡牌，说明约束条件有冲突
  if (possibleCardNames.length === 0) {
    return {
      recommendedCards: [],
      strategy: '重新评估',
      reasoning: '当前的正面和负面卡牌组合没有找到匹配的目标，建议重新检查已添加的卡牌。'
    }
  }
  
  // 根据可能卡牌范围动态选择推荐策略
  let recommendedCards: RecommendedCard[] = []
  
  if (possibleCardNames.length <= 5 && possibleCardNames.length > 1) {
    // 精确区分阶段：只使用精确区分策略
    // 注意：possibleCards来自cord.json，但推荐时使用card2.json的完整数据
    const cordCards = getCordCards()
    const possibleCards = cordCards.filter(card => possibleCardNames.includes(card.name))
    const precisionCards = findPrecisionCards(allCards, possibleCards, positiveCards, negativeCards)
    recommendedCards = precisionCards
  } else if (possibleCardNames.length <= 10) {
    // 精确定位阶段：主要使用战略性卡牌，少量探索性卡牌
    const strategicCards = findStrategicCards(allCards, possibleCardNames, positiveCards, negativeCards)
    recommendedCards = [...strategicCards]
  } else if (possibleCardNames.length <= 50) {
    // 缩小范围阶段：平衡使用战略性和探索性卡牌
    const strategicCards = findStrategicCards(allCards, possibleCardNames, positiveCards, negativeCards)
    recommendedCards = [...strategicCards]
  } else {
    // 广泛探索阶段：主要使用探索性卡牌
    const strategicCards = findStrategicCards(allCards, possibleCardNames, positiveCards, negativeCards)
    recommendedCards = [...strategicCards]
  }
  
  // 去重并按优先级排序
  const uniqueCards = Array.from(new Map(recommendedCards.map(card => [card.name, card])).values())
  uniqueCards.sort((a, b) => b.priority - a.priority)
  
  // 只返回前8张推荐卡牌
  const finalRecommendations = uniqueCards
  
  let strategy = '缩小范围'
  let reasoning = `当前有${possibleCardNames.length}张可能的目标卡牌。推荐购买能够有效缩小搜索范围的卡牌。`
  
  if (possibleCardNames.length > 50) {
    strategy = '广泛探索'
    reasoning = '目标范围较大，建议购买不同种族和CE范围的卡牌来快速获取更多信息。'
  } else if (possibleCardNames.length <= 5 && possibleCardNames.length > 1) {
    strategy = '精确区分'
    reasoning = '目标范围已缩小到少数几张卡牌，推荐购买与它们共同特征不同的卡牌来精确区分。'
  } else if (possibleCardNames.length <= 10) {
    strategy = '精确定位'
    reasoning = '目标范围已经较小，建议购买高概率的目标卡牌或能够进一步缩小范围的关键卡牌。'
  }
  
  return {
    recommendedCards: finalRecommendations,
    strategy,
    reasoning
  }
}

// 寻找战略性卡牌（能够最大化缩小搜索范围）
function findStrategicCards(
  allCards: Card[],
  possibleCardNames: string[],
  positiveCards: string[],
  negativeCards: string[]
): RecommendedCard[] {
  const strategicCards: RecommendedCard[] = []
  // 注意：possibleCards来自cord.json，allCards来自card2.json
  const cordCards = getCordCards()
  const possibleCards = cordCards.filter(card => possibleCardNames.includes(card.name))
  
  // 注意：精确区分策略现在在主函数中处理，这里不再重复调用
  
  // 分析可能卡牌的分布
  const raceDistribution = new Map<string, number>()
  const ceRanges = new Map<string, number>()
  const amountDistribution = new Map<number, number>()
  
  possibleCards.forEach(card => {
    raceDistribution.set(card.race, (raceDistribution.get(card.race) || 0) + 1)
    amountDistribution.set(card.amount, (amountDistribution.get(card.amount) || 0) + 1)
    
    // CE范围分组（每200为一组）
    const ceGroup = Math.floor(card.CE / 200) * 200
    const ceKey = `${ceGroup}-${ceGroup + 199}`
    ceRanges.set(ceKey, (ceRanges.get(ceKey) || 0) + 1)
  })
  
  // 寻找能够有效分割搜索空间的卡牌
  for (const card of allCards) {
    if (positiveCards.includes(card.name) || negativeCards.includes(card.name)) {
      continue
    }
    
    // 计算这张卡牌作为正面卡牌时能排除多少可能性
    const wouldMatch = possibleCards.filter(possibleCard => 
      isMatch(card, possibleCard)
    ).length
    
    // 如果这张卡牌能够有效分割搜索空间
    const effectiveness = Math.min(wouldMatch, possibleCards.length - wouldMatch)
    if (effectiveness > possibleCards.length * 0.2) { // 至少能分割20%的搜索空间
      let priority = 3
      let reason = ''
      
      // 分析能缩小的具体范围
      const reasonParts: string[] = []
      
      // 检查是否能缩小种族范围
      const targetRaces = new Set(possibleCards.map(c => c.race))
      if (targetRaces.size > 1 && targetRaces.has(card.race)) {
        reasonParts.push('缩小种族范围')
      }
      
      // 检查是否能缩小CE范围
      const ceValues = possibleCards.map(c => c.CE)
      const minCE = Math.min(...ceValues)
      const maxCE = Math.max(...ceValues)
      if (maxCE - minCE > 200) {
        const matchingCECards = possibleCards.filter(c => Math.abs(c.CE - card.CE) <= 200)
        if (matchingCECards.length > 0 && matchingCECards.length < possibleCards.length) {
          reasonParts.push('缩小CE范围')
        }
      }
      
      // 检查是否能缩小单位数量范围
      const amounts = new Set(possibleCards.map(c => c.amount))
      if (amounts.size > 1 && amounts.has(card.amount)) {
        reasonParts.push('缩小单位数量')
      }
      
      reason = reasonParts.length > 0 ? reasonParts.join('，') : '测试匹配条件'
      
      // 低成本卡牌优先级更高
      if (card.cost <= 2) {
        priority += 1
      }
      
      // 如果能够测试主要种族分布
      if (raceDistribution.get(card.race)! > possibleCards.length * 0.3) {
        priority += 1
      }
      
      strategicCards.push({
        name: card.name,
        priority,
        reason,
        cost: card.cost,
        race: card.race,
        CE: card.CE,
        amount: card.amount
      })
    }
  }
  
  return strategicCards
}

// 寻找精确区分卡牌（当可能卡牌数量很少时使用）
function findPrecisionCards(
  allCards: Card[],
  possibleCards: Card[],
  positiveCards: string[],
  negativeCards: string[]
): RecommendedCard[] {
  const precisionCards: RecommendedCard[] = []
  
  // 注意：possibleCards来自cord.json，allCards来自card2.json
  // 这样可以确保可能区显示的是cord.json的卡牌，但推荐的是card2.json的完整卡牌库
  
  // 分析可能卡牌的共同特征
  const races = new Set(possibleCards.map(c => c.race))
  const amounts = new Set(possibleCards.map(c => c.amount))
  const ceValues = possibleCards.map(c => c.CE)
  const minCE = Math.min(...ceValues)
  const maxCE = Math.max(...ceValues)
  const ceRange = maxCE - minCE
  
  // 判断共同特征的数量
  let commonFeatures = 0
  let commonRace = ''
  let commonAmount = -1
  let inSameCERange = false
  
  // 检查是否有共同种族
  if (races.size === 1) {
    commonFeatures++
    commonRace = Array.from(races)[0]
  }
  
  // 检查是否有共同数量
  if (amounts.size === 1) {
    commonFeatures++
    commonAmount = Array.from(amounts)[0]
  }
  
  // 检查是否在相近的CE范围内（差值≤300）
  if (ceRange <= 400) {
    commonFeatures++
    inSameCERange = true
  }
  
  // 当有1个或以上共同特征时，推荐与这些特征不同的卡牌
  if (commonFeatures >= 1) {
    for (const card of allCards) {
      if (positiveCards.includes(card.name) || negativeCards.includes(card.name)) {
        continue
      }
      
      const reasons: string[] = []
       let isValidRecommendation = true
       
       // 核心判断条件：根据共同特征数量调整推荐策略
       
       if (commonFeatures >= 2) {
         // 多个共同特征时，推荐的卡牌必须与所有唯一性条件不同
         
         // 如果可能区有唯一种族，推荐卡牌必须不是这个种族
         if (races.size === 1 && commonRace && card.race === commonRace) {
           isValidRecommendation = false
         } else if (races.size === 1 && commonRace) {
           reasons.push(`不同种族(${card.race}vs${commonRace})`)
         }
         
         // 如果可能区有唯一CE区间，推荐卡牌必须不在这个区间内
         if (inSameCERange && card.CE >= minCE - 200 && card.CE <= maxCE + 200) {
           isValidRecommendation = false
         } else if (inSameCERange) {
           reasons.push(`不同CE范围(${card.CE}vs${minCE}-${maxCE})`)
         }
         
         // 推荐的卡牌必须满足可能区的数量要求
         if (!amounts.has(card.amount)) {
           isValidRecommendation = false
         } else {
           reasons.push(`符合数量要求(${card.amount})`)
         }
       } else {
          // 只有一个共同特征时，放宽推荐条件
          let hasValidDifference = false
          
          // 如果可能区有唯一种族，优先推荐不同种族的卡牌
          if (races.size === 1 && commonRace && card.race !== commonRace) {
            hasValidDifference = true
            reasons.push(`不同种族(${card.race}vs${commonRace})`)
          }
          
          // 如果可能区有唯一数量，推荐不同数量的卡牌（种族可以相同）
          if (amounts.size === 1 && commonAmount !== -1 && card.amount !== commonAmount) {
            hasValidDifference = true
            reasons.push(`不同数量(${card.amount}vs${commonAmount})`)
            // 当种族不是唯一特征时，允许推荐相同种族的卡牌
            if (races.size > 1) {
              reasons.push(`种族匹配可能性`)
            }
          }
          
          // 如果可能区在相近CE范围内，推荐CE差异较大的卡牌（种族可以相同）
          if (inSameCERange && (card.CE < minCE - 200 || card.CE > maxCE + 200)) {
            hasValidDifference = true
            reasons.push(`不同CE范围(${card.CE}vs${minCE}-${maxCE})`)
            // 当种族不是唯一特征时，允许推荐相同种族的卡牌
            if (races.size > 1) {
              reasons.push(`种族匹配可能性`)
            }
          }
          
          // 至少要有一个明显的区分特征
          if (!hasValidDifference) {
            isValidRecommendation = false
          }
        }
      
      // 只有满足所有条件的卡牌才会被推荐
       if (isValidRecommendation) {
         let priority = 3 // 基础优先级
         
         if (commonFeatures >= 2) {
           // 多个共同特征时的优先级计算
           priority = 5
           
           // 如果有唯一数量，且推荐卡牌的数量与之不同，优先级更高
           if (commonAmount !== -1 && card.amount !== commonAmount) {
             priority = 5
             reasons.push(`不同数量(${card.amount}vs${commonAmount})`)
             reasons.push('精确区分目标')
           } else if (commonAmount !== -1) {
             priority = 4
             reasons.push('部分匹配特征')
           } else {
             priority = 4
             reasons.push('完全不同特征')
           }
         } else {
            // 单个共同特征时的优先级计算
            priority = 4
            
            // 根据区分特征的重要性调整优先级
            if (races.size === 1 && commonRace && card.race !== commonRace) {
              priority = 5 // 种族区分最重要
              reasons.push('种族精确区分')
            } else if (amounts.size === 1 && commonAmount !== -1 && card.amount !== commonAmount) {
              if (races.size > 1) {
                priority = 5 // 数量区分且种族匹配可能性
                reasons.push('数量区分+种族匹配')
              } else {
                priority = 4 // 仅数量区分
                reasons.push('数量精确区分')
              }
            } else if (inSameCERange && (card.CE < minCE - 200 || card.CE > maxCE + 200)) {
              if (races.size > 1) {
                priority = 4 // CE区分且种族匹配可能性
                reasons.push('CE区分+种族匹配')
              } else {
                priority = 3 // 仅CE区分
                reasons.push('CE范围区分')
              }
            }
          }
         
         // 低成本卡牌优先级更高
         if (card.cost <= 2) {
           priority = Math.min(5, priority + 1)
         }
        
        precisionCards.push({
          name: card.name,
          priority,
          reason: reasons.join('，'),
          cost: card.cost,
          race: card.race,
          CE: card.CE,
          amount: card.amount
        })
      }
    }
  }
  
  // 按优先级排序，返回前8张
  return precisionCards
    .sort((a, b) => b.priority - a.priority)
}


// 判断两张卡牌是否匹配（与guess.ts中的逻辑一致）
function isMatch(card1: Card, card2: Card): boolean {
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

// 获取快速推荐（简化版本，用于实时显示）
export function getQuickAdvice(
  positiveCards: string[],
  negativeCards: string[]
): string[] {
  const advice = generatePurchaseAdvice(positiveCards, negativeCards)
  return advice.recommendedCards
    .slice(0, 5)
    .map(card => card.name)
}