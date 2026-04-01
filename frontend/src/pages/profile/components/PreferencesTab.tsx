import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PreferencesTabProps {
  mode: string;
}

export default function PreferencesTab({ mode }: PreferencesTabProps) {
  return (
    <div className="max-w-2xl space-y-6">
      {/* Display Mode */}
      <Card>
        <CardHeader>
          <CardTitle>Display Mode</CardTitle>
          <p className="text-xs text-muted-foreground">
            Toggle between light and dark mode using the sun/moon button in the top navigation bar.
          </p>
        </CardHeader>
        <CardContent>
          <div
            className={cn(
              'flex items-center gap-3 px-4 py-3 rounded-lg border',
              mode === 'dark'
                ? 'border-primary-300 bg-primary-50 dark:border-primary-500/40 dark:bg-primary-500/10'
                : 'border-border bg-surface-alt',
            )}
          >
            <span className="text-lg" aria-hidden="true">
              {mode === 'dark' ? '🌙' : '☀️'}
            </span>
            <div>
              <p className="text-sm font-medium capitalize">{mode} Mode</p>
              <p className="text-xs text-muted-foreground">Currently active display mode</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Preferences are stored in your browser and apply only to this device. This app keeps one
            brand theme for consistent professional visuals.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
