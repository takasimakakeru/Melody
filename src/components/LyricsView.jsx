import { useEffect, useMemo, useRef, useState } from 'react';

/* ========================================
   Lyrics View
======================================== */

export default function LyricsView({
  lyrics = [],
  currentTime = 0,
  isPlaying = false,
  onImportLyrics,
  onSelectLyrics,
}) {
  const scrollContainerRef = useRef(null);
  const lineRefs = useRef([]);

  const [selectedLyricsIndex, setSelectedLyricsIndex] = useState(0);

  const [isAutoScroll, setIsAutoScroll] = useState(true);

  const safeLyrics = Array.isArray(lyrics)
    ? lyrics.filter(
        (item) => item && Array.isArray(item.lines) && item.lines.length > 0
      )
    : [];

  const selectedLyrics = safeLyrics[selectedLyricsIndex] || null;

  const isSynced = Boolean(selectedLyrics?.synced);

  const lines = selectedLyrics?.lines || [];

  /* ========================================
     Current Line
  ======================================== */

  const currentLineIndex = useMemo(() => {
    if (!isSynced || lines.length === 0) {
      return -1;
    }

    let result = -1;

    for (let i = 0; i < lines.length; i += 1) {
      const lineTime = Number(lines[i].time);

      if (Number.isFinite(lineTime) && lineTime <= currentTime) {
        result = i;
      } else if (Number.isFinite(lineTime) && lineTime > currentTime) {
        break;
      }
    }

    return result;
  }, [currentTime, isSynced, lines]);

  /* ========================================
     Reset Selection
  ======================================== */

  useEffect(() => {
    setSelectedLyricsIndex(0);
    setIsAutoScroll(true);
    lineRefs.current = [];
  }, [lyrics]);

  useEffect(() => {
    if (selectedLyricsIndex >= safeLyrics.length) {
      setSelectedLyricsIndex(0);
    }
  }, [selectedLyricsIndex, safeLyrics.length]);

  /* ========================================
     Auto Scroll
  ======================================== */

  useEffect(() => {
    if (!isSynced || currentLineIndex < 0 || !isAutoScroll) {
      return;
    }

    const container = scrollContainerRef.current;
    const activeLine = lineRefs.current[currentLineIndex];

    if (!container || !activeLine) return;

    const containerRect = container.getBoundingClientRect();
    const lineRect = activeLine.getBoundingClientRect();

    const targetScroll =
      container.scrollTop +
      (lineRect.top - containerRect.top) -
      container.clientHeight / 2 +
      lineRect.height / 2;

    container.scrollTo({
      top: Math.max(0, targetScroll),
      behavior: 'smooth',
    });
  }, [currentLineIndex, isSynced, isAutoScroll, selectedLyricsIndex]);

  /* ========================================
     User Scroll Detection
  ======================================== */

  const handleScroll = () => {
    if (!isSynced) return;

    setIsAutoScroll(false);
  };

  const handleResumeAutoScroll = () => {
    setIsAutoScroll(true);
  };

  /* ========================================
     Lyrics Selection
  ======================================== */

  const handleSelectLyrics = (index) => {
    setSelectedLyricsIndex(index);
    setIsAutoScroll(true);

    onSelectLyrics?.(index);
  };

  /* ========================================
     Empty State
  ======================================== */

  if (safeLyrics.length === 0) {
    return (
      <section className="lyrics-view">
        <div className="lyrics-empty">
          <div className="lyrics-empty-icon">♫</div>

          <h2>歌詞がありません</h2>

          <p>この曲にはまだ歌詞が登録されていません。</p>

          <button
            type="button"
            className="lyrics-import-button"
            onClick={onImportLyrics}
          >
            ＋ 歌詞ファイルを読み込む
          </button>
        </div>
      </section>
    );
  }

  /* ========================================
     Lyrics Content
  ======================================== */

  return (
    <section className="lyrics-view">
      <div className="lyrics-toolbar">
        <div className="lyrics-source">
          <span className="lyrics-source-label">
            {isSynced ? 'SYNCED LYRICS' : 'PLAIN LYRICS'}
          </span>

          <span className="lyrics-format">
            {selectedLyrics.format || 'LYRICS'}
          </span>
        </div>

        {safeLyrics.length > 1 && (
          <select
            className="lyrics-select"
            value={selectedLyricsIndex}
            onChange={(event) => handleSelectLyrics(Number(event.target.value))}
            aria-label="歌詞を選択"
          >
            {safeLyrics.map((item, index) => (
              <option key={index} value={index}>
                {item.fileName ||
                  item.descriptor ||
                  item.format ||
                  `歌詞 ${index + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>

      <div
        className={`lyrics-scroll-container ${isSynced ? 'synced' : 'plain'}`}
        ref={scrollContainerRef}
        onScroll={handleScroll}
      >
        {isSynced ? (
          <div className="lyrics-synced-content">
            {lines.map((line, index) => {
              const isActive = index === currentLineIndex;
              const isPast = index < currentLineIndex;

              return (
                <p
                  key={`${index}-${line.time}`}
                  ref={(element) => {
                    lineRefs.current[index] = element;
                  }}
                  className={[
                    'lyrics-line',
                    isActive ? 'active' : '',
                    isPast ? 'past' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    // 歌詞行を押したときのシーク処理は
                    // App.jsx接続時に追加する
                  }}
                >
                  {line.text}
                </p>
              );
            })}
          </div>
        ) : (
          <div className="lyrics-plain-content">
            {lines.map((line, index) => (
              <p className="lyrics-plain-line" key={index}>
                {line.text}
              </p>
            ))}
          </div>
        )}
      </div>

      {isSynced && !isAutoScroll && (
        <button
          type="button"
          className="lyrics-resume-scroll"
          onClick={handleResumeAutoScroll}
        >
          ↓ 現在の歌詞に戻る
        </button>
      )}

      <div className="lyrics-footer">
        <span>
          {selectedLyrics.source === 'embedded'
            ? '音源内蔵歌詞'
            : selectedLyrics.source === 'manual'
            ? '手動読み込み'
            : '外部歌詞'}
        </span>

        {selectedLyrics.fileName && <span>{selectedLyrics.fileName}</span>}
      </div>
    </section>
  );
}
