(function () {
  "use strict";

  const API_BASE = (window.SMARTLEARN_API_BASE || localStorage.getItem("smartlearn.apiBase") || "http://localhost:8000/api").replace(/\/$/, "");
  const DATA_KEY = "smartlearn.demoData.v1";
  const TOKEN_KEY = "smartlearn.accessToken";
  const ROLE_KEY = "smartlearn.demoRole";
  const data = window.SmartLearnData;
  let apiReady = false;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function initials(name) {
    return String(name || "SL").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  function token() {
    return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
  }

  function getPhone(email) {
    return localStorage.getItem(`smartlearn.phone.${String(email || "").toLowerCase()}`) || "";
  }

  async function request(path, options) {
    const headers = new Headers(options?.headers || {});
    if (token()) headers.set("Authorization", `Bearer ${token()}`);
    if (options?.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } catch (error) {
      throw new Error(`Cannot reach the SmartLearn API at ${API_BASE}. Start the backend and check its CORS settings.`);
    }
    const contentType = response.headers.get("content-type") || "";
    const result = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok) {
      const message = result?.detail || `Request failed (${response.status})`;
      const error = new Error(typeof message === "string" ? message : JSON.stringify(message));
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function notify(message, tone) {
    const container = document.getElementById("toast-container");
    if (!container || !window.bootstrap) {
      if (tone === "danger") console.error(message);
      return;
    }
    const toast = document.createElement("div");
    toast.className = `toast sl-toast align-items-center text-bg-${tone === "danger" ? "danger" : "dark"} border-0`;
    toast.setAttribute("role", "status");
    toast.innerHTML = `<div class="d-flex"><div class="toast-body">${escapeHTML(message)}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
    container.append(toast);
    const instance = new bootstrap.Toast(toast, { delay: 3600 });
    toast.addEventListener("hidden.bs.toast", () => toast.remove());
    instance.show();
  }

  function demoData() {
    try {
      const saved = localStorage.getItem(DATA_KEY);
      if (saved) {
        const existing = JSON.parse(saved);
        const initial = clone(data);
        const mergeList = (defaults, previous, key) => {
          const savedItems = new Map((previous || []).map((item) => [Number(item[key]), item]));
          const ids = new Set(defaults.map((item) => Number(item[key])));
          return [
            ...defaults.map((item) => ({ ...item, ...(savedItems.get(Number(item[key])) || {}) })),
            ...(previous || []).filter((item) => !ids.has(Number(item[key])))
          ];
        };
        initial.learner = { ...initial.learner, ...(existing.learner || {}) };
        initial.roles = mergeList(initial.roles, existing.roles, "role_id").map((role) => ({
          ...role,
          requirements: role.requirements || initial.roles.find((item) => Number(item.role_id) === Number(role.role_id))?.requirements || []
        }));
        initial.skills = mergeList(initial.skills, existing.skills, "skill_id");
        initial.courses = mergeList(initial.courses, existing.courses, "course_id");
        initial.enrollments = existing.enrollments || initial.enrollments;
        initial.assessment_results = existing.assessment_results || initial.assessment_results;
        initial.activity = existing.activity || initial.activity;
        initial.trainerCourses = mergeList(initial.trainerCourses, existing.trainerCourses, "course_id");
        initial.trainerMaterials = existing.trainerMaterials || [];
        initial.trainerAssessments = existing.trainerAssessments || [];
        initial.admin = {
          ...initial.admin,
          ...(existing.admin || {}),
          learners: existing.admin?.learners || initial.admin.learners,
          trainers: existing.admin?.trainers || initial.admin.trainers
        };
        const selectedRole = initial.roles.find((role) => Number(role.role_id) === Number(initial.learner.target_role_id));
        initial.requiredSkills = selectedRole?.requirements || existing.requiredSkills || initial.requiredSkills;
        saveDemo(initial);
        return initial;
      }
    } catch (error) {
      console.warn("Could not read saved demo data.", error);
    }
    const initial = clone(data);
    saveDemo(initial);
    return initial;
  }

  function saveDemo(value) {
    localStorage.setItem(DATA_KEY, JSON.stringify(value));
  }

  function setDataSource(source) {
    const badge = document.getElementById("data-source");
    if (!badge) return;
    badge.className = `source-badge ${source === "api" ? "source-api" : "source-demo"}`;
    badge.innerHTML = `<i class="bi ${source === "api" ? "bi-cloud-check" : "bi-hdd"}"></i><span>${source === "api" ? "Backend connected" : "Local demo"}</span>`;
  }

  function setLearnerIdentity(learner) {
    const avatar = document.getElementById("sidebar-avatar");
    const name = document.getElementById("sidebar-name");
    if (avatar) avatar.textContent = initials(learner.name);
    if (name) name.textContent = learner.name;
  }

  function localSkillGaps(workspace) {
    const current = new Map(workspace.skills.map((skill) => [Number(skill.skill_id), Number(skill.proficiency_level || 0)]));
    return workspace.requiredSkills.map((required) => {
      const currentLevel = current.get(Number(required.skill_id)) || 0;
      const gap = Math.max(Number(required.required_level) - currentLevel, 0);
      return {
        skill_id: required.skill_id,
        skill_name: required.skill_name,
        required_level: required.required_level,
        current_level: currentLevel,
        gap,
        status: gap === 0 ? "Met" : currentLevel === 0 ? "Missing" : "Needs Improvement"
      };
    });
  }

  function localReadiness(gaps) {
    const total = gaps.reduce((sum, item) => sum + Number(item.required_level), 0);
    if (!total) return null;
    const achieved = gaps.reduce((sum, item) => sum + Math.min(Number(item.current_level), Number(item.required_level)), 0);
    return Number((100 * achieved / total).toFixed(2));
  }

  function localRecommendations(workspace, gaps) {
    const missing = new Map(gaps.filter((gap) => gap.gap > 0).map((gap) => [gap.skill_name, gap]));
    const activeCourses = new Set(workspace.enrollments.filter((item) => item.status !== "dropped").map((item) => Number(item.course_id)));
    return workspace.courses.filter((course) => !activeCourses.has(Number(course.course_id)))
      .map((course) => {
        const addressed = (course.skills || []).filter((skill) => missing.has(skill));
        return {
          ...course,
          gaps_addressed_count: addressed.length,
          total_gap_points_covered: addressed.reduce((total, skill) => total + missing.get(skill).gap, 0),
          addressed_skills: addressed
        };
      })
      .filter((course) => course.gaps_addressed_count)
      .sort((a, b) => b.total_gap_points_covered - a.total_gap_points_covered || b.gaps_addressed_count - a.gaps_addressed_count || a.duration - b.duration);
  }

  async function loadWorkspace() {
    if (!token()) {
      apiReady = false;
      const local = demoData();
      const gaps = localSkillGaps(local);
      setDataSource("demo");
      setLearnerIdentity(local.learner);
      return { ...local, gaps, readiness_percentage: localReadiness(gaps), recommendations: localRecommendations(local, gaps), source: "demo" };
    }
    try {
      const [report, courses, skills, roles] = await Promise.all([
        request("/learners/me/report"),
        request("/courses"),
        request("/skills"),
        request("/roles")
      ]);
      const role = roles.find((item) => Number(item.role_id) === Number(report.learner.target_role_id));
      const currentSkills = report.skills.map((skill) => ({ ...skill, proficiency_level: Number(skill.proficiency_level) }));
      const requiredSkills = report.skill_gaps.map((gap) => ({
        skill_id: gap.skill_id, skill_name: gap.skill_name, required_level: gap.required_level
      }));
      const courseCatalog = await Promise.all(courses.map(async (course) => {
        const detail = await request(`/courses/${course.course_id}`);
        const courseSkills = detail.skills.map((skill) => skill.skill_name);
        const courseText = `${course.course_name} ${courseSkills.join(" ")}`.toLowerCase();
        return {
          ...course,
          duration: Number(course.duration),
          skills: courseSkills,
          category: /power bi|visualiz|dashboard/.test(courseText) ? "Business Intelligence" : /machine learning|statistics/.test(courseText) ? "Data Science" : /data|sql|python/.test(courseText) ? "Data Analytics" : "Development",
          icon: /power bi|visualiz|dashboard/.test(courseText) ? "bi-bar-chart-line" : /sql|database/.test(courseText) ? "bi-database" : "bi-code-slash"
        };
      }));
      const enrolled = report.enrollments.map((item) => ({
        ...item,
        course_id: Number(item.course_id),
        progress_percentage: Number(item.progress_percentage)
      }));
      const recommendations = report.recommendations.map((item) => ({
        ...item,
        duration: Number(item.duration),
        skills: item.addressed_skills || []
      }));
      const allSkills = skills.map((skill) => {
        const known = currentSkills.find((item) => Number(item.skill_id) === Number(skill.skill_id));
        return { ...skill, proficiency_level: known ? known.proficiency_level : 0 };
      });
      apiReady = true;
      const reportActivity = [
        ...enrolled.map((item) => ({
          title: item.status === "completed" ? `Completed ${item.course_name}` : `Learning ${item.course_name}`,
          detail: item.status === "completed" ? "Course completed" : `${item.progress_percentage}% course progress`,
          time: item.updated_at ? new Date(item.updated_at).toLocaleDateString() : "In your learning plan",
          icon: item.status === "completed" ? "bi-check-circle" : "bi-play-circle",
          tone: item.status === "completed" ? "success" : "primary",
          date: item.updated_at || item.enrolled_at
        })),
        ...report.assessment_results.map((item) => ({
          title: `Completed ${item.assessment_name}`,
          detail: `Assessment score · ${Number(item.score_percentage)}%`,
          time: item.attempted_at ? new Date(item.attempted_at).toLocaleDateString() : "Recently",
          icon: "bi-award",
          tone: "primary",
          date: item.attempted_at
        }))
      ].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)).slice(0, 5);
      const workspace = {
        learner: { ...report.learner, phone: getPhone(report.learner.email), target_role_name: report.learner.target_role_name || role?.role_name || "Choose your career goal" },
        roles,
        skills: allSkills,
        requiredSkills,
        gaps: report.skill_gaps,
        readiness_percentage: report.readiness_percentage,
        courses: courseCatalog,
        enrollments: enrolled,
        assessment_results: report.assessment_results,
        activity: reportActivity,
        recommendations,
        source: "api"
      };
      setDataSource("api");
      setLearnerIdentity(workspace.learner);
      return workspace;
    } catch (error) {
      apiReady = false;
      notify(`${error.message} Showing local demo data; changes will not be sent to the backend.`, "warning");
      const local = demoData();
      const gaps = localSkillGaps(local);
      setDataSource("demo");
      setLearnerIdentity(local.learner);
      return { ...local, gaps, readiness_percentage: localReadiness(gaps), recommendations: localRecommendations(local, gaps), source: "demo" };
    }
  }

  async function mutate(apiPath, options, localMutation, successMessage) {
    if (apiReady && token()) {
      const result = await request(apiPath, options);
      if (successMessage) notify(successMessage, "success");
      return result;
    }
    const state = demoData();
    const result = localMutation(state);
    saveDemo(state);
    if (successMessage) notify(`${successMessage} (saved in this browser's demo data)`, "success");
    return result;
  }

  function setApiBase(url) {
    const normalized = String(url || "").trim().replace(/\/$/, "");
    if (!/^https?:\/\/[^ ]+$/i.test(normalized)) throw new Error("Enter a valid http:// or https:// API URL.");
    localStorage.setItem("smartlearn.apiBase", normalized);
    window.location.reload();
  }

  function renderShell() {
    const main = document.querySelector(".app-main");
    if (!main || main.dataset.shellReady) return;
    main.dataset.shellReady = "true";
    const page = document.body.dataset.page || "dashboard";
    const demoRole = sessionStorage.getItem(ROLE_KEY) || "learner";
    const titleMap = {
      dashboard: ["Overview", "Dashboard"], profile: ["Your profile", "My Profile"],
      skills: ["Career readiness", "Skill Gap Analysis"], courses: ["Personalized learning", "Course Recommendations"],
      progress: ["Keep your momentum", "My Learning"], reports: ["Your progress, clearly", "Reports"],
      trainer: ["Teaching workspace", "Trainer Dashboard"], admin: ["Platform overview", "Admin Dashboard"]
    };
    const [pageTitle, active] = titleMap[page] || ["SmartLearn", "Dashboard"];
    const learnerNav = [
      ["dashboard.html", "bi-grid-1x2", "Dashboard", "Dashboard"],
      ["profile.html", "bi-person", "My Profile", "My Profile"],
      ["skills.html", "bi-bullseye", "Skill Gap Analysis", "Skill Gap Analysis"],
      ["courses.html", "bi-collection-play", "Course Recommendations", "Course Recommendations"],
      ["progress.html", "bi-journal-check", "My Learning", "My Learning"],
      ["reports.html", "bi-file-earmark-bar-graph", "Reports", "Reports"]
    ];
    const roleNav = demoRole === "admin"
      ? [["admin.html?demo=admin", "bi-speedometer2", "Overview", "Admin Dashboard"], ["admin.html?demo=admin#learners", "bi-people", "Learners", "Learners"], ["admin.html?demo=admin#trainers", "bi-person-workspace", "Trainers", "Trainers"], ["admin.html?demo=admin#catalog", "bi-collection", "Course catalog", "Courses"]]
      : demoRole === "trainer"
        ? [["trainer.html?demo=trainer", "bi-speedometer2", "Overview", "Trainer Dashboard"], ["trainer.html?demo=trainer#courses", "bi-collection-play", "My courses", "Courses"], ["trainer.html?demo=trainer#students", "bi-people", "Learners", "Learners"]]
        : learnerNav;
    const links = roleNav.map(([href, icon, label, match]) => `<a class="sidebar-link ${active === match ? "active" : ""}" href="${href}"><i class="bi ${icon}"></i><span>${label}</span></a>`).join("");
    const learner = demoData().learner;
    const displayName = demoRole === "trainer" ? "Kavita Rao" : demoRole === "admin" ? "Platform Admin" : learner.name;
    const displayRole = demoRole === "learner" ? "Learner" : demoRole === "trainer" ? "Trainer demo" : "Admin demo";
    const sidebar = document.createElement("aside");
    sidebar.className = "app-sidebar";
    sidebar.id = "app-sidebar";
    sidebar.innerHTML = `
      <a class="brand px-2" href="index.html"><span class="brand-mark"><i class="bi bi-mortarboard-fill"></i></span><span class="brand-name">smart<span>learn</span></span></a>
      <div class="sidebar-label">${demoRole === "learner" ? "Learning workspace" : "Workspace"}</div>
      <nav class="sidebar-nav" aria-label="Main navigation">${links}</nav>
      ${demoRole === "learner" ? `<div class="sidebar-label">Career growth</div><a class="sidebar-link" href="skills.html"><i class="bi bi-stars"></i><span>Explore skill gaps</span></a><div class="focus-card mt-4"><div class="d-flex gap-2"><i class="bi bi-lightbulb text-primary"></i><strong class="small">Small steps add up</strong></div><p class="muted small mt-2 mb-0">A focused 20 minutes today gets you closer to your career goal.</p></div>` : `<div class="focus-card mt-4"><strong class="small">Interactive preview</strong><p class="muted small mt-2 mb-0">Management tools are using sample data in this demo workspace.</p></div>`}
      <div class="sidebar-user"><span class="avatar" id="sidebar-avatar">${initials(displayName)}</span><span class="overflow-hidden"><strong class="d-block text-truncate small" id="sidebar-name">${escapeHTML(displayName)}</strong><span class="muted small">${displayRole}</span></span></div>`;
    main.parentNode.insertBefore(sidebar, main);
    const topbar = document.createElement("header");
    topbar.className = "app-topbar";
    topbar.innerHTML = `<div class="d-flex align-items-center"><button class="mobile-menu" type="button" data-action="open-sidebar" aria-label="Open navigation" aria-controls="app-sidebar" aria-expanded="false"><i class="bi bi-list"></i></button><div><div class="fw-bold">${pageTitle}</div><div class="muted small topbar-date">Your personalized learning space</div></div></div>
      <div class="d-flex align-items-center gap-2 gap-sm-3"><span class="source-badge ${token() ? "source-api" : "source-demo"}" id="data-source"><i class="bi ${token() ? "bi-cloud-check" : "bi-hdd"}"></i><span>${token() ? "Connecting…" : "Local demo"}</span></span><a class="btn btn-light-border btn-sm d-none d-sm-inline-flex" href="index.html"><i class="bi bi-house me-1"></i>Home</a><button class="btn btn-sm btn-light-border" data-action="logout"><i class="bi bi-box-arrow-right me-1"></i><span class="d-none d-sm-inline">Logout</span></button></div>`;
    main.insertBefore(topbar, main.firstChild);
    const backdrop = document.createElement("div");
    backdrop.className = "sidebar-backdrop d-none";
    backdrop.dataset.action = "close-sidebar";
    main.parentNode.insertBefore(backdrop, main.nextSibling);
    document.body.classList.add("app-shell");
    setDataSource("demo");
    if (!document.getElementById("toast-container")) {
      const toasts = document.createElement("div");
      toasts.id = "toast-container";
      toasts.className = "toast-container position-fixed bottom-0 end-0 p-3";
      document.body.append(toasts);
    }
    if (!document.getElementById("action-modal")) {
      const host = document.createElement("div");
      host.id = "action-modal";
      host.className = "modal fade";
      host.tabIndex = -1;
      host.setAttribute("aria-hidden", "true");
      host.innerHTML = `<div class="modal-dialog modal-dialog-centered"><div class="modal-content border-0 rounded-4 shadow"><div class="modal-header border-0 px-4 pt-4"><h2 class="modal-title fs-5 fw-bold"></h2><button class="btn-close" type="button" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body px-4"></div><div class="modal-footer border-0 px-4 pb-4"><button class="btn btn-light-border" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="button" data-modal-save>Save changes</button></div></div></div>`;
      document.body.append(host);
    }
  }

  function showModal(title, body, onSave, saveText) {
    const host = document.getElementById("action-modal");
    if (!host) {
      notify("This action is not available on this page.", "warning");
      return;
    }
    host.querySelector(".modal-title").textContent = title;
    host.querySelector(".modal-body").innerHTML = body;
    const save = host.querySelector("[data-modal-save]");
    save.textContent = saveText || "Save changes";
    save.onclick = async () => {
      const form = host.querySelector("form");
      if (form && !form.reportValidity()) return;
      try {
        await onSave(form ? new FormData(form) : new FormData());
        bootstrap.Modal.getOrCreateInstance(host).hide();
      } catch (error) {
        notify(error.message, "danger");
      }
    };
    bootstrap.Modal.getOrCreateInstance(host).show();
  }

  document.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]");
    if (!action) return;
    const name = action.dataset.action;
    if (name === "logout") {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(ROLE_KEY);
      window.location.href = "login.html";
    } else if (name === "open-sidebar") {
      const sidebar = document.getElementById("app-sidebar");
      const backdrop = document.querySelector(".sidebar-backdrop");
      sidebar?.classList.add("open");
      backdrop?.classList.remove("d-none");
      action.setAttribute("aria-expanded", "true");
    } else if (name === "close-sidebar") {
      document.getElementById("app-sidebar")?.classList.remove("open");
      document.querySelector(".sidebar-backdrop")?.classList.add("d-none");
      document.querySelector(".mobile-menu")?.setAttribute("aria-expanded", "false");
    } else if (name === "print-report") {
      window.print();
    } else if (name === "api-settings") {
      const current = localStorage.getItem("smartlearn.apiBase") || "http://localhost:8000/api";
      showModal("Connect to your backend", `<form><label class="form-label" for="api-base">API base URL</label><input id="api-base" name="apiBase" class="form-control" type="url" value="${escapeHTML(current)}" required><div class="form-text">The frontend calls your existing FastAPI server. Example: http://localhost:8000/api</div></form>`, (form) => setApiBase(form.get("apiBase")), "Save and reload");
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;
    const demoParam = new URLSearchParams(window.location.search).get("demo") || (page === "trainer" || page === "admin" ? page : null);
    if (demoParam && ["learner", "trainer", "admin"].includes(demoParam)) sessionStorage.setItem(ROLE_KEY, demoParam);
    else if (page !== "trainer" && page !== "admin") sessionStorage.setItem(ROLE_KEY, "learner");
    if (document.querySelector(".app-main")) renderShell();
  });

  window.SL = {
    API_BASE, TOKEN_KEY, ROLE_KEY, request, notify, escapeHTML, initials,
    loadWorkspace, demoData, saveDemo, localSkillGaps, localReadiness, localRecommendations,
    mutate, showModal, setApiBase,
    setToken(value, remember) {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, value);
    },
    clearToken() {
      sessionStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(TOKEN_KEY);
    },
    get apiReady() { return apiReady; }
  };
}());
