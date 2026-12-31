export default function Equalizer({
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
}) {
  return (
    <section className="equalizer">
      <div className="equalizer-header">
        <div className="equalizer-heading">
          <span className="equalizer-eyebrow">SOUND SETTINGS</span>
          <h2>イコライザ</h2>
        </div>

        <button
          type="button"
          className={`equalizer-toggle ${eqEnabled ? 'active' : ''}`}
          onClick={() => onEqEnabledChange?.(!eqEnabled)}
          aria-pressed={eqEnabled}
        >
          <span className="equalizer-toggle-indicator" />
          {eqEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="equalizer-preset">
        <label htmlFor="equalizer-preset-select">プリセット</label>

        <select
          id="equalizer-preset-select"
          value={eqPreset}
          onChange={(event) => onEqPresetChange?.(event.target.value)}
        >
          {Object.entries(eqPresets).map(([key, preset]) => (
            <option key={key} value={key}>
              {preset.label}
            </option>
          ))}

          <option
            value="Custom"
            disabled={!eqCustomBands && eqPreset !== 'Custom'}
          >
            Custom
          </option>
        </select>

        {eqPresets[eqPreset] && (
          <p className="equalizer-description">
            {eqPresets[eqPreset].description}
          </p>
        )}

        {eqPreset === 'Custom' && (
          <p className="equalizer-description">カスタム設定</p>
        )}
      </div>

      <div className={`equalizer-bands ${eqEnabled ? 'enabled' : 'disabled'}`}>
        {eqFrequencies.map((frequency, index) => {
          const value = eqBands[index] ?? 0;

          return (
            <div className="equalizer-band" key={frequency}>
              <span className="equalizer-band-value">
                {value > 0 ? '+' : ''}
                {value.toFixed(1)}
              </span>

              <input
                type="range"
                className="equalizer-band-slider"
                min="-6"
                max="6"
                step="0.5"
                value={value}
                disabled={!eqEnabled}
                onChange={(event) =>
                  onEqBandChange?.(index, Number(event.target.value))
                }
                aria-label={`${frequency} Hz`}
                style={{
                  '--eq-progress': `${((value + 6) / 12) * 100}%`,
                }}
              />

              <span className="equalizer-band-frequency">
                {frequency >= 1000 ? `${frequency / 1000}k` : frequency}
              </span>
            </div>
          );
        })}
      </div>

      <div className="equalizer-scale">
        <span>−6 dB</span>
        <span>0 dB</span>
        <span>＋6 dB</span>
      </div>

      <div className="equalizer-actions">
        <button type="button" onClick={onSaveCustomEq}>
          カスタムを保存
        </button>

        <button
          type="button"
          onClick={onLoadCustomEq}
          disabled={!eqCustomBands}
        >
          保存した設定を読み込む
        </button>

        <button type="button" onClick={onResetEq}>
          リセット
        </button>
      </div>
    </section>
  );
}
