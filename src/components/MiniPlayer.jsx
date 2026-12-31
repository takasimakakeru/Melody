import { useState } from 'react';

export default function MiniPlayer({
  song,
  isPlaying,
  currentTime,
  duration,
  isShuffle,
  repeatMode,
  isLiked,
  volume = 1,
  onOpen,
  onPrevious,
  onToggle,
  onNext,
  onSeek,
  onShuffle,
  onRepeat,
  onToggleLike,
  onOpenQueue,
  onVolumeChange,
}) {
  const [showVolume, setShowVolume] = useState(false);

  if (!song) return null;

  const progress = duration
    ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
    : 0;

  return (
    <div className="player-bar">
      {/* 再生コントロール */}
      <div className="player-controls">
        <button
          className={isShuffle ? 'control-active' : ''}
          onClick={onShuffle}
          aria-label="シャッフル"
          aria-pressed={isShuffle}
        >
          ⤨
        </button>

        <button onClick={onPrevious} aria-label="前の曲">
          |◀
        </button>

        <button
          className="play-button"
          onClick={onToggle}
          aria-label={isPlaying ? '一時停止' : '再生'}
        >
          {isPlaying ? 'Ⅱ' : '▶'}
        </button>

        <button onClick={onNext} aria-label="次の曲">
          ▶|
        </button>

        <button
          className={repeatMode !== 'off' ? 'control-active' : ''}
          onClick={onRepeat}
          aria-label="リピート"
          aria-pressed={repeatMode !== 'off'}
        >
          {repeatMode === 'one' ? '⟳¹' : '⟳'}
        </button>
      </div>

      {/* ジャケット・曲情報 */}
      <div className="mini-player-main">
        <div className="now-playing">
          <button
            className="mini-art-button"
            onClick={onOpen}
            aria-label="フルプレイヤーを開く"
          >
            <div className="mini-art">
              {song.coverUrl ? (
                <img src={song.coverUrl} alt="" />
              ) : (
                <span>♫</span>
              )}
            </div>

            <span className="mini-art-expand" aria-hidden="true">
              ⤡
            </span>
          </button>

          <div className="track-info">
            <strong>{song.title}</strong>
            <span>{song.artist}</span>

            <input
              className="progress-slider"
              type="range"
              min="0"
              max={duration || 1}
              step="0.1"
              value={Math.min(currentTime, duration || 0)}
              style={{ '--progress': `${progress}%` }}
              disabled={!duration}
              onChange={onSeek}
              aria-label="再生位置"
            />
          </div>
        </div>
      </div>

      {/* 右側の操作ボタン */}
      <div className="mini-player-actions">
        <button
          className={`mini-player-like ${isLiked ? 'liked' : ''}`}
          onClick={onToggleLike}
          aria-label={isLiked ? 'お気に入りを解除' : 'お気に入りに追加'}
          aria-pressed={isLiked}
        >
          {isLiked ? '♥' : '♡'}
        </button>

        <button
          className="mini-player-queue"
          onClick={onOpenQueue}
          aria-label="キューを開く"
          title="キュー"
        >
          ☰
        </button>

        <div className="mini-player-volume">
          <button
            className="volume-button"
            onClick={() => setShowVolume((previous) => !previous)}
            aria-label="音量調節"
            aria-expanded={showVolume}
            title="音量"
          >
            {volume === 0 ? '◖' : '◖))'}
          </button>

          {showVolume && (
            <div className="volume-panel">
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(event) =>
                  onVolumeChange?.(Number(event.target.value))
                }
                aria-label="音量"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
