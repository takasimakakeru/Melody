export default class QueueManager {
  constructor() {
    // ライブラリの曲
    this.library = [];

    // 次に再生する曲（手動追加分）
    this.upNext = [];

    // 現在再生中の曲
    this.currentSong = null;

    // 再生履歴
    this.history = [];

    this.shuffle = false;
    this.repeatMode = 'off';

    this.queueItemCounter = 0;
  }

  // ライブラリを更新
  setLibrary(songs) {
    this.library = [...songs];

    // 現在の曲がライブラリに残っていれば最新データに更新
    if (this.currentSong) {
      const updatedSong = this.library.find(
        (song) => song.id === this.currentSong.id
      );

      if (updatedSong) {
        this.currentSong = updatedSong;
      }
    }

    // キュー内の曲も最新データに更新
    this.upNext = this.upNext.map((item) => {
      const updatedSong = this.library.find((song) => song.id === item.song.id);

      return updatedSong ? { ...item, song: updatedSong } : item;
    });
  }

  // 現在の曲を設定
  setCurrent(song) {
    if (!song) return;

    if (this.currentSong && this.currentSong.id !== song.id) {
      this.history.push(this.currentSong);
    }

    this.currentSong = song;
  }

  getCurrent() {
    return this.currentSong;
  }

  // 次に再生する曲として追加
  addNext(song) {
    if (!song) return;

    this.upNext.unshift({
      queueId: ++this.queueItemCounter,
      song,
    });
  }

  // キューの最後に追加
  addLast(song) {
    if (!song) return;

    this.upNext.push({
      queueId: ++this.queueItemCounter,
      song,
    });
  }

  // キューから削除
  removeQueueItem(queueId) {
    this.upNext = this.upNext.filter((item) => item.queueId !== queueId);
  }

  // キュー内の並び替え
  moveQueueItem(queueId, newIndex) {
    const oldIndex = this.upNext.findIndex((item) => item.queueId === queueId);

    if (oldIndex === -1) return;

    const [item] = this.upNext.splice(oldIndex, 1);

    const targetIndex = Math.max(0, Math.min(newIndex, this.upNext.length));

    this.upNext.splice(targetIndex, 0, item);
  }

  // 次に再生する曲一覧
  getUpNext() {
    return [...this.upNext];
  }

  // キューを空にする
  clearQueue() {
    this.upNext = [];
  }

  // シャッフル設定
  setShuffle(enabled) {
    this.shuffle = Boolean(enabled);
  }

  // リピート設定
  setRepeatMode(mode) {
    if (!['off', 'all', 'one'].includes(mode)) return;

    this.repeatMode = mode;
  }

  // 次の曲
  next({ automatic = false } = {}) {
    if (!this.currentSong && this.library.length === 0) {
      return null;
    }

    // 1曲リピート（自動再生時のみ）
    if (automatic && this.repeatMode === 'one' && this.currentSong) {
      return this.currentSong;
    }

    // 追加されたキューを優先
    if (this.upNext.length > 0) {
      if (this.currentSong) {
        this.history.push(this.currentSong);
      }

      const nextItem = this.upNext.shift();
      this.currentSong = nextItem.song;

      return this.currentSong;
    }

    if (this.library.length === 0) return null;

    const currentIndex = this.library.findIndex(
      (song) => song.id === this.currentSong?.id
    );

    let nextSong = null;

    // シャッフル再生
    if (this.shuffle) {
      const candidates = this.library.filter(
        (song) => song.id !== this.currentSong?.id
      );

      if (candidates.length > 0) {
        const randomIndex = Math.floor(Math.random() * candidates.length);

        nextSong = candidates[randomIndex];
      } else if (this.repeatMode === 'all') {
        nextSong = this.library[0];
      }
    } else {
      // 通常のライブラリ順
      const nextIndex = currentIndex + 1;

      if (currentIndex === -1) {
        nextSong = this.library[0];
      } else if (nextIndex < this.library.length) {
        nextSong = this.library[nextIndex];
      } else if (this.repeatMode === 'all') {
        nextSong = this.library[0];
      }
    }

    if (!nextSong) return null;

    if (this.currentSong) {
      this.history.push(this.currentSong);
    }

    this.currentSong = nextSong;

    return nextSong;
  }

  // 前の曲
  previous() {
    // 履歴があれば履歴から戻る
    if (this.history.length > 0) {
      const previousSong = this.history.pop();

      if (this.currentSong) {
        this.upNext.unshift({
          queueId: ++this.queueItemCounter,
          song: this.currentSong,
        });
      }

      this.currentSong = previousSong;
      return previousSong;
    }

    if (this.library.length === 0) return null;

    const currentIndex = this.library.findIndex(
      (song) => song.id === this.currentSong?.id
    );

    if (currentIndex > 0) {
      this.currentSong = this.library[currentIndex - 1];
      return this.currentSong;
    }

    if (this.repeatMode === 'all') {
      this.currentSong = this.library[this.library.length - 1];
      return this.currentSong;
    }

    return this.currentSong;
  }
}
