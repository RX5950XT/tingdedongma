// Screen state machine (SPEC §3.1: a simple state machine instead of a router):
// home → prompt → live → report → (retry) live → compare;  report/compare → card;  describe_picture → describe.
// The demo (SPEC §12.3) runs the same screens with hard-coded data and no mic or API.
import { useCallback, useEffect, useRef, useState } from 'react';
import { prefetchSession } from './api/client';
import { DEMO, demoTopicOf, type DemoTopic } from './data/demoFixtures';
import { EXPERTS, type ExpertId } from './data/experts';
import { presetScenario, type Scenario } from './content/topics';
import { COPY } from './copy';
import type { CardData } from './lib/card';
import { toUtterances, type Utterance } from './lib/utterances';
import { Compare } from './screens/Compare';
import { DescribeReport } from './screens/DescribeReport';
import { Home } from './screens/Home';
import { Live } from './screens/Live';
import { Prompt } from './screens/Prompt';
import { Report } from './screens/Report';
import { WordCard } from './screens/WordCard';
import { DemoPractice } from './state/demo';
import { Practice, type PracticeLike } from './state/practice';

interface Attempt {
  /** The previous try; set on retries, which end in the comparison. */
  before?: Utterance[];
  /** Expert script read aloud on this try (SPEC §4.8-2). */
  script?: string;
  /** This chain started from an expert script (the report's retry becomes "now in your own words"). */
  expert?: boolean;
  demo?: DemoTopic;
}

type Screen =
  | { name: 'home' }
  | { name: 'prompt'; scenario: Scenario }
  | { name: 'live'; scenario: Scenario; prediction: number | null; practice: PracticeLike; attempt: Attempt }
  | { name: 'report'; scenario: Scenario; prediction: number | null; run: Utterance[]; attempt: Attempt }
  | { name: 'compare'; scenario: Scenario; prediction: number | null; before: Utterance[]; after: Utterance[]; attempt: Attempt }
  | { name: 'describe'; scenario: Scenario; prediction: number | null; run: Utterance[]; previous: number | null }
  | { name: 'card'; card: CardData; demo: boolean; back: Screen };

const hintsOf = (run: Utterance[]) => [...new Set(run.flatMap((u) => u.marks.map((m) => m.alternatives[0]).filter(Boolean)))].slice(0, 6);

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  /** Mode 2: covered elements of the latest try, shown as "last time" on the next one. */
  const describeScore = useRef<number | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen.name]);

  const start = useCallback((scenario: Scenario, prediction: number | null, attempt: Attempt = {}) => {
    if (attempt.demo) {
      const fx = DEMO[attempt.demo];
      setScreen({ name: 'live', scenario, prediction, practice: new DemoPractice(attempt.before ? fx.second : fx.first), attempt });
      return;
    }
    setStarting(true);
    setMicError(null);
    prefetchSession();
    Practice.start(scenario)
      .then((practice) => setScreen({ name: 'live', scenario, prediction, practice, attempt }))
      .catch((e: unknown) => {
        const denied = e instanceof DOMException && ['NotAllowedError', 'NotFoundError', 'SecurityError'].includes(e.name);
        setMicError(denied ? COPY.micDenied : COPY.micFailed);
        setScreen({ name: 'prompt', scenario });
      })
      .finally(() => setStarting(false));
  }, []);

  const demo = useCallback(
    (from: Scenario | null, prediction: number | null = null) => {
      const topic = demoTopicOf(from?.topic ?? 'sanhao');
      start(presetScenario(topic), prediction, { demo: topic });
    },
    [start],
  );

  const finish = useCallback(async () => {
    if (screen.name !== 'live' || finishing) return;
    setFinishing(true);
    const st = await screen.practice.finish();
    setFinishing(false);
    const run = toUtterances(st.rows);
    const { scenario, prediction, attempt } = screen;
    if (scenario.topic === 'describe_picture') {
      setScreen({ name: 'describe', scenario, prediction, run, previous: describeScore.current });
      describeScore.current = null;
    } else if (attempt.before) setScreen({ name: 'compare', scenario, prediction, before: attempt.before, after: run, attempt });
    else setScreen({ name: 'report', scenario, prediction, run, attempt });
  }, [screen, finishing]);

  const onScore = useCallback((n: number) => {
    describeScore.current = n;
  }, []);

  const home = () => setScreen({ name: 'home' });
  const pick = (scenario: Scenario) => {
    setMicError(null);
    describeScore.current = null;
    setScreen({ name: 'prompt', scenario });
  };

  switch (screen.name) {
    case 'home':
      return <Home onPick={pick} onDemo={() => demo(null)} />;
    case 'prompt':
      return (
        <Prompt
          scenario={screen.scenario}
          starting={starting}
          micError={micError}
          onBack={home}
          onStart={(prediction) => start(screen.scenario, prediction)}
          onExpert={(id: ExpertId, prediction) => {
            const e = EXPERTS.find((x) => x.id === id)!;
            start(e.scenario, prediction, { script: e.script, expert: true });
          }}
          onDemo={() => demo(screen.scenario)}
        />
      );
    case 'live':
      return (
        <Live
          practice={screen.practice}
          scenario={screen.scenario}
          finishing={finishing}
          onFinish={() => void finish()}
          onDemo={() => void screen.practice.abort().then(() => demo(screen.scenario, screen.prediction))}
          hints={screen.attempt.before ? hintsOf(screen.attempt.before) : []}
          script={screen.attempt.script}
        />
      );
    case 'report':
      return (
        <Report
          scenario={screen.scenario}
          prediction={screen.prediction}
          run={screen.run}
          demo={screen.attempt.demo ? DEMO[screen.attempt.demo] : null}
          expert={!!screen.attempt.expert}
          onRetry={() => start(screen.scenario, screen.prediction, { before: screen.run, demo: screen.attempt.demo })}
          onCard={(card) => setScreen({ name: 'card', card, demo: !!screen.attempt.demo, back: screen })}
          onPick={pick}
          onHome={home}
        />
      );
    case 'compare':
      return (
        <Compare
          scenario={screen.scenario}
          before={screen.before}
          after={screen.after}
          demo={!!screen.attempt.demo}
          onRetry={() => start(screen.scenario, screen.prediction, { before: screen.after, demo: screen.attempt.demo })}
          onCard={(card) => setScreen({ name: 'card', card, demo: !!screen.attempt.demo, back: screen })}
          onHome={home}
        />
      );
    case 'describe':
      return (
        <DescribeReport
          run={screen.run}
          previous={screen.previous}
          onScore={onScore}
          onRetry={() => start(screen.scenario, screen.prediction)}
          onHome={home}
        />
      );
    case 'card':
      return <WordCard card={screen.card} demo={screen.demo} onBack={() => setScreen(screen.back)} onPick={pick} />;
  }
}
