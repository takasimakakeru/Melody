import { lyricsToLrc } from 'music-metadata';

const LYRICS_EXTENSIONS = /\.(lrc|txt)$/i;

const LRC_TIMESTAMP_PATTERN = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

const ENHANCED_LRC_TIMESTAMP_PATTERN = /<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g;

/* ========================================
   Utilities
======================================== */

/**
 * LRCのタイムスタンプを秒へ変換する。
 * 例: 01:23.45 -> 83.45秒
 */
function timestampToSeconds(minutes, seconds, fraction = '') {
  const minuteValue = Number(minutes);
  const secondValue = Number(seconds);

  if (
    !Number.isFinite(minuteValue) ||
    !Number.isFinite(secondValue) ||
    secondValue < 0 ||
    secondValue >= 60
  ) {
    return null;
  }

  const fractionalSeconds = fraction ? Number(`0.${fraction}`) : 0;

  return minuteValue * 60 + secondValue + fractionalSeconds;
}

function normalizeOptions(options = {}) {
  return {
    source: options.source || 'sidecar',
    fileName: options.fileName || null,
    descriptor: options.descriptor || null,
    language: options.language || null,
    format: options.format || null,
  };
}

/* ========================================
   LRC Parser
======================================== */

/**
 * LRCテキストをMelody共通の歌詞データへ変換する。
 *
 * 複数の時刻が1行に付いている場合は、
 * 同じ歌詞を時刻ごとに展開する。
 */
export function parseLrcText(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return null;
  }

  const normalizedOptions = normalizeOptions(options);

  const rawText = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  const rawLines = rawText.split('\n');

  const metadata = {};
  const parsedLines = [];

  let offsetMilliseconds = 0;
  let originalOrder = 0;

  for (const rawLine of rawLines) {
    const line = rawLine.trim();

    if (!line) continue;

    // LRCヘッダー情報
    // [ti:], [ar:], [al:], [offset:] など
    const metadataMatch = line.match(/^\[([a-z]+):([^\]]*)\]$/i);

    if (metadataMatch) {
      const key = metadataMatch[1].toLowerCase();
      const value = metadataMatch[2].trim();

      metadata[key] = value;

      if (key === 'offset') {
        const parsedOffset = Number(value);

        if (Number.isFinite(parsedOffset)) {
          offsetMilliseconds = parsedOffset;
        }
      }

      continue;
    }

    const timestampMatches = [...line.matchAll(LRC_TIMESTAMP_PATTERN)];

    if (timestampMatches.length === 0) continue;

    // 時刻タグと拡張LRCの単語単位時刻タグを取り除く
    const lyricText = line
      .replace(LRC_TIMESTAMP_PATTERN, '')
      .replace(ENHANCED_LRC_TIMESTAMP_PATTERN, '')
      .trim();

    if (!lyricText) continue;

    for (const match of timestampMatches) {
      const timestamp = timestampToSeconds(match[1], match[2], match[3] || '');

      if (timestamp === null) continue;

      parsedLines.push({
        time: Math.max(0, timestamp + offsetMilliseconds / 1000),
        text: lyricText,
        order: originalOrder,
      });

      originalOrder += 1;
    }
  }

  if (parsedLines.length === 0) {
    return null;
  }

  // 再生時間順に並べる
  parsedLines.sort((a, b) => a.time - b.time || a.order - b.order);

  return {
    source: normalizedOptions.source,
    format: normalizedOptions.format || 'LRC',
    synced: true,
    fileName: normalizedOptions.fileName,
    descriptor: normalizedOptions.descriptor,
    language: normalizedOptions.language,
    metadata,

    lines: parsedLines.map(({ time, text }) => ({
      time,
      text,
    })),
  };
}

/* ========================================
   Plain Text Parser
======================================== */

/**
 * TXTまたは同期情報を持たない埋め込み歌詞を
 * 共通形式へ変換する。
 */
export function parsePlainLyrics(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    return null;
  }

  const normalizedOptions = normalizeOptions(options);

  const rawText = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

  const lines = rawText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => ({
      time: null,
      text,
    }));

  if (lines.length === 0) {
    return null;
  }

  return {
    source: normalizedOptions.source,
    format: normalizedOptions.format || 'TXT',
    synced: false,
    fileName: normalizedOptions.fileName,
    descriptor: normalizedOptions.descriptor,
    language: normalizedOptions.language,
    metadata: {},
    lines,
  };
}

/* ========================================
   Embedded Lyrics Parser
======================================== */

/**
 * 音源メタデータの common.lyrics を解析する。
 *
 * music-metadata の lyricsToLrc() が変換できる
 * SYLTは同期歌詞として扱う。
 *
 * 変換できない時刻形式は誤った同期を避け、
 * 通常歌詞として保持する。
 */
export function parseEmbeddedLyrics(lyricsEntries) {
  if (!Array.isArray(lyricsEntries)) {
    return [];
  }

  const results = [];

  lyricsEntries.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      return;
    }

    const options = {
      source: 'embedded',
      descriptor: entry.descriptor || `埋め込み歌詞 ${index + 1}`,
      language: entry.language || null,
    };

    // SYLTなど、ライブラリ側でLRCに変換可能な同期歌詞
    let convertedLrc;

    try {
      convertedLrc = lyricsToLrc(entry);
    } catch (error) {
      console.warn('埋め込み同期歌詞を変換できませんでした:', error);
    }

    if (typeof convertedLrc === 'string' && convertedLrc.trim()) {
      const syncedLyrics = parseLrcText(convertedLrc, {
        ...options,
        format: 'SYLT',
      });

      if (syncedLyrics) {
        results.push(syncedLyrics);
        return;
      }
    }

    // USLTなどの通常歌詞
    // LRC形式の文字列が格納されている場合も判定する
    let plainText = typeof entry.text === 'string' ? entry.text : '';

    // 時刻形式の都合でLRCに変換できない場合のフォールバック
    if (!plainText && Array.isArray(entry.syncText)) {
      plainText = entry.syncText
        .map((item) => (typeof item?.text === 'string' ? item.text : ''))
        .filter(Boolean)
        .join('\n');
    }

    if (!plainText.trim()) return;

    const embeddedLrc = parseLrcText(plainText, {
      ...options,
      format: 'LRC',
    });

    if (embeddedLrc) {
      results.push(embeddedLrc);
      return;
    }

    const plainLyrics = parsePlainLyrics(plainText, {
      ...options,
      format: 'USLT',
    });

    if (plainLyrics) {
      results.push(plainLyrics);
    }
  });

  return results;
}

/* ========================================
   External Lyrics File Parser
======================================== */

/**
 * 外部LRC/TXTファイルを解析する。
 *
 * LRC拡張子でもタイムスタンプがなければ
 * 通常歌詞として扱う。
 *
 * options.source に manual を指定すると
 * 手動読み込みとして記録できる。
 */
export async function parseLyricsFile(file, options = {}) {
  if (!(file instanceof Blob) || typeof file.name !== 'string') {
    throw new TypeError('歌詞ファイルが正しくありません。');
  }

  if (!LYRICS_EXTENSIONS.test(file.name)) {
    throw new Error('対応している歌詞ファイルは .lrc と .txt です。');
  }

  const text = await file.text();

  const source = options.source || 'sidecar';
  const isLrcFile = /\.lrc$/i.test(file.name);

  if (isLrcFile) {
    const lrcLyrics = parseLrcText(text, {
      source,
      fileName: file.name,
      format: 'LRC',
    });

    if (lrcLyrics) {
      return lrcLyrics;
    }
  }

  return parsePlainLyrics(text, {
    source,
    fileName: file.name,
    format: 'TXT',
  });
}

/* ========================================
   Sidecar File Matching
======================================== */

/**
 * ファイル名（拡張子を除く）で
 * 音源と外部歌詞を照合する。
 *
 * 同名のLRC/TXTが両方ある場合も
 * 両方を候補として返す。
 */
export function matchSidecarLyrics(audioFile, lyricFiles) {
  if (!audioFile || typeof audioFile.name !== 'string') {
    return [];
  }

  if (!Array.isArray(lyricFiles)) {
    return [];
  }

  const audioBaseName = audioFile.name
    .replace(/\.[^/.]+$/, '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();

  if (!audioBaseName) return [];

  return lyricFiles.filter((lyricFile) => {
    if (!lyricFile || typeof lyricFile.name !== 'string') {
      return false;
    }

    if (!LYRICS_EXTENSIONS.test(lyricFile.name)) {
      return false;
    }

    const lyricBaseName = lyricFile.name
      .replace(/\.(lrc|txt)$/i, '')
      .normalize('NFKC')
      .trim()
      .toLowerCase();

    return lyricBaseName === audioBaseName;
  });
}

/* ========================================
   File Type Utility
======================================== */

/**
 * 歌詞ファイルかどうかを判定する。
 * App.jsxのファイル振り分けで使用する。
 */
export function isLyricsFile(file) {
  return Boolean(
    file && typeof file.name === 'string' && LYRICS_EXTENSIONS.test(file.name)
  );
}
