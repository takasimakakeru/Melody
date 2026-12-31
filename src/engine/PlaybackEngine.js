const EQUALIZER_FREQUENCIES = [
  31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
];

const EQUALIZER_MIN_DB = -6;
const EQUALIZER_MAX_DB = 6;
const EQUALIZER_Q = 1.4;

// 同じaudio要素へのMediaElementAudioSourceNodeの
// 二重生成を防ぐための管理表
const audioGraphRegistry = new WeakMap();

// AudioParamの値を滑らかに変更
function setAudioParam(param, value, audioContext) {
  if (!param) return;

  try {
    param.cancelScheduledValues(audioContext.currentTime);
    param.setTargetAtTime(value, audioContext.currentTime, 0.015);
  } catch {
    param.value = value;
  }
}

// Web Audio APIの音声グラフを生成
function createAudioGraph(audioElement) {
  const AudioContextClass =
    globalThis.AudioContext || globalThis.webkitAudioContext;

  if (!AudioContextClass) return null;

  let audioContext = null;
  let source = null;
  let filters = [];
  let outputGain = null;

  try {
    audioContext = new AudioContextClass();

    // HTMLAudioElementから音声を取り出す
    source = audioContext.createMediaElementSource(audioElement);

    // 10バンドのEQフィルターを生成
    filters = EQUALIZER_FREQUENCIES.map((frequency) => {
      const filter = audioContext.createBiquadFilter();

      filter.type = 'peaking';

      filter.frequency.value = Math.min(frequency, audioContext.sampleRate / 2);

      filter.Q.value = EQUALIZER_Q;
      filter.gain.value = 0;

      return filter;
    });

    // 最終音量を調整するGainNode
    outputGain = audioContext.createGain();
    outputGain.gain.value = 1;

    // 音声を10個のフィルターに通す
    source.connect(filters[0]);

    for (let index = 0; index < filters.length - 1; index++) {
      filters[index].connect(filters[index + 1]);
    }

    // 最後に音量調節を経由して出力
    filters[filters.length - 1].connect(outputGain);
    outputGain.connect(audioContext.destination);

    return {
      audioContext,
      source,
      filters,
      outputGain,
      bands: Array(EQUALIZER_FREQUENCIES.length).fill(0),
      enabled: false,
      cleanupTimer: null,
    };
  } catch (error) {
    console.error('EQ音声グラフを初期化できませんでした:', error);

    // EQの構築に失敗しても、可能なら直接出力に切り替える
    if (audioContext && source) {
      try {
        source.disconnect();
        source.connect(audioContext.destination);

        return {
          audioContext,
          source,
          filters: [],
          outputGain: null,
          bands: Array(EQUALIZER_FREQUENCIES.length).fill(0),
          enabled: false,
          cleanupTimer: null,
        };
      } catch (fallbackError) {
        console.error('音声の直接出力にも失敗しました:', fallbackError);
      }
    }

    if (audioContext && audioContext.state !== 'closed') {
      audioContext.close().catch(() => {});
    }

    return null;
  }
}

export default class PlaybackEngine {
  constructor(audioElement) {
    if (!audioElement) {
      throw new Error('Audio elementが見つかりません。');
    }

    this.audio = audioElement;
    this.audio.preload = 'auto';

    let graph = audioGraphRegistry.get(audioElement);

    // React StrictModeによる再初期化の場合は既存のグラフを再利用
    if (graph?.cleanupTimer) {
      clearTimeout(graph.cleanupTimer);
      graph.cleanupTimer = null;
    }

    if (!graph) {
      graph = createAudioGraph(audioElement);

      if (graph) {
        audioGraphRegistry.set(audioElement, graph);
      }
    }

    this.graph = graph;
    this.audioContext = graph?.audioContext || null;
    this.filters = graph?.filters || [];
    this.outputGain = graph?.outputGain || null;

    // 音量調節はGainNode側で行う
    // Web Audio APIが使えない場合はaudio.volumeを利用
    this.audio.volume = 1;
    this.setVolume(1);
  }

  // 再生
  async play() {
    try {
      if (this.audioContext?.state === 'suspended') {
        try {
          await this.audioContext.resume();
        } catch (resumeError) {
          console.warn('AudioContextを再開できませんでした:', resumeError);
        }
      }

      await this.audio.play();
      return true;
    } catch (error) {
      console.error('再生に失敗しました:', error);
      throw error;
    }
  }

  // 一時停止
  pause() {
    this.audio.pause();
  }

  // 再生位置を変更
  seek(time) {
    if (!Number.isFinite(time)) return;

    const duration = this.audio.duration || Infinity;

    this.audio.currentTime = Math.max(0, Math.min(time, duration));
  }

  // 音量を変更（0〜1）
  setVolume(volume) {
    if (!Number.isFinite(volume)) return;

    const nextVolume = Math.max(0, Math.min(1, volume));

    if (this.outputGain && this.audioContext) {
      setAudioParam(this.outputGain.gain, nextVolume, this.audioContext);
    } else {
      this.audio.volume = nextVolume;
    }
  }

  // EQが利用可能か確認
  isEqualizerAvailable() {
    return this.filters.length === EQUALIZER_FREQUENCIES.length;
  }

  // EQのON/OFF
  setEqualizerEnabled(enabled) {
    if (!this.isEqualizerAvailable() || !this.audioContext) {
      return false;
    }

    this.graph.enabled = Boolean(enabled);

    this.graph.bands.forEach((gain, index) => {
      setAudioParam(
        this.filters[index].gain,
        this.graph.enabled ? gain : 0,
        this.audioContext
      );
    });

    return true;
  }

  // 指定したバンドを変更（index: 0〜9 / gain: -6〜+6 dB）
  setEqualizerBand(index, gain) {
    if (
      !this.isEqualizerAvailable() ||
      !this.audioContext ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= this.filters.length ||
      !Number.isFinite(gain)
    ) {
      return false;
    }

    const nextGain = Math.max(
      EQUALIZER_MIN_DB,
      Math.min(EQUALIZER_MAX_DB, gain)
    );

    this.graph.bands[index] = nextGain;

    setAudioParam(
      this.filters[index].gain,
      this.graph.enabled ? nextGain : 0,
      this.audioContext
    );

    return true;
  }

  // 10バンドを一括変更
  setEqualizerBands(bands) {
    if (
      !this.isEqualizerAvailable() ||
      !this.audioContext ||
      !Array.isArray(bands) ||
      bands.length !== EQUALIZER_FREQUENCIES.length ||
      !bands.every(Number.isFinite)
    ) {
      return false;
    }

    bands.forEach((gain, index) => {
      this.setEqualizerBand(index, gain);
    });

    return true;
  }

  // 現在のEQ設定を取得
  getEqualizerSettings() {
    return {
      available: this.isEqualizerAvailable(),
      enabled: Boolean(this.graph?.enabled),
      bands: this.graph ? [...this.graph.bands] : Array(10).fill(0),
    };
  }

  // 再生速度を変更
  setPlaybackRate(rate) {
    if (!Number.isFinite(rate)) return;

    this.audio.playbackRate = Math.max(0.5, Math.min(2, rate));
  }

  // 現在の再生位置
  getCurrentTime() {
    return this.audio.currentTime || 0;
  }

  // 現在の曲の長さ
  getDuration() {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  // リソースを解放
  destroy() {
    this.audio.pause();

    const graph = this.graph;
    if (!graph) return;

    if (graph.cleanupTimer) {
      clearTimeout(graph.cleanupTimer);
    }

    // StrictModeのEffect再実行時に再利用できるよう、
    // 次のタスクまで解放を遅らせる
    graph.cleanupTimer = setTimeout(() => {
      if (audioGraphRegistry.get(this.audio) !== graph) {
        return;
      }

      graph.cleanupTimer = null;

      try {
        graph.source.disconnect();

        graph.filters.forEach((filter) => {
          filter.disconnect();
        });

        graph.outputGain?.disconnect();
      } catch (error) {
        console.warn('EQ音声ノードの切断に失敗しました:', error);
      }

      audioGraphRegistry.delete(this.audio);

      if (graph.audioContext.state !== 'closed') {
        graph.audioContext.close().catch((error) => {
          console.warn('AudioContextを終了できませんでした:', error);
        });
      }
    }, 0);
  }
}

export { EQUALIZER_FREQUENCIES, EQUALIZER_MIN_DB, EQUALIZER_MAX_DB };
