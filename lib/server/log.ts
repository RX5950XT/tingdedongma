// Privacy-safe logger (SPEC §12.1). Only numbers and fixed identifiers are accepted,
// so transcripts / audio / candidates cannot be logged by accident.
type Route = 'health' | 'segment' | 'followup' | 'report' | 'describe' | 'tts' | 'session';
type Step = 'chat' | 'decisions' | 'tts' | 'total';

interface LogEvent {
  route: Route;
  step?: Step;
  seq?: number;
  model?: `${string}/${string}`;
  ms?: number;
  status?: number;
  cost?: number;
}

export function log(event: LogEvent): void {
  console.log(JSON.stringify({ t: Date.now(), ...event }));
}
