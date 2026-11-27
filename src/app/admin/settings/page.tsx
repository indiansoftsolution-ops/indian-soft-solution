'use client';

import React, {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createClient } from '@/lib/supabase/client';
import AdminDbAuthGate, { clearAdminDbSession } from '@/components/AdminDbAuthGate';

type ToggleProps = {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
};

type SiteSettingsRow = {
  id: number;
  website_title: string | null;
  tagline: string | null;
  description: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  maintenance: boolean | null;
  coming_soon: boolean | null;
  whatsapp: boolean | null;
  back_to_top: boolean | null;
  dark_mode: boolean | null;
  meta_title: string | null;
  meta_description: string | null;
  keywords: string | null;
  analytics_id: string | null;
  email_notifications: boolean | null;
  admin_notifications: boolean | null;
  contact_notifications: boolean | null;
  two_factor: boolean | null;
  session_timeout: string | null;
  admin_email: string | null;
  admin_password?: string | null;
  last_backup_at: string | null;
};

const inputColorStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  color: '#202235',
  caretColor: '#202235',
  WebkitTextFillColor: '#202235',
};

function parseTimeoutToMs(timeoutLabel: string): number {
  const normalized = timeoutLabel.trim().toLowerCase();
  if (normalized.includes('15')) return 15 * 60 * 1000;
  if (normalized.includes('30')) return 30 * 60 * 1000;
  if (normalized.includes('1 hour')) return 60 * 60 * 1000;
  if (normalized.includes('2 hour')) return 2 * 60 * 60 * 1000;
  return 30 * 60 * 1000;
}

function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:opacity-60 ${
        checked ? 'bg-[#12a34a]' : 'bg-[#c9ccd7]'
      }`}
    >
      <span
        className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  multiline?: boolean;
};

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
  multiline = false,
}: FieldProps) {
  const classes =
    'w-full min-w-0 rounded-md border border-[#e1e4ed] bg-white px-2.5 py-[7px] text-[10px] leading-[1.35] text-[#293047] outline-none transition focus:border-[#a30d22] focus:ring-2 focus:ring-[#a30d22]/10';
  return (
    <label className="grid min-w-0 grid-cols-[94px_minmax(0,1fr)] items-center gap-2">
      <span className="text-[9px] font-semibold text-[#34384b]">
        {label}
        {required && <span className="ml-0.5 text-red-600">*</span>}
      </span>
      {multiline ? (
        <textarea
          value={value}
          required={required}
          style={inputColorStyle}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={2}
          className={`${classes} resize-y`}
        />
      ) : (
        <input
          type={type}
          value={value}
          required={required}
          style={inputColorStyle}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={classes}
        />
      )}
    </label>
  );
}

function CardTitle({
  icon,
  children,
  action,
  saving = false,
}: {
  icon: string;
  children: React.ReactNode;
  action?: () => void;
  saving?: boolean;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-[12px] font-extrabold text-[#202235]">
        <i className={`fa-solid ${icon} text-[14px] text-[#e84a17]`} />
        {children}
      </h2>
      {action && (
        <button
          type="button"
          onClick={action}
          disabled={saving}
          className="rounded-md bg-[#a20d22] px-3 py-1.5 text-[9px] font-bold text-white shadow-sm transition hover:bg-[#7e0819] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      )}
    </div>
  );
}

function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-xl border border-[#e8e9ef] bg-white p-3 shadow-[0_2px_7px_rgba(35,30,55,.045)] ${className}`}
    >
      {children}
    </section>
  );
}

function SettingsContent() {
  const supabase = useMemo(() => createClient(), []);

  const [websiteTitle, setWebsiteTitle] = useState('Indian Soft Solution');
  const [tagline, setTagline] = useState(
    'Innovative Ideas... Smart Solutions...'
  );
  const [description, setDescription] = useState(
    'We are a leading software development company providing modern web and mobile solutions for your business growth.'
  );
  const [email, setEmail] = useState('info@indiansoftsolution.in');
  const [phone, setPhone] = useState('+91 7007283040');
  const [address, setAddress] = useState(
    'Khejuri Road Ratsar kalan, Ratsar Ballia 277123'
  );
  const [maintenance, setMaintenance] = useState(false);
  const [comingSoon, setComingSoon] = useState(false);
  const [whatsapp, setWhatsapp] = useState(true);
  const [backToTop, setBackToTop] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [metaTitle, setMetaTitle] = useState(
    'Indian Soft Solution - Best Software Company'
  );
  const [metaDescription, setMetaDescription] = useState(
    'Get professional website, ERP, and business solutions from Indian Soft Solution. Grow your business online.'
  );
  const [keywords, setKeywords] = useState(
    'web development, software company, website design'
  );
  const [analyticsId, setAnalyticsId] = useState('G-9CS0MRS9N9');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [adminNotifications, setAdminNotifications] = useState(true);
  const [contactNotifications, setContactNotifications] = useState(true);
  const [twoFactor, setTwoFactor] = useState(false);
  const [sessionTimeout, setSessionTimeout] = useState('30 Minutes');
  const [adminEmail, setAdminEmail] = useState('admin@indiansoftsolution.in');
  const [lastBackupAt, setLastBackupAt] = useState(
    'Nov 11, 2025 at 10:24 AM'
  );
  const [dbConnected, setDbConnected] = useState(true);

  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [notice, setNotice] = useState('');

  // Password modal state
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const restoreInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback(
    (msg: string, opts?: { force?: boolean }) => {
      if (!opts?.force && !adminNotifications) {
        return;
      }
      setNotice(msg);
    },
    [adminNotifications]
  );

  // Auto-logout on inactivity based on sessionTimeout
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timeoutMs = parseTimeoutToMs(sessionTimeout);
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const triggerTimeoutLogout = async () => {
      clearAdminDbSession();
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore if supabase auth session is not used
      }
      window.dispatchEvent(new Event('iss-admin-auth-changed'));
    };

    const resetTimer = () => {
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(() => {
        void triggerTimeoutLogout();
      }, timeoutMs);
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) =>
      window.addEventListener(evt, resetTimer, { passive: true })
    );
    resetTimer();

    return () => {
      if (timerId) clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [sessionTimeout, supabase]);

  const loadSettings = useCallback(async () => {
    const [siteRes, appearanceRes] = await Promise.all([
      supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('appearance_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (siteRes.error && appearanceRes.error) {
      setDbConnected(false);
      return;
    }

    setDbConnected(true);
    const row = (siteRes.data as SiteSettingsRow | null) ?? null;
    const appRow =
      (appearanceRes.data as Record<string, unknown> | null) ?? null;

    if (row) {
      setWebsiteTitle(row.website_title || 'Indian Soft Solution');
      setTagline(
        row.tagline ||
          (typeof appRow?.tagline === 'string' && appRow.tagline) ||
          'Innovative Ideas... Smart Solutions...'
      );
      setDescription(
        row.description ||
          'We are a leading software development company providing modern web and mobile solutions for your business growth.'
      );
      setEmail(row.email || 'info@indiansoftsolution.in');
      setPhone(row.phone || '+91 7007283040');
      setAddress(
        row.address || 'Khejuri Road Ratsar kalan, Ratsar Ballia 277123'
      );
      setMaintenance(row.maintenance ?? false);
      setComingSoon(row.coming_soon ?? false);
      setWhatsapp(row.whatsapp ?? true);
      setBackToTop(row.back_to_top ?? true);
      setDarkMode(row.dark_mode ?? false);
      setMetaTitle(
        row.meta_title || 'Indian Soft Solution - Best Software Company'
      );
      setMetaDescription(
        row.meta_description ||
          'Get professional website, ERP, and business solutions from Indian Soft Solution. Grow your business online.'
      );
      setKeywords(
        row.keywords || 'web development, software company, website design'
      );
      setAnalyticsId(row.analytics_id || 'G-9CS0MRS9N9');
      setEmailNotifications(row.email_notifications ?? true);
      setAdminNotifications(row.admin_notifications ?? true);
      setContactNotifications(row.contact_notifications ?? true);
      setTwoFactor(row.two_factor ?? false);
      setSessionTimeout(row.session_timeout || '30 Minutes');
      setAdminEmail(row.admin_email || 'admin@indiansoftsolution.in');
      setLastBackupAt(row.last_backup_at || 'Nov 11, 2025 at 10:24 AM');
    } else if (appRow) {
      if (typeof appRow.tagline === 'string' && appRow.tagline) {
        setTagline(appRow.tagline);
      }
      if (typeof appRow.show_back_to_top === 'boolean') {
        setBackToTop(appRow.show_back_to_top);
      }
    }
  }, [supabase]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const persistSettings = async (
    sectionLabel: string,
    override?: Partial<SiteSettingsRow>,
    toastOpts?: { force?: boolean }
  ): Promise<boolean> => {
    const nextTitle = (override?.website_title ?? websiteTitle).trim();
    const nextTagline = (override?.tagline ?? tagline).trim();

    if (!nextTitle) {
      showToast('Website Title is required.', { force: true });
      return false;
    }
    if (!nextTagline) {
      showToast('Tagline is required.', { force: true });
      return false;
    }

    setSavingSection(sectionLabel);

    try {
      const payload: SiteSettingsRow = {
        id: 1,
        website_title: nextTitle,
        tagline: nextTagline,
        description: description.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        maintenance,
        coming_soon: comingSoon,
        whatsapp,
        back_to_top: backToTop,
        dark_mode: darkMode,
        meta_title: metaTitle.trim(),
        meta_description: metaDescription.trim(),
        keywords: keywords.trim(),
        analytics_id: analyticsId.trim(),
        email_notifications: emailNotifications,
        admin_notifications: adminNotifications,
        contact_notifications: contactNotifications,
        two_factor: twoFactor,
        session_timeout: sessionTimeout,
        admin_email: adminEmail.trim(),
        last_backup_at: lastBackupAt,
        ...override,
      };

      const { error: siteError } = await supabase.from('site_settings').upsert({
        ...payload,
        updated_at: new Date().toISOString(),
      });

      const { error: appearanceError } = await supabase
        .from('appearance_settings')
        .upsert({
          id: 1,
          theme_mode: payload.dark_mode ? 'dark' : 'light',
          tagline: payload.tagline,
          show_back_to_top: payload.back_to_top,
          updated_at: new Date().toISOString(),
        });

      if (siteError && appearanceError) {
        setDbConnected(false);
        showToast(
          `Failed to save ${sectionLabel} settings: ${siteError.message}`,
          { force: true }
        );
        return false;
      }

      setDbConnected(true);
      if (siteError) {
        showToast(
          `${sectionLabel} synced to appearance settings (site_settings notice: ${siteError.message}).`,
          { force: true }
        );
      } else {
        showToast(
          `${sectionLabel} (${nextValOrState(override, payload)}) saved to database.`,
          toastOpts
        );
      }
      return true;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Error while saving settings.',
        { force: true }
      );
      return false;
    } finally {
      setSavingSection(null);
    }
  };

  function nextValOrState(
    override: Partial<SiteSettingsRow> | undefined,
    payload: SiteSettingsRow
  ) {
    if (override && 'maintenance' in override) {
      return payload.maintenance ? 'ON' : 'OFF';
    }
    if (override && 'coming_soon' in override) {
      return payload.coming_soon ? 'ON' : 'OFF';
    }
    if (override && 'whatsapp' in override) {
      return payload.whatsapp ? 'ON' : 'OFF';
    }
    if (override && 'back_to_top' in override) {
      return payload.back_to_top ? 'ON' : 'OFF';
    }
    if (override && 'dark_mode' in override) {
      return payload.dark_mode ? 'ON' : 'OFF';
    }
    if (override && 'email_notifications' in override) {
      return payload.email_notifications ? 'ON' : 'OFF';
    }
    if (override && 'admin_notifications' in override) {
      return payload.admin_notifications ? 'ON' : 'OFF';
    }
    if (override && 'contact_notifications' in override) {
      return payload.contact_notifications ? 'ON' : 'OFF';
    }
    if (override && 'two_factor' in override) {
      return payload.two_factor ? 'ON' : 'OFF';
    }
    return 'updated';
  }

  const handleQuickToggle = async (
    key: keyof SiteSettingsRow,
    nextVal: boolean,
    setter: (v: boolean) => void,
    label: string
  ) => {
    const prevVal = !nextVal;
    setter(nextVal);
    const ok = await persistSettings(label, { [key]: nextVal });
    if (!ok) {
      setter(prevVal);
    }
  };

  const handleNotificationToggle = async (
    key:
      | 'email_notifications'
      | 'admin_notifications'
      | 'contact_notifications',
    nextVal: boolean,
    setter: (v: boolean) => void,
    label: string
  ) => {
    const prevVal = !nextVal;
    const shouldForceToast =
      key === 'admin_notifications' ? nextVal : adminNotifications;
    setter(nextVal);
    const ok = await persistSettings(
      label,
      { [key]: nextVal },
      { force: shouldForceToast }
    );
    if (!ok) {
      setter(prevVal);
    }
  };

  const handleTwoFactorToggle = async (nextVal: boolean) => {
    const prevVal = !nextVal;
    setTwoFactor(nextVal);
    const ok = await persistSettings('Two Factor Authentication', {
      two_factor: nextVal,
    });
    if (!ok) {
      setTwoFactor(prevVal);
    }
  };

  const saveAll = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void persistSettings('All');
  };

  const handleCreateBackup = async () => {
    setBackingUp(true);
    try {
      const [settingsRes, appearanceRes, servicesRes] = await Promise.all([
        supabase.from('site_settings').select('*'),
        supabase.from('appearance_settings').select('*'),
        supabase.from('services').select('*'),
      ]);

      const nowLabel = new Date().toLocaleString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const backupData = {
        exportedAt: new Date().toISOString(),
        site_settings: settingsRes.data || [],
        appearance_settings: appearanceRes.data || [],
        services: servicesRes.data || [],
      };

      const blob = new Blob([JSON.stringify(backupData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `iss-backup-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setLastBackupAt(nowLabel);
      await supabase
        .from('site_settings')
        .update({
          last_backup_at: nowLabel,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      showToast(`Backup downloaded and recorded (${nowLabel}).`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create backup.',
        { force: true }
      );
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.site_settings) && parsed.site_settings[0]) {
        await supabase.from('site_settings').upsert({
          ...parsed.site_settings[0],
          id: 1,
          updated_at: new Date().toISOString(),
        });
        await loadSettings();
        showToast('Website settings restored from backup file.');
      } else {
        showToast('Invalid backup file format.', { force: true });
      }
    } catch {
      showToast('Could not read backup JSON file.', { force: true });
    } finally {
      e.target.value = '';
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Password must be at least 6 characters.', { force: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', { force: true });
      return;
    }

    setUpdatingPassword(true);
    try {
      const { error: dbErr } = await supabase
        .from('site_settings')
        .upsert(
          {
            id: 1,
            website_title: websiteTitle.trim() || 'Indian Soft Solution',
            tagline: tagline.trim() || 'Innovative Ideas... Smart Solutions...',
            admin_email: adminEmail.trim(),
            admin_password: newPassword,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

      if (dbErr) {
        showToast(`Password save failed: ${dbErr.message}`, { force: true });
        return;
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          await supabase.auth.updateUser({ password: newPassword });
        }
      } catch {
        // optional Supabase Auth sync
      }

      setNewPassword('');
      setConfirmPassword('');
      setPasswordModalOpen(false);
      clearAdminDbSession();
      showToast(
        'Admin password database mein update ho gaya hai. Kripya naye password se login karein.',
        { force: true }
      );
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#f7f7fa] px-2.5 py-3 text-[#202235] sm:px-4 lg:px-5">
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />
      <div className="mx-auto max-w-[1600px] space-y-3">
        <form onSubmit={saveAll} className="space-y-3">
          {/* Hero banner */}
          <section className="relative isolate flex min-h-[86px] items-center overflow-hidden rounded-xl border border-[#f0d5d7] bg-gradient-to-r from-[#650714] via-[#a10c22] to-[#650714] px-4 py-3 text-white shadow-sm sm:min-h-[100px] sm:px-5">
            <div className="absolute inset-y-0 right-[22%] hidden w-[38%] -skew-x-[25deg] bg-gradient-to-r from-white/0 via-white/10 to-white/0 md:block" />
            <div className="absolute right-[28%] top-[-25px] hidden h-28 w-28 rounded-full bg-[#ffc52c]/20 blur-2xl md:block" />
            <div className="relative z-10 flex items-center gap-3">
              <i className="fa-solid fa-gear text-3xl text-white sm:text-4xl" />
              <div>
                <h1 className="text-xl font-black leading-tight text-[#ffd52e] sm:text-2xl">
                  Settings
                </h1>
                <p className="mt-1 text-[9px] text-white/90 sm:text-[10px]">
                  Configure your website settings, preferences and system
                  options.
                </p>
              </div>
            </div>
            <div className="absolute right-[22%] top-1/2 hidden -translate-y-1/2 items-center gap-3 md:flex">
              <div className="flex h-[74px] w-[145px] items-center justify-center rounded-t-lg border-[5px] border-[#171c2c] border-b-[8px] bg-gradient-to-br from-[#dce8f4] to-[#9aaac2] shadow-xl">
                <div className="rounded bg-[#08152d] px-4 py-2 text-center">
                  <span className="text-xl font-black italic text-white">
                    ISS
                  </span>
                  <span className="block text-[6px] text-white">
                    Indian Soft Solution
                  </span>
                </div>
              </div>
            </div>
            <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 -rotate-6 font-serif text-base italic leading-tight text-white sm:block md:right-7 md:text-lg">
              Customize
              <br />
              Your Experience
              <div className="ml-auto mt-1 h-1 w-16 rotate-[-9deg] rounded-full bg-[#ffd52e]" />
            </div>
            <div className="absolute -bottom-8 left-[47%] h-20 w-20 rounded-full bg-[#f8c22b]/20 blur-xl" />
          </section>

          {/* Top row */}
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[1.65fr_1fr]">
            <Panel>
              <CardTitle
                icon="fa-gear"
                saving={savingSection === 'General'}
                action={() => void persistSettings('General')}
              >
                General Settings
              </CardTitle>
              <div className="space-y-2">
                <Field
                  label="Website Title"
                  required
                  value={websiteTitle}
                  onChange={setWebsiteTitle}
                />
                <Field
                  label="Tagline"
                  required
                  value={tagline}
                  onChange={setTagline}
                />
                <Field
                  label="Website Description"
                  value={description}
                  onChange={setDescription}
                  multiline
                />
                <Field
                  label="Contact Email"
                  value={email}
                  onChange={setEmail}
                  type="email"
                />
                <Field
                  label="Phone Number"
                  value={phone}
                  onChange={setPhone}
                />
                <Field
                  label="Business Address"
                  value={address}
                  onChange={setAddress}
                />
              </div>
            </Panel>

            <Panel>
              <CardTitle icon="fa-bolt">Quick Settings</CardTitle>
              <div className="space-y-3.5">
                {[
                  {
                    key: 'maintenance' as const,
                    title: 'Maintenance Mode',
                    desc: 'Turn on to show maintenance page',
                    value: maintenance,
                    set: setMaintenance,
                  },
                  {
                    key: 'coming_soon' as const,
                    title: 'Coming Soon Mode',
                    desc: 'Show coming soon page',
                    value: comingSoon,
                    set: setComingSoon,
                  },
                  {
                    key: 'whatsapp' as const,
                    title: 'Enable WhatsApp Chat',
                    desc: 'Add WhatsApp chat button',
                    value: whatsapp,
                    set: setWhatsapp,
                  },
                  {
                    key: 'back_to_top' as const,
                    title: 'Show Back to Top',
                    desc: 'Enable back to top button',
                    value: backToTop,
                    set: setBackToTop,
                  },
                  {
                    key: 'dark_mode' as const,
                    title: 'Enable Dark Mode',
                    desc: 'Allow users to switch dark mode',
                    value: darkMode,
                    set: setDarkMode,
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold text-[#282c40]">
                        {item.title}
                      </p>
                      <p className="text-[8px] text-[#7a7e91]">{item.desc}</p>
                    </div>
                    <Toggle
                      checked={item.value}
                      disabled={savingSection === item.title}
                      onChange={(nextVal) =>
                        void handleQuickToggle(
                          item.key,
                          nextVal,
                          item.set,
                          item.title
                        )
                      }
                      label={item.title}
                    />
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          {/* Middle row */}
          <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-3">
            <Panel>
              <CardTitle
                icon="fa-magnifying-glass"
                saving={savingSection === 'SEO'}
                action={() => void persistSettings('SEO')}
              >
                SEO Settings
              </CardTitle>
              <div className="space-y-2">
                <Field
                  label="Meta Title"
                  value={metaTitle}
                  onChange={setMetaTitle}
                />
                <Field
                  label="Meta Description"
                  value={metaDescription}
                  onChange={setMetaDescription}
                  multiline
                />
                <Field
                  label="Keywords"
                  value={keywords}
                  onChange={setKeywords}
                />
                <Field
                  label="Google Analytics ID"
                  value={analyticsId}
                  onChange={setAnalyticsId}
                />
              </div>
            </Panel>

            <Panel>
              <CardTitle
                icon="fa-bell"
                saving={savingSection === 'Notification'}
                action={() => void persistSettings('Notification')}
              >
                Notification Settings
              </CardTitle>
              <div className="space-y-4">
                {[
                  {
                    key: 'email_notifications' as const,
                    title: 'Email Notifications',
                    desc: 'Receive email alerts for new messages, orders and more.',
                    value: emailNotifications,
                    set: setEmailNotifications,
                    icon: 'fa-envelope',
                  },
                  {
                    key: 'admin_notifications' as const,
                    title: 'Admin Notifications',
                    desc: 'Get notified on admin activity.',
                    value: adminNotifications,
                    set: setAdminNotifications,
                    icon: 'fa-bell',
                  },
                  {
                    key: 'contact_notifications' as const,
                    title: 'New Contact Alert',
                    desc: 'Notify on new contact messages.',
                    value: contactNotifications,
                    set: setContactNotifications,
                    icon: 'fa-users',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-2">
                    <i
                      className={`fa-solid ${item.icon} mt-1 w-4 text-[12px] text-[#ed4b20]`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] font-bold">{item.title}</p>
                      <p className="text-[8px] leading-3 text-[#777b8e]">
                        {item.desc}
                      </p>
                    </div>
                    <Toggle
                      checked={item.value}
                      disabled={savingSection === item.title}
                      onChange={(nextVal) =>
                        void handleNotificationToggle(
                          item.key,
                          nextVal,
                          item.set,
                          item.title
                        )
                      }
                      label={item.title}
                    />
                  </div>
                ))}
              </div>
            </Panel>

            <Panel>
              <CardTitle
                icon="fa-shield-halved"
                saving={savingSection === 'Security'}
                action={() => void persistSettings('Security')}
              >
                Security Settings
              </CardTitle>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <i className="fa-solid fa-lock w-4 text-[12px] text-[#315a8e]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold">Change Password</p>
                    <p className="text-[8px] text-[#7a7e91]">
                      Update database admin password.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(true)}
                    className="rounded-md border border-[#e1e4ed] px-3 py-1.5 text-[8px] font-bold hover:bg-slate-50"
                  >
                    Change
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <i className="fa-solid fa-shield-halved w-4 text-[12px] text-[#0b8b9d]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold">
                      Two Factor Authentication
                    </p>
                    <p className="text-[8px] text-[#7a7e91]">
                      Add extra layer of security.
                    </p>
                  </div>
                  <Toggle
                    checked={twoFactor}
                    disabled={savingSection === 'Two Factor Authentication'}
                    onChange={(nextVal) => void handleTwoFactorToggle(nextVal)}
                    label="Two Factor Authentication"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <i className="fa-regular fa-clock w-4 text-[12px] text-red-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold">Session Timeout</p>
                    <p className="text-[8px] text-[#7a7e91]">
                      Auto logout after inactivity ({sessionTimeout}).
                    </p>
                  </div>
                  <select
                    value={sessionTimeout}
                    style={inputColorStyle}
                    onChange={(e) => setSessionTimeout(e.target.value)}
                    className="rounded-md border border-[#e1e4ed] bg-white px-2 py-1.5 text-[8px] outline-none focus:border-[#a10d22]"
                  >
                    <option>15 Minutes</option>
                    <option>30 Minutes</option>
                    <option>1 Hour</option>
                    <option>2 Hours</option>
                  </select>
                </div>
                <div className="border-t border-[#f0f1f5] pt-2">
                  <label className="mb-1 block text-[8px] font-semibold text-[#55596d]">
                    Administrator Email
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    style={inputColorStyle}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full rounded-md border border-[#e1e4ed] px-2 py-1.5 text-[9px] outline-none focus:border-[#a10d22]"
                  />
                </div>
              </div>
            </Panel>
          </div>

          {/* Bottom row */}
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[1.25fr_.65fr_.35fr]">
            <Panel className="flex flex-col justify-between sm:flex-row sm:items-center">
              <div className="mb-2 sm:mb-0">
                <h2 className="flex items-center gap-2 text-[12px] font-extrabold">
                  <i className="fa-solid fa-database text-[#d51b91]" /> Backup
                  &amp; Restore
                </h2>
                <p className="mt-2 text-[9px] text-[#62677b]">
                  Backup your website data and restore if needed.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={backingUp}
                  onClick={() => void handleCreateBackup()}
                  className="rounded-lg bg-[#a10d22] px-3.5 py-2 text-[9px] font-extrabold text-white shadow-sm hover:bg-[#7e0819] disabled:opacity-60"
                >
                  <i className="fa-solid fa-cloud-arrow-down mr-1.5" />
                  {backingUp ? 'Backing up...' : 'Create Backup'}
                </button>
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="rounded-lg border border-[#e1e4ed] bg-white px-3 py-2 text-[9px] font-bold text-[#202235] hover:bg-slate-50"
                >
                  <i className="fa-solid fa-upload mr-1.5 text-[#a10d22]" />
                  Restore
                </button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => void handleRestoreBackup(e)}
                />
                <span className="flex items-center gap-1.5 text-[8px] font-semibold text-[#34384b]">
                  <i className="fa-solid fa-circle-check text-[11px] text-green-600" />
                  Last Backup: {lastBackupAt}
                </span>
              </div>
            </Panel>

            <Panel>
              <h2 className="flex items-center gap-2 text-[12px] font-extrabold">
                <i className="fa-solid fa-circle-info text-[#9b35dc]" /> System
                Information
              </h2>
              <div className="mt-3 space-y-2 text-[8px]">
                <div className="flex justify-between">
                  <span className="text-[#74788a]">Software Version:</span>
                  <strong>8.2.0</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#74788a]">Website Version:</span>
                  <strong>v1.0.0</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#74788a]">PHP Version:</span>
                  <strong>8.1.0</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#74788a]">Database:</span>
                  {dbConnected ? (
                    <strong className="text-green-600">
                      <i className="fa-solid fa-circle mr-1 text-[6px]" />
                      Connected
                    </strong>
                  ) : (
                    <strong className="text-red-600">
                      <i className="fa-solid fa-circle mr-1 text-[6px]" />
                      Disconnected
                    </strong>
                  )}
                </div>
              </div>
            </Panel>

            <section className="flex min-h-[105px] flex-col items-center justify-center rounded-xl border border-[#f4dce0] bg-gradient-to-br from-[#fff0f1] to-[#ffe2e5] p-3 text-center shadow-[0_2px_7px_rgba(35,30,55,.045)]">
              <i className="fa-solid fa-headset text-2xl text-[#8b071b]" />
              <p className="mt-1 text-[10px] font-extrabold text-[#72091a]">
                Need Help?
              </p>
              <a
                href="mailto:info@indiansoftsolution.in"
                onClick={() =>
                  showToast(
                    'Support contact: info@indiansoftsolution.in · +91 7007283040'
                  )
                }
                className="mt-1 inline-block rounded-full bg-[#a10d22] px-4 py-1.5 text-[8px] font-bold text-white hover:bg-[#7e0819]"
              >
                Contact Support
              </a>
            </section>
          </div>

          <div className="flex flex-col-reverse items-center justify-between gap-2 border-t border-[#e8e9ef] pt-3 sm:flex-row">
            <p className="text-[8px] text-[#85899a]">
              Indian Soft Solution · Website Administration
            </p>
            <button
              type="submit"
              disabled={savingSection === 'All'}
              className="rounded-lg bg-[#a10d22] px-5 py-2 text-[10px] font-extrabold text-white shadow-sm transition hover:bg-[#7e0819] disabled:opacity-60"
            >
              <i className="fa-solid fa-floppy-disk mr-1.5" />
              {savingSection === 'All'
                ? 'Saving All Settings...'
                : 'Save All Settings'}
            </button>
          </div>
        </form>

        {/* Change Password Modal */}
        {passwordModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-xl border border-[#e8e9ef] bg-white p-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-xs font-extrabold text-[#202235]">
                  Change Admin Password
                </h3>
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
              <form onSubmit={handlePasswordSubmit} className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#34384b]">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    style={inputColorStyle}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded-md border border-[#e1e4ed] px-2.5 py-2 text-xs outline-none focus:border-[#a10d22]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-semibold text-[#34384b]">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    style={inputColorStyle}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full rounded-md border border-[#e1e4ed] px-2.5 py-2 text-xs outline-none focus:border-[#a10d22]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(false)}
                    className="rounded-md bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingPassword}
                    className="rounded-md bg-[#a10d22] px-3.5 py-1.5 text-[10px] font-bold text-white hover:bg-[#7e0819] disabled:opacity-60"
                  >
                    {updatingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-start gap-2 rounded-lg bg-[#202235] px-4 py-3 text-[10px] font-semibold text-white shadow-xl"
          >
            <i className="fa-solid fa-circle-info mt-0.5 text-[#ffd52e]" />
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="ml-1 text-white/70 hover:text-white"
              aria-label="Close notification"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default function AdminSettingsPage() {
  return (
    <AdminDbAuthGate>
      <SettingsContent />
    </AdminDbAuthGate>
  );
}