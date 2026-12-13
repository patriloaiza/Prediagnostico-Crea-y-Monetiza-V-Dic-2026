export type PillarId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5'

export interface AnswerOption {
  id: string
  label: string
  description?: string
  affinity: Record<PillarId, number>
  tags?: string[]
}

export interface Question {
  id: string
  number: number
  title: string
  prompt: string
  helper?: string
  dimension: 'evidence' | 'perception' | 'orientation'
  weight: number
  required: boolean
  options: AnswerOption[]
}

export type Answers = Record<string, string>

export interface PillarScore {
  pillar: PillarId
  score: number
}

export interface AssessmentResult {
  scores: PillarScore[]
  primary: PillarId | null
  secondary: PillarId | null
  confidence: 'alta' | 'media' | 'baja'
  answeredWeight: number
  totalWeight: number
  missingEssentials: string[]
  notes: string[]
}