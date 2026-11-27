"use client";

import React, {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";

type ThemeMode = "light" | "dark" | "auto";

type SlideItem = {
  id: number;
  title: string;
  image: string;
};

type AppearanceRow = {
  id: number;
  theme_mode: ThemeMode | null;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  header_style: string | null;
  footer_style: string | null;
  sticky_header: boolean | null;
  show_search: boolean | null;
  show_cart: boolean | null;
  show_social: boolean | null;
  show_back_to_top: boolean | null;
  copyright: string | null;
  tagline: string | null;
  custom_css: string | null;
  logo_name: string | null;
  favicon_name: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  slides: SlideItem[] | null;
  active_slide: number | null;
};

const defaultSlides: SlideItem[] = [
  { id: 1, title: "Business solutions", image: "" },
  { id: 2, title: "Our team", image: "" },
  { id: 3, title: "AI technology", image: "" },
];

const defaultCustomCss =
  ":root {\n  --primary-color: #3D0F19;\n  --secondary-color: #F4E8C1;\n}";

const fieldStyle: React.CSSProperties = {
  backgroundColor: "#ffffff",
  color: "#17182b",
  caretColor: "#17182b",
  WebkitTextFillColor: "#17182b",
};

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition ${
        checked ? "bg-[#8f0015]" : "bg-slate-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
          checked ? "translate-x-5" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function Panel({
  title,
  icon,
  children,
  className = "",
  action,
}: {
  title: string;
  icon?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section
      className={`min-w-0 rounded-xl border border-[#e7e8ef] bg-white p-4 shadow-[0_2px_10px_rgba(30,35,70,0.04)] ${className}`}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[13px] font-bold text-[#17182b]">
          <span className="text-base text-[#990018]">{icon}</span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-[78px_1fr_28px] items-center gap-2">
      <label className="text-[10px] font-medium text-[#42445b]">{label}</label>
      <input
        type="text"
        value={value}
        style={fieldStyle}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 min-w-0 rounded-lg border border-[#e5e6ef] bg-white px-2 text-[10px] text-[#24253a] outline-none focus:border-[#990018]"
        aria-label={`${label} hex value`}
      />
      <input
        type="color"
        value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#990018"}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className="h-7 w-7 cursor-pointer rounded-md border border-[#e5e6ef] bg-white p-0.5"
        aria-label={`${label} color picker`}
      />
    </div>
  );
}

export default function AdminAppearancePage() {
  const supabase = useMemo(() => createClient(), []);

  const [activeNav, setActiveNav] = useState("Theme Settings");
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const [primaryColor, setPrimaryColor] = useState("#3D0F19");
  const [secondaryColor, setSecondaryColor] = useState("#F4E8C1");
  const [accentColor, setAccentColor] = useState("#B91C1C");
  const [headerStyle, setHeaderStyle] = useState("Style 1 - Modern");
  const [footerStyle, setFooterStyle] = useState("Style 1 - Professional");
  const [stickyHeader, setStickyHeader] = useState(true);
  const [showSearch, setShowSearch] = useState(true);
  const [showCart, setShowCart] = useState(true);
  const [showSocial, setShowSocial] = useState(true);
  const [showBackToTop, setShowBackToTop] = useState(true);
  const [copyright, setCopyright] = useState(
    "© 2025 Indian Soft Solution. All Rights Reserved."
  );
  const [tagline, setTagline] = useState(
    "Innovative Ideas... Smart Solutions..."
  );
  const [customCss, setCustomCss] = useState(defaultCustomCss);

  const [slides, setSlides] = useState<SlideItem[]>(defaultSlides);
  const [activeSlide, setActiveSlide] = useState<number>(1);
  const [slideFiles, setSlideFiles] = useState<Record<number, File>>({});

  const [logoName, setLogoName] = useState("ISS logo");
  const [faviconName, setFaviconName] = useState("ISS favicon");
  const [logoPreview, setLogoPreview] = useState("");
  const [faviconPreview, setFaviconPreview] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [websiteMessage, setWebsiteMessage] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const slideInputRef = useRef<HTMLInputElement>(null);

  const loadSettings = useCallback(async () => {
    const { data, error } = await supabase
      .from("appearance_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    if (!data) return;

    const row = data as AppearanceRow;
    setThemeMode(
      row.theme_mode === "dark" || row.theme_mode === "auto"
        ? row.theme_mode
        : "light"
    );
    setPrimaryColor(row.primary_color || "#3D0F19");
    setSecondaryColor(row.secondary_color || "#F4E8C1");
    setAccentColor(row.accent_color || "#B91C1C");
    setHeaderStyle(row.header_style || "Style 1 - Modern");
    setFooterStyle(row.footer_style || "Style 1 - Professional");
    setStickyHeader(row.sticky_header ?? true);
    setShowSearch(row.show_search ?? true);
    setShowCart(row.show_cart ?? true);
    setShowSocial(row.show_social ?? true);
    setShowBackToTop(row.show_back_to_top ?? true);
    setCopyright(
      row.copyright || "© 2025 Indian Soft Solution. All Rights Reserved."
    );
    setTagline(row.tagline || "Innovative Ideas... Smart Solutions...");
    setCustomCss(row.custom_css || defaultCustomCss);
    setLogoName(row.logo_name || "ISS logo");
    setFaviconName(row.favicon_name || "ISS favicon");
    setLogoPreview(row.logo_url || "");
    setFaviconPreview(row.favicon_url || "");

    const parsedSlides =
      Array.isArray(row.slides) && row.slides.length > 0
        ? row.slides
        : defaultSlides;
    setSlides(parsedSlides);
    setActiveSlide(
      parsedSlides.some((s) => s.id === row.active_slide)
        ? Number(row.active_slide)
        : parsedSlides[0]?.id ?? 0
    );
  }, [supabase]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleImage = (
    event: ChangeEvent<HTMLInputElement>,
    setPreview: (url: string) => void,
    setName: (name: string) => void,
    setFile: (file: File | null) => void
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFile(file);
    setName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const handleSlideUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    files.forEach((file, index) => {
      const slideId = Date.now() + index;
      setSlideFiles((prev) => ({ ...prev, [slideId]: file }));

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl =
          typeof reader.result === "string" ? reader.result : "";
        const cleanTitle = file.name.replace(/\.[^/.]+$/, "") || file.name;
        setSlides((current) => [
          ...current,
          { id: slideId, title: cleanTitle, image: dataUrl },
        ]);
        if (index === 0) {
          setActiveSlide(slideId);
        }
      };
      reader.readAsDataURL(file);
    });

    event.target.value = "";
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    if (index < 0) return;
    setSlides((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeSlide = (id: number) => {
    setSlides((current) => {
      const remaining = current.filter((slide) => slide.id !== id);
      if (activeSlide === id) {
        setActiveSlide(remaining[0]?.id ?? 0);
      }
      return remaining;
    });
    setSlideFiles((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const uploadAssetToStorage = async (
    file: File,
    folder: string,
    fallbackUrl: string
  ): Promise<string> => {
    const ext = file.name.split(".").pop() || "png";
    const filePath = `${folder}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${ext}`;

    const { error } = await supabase.storage
      .from("appearance-assets")
      .upload(filePath, file, { upsert: false });

    if (!error) {
      const { data } = supabase.storage
        .from("appearance-assets")
        .getPublicUrl(filePath);
      if (data.publicUrl) return data.publicUrl;
    }

    return fallbackUrl;
  };

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setSavedMessage(false);

    try {
      const finalLogoUrl = logoFile
        ? await uploadAssetToStorage(logoFile, "logos", logoPreview)
        : logoPreview;

      const finalFaviconUrl = faviconFile
        ? await uploadAssetToStorage(faviconFile, "favicons", faviconPreview)
        : faviconPreview;

      const finalSlides: SlideItem[] = await Promise.all(
        slides.map(async (slide) => {
          const pendingFile = slideFiles[slide.id];
          if (!pendingFile) return slide;
          const uploadedUrl = await uploadAssetToStorage(
            pendingFile,
            "slides",
            slide.image
          );
          return { ...slide, image: uploadedUrl };
        })
      );

      const resolvedActiveSlide = finalSlides.some((s) => s.id === activeSlide)
        ? activeSlide
        : finalSlides[0]?.id ?? 0;

      const { error } = await supabase.from("appearance_settings").upsert({
        id: 1,
        theme_mode: themeMode,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        accent_color: accentColor,
        header_style: headerStyle,
        footer_style: footerStyle,
        sticky_header: stickyHeader,
        show_search: showSearch,
        show_cart: showCart,
        show_social: showSocial,
        show_back_to_top: showBackToTop,
        copyright,
        tagline,
        custom_css: customCss,
        logo_name: logoName,
        favicon_name: faviconName,
        logo_url: finalLogoUrl,
        favicon_url: finalFaviconUrl,
        slides: finalSlides,
        active_slide: resolvedActiveSlide,
        updated_at: new Date().toISOString(),
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setLogoPreview(finalLogoUrl);
        setFaviconPreview(finalFaviconUrl);
        setSlides(finalSlides);
        setActiveSlide(resolvedActiveSlide);
        setLogoFile(null);
        setFaviconFile(null);
        setSlideFiles({});
        setSavedMessage(true);
        window.setTimeout(() => setSavedMessage(false), 3000);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save appearance settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const resetSettings = () => {
    setThemeMode("light");
    setPrimaryColor("#3D0F19");
    setSecondaryColor("#F4E8C1");
    setAccentColor("#B91C1C");
    setHeaderStyle("Style 1 - Modern");
    setFooterStyle("Style 1 - Professional");
    setStickyHeader(true);
    setShowSearch(true);
    setShowCart(true);
    setShowSocial(true);
    setShowBackToTop(true);
    setCopyright("© 2025 Indian Soft Solution. All Rights Reserved.");
    setTagline("Innovative Ideas... Smart Solutions...");
    setCustomCss(defaultCustomCss);
    setSlides(defaultSlides);
    setActiveSlide(1);
    setSlideFiles({});
    setLogoFile(null);
    setFaviconFile(null);
    setLogoPreview("");
    setFaviconPreview("");
    setLogoName("ISS logo");
    setFaviconName("ISS favicon");
    setErrorMessage(null);
  };

  const darkPreview = themeMode === "dark";
  const currentSlideObj =
    slides.find((s) => s.id === activeSlide) || slides[0] || null;
  const activeSlideIndex = slides.findIndex((s) => s.id === activeSlide);

  return (
    <main className="mx-auto w-full max-w-[1500px] space-y-4 text-[#17182b]">
      {/* Top banner */}
      <header className="relative flex min-h-[78px] items-center justify-between overflow-hidden rounded-xl bg-gradient-to-r from-[#650015] via-[#8e0019] to-[#3d0f19] px-5 py-4 text-white shadow-sm sm:px-7">
        <div className="pointer-events-none absolute -right-8 top-0 h-full w-[48%] skew-x-[-28deg] border-l-[7px] border-[#f4d58a]/80 bg-gradient-to-r from-[#a51b2c]/70 to-[#f4d58a]/20" />
        <div className="relative z-10 flex items-center gap-4">
          <div className="hidden h-12 w-12 items-center justify-center rounded-lg border-2 border-white/90 text-3xl sm:flex">
            ✎
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-[22px]">
              Appearance <span className="text-[#ffcf35]">Settings</span>
            </h1>
            <p className="mt-0.5 text-[11px] text-white/90 sm:text-xs">
              Customize the look and feel of your website
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={resetSettings}
          className="relative z-10 rounded-full border border-white/70 px-3 py-2 text-[10px] font-semibold transition hover:bg-white hover:text-[#750018]"
        >
          ↻ <span className="ml-1">Reset to Default</span>
        </button>
      </header>

      {errorMessage && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {savedMessage && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-xs font-semibold text-green-700">
          <span>✓ Appearance settings saved to database successfully.</span>
          <button
            type="button"
            onClick={() => setSavedMessage(false)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      <form
        onSubmit={handleSaveSettings}
        className="grid grid-cols-1 gap-3 xl:grid-cols-[132px_minmax(0,1fr)]"
      >
        {/* Sidebar */}
        <nav className="flex gap-2 overflow-x-auto rounded-xl border border-[#e7e8ef] bg-white p-2 xl:flex-col xl:gap-1 xl:overflow-visible xl:py-3">
          {[
            ["◉", "Theme Settings", "#theme-settings"],
            ["▦", "Header Settings", "#header-settings"],
            ["▣", "Footer Settings", "#footer-settings"],
            ["〈〉", "Custom CSS", "#custom-css"],
            ["▧", "Slider Settings", "#slider-settings"],
          ].map(([icon, label, href]) => (
            <a
              key={label}
              href={href}
              onClick={() => setActiveNav(label)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-3 text-[10px] font-semibold transition ${
                activeNav === label
                  ? "bg-[#8e0019] text-white shadow-sm"
                  : "text-[#34364e] hover:bg-[#f5f5f9]"
              }`}
            >
              <span className="text-sm">{icon}</span>
              {label}
            </a>
          ))}
        </nav>

        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Theme mode */}
          <Panel
            title="Theme Mode"
            icon="◉"
            className="scroll-mt-24 lg:col-span-5"
          >
            <div id="theme-settings" className="grid grid-cols-3 gap-2">
              {(
                [
                  ["light", "Light Mode", "bg-white"],
                  ["dark", "Dark Mode", "bg-[#17202c]"],
                  [
                    "auto",
                    "Auto Mode",
                    "bg-gradient-to-r from-[#fff] via-[#fff] to-[#26384c]",
                  ],
                ] as const
              ).map(([mode, label, background]) => (
                <button
                  type="button"
                  key={mode}
                  onClick={() => setThemeMode(mode)}
                  className={`relative rounded-lg border p-1 text-center transition ${
                    themeMode === mode
                      ? "border-[#990018] ring-1 ring-[#990018]"
                      : "border-[#e6e7ef]"
                  }`}
                >
                  <div
                    className={`h-[66px] overflow-hidden rounded-md border border-slate-200 ${background}`}
                  >
                    <div
                      className={`h-3 ${
                        mode === "dark" ? "bg-[#0e1723]" : "bg-[#8e0019]"
                      }`}
                    />
                    <div className="grid grid-cols-[22%_1fr] gap-1 p-1.5">
                      <div
                        className={`h-9 rounded-sm ${
                          mode === "dark" ? "bg-slate-600" : "bg-[#f1e8df]"
                        }`}
                      />
                      <div className="space-y-1">
                        <div
                          className={`h-2 w-4/5 rounded ${
                            mode === "dark" ? "bg-slate-500" : "bg-[#e7d9d2]"
                          }`}
                        />
                        <div
                          className={`h-2 w-full rounded ${
                            mode === "dark" ? "bg-slate-700" : "bg-[#f0ece9]"
                          }`}
                        />
                        <div className="h-2 w-2/3 rounded bg-[#eabf35]" />
                      </div>
                    </div>
                  </div>
                  <span className="mt-1 block text-[9px] font-semibold text-[#303149]">
                    {label}
                  </span>
                  {themeMode === mode && (
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#8e0019] text-[11px] text-white">
                      ✓
                    </span>
                  )}
                </button>
              ))}
            </div>
          </Panel>

          {/* Brand colors */}
          <Panel title="Brand Colors" icon="♦" className="lg:col-span-3">
            <div className="space-y-3 pt-1">
              <ColorField
                label="Primary Color"
                value={primaryColor}
                onChange={setPrimaryColor}
              />
              <ColorField
                label="Secondary Color"
                value={secondaryColor}
                onChange={setSecondaryColor}
              />
              <ColorField
                label="Accent Color"
                value={accentColor}
                onChange={setAccentColor}
              />
            </div>
          </Panel>

          {/* Live preview */}
          <Panel
            title="Live Preview"
            icon="⦿"
            className="lg:col-span-4"
            action={
              <button
                type="button"
                onClick={() => setWebsiteMessage((prev) => !prev)}
                className="rounded-md border border-[#dcaab1] px-2 py-1 text-[9px] font-semibold text-[#8e0019] hover:bg-[#fff5f6]"
              >
                View Website →
              </button>
            }
          >
            <div
              className={`overflow-hidden rounded-lg border border-[#e3e4eb] ${
                darkPreview ? "bg-[#1c2938]" : "bg-white"
              }`}
            >
              <div
                className={`${
                  stickyHeader ? "sticky top-0 z-20 " : ""
                }flex h-6 items-center justify-between border-b px-2 text-[7px] ${
                  headerStyle.includes("Classic")
                    ? "bg-[#fffaf2]"
                    : headerStyle.includes("Minimal")
                      ? "bg-transparent"
                      : darkPreview
                        ? "bg-[#1c2938]"
                        : "bg-white"
                }`}
                style={{
                  color: darkPreview ? "#fff" : "#25263b",
                  borderColor: secondaryColor,
                }}
              >
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Logo"
                    className="h-4 w-auto object-contain"
                  />
                ) : (
                  <strong
                    className="text-[11px] italic"
                    style={{ color: accentColor }}
                  >
                    ISS
                  </strong>
                )}
                <div className="hidden gap-2 sm:flex">
                  <span>Home</span>
                  <span>About Us</span>
                  <span>Services</span>
                  <span>Portfolio</span>
                  <span>Blog</span>
                  <span>Contact</span>
                </div>
                <div className="flex items-center gap-1">
                  {showSearch && <span>🔍</span>}
                  {showCart && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[7px] text-white"
                      style={{ backgroundColor: accentColor }}
                    >
                      Quote
                    </span>
                  )}
                </div>
              </div>

              <div
                className="relative flex min-h-[112px] items-center overflow-hidden px-4 py-4"
                style={{
                  background: currentSlideObj?.image
                    ? `linear-gradient(90deg, ${primaryColor}e6 0%, ${primaryColor}b3 60%, #1c191780 100%), url(${currentSlideObj.image}) center/cover`
                    : `linear-gradient(90deg, ${primaryColor} 0%, ${primaryColor}dd 55%, #6f342c 100%)`,
                }}
              >
                <div className="relative z-10 max-w-[72%]">
                  <h3 className="text-[14px] font-extrabold leading-tight text-white">
                    Indian Soft Solution
                  </h3>
                  <p className="mt-1 text-[8px] text-white/90">{tagline}</p>
                  <button
                    type="button"
                    className="mt-2 rounded-full px-3 py-1 text-[8px] font-bold"
                    style={{
                      backgroundColor: secondaryColor,
                      color: primaryColor,
                    }}
                  >
                    Get a Quote →
                  </button>
                </div>
                <div className="absolute -right-2 bottom-0 h-20 w-24 rounded-tl-[45px] bg-gradient-to-br from-[#e9c8a2] to-[#253f54] opacity-80" />
                <div className="absolute bottom-3 right-5 h-12 w-16 -rotate-6 rounded border-2 border-slate-700 bg-gradient-to-br from-[#132d48] to-[#0b111d] shadow-xl">
                  <div className="p-2 text-center text-[7px] font-bold text-cyan-300">
                    {currentSlideObj?.title?.slice(0, 6) || "ISS"}
                  </div>
                </div>
              </div>

              <div
                className={`flex items-center justify-between border-t px-2.5 py-1.5 text-[7px] ${
                  footerStyle.includes("Dark")
                    ? "bg-[#111827] text-white/80"
                    : footerStyle.includes("Simple")
                      ? "bg-[#f8fafc] text-slate-600"
                      : "bg-[#fff9f6] text-slate-700"
                }`}
              >
                <span className="truncate">{copyright}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  {showSocial && <span>🌐</span>}
                  {showBackToTop && <span>↑</span>}
                </div>
              </div>
            </div>
            {websiteMessage && (
              <p className="mt-2 text-[9px] font-medium text-green-700">
                Preview updated with your current theme, header/footer, and slide settings.
              </p>
            )}
          </Panel>

          {/* Logo and favicon */}
          <Panel title="Logo & Favicon" icon="▣" className="lg:col-span-4">
            <div className="grid grid-cols-2 divide-x divide-[#e7e8ef]">
              <div className="px-2 text-center">
                <p className="mb-2 text-[10px] font-semibold">Website Logo</p>
                <div className="flex h-[64px] items-center justify-center rounded-lg border border-dashed border-[#e2e3ed] bg-[#fcfcfe]">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt="Website logo preview"
                      className="max-h-14 max-w-[90%] object-contain"
                    />
                  ) : (
                    <span className="text-3xl font-black italic text-[#8e0019]">
                      ISS
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-[8px] text-slate-500">
                  {logoName}
                </p>
                <div className="mt-2 flex justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="rounded-md bg-[#8e0019] px-2 py-1.5 text-[9px] font-semibold text-white"
                  >
                    ↥ Change
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLogoPreview("");
                      setLogoFile(null);
                      setLogoName("ISS logo");
                    }}
                    className="rounded-md border border-[#d9aab1] px-2 py-1.5 text-[9px] text-[#8e0019]"
                  >
                    ▤ Remove
                  </button>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImage(e, setLogoPreview, setLogoName, setLogoFile)
                    }
                  />
                </div>
              </div>
              <div className="px-2 text-center">
                <p className="mb-2 text-[10px] font-semibold">Favicon</p>
                <div className="flex h-[64px] items-center justify-center">
                  {faviconPreview ? (
                    <img
                      src={faviconPreview}
                      alt="Favicon preview"
                      className="h-12 w-12 rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#790018] text-xl font-black italic text-white">
                      ISS
                    </div>
                  )}
                </div>
                <p className="mt-1 truncate text-[8px] text-slate-500">
                  {faviconName}
                </p>
                <div className="mt-2 flex justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => faviconInputRef.current?.click()}
                    className="rounded-md bg-[#8e0019] px-2 py-1.5 text-[9px] font-semibold text-white"
                  >
                    ↥ Change
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFaviconPreview("");
                      setFaviconFile(null);
                      setFaviconName("ISS favicon");
                    }}
                    className="rounded-md border border-[#d9aab1] px-2 py-1.5 text-[9px] text-[#8e0019]"
                  >
                    ▤ Remove
                  </button>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleImage(
                        e,
                        setFaviconPreview,
                        setFaviconName,
                        setFaviconFile
                      )
                    }
                  />
                </div>
              </div>
            </div>
          </Panel>

          {/* Header settings */}
          <Panel
            title="Header Settings"
            icon="⚙"
            className="scroll-mt-24 lg:col-span-4"
          >
            <div id="header-settings" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="header-style-select"
                  className="text-[10px] text-[#44465c]"
                >
                  Header Style
                </label>
                <select
                  id="header-style-select"
                  value={headerStyle}
                  style={fieldStyle}
                  onChange={(e) => setHeaderStyle(e.target.value)}
                  className="w-[62%] rounded-md border border-[#e5e6ef] bg-white px-2 py-1.5 text-[9px] text-[#17182b] outline-none focus:border-[#990018]"
                >
                  <option>Style 1 - Modern</option>
                  <option>Style 2 - Classic</option>
                  <option>Style 3 - Minimal</option>
                </select>
              </div>
              {(
                [
                  ["Sticky Header", stickyHeader, setStickyHeader],
                  ["Show Search", showSearch, setShowSearch],
                  ["Show Cart/Quote", showCart, setShowCart],
                ] as const
              ).map(([label, value, setter]) => (
                <div
                  key={label}
                  className="flex items-center justify-between"
                >
                  <span className="text-[10px] text-[#44465c]">{label}</span>
                  <Toggle
                    label={label}
                    checked={value}
                    onChange={setter}
                  />
                </div>
              ))}
            </div>
          </Panel>

          {/* Footer settings */}
          <Panel
            title="Footer Settings"
            icon="▤"
            className="scroll-mt-24 lg:col-span-4"
          >
            <div id="footer-settings" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="footer-style-select"
                  className="text-[10px] text-[#44465c]"
                >
                  Footer Style
                </label>
                <select
                  id="footer-style-select"
                  value={footerStyle}
                  style={fieldStyle}
                  onChange={(e) => setFooterStyle(e.target.value)}
                  className="w-[62%] rounded-md border border-[#e5e6ef] bg-white px-2 py-1.5 text-[9px] text-[#17182b] outline-none focus:border-[#990018]"
                >
                  <option>Style 1 - Professional</option>
                  <option>Style 2 - Dark</option>
                  <option>Style 3 - Simple</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="copyright-input"
                  className="mb-1 block text-[10px] text-[#44465c]"
                >
                  Copyright Text
                </label>
                <input
                  id="copyright-input"
                  type="text"
                  value={copyright}
                  style={fieldStyle}
                  onChange={(e) => setCopyright(e.target.value)}
                  className="w-full rounded-md border border-[#e5e6ef] bg-white px-2 py-2 text-[9px] text-[#17182b] outline-none focus:border-[#990018]"
                />
              </div>
              <div>
                <label
                  htmlFor="tagline-input"
                  className="mb-1 block text-[10px] text-[#44465c]"
                >
                  Hero Tagline
                </label>
                <input
                  id="tagline-input"
                  type="text"
                  value={tagline}
                  style={fieldStyle}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full rounded-md border border-[#e5e6ef] bg-white px-2 py-2 text-[9px] text-[#17182b] outline-none focus:border-[#990018]"
                />
              </div>
              {(
                [
                  ["Show Social Links", showSocial, setShowSocial],
                  ["Show Back to Top", showBackToTop, setShowBackToTop],
                ] as const
              ).map(([label, value, setter]) => (
                <div
                  key={label}
                  className="flex items-center justify-between"
                >
                  <span className="text-[10px] text-[#44465c]">{label}</span>
                  <Toggle
                    label={label}
                    checked={value}
                    onChange={setter}
                  />
                </div>
              ))}
            </div>
          </Panel>

          {/* Slider settings */}
          <Panel
            title="Slider Settings"
            icon="▣"
            className="scroll-mt-24 lg:col-span-7"
          >
            <div id="slider-settings" className="flex flex-wrap items-start gap-2">
              {slides.map((slide, index) => (
                <div key={slide.id} className="w-[112px]">
                  <button
                    type="button"
                    onClick={() => setActiveSlide(slide.id)}
                    className={`relative h-[84px] w-full overflow-hidden rounded-lg border-2 ${
                      activeSlide === slide.id
                        ? "border-[#990018]"
                        : "border-[#e3e5ed]"
                    }`}
                  >
                    {slide.image ? (
                      <img
                        src={slide.image}
                        alt={slide.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className={`flex h-full items-center justify-center ${
                          index === 0
                            ? "bg-gradient-to-br from-[#ead6c4] to-[#263e58]"
                            : index === 1
                              ? "bg-gradient-to-br from-[#d5e6d5] to-[#26384a]"
                              : "bg-gradient-to-br from-[#073a6a] to-[#00a9d5]"
                        }`}
                      >
                        <span className="text-xl font-black text-white drop-shadow">
                          {index === 2 ? "AI" : "ISS"}
                        </span>
                      </div>
                    )}
                    {activeSlide === slide.id && (
                      <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#8e0019] text-[10px] text-white">
                        ✓
                      </span>
                    )}
                  </button>
                  <p className="mt-1 truncate text-[8px] text-slate-500">
                    {slide.title}
                  </p>
                </div>
              ))}
              <button
                type="button"
                onClick={() => slideInputRef.current?.click()}
                className="flex h-[84px] w-[96px] flex-col items-center justify-center rounded-lg border border-dashed border-[#c8cbe0] bg-[#fafaff] text-[#565a9c] hover:bg-[#f2f2ff]"
              >
                <span className="text-2xl">☁</span>
                <span className="mt-1 text-[10px] font-semibold">Add Slide</span>
              </button>
              <input
                ref={slideInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleSlideUpload}
              />
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => moveSlide(activeSlideIndex, -1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[#e1e3ec] text-sm hover:bg-slate-50"
                  aria-label="Move slide up"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveSlide(activeSlideIndex, 1)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[#e1e3ec] text-sm hover:bg-slate-50"
                  aria-label="Move slide down"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => removeSlide(activeSlide)}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-[#e1e3ec] text-sm text-red-600 hover:bg-red-50"
                  aria-label="Delete slide"
                >
                  ▤
                </button>
              </div>
            </div>
          </Panel>

          {/* Custom CSS */}
          <Panel
            title="Custom CSS"
            icon="‹/›"
            className="scroll-mt-24 lg:col-span-5"
          >
            <div
              id="custom-css"
              className="overflow-hidden rounded-lg bg-[#171923] p-3"
            >
              <div className="mb-2 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#f87171]" />
                <span className="h-2 w-2 rounded-full bg-[#fbbf24]" />
                <span className="h-2 w-2 rounded-full bg-[#34d399]" />
                <span className="ml-auto text-[8px] text-slate-400">
                  custom.css
                </span>
              </div>
              <textarea
                value={customCss}
                onChange={(e) => setCustomCss(e.target.value)}
                spellCheck={false}
                style={{
                  backgroundColor: "transparent",
                  color: "#f7c66a",
                  caretColor: "#f7c66a",
                  WebkitTextFillColor: "#f7c66a",
                }}
                className="min-h-[105px] w-full resize-y bg-transparent font-mono text-[10px] leading-5 text-[#f7c66a] outline-none"
                aria-label="Custom CSS editor"
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500">
              <span>Custom CSS overrides theme defaults.</span>
              <button
                type="button"
                onClick={() => setCustomCss("")}
                className="text-[#8e0019] hover:underline"
              >
                Clear CSS
              </button>
            </div>
          </Panel>

          {/* Bottom save bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7e8ef] bg-white px-4 py-3 lg:col-span-12">
            <p className="text-[10px] text-slate-500">
              Changes are saved to your Supabase database when you click Save Changes.
            </p>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#8e0019] px-5 py-2.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-[#6f0014] disabled:opacity-60"
            >
              ▣{" "}
              <span className="ml-1">
                {saving ? "Saving..." : "Save Changes"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}