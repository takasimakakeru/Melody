import { useState } from 'react';
import Equalizer from './Equalizer.jsx';
import LyricsView from './LyricsView.jsx';

export default function FullPlayer({
  song,
  isPlaying,
  isLiked,
  onToggleLike,
  isShuffle,
  repeatMode,
  currentTime,
  duration,
  volume = 1,
  onVolumeChange,
  onClose,
  onToggle,
  onPrevious,
  onNext,
  onSeek,
  onShuffle,
  onRepeat,
  formatTime,
  upNext = [],
  onRemoveFromQueue,
  onMoveQueueItem,
  onClearQueue,

  // イコライザー
  eqEnabled = false,
  eqPreset = 'Flat',
  eqBands = [],
  eqCustomBands = null,
  eqPresets = {},
  eqFrequencies = [],
  onEqEnabledChange,
  onEqPresetChange,
  onEqBandChange,
  onSaveCustomEq,
  onLoadCustomEq,
  onResetEq,

  // 歌詞
  lyrics = [],
  onImportLyrics,
}) {
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);

  if (!song) return null;

  const closeSubPages = () => {
    setIsEqualizerOpen(false);
    setIsLyricsOpen(false);
    setIsQueueOpen(false);
  };

  return (
    <div className="full-player">
      <div className="full-player-backdrop">
        {song.coverUrl && <img src={song.coverUrl} alt="" key={song.id} />}
      </div>

      {/* ヘッダー */}
      <div className="full-player-header">
        <button
          className="full-player-close"
          onClick={onClose}
          aria-label="閉じる"
        >
          ↓
        </button>

        <div className="full-player-heading">
          <span>NOW PLAYING</span>
          <strong>Melody</strong>
        </div>

        <div className="full-player-header-actions">
          {/* イコライザー */}
          <button
            className={`full-player-equalizer-button ${
              isEqualizerOpen ? 'active' : ''
            }`}
            onClick={() => {
              setIsQueueOpen(false);
              setIsLyricsOpen(false);
              setIsEqualizerOpen((previous) => !previous);
            }}
            aria-label="イコライザー"
            aria-pressed={isEqualizerOpen}
          >
            EQ
          </button>

          {/* 歌詞 */}
          <button
            className={`full-player-lyrics-button ${
              isLyricsOpen ? 'active' : ''
            }`}
            onClick={() => {
              setIsQueueOpen(false);
              setIsEqualizerOpen(false);
              setIsLyricsOpen((previous) => !previous);
            }}
            aria-label="歌詞"
            aria-pressed={isLyricsOpen}
          >
            歌詞
          </button>

          {/* キュー */}
          <button
            className="full-player-menu"
            onClick={() => {
              setIsEqualizerOpen(false);
              setIsLyricsOpen(false);
              setIsQueueOpen(true);
            }}
            aria-label="再生キュー"
          >
            ⋯
          </button>
        </div>
      </div>

      {/* イコライザー画面 */}
      {isEqualizerOpen ? (
        <div className="full-player-equalizer-view">
          <div className="full-player-subpage-header">
            <button
              className="full-player-back-button"
              onClick={() => setIsEqualizerOpen(false)}
              aria-label="再生画面に戻る"
            >
              ←
            </button>

            <strong>イコライザー</strong>
          </div>

          <Equalizer
            eqEnabled={eqEnabled}
            eqPreset={eqPreset}
            eqBands={eqBands}
            eqCustomBands={eqCustomBands}
            eqPresets={eqPresets}
            eqFrequencies={eqFrequencies}
            onEqEnabledChange={onEqEnabledChange}
            onEqPresetChange={onEqPresetChange}
            onEqBandChange={onEqBandChange}
            onSaveCustomEq={onSaveCustomEq}
            onLoadCustomEq={onLoadCustomEq}
            onResetEq={onResetEq}
          />
        </div>
      ) : isLyricsOpen ? (
        /* 歌詞画面 */
        <div className="full-player-lyrics-view">
          <div className="full-player-subpage-header">
            <button
              className="full-player-back-button"
              onClick={() => setIsLyricsOpen(false)}
              aria-label="再生画面に戻る"
            >
              ←
            </button>

            <strong>歌詞</strong>
          </div>

          <LyricsView
            lyrics={lyrics}
            currentTime={currentTime}
            isPlaying={isPlaying}
            onImportLyrics={onImportLyrics}
          />
        </div>
      ) : (
        /* 通常の再生画面 */
        <div className="full-player-content">
          <div className="full-player-art">
            {song.coverUrl ? (
              <img src={song.coverUrl} alt={song.album} />
            ) : (
              <div className="full-player-placeholder">♫</div>
            )}
          </div>

          <div className="full-player-info">
            <div className="full-player-track">
              <strong>{song.title}</strong>
              <span>{song.artist}</span>
            </div>

            <button
              className={`full-player-like ${isLiked ? 'liked' : ''}`}
              onClick={onToggleLike}
              aria-label={isLiked ? 'お気に入りを解除' : 'お気に入りに追加'}
              aria-pressed={isLiked}
            >
              {isLiked ? '♥' : '♡'}
            </button>
          </div>

          {/* 再生位置 */}
          <div className="full-player-progress">
            <input
              type="range"
              min="0"
              max={duration || 0}
              step="0.1"
              value={Math.min(currentTime, duration || 0)}
              disabled={!duration}
              onChange={onSeek}
              aria-label="再生位置"
            />

            <div className="full-player-time">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* 再生コントロール */}
          <div className="full-player-controls">
            <button
              className={`mode-control ${isShuffle ? 'control-active' : ''}`}
              onClick={onShuffle}
              aria-label={`シャッフル ${isShuffle ? 'オン' : 'オフ'}`}
              aria-pressed={isShuffle}
            >
              <span className="mode-symbol">⤨</span>
              <span className="mode-indicator">{isShuffle ? '●' : '○'}</span>
            </button>

            <button
              className="skip-button"
              onClick={onPrevious}
              aria-label="前の曲"
            >
              |◀
            </button>

            <button
              className="full-play-button"
              onClick={onToggle}
              aria-label={isPlaying ? '一時停止' : '再生'}
            >
              {isPlaying ? 'Ⅱ' : '▶'}
            </button>

            <button
              className="skip-button"
              onClick={onNext}
              aria-label="次の曲"
            >
              ▶|
            </button>

            <button
              className={`mode-control ${
                repeatMode !== 'off' ? 'control-active' : ''
              }`}
              onClick={onRepeat}
              aria-label={`リピート ${
                repeatMode === 'off'
                  ? 'オフ'
                  : repeatMode === 'all'
                  ? '全曲'
                  : '1曲'
              }`}
              aria-pressed={repeatMode !== 'off'}
            >
              <span className="mode-symbol">⟳</span>
              <span className="mode-indicator">
                {repeatMode === 'off' ? '○' : repeatMode === 'all' ? '●' : '1'}
              </span>
            </button>
          </div>

          {/* モード表示 */}
          <div className="full-player-mode-labels">
            <span>{isShuffle ? 'シャッフル ON' : 'シャッフル OFF'}</span>

            <span>
              {repeatMode === 'off'
                ? 'リピート OFF'
                : repeatMode === 'all'
                ? '全曲リピート'
                : '1曲リピート'}
            </span>
          </div>

          {/* 音量調節 */}
          <div className="full-player-volume">
            <input
              className="progress-slider full-player-volume-slider"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={volume}
              onChange={(e) => onVolumeChange?.(Number(e.target.value))}
              style={{ '--progress': `${volume * 100}%` }}
              aria-label="音量"
            />

            <span className="volume-icon" aria-hidden="true">
              🔊
            </span>
          </div>

          <div className="full-player-album">{song.album}</div>
        </div>
      )}

      {/* 再生キュー */}
      {isQueueOpen && (
        <div className="queue-panel">
          <div className="queue-panel-header">
            <button
              onClick={() => setIsQueueOpen(false)}
              aria-label="キューを閉じる"
            >
              ↓
            </button>

            <strong>再生キュー</strong>

            <button onClick={onClearQueue} disabled={upNext.length === 0}>
              クリア
            </button>
          </div>

          <div className="queue-current">
            <span className="queue-section-title">再生中</span>

            <div className="queue-song">
              <div className="queue-song-art">
                {song.coverUrl ? <img src={song.coverUrl} alt="" /> : '♫'}
              </div>

              <div className="queue-song-info">
                <strong>{song.title}</strong>
                <span>{song.artist}</span>
              </div>

              <span className="queue-playing-indicator">♫</span>
            </div>
          </div>

          <div className="queue-up-next">
            <span className="queue-section-title">
              次に再生 · {upNext.length}曲
            </span>

            {upNext.length === 0 ? (
              <div className="queue-empty">キューに曲はありません</div>
            ) : (
              upNext.map((item, index) => (
                <div className="queue-song" key={item.queueId}>
                  <div className="queue-song-art">
                    {item.song.coverUrl ? (
                      <img src={item.song.coverUrl} alt="" />
                    ) : (
                      '♫'
                    )}
                  </div>

                  <div className="queue-song-info">
                    <strong>{item.song.title}</strong>
                    <span>{item.song.artist}</span>
                  </div>

                  <div className="queue-song-actions">
                    <button
                      onClick={() => onMoveQueueItem?.(item.queueId, index - 1)}
                      disabled={index === 0}
                      aria-label="上へ移動"
                    >
                      ↑
                    </button>

                    <button
                      onClick={() => onMoveQueueItem?.(item.queueId, index + 1)}
                      disabled={index === upNext.length - 1}
                      aria-label="下へ移動"
                    >
                      ↓
                    </button>

                    <button
                      onClick={() => onRemoveFromQueue?.(item.queueId)}
                      aria-label="キューから削除"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
