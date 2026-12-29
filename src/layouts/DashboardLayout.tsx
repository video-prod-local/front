import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Cpu, Film, FolderKanban, LayoutDashboard, Library, ListChecks, Menu, Settings, Sparkles, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Logo from '../components/Logo.tsx';
import EngineBadge from '../components/EngineBadge.tsx';
import { cn } from '../utils/cn.ts';

interface NavItem {
  label: string;
  icon: LucideIcon;
  to: string;
  soon?: boolean;
}

const NAV_SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Criar',
    items: [
      { label: 'Gerar', icon: Sparkles, to: '/generate' },
      { label: 'Editor', icon: Film, to: '/editor' },
      { label: 'Biblioteca', icon: Library, to: '/library' },
    ],
  },
  {
    label: 'Estúdio',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
      { label: 'Projetos', icon: FolderKanban, to: '/projects' },
    ],
  },
  {
    label: 'Motor',
    items: [
      { label: 'Fila de jobs', icon: ListChecks, to: '/jobs' },
      { label: 'Motor', icon: Cpu, to: '/engine' },
      { label: 'Configurações', icon: Settings, to: '/settings' },
    ],
  },
];

const TITLES: Array<{ match: RegExp; title: string }> = [
  { match: /^\/generate/, title: 'Gerar' },
  { match: /^\/editor/, title: 'Editor' },
  { match: /^\/library/, title: 'Biblioteca' },
  { match: /^\/dashboard/, title: 'Dashboard' },
  { match: /^\/projects/, title: 'Projetos' },
  { match: /^\/jobs/, title: 'Fila de jobs' },
  { match: /^\/engine/, title: 'Motor' },
  { match: /^\/settings/, title: 'Configurações' },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-line px-4">
        <Logo />
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Navegação principal">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mb-5">
            <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-faint">{section.label}</div>
            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary-soft text-primary before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary'
                          : 'text-muted hover:bg-surface-2 hover:text-ink',
                      )
                    }
                  >
                    <item.icon className="size-[18px] shrink-0" aria-hidden="true" />
                    <span className="flex-1">{item.label}</span>
                    {item.soon ? (
                      <span className="rounded-full border border-line px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-faint">
                        Fase 2
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line px-4 py-3 text-[11px] text-faint">
        <div className="font-mono">v0.1.0 · local</div>
        <div className="mt-0.5">Sem nuvem, sem login, sem créditos.</div>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pageTitle = TITLES.find((item) => item.match.test(location.pathname))?.title ?? 'Estúdio Local';

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Sidebar fixa (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      {/* Drawer (mobile/tablet) */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-line bg-surface shadow-pop">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menu"
              className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <h1 className="truncate font-display text-base font-semibold text-ink">{pageTitle}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <EngineBadge />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
