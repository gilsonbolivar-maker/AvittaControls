export type ActivityStatus = 'planejada' | 'em_foco' | 'cumprida' | "desistida" | "interrompida";

export type MilestoneKey = 25 | 50 | 75 | 100;

export interface EmergencyEvent {
  id: string;
  startedAt: string; // ISO
  endedAt?: string; // ISO
  durationSeconds: number;
  timedOut: boolean; // true if exceeded 10 minutes
}

export interface Activity {
  id: string;
  title: string; // Qual atividade vou executar
  purpose: string; // Qual o propósito
  finishCriteria: string; // Como desejo finalizar
  durationMinutes: number; // Duração definida (minutos)
  online?: boolean;
  scheduledTime?: string; // HH:mm (opcional)
  date: string; // YYYY-MM-DD
  status: ActivityStatus;
  elapsedSeconds: number;
  reachedPercent: number; // 0..100+ (clamped display 0..100)
  milestonesShown: MilestoneKey[];
  emergencies: EmergencyEvent[];
  feelingNote?: string; // "Como está se sentindo?" (opcional em desistência)
  createdAt: string;
  finishedAt?: string;
  isExample?: boolean;
  proofId?: string;
  importKey?: string;
  googleOwner?: string;
  googleId?: string;
  googleCancelled?: boolean;
}

export interface AppSettings {
  soundEnabled: boolean;
}

export interface AppData {
  activities: Activity[];
  settings: AppSettings;
}

export type AppView = 'disciplina' | 'evolucao' | 'hoje' | 'definir' | 'historico' | 'ajustes';

export const DURATION_PRESETS = [15, 25, 40, 60] as const;

export const EMERGENCY_LIMIT_SECONDS = 10 * 60; // 10 minutes
