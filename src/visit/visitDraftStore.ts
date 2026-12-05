import * as SecureStore from '../storage/secureStorage'
import type { PreparationDraftLine } from './visitPreparation'
import type { ResumableVisitStage } from './visitResumeStage'
import { isReturnEditorDraft, type VisitReturnEditorDraft } from './visitReturnEditorDraft'

const SCHEMA_VERSION = 2
const CHUNK_SIZE = 512
const MAX_CLEANUP_GENERATIONS = 16
const MAX_GENERATION_CHUNKS = 2048
let generationSequence = 0

export interface VisitDraftSnapshot {
  schemaVersion: typeof SCHEMA_VERSION
  accountId: string
  visitSessionId: string
  serverVersion: number
  stage: ResumableVisitStage
  drafts: Record<string, PreparationDraftLine>
  secured: Record<string, number>
  pendingSync: boolean
  updatedAt: string
  returnEditor?: VisitReturnEditorDraft
}

interface VisitDraftManifest {
  schemaVersion: typeof SCHEMA_VERSION
  generation: string
  chunkCount: number
  serializedLength: number
}

type CleanupGeneration = Pick<VisitDraftManifest, 'generation' | 'chunkCount'>

export async function readVisitDraft(
  accountId: string,
): Promise<VisitDraftSnapshot | null> {
  const key = keyFor(accountId)
  const storedManifest = await SecureStore.getItemAsync(key)
  if (!storedManifest) return null
  const manifest = parseManifest(storedManifest)
  if (!manifest) {
    await SecureStore.deleteItemAsync(key)
    return null
  }

  const chunks = await Promise.all(
    Array.from({ length: manifest.chunkCount }, (_, index) => (
      SecureStore.getItemAsync(chunkKey(key, manifest.generation, index))
    )),
  )
  if (chunks.some((chunk) => chunk == null)) {
    await clearGeneration(key, manifest).catch(() => undefined)
    return null
  }
  const serialized = chunks.join('')
  if (serialized.length !== manifest.serializedLength) {
    await clearGeneration(key, manifest).catch(() => undefined)
    return null
  }
  try {
    const snapshot: unknown = JSON.parse(serialized)
    if (!isVisitDraftSnapshot(snapshot) || snapshot.accountId !== accountId) {
      throw new Error('Invalid Visit draft snapshot')
    }
    return snapshot
  } catch {
    await clearGeneration(key, manifest).catch(() => undefined)
    return null
  }
}

export async function writeVisitDraft(value: VisitDraftSnapshot): Promise<void> {
  if (!isVisitDraftSnapshot(value)) {
    throw new Error('Cannot persist an invalid Visit draft snapshot')
  }
  const key = keyFor(value.accountId)
  const previousManifestValue = await SecureStore.getItemAsync(key)
  const previousManifest = previousManifestValue
    ? parseManifest(previousManifestValue)
    : null
  const serialized = JSON.stringify(value)
  const chunks = splitChunks(serialized)
  const manifest: VisitDraftManifest = {
    schemaVersion: SCHEMA_VERSION,
    generation: nextGeneration(),
    chunkCount: chunks.length,
    serializedLength: serialized.length,
  }

  if (manifest.chunkCount > MAX_GENERATION_CHUNKS) {
    throw new Error('Visit draft exceeds the bounded storage size')
  }
  const pendingGenerations = await readCleanupGenerations(key)
  if (previousManifest) addGeneration(pendingGenerations, previousManifest)
  // Reconcile abandoned intents before admitting another write. Keep the
  // previous readable generation until the new manifest commits.
  for (const generation of pendingGenerations) {
    if (generation.generation !== previousManifest?.generation) {
      await clearGenerationChunks(key, generation)
    }
  }
  const generations: CleanupGeneration[] = []
  if (previousManifest) addGeneration(generations, previousManifest)
  addGeneration(generations, manifest)
  // Record every key before writing it, including a generation interrupted
  // before its manifest commits. Never forget an acknowledged cleanup failure.
  await SecureStore.setItemAsync(cleanupKey(key), JSON.stringify(generations))

  for (const [index, chunk] of chunks.entries()) {
    await SecureStore.setItemAsync(
      chunkKey(key, manifest.generation, index),
      chunk,
    )
  }
  await SecureStore.setItemAsync(key, JSON.stringify(manifest))
  for (const generation of generations) {
    if (generation.generation !== manifest.generation) {
      await clearGenerationChunks(key, generation)
    }
  }
  // The inventory may retain the verified-absent predecessor. The next write
  // reconciles it before replacing the inventory, keeping publication atomic.
}

export async function clearVisitDraft(accountId: string): Promise<void> {
  const key = keyFor(accountId)
  const storedManifest = await SecureStore.getItemAsync(key)
  const manifest = storedManifest ? parseManifest(storedManifest) : null
  const generations = await readCleanupGenerations(key)
  if (storedManifest && !manifest && generations.length === 0) {
    throw new Error('Cannot verify cleanup of a malformed legacy Visit manifest')
  }
  if (manifest) addGeneration(generations, manifest)
  // Preserve the key inventory until every chunk has an observed absent read.
  if (generations.length) {
    await SecureStore.setItemAsync(cleanupKey(key), JSON.stringify(generations))
  }
  for (const generation of generations) await clearGenerationChunks(key, generation)
  await SecureStore.deleteItemAsync(key)
  if (await SecureStore.getItemAsync(key) !== null) {
    throw new Error('Visit draft manifest remains after deletion')
  }
  await SecureStore.deleteItemAsync(cleanupKey(key))
  if (await SecureStore.getItemAsync(cleanupKey(key)) !== null) {
    throw new Error('Visit draft cleanup inventory remains after deletion')
  }
}

function cleanupKey(key: string) {
  return key.replace('pharmnote.mobile.visit-draft.', 'pharmnote.mobile.visit-draft-cleanup.')
}

async function readCleanupGenerations(key: string): Promise<CleanupGeneration[]> {
  const raw = await SecureStore.getItemAsync(cleanupKey(key))
  if (raw === null) return []
  const value: unknown = JSON.parse(raw)
  if (!Array.isArray(value) || value.length > MAX_CLEANUP_GENERATIONS) {
    throw new Error('Invalid Visit cleanup inventory')
  }
  const generations: CleanupGeneration[] = []
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.generation !== 'string'
      || !/^[a-z0-9]+-[a-z0-9]+$/.test(entry.generation)
      || !Number.isSafeInteger(entry.chunkCount)
      || Number(entry.chunkCount) < 1 || Number(entry.chunkCount) > MAX_GENERATION_CHUNKS) {
      throw new Error('Invalid Visit cleanup generation')
    }
    addGeneration(generations, entry as unknown as CleanupGeneration)
  }
  return generations
}

function addGeneration(generations: CleanupGeneration[], entry: CleanupGeneration) {
  if (!/^[a-z0-9]+-[a-z0-9]+$/.test(entry.generation)
    || !Number.isSafeInteger(entry.chunkCount)
    || entry.chunkCount < 1 || entry.chunkCount > MAX_GENERATION_CHUNKS) {
    throw new Error('Invalid Visit cleanup generation')
  }
  const existing = generations.find((candidate) => candidate.generation === entry.generation)
  if (existing && existing.chunkCount !== entry.chunkCount) {
    throw new Error('Conflicting Visit cleanup generation')
  }
  if (existing) return
  if (generations.length >= MAX_CLEANUP_GENERATIONS) {
    throw new Error('Visit cleanup inventory is full; clear the draft before retrying')
  }
  generations.push({ generation: entry.generation, chunkCount: entry.chunkCount })
}

function isVisitDraftSnapshot(value: unknown): value is VisitDraftSnapshot {
  if (!value || typeof value !== 'object') return false
  const snapshot = value as Partial<VisitDraftSnapshot>
  return snapshot.schemaVersion === SCHEMA_VERSION
    && typeof snapshot.accountId === 'string'
    && typeof snapshot.visitSessionId === 'string'
    && Number.isSafeInteger(snapshot.serverVersion)
    && (snapshot.serverVersion ?? -1) >= 0
    && (snapshot.stage === 'needs'
      || snapshot.stage === 'picking'
      || snapshot.stage === 'cart'
      || snapshot.stage === 'signature')
    && isRecord(snapshot.drafts)
    && Object.values(snapshot.drafts).every(isPreparationDraftLine)
    && isRecord(snapshot.secured)
    && Object.values(snapshot.secured).every((quantity) => (
      typeof quantity === 'number' && Number.isFinite(quantity) && quantity >= 0
    ))
    && typeof snapshot.pendingSync === 'boolean'
    && (snapshot.returnEditor == null || isReturnEditorDraft(snapshot.returnEditor))
    && typeof snapshot.updatedAt === 'string'
    && Number.isFinite(Date.parse(snapshot.updatedAt))
}

function isPreparationDraftLine(value: unknown): value is PreparationDraftLine {
  if (!value || typeof value !== 'object') return false
  const line = value as Partial<PreparationDraftLine>
  return (line.sourceOrderRequestId === undefined || line.sourceOrderRequestId === null || typeof line.sourceOrderRequestId === 'string')
    && typeof line.productVariantId === 'string'
    && (line.lineType === 'sale' || line.lineType === 'return')
    && isNonNegativeNumber(line.requestedQuantity)
    && isNonNegativeNumber(line.securedQuantity)
    && isNonNegativeNumber(line.recommendedUnitPrice)
    && (line.recommendedPriceSourceType == null || typeof line.recommendedPriceSourceType === 'string')
    && (line.recommendedPriceSourceId == null || typeof line.recommendedPriceSourceId === 'string')
    && (line.recommendedPriceReferenceDate == null || typeof line.recommendedPriceReferenceDate === 'string')
    && (line.priceOverriddenByUserId == null || typeof line.priceOverriddenByUserId === 'string')
    && (line.priceOverriddenAt == null || typeof line.priceOverriddenAt === 'string')
    && isNonNegativeNumber(line.unitPrice)
    && (line.priceChangeReason == null || typeof line.priceChangeReason === 'string')
    && (line.note == null || typeof line.note === 'string')
    && (line.originalSalesTransactionDetailId == null || typeof line.originalSalesTransactionDetailId === 'string')
    && (line.returnReasonCode == null || typeof line.returnReasonCode === 'string')
    && (line.unlinkedReturnReason == null || typeof line.unlinkedReturnReason === 'string')
    && (line.remainingReturnQuantity == null || isNonNegativeNumber(line.remainingReturnQuantity))
    && (line.source === 'recent' || line.source === 'master' || line.source === 'added')
    && (line.recentSoldAt == null || typeof line.recentSoldAt === 'string')
    && (line.recentUnitPrice == null || isNonNegativeNumber(line.recentUnitPrice))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseManifest(value: string): VisitDraftManifest | null {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== 'object') return null
    const manifest = parsed as Partial<VisitDraftManifest>
    if (
      manifest.schemaVersion !== SCHEMA_VERSION
      || typeof manifest.generation !== 'string'
      || !/^[a-z0-9]+-[a-z0-9]+$/.test(manifest.generation)
      || !Number.isSafeInteger(manifest.chunkCount)
      || (manifest.chunkCount ?? 0) < 1
      || (manifest.chunkCount ?? 0) > MAX_GENERATION_CHUNKS
      || !Number.isSafeInteger(manifest.serializedLength)
      || (manifest.serializedLength ?? -1) < 0
      || (manifest.serializedLength ?? 0) > (manifest.chunkCount ?? 0) * CHUNK_SIZE
    ) return null
    return manifest as VisitDraftManifest
  } catch {
    return null
  }
}

function splitChunks(value: string): string[] {
  const chunks: string[] = []
  for (let offset = 0; offset < value.length; offset += CHUNK_SIZE) {
    chunks.push(value.slice(offset, offset + CHUNK_SIZE))
  }
  return chunks.length ? chunks : ['']
}

async function clearGeneration(
  key: string,
  manifest: VisitDraftManifest,
): Promise<void> {
  await clearGenerationChunks(key, manifest)
  await SecureStore.deleteItemAsync(key)
}

async function clearGenerationChunks(
  key: string,
  manifest: CleanupGeneration,
): Promise<void> {
  await Promise.all(Array.from({ length: manifest.chunkCount }, (_, index) => (
    SecureStore.deleteItemAsync(chunkKey(key, manifest.generation, index))
  )))
  const remaining = await Promise.all(Array.from({ length: manifest.chunkCount }, (_, index) => (
    SecureStore.getItemAsync(chunkKey(key, manifest.generation, index))
  )))
  if (remaining.some((value) => value !== null)) {
    throw new Error('Visit draft chunks remain after deletion')
  }
}

function nextGeneration() {
  generationSequence += 1
  return `${Date.now().toString(36)}-${generationSequence.toString(36)}`
}

function chunkKey(key: string, generation: string, index: number) {
  return `${key}.${generation}.${index}`
}

function keyFor(accountId: string) {
  return `pharmnote.mobile.visit-draft.${accountId}`
}
