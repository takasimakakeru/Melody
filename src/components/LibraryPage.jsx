import { useMemo, useState } from 'react';
import SongItem from './SongItem.jsx';

export default function LibraryPage({
  songs,
  currentSong,
  isPlaying,
  onPlaySong,
  onPlayNext,
  onAddToQueue,
  onToggleLike,
  onImport,
}) {
  const [activeCategory, setActiveCategory] = useState('songs');
  const [selectedItem, setSelectedItem] = useState(null);

  // メタデータの表記揺れを整える
  const normalizeMetadataText = (value) =>
    String(value ?? '')
      .normalize('NFKC')
      .replace(/\s+/gu, ' ')
      .trim();

  // アルバムをまとめる
  const albums = useMemo(() => {
    const grouped = new Map();

    songs.forEach((song) => {
      const albumName = normalizeMetadataText(song.album);

      // アルバム情報がない曲はアルバム一覧から除外
      if (!albumName || albumName === '不明なアルバム') {
        return;
      }

      // 曲のアーティストではなくアルバムアーティストを使用
      const albumArtist = normalizeMetadataText(song.albumArtist);

      const key = [
        albumName.toLocaleLowerCase('ja'),
        albumArtist.toLocaleLowerCase('ja'),
      ].join('|||');

      if (!grouped.has(key)) {
        grouped.set(key, {
          id: key,
          name: albumName,
          artist: albumArtist,
          coverUrl: null,
          songs: [],
          trackArtists: new Set(),
        });
      }

      const album = grouped.get(key);

      album.songs.push(song);

      const trackArtist = normalizeMetadataText(song.artist);

      if (trackArtist && trackArtist !== '不明なアーティスト') {
        album.trackArtists.add(trackArtist);
      }

      if (!album.coverUrl && song.coverUrl) {
        album.coverUrl = song.coverUrl;
      }
    });

    return Array.from(grouped.values())
      .map((album) => ({
        id: album.id,
        name: album.name,

        artist:
          album.artist ||
          (album.trackArtists.size === 1
            ? [...album.trackArtists][0]
            : album.trackArtists.size > 1
            ? '複数のアーティスト'
            : 'アーティスト情報なし'),

        coverUrl: album.coverUrl,
        songs: album.songs,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  }, [songs]);

  // アーティストをまとめる
  const artists = useMemo(() => {
    const grouped = new Map();

    songs.forEach((song) => {
      const artistName = normalizeMetadataText(song.artist);

      if (!artistName || artistName === '不明なアーティスト') {
        return;
      }

      const artistKey = artistName.toLocaleLowerCase('ja');

      if (!grouped.has(artistKey)) {
        grouped.set(artistKey, {
          id: artistKey,
          name: artistName,
          songs: [],
          albums: new Set(),
          coverUrl: song.coverUrl || null,
        });
      }

      const artist = grouped.get(artistKey);
      artist.songs.push(song);
      artist.albums.add(song.album?.trim() || '不明なアルバム');

      if (!artist.coverUrl && song.coverUrl) {
        artist.coverUrl = song.coverUrl;
      }
    });

    return Array.from(grouped.values())
      .map((artist) => ({
        ...artist,
        albumCount: artist.albums.size,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  }, [songs]);

  const favoriteSongs = songs.filter((song) => song.isLiked);

  const categories = [
    { id: 'songs', label: '曲' },
    { id: 'albums', label: 'アルバム' },
    { id: 'artists', label: 'アーティスト' },
    { id: 'favorites', label: 'お気に入り' },
  ];

  const selectedAlbum =
    selectedItem?.type === 'album'
      ? albums.find((album) => album.id === selectedItem.id)
      : null;

  const selectedArtist =
    selectedItem?.type === 'artist'
      ? artists.find((artist) => artist.id === selectedItem.id)
      : null;

  const detailSongs = selectedAlbum?.songs || selectedArtist?.songs || [];

  const renderSongList = (list) => (
    <div className="song-list">
      {list.map((song) => (
        <SongItem
          key={song.id}
          song={song}
          isCurrent={currentSong?.id === song.id}
          isPlaying={isPlaying}
          onClick={() => onPlaySong(song)}
          onPlayNext={() => onPlayNext(song)}
          onAddToQueue={() => onAddToQueue(song)}
          isLiked={Boolean(song.isLiked)}
          onToggleLike={() => onToggleLike(song.id)}
        />
      ))}
    </div>
  );

  // アルバム・アーティストの詳細画面
  if (selectedAlbum || selectedArtist) {
    const isAlbum = Boolean(selectedAlbum);
    const item = selectedAlbum || selectedArtist;

    return (
      <section className="library-page">
        <button
          className="library-back-button"
          onClick={() => setSelectedItem(null)}
        >
          ← ライブラリに戻る
        </button>

        <div className="library-detail-header">
          <div className="library-detail-art">
            {item.coverUrl ? (
              <img src={item.coverUrl} alt="" />
            ) : (
              <span>{isAlbum ? '▣' : '♫'}</span>
            )}
          </div>

          <div className="library-detail-info">
            <p className="eyebrow">{isAlbum ? 'ALBUM' : 'ARTIST'}</p>

            <h2>{item.name}</h2>

            <p>
              {isAlbum
                ? `${item.artist} · ${item.songs.length}曲`
                : `${item.albumCount}アルバム · ${item.songs.length}曲`}
            </p>
          </div>
        </div>

        <div className="library-detail-songs">
          {renderSongList(detailSongs)}
        </div>
      </section>
    );
  }

  return (
    <section className="library-page">
      <p className="eyebrow">YOUR COLLECTION</p>
      <h1>ライブラリ</h1>
      <p>{songs.length}曲を読み込み済み</p>
      <button className="import-button" onClick={onImport}>
        ＋ 音楽ファイルを追加
      </button>

      <div className="library-tabs">
        {categories.map((category) => (
          <button
            key={category.id}
            className={activeCategory === category.id ? 'active' : ''}
            onClick={() => setActiveCategory(category.id)}
          >
            {category.label}
          </button>
        ))}
      </div>

      {activeCategory === 'songs' &&
        (songs.length > 0 ? (
          renderSongList(songs)
        ) : (
          <div className="empty-library">
            <div className="empty-icon">♫</div>
            <h2>音楽がまだありません</h2>
            <p>お気に入りの音楽ファイルを追加しましょう。</p>
          </div>
        ))}

      {activeCategory === 'favorites' &&
        (favoriteSongs.length > 0 ? (
          renderSongList(favoriteSongs)
        ) : (
          <div className="empty-library">
            <div className="empty-icon">♡</div>
            <h2>お気に入りはまだありません</h2>
            <p>曲にハートを付けると、ここに表示されます。</p>
          </div>
        ))}

      {activeCategory === 'albums' &&
        (albums.length > 0 ? (
          <div className="library-album-grid">
            {albums.map((album) => (
              <button
                className="library-album-card"
                key={album.id}
                onClick={() => setSelectedItem({ type: 'album', id: album.id })}
              >
                <div className="library-album-art">
                  {album.coverUrl ? (
                    <img src={album.coverUrl} alt="" />
                  ) : (
                    <span>▣</span>
                  )}
                </div>

                <strong>{album.name}</strong>
                <span>{album.artist}</span>
                <span>{album.songs.length}曲</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-library">
            <div className="empty-icon">▣</div>
            <h2>アルバムがありません</h2>
          </div>
        ))}

      {activeCategory === 'artists' &&
        (artists.length > 0 ? (
          <div className="library-artist-list">
            {artists.map((artist) => (
              <button
                className="library-artist-card"
                key={artist.id}
                onClick={() =>
                  setSelectedItem({ type: 'artist', id: artist.id })
                }
              >
                <div className="library-artist-art">
                  {artist.coverUrl ? (
                    <img src={artist.coverUrl} alt="" />
                  ) : (
                    <span>♫</span>
                  )}
                </div>

                <div className="library-artist-info">
                  <strong>{artist.name}</strong>
                  <span>
                    {artist.albumCount}アルバム · {artist.songs.length}曲
                  </span>
                </div>

                <span className="library-artist-arrow">›</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-library">
            <div className="empty-icon">♫</div>
            <h2>アーティストがありません</h2>
          </div>
        ))}
    </section>
  );
}
