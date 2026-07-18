export interface SleepStage { level: 'deep' | 'light' | 'rem' | 'wake'; minutes: number }
export interface SleepNight {
  date: string; // YYYY-MM-DD, the morning/wake date
  start: string; end: string; // ISO timestamps
  minutesAsleep: number; timeInBed: number; efficiency?: number;
  stages: SleepStage[]; score?: number; restingHR?: number;
}
export interface DailyMetrics {
  date: string; // YYYY-MM-DD
  restingHR?: number; hrv?: number; hrvType?: 'rmssd' | 'sdnn';
  sleepMinutes?: number; sleepScore?: number;
  steps?: number; activeCalories?: number; azm?: number;
  spo2?: number; respiratoryRate?: number;
  weightKg?: number; bodyFatPct?: number; vo2max?: number;
}
export interface Marker { date: string; label: string; kind: 'warning' | 'danger' | 'positive' | 'info' }
export interface Workout { date: string; type: string; minutes: number; calories?: number; avgHR?: number; distanceKm?: number }
export interface HealthDataset {
  source: 'google-health' | 'apple-health' | 'demo';
  displayName: string; timezone?: string;
  dateRange: { start: string; end: string };
  daily: DailyMetrics[]; nights: SleepNight[]; workouts: Workout[]; markers: Marker[];
}
export interface RecoveryDay {
  date: string; score: number; zone: 'green' | 'amber' | 'red';
  components: { hrv?: number; rhr?: number; sleep?: number };
  hrv?: number; hrvBaseline?: number; restingHR?: number; rhrBaseline?: number; sleepDebtMin?: number;
}
export interface RecoveryReport { days: RecoveryDay[]; latest?: RecoveryDay; baselineWindow: number; notes: string[] }
