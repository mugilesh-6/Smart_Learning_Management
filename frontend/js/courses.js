(function () {
  "use strict";
  let workspace;
  const escape = SL.escapeHTML;
  const courseIcon = (course) => course.icon || "bi-play-circle";

  function courseCard(course, recommended) {
    const skills = course.addressed_skills || course.skills || [];
    const joined = skills.length ? skills.join(" · ") : (course.category || "Career learning");
    return `<article class="surface course-card"><div class="course-icon"><i class="bi ${escape(courseIcon(course))}"></i></div><div class="p-3 p-lg-4"><div class="d-flex justify-content-between align-items-center mb-2"><span class="badge badge-soft rounded-pill">${escape(course.category || "Recommended")}</span><span class="small muted">${escape(course.difficulty_level)}</span></div><h3 class="h6 fw-bold">${escape(course.course_name)}</h3><p class="small muted mb-3">${escape(course.description || "Build practical skills with focused, career-relevant learning.")}</p><div class="small mb-3"><i class="bi bi-lightning-charge text-primary me-1"></i><strong>Skills:</strong> ${escape(joined)}</div><div class="d-flex justify-content-between align-items-center small muted mb-3"><span><i class="bi bi-clock me-1"></i>${escape(course.duration)} hours</span>${recommended ? `<span class="text-success fw-bold">${Number(course.gaps_addressed_count)} gaps covered</span>` : ""}</div><div class="d-flex gap-2"><button class="btn btn-primary btn-sm flex-grow-1" data-enroll="${escape(course.course_id)}"><i class="bi bi-plus-lg me-1"></i>Enroll</button><button class="btn btn-light-border btn-sm" data-details="${escape(course.course_id)}" aria-label="Course details"><i class="bi bi-arrow-up-right"></i></button></div></div></article>`;
  }

  function render() {
    const recommendations = workspace.recommendations;
    const recommendationIds = new Set(recommendations.map((item) => Number(item.course_id)));
    const courses = workspace.courses.filter((course) => !recommendationIds.has(Number(course.course_id)));
    const search = document.getElementById("course-search").value.trim().toLowerCase();
    const category = document.getElementById("category-filter").value;
    const difficulty = document.getElementById("difficulty-filter").value;
    const visible = courses.filter((course) => {
      const matchText = `${course.course_name} ${course.description || ""} ${(course.skills || []).join(" ")}`.toLowerCase().includes(search);
      return matchText && (!category || course.category === category) && (!difficulty || course.difficulty_level === difficulty);
    });
    document.getElementById("course-role").textContent = workspace.learner.target_role_name || "All courses";
    document.getElementById("recommended-grid").innerHTML = recommendations.length
      ? recommendations.slice(0, 3).map((course) => `<div class="col-md-6 col-xl-4">${courseCard(course, true)}</div>`).join("")
      : '<div class="col-12"><div class="empty-state"><i class="bi bi-check2-circle fs-3 d-block mb-2"></i>Great progress. No skill-gap recommendations right now. Explore the catalog below.</div></div>';
    document.getElementById("course-grid").innerHTML = visible.map((course) => `<div class="col-md-6 col-xl-4">${courseCard(course, false)}</div>`).join("");
    document.getElementById("course-count").textContent = `${visible.length} ${visible.length === 1 ? "course" : "courses"}`;
    document.getElementById("course-empty").classList.toggle("d-none", visible.length > 0);
  }

  function courseById(id) {
    return [...workspace.recommendations, ...workspace.courses].find((course) => Number(course.course_id) === Number(id));
  }

  document.addEventListener("input", (event) => {
    if (event.target.matches("#course-search")) render();
  });
  document.addEventListener("change", (event) => {
    if (event.target.matches("#category-filter, #difficulty-filter")) render();
  });
  document.addEventListener("click", async (event) => {
    const detailsButton = event.target.closest("[data-details]");
    if (detailsButton) {
      const course = courseById(detailsButton.dataset.details);
      if (!course) return;
      SL.showModal(course.course_name, `<div class="d-flex gap-3 mb-3"><span class="icon-square icon-blue"><i class="bi ${escape(courseIcon(course))}"></i></span><div><span class="badge badge-soft rounded-pill">${escape(course.difficulty_level)}</span><div class="small muted mt-1">${escape(course.duration)} hours · ${escape(course.category || "Career learning")}</div></div></div><p>${escape(course.description || "A focused course to grow skills for your chosen career.")}</p><div class="small"><strong>Related skills:</strong> ${escape((course.addressed_skills || course.skills || []).join(", ") || "Skills for your learning path")}</div>`, async () => {
        await enroll(course);
      }, "Enroll in course");
      return;
    }
    const enrollButton = event.target.closest("[data-enroll]");
    if (enrollButton) {
      const course = courseById(enrollButton.dataset.enroll);
      if (course) await enroll(course);
    }
  });

  async function enroll(course) {
    try {
      await SL.mutate("/learners/me/enrollments", {
        method: "POST", body: JSON.stringify({ course_id: Number(course.course_id) })
      }, (state) => {
        const existing = state.enrollments.find((item) => Number(item.course_id) === Number(course.course_id));
        if (existing) {
          existing.status = "enrolled";
          existing.progress_percentage = 0;
          existing.completed_at = null;
        } else {
          state.enrollments.push({
            enrollment_id: Math.max(0, ...state.enrollments.map((item) => Number(item.enrollment_id))) + 1,
            course_id: Number(course.course_id), course_name: course.course_name, status: "enrolled",
            progress_percentage: 0, enrolled_at: new Date().toISOString(), completed_at: null
          });
        }
      }, `${course.course_name} added to your learning`);
      workspace = await SL.loadWorkspace();
      render();
    } catch (error) {
      SL.notify(error.message, "danger");
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    try { workspace = await SL.loadWorkspace(); render(); }
    catch (error) { SL.notify(error.message, "danger"); }
  });
}());
