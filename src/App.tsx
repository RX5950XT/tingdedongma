// Screen state machine: home → prompt → live → report (SPEC §3.1: simple state machine instead of a router).
import { useCallback, useEffect, useState } from 'react';
import { prefetchSession } from './api/client';
import type { Scenario } from './content/topics';
import { COPY } from './copy';
import { Home } from './screens/Home';
import { Live } from './screens/Live';
import { Prompt } from './screens/Prompt';
import { Report } from './screens/Report';
import type { SegmentResult } from './shared/api';
import { Practice } from './state/practice';

type Screen =
  | { name: 'home' }
  | { name: 'prompt'; scenario: Scenario }
  | { name: 'live'; scenario: Scenario; prediction: number | null; practice: Practice }
  | { name: 'report'; scenario: Scenario; prediction: number | null; results: SegmentResult[] };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen.name]);

  const start = useCallback((scenario: Scenario, prediction: number | null) => {
    setStarting(true);
    setMicError(null);
    prefetchSession();
    Practice.start(scenario)
      .then((practice) => setScreen({ name: 'live', scenario, prediction, practice }))
      .catch((e: unknown) => {
        const denied = e instanceof DOMException && ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e.name);
        setMicError(denied ? COPY.micDenied : COPY.micFailed);
        setScreen({ name: 'prompt', scenario });
      })
      .finally(() => setStarting(false));
  }, []);

  const finish = useCallback(async () => {
    if (screen.name !== 'live' || finishing) return;
    setFinishing(true);
    const st = await screen.practice.finish();
    const results = st.rows.flatMap((r) => (r.status === 'done' && r.result ? [r.result] : []));
    setFinishing(false);
    setScreen({ name: 'report', scenario: screen.scenario, prediction: screen.prediction, results });
  }, [screen, finishing]);

  switch (screen.name) {
    case 'home':
      return <Home onPick={(scenario) => setScreen({ name: 'prompt', scenario })} />;
    case 'prompt':
      return (
        <Prompt
          scenario={screen.scenario}
          starting={starting}
          micError={micError}
          onBack={() => setScreen({ name: 'home' })}
          onStart={(prediction) => start(screen.scenario, prediction)}
        />
      );
    case 'live':
      return <Live practice={screen.practice} scenario={screen.scenario} finishing={finishing} onFinish={() => void finish()} />;
    case 'report':
      return (
        <Report
          scenario={screen.scenario}
          prediction={screen.prediction}
          results={screen.results}
          onRetry={() => start(screen.scenario, screen.prediction)}
          onHome={() => setScreen({ name: 'home' })}
        />
      );
  }
}
