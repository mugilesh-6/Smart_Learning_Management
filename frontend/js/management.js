(function () {
  "use strict";
  const escape = SL.escapeHTML;
  let adminTab = "learners";

  function ensureManagementData() {
    const state = SL.demoData();
    if (!state.trainerCourses) state.trainerCourses = [];
    if (!state.trainerMaterials) state.trainerMaterials = [];
    if (!state.trainerAssessments) state.trainerAssessments = [];
    if (!state.admin) state.admin = { learners: [], trainers: [] };
    return state;
  }

  function save(state, message) {
    SL.saveDemo(state);
    if (message) SL.notify(`${message} (saved in this browser's demo data)`, "success");
  }

  function renderTrainer() {
    const state = ensureManagementData();
    const query = document.getElementById("trainer-search")?.value.toLowerCase().trim() || "";
    const courses = state.trainerCourses.filter((course) => `${course.course_name} ${course.category} ${course.status}`.toLowerCase().includes(query));
    document.getElementById("trainer-course-count").textContent = state.trainerCourses.length;
    document.getElementById("trainer-course-table").innerHTML = courses.length ? courses.map((course) => `<tr><td><div class="fw-bold">${escape(course.course_name)}</div><div class="small muted">${escape(course.duration || 0)} learning hours</div></td><td>${escape(course.category || "General")}</td><td>${escape(course.students || 0)}</td><td><span class="badge ${course.status === "Published" ? "pill-success" : "pill-warning"} rounded-pill">${escape(course.status || "Draft")}</span></td><td class="small muted">${escape(course.updated || "Today")}</td><td class="text-end text-nowrap"><button class="btn btn-light-border" data-trainer-action="edit" data-id="${escape(course.course_id)}" aria-label="Edit ${escape(course.course_name)}"><i class="bi bi-pencil"></i></button><button class="btn btn-light-border ms-1" data-trainer-action="materials" data-id="${escape(course.course_id)}" aria-label="Manage materials"><i class="bi bi-paperclip"></i></button><button class="btn btn-light-border ms-1 text-danger" data-trainer-action="delete" data-id="${escape(course.course_id)}" aria-label="Delete ${escape(course.course_name)}"><i class="bi bi-trash"></i></button></td></tr>`).join("") : '<tr><td colspan="6"><div class="empty-state">No courses match your search. Create a course to get started.</div></td></tr>';
  }

  function courseForm(course) {
    const edit = Boolean(course);
    SL.showModal(edit ? "Edit course" : "Create a course", `<form><div class="mb-3"><label class="form-label" for="course-name">Course title</label><input class="form-control" id="course-name" name="course_name" value="${escape(course?.course_name || "")}" required maxlength="180"></div><div class="row g-3 mb-3"><div class="col-7"><label class="form-label" for="course-category">Category</label><input class="form-control" id="course-category" name="category" value="${escape(course?.category || "")}" required></div><div class="col-5"><label class="form-label" for="course-hours">Hours</label><input class="form-control" id="course-hours" name="duration" type="number" min="1" step=".5" value="${escape(course?.duration || 10)}" required></div></div><div class="mb-3"><label class="form-label" for="course-description">Description</label><textarea class="form-control" id="course-description" name="description" rows="3" required>${escape(course?.description || "")}</textarea></div><div><label class="form-label" for="course-status">Publication status</label><select class="form-select" id="course-status" name="status"><option ${course?.status === "Draft" ? "selected" : ""}>Draft</option><option ${!course || course.status === "Published" ? "selected" : ""}>Published</option></select></div></form>`, (form) => {
      const next = { course_name: String(form.get("course_name")).trim(), category: String(form.get("category")).trim(), duration: Number(form.get("duration")), description: String(form.get("description")).trim(), status: String(form.get("status")), updated: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }) };
      const state = ensureManagementData();
      if (edit) Object.assign(state.trainerCourses.find((item) => Number(item.course_id) === Number(course.course_id)), next);
      else state.trainerCourses.unshift({ course_id: Date.now(), students: 0, ...next });
      save(state, edit ? "Course updated" : "Course created");
      renderTrainer();
    }, edit ? "Save course" : "Create course");
  }

  function addMaterial(courseId) {
    const state = ensureManagementData();
    const course = state.trainerCourses.find((item) => Number(item.course_id) === Number(courseId));
    if (!course) {
      SL.notify("Create a course before adding learning materials.", "warning");
      return;
    }
    SL.showModal("Add learning material", `<form><p class="small muted">For <strong>${escape(course.course_name)}</strong></p><div class="mb-3"><label class="form-label" for="material-title">Material title</label><input class="form-control" id="material-title" name="title" required></div><div><label class="form-label" for="material-url">Resource link</label><input class="form-control" id="material-url" name="url" type="url" placeholder="https://…" required></div></form>`, (form) => {
      state.trainerMaterials.push({ id: Date.now(), course_id: course.course_id, title: String(form.get("title")).trim(), url: String(form.get("url")).trim() });
      save(state, "Learning material added");
    }, "Add material");
  }

  function createAssessment() {
    const state = ensureManagementData();
    if (!state.trainerCourses.length) {
      SL.notify("Create a course before adding an assessment.", "warning");
      return;
    }
    const options = state.trainerCourses.map((course) => `<option value="${escape(course.course_id)}">${escape(course.course_name)}</option>`).join("");
    SL.showModal("Create assessment", `<form><div class="mb-3"><label class="form-label" for="assessment-course">Course</label><select class="form-select" name="course_id" id="assessment-course">${options}</select></div><div class="mb-3"><label class="form-label" for="assessment-title">Assessment title</label><input class="form-control" name="title" id="assessment-title" required></div><div><label class="form-label" for="assessment-total">Total marks</label><input class="form-control" name="total_marks" id="assessment-total" type="number" min="1" value="20" required></div></form>`, (form) => {
      state.trainerAssessments.push({ id: Date.now(), course_id: Number(form.get("course_id")), title: String(form.get("title")).trim(), total_marks: Number(form.get("total_marks")) });
      save(state, "Assessment created");
    }, "Create assessment");
  }

  function renderAdmin() {
    const state = ensureManagementData();
    const collections = { learners: state.admin.learners, trainers: state.admin.trainers, courses: state.trainerCourses, roles: state.roles, skills: state.skills };
    const headers = {
      learners: ["Learner", "Email", "Target role", "Status"],
      trainers: ["Trainer", "Email", "Specialty", "Status"],
      courses: ["Course", "Category", "Learners", "Status"],
      roles: ["Job role", "Description", "Required skills"],
      skills: ["Skill", "Description", "Learners with skill"]
    };
    const dataKeys = {
      learners: ["name", "email", "role", "status"],
      trainers: ["name", "email", "specialty", "status"],
      courses: ["course_name", "category", "students", "status"],
      roles: ["role_name", "description"],
      skills: ["skill_name", "description"]
    };
    const list = collections[adminTab] || [];
    const search = document.getElementById("admin-search").value.toLowerCase().trim();
    const filtered = list.filter((item) => dataKeys[adminTab].some((key) => String(item[key] || "").toLowerCase().includes(search)));
    document.getElementById("admin-learner-count").textContent = state.admin.learners.length;
    document.getElementById("admin-trainer-count").textContent = state.admin.trainers.length;
    document.getElementById("admin-course-count").textContent = state.trainerCourses.length;
    document.getElementById("admin-role-count").textContent = state.roles.length;
    document.getElementById("admin-add-label").textContent = adminTab === "roles" ? "Add role" : adminTab === "skills" ? "Add skill" : adminTab === "courses" ? "Add course" : adminTab === "trainers" ? "Add trainer" : "Add learner";
    document.getElementById("admin-table-head").innerHTML = `<tr>${headers[adminTab].map((item) => `<th>${item}</th>`).join("")}<th class="text-end">Actions</th></tr>`;
    document.getElementById("admin-table-body").innerHTML = filtered.length ? filtered.map((item, index) => {
      let cells = dataKeys[adminTab].map((key) => `<td>${escape(item[key] || "—")}</td>`);
      if (adminTab === "learners" || adminTab === "trainers") cells[3] = `<td><span class="badge ${item.status === "Active" ? "pill-success" : "pill-warning"} rounded-pill">${escape(item.status)}</span></td>`;
      if (adminTab === "courses") cells[3] = `<td><span class="badge ${item.status === "Published" ? "pill-success" : "pill-warning"} rounded-pill">${escape(item.status || "Draft")}</span></td>`;
      if (adminTab === "roles") cells.push(`<td>${state.skills.filter((skill) => (item.required_skills || []).includes(skill.skill_name)).length} skills</td>`);
      if (adminTab === "skills") cells.push(`<td>${state.learner_skills?.filter((skill) => Number(skill.skill_id) === Number(item.skill_id)).length || 0}</td>`);
      return `<tr>${cells.join("")}<td class="text-end text-nowrap"><button class="btn btn-light-border" data-admin-action="edit" data-index="${list.indexOf(item)}" aria-label="Edit"><i class="bi bi-pencil"></i></button><button class="btn btn-light-border text-danger ms-1" data-admin-action="delete" data-index="${list.indexOf(item)}" aria-label="Delete"><i class="bi bi-trash"></i></button></td></tr>`;
    }).join("") : `<tr><td colspan="${headers[adminTab].length + 1}"><div class="empty-state">No ${escape(adminTab)} match your search.</div></td></tr>`;
  }

  function addAdminRecord(existing, index) {
    const state = ensureManagementData();
    const editing = Boolean(existing);
    let fields;
    if (adminTab === "learners" || adminTab === "trainers") {
      const trainer = adminTab === "trainers";
      fields = `<div class="mb-3"><label class="form-label">Full name</label><input class="form-control" name="name" value="${escape(existing?.name || "")}" required></div><div class="mb-3"><label class="form-label">Email</label><input class="form-control" name="email" type="email" value="${escape(existing?.email || "")}" required></div><div class="mb-3"><label class="form-label">${trainer ? "Specialty" : "Target role"}</label><input class="form-control" name="detail" value="${escape(trainer ? existing?.specialty || "" : existing?.role || "")}" required></div><div><label class="form-label">Status</label><select class="form-select" name="status"><option ${existing?.status === "Active" ? "selected" : ""}>Active</option><option ${existing?.status === "Pending" ? "selected" : ""}>Pending</option></select></div>`;
    } else if (adminTab === "courses") {
      fields = `<div class="mb-3"><label class="form-label">Course title</label><input class="form-control" name="course_name" value="${escape(existing?.course_name || "")}" required></div><div class="mb-3"><label class="form-label">Category</label><input class="form-control" name="category" value="${escape(existing?.category || "")}" required></div><div><label class="form-label">Status</label><select class="form-select" name="status"><option>Draft</option><option ${existing?.status === "Published" ? "selected" : ""}>Published</option></select></div>`;
    } else {
      const role = adminTab === "roles";
      fields = `<div class="mb-3"><label class="form-label">${role ? "Role name" : "Skill name"}</label><input class="form-control" name="name" value="${escape(role ? existing?.role_name || "" : existing?.skill_name || "")}" required></div><div class="mb-3"><label class="form-label">Description</label><textarea class="form-control" name="description" rows="3">${escape(existing?.description || "")}</textarea></div>${role ? `<div><label class="form-label">Required skills</label><select class="form-select" name="required_skills" multiple>${state.skills.map((skill) => `<option value="${escape(skill.skill_name)}" ${(existing?.required_skills || []).includes(skill.skill_name) ? "selected" : ""}>${escape(skill.skill_name)}</option>`).join("")}</select></div>` : ""}`;
    }
    SL.showModal(`${editing ? "Edit" : "Add"} ${adminTab === "roles" ? "job role" : adminTab === "skills" ? "skill" : adminTab.slice(0, -1)}`, `<form>${fields}</form>`, (form) => {
      const targetList = adminTab === "learners" || adminTab === "trainers" ? state.admin[adminTab] : adminTab === "courses" ? state.trainerCourses : state[adminTab];
      let next;
      if (adminTab === "learners" || adminTab === "trainers") {
        next = { name: String(form.get("name")).trim(), email: String(form.get("email")).trim(), status: String(form.get("status")) };
        next[adminTab === "trainers" ? "specialty" : "role"] = String(form.get("detail")).trim();
      } else if (adminTab === "courses") {
        next = { course_name: String(form.get("course_name")).trim(), category: String(form.get("category")).trim(), status: String(form.get("status")), students: existing?.students || 0, updated: "Today" };
      } else if (adminTab === "roles") {
        next = { role_id: existing?.role_id || Date.now(), role_name: String(form.get("name")).trim(), description: String(form.get("description")).trim(), required_skills: form.getAll("required_skills") };
      } else {
        next = { skill_id: existing?.skill_id || Date.now(), skill_name: String(form.get("name")).trim(), description: String(form.get("description")).trim() };
      }
      if (editing) Object.assign(targetList[index], next);
      else targetList.unshift(next);
      save(state, `${adminTab.slice(0, -1)} ${editing ? "updated" : "added"}`);
      renderAdmin();
    }, editing ? "Save changes" : "Add");
  }

  document.addEventListener("input", (event) => {
    if (event.target.matches("#trainer-search")) renderTrainer();
    if (event.target.matches("#admin-search")) renderAdmin();
  });
  document.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "trainer-add-course") { courseForm(); return; }
    if (action === "trainer-add-material") {
      const state = ensureManagementData();
      const course = state.trainerCourses[0];
      if (course) addMaterial(course.course_id);
      else SL.notify("Create a course before adding materials.", "warning");
      return;
    }
    if (action === "trainer-create-assessment") { createAssessment(); return; }
    if (action === "trainer-view-assessments") {
      const state = ensureManagementData();
      const list = state.trainerAssessments;
      SL.showModal("Your assessments", list.length ? `<ul class="list-group list-group-flush">${list.map((item) => `<li class="list-group-item px-0"><strong>${escape(item.title)}</strong><div class="small muted">${escape(state.trainerCourses.find((course) => Number(course.course_id) === item.course_id)?.course_name || "Course")} · ${escape(item.total_marks)} marks</div></li>`).join("")}</ul>` : '<div class="empty-state">You have not created any assessments yet.</div>', () => {}, "Done");
      return;
    }
    if (action === "trainer-view-students") {
      SL.showModal("Learner progress", `<div class="list-group list-group-flush"><div class="list-group-item px-0"><strong>Priya Nair</strong><span class="float-end text-primary fw-bold">82%</span><div class="small muted">SQL for Business Decisions</div></div><div class="list-group-item px-0"><strong>Rohan Mehta</strong><span class="float-end text-primary fw-bold">64%</span><div class="small muted">Data Storytelling Essentials</div></div><div class="list-group-item px-0"><strong>Ananya Iyer</strong><span class="float-end text-primary fw-bold">41%</span><div class="small muted">Dashboard Design Workshop</div></div></div>`, () => {}, "Done");
      return;
    }
    if (action === "admin-add-record") { addAdminRecord(); return; }
    const tab = event.target.closest("[data-admin-tab]");
    if (tab) {
      adminTab = tab.dataset.adminTab;
      document.querySelectorAll("[data-admin-tab]").forEach((button) => button.classList.toggle("active", button === tab));
      document.getElementById("admin-search").value = "";
      renderAdmin();
      return;
    }
    const trainerButton = event.target.closest("[data-trainer-action]");
    if (trainerButton) {
      const state = ensureManagementData();
      const course = state.trainerCourses.find((item) => Number(item.course_id) === Number(trainerButton.dataset.id));
      if (trainerButton.dataset.trainerAction === "edit") courseForm(course);
      if (trainerButton.dataset.trainerAction === "materials") addMaterial(course.course_id);
      if (trainerButton.dataset.trainerAction === "delete") {
        const ok = window.confirm(`Delete "${course.course_name}" from this demo?`);
        if (ok) {
          state.trainerCourses = state.trainerCourses.filter((item) => Number(item.course_id) !== Number(course.course_id));
          save(state, "Course deleted");
          renderTrainer();
        }
      }
      return;
    }
    const adminButton = event.target.closest("[data-admin-action]");
    if (adminButton) {
      const state = ensureManagementData();
      const collection = adminTab === "learners" || adminTab === "trainers" ? state.admin[adminTab] : adminTab === "courses" ? state.trainerCourses : state[adminTab];
      const index = Number(adminButton.dataset.index);
      const current = collection[index];
      if (adminButton.dataset.adminAction === "edit") addAdminRecord(current, index);
      if (adminButton.dataset.adminAction === "delete") {
        if (window.confirm(`Remove "${current.name || current.course_name || current.role_name || current.skill_name}" from this demo?`)) {
          collection.splice(index, 1);
          save(state, `${adminTab.slice(0, -1)} removed`);
          renderAdmin();
        }
      }
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page === "trainer") renderTrainer();
    if (document.body.dataset.page === "admin") {
      const hashTab = { learners: "learners", trainers: "trainers", catalog: "courses" }[window.location.hash.slice(1)];
      if (hashTab) adminTab = hashTab;
      document.querySelectorAll("[data-admin-tab]").forEach((button) => button.classList.toggle("active", button.dataset.adminTab === adminTab));
      renderAdmin();
    }
  });
}());
