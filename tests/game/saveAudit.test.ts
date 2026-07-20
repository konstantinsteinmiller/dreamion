// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, reloadEpicState, flushPersist, getState } from '@/use/useEpicState'
import * as keys from '@/keys'

// systems
import { playerStats, setAttribute, setSkill, resetPlayerStats, reloadPlayerStats } from '@/game/stats'
import { addItem, countOf, clearInventory, reloadInventory, equipmentSlots } from '@/game/systems/inventory'
import { equipItem, reloadEquipment, equippedSlotOf } from '@/game/systems/equipment'
import { defineMobsi, unlockMobsi, mobsiState, reloadMobsi, __resetMobsi } from '@/game/systems/mobsi'
import { defineVein, mineStep, veinState, reloadMining, __resetMining } from '@/game/systems/mining'
import { defineTree, chopStep, treeState, reloadLumber, __resetLumber } from '@/game/systems/lumber'
import { learnRecipe, knowsRecipe, reloadCookbook, __resetCookbook } from '@/game/systems/cookbook'
import { registerDialogue, startDialogue, advanceDialogue, currentLine, currentChoices, selectChoice, reloadDialogueStore, dialogueFlag, __resetDialogue } from '@/game/systems/dialogue'
import { startTrade, addToBuy, confirmTrade, merchantOffer, reloadMerchants, __resetMerchants } from '@/game/systems/trade'
import { reportCrime, isFactionHostile, factionFine, reloadCrime, __resetCrime } from '@/game/systems/crime'
import { startQuest, addQuestEntry, setQuestState, questState, questStore, reloadQuests, __resetQuests } from '@/game/systems/quests'
import { advanceChapter, chapter, reloadChapter, __resetChapter } from '@/game/systems/chapter'
import { addGold, goldCount } from '@/game/systems/inventory'

/**
 * P13 SAVE AUDIT — every `g2_*` state key must round-trip through
 * `dreamion_state`. We mutate every gameplay system, flush to localStorage,
 * simulate a fresh session (`reloadEpicState` re-reads the blob), then call
 * each system's `reload*()` and assert the state survived. This is the
 * regression guard for cloud-save hydration.
 */

const resetAll = (): void => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  __resetMobsi()
  __resetMining()
  __resetLumber()
  __resetCookbook()
  __resetDialogue()
  __resetMerchants()
  __resetCrime()
  __resetQuests()
  __resetChapter()
}

/** Simulate closing + reopening the game: flush, wipe in-memory blob, rebuild
 *  from localStorage, then re-hydrate every system. */
const reloadEverything = (): void => {
  flushPersist()
  reloadEpicState()
  reloadPlayerStats()
  reloadInventory()
  reloadEquipment()
  reloadMobsi()
  reloadMining()
  reloadLumber()
  reloadCookbook()
  reloadDialogueStore()
  reloadMerchants()
  reloadCrime()
  reloadQuests()
  reloadChapter()
}

beforeEach(resetAll)

describe('P13 save audit — all g2_* keys round-trip', () => {
  it('every g2_* key is registered in keys.ts', () => {
    const g2Keys = Object.entries(keys)
      .filter(([k, v]) => k.startsWith('G2_') && typeof v === 'string')
      .map(([, v]) => v as string)
    // the systems we persist
    expect(g2Keys).toEqual(
      expect.arrayContaining([
        'g2_stats', 'g2_inventory', 'g2_equipment', 'g2_mobsi', 'g2_mining',
        'g2_lumber', 'g2_cookbook', 'g2_dialogue', 'g2_merchants', 'g2_crime',
        'g2_quests', 'g2_chapter'
      ])
    )
  })

  /** `arrayContaining` above asserts a FLOOR — it can never fail on a key that
   *  was forgotten. The real guard against a system that persists but is never
   *  re-hydrated is a round-trip like this one, per system. */
  it('learned cooking recipes survive a reload', () => {
    learnRecipe('cookHeartyRoast')
    expect(knowsRecipe('cookHeartyRoast')).toBe(true)
    reloadEverything()
    expect(knowsRecipe('cookHeartyRoast')).toBe(true)
    expect(knowsRecipe('brewArcaneBroth')).toBe(false)
  })

  it('mined-out ore veins survive a reload', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'auditVein', kind: 'iron', yields: 1 })
    // three swings = one ore = a dry seam. `() => 1` pins the rich-strike roll
    // off, or a 15% rich roll would spare the seam and flake this test.
    const plain = () => 1
    mineStep('auditVein', plain); mineStep('auditVein', plain); mineStep('auditVein', plain)
    expect(veinState('auditVein')?.remaining).toBe(0)
    reloadEverything()
    expect(veinState('auditVein')?.remaining).toBe(0)
  })

  it('felled trees survive a reload', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 'auditTree', kind: 'pine', stems: 1 })
    // four strikes = one stem = a felled tree. `() => 1` pins the sound-wood
    // roll off, or a 12% roll would spare the trunk and flake this test.
    const plain = () => 1
    for (let i = 0; i < 4; i++) chopStep('auditTree', plain)
    expect(treeState('auditTree')?.remaining).toBe(0)
    reloadEverything()
    expect(treeState('auditTree')?.remaining).toBe(0)
  })

  it('stats + skills survive a reload', () => {
    setAttribute('strength', 42)
    setAttribute('lp', 15)
    setSkill('oneHand', 55)
    setAttribute('magicCircle', 2)
    reloadEverything()
    expect(playerStats.value.strength).toBe(42)
    expect(playerStats.value.lp).toBe(15)
    expect(playerStats.value.skills.oneHand).toBe(55)
    expect(playerStats.value.magicCircle).toBe(2)
  })

  it('inventory + gold + equipment survive a reload', () => {
    addItem('itmw_swordShort', 1)
    addItem('itpo_potionHp', 5)
    addGold(777)
    equipItem('itmw_swordShort')
    reloadEverything()
    expect(countOf('itpo_potionHp')).toBe(5)
    expect(goldCount.value).toBe(777)
    expect(equippedSlotOf('itmw_swordShort')).not.toBeNull()
  })

  it('mobsi (chest) unlock + open state survives a reload', () => {
    defineMobsi({ id: 'auditChest', kind: 'chest', lock: true, loot: [{ id: 'itmi_gold', count: 50 }] })
    unlockMobsi('auditChest')
    reloadEverything()
    expect(mobsiState('auditChest')?.unlocked).toBe(true)
  })

  it('dialogue told-flags + quest flags survive a reload', () => {
    registerDialogue({
      id: 'audit_info', npcId: 'npc-audit', nr: 1, important: true,
      run: (api) => { api.setFlag('audit_flag', true); api.say('npc', 'x') },
      descriptionKey: 'x'
    })
    registerDialogue({ id: 'audit_exit', npcId: 'npc-audit', nr: 999, permanent: true, descriptionKey: 'exit', run: (a) => a.end() })
    startDialogue({ npcId: 'npc-audit', npcName: 'Audit' })
    while (currentLine.value) advanceDialogue()
    reloadEverything()
    expect(dialogueFlag('audit_flag', false)).toBe(true)
    // once-told important info should not replay (told persisted)
    registerDialogue({
      id: 'audit_info', npcId: 'npc-audit', nr: 1, important: true,
      run: (api) => api.say('npc', 'x'), descriptionKey: 'x'
    })
    registerDialogue({ id: 'audit_exit', npcId: 'npc-audit', nr: 999, permanent: true, descriptionKey: 'exit', run: (a) => a.end() })
    startDialogue({ npcId: 'npc-audit', npcName: 'Audit' })
    // only the permanent EXIT remains selectable
    expect(currentChoices.value.map((c) => c.descriptionKey)).toEqual(['exit'])
  })

  it('merchant depleted stock survives a reload', () => {
    addGold(2000)
    startTrade('edgar', 'Edgar')
    addToBuy('itmw_swordShort', 2)
    confirmTrade()
    reloadEverything()
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'itmw_swordShort')).toBeUndefined()
  })

  it('crime registry + hostility survive a reload', () => {
    reportCrime('townsfolk', 'assault')
    reportCrime('townsfolk', 'murder')
    reloadEverything()
    expect(isFactionHostile('townsfolk')).toBe(true)
    expect(factionFine('townsfolk')).toBe(500 + 1000)
  })

  it('quest topics + entries + state survive a reload', () => {
    startQuest('q_audit', 'quest.audit.name', 'quest.audit.e1')
    addQuestEntry('q_audit', 'quest.audit.e2')
    setQuestState('q_audit', 'success', 'quest.audit.done')
    reloadEverything()
    expect(questState('q_audit')).toBe('success')
    expect(questStore.value['q_audit']?.entries.length).toBe(3) // e1 + e2 + final
  })

  it('chapter number survives a reload', () => {
    advanceChapter(3)
    reloadEverything()
    expect(chapter.value).toBe(3)
  })

  it('a full mixed save survives one round-trip intact', () => {
    setAttribute('dexterity', 33)
    addItem('itrw_bowShort')
    addGold(100)
    reportCrime('mages', 'theft')
    startQuest('q_mix', 'n', 'e1')
    advanceChapter(2)
    const blobBefore = JSON.stringify(getState('g2_stats'))
    reloadEverything()
    expect(playerStats.value.dexterity).toBe(33)
    expect(countOf('itrw_bowShort')).toBe(1)
    expect(isFactionHostile('mages')).toBe(true)
    expect(questState('q_mix')).toBe('running')
    expect(chapter.value).toBe(2)
    expect(JSON.stringify(getState('g2_stats'))).toBe(blobBefore)
  })
})
