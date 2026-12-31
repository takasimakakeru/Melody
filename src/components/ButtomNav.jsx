const tabs = [
  { id: 'home', icon: '⌂', label: 'ホーム' },
  { id: 'library', icon: '▤', label: 'ライブラリ' },
  { id: 'playlists', icon: '♫', label: 'プレイリスト' },
  { id: 'search', icon: '⌕', label: '検索' },
];

export default function BottomNav({ activeTab, onTabChange }) {
  return (
    <nav className="bottom-nav">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onTabChange(tab.id)}
        >
          <span className="nav-icon">{tab.icon}</span>
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
