'use client';

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Status = 'Published' | 'Draft' | 'In Review';

type Project = {
  id: number;
  title: string;
  category: string;
  description: string;
  client: string;
  date: string;
  views: number;
  status: Status;
  image: string;
  link: string;
  showOnPortfolio: boolean;
  addToHomepage: boolean;
  seoFriendly: boolean;
};

type PortfolioRow = {
  id: number;
  title: string;
  category: string;
  description: string;
  client_name: string | null;
  project_link: string | null;
  status: Status;
  image_url: string | null;
  views: number | null;
  show_on_portfolio: boolean | null;
  add_to_homepage: boolean | null;
  seo_friendly: boolean | null;
  display_date: string | null;
  created_at: string;
};

const categories = [
  'Web Development',
  'Mobile Apps',
  'Software Development',
  'ERP Solutions',
  'E-Commerce',
  'Business Websites',
  'Others',
];

const demoImage =
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85';

const emptyForm = {
  title: '',
  category: 'Web Development',
  description: '',
  client: '',
  link: '',
  status: 'Published' as Status,
  image: '',
  showOnPortfolio: true,
  addToHomepage: false,
  seoFriendly: true,
};

const shortViews = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}K` : `${n}`;

function formatDisplayDate(isoString?: string) {
  if (!isoString) return 'Today';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return 'Today';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function mapRowToProject(row: PortfolioRow): Project {
  return {
    id: row.id,
    title: row.title,
    category: row.category || 'Web Development',
    description: row.description,
    client: row.client_name || 'Direct Client',
    date: row.display_date || formatDisplayDate(row.created_at),
    views: row.views ?? 0,
    status: row.status || 'Published',
    image: (row.image_url || '').trim() || demoImage,
    link: row.project_link || '',
    showOnPortfolio: row.show_on_portfolio ?? true,
    addToHomepage: row.add_to_homepage ?? false,
    seoFriendly: row.seo_friendly ?? true,
  };
}

export default function AdminPortfolioPage() {
  const supabase = useMemo(() => createClient(), []);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [category, setCategory] = useState('All Projects');
  const [status, setStatus] = useState('All Status');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [message, setMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('portfolio_projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setMessage(`Error loading projects: ${error.message}`);
      setProjects([]);
      setLoading(false);
      return;
    }

    setProjects(((data as PortfolioRow[]) || []).map(mapRowToProject));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const totalViews = projects.reduce((sum, p) => sum + p.views, 0);
  const activeCount = projects.filter((p) => p.status !== 'Draft').length;
  const categoryCount = new Set(projects.map((p) => p.category)).size;

  const filtered = useMemo(
    () =>
      projects.filter((p) => {
        const matchesCategory =
          category === 'All Projects' || p.category === category;
        const matchesStatus = status === 'All Status' || p.status === status;
        const q = search.trim().toLowerCase();
        const matchesSearch =
          !q ||
          [p.title, p.client, p.description].some((v) =>
            v.toLowerCase().includes(q)
          );
        return matchesCategory && matchesStatus && matchesSearch;
      }),
    [projects, category, status, search]
  );

  const setField = (key: keyof typeof emptyForm, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const resetForm = () => {
    setForm(emptyForm);
    setImageFile(null);
    setPreview('');
    setEditingId(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage('Please select a valid image.');
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreview(reader.result);
        setField('image', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resolveProjectImageUrl = async (): Promise<string> => {
    if (!imageFile) {
      return form.image.trim() || demoImage;
    }

    const fileExt = imageFile.name.split('.').pop() || 'jpg';
    const filePath = `projects/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}.${fileExt}`;

    try {
      const { error: uploadError } = await supabase.storage
        .from('portfolio-images')
        .upload(filePath, imageFile, { upsert: false });

      if (!uploadError) {
        const { data } = supabase.storage
          .from('portfolio-images')
          .getPublicUrl(filePath);
        if (data.publicUrl) return data.publicUrl;
      }
    } catch {
      // Fallback below
    }

    return form.image.trim() || preview || demoImage;
  };

  const saveProject = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanTitle = form.title.trim();
    const cleanDescription = form.description.trim();
    const cleanClient = form.client.trim() || 'Direct Client';

    if (!cleanTitle || !cleanDescription) {
      setMessage('Please complete the required project details.');
      return;
    }

    setSaving(true);
    const today = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

    try {
      const finalImageUrl = await resolveProjectImageUrl();

      if (editingId !== null) {
        const { data, error } = await supabase
          .from('portfolio_projects')
          .update({
            title: cleanTitle,
            category: form.category,
            description: cleanDescription,
            client_name: cleanClient,
            project_link: form.link.trim(),
            status: form.status,
            image_url: finalImageUrl,
            show_on_portfolio: form.showOnPortfolio,
            add_to_homepage: form.addToHomepage,
            seo_friendly: form.seoFriendly,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingId)
          .select()
          .single();

        if (error) {
          setMessage(`Error updating project: ${error.message}`);
          setSaving(false);
          return;
        }

        const updated = mapRowToProject(data as PortfolioRow);
        setProjects((current) =>
          current.map((p) => (p.id === editingId ? updated : p))
        );
        setMessage('Project updated successfully.');
      } else {
        const { data, error } = await supabase
          .from('portfolio_projects')
          .insert({
            title: cleanTitle,
            category: form.category,
            description: cleanDescription,
            client_name: cleanClient,
            project_link: form.link.trim(),
            status: form.status,
            image_url: finalImageUrl,
            views: 0,
            show_on_portfolio: form.showOnPortfolio,
            add_to_homepage: form.addToHomepage,
            seo_friendly: form.seoFriendly,
            display_date: today,
          })
          .select()
          .single();

        if (error) {
          setMessage(`Error saving project: ${error.message}`);
          setSaving(false);
          return;
        }

        const created = mapRowToProject(data as PortfolioRow);
        setProjects((current) => [created, ...current]);
        setMessage('New project added successfully.');
      }

      resetForm();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : 'Failed to save project.'
      );
    } finally {
      setSaving(false);
    }
  };

  const editProject = (p: Project) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      category: p.category,
      description: p.description,
      client: p.client,
      link: p.link,
      status: p.status,
      image: p.image,
      showOnPortfolio: p.showOnPortfolio,
      addToHomepage: p.addToHomepage,
      seoFriendly: p.seoFriendly,
    });
    setImageFile(null);
    setPreview(p.image);
    setShowForm(true);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const deleteProject = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this project?')) return;

    const { error } = await supabase
      .from('portfolio_projects')
      .delete()
      .eq('id', id);

    if (error) {
      setMessage(`Error deleting project: ${error.message}`);
      return;
    }

    setProjects((current) => current.filter((p) => p.id !== id));
    if (editingId === id) resetForm();
    setMessage('Project deleted.');
  };

  const newProject = () => {
    resetForm();
    setShowForm(true);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen w-full bg-[#f7f7fb] px-3 py-4 text-[#191a2b] sm:px-5 lg:px-7">
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css"
      />
      <div className="mx-auto max-w-[1600px] space-y-4">
        {/* Heading */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#850d20] text-xl text-white shadow-md">
              <i className="fa-solid fa-briefcase" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-[#76101e] sm:text-2xl">
                Portfolio Management
              </h1>
              <p className="mt-0.5 text-[10px] font-medium text-[#505166] sm:text-xs">
                Manage your projects and showcase your work to the world
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <p className="hidden text-[10px] font-semibold text-[#8a8b9c] sm:block">
              <i className="fa-solid fa-house mr-1 text-[#8b1023]" /> / &nbsp;Portfolio
            </p>
            <button
              type="button"
              onClick={newProject}
              className="inline-flex items-center gap-2 rounded-xl bg-[#8c0d20] px-4 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:bg-[#690817]"
            >
              <i className="fa-solid fa-plus" /> Add New Project
            </button>
          </div>
        </header>

        {/* Dashboard metrics */}
        <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
          <Metric
            title="Total Projects"
            value={projects.length}
            change="↑ +2"
            icon="fa-folder-open"
            tone="rose"
          />
          <Metric
            title="Total Views"
            value={shortViews(totalViews)}
            change="↑ +18%"
            icon="fa-eye"
            tone="indigo"
          />
          <Metric
            title="Active Projects"
            value={activeCount}
            change="↑ +1"
            icon="fa-star"
            tone="green"
          />
          <Metric
            title="Categories"
            value={categoryCount}
            change="↑ +1"
            icon="fa-grip"
            tone="amber"
          />
        </section>

        {/* Category tabs, search and status */}
        <section className="flex flex-col gap-3 border-b border-[#e8e8f0] pb-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {['All Projects', ...categories].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-full border px-3 py-2 text-[9px] font-bold transition sm:px-3.5 sm:text-[10px] ${
                  category === item
                    ? 'border-[#8c0d20] bg-[#8c0d20] text-white shadow-sm'
                    : 'border-[#dedee9] bg-white text-[#3f4052] hover:border-[#c99aa3] hover:text-[#8c0d20]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex w-full gap-2 lg:w-auto">
            <div className="relative min-w-0 flex-1 lg:w-52 lg:flex-none">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-[#777990]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects..."
                className="w-full rounded-xl border border-[#e0e0eb] bg-white py-2.5 pl-8 pr-3 text-[10px] outline-none placeholder:text-[#85869a] focus:border-[#a51a30] focus:ring-2 focus:ring-[#a51a30]/10"
              />
            </div>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-[120px] rounded-xl border border-[#e0e0eb] bg-white px-2.5 py-2.5 text-[10px] font-semibold text-[#48495c] outline-none focus:border-[#a51a30] sm:w-[135px]"
            >
              <option>All Status</option>
              <option>Published</option>
              <option>Draft</option>
              <option>In Review</option>
            </select>
          </div>
        </section>

        {/* Portfolio project cards */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {loading ? (
            <div className="col-span-full rounded-xl border border-[#e4e4ed] bg-white px-4 py-12 text-center text-xs font-semibold text-[#65667b]">
              Loading portfolio projects...
            </div>
          ) : (
            filtered.map((p) => (
              <article
                key={p.id}
                className="overflow-hidden rounded-xl border border-[#e4e4ed] bg-white p-1.5 shadow-[0_3px_12px_rgba(26,27,54,0.045)] transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="relative h-36 overflow-hidden rounded-lg bg-[#edf0f6] sm:h-32 lg:h-36">
                  <img
                    src={p.image}
                    alt={p.title}
                    className="h-full w-full object-cover"
                  />
                  <span
                    className={`absolute right-2 top-2 rounded-full px-2.5 py-1 text-[9px] font-extrabold shadow-sm ${
                      p.status === 'Published'
                        ? 'bg-[#d5ffd9] text-[#14692a]'
                        : p.status === 'Draft'
                          ? 'bg-[#fff0cc] text-[#925c00]'
                          : 'bg-[#e5eaff] text-[#3448a5]'
                    }`}
                  >
                    <i className="fa-solid fa-check mr-1 text-[8px]" />
                    {p.status}
                  </span>
                </div>
                <div className="px-1.5 pb-1 pt-2">
                  <h2 className="truncate text-[11px] font-extrabold text-[#17182b] sm:text-xs">
                    {p.title}
                  </h2>
                  <p className="mt-1 min-h-[30px] text-[9px] leading-[1.45] text-[#55566e]">
                    {p.description}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#f4f1fa] px-2 py-1 text-[8px] font-bold text-[#41436d]">
                    <i className="fa-solid fa-layer-group text-[8px]" />
                    {p.category}
                  </span>
                  <div className="mt-2 flex items-center justify-between border-b border-[#f0f0f4] pb-2 text-[9px] text-[#65667b]">
                    <span>
                      <i className="fa-regular fa-eye mr-1 text-[#ad7133]" />
                      {shortViews(p.views)}
                    </span>
                    <span>
                      <i className="fa-regular fa-calendar mr-1 text-[#ad7133]" />
                      {p.date}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 pt-2">
                    <button
                      type="button"
                      onClick={() => editProject(p)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#8c0d20] px-2 py-1.5 text-[9px] font-bold text-white hover:bg-[#690817]"
                    >
                      <i className="fa-solid fa-pen" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedProject(p)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#dedee8] bg-white px-2 py-1.5 text-[9px] font-bold text-[#34354b] hover:bg-[#f5f5fa]"
                    >
                      <i className="fa-regular fa-eye" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProject(p.id)}
                      aria-label={`Delete ${p.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#f1d7dc] bg-white text-[#e02b3c] hover:bg-[#fff0f2]"
                    >
                      <i className="fa-regular fa-trash-can text-[10px]" />
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
          {!loading && filtered.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-[#d8d8e5] bg-white px-4 py-12 text-center">
              <i className="fa-regular fa-folder-open text-3xl text-[#a3a4b5]" />
              <p className="mt-2 text-sm font-bold text-[#34354b]">
                No projects found
              </p>
              <p className="mt-1 text-xs text-[#77788c]">
                Try changing your search or filters.
              </p>
            </div>
          )}
        </section>

        {/* Add / edit project form */}
        {showForm ? (
          <section className="rounded-xl border border-[#e5e5ed] bg-white p-3 shadow-[0_3px_12px_rgba(26,27,54,0.035)] sm:p-4">
            <div className="mb-3 flex items-center justify-between border-b border-[#eeeeF3] pb-3">
              <h2 className="flex items-center gap-2 text-sm font-black text-[#861022] sm:text-base">
                <i className="fa-solid fa-circle-plus text-lg" />
                {editingId !== null ? 'Edit Project' : 'Add / Edit Project'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="rounded-lg px-2 py-1 text-[10px] font-bold text-[#77788c] hover:bg-[#f4f4f8]"
              >
                Hide form <i className="fa-solid fa-chevron-up ml-1" />
              </button>
            </div>
            <form
              onSubmit={saveProject}
              className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_0.75fr_1.3fr]"
            >
              <div className="space-y-2.5">
                <FieldLabel>
                  Project Title <Required />
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setField('title', e.target.value)}
                    placeholder="Enter project title"
                    className={inputClass}
                  />
                </FieldLabel>
                <FieldLabel>
                  Category <Required />
                  <select
                    value={form.category}
                    onChange={(e) => setField('category', e.target.value)}
                    className={inputClass}
                  >
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </FieldLabel>
                <FieldLabel>
                  Project Description <Required />
                  <textarea
                    required
                    rows={3}
                    value={form.description}
                    onChange={(e) => setField('description', e.target.value)}
                    placeholder="Describe your project..."
                    className={`${inputClass} resize-y`}
                  />
                </FieldLabel>
                <FieldLabel>
                  Client Name
                  <input
                    value={form.client}
                    onChange={(e) => setField('client', e.target.value)}
                    placeholder="Enter client / business name"
                    className={inputClass}
                  />
                </FieldLabel>
              </div>

              <div>
                <FieldLabel>Project Image</FieldLabel>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex min-h-[170px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#c9c9df] bg-[#fcfcff] p-3 text-center transition hover:border-[#941329] hover:bg-[#fff9fa]"
                >
                  {preview ? (
                    <>
                      <img
                        src={preview}
                        alt="Project preview"
                        className="mb-2 h-24 w-full rounded-lg object-cover"
                      />
                      <span className="text-[9px] font-bold text-[#8a1022]">
                        Change project image
                      </span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-cloud-arrow-up text-3xl text-[#6265b3]" />
                      <span className="mt-2 text-[10px] font-extrabold text-[#41436d]">
                        Click to upload image
                      </span>
                      <span className="mt-1 text-[9px] text-[#77788c]">
                        or drag and drop
                      </span>
                      <span className="mt-2 text-[8px] text-[#85869a]">
                        (Recommended: 1200×800)
                      </span>
                    </>
                  )}
                </button>
                <p className="mt-1.5 text-[8px] leading-4 text-[#8b8c9e]">
                  Choose a JPG, PNG or WebP image for the project card.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FieldLabel>
                    Project Link
                    <input
                      type="url"
                      value={form.link}
                      onChange={(e) => setField('link', e.target.value)}
                      placeholder="https://example.com"
                      className={inputClass}
                    />
                  </FieldLabel>
                  <FieldLabel>
                    Status
                    <select
                      value={form.status}
                      onChange={(e) => setField('status', e.target.value)}
                      className={inputClass}
                    >
                      <option>Published</option>
                      <option>Draft</option>
                      <option>In Review</option>
                    </select>
                  </FieldLabel>
                </div>
                <div className="flex-1 rounded-xl border border-[#e4e4ed] bg-[#fdfdff] p-3">
                  <h3 className="mb-2 text-[11px] font-extrabold text-[#292a3d]">
                    Project Features
                  </h3>
                  <div className="space-y-2.5">
                    <FeatureCheck
                      label="Show on Portfolio"
                      checked={form.showOnPortfolio}
                      onChange={(v) => setField('showOnPortfolio', v)}
                    />
                    <FeatureCheck
                      label="Add to Homepage"
                      checked={form.addToHomepage}
                      onChange={(v) => setField('addToHomepage', v)}
                    />
                    <FeatureCheck
                      label="SEO Friendly"
                      checked={form.seoFriendly}
                      onChange={(v) => setField('seoFriendly', v)}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  {editingId !== null && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-lg border border-[#dedee9] bg-white px-4 py-2.5 text-[10px] font-bold text-[#55566b] hover:bg-[#f5f5f8]"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#8f0e22] to-[#690817] px-5 py-2.5 text-[10px] font-extrabold text-white shadow-md hover:brightness-110 disabled:opacity-60"
                  >
                    <i className="fa-solid fa-paper-plane" />
                    {saving
                      ? 'Saving...'
                      : editingId !== null
                        ? 'Update Project'
                        : 'Save Project'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="w-full rounded-xl border border-dashed border-[#c9a4aa] bg-white py-3 text-xs font-bold text-[#861022] hover:bg-[#fff7f8]"
          >
            <i className="fa-solid fa-plus mr-2" /> Show Add / Edit Project Form
          </button>
        )}

        {message && (
          <div className="fixed bottom-5 right-5 z-50 flex max-w-[calc(100vw-2.5rem)] items-center gap-2 rounded-xl bg-[#202136] px-4 py-3 text-xs font-semibold text-white shadow-2xl">
            <i className="fa-solid fa-circle-check text-green-400" />
            {message}
            <button
              type="button"
              onClick={() => setMessage('')}
              className="ml-2 text-white/60 hover:text-white"
              aria-label="Dismiss"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* Project details dialog */}
        {selectedProject && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setSelectedProject(null)}
          >
            <div
              className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-52 bg-[#f0f0f5]">
                <img
                  src={selectedProject.image}
                  alt={selectedProject.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#292a3d] shadow"
                  aria-label="Close"
                >
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
              <div className="space-y-2 p-5">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#97132a]">
                  {selectedProject.category}
                </span>
                <h3 className="text-lg font-black text-[#202136]">
                  {selectedProject.title}
                </h3>
                <p className="text-xs leading-5 text-[#66677b]">
                  {selectedProject.description}
                </p>
                <div className="flex flex-wrap gap-3 pt-2 text-[10px] text-[#66677b]">
                  <span>
                    <i className="fa-regular fa-user mr-1" />
                    {selectedProject.client}
                  </span>
                  <span>
                    <i className="fa-regular fa-eye mr-1" />
                    {shortViews(selectedProject.views)} views
                  </span>
                  <span>
                    <i className="fa-regular fa-calendar mr-1" />
                    {selectedProject.date}
                  </span>
                </div>
                {selectedProject.link && (
                  <a
                    href={selectedProject.link}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-[#8c0d20] hover:underline"
                  >
                    Open Project{' '}
                    <i className="fa-solid fa-arrow-up-right-from-square" />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

const inputClass =
  'w-full rounded-lg border border-[#dedee9] bg-white px-3 py-2 text-[10px] outline-none placeholder:text-[#999aac] focus:border-[#941329] focus:ring-2 focus:ring-[#941329]/10';

function Metric({
  title,
  value,
  change,
  icon,
  tone,
}: {
  title: string;
  value: string | number;
  change: string;
  icon: string;
  tone: 'rose' | 'indigo' | 'green' | 'amber';
}) {
  const styles = {
    rose: 'border-[#f4cfd5] from-[#fff0f1] to-[#fff7f7] bg-gradient-to-r text-[#a30e2a] bg-[#ffdfe4]',
    indigo:
      'border-[#d8dafa] from-[#f0f0ff] to-[#f8f7ff] bg-gradient-to-r text-[#3345cb] bg-[#e0e3ff]',
    green:
      'border-[#d5eedc] from-[#edfff1] to-[#f7fff8] bg-gradient-to-r text-[#159b43] bg-[#d9f8e1]',
    amber:
      'border-[#f4dfc6] from-[#fff5e8] to-[#fffaf1] bg-gradient-to-r text-[#bd4b13] bg-[#ffebd2]',
  };
  const iconBg = {
    rose: 'bg-[#ffdfe4]',
    indigo: 'bg-[#e0e3ff]',
    green: 'bg-[#d9f8e1]',
    amber: 'bg-[#ffebd2]',
  };
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border bg-gradient-to-r p-3 sm:p-4 ${styles[tone]}`}
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl ${iconBg[tone]}`}
      >
        <i className={`fa-solid ${icon}`} />
      </div>
      <div className="min-w-0">
        <p className="text-[9px] font-bold text-[#343447] sm:text-[11px]">
          {title}
        </p>
        <div className="flex items-baseline gap-2">
          <p className="text-2xl font-black leading-none text-[#17172b] sm:text-3xl">
            {value}
          </p>
          <span className="text-[9px] font-extrabold text-green-600">
            {change}
          </span>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="mb-1 block text-[10px] font-bold text-[#292a3d]">
      {children}
    </label>
  );
}
function Required() {
  return <span className="text-red-500">*</span>;
}
function FeatureCheck({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[10px] font-medium text-[#424358]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 accent-[#8c0d20]"
      />
      {label}
    </label>
  );
}