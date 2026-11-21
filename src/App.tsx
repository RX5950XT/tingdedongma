// Screen state machine: home → prompt → live → report (SPEC §3.1: simple state machine instead of a router).
import { useCallback, useEffect, useState } from 'react';
import { prefetchSession } from './api/client';
import { TOPICS, type TopicId } from './content/topics';
import { COPY } from './copy';
import { Home } from './screens/Home';
import { Live } from './screens/Live';
import { Prompt } from './screens/Prompt';
import { Report } from './screens/Report';
import type { SegmentResult } from './shared/api';
import { Practice } from './state/practice';

type Screen =
  | { name: 'home' }
  | { name: 'prompt'; topic: TopicId }
  | { name: 'live'; topic: TopicId; prediction: number | null; practice: Practice }
  | { name: 'report'; topic: TopicId; prediction: number | null; results: SegmentResult[] };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen.name]);

  const start = useCallback((topic: TopicId, prediction: number | null) => {
    setStarting(true);
    setMicError(null);
    prefetchSession();
    Practice.start(topic, TOPICS[topic].audience)
      .then((practice) => setScreen({ name: 'live', topic, prediction, practice }))
      .catch((e: unknown) => {
        const denied = e instanceof DOMException && ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e.name);
        setMicError(denied ? COPY.micDenied : COPY.micFailed);
        setScreen({ name: 'prompt', topic });
      })
      .finally(() => setStarting(false));
  }, []);

  const finish = useCallback(async () => {
    if (screen.name !== 'live' || finishing) return;
    setFinishing(true);
    const st = await screen.practice.finish();
    const results = st.rows.flatMap((r) => (r.status === 'done' && r.result ? [r.result] : []));
    setFinishing(false);
    setScreen({ name: 'report', topic: screen.topic, prediction: screen.prediction, results });
  }, [screen, finishing]);

  switch (screen.name) {
    case 'home':
      return <Home onPick={(topic) => setScreen({ name: 'prompt', topic })} />;
    case 'prompt':
      return (
        <Prompt
          topic={screen.topic}
          starting={starting}
          micError={micError}
          onBack={() => setScreen({ name: 'home' })}
          onStart={(prediction) => start(screen.topic, prediction)}
        />
      );
    case 'live':
      return <Live practice={screen.practice} topic={screen.topic} finishing={finishing} onFinish={() => void finish()} />;
    case 'report':
      return (
        <Report
          topic={screen.topic}
          prediction={screen.prediction}
          results={screen.results}
          onRetry={() => start(screen.topic, screen.prediction)}
          onHome={() => setScreen({ name: 'home' })}
        />
      );
  }
}
