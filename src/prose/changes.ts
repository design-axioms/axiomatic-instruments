/** A bounded sequence comparison. Values stay intact; rendering never interprets diff markup. */
export interface SequenceChange<T> {
  readonly kind: "same" | "added" | "removed";
  readonly value: T;
}

export function sequenceChanges<T>(
  before: readonly T[],
  after: readonly T[],
  key: (value: T) => string,
): readonly SequenceChange<T>[] {
  const left = before.map(key);
  const right = after.map(key);
  // Large documents remain readable without an unbounded quadratic allocation.
  if ((left.length + 1) * (right.length + 1) > 1_000_000) {
    return [
      ...before.map((value) => ({ kind: "removed" as const, value })),
      ...after.map((value) => ({ kind: "added" as const, value })),
    ];
  }
  const width = right.length + 1;
  const lengths = new Uint32Array((left.length + 1) * width);
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        left[i] === right[j]
          ? 1 + lengths[(i + 1) * width + j + 1]!
          : Math.max(
              lengths[(i + 1) * width + j]!,
              lengths[i * width + j + 1]!,
            );
    }
  }
  const changes: SequenceChange<T>[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      changes.push({ kind: "same", value: after[j++]! });
      i++;
    } else if (
      i < left.length &&
      (j === right.length ||
        lengths[(i + 1) * width + j]! >= lengths[i * width + j + 1]!)
    ) {
      changes.push({ kind: "removed", value: before[i++]! });
    } else {
      changes.push({ kind: "added", value: after[j++]! });
    }
  }
  return changes;
}

/** Keep inline Markdown constructs whole in O(n) time so a diff cannot break their formatting. */
export function proseWords(text: string): readonly string[] {
  const tokens: string[] = [];
  const n = text.length;
  const markdownAt = (start: number): number => {
    const ch = text[start];
    if (ch === "`") {
      const end = text.indexOf("`", start + 1);
      if (end > start + 1) {
        const nl = text.indexOf("\n", start + 1);
        if (nl === -1 || nl > end) return end + 1;
      }
      return -1;
    }
    if (ch === "*" && text[start + 1] === "*") {
      const end = text.indexOf("**", start + 2);
      if (end > start + 2) {
        const nl = text.indexOf("\n", start + 2);
        if (nl === -1 || nl > end) return end + 2;
      }
      return -1;
    }
    if (ch === "[") {
      const closeBracket = text.indexOf("]", start + 1);
      if (closeBracket <= start + 1 || text[closeBracket + 1] !== "(") {
        return -1;
      }
      const nl = text.indexOf("\n", start + 1);
      if (nl !== -1 && nl < closeBracket) return -1;
      let cursor = closeBracket + 2;
      if (cursor >= n) return -1;
      while (cursor < n) {
        const c = text[cursor]!;
        if (c === ")") {
          return cursor > closeBracket + 2 ? cursor + 1 : -1;
        }
        if (/\s/.test(c)) return -1;
        cursor++;
      }
      return -1;
    }
    return -1;
  };

  let i = 0;
  let plainStart = -1;
  const flushPlain = (end: number) => {
    if (plainStart !== -1 && end > plainStart) {
      tokens.push(text.slice(plainStart, end));
    }
    plainStart = -1;
  };

  // Precompute whether each delimiter still has a matching closer ahead so
  // repeated unmatched delimiters stay strictly O(n).
  let noMoreBacktick = false;
  let noMoreBold = false;
  let noMoreLink = false;

  while (i < n) {
    const ch = text[i]!;
    if (/\s/.test(ch)) {
      flushPlain(i);
      const start = i;
      while (i < n && /\s/.test(text[i]!)) i++;
      tokens.push(text.slice(start, i));
      continue;
    }

    let mdEnd = -1;
    if (ch === "`" && !noMoreBacktick) {
      mdEnd = markdownAt(i);
      if (mdEnd === -1 && text.indexOf("`", i + 1) === -1) {
        noMoreBacktick = true;
      }
    } else if (ch === "*" && text[i + 1] === "*" && !noMoreBold) {
      mdEnd = markdownAt(i);
      if (mdEnd === -1 && text.indexOf("**", i + 2) === -1) {
        noMoreBold = true;
      }
    } else if (ch === "[" && !noMoreLink) {
      mdEnd = markdownAt(i);
      if (mdEnd === -1 && text.indexOf("](", i + 1) === -1) {
        noMoreLink = true;
      }
    }

    if (mdEnd !== -1) {
      flushPlain(i);
      tokens.push(text.slice(i, mdEnd));
      i = mdEnd;
      continue;
    }

    if (plainStart === -1) plainStart = i;
    i++;
  }
  flushPlain(n);
  return tokens;
}

/** Pair consecutive replacements in document order so neighboring edited blocks stay together. */
export function pairReplacements<T>(
  changes: readonly SequenceChange<T>[],
): readonly SequenceChange<T>[] {
  const paired: SequenceChange<T>[] = [];
  for (let index = 0; index < changes.length;) {
    if (changes[index]!.kind === "same") {
      paired.push(changes[index++]!);
      continue;
    }
    const removed: SequenceChange<T>[] = [];
    const added: SequenceChange<T>[] = [];
    while (index < changes.length && changes[index]!.kind !== "same") {
      const change = changes[index++]!;
      if (change.kind === "removed") removed.push(change);
      else added.push(change);
    }
    for (let row = 0; row < Math.max(removed.length, added.length); row++) {
      if (removed[row]) paired.push(removed[row]!);
      if (added[row]) paired.push(added[row]!);
    }
  }
  return paired;
}
