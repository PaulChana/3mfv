export type MessageValues = Record<string, string | number>;

export type MessageSegment =
  | {kind: 'text'; text: string; strong: boolean}
  | {kind: 'break'};

export type MessageTranslator = (
  key: string,
  options?: {values?: MessageValues}
) => string;

const SLOT_OPEN = '\uE000';
const SLOT_CLOSE = '\uE001';
const TOKEN_PATTERN = new RegExp(
  `(<br\\s*/?>|</?strong>|${SLOT_OPEN}\\d+${SLOT_CLOSE})`,
  'gi'
);
const BREAK_PATTERN = /^<br\s*\/?>$/i;
const SLOT_PATTERN = new RegExp(`^${SLOT_OPEN}(\\d+)${SLOT_CLOSE}$`);

export function messageSegments(
  translate: MessageTranslator,
  key: string,
  values: MessageValues = {}
): MessageSegment[] {
  const slotTexts: string[] = [];
  const slottedValues: MessageValues = {};
  for (const [name, value] of Object.entries(values)) {
    if (typeof value === 'string') {
      slottedValues[name] = `${SLOT_OPEN}${slotTexts.length}${SLOT_CLOSE}`;
      slotTexts.push(value);
    } else {
      slottedValues[name] = value;
    }
  }

  const template =
    Object.keys(values).length > 0
      ? translate(key, {values: slottedValues})
      : translate(key);

  const segments: MessageSegment[] = [];
  let strong = false;
  for (const token of template.split(TOKEN_PATTERN)) {
    if (!token) continue;
    const lowered = token.toLowerCase();
    if (BREAK_PATTERN.test(token)) {
      segments.push({kind: 'break'});
    } else if (lowered === '<strong>') {
      strong = true;
    } else if (lowered === '</strong>') {
      strong = false;
    } else {
      const slot = SLOT_PATTERN.exec(token);
      const text = slot ? (slotTexts[Number(slot[1])] ?? '') : token;
      segments.push({kind: 'text', text, strong});
    }
  }
  return segments;
}
