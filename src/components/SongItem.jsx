export default function SongItem({
  song,
  isCurrent,
  isPlaying,
  isLiked,
  onClick,
  onPlayNext,
  onAddToQueue,
  onToggleLike,
}) {
  return (
    <div className={`song-item-wrapper ${isCurrent ? 'selected' : ''}`}>
      <button
        className={`song-item ${isCurrent ? 'selected' : ''}`}
        onClick={onClick}
      >
        <div className="song-art">
          {song.coverUrl ? (
            <img src={song.coverUrl} alt={song.album} />
          ) : (
            <span>♫</span>
          )}
        </div>

        <div className="song-details">
          <strong>{song.title}</strong>
          <span>{song.artist}</span>
        </div>

        <span className="song-play">{isCurrent && isPlaying ? 'Ⅱ' : '▶'}</span>
      </button>

      <div className="song-queue-actions">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onPlayNext?.();
          }}
          aria-label="次に再生"
          title="次に再生"
        >
          <span>↑</span>
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onAddToQueue?.();
          }}
          aria-label="最後に追加"
          title="最後に追加"
        >
          <span>＋</span>
        </button>
        <button
          type="button"
          className={`song-like-button ${isLiked ? 'liked' : ''}`}
          onClick={(event) => {
            event.stopPropagation();
            onToggleLike?.();
          }}
          aria-label={isLiked ? 'お気に入りを解除' : 'お気に入りに追加'}
          aria-pressed={isLiked}
          title={isLiked ? 'お気に入りを解除' : 'お気に入りに追加'}
        >
          {isLiked ? '♥' : '♡'}
        </button>
      </div>
    </div>
  );
}
