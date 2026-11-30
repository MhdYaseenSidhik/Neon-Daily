type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent';

export const critTone = (c: string): Tone => (c === 'VITAL' ? 'danger' : c === 'ESSENTIAL' ? 'warning' : 'neutral');
export const statusTone = (s: string): Tone => (s === 'CRITICAL_SHORTAGE' ? 'danger' : s === 'UNDERSTOCK' ? 'warning' : 'success');
export const priorityTone = (p: string): Tone => (p === 'HIGH' ? 'danger' : p === 'MEDIUM' ? 'warning' : 'neutral');
