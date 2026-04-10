import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useThemeContext } from '../../context/ThemeContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import NotificationBell from '../common/NotificationBell';
import {
  LayoutDashboard,
  Archive,
  FolderTree,
  Truck,
  ArrowRightLeft,
  FileText,
  Warehouse,
  Users,
  ClipboardList,
  Menu,
  Sun,
  Moon,
  LogOut,
  Settings,
  ChevronDown,
  Building,
  Building2,
  Layers,
  MapPinned,
} from 'lucide-react';

const navSections = [
  {
    label: 'Overview',
    items: [{ path: '/', icon: LayoutDashboard, label: 'Dashboard' }],
  },
  {
    label: 'Workspace',
    items: [{ path: '/floor-plan', icon: MapPinned, label: 'Floor Plan' }],
  },
  {
    label: 'Inventory',
    items: [
      { path: '/materials', icon: Archive, label: 'Materials' },
      { path: '/categories', icon: FolderTree, label: 'Categories' },
      { path: '/warehouses', icon: Warehouse, label: 'Warehouses', roles: ['admin', 'manager'] },
      { path: '/companies', icon: Building, label: 'Companies', roles: ['admin', 'manager'] },
      { path: '/departments', icon: Building2, label: 'Departments', roles: ['admin', 'manager'] },
      { path: '/employees', icon: Users, label: 'Employees', roles: ['admin', 'manager'] },
    ],
  },
  {
    label: 'Supply Chain',
    items: [
      { path: '/suppliers', icon: Truck, label: 'Suppliers' },
      { path: '/purchase-orders', icon: FileText, label: 'Purchase Orders' },
      { path: '/transactions', icon: ArrowRightLeft, label: 'Transactions' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { path: '/users', icon: Users, label: 'Users', roles: ['admin', 'manager'] },
      { path: '/audit', icon: ClipboardList, label: 'Audit Log', roles: ['admin'] },
      { path: '/settings', icon: Settings, label: 'Settings', roles: ['admin'] },
    ],
  },
];

interface SidebarContentProps {
  filteredSections: {
    label: string;
    items: { path: string; icon: React.ComponentType<{ size?: number }>; label: string }[];
  }[];
  setMobileOpen: (open: boolean) => void;
  avatarUrl: string;
  initials: string;
  user: {
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    id: string;
    avatar_url?: string;
  } | null;
  navigate: (path: string) => void;
  handleLogout: () => void;
}

const SidebarContent = ({
  filteredSections,
  setMobileOpen,
  avatarUrl,
  initials,
  user,
  navigate,
  handleLogout,
}: SidebarContentProps) => (
  <div className="flex flex-col h-full">
    {/* Logo */}
    <div className="px-5 py-5 border-b border-border">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-primary-500 flex items-center justify-center">
          <Layers className="text-white" size={18} />
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-tight">Material Management</h2>
          <p className="text-[10px] text-muted-foreground">Inventory System</p>
        </div>
      </div>
    </div>

    {/* Navigation */}
    <ScrollArea className="flex-1 px-3 py-3">
      {filteredSections.map((section, si) => (
        <div key={section.label} className={cn(si > 0 && 'mt-5')}>
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70 select-none">
            {section.label}
          </p>
          <div className="space-y-0.5">
            {section.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }: { isActive: boolean }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary-500 text-white shadow-sm'
                      : 'text-muted-foreground hover:bg-background hover:text-foreground',
                  )
                }
              >
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </ScrollArea>

    {/* User Mini Card at Bottom */}
    <div className="px-3 py-3 border-t border-border">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <div className="flex items-center gap-3 px-2 py-2 rounded-lg bg-primary-50/50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 border border-primary-200 dark:border-primary-500/30 cursor-pointer transition-colors">
            <Avatar className="h-8 w-8">
              {avatarUrl && <AvatarImage src={avatarUrl} alt="avatar" />}
              <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate">
                {user?.first_name} {user?.last_name}
              </p>
              <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
            </div>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Account</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate('/profile')}>My Profile</DropdownMenuItem>
          {user?.role === 'admin' && (
            <DropdownMenuItem onClick={() => navigate('/settings')}>Settings</DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout} className="text-error-600 dark:text-error-400">
            <LogOut className="size-3.5 mr-2" /> Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
);

export default function MainLayout() {
  const { user, logout, hasRole } = useAuth();
  const { mode, toggleTheme } = useThemeContext();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  const initials = user ? (user.first_name[0] + user.last_name[0]).toUpperCase() : '?';
  const avatarUrl =
    user?.avatar_url || (user?.id ? localStorage.getItem(`user_${user.id}_avatar`) || '' : '');

  const filteredSections = navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.roles || item.roles.some((r) => hasRole(r))),
    }))
    .filter((section) => section.items.length > 0);

  const roleBadgeVariant =
    user?.role === 'admin'
      ? ('destructive' as const)
      : user?.role === 'manager'
        ? ('warning' as const)
        : ('default' as const);

  const sidebarProps: SidebarContentProps = {
    filteredSections,
    setMobileOpen,
    avatarUrl,
    initials,
    user,
    navigate,
    handleLogout,
  };

  return (
    <TooltipProvider>
      <div className="flex h-screen bg-background overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[260px] lg:flex-col bg-card border-r border-border shrink-0">
          <SidebarContent {...sidebarProps} />
        </aside>

        {/* Mobile Sidebar (Sheet) */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-[260px] p-0">
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <SheetDescription className="sr-only">Main navigation sidebar</SheetDescription>
            <SidebarContent {...sidebarProps} />
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="h-14 bg-card border-b border-border flex items-center justify-between px-4 shrink-0">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Toggle menu"
            >
              <Menu size={20} />
            </Button>
            <div className="flex-1" />
            <div className="flex items-center gap-1.5">
              <NotificationBell />

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleTheme}
                    aria-label="Toggle theme"
                  >
                    {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Toggle theme</TooltipContent>
              </Tooltip>

              {user && (
                <Badge variant={roleBadgeVariant} className="hidden sm:inline-flex">
                  {user.role}
                </Badge>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2 px-2 h-9">
                    <Avatar className="h-7 w-7">
                      {avatarUrl && <AvatarImage src={avatarUrl} alt="avatar" />}
                      <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
                    </Avatar>
                    <ChevronDown size={14} className="text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium">
                        {user?.first_name} {user?.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground">{user?.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/profile')}>
                    <Settings size={14} />
                    Profile Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="text-error-500 focus:text-error-500"
                  >
                    <LogOut size={14} />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
