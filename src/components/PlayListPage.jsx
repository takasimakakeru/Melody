import { useState } from 'react';

export default function PlaylistPage({
  playlists,
  songs,
  onCreate,
  onRename,
  onDelete,
  onAddSong,
  onRemoveSong,
  onPlaySong,
}) {
  const [selectedId, setSelectedId] = useState(null);

  const selectedPlaylist =
    playlists.find((playlist) => playlist.id === selectedId) || null;

  const [newName, setNewName] = useState('');
  const [editingName, setEditingName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const getPlaylistSongs = (playlist) =>
    playlist.songIds
      .map((id) => songs.find((song) => song.id === id))
      .filter(Boolean);

  const handleCreate = () => {
    if (!newName.trim()) return;

    onCreate(newName);
    setNewName('');
    setShowCreate(false);
  };

  const handleRename = () => {
    if (!editingName.trim() || !selectedPlaylist) return;

    onRename(selectedPlaylist.id, editingName);
    setEditingName('');
  };

  return (
    <section className="playlist-page">
      <div className="playlist-page-header">
        <div>
          <p className="eyebrow">YOUR PLAYLISTS</p>
          <h1>プレイリスト</h1>
          <p>{playlists.length}個のプレイリスト</p>
        </div>

        <button
          className="playlist-create-button"
          onClick={() => setShowCreate(!showCreate)}
        >
          ＋ 新規作成
        </button>
      </div>

      {showCreate && (
        <div className="playlist-create-form">
          <input
            type="text"
            placeholder="プレイリスト名"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleCreate();
            }}
            autoFocus
          />

          <button onClick={handleCreate}>作成</button>
          <button onClick={() => setShowCreate(false)}>キャンセル</button>
        </div>
      )}

      {selectedPlaylist ? (
        <div className="playlist-detail">
          <button
            className="playlist-back-button"
            onClick={() => setSelectedId(null)}
          >
            ← プレイリスト一覧
          </button>

          <div className="playlist-detail-header">
            <div className="playlist-detail-art">♫</div>

            <div>
              <p className="eyebrow">PLAYLIST</p>
              <h2>{selectedPlaylist.name}</h2>
              <p>{getPlaylistSongs(selectedPlaylist).length}曲</p>
            </div>
          </div>

          <div className="playlist-detail-actions">
            <button
              onClick={() => {
                setEditingName(selectedPlaylist.name);
              }}
            >
              名前を変更
            </button>

            <button
              onClick={() => {
                if (window.confirm('このプレイリストを削除しますか？')) {
                  onDelete(selectedPlaylist.id);
                  setSelectedId(null);
                }
              }}
            >
              削除
            </button>
          </div>

          {editingName !== '' && (
            <div className="playlist-create-form">
              <input
                value={editingName}
                onChange={(event) => setEditingName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleRename();
                }}
              />

              <button onClick={handleRename}>保存</button>
              <button onClick={() => setEditingName('')}>キャンセル</button>
            </div>
          )}

          <div className="playlist-add-songs">
            <h3>曲を追加</h3>

            {songs.length === 0 ? (
              <p>先にライブラリへ音楽を追加してください。</p>
            ) : (
              <select
                defaultValue=""
                onChange={(event) => {
                  if (event.target.value) {
                    onAddSong(selectedPlaylist.id, event.target.value);
                    event.target.value = '';
                  }
                }}
              >
                <option value="" disabled>
                  ライブラリから曲を選択
                </option>

                {songs.map((song) => (
                  <option
                    key={song.id}
                    value={song.id}
                    disabled={selectedPlaylist.songIds.includes(song.id)}
                  >
                    {song.title} - {song.artist}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="playlist-song-list">
            {getPlaylistSongs(selectedPlaylist).length === 0 ? (
              <div className="playlist-empty">
                <div>♫</div>
                <p>このプレイリストには曲がありません。</p>
              </div>
            ) : (
              getPlaylistSongs(selectedPlaylist).map((song, index) => (
                <div className="playlist-song" key={song.id}>
                  <span className="playlist-song-number">{index + 1}</span>

                  <div className="playlist-song-art">
                    {song.coverUrl ? <img src={song.coverUrl} alt="" /> : '♫'}
                  </div>

                  <button
                    className="playlist-song-info"
                    onClick={() => onPlaySong(song)}
                  >
                    <strong>{song.title}</strong>
                    <span>{song.artist}</span>
                  </button>

                  <button
                    className="playlist-song-remove"
                    onClick={() => onRemoveSong(selectedPlaylist.id, song.id)}
                    aria-label="曲を削除"
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="playlist-grid">
          {playlists.length === 0 ? (
            <div className="playlist-empty">
              <div>♫</div>
              <h2>プレイリストはまだありません</h2>
              <p>お気に入りの曲をまとめてみましょう。</p>
            </div>
          ) : (
            playlists.map((playlist) => {
              const playlistSongs = getPlaylistSongs(playlist);
              const firstSong = playlistSongs[0];

              return (
                <button
                  className="playlist-card"
                  key={playlist.id}
                  onClick={() => setSelectedId(playlist.id)}
                >
                  <div className="playlist-card-art">
                    {firstSong?.coverUrl ? (
                      <img src={firstSong.coverUrl} alt="" />
                    ) : (
                      <span>♫</span>
                    )}
                  </div>

                  <strong>{playlist.name}</strong>
                  <span>{playlistSongs.length}曲</span>
                </button>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
