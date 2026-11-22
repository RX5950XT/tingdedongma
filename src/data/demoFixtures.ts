// Demo mode data (SPEC §10.7, §12.3): complete hard-coded practices (first try + retry + report text) for the three
// featured topics. No mic, no AI. Numbers follow the plan: 三好 first 3 words / 2 phrases, retry 1 word / 0.
import type { Mark, MarkKind, ReportResponse } from '../shared/api';
import type { Utterance } from '../lib/utterances';

type MarkSpec = [text: string, kind: MarkKind, alternative: string, unexpected?: boolean];

let seq = 0;
function line(transcript: string, specs: MarkSpec[] = []): Utterance {
  const s = seq++;
  const marks: Mark[] = specs.map(([text, kind, alt, unexpected = false], i) => {
    const start = transcript.indexOf(text);
    if (start < 0) throw new Error(`demo fixture: ${text} not in ${transcript}`);
    return { id: `demo${s}-${i}`, text, start, end: start + text.length, kind, probability: kind === 'jargon' ? 0.95 : 0.8, unexpected, alternatives: [alt] };
  });
  return { seq: s, transcript, marks };
}

interface FixtureSpec {
  first: Utterance[];
  second: Utterance[];
  report: Omit<ReportResponse, 'pressureNotes'> & { pressureNotes: [why: string, rewrite: string][] };
  listenerLine: string;
}

export interface DemoFixture {
  first: Utterance[];
  second: Utterance[];
  report: ReportResponse;
  /** What the listener thinks after the first try. */
  listenerLine: string;
}

export type DemoTopic = 'sanhao' | 'scam' | 'busy_today';

const SPECS: Record<DemoTopic, FixtureSpec> = {
  sanhao: {
    first: [
      line('三好四給其實很簡單，就是身口意的實踐。', [
        ['其實很簡單', 'pressure', '這個有點難，聽不懂隨時問我'],
        ['身口意', 'jargon', '做的事、說的話、心裡想的'],
        ['實踐', 'maybe_jargon', '真的去做', true],
      ]),
      line('這個你們老師應該教過吧？', [['你們老師應該教過吧', 'pressure', '如果還沒學過，我們一起看']]),
      line('像是看到同學難過，就去陪陪他。'),
      line('要有利他的精神，每天都要做到。', [['利他', 'jargon', '為別人著想']]),
    ],
    second: [
      line('三好就是做好事、說好話、存好心。', [['存好心', 'maybe_jargon', '心裡想著對別人好']]),
      line('比如看到同學跌倒，扶他起來，就是做好事。'),
      line('聽不懂隨時問我喔。'),
    ],
    report: {
      bestSentenceIndex: 2,
      praise: '你用「同學難過就去陪他」當例子，是孩子在學校真的會遇到的事，一聽就懂。',
      pressureNotes: [
        ['孩子聽不懂時，會以為是自己太笨', '這個有點難，聽不懂隨時問我'],
        ['沒學過的孩子會不敢說自己不知道', '如果還沒學過，我們一起看'],
      ],
      closing: '舉一個孩子每天會遇到的例子，再說一次看看！',
      degraded: false,
    },
    listenerLine: '身口意是什麼……我好像不能問。',
  },
  scam: {
    first: [
      line('媽，那個 LINE 群組的投資老師是詐騙，我不是講過幾百次了嗎？', [['我不是講過幾百次了嗎', 'pressure', '我再說一次，因為很重要']]),
      line('他說保證賺錢，可是錢匯過去就拿不回來了。'),
      line('他們的話術就是要你下載 App，騙你的驗證碼跟個資。', [
        ['話術', 'jargon', '騙人的說法'],
        ['App', 'maybe_jargon', '手機裡的小程式'],
        ['驗證碼', 'jargon', '手機簡訊收到的那串數字'],
        ['個資', 'jargon', '你的名字、電話、身分證號碼'],
      ]),
      line('這種一看就是假的啦。', [['這種一看就是假的啦', 'pressure', '這種很容易讓人上當，我們一起確認']]),
    ],
    second: [
      line('媽，群組裡那個投資老師是騙人的。'),
      line('他會講好聽的話，叫你裝一個程式，再騙你說出手機收到的那串數字。', [['程式', 'maybe_jargon', '手機裡的小工具']]),
      line('我們一起打 165 問問看，好不好？'),
    ],
    report: {
      bestSentenceIndex: 1,
      praise: '你說出「錢匯過去就拿不回來」，爸媽馬上知道會損失什麼，講得很具體。',
      pressureNotes: [
        ['聽起來像在怪她記不住，她會不想再問', '我再說一次，因為很重要'],
        ['被說一看就知道，會覺得自己很笨', '這種很容易讓人上當，我們一起確認'],
      ],
      closing: '換成爸媽聽得懂的說法，再提醒一次吧！',
      degraded: false,
    },
    listenerLine: '又被唸了……下次收到這種訊息，還是別跟他說好了。',
  },
  busy_today: {
    first: [
      line('我今天在評審一場 AI 比賽，', [['AI', 'jargon', '會自己學習的電腦程式']]),
      line('就是看大家做的作品，選出最好的。'),
      line('大家用大型語言模型做 App，還有即時語音辨識。', [
        ['大型語言模型', 'jargon', '很會聊天的電腦'],
        ['App', 'maybe_jargon', '手機裡的小程式'],
        ['即時語音辨識', 'jargon', '你一講話，它就寫成字'],
      ]),
      line('這個你應該聽過吧？', [['你應該聽過吧', 'pressure', '沒聽過也沒關係，我說給你聽']]),
    ],
    second: [
      line('我今天在幫忙看一個比賽。'),
      line('大家做的是會聽人講話的電腦程式，你講什麼，它就能寫成字。', [['電腦程式', 'maybe_jargon', '電腦裡的小幫手']]),
      line('就像你手機裡跟你聊天的那種小幫手。'),
    ],
    report: {
      bestSentenceIndex: 1,
      praise: '你說「看大家的作品，選出最好的」，家人一聽就知道評審在做什麼。',
      pressureNotes: [['沒聽過的家人會不好意思說不知道', '沒聽過也沒關係，我說給你聽']],
      closing: '用家人手機裡看得到的東西舉例，再說一次！',
      degraded: false,
    },
    listenerLine: '大型語言模型……聽起來好難，算了不問了。',
  },
};

/** Pressure notes are written in order; attach them to the first try's pressure marks. */
function build(spec: FixtureSpec): DemoFixture {
  const pressure = spec.first.flatMap((u) => u.marks.filter((m) => m.kind === 'pressure'));
  const pressureNotes = spec.report.pressureNotes.map(([why, rewrite], i) => ({ markId: pressure[i].id, why, rewrite }));
  return { ...spec, report: { ...spec.report, pressureNotes } };
}

export const DEMO: Record<DemoTopic, DemoFixture> = {
  sanhao: build(SPECS.sanhao),
  scam: build(SPECS.scam),
  busy_today: build(SPECS.busy_today),
};

export function demoTopicOf(topic: string): DemoTopic {
  return topic === 'scam' || topic === 'busy_today' ? topic : 'sanhao';
}
