export default function TopBar({ searchQuery, onSearchChange, onSearchFocus }) {
  return (
    <header className="topbar">
      <div className="topbar-search">
        <span className="topbar-search-icon" aria-hidden="true">
          ⌕
        </span>

        <input
          type="search"
          className="topbar-search-input"
          placeholder="曲、アーティスト、アルバムを検索"
          aria-label="音楽を検索"
          value={searchQuery}
          onFocus={onSearchFocus}
          onChange={(event) => onSearchChange(event.target.value)}
        />

        {searchQuery && (
          <button
            type="button"
            className="topbar-search-clear"
            aria-label="検索をクリア"
            onClick={() => onSearchChange('')}
          >
            ×
          </button>
        )}
      </div>
    </header>
  );
}
