const DB_NAME = 'MelodyDatabase';
const DB_VERSION = 2;

const SONG_STORE = 'songs';
const PLAYLIST_STORE = 'playlists';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      // 既存の楽曲データを維持
      if (!db.objectStoreNames.contains(SONG_STORE)) {
        db.createObjectStore(SONG_STORE, {
          keyPath: 'id',
        });
      }

      // プレイリスト保存領域
      if (!db.objectStoreNames.contains(PLAYLIST_STORE)) {
        db.createObjectStore(PLAYLIST_STORE, {
          keyPath: 'id',
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// 保存済みの楽曲を取得
export async function getAllSongs() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SONG_STORE, 'readonly');
    const request = transaction.objectStore(SONG_STORE).getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);

    transaction.oncomplete = () => db.close();
    transaction.onerror = () => db.close();
  });
}

// 楽曲を保存
export async function saveSongs(songs) {
  if (!songs.length) return;

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(SONG_STORE, 'readwrite');
    const store = transaction.objectStore(SONG_STORE);

    songs.forEach((song) => {
      store.put(song);
    });

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };

    transaction.onabort = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };
  });
}

// プレイリスト一覧を取得
export async function getAllPlaylists() {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PLAYLIST_STORE, 'readonly');
    const request = transaction.objectStore(PLAYLIST_STORE).getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);

    transaction.oncomplete = () => db.close();
    transaction.onerror = () => db.close();
  });
}

// プレイリストを保存・更新
export async function savePlaylist(playlist) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PLAYLIST_STORE, 'readwrite');

    transaction.objectStore(PLAYLIST_STORE).put(playlist);

    transaction.oncomplete = () => {
      db.close();
      resolve(playlist);
    };

    transaction.onerror = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };

    transaction.onabort = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };
  });
}

// プレイリストを削除
export async function deletePlaylist(playlistId) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(PLAYLIST_STORE, 'readwrite');

    transaction.objectStore(PLAYLIST_STORE).delete(playlistId);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      const error = transaction.error;
      db.close();
      reject(error);
    };
  });
}
