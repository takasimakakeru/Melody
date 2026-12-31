import './App.css';
import { useState, useRef, useEffect } from 'react';
import { parseBlob } from 'music-metadata';
import {
  parseEmbeddedLyrics,
  parseLyricsFile,
  matchSidecarLyrics,
  isLyricsFile,
} from './lyrics/lyricsParser.js';

import TopBar from './components/TopBar.jsx';
import BottomNav from './components/BottomNav.jsx';
import SongItem from './components/SongItem.jsx';
import MiniPlayer from './components/MiniPlayer.jsx';
import FullPlayer from './components/FullPlayer.jsx';
import LibraryPage from './components/LibraryPage.jsx';

import PlaybackEngine, {
  EQUALIZER_FREQUENCIES,
} from './engine/PlaybackEngine.js';
import QueueManager from './engine/QueueManager.js';
import { getAllSongs, saveSongs } from './storage/MusicDatabase.js';

import {
  getAllPlaylists,
  savePlaylist,
  deletePlaylist,
} from './storage/MusicDatabase.js';

import PlaylistPage from './components/PlaylistPage.jsx';

const albums = [
  {
    id: 1,
    title: 'Midnight Dreams',
    artist: 'Melody Selection',
    color: 'album-purple',
    icon: '🌌',
  },
  {
    id: 2,
    title: 'Neon Lights',
    artist: 'Electronic Collection',
    color: 'album-blue',
    icon: '🌃',
  },
  {
    id: 3,
    title: 'Summer Memories',
    artist: 'Various Artists',
    color: 'album-orange',
    icon: '🌅',
  },
  {
    id: 4,
    title: 'Lost in Space',
    artist: 'Ambient Works',
    color: 'album-pink',
    icon: '🪐',
  },
  {
    id: 5,
    title: 'Afterglow',
    artist: 'Night Drive',
    color: 'album-green',
    icon: '🌿',
  },
  {
    id: 6,
    title: 'Dreamscape',
    artist: 'Melody Selection',
    color: 'album-red',
    icon: '✨',
  },
];

// ========================================
// Equalizer presets
// ========================================

const EQ_STORAGE_KEY = 'melody-equalizer-settings';

const EQ_PRESETS = {
  Flat: {
    label: 'Flat',
    description: '補正なし',
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },

  'Bass Booster': {
    label: 'Bass Booster',
    description: '低音を強調',
    bands: [4, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  },

  'Treble Booster': {
    label: 'Treble Booster',
    description: '高音を強調',
    bands: [0, 0, 0, 0, 0, 1, 2, 4, 5, 4],
  },

  Vocal: {
    label: 'Vocal',
    description: 'ボーカルを聴きやすく',
    bands: [-2, -1, 0, 1, 3, 3, 2, 1, 0, -1],
  },

  Rock: {
    label: 'Rock',
    description: '低音と高音を強調',
    bands: [4, 3, 1, -1, -2, 0, 2, 3, 4, 4],
  },

  Electronic: {
    label: 'Electronic',
    description: '電子音楽向け',
    bands: [4, 4, 2, 0, -1, 1, 2, 3, 4, 3],
  },
};

// EQ設定の初期値
const DEFAULT_EQ_SETTINGS = {
  enabled: false,
  preset: 'Flat',
  bands: [...EQ_PRESETS.Flat.bands],
  customBands: null,
};

// 保存済みEQ設定を読み込む
function loadEqualizerSettings() {
  try {
    const saved = localStorage.getItem(EQ_STORAGE_KEY);

    if (!saved) {
      return { ...DEFAULT_EQ_SETTINGS };
    }

    const parsed = JSON.parse(saved);

    const validBands =
      Array.isArray(parsed.bands) &&
      parsed.bands.length === EQUALIZER_FREQUENCIES.length &&
      parsed.bands.every(
        (value) => typeof value === 'number' && Number.isFinite(value)
      );

    const validCustomBands =
      Array.isArray(parsed.customBands) &&
      parsed.customBands.length === EQUALIZER_FREQUENCIES.length &&
      parsed.customBands.every(
        (value) => typeof value === 'number' && Number.isFinite(value)
      );

    return {
      enabled: Boolean(parsed.enabled),

      preset: EQ_PRESETS[parsed.preset] ? parsed.preset : 'Flat',

      bands: validBands
        ? parsed.bands.map((value) => Math.max(-6, Math.min(6, value)))
        : [...DEFAULT_EQ_SETTINGS.bands],

      customBands: validCustomBands
        ? parsed.customBands.map((value) => Math.max(-6, Math.min(6, value)))
        : null,
    };
  } catch (error) {
    console.error('EQ設定の読み込みに失敗しました:', error);

    return {
      ...DEFAULT_EQ_SETTINGS,
      bands: [...DEFAULT_EQ_SETTINGS.bands],
    };
  }
}

// アルバムアートワークから代表色を抽出
function extractArtworkColor(imageUrl) {
  return new Promise((resolve) => {
    if (!imageUrl) {
      resolve('237, 139, 185');
      return;
    }

    const image = new Image();

    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', {
          willReadFrequently: true,
        });

        if (!context) {
          resolve('237, 139, 185');
          return;
        }

        canvas.width = 48;
        canvas.height = 48;

        context.drawImage(image, 0, 0, 48, 48);

        const pixels = context.getImageData(0, 0, 48, 48).data;

        const colors = new Map();

        for (let i = 0; i < pixels.length; i += 16) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const alpha = pixels[i + 3];

          if (alpha < 180) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const brightness = (max + min) / 2;
          const saturation = max === 0 ? 0 : (max - min) / max;

          // 暗すぎる色・白すぎる色・無彩色を除外
          if (brightness < 35 || brightness > 235 || saturation < 0.2) {
            continue;
          }

          // 色を32段階にまとめて集計
          const qr = Math.round(r / 32);
          const qg = Math.round(g / 32);
          const qb = Math.round(b / 32);

          const key = `${qr},${qg},${qb}`;

          const current = colors.get(key) || {
            count: 0,
            saturation: 0,
          };

          current.count += 1;
          current.saturation += saturation;

          colors.set(key, current);
        }

        let bestColor = null;
        let bestScore = -1;

        for (const [key, value] of colors) {
          const averageSaturation = value.saturation / value.count;

          const score = value.count * (0.5 + averageSaturation);

          if (score > bestScore) {
            bestScore = score;
            bestColor = key;
          }
        }

        if (!bestColor) {
          resolve('237, 139, 185');
          return;
        }

        const [r, g, b] = bestColor.split(',').map(Number);

        resolve(
          `${Math.min(r * 32 + 16, 255)}, ${Math.min(
            g * 32 + 16,
            255
          )}, ${Math.min(b * 32 + 16, 255)}`
        );
      } catch (error) {
        console.warn('[Melody] カラー抽出に失敗しました:', error);
        resolve('237, 139, 185');
      }
    };

    image.onerror = () => {
      resolve('237, 139, 185');
    };

    image.src = imageUrl;
  });
}

function QueuePanel({
  song,
  upNext,
  onClose,
  onRemoveFromQueue,
  onMoveQueueItem,
  onClearQueue,
}) {
  return (
    <div className="queue-panel">
      <div className="queue-panel-header">
        <button onClick={onClose} aria-label="キューを閉じる">
          ↓
        </button>

        <strong>再生キュー</strong>

        <button onClick={onClearQueue} disabled={upNext.length === 0}>
          クリア
        </button>
      </div>

      <div className="queue-current">
        <span className="queue-section-title">再生中</span>

        {song ? (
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
        ) : (
          <div className="queue-empty">再生中の曲はありません</div>
        )}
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
                  onClick={() => onMoveQueueItem(item.queueId, index - 1)}
                  disabled={index === 0}
                  aria-label="上へ移動"
                >
                  ↑
                </button>

                <button
                  onClick={() => onMoveQueueItem(item.queueId, index + 1)}
                  disabled={index === upNext.length - 1}
                  aria-label="下へ移動"
                >
                  ↓
                </button>

                <button
                  onClick={() => onRemoveFromQueue(item.queueId)}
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
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [songs, setSongs] = useState([]);
  const [currentSong, setCurrentSong] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off');
  const [isLibraryLoaded, setIsLibraryLoaded] = useState(false);
  const [upNext, setUpNext] = useState([]);
  const [themeColor, setThemeColor] = useState('237, 139, 185');
  const [libraryTab, setLibraryTab] = useState('all');
  const [volume, setVolume] = useState(1);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [playlists, setPlaylists] = useState([]);
  const [isPlaylistsLoaded, setIsPlaylistsLoaded] = useState(false);
  // EQ設定
  const [equalizer, setEqualizer] = useState(loadEqualizerSettings);

  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const lyricsInputRef = useRef(null);
  const engineRef = useRef(null);
  const isChangingTrackRef = useRef(false);
  const queueRef = useRef(new QueueManager());
  const objectUrlsRef = useRef([]);

  // Object URLを管理
  const createTrackedObjectURL = (blob) => {
    if (!blob) return null;

    const url = URL.createObjectURL(blob);
    objectUrlsRef.current.push(url);
    return url;
  };

  // 再生エンジンを初期化
  useEffect(() => {
    const engine = new PlaybackEngine(audioRef.current);
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // ========================================
  // Equalizer
  // ========================================

  // EQ設定を再生エンジンに反映
  useEffect(() => {
    const engine = engineRef.current;

    if (!engine) return;

    // 先に10バンドの設定を反映
    engine.setEqualizerBands(equalizer.bands);

    // その後にEQのON/OFFを反映
    engine.setEqualizerEnabled(equalizer.enabled);
  }, [equalizer.enabled, equalizer.bands]);

  // EQ設定をlocalStorageに保存
  useEffect(() => {
    try {
      localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(equalizer));
    } catch (error) {
      console.error('EQ設定の保存に失敗しました:', error);
    }
  }, [equalizer]);

  // IndexedDBから保存済みの曲を復元
  useEffect(() => {
    let cancelled = false;

    const restoreSongs = async () => {
      try {
        const savedSongs = await getAllSongs();
        if (cancelled) return;

        const restoredSongs = [];

        for (const song of savedSongs) {
          if (cancelled) return;

          let albumArtist = song.albumArtist || '';
          let albumArtistChecked = song.albumArtistChecked === true;

          // 過去の保存データにアルバムアーティストがなければ再取得
          if (!albumArtistChecked) {
            try {
              const metadata = await parseBlob(song.file);
              const common = metadata.common;

              albumArtist =
                common.albumartist ||
                common.albumartists?.join(', ') ||
                albumArtist;
            } catch (error) {
              console.warn(
                `アルバムアーティストを取得できませんでした: ${song.title}`,
                error
              );
            }

            albumArtistChecked = true;
          }

          restoredSongs.push({
            ...song,
            albumArtist,
            albumArtistChecked,
            isLiked: song.isLiked ?? false,
            lyrics: Array.isArray(song.lyrics) ? song.lyrics : [],
            url: createTrackedObjectURL(song.file),
            coverUrl: createTrackedObjectURL(song.coverBlob),
          });
        }

        setSongs(restoredSongs);
      } catch (error) {
        console.error('保存済みの音楽を復元できませんでした:', error);
      } finally {
        if (!cancelled) setIsLibraryLoaded(true);
      }
    };

    restoreSongs();

    return () => {
      cancelled = true;
    };
  }, []);

  // ライブラリの変更を再生キューに反映
  useEffect(() => {
    queueRef.current.setLibrary(songs);
  }, [songs]);

  // 曲をIndexedDBに保存
  useEffect(() => {
    if (!isLibraryLoaded) return;

    const songsToSave = songs.map((song) => ({
      id: song.id,
      title: song.title,
      artist: song.artist,
      album: song.album,
      albumArtist: song.albumArtist || '',
      albumArtistChecked: song.albumArtistChecked ?? false,
      duration: song.duration,
      file: song.file,
      coverBlob: song.coverBlob || null,
      isLiked: song.isLiked ?? false,

      // 歌詞データ
      lyrics: Array.isArray(song.lyrics) ? song.lyrics : [],
    }));

    saveSongs(songsToSave).catch((error) => {
      console.error('音楽ライブラリを保存できませんでした:', error);
    });
  }, [songs, isLibraryLoaded]);

  // アルバムアートワークからアプリ全体のテーマカラーを生成
  useEffect(() => {
    let cancelled = false;

    const updateTheme = async () => {
      const color = await extractArtworkColor(currentSong?.coverUrl);

      if (!cancelled) {
        setThemeColor(color);
      }
    };

    updateTheme();

    return () => {
      cancelled = true;
    };
  }, [currentSong?.coverUrl]);

  // 音楽ファイル・歌詞ファイルを読み込む
  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';

    const audioFiles = files.filter(
      (file) =>
        file.type.startsWith('audio/') ||
        /\.(mp3|wav|flac|m4a|aac|ogg|opus)$/i.test(file.name)
    );

    const lyricsFiles = files.filter(isLyricsFile);

    if (audioFiles.length === 0 && lyricsFiles.length === 0) {
      return;
    }

    // ----------------------------------------
    // 既存の曲と外部歌詞の照合
    // ----------------------------------------

    const existingLyricsUpdates = new Map();

    for (const song of songs) {
      if (!song.file || lyricsFiles.length === 0) continue;

      const matchedFiles = matchSidecarLyrics(song.file, lyricsFiles);

      if (matchedFiles.length === 0) continue;

      const parsedLyrics = [];

      for (const file of matchedFiles) {
        try {
          const lyric = await parseLyricsFile(file, {
            source: 'sidecar',
          });

          if (lyric) parsedLyrics.push(lyric);
        } catch (error) {
          console.error(`歌詞を読み込めませんでした: ${file.name}`, error);
        }
      }

      if (parsedLyrics.length > 0) {
        const existing = song.lyrics || [];

        const keys = new Set(
          existing.map(
            (item) => `${item.source}|${item.format}|${item.fileName}`
          )
        );

        const additions = parsedLyrics.filter(
          (item) => !keys.has(`${item.source}|${item.format}|${item.fileName}`)
        );

        existingLyricsUpdates.set(song.id, [...existing, ...additions]);
      }
    }

    // ----------------------------------------
    // 音楽ファイルの解析
    // ----------------------------------------

    const importedSongs = await Promise.all(
      audioFiles.map(async (file) => {
        const id = `${file.name}-${file.size}-${file.lastModified}`;

        // catch内でも利用できるように外側で初期化
        let metadata = null;
        let common = {};
        let duration = 0;
        let coverBlob = null;
        let embeddedLyrics = [];

        try {
          metadata = await parseBlob(file);
          common = metadata.common || {};
          duration = metadata.format.duration || 0;

          const pictures = common.picture || [];

          const cover =
            pictures.find((picture) =>
              /front cover/i.test(picture.type || '')
            ) || pictures[0];

          coverBlob = cover
            ? new Blob([cover.data], { type: cover.format })
            : null;

          // 音源内蔵歌詞を取得
          embeddedLyrics = parseEmbeddedLyrics(common.lyrics || []);
        } catch (error) {
          console.warn(`メタデータを取得できませんでした: ${file.name}`, error);
        }

        // ----------------------------------------
        // 同名の外部LRC/TXTを検索
        // ----------------------------------------

        const matchedFiles = matchSidecarLyrics(file, lyricsFiles);

        const sidecarLyrics = [];

        for (const lyricFile of matchedFiles) {
          try {
            const lyric = await parseLyricsFile(lyricFile, {
              source: 'sidecar',
            });

            if (lyric) {
              sidecarLyrics.push(lyric);
            }
          } catch (error) {
            console.error(
              `歌詞を読み込めませんでした: ${lyricFile.name}`,
              error
            );
          }
        }

        return {
          id,

          title: common.title || file.name.replace(/\.[^/.]+$/, ''),

          artist: common.artist || '不明なアーティスト',

          album: common.album || '不明なアルバム',

          albumArtist:
            common.albumartist || common.albumartists?.join(', ') || '',

          albumArtistChecked: true,

          duration,
          file,
          coverBlob,

          isLiked: false,

          // 埋め込み歌詞と外部歌詞
          lyrics: [...embeddedLyrics, ...sidecarLyrics],
        };
      })
    );

    // ----------------------------------------
    // Object URLを生成
    // ----------------------------------------

    const songsWithUrls = importedSongs.map((song) => ({
      ...song,
      url: createTrackedObjectURL(song.file),
      coverUrl: createTrackedObjectURL(song.coverBlob),
    }));

    // ----------------------------------------
    // ライブラリを更新
    // ----------------------------------------

    setSongs((previous) => {
      const updated = previous.map((song) => {
        const updatedLyrics = existingLyricsUpdates.get(song.id);

        if (!updatedLyrics) return song;

        return {
          ...song,
          lyrics: updatedLyrics,
        };
      });

      const existingIds = new Set(updated.map((song) => song.id));

      const uniqueSongs = songsWithUrls.filter(
        (song) => !existingIds.has(song.id)
      );

      return [...updated, ...uniqueSongs];
    });

    // 再生中の曲の歌詞も更新
    setCurrentSong((previous) => {
      if (!previous) return previous;

      const updatedLyrics = existingLyricsUpdates.get(previous.id);

      return updatedLyrics ? { ...previous, lyrics: updatedLyrics } : previous;
    });

    if (
      lyricsFiles.length > 0 &&
      audioFiles.length === 0 &&
      existingLyricsUpdates.size === 0
    ) {
      console.warn('[Melody] 対応する音源が見つかりませんでした。');
    }
  };

  // 再生中の曲に歌詞を手動追加
  const handleLyricsFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file || !currentSong) return;

    try {
      const lyric = await parseLyricsFile(file, {
        source: 'manual',
      });

      if (!lyric) {
        alert('歌詞を読み込めませんでした。');
        return;
      }

      setSongs((previous) =>
        previous.map((song) => {
          if (song.id !== currentSong.id) return song;

          const existing = song.lyrics || [];

          return {
            ...song,
            lyrics: [...existing, lyric],
          };
        })
      );

      setCurrentSong((previous) => {
        if (!previous || previous.id !== currentSong.id) {
          return previous;
        }

        return {
          ...previous,
          lyrics: [...(previous.lyrics || []), lyric],
        };
      });
    } catch (error) {
      console.error('歌詞の追加に失敗しました:', error);
      alert('歌詞ファイルを読み込めませんでした。');
    }
  };

  const refreshUpNext = () => {
    setUpNext(queueRef.current.getUpNext());
  };

  // キューに次の曲として追加
  const addToQueueNext = (song) => {
    queueRef.current.addNext(song);
    refreshUpNext();
  };

  // キューの最後に追加
  const addToQueueLast = (song) => {
    queueRef.current.addLast(song);
    refreshUpNext();
  };

  // キューから曲を削除
  const removeFromQueue = (queueId) => {
    queueRef.current.removeQueueItem(queueId);
    refreshUpNext();
  };

  // キュー内の曲を並び替え
  const moveQueueItem = (queueId, newIndex) => {
    queueRef.current.moveQueueItem(queueId, newIndex);
    refreshUpNext();
  };

  // キューをすべて削除
  const clearQueue = () => {
    queueRef.current.clearQueue();
    refreshUpNext();
  };

  // いいね状態を切り替え
  const toggleLike = (songId) => {
    setSongs((previous) =>
      previous.map((song) =>
        song.id === songId ? { ...song, isLiked: !song.isLiked } : song
      )
    );
  };

  // プレイリストを作成
  const createPlaylist = (name) => {
    const trimmedName = name.trim();

    if (!trimmedName) return;

    const now = Date.now();

    const newPlaylist = {
      id: `playlist-${crypto.randomUUID()}`,
      name: trimmedName,
      songIds: [],
      createdAt: now,
      updatedAt: now,
    };

    setPlaylists((previous) => [...previous, newPlaylist]);
  };

  // プレイリスト名を変更
  const renamePlaylist = (playlistId, name) => {
    const trimmedName = name.trim();

    if (!trimmedName) return;

    setPlaylists((previous) =>
      previous.map((playlist) =>
        playlist.id === playlistId
          ? {
              ...playlist,
              name: trimmedName,
              updatedAt: Date.now(),
            }
          : playlist
      )
    );
  };

  // プレイリストを削除
  const removePlaylist = async (playlistId) => {
    try {
      await deletePlaylist(playlistId);

      setPlaylists((previous) =>
        previous.filter((playlist) => playlist.id !== playlistId)
      );
    } catch (error) {
      console.error('プレイリストを削除できませんでした:', error);
    }
  };

  // プレイリストに曲を追加
  const addSongToPlaylist = (playlistId, songId) => {
    setPlaylists((previous) =>
      previous.map((playlist) => {
        if (playlist.id !== playlistId) return playlist;

        if (playlist.songIds.includes(songId)) return playlist;

        return {
          ...playlist,
          songIds: [...playlist.songIds, songId],
          updatedAt: Date.now(),
        };
      })
    );
  };

  // プレイリストから曲を削除
  const removeSongFromPlaylist = (playlistId, songId) => {
    setPlaylists((previous) =>
      previous.map((playlist) =>
        playlist.id === playlistId
          ? {
              ...playlist,
              songIds: playlist.songIds.filter((id) => id !== songId),
              updatedAt: Date.now(),
            }
          : playlist
      )
    );
  };

  // 曲を選択して再生
  const playSong = (song) => {
    isChangingTrackRef.current = true;

    queueRef.current.setCurrent(song);
    setCurrentSong(song);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
  };

  // 再生・一時停止
  const togglePlayback = () => {
    if (!currentSong) return;
    setIsPlaying((previous) => !previous);
  };

  // IndexedDBからプレイリストを復元
  useEffect(() => {
    let cancelled = false;

    const restorePlaylists = async () => {
      try {
        const savedPlaylists = await getAllPlaylists();

        if (!cancelled) {
          setPlaylists(savedPlaylists);
        }
      } catch (error) {
        console.error('プレイリストを復元できませんでした:', error);
      } finally {
        if (!cancelled) {
          setIsPlaylistsLoaded(true);
        }
      }
    };

    restorePlaylists();

    return () => {
      cancelled = true;
    };
  }, []);

  // プレイリストの変更を保存
  useEffect(() => {
    if (!isPlaylistsLoaded) return;

    const saveAll = async () => {
      try {
        await Promise.all(playlists.map((playlist) => savePlaylist(playlist)));
      } catch (error) {
        console.error('プレイリストを保存できませんでした:', error);
      }
    };

    saveAll();
  }, [playlists, isPlaylistsLoaded]);

  // 再生エンジンによる音源制御
  // 曲の切り替え時に音源を読み込み直す
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    audio.load();
  }, [currentSong]);

  // 再生・一時停止を音声要素に反映

  // 再生・一時停止を音声要素に反映
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !currentSong) return;

    if (isPlaying) {
      engine.play().catch((error) => {
        console.error('再生を開始できませんでした:', error);
        isChangingTrackRef.current = false;
        setIsPlaying(false);
      });
    } else {
      engine.pause();
    }
  }, [isPlaying, currentSong]);

  // 音量を変更
  const handleVolumeChange = (value) => {
    if (!Number.isFinite(value)) return;

    const nextVolume = Math.max(0, Math.min(1, value));

    setVolume(nextVolume);
    engineRef.current?.setVolume(nextVolume);
  };

  // ========================================
  // Equalizer handlers
  // ========================================

  // EQのON/OFF
  const handleEqEnabledChange = (enabled) => {
    setEqualizer((previous) => ({
      ...previous,
      enabled,
    }));
  };

  // プリセット変更
  const handleEqPresetChange = (presetName) => {
    if (presetName === 'Custom') {
      setEqualizer((previous) => {
        if (!previous.customBands) return previous;

        return {
          ...previous,
          preset: 'Custom',
          bands: [...previous.customBands],
        };
      });

      return;
    }

    const preset = EQ_PRESETS[presetName];

    if (!preset) return;

    setEqualizer((previous) => ({
      ...previous,
      preset: presetName,
      bands: [...preset.bands],
    }));
  };

  // 個別バンド変更
  const handleEqBandChange = (index, value) => {
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index >= EQUALIZER_FREQUENCIES.length ||
      !Number.isFinite(value)
    ) {
      return;
    }

    const nextValue = Math.max(-6, Math.min(6, value));

    setEqualizer((previous) => {
      const nextBands = [...previous.bands];

      nextBands[index] = nextValue;

      return {
        ...previous,
        preset: 'Custom',
        bands: nextBands,
      };
    });
  };

  // カスタム設定を保存
  const handleSaveCustomEq = () => {
    setEqualizer((previous) => ({
      ...previous,
      preset: 'Custom',
      customBands: [...previous.bands],
    }));
  };

  // 保存済みカスタム設定を読み込む
  const handleLoadCustomEq = () => {
    setEqualizer((previous) => {
      if (!previous.customBands) return previous;

      return {
        ...previous,
        preset: 'Custom',
        bands: [...previous.customBands],
      };
    });
  };

  // EQを初期状態に戻す
  const handleResetEq = () => {
    setEqualizer((previous) => ({
      ...previous,
      preset: 'Flat',
      bands: [...EQ_PRESETS.Flat.bands],
    }));
  };

  // 次の曲
  const playNext = (automatic = false) => {
    const nextSong = queueRef.current.next({ automatic });

    // キューから曲が取り出された可能性があるので更新
    refreshUpNext();

    if (!nextSong) {
      setIsPlaying(false);
      return;
    }

    if (nextSong.id === currentSong?.id) {
      engineRef.current?.seek(0);
      engineRef.current?.play().catch(() => setIsPlaying(false));
      setCurrentTime(0);
      setIsPlaying(true);
      return;
    }

    playSong(nextSong);
  };

  // 前の曲
  const playPrevious = () => {
    const engine = engineRef.current;

    if (currentTime > 3 && engine) {
      engine.seek(0);
      setCurrentTime(0);
      return;
    }

    const previousSong = queueRef.current.previous();

    refreshUpNext();

    if (!previousSong) return;

    if (previousSong.id === currentSong?.id) {
      engine?.seek(0);
      setCurrentTime(0);
      return;
    }

    playSong(previousSong);
  };

  // Android・ブラウザのメディアコントロールとの連携
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const session = navigator.mediaSession;

    const setHandler = (action, handler) => {
      try {
        session.setActionHandler(action, handler);
      } catch (error) {
        console.warn(`[Melody] ${action} は未対応です:`, error);
      }
    };

    if (currentSong) {
      const artwork = currentSong.coverUrl
        ? [
            {
              src: currentSong.coverUrl,
              sizes: '512x512',
              type: currentSong.coverBlob?.type || 'image/jpeg',
            },
          ]
        : [];

      session.metadata = new window.MediaMetadata({
        title: currentSong.title,
        artist: currentSong.artist,
        album: currentSong.album,
        artwork,
      });
    } else {
      session.metadata = null;
    }

    setHandler('play', () => {
      setIsPlaying(true);
    });

    setHandler('pause', () => {
      setIsPlaying(false);
    });

    setHandler('nexttrack', () => {
      playNext(false);
    });

    setHandler('previoustrack', () => {
      playPrevious();
    });

    setHandler('seekto', (details) => {
      if (Number.isFinite(details.seekTime)) {
        engineRef.current?.seek(details.seekTime);
        setCurrentTime(details.seekTime);
      }
    });

    setHandler('seekbackward', (details) => {
      const offset = details.seekOffset || 10;
      const nextTime = Math.max(0, currentTime - offset);

      engineRef.current?.seek(nextTime);
      setCurrentTime(nextTime);
    });

    setHandler('seekforward', (details) => {
      const offset = details.seekOffset || 10;
      const nextTime = Math.min(duration, currentTime + offset);

      engineRef.current?.seek(nextTime);
      setCurrentTime(nextTime);
    });

    return () => {
      [
        'play',
        'pause',
        'nexttrack',
        'previoustrack',
        'seekto',
        'seekbackward',
        'seekforward',
      ].forEach((action) => {
        try {
          session.setActionHandler(action, null);
        } catch {
          // 未対応のアクションは無視
        }
      });
    };
  }, [currentSong, currentTime, duration]);

  // OS側に再生状態を通知
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  // OS側に再生位置を通知
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!duration || !Number.isFinite(duration)) return;

    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: audioRef.current?.playbackRate || 1,
        position: Math.min(currentTime, duration),
      });
    } catch (error) {
      console.warn('[Melody] 再生位置を通知できませんでした:', error);
    }
  }, [currentTime, duration]);

  // 時間表示
  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds)) return '0:00';

    const minutes = Math.floor(seconds / 60);
    const remaining = Math.floor(seconds % 60);

    return `${minutes}:${String(remaining).padStart(2, '0')}`;
  };

  // シーク操作
  const seekTo = (event) => {
    const time = Number(event.target.value);
    engineRef.current?.seek(time);
    setCurrentTime(time);
  };

  // リピート切り替え
  const toggleRepeat = () => {
    const nextMode =
      repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';

    queueRef.current.setRepeatMode(nextMode);
    setRepeatMode(nextMode);
  };

  // シャッフル切り替え
  const toggleShuffle = () => {
    const nextValue = !isShuffle;

    queueRef.current.setShuffle(nextValue);
    setIsShuffle(nextValue);
  };

  // 検索結果
  const filteredSongs = songs.filter((song) => {
    const query = searchQuery.toLowerCase();

    return (
      song.title.toLowerCase().includes(query) ||
      song.artist.toLowerCase().includes(query) ||
      song.album.toLowerCase().includes(query)
    );
  });

  // Object URLを解放
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    };
  }, []);

  return (
    <div
      className="app-shell"
      style={{
        '--theme-rgb': themeColor,
      }}
    >
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setActiveTab('search');
        }}
        onSearchFocus={() => setActiveTab('search')}
      />

      <div className="desktop-layout">
        <main className="main-content">
          {/* 音楽・外部歌詞の一括読み込み */}
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg,.opus,.lrc,.txt"
            multiple
            hidden
            onChange={handleFiles}
          />

          {/* 再生中の曲への手動歌詞追加 */}
          <input
            ref={lyricsInputRef}
            type="file"
            accept=".lrc,.txt"
            hidden
            onChange={handleLyricsFile}
          />

          <audio
            ref={audioRef}
            src={currentSong?.url || undefined}
            preload="auto"
            onPlay={() => {
              setIsPlaying(true);
            }}
            onPlaying={() => {
              isChangingTrackRef.current = false;
              setIsPlaying(true);
              console.log('[Melody] 再生開始');
            }}
            onPause={() => {
              if (isChangingTrackRef.current) return;

              setIsPlaying(false);
              console.log('[Melody] 一時停止');
            }}
            onTimeUpdate={(event) =>
              setCurrentTime(event.currentTarget.currentTime)
            }
            onLoadedMetadata={(event) => {
              setDuration(event.currentTarget.duration);
              console.log('[Melody] メタデータ読み込み完了');
            }}
            onWaiting={() => {
              console.log('[Melody] データ読み込み待ち');
            }}
            onStalled={() => {
              console.warn('[Melody] データ取得が停止');
            }}
            onEnded={() => {
              console.log('[Melody] 曲終了');
              playNext(true);
            }}
            onError={(event) => {
              const audio = event.currentTarget;

              console.error('[Melody] 音源エラー:', {
                error: audio.error,
                src: audio.currentSrc,
                networkState: audio.networkState,
                readyState: audio.readyState,
              });

              isChangingTrackRef.current = false;
              setIsPlaying(false);
            }}
          />

          {activeTab === 'home' && (
            <section className="home-library">
              <div className="home-library-header">
                <button
                  className="home-import-button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  ＋ 曲を追加
                </button>
              </div>

              {songs.length === 0 ? (
                <div className="home-empty">
                  <div>♫</div>
                  <h2>音楽を追加しよう</h2>
                  <p>追加した曲のジャケットがここに表示されます。</p>
                  <button
                    className="import-button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    音楽ファイルを追加
                  </button>
                </div>
              ) : (
                <>
                  <div className="home-section-heading">
                    <h2>追加した音楽</h2>
                    <span>{songs.length}曲</span>
                  </div>

                  <div className="home-music-grid">
                    {[...songs].reverse().map((song) => (
                      <button
                        className={`home-music-card ${
                          currentSong?.id === song.id ? 'selected' : ''
                        }`}
                        key={song.id}
                        onClick={() => playSong(song)}
                      >
                        <div className="home-music-art">
                          {song.coverUrl ? (
                            <img src={song.coverUrl} alt="" />
                          ) : (
                            <div className="home-music-placeholder">♫</div>
                          )}

                          <span className="home-music-play">
                            {currentSong?.id === song.id && isPlaying
                              ? 'Ⅱ'
                              : '▶'}
                          </span>
                        </div>

                        <div className="home-music-title">{song.title}</div>

                        <div className="home-music-artist">{song.artist}</div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === 'library' && (
            <LibraryPage
              songs={songs}
              currentSong={currentSong}
              isPlaying={isPlaying}
              onPlaySong={playSong}
              onPlayNext={addToQueueNext}
              onAddToQueue={addToQueueLast}
              onToggleLike={toggleLike}
              onImport={() => fileInputRef.current?.click()}
            />
          )}

          {activeTab === 'playlists' && (
            <PlaylistPage
              playlists={playlists}
              songs={songs}
              onCreate={createPlaylist}
              onRename={renamePlaylist}
              onDelete={removePlaylist}
              onAddSong={addSongToPlaylist}
              onRemoveSong={removeSongFromPlaylist}
              onPlaySong={playSong}
            />
          )}

          {activeTab === 'search' && (
            <section className="search-page">
              <p className="eyebrow">SEARCH YOUR MUSIC</p>
              <h1>検索</h1>

              <div className="song-list" style={{ marginTop: 25 }}>
                {searchQuery &&
                  filteredSongs.map((song) => (
                    <SongItem
                      key={song.id}
                      song={song}
                      isCurrent={currentSong?.id === song.id}
                      isPlaying={isPlaying}
                      onClick={() => playSong(song)}
                      onPlayNext={() => addToQueueNext(song)}
                      onAddToQueue={() => addToQueueLast(song)}
                      isLiked={Boolean(song.isLiked)}
                      onToggleLike={() => toggleLike(song.id)}
                    />
                  ))}

                {searchQuery && filteredSongs.length === 0 && (
                  <p className="subheading">
                    該当する音楽が見つかりませんでした。
                  </p>
                )}

                {!searchQuery && (
                  <p className="subheading">
                    ライブラリに追加した音楽を検索できます。
                  </p>
                )}
              </div>
            </section>
          )}
        </main>

        {/* Desktop Now Playing Panel */}
        <aside className="now-playing-panel">
          {isQueueOpen ? (
            <QueuePanel
              song={currentSong}
              upNext={upNext}
              onClose={() => setIsQueueOpen(false)}
              onRemoveFromQueue={removeFromQueue}
              onMoveQueueItem={moveQueueItem}
              onClearQueue={clearQueue}
            />
          ) : (
            <>
              {currentSong?.coverUrl && (
                <div
                  className="now-playing-panel-backdrop"
                  key={currentSong.id}
                  aria-hidden="true"
                >
                  <img src={currentSong.coverUrl} alt="" />
                </div>
              )}

              <div className="now-playing-panel-header">
                <span>再生中</span>
                <span className="now-playing-panel-status">
                  {currentSong ? '♪ PLAYING' : 'MELODY'}
                </span>
              </div>

              {currentSong ? (
                <div className="now-playing-panel-content">
                  <div className="now-playing-panel-art">
                    {currentSong.coverUrl ? (
                      <img
                        src={currentSong.coverUrl}
                        alt={`${currentSong.album}のジャケット`}
                      />
                    ) : (
                      <div className="now-playing-panel-placeholder">♫</div>
                    )}
                  </div>

                  <div className="now-playing-panel-info">
                    <div className="now-playing-panel-track">
                      <div>
                        <h2>{currentSong.title}</h2>
                        <p>{currentSong.artist}</p>
                      </div>

                      <span className="now-playing-panel-music-icon">♪</span>
                    </div>

                    <div className="now-playing-panel-album">
                      <span className="now-playing-panel-label">アルバム</span>
                      <strong>{currentSong.album}</strong>
                      <span className="now-playing-panel-artist">
                        {currentSong.artist}
                      </span>
                    </div>

                    <div className="now-playing-panel-details">
                      <div>
                        <span>再生状態</span>
                        <strong>{isPlaying ? '再生中' : '一時停止中'}</strong>
                      </div>

                      <div>
                        <span>再生時間</span>
                        <strong>
                          {formatTime(currentTime)} / {formatTime(duration)}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="now-playing-panel-empty">
                  <div>♫</div>
                  <h3>再生中の曲はありません</h3>
                  <p>
                    ライブラリから音楽を再生すると、ここに詳細が表示されます。
                  </p>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {selectedAlbum && (
        <div className="modal-backdrop" onClick={() => setSelectedAlbum(null)}>
          <div
            className="album-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedAlbum(null)}
            >
              ✕
            </button>

            <div className={`album-art modal-art ${selectedAlbum.color}`}>
              <span>{selectedAlbum.icon}</span>
            </div>

            <h2>{selectedAlbum.title}</h2>
            <p>{selectedAlbum.artist}</p>
            <p className="modal-description">
              このアルバムはMelodyのデザインサンプルです。
            </p>
          </div>
        </div>
      )}

      <MiniPlayer
        song={currentSong}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        isShuffle={isShuffle}
        repeatMode={repeatMode}
        volume={volume}
        onVolumeChange={handleVolumeChange}
        onOpen={() => setIsPlayerOpen(true)}
        onOpenQueue={() => setIsQueueOpen(true)}
        onPrevious={playPrevious}
        onToggle={togglePlayback}
        onNext={() => playNext(false)}
        onSeek={seekTo}
        onShuffle={toggleShuffle}
        onRepeat={toggleRepeat}
        isLiked={Boolean(
          songs.find((song) => song.id === currentSong?.id)?.isLiked
        )}
        onToggleLike={() => toggleLike(currentSong.id)}
      />

      {isQueueOpen && (
        <div className="mobile-queue-overlay">
          <QueuePanel
            song={currentSong}
            upNext={upNext}
            onClose={() => setIsQueueOpen(false)}
            onRemoveFromQueue={removeFromQueue}
            onMoveQueueItem={moveQueueItem}
            onClearQueue={clearQueue}
          />
        </div>
      )}

      {isPlayerOpen && currentSong && (
        <FullPlayer
          song={currentSong}
          isLiked={Boolean(
            songs.find((song) => song.id === currentSong.id)?.isLiked
          )}
          onToggleLike={() => toggleLike(currentSong.id)}
          isPlaying={isPlaying}
          isShuffle={isShuffle}
          repeatMode={repeatMode}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          onVolumeChange={handleVolumeChange}
          // EQ設定
          eqEnabled={equalizer.enabled}
          eqPreset={equalizer.preset}
          eqBands={equalizer.bands}
          eqCustomBands={equalizer.customBands}
          eqPresets={EQ_PRESETS}
          eqFrequencies={EQUALIZER_FREQUENCIES}
          onEqEnabledChange={handleEqEnabledChange}
          onEqPresetChange={handleEqPresetChange}
          onEqBandChange={handleEqBandChange}
          onSaveCustomEq={handleSaveCustomEq}
          onLoadCustomEq={handleLoadCustomEq}
          onResetEq={handleResetEq}
          // 歌詞
          lyrics={currentSong.lyrics || []}
          onImportLyrics={() => lyricsInputRef.current?.click()}
          onClose={() => setIsPlayerOpen(false)}
          onToggle={togglePlayback}
          onPrevious={playPrevious}
          onNext={() => playNext(false)}
          onSeek={seekTo}
          onShuffle={toggleShuffle}
          onRepeat={toggleRepeat}
          formatTime={formatTime}
          upNext={upNext}
          onRemoveFromQueue={removeFromQueue}
          onMoveQueueItem={moveQueueItem}
          onClearQueue={clearQueue}
        />
      )}

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}
