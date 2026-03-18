import { useState } from 'react';
import { User, ShieldCheck, Sparkles } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useAuth } from '../context/AuthContext';
import { useThemeContext } from '../context/ThemeContext';
import PageHeader from '../components/common/PageHeader';
import { formatDate } from '../lib/date';
import ProfileInfoTab from './profile/components/ProfileInfoTab';
import SecurityTab from './profile/components/SecurityTab';
import PreferencesTab from './profile/components/PreferencesTab';

type Tab = 'profile' | 'security' | 'preferences';

export default function Profile() {
  const { user, logout } = useAuth();
  const { mode } = useThemeContext();
  const [activeTab, setActiveTab] = useState<Tab>('profile');

  // Avatar — read from user object (stored on backend), or use localStorage as fallback for old data
  const [avatarUrl, setAvatarUrl] = useState<string>(
    () =>
      user?.avatar_url || (user?.id ? localStorage.getItem(`user_${user.id}_avatar`) || '' : ''),
  );

  const roleBadgeVariant =
    user?.role === 'admin'
      ? ('destructive' as const)
      : user?.role === 'manager'
        ? ('warning' as const)
        : ('default' as const);

  const initials = user
    ? `${(user.first_name || '')[0] || ''}${(user.last_name || '')[0] || ''}`.toUpperCase()
    : '?';
  const memberSince = formatDate(
    user?.created_at,
    undefined,
    { year: 'numeric', month: 'long', day: 'numeric' },
    '—',
  );

  return (
    <div>
      <PageHeader title="My Profile" subtitle="Manage your account information and security" />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as Tab)}>
        <TabsList className="mb-6">
          <TabsTrigger value="profile" className="gap-2">
            <User className="size-4" />
            Profile Information
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <ShieldCheck className="size-4" />
            Security Settings
          </TabsTrigger>
          <TabsTrigger value="preferences" className="gap-2">
            <Sparkles className="size-4" />
            Preferences
          </TabsTrigger>
        </TabsList>

        {/* Profile Information Tab */}
        <TabsContent value="profile">
          <ProfileInfoTab
            user={user}
            avatarUrl={avatarUrl}
            setAvatarUrl={setAvatarUrl}
            initials={initials}
            memberSince={memberSince}
            roleBadgeVariant={roleBadgeVariant}
          />
        </TabsContent>

        {/* Security Settings Tab */}
        <TabsContent value="security">
          <SecurityTab logout={logout} mode={mode} setActiveTab={setActiveTab} />
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences">
          <PreferencesTab mode={mode} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
