// Shared by browser and server (no imports, data only). SPEC §10.1–10.2.
export type AudienceId =
  | 'child'
  | 'child6'
  | 'foreign_student'
  | 'parent'
  | 'family'
  | 'teen'
  | 'student'
  | 'blind_friend'
  | 'custom';

export type TopicId = 'sanhao' | 'scam' | 'busy_today' | 'my_major' | 'student_report' | 'describe_picture' | 'free';

export const AUDIENCES: Record<AudienceId, { label: string; who: string; description: string }> = {
  child: { label: '孩子', who: '國小三年級的孩子（約 9 歲）', description: '國小三年級的孩子（約 9 歲），沒有特別的背景知識' },
  child6: { label: '6 歲的孩子', who: '幼兒園大班的孩子（6 歲）', description: '6 歲的幼兒園大班孩子，認得的字很少' },
  foreign_student: { label: '外籍同學', who: '剛來臺灣半年的外籍同學', description: '剛來臺灣半年的外籍同學，日常中文還可以，但不懂成語和專業用語' },
  parent: { label: '爸媽', who: '70 歲左右的爸媽', description: '70 歲左右的爸媽，會用 LINE，但不熟網路和詐騙手法' },
  family: { label: '家人', who: '不熟科技的家人', description: '不熟科技的家人：會用手機打電話、傳訊息、看影片，但沒學過電腦，不懂科技和網路用語' },
  teen: { label: '國中生', who: '國中二年級的學生', description: '國中二年級的學生' },
  student: { label: '大學生', who: '大學一年級的學生', description: '大學一年級的學生，剛交出第一份報告' },
  blind_friend: { label: '看不見的朋友', who: '一位看不見的朋友', description: '一位看不見的朋友' },
  custom: { label: '聽的人', who: '你自己寫的聽眾', description: '一位一般的臺灣成年人，沒有特別的背景知識' },
};

/** Listeners offered in free mode (SPEC §6.1 audiences minus the picture-description mode). */
export const FREE_AUDIENCES: AudienceId[] = ['child', 'child6', 'teen', 'student', 'parent', 'family', 'foreign_student'];
export const FREE_TITLE_MAX = 40;
export const FREE_AUDIENCE_MAX = 24;
/** Free-mode topic ideas (tap to fill in). */
export const FREE_TOPIC_IDEAS = ['什麼是雲端備份', '為什麼要按時吃藥', '你的社團在做什麼', '怎麼用悠遊卡搭捷運', '為什麼不能熬夜', '我為什麼想換工作'];

/** What one practice is about: a preset topic, or free mode with the user's own title and listener. */
export interface Scenario {
  topic: TopicId;
  audience: AudienceId;
  title: string;
  /** Free mode with audience 'custom': who the user wrote, e.g. 「隔壁剛退休的伯伯」. */
  audienceText?: string;
}

export function presetScenario(topic: Exclude<TopicId, 'free'>): Scenario {
  const t = TOPICS[topic];
  return { topic, audience: t.audience, title: t.title };
}

/** Free-mode titles are user text that reaches a prompt: one line, no control characters, capped. */
export function cleanTitle(raw: string): string {
  return cleanLine(raw, FREE_TITLE_MAX);
}

/** One line of user text that reaches a prompt (free-mode title / listener): no control characters, capped. */
function cleanLine(raw: string, max: number): string {
  // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
  return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export const cleanAudience = (raw: string) => cleanLine(raw, FREE_AUDIENCE_MAX);

/** The listener as shown and as described to the models; a custom listener uses the user's own words. */
export function audienceOf(s: { audience: AudienceId; audienceText?: string }): { label: string; who: string; description: string } {
  const text = s.audience === 'custom' ? cleanAudience(s.audienceText ?? '') : '';
  return text ? { label: text, who: text, description: text } : AUDIENCES[s.audience];
}

/** Request fields only free mode sends (preset topics use the server's own title and listener). */
export function freeFields(s: Scenario): { title?: string; audienceText?: string } {
  if (s.topic !== 'free') return {};
  return s.audience === 'custom' && s.audienceText ? { title: s.title, audienceText: s.audienceText } : { title: s.title };
}

export interface Topic {
  id: TopicId;
  title: string;
  audience: AudienceId;
  audienceNote: string;
  note?: string;
  cheatSheet?: string[];
  openers: [string, string, string];
}

export const TOPICS: Record<TopicId, Topic> = {
  sanhao: {
    id: 'sanhao',
    title: '跟孩子解釋：什麼是三好四給？',
    audience: 'child',
    audienceNote: '國小三年級的孩子（約 9 歲）',
    cheatSheet: ['三好＝做好事、說好話、存好心', '四給＝給人信心、給人歡喜、給人希望、給人方便'],
    openers: ['三好四給就是……', '舉個例子，就像……', '這樣做的好處是……'],
  },
  scam: {
    id: 'scam',
    title: '提醒爸媽：LINE 投資群組的「老師」是詐騙',
    audience: 'parent',
    audienceNote: '你的爸媽（70 歲左右，會用 LINE，不熟網路詐騙手法）',
    note: '你最近發現爸媽加入了一個「投資老師」的 LINE 群組',
    openers: ['我最近看到……', '我有點擔心，因為……', '我們可以一起……'],
  },
  busy_today: {
    id: 'busy_today',
    title: '跟家人說：你今天在忙什麼？',
    audience: 'family',
    audienceNote: '你的家人（不熟科技）',
    note: '你今天正在評審一場 AI 比賽',
    openers: ['我今天在……', '簡單說，就是……', '我覺得有趣的是……'],
  },
  my_major: {
    id: 'my_major',
    title: '向國中生介紹你的專業',
    audience: 'teen',
    audienceNote: '國中二年級的學生',
    openers: ['我讀的是……', '它在生活裡的例子是……', '如果你喜歡……可能也會喜歡'],
  },
  student_report: {
    id: 'student_report',
    title: '告訴學生報告哪裡能更好',
    audience: 'student',
    audienceNote: '大學一年級的學生',
    openers: ['你這份報告最好的地方是……', '如果再……會更好', '下次可以試試……'],
  },
  free: {
    id: 'free',
    title: '自由模式',
    audience: 'child',
    audienceNote: '',
    openers: ['我想跟你說的是……', '舉個例子，就像……', '所以，你可以……'],
  },
  describe_picture: {
    id: 'describe_picture',
    title: '說給看不見的人聽',
    audience: 'blind_friend',
    audienceNote: '一位看不見的朋友',
    openers: ['這張圖的中間是……', '左邊／右邊有……', '整體感覺是……'],
  },
};
