import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://wwcbgpzipsqopdwzxpsi.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_dqo_ylS7_Tf4OZCrSkFtqg__LfkCxbv";
const ALLOWED_ADMIN_EMAIL = "info@mountainviewsa.co.za";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MODULES = [
  "Introduction to Accounting",
  "Financial Accounting I",
  "Financial Accounting II",
  "Financial Accounting III",
  "Management Accounting",
  "Auditing",
  "Taxation of Individuals",
  "Taxation of Businesses",
  "Business Management I",
  "Business Management II",
  "Business Management III",
  "Commercial Law I",
  "Commercial Law II",
  "Commercial Law III",
  "Economics I",
  "Economics II",
  "Economics III",
  "Financial Mathematics"
];

const loginView = document.getElementById('login-view');
const uploadView = document.getElementById('upload-view');
const moduleSelect = document.getElementById('module-select');
const recentList = document.getElementById('recent-list');

if (moduleSelect) {
  MODULES.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = m;
    moduleSelect.appendChild(opt);
  });
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function showLogin() {
  loginView.classList.remove('hidden');
  uploadView.classList.add('hidden');
}

function showUpload() {
  loginView.classList.add('hidden');
  uploadView.classList.remove('hidden');
}

async function checkAdmin() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    showLogin();
    return;
  }

  const email = (session.user.email || '').trim().toLowerCase();

  if (email !== ALLOWED_ADMIN_EMAIL) {
    await supabase.auth.signOut();
    showLogin();
    document.getElementById('login-msg').textContent =
      "This portal is restricted to info@mountainviewsa.co.za.";
    return;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .single();

  if (profile?.role === 'admin') {
    showUpload();
    loadRecent();
  } else {
    showLogin();
    document.getElementById('login-msg').textContent =
      "This account does not have admin access.";
  }
}

const loginForm = document.getElementById('admin-login-form');
if (loginForm) {
  loginForm.onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('admin-email').value.trim().toLowerCase();
    const password = document.getElementById('admin-password').value;
    const msg = document.getElementById('login-msg');
    msg.textContent = "Signing in...";

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      msg.textContent = error.message;
      return;
    }
    checkAdmin();
  };
}

const signOutBtn = document.getElementById('sign-out-btn');
if (signOutBtn) {
  signOutBtn.onclick = async () => {
    await supabase.auth.signOut();
    showLogin();
  };
}

const uploadForm = document.getElementById('upload-form');
if (uploadForm) {
  uploadForm.onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('publish-btn');
    const msg = document.getElementById('upload-msg');
    btn.disabled = true;
    msg.textContent = "Uploading PDF...";

    try {
      const moduleName = moduleSelect.value;
      const type = document.getElementById('type-select').value;
      const title = document.getElementById('doc-title').value.trim();
      const description = document.getElementById('doc-desc').value.trim();
      const pageCount = parseInt(document.getElementById('doc-pages').value, 10) || 0;
      const file = document.getElementById('doc-file').files[0];

      const slug = `${slugify(moduleName)}-${type}-${Date.now()}`;
      const storagePath = `${slug}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from('study-materials')
        .upload(storagePath, file, { contentType: 'application/pdf', upsert: false });

      if (uploadError) throw uploadError;

      const { error: dbError } = await supabase.from('materials').insert({
        title,
        slug,
        module: moduleName,
        type,
        description,
        storage_path: storagePath,
        page_count: pageCount
      });

      if (dbError) throw dbError;

      msg.textContent = "Published successfully!";
      e.target.reset();
      loadRecent();
    } catch (err) {
      msg.textContent = `Upload failed: ${err.message}`;
    } finally {
      btn.disabled = false;
    }
  };
}

async function loadRecent() {
  if (!recentList) return;
  recentList.innerHTML = `<p class="muted">Loading...</p>`;
  const { data, error } = await supabase
    .from('materials')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  if (error || !data?.length) {
    recentList.innerHTML = `<p class="muted">No documents uploaded yet.</p>`;
    return;
  }

  recentList.innerHTML = data.map(doc => `
    <div class="recent-item">
      <div>
        <strong>${doc.title}</strong>
        <div class="muted text-sm">${doc.module} • ${doc.type}</div>
      </div>
      <span class="muted text-sm">${new Date(doc.created_at).toLocaleDateString()}</span>
    </div>
  `).join('');
}

checkAdmin();