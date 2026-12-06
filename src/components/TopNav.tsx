export type PageKey = 'record' | 'dashboard' | 'review' | 'all' | 'settings';

const items: { key: PageKey; label: string }[] = [
  { key: 'record', label: '记一笔' },
  { key: 'dashboard', label: '数据看板' },
  { key: 'review', label: '收支复盘' },
  { key: 'all', label: '所有记录' },
  { key: 'settings', label: '模型设置' },
];

export default function TopNav({
  page,
  onNavigate,
}: {
  page: PageKey;
  onNavigate: (page: PageKey) => void;
}) {
  return (
    <header className="topnav-wrap">
      <nav className="topnav" aria-label="主导航">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            className={page === item.key ? 'topnav-item active' : 'topnav-item'}
            aria-current={page === item.key ? 'page' : undefined}
            onClick={() => onNavigate(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
