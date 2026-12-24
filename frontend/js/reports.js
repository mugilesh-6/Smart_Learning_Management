(function () {
  "use strict";
  const escape = SL.escapeHTML;
  const levels = ["", "Beginner", "Elementary", "Intermediate", "Advanced", "Expert"];

  function render(workspace) {
    const learner = workspace.learner;
    const gaps = workspace.gaps;
    const currentLevels = new Map(workspace.skills.map((skill) => [Number(skill.skill_id), Number(skill.proficiency_level)]));
    const readiness = workspace.readiness_percentage ?? SL.localReadiness(gaps) ?? 0;
    document.getElementById("report-date").textContent = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    document.getElementById("report-role").textContent = learner.target_role_name || "Not selected";
    document.getElementById("report-name").textContent = learner.name;
    document.getElementById("report-email").textContent = learner.email;
    document.getElementById("report-avatar").textContent = SL.initials(learner.name);
    document.getElementById("report-readiness").textContent = `${Number(readiness)}%`;
    document.getElementById("report-skills").innerHTML = gaps.length ? gaps.map((item) => {
      const level = currentLevels.get(Number(item.skill_id)) || 0;
      const met = Number(item.gap) === 0;
      return `<tr><td class="fw-bold">${escape(item.skill_name)}</td><td>${level ? levels[level] : "Not rated"}</td><td>${levels[item.required_level]}</td><td><span class="skill-status ${met ? "status-met" : "status-missing"}">${met ? "At target" : "Opportunity"}</span></td></tr>`;
    }).join("") : '<tr><td colspan="4" class="muted text-center">No target role selected.</td></tr>';
    document.getElementById("report-recommendations").innerHTML = workspace.recommendations.length
      ? `<ul class="list-unstyled mb-0">${workspace.recommendations.map((item) => `<li class="py-2 border-bottom"><i class="bi bi-play-circle text-primary me-2"></i><strong>${escape(item.course_name)}</strong><div class="muted ms-4">${escape((item.addressed_skills || []).join(", ") || "Recommended for your goal")}</div></li>`).join("")}</ul>`
      : '<p class="muted mb-0">No recommendations right now. Keep your skills and goals up to date.</p>';
    const completed = workspace.enrollments.filter((item) => item.status === "completed");
    document.getElementById("report-completed").innerHTML = completed.length
      ? `<ul class="list-unstyled mb-0">${completed.map((item) => `<li class="py-2 border-bottom"><i class="bi bi-patch-check text-success me-2"></i><strong>${escape(item.course_name)}</strong><div class="muted ms-4">${item.completed_at ? new Date(item.completed_at).toLocaleDateString() : "Completed"}</div></li>`).join("")}</ul>`
      : '<p class="muted mb-0">Completed courses will appear here.</p>';
    document.getElementById("report-assessments").innerHTML = workspace.assessment_results.length
      ? workspace.assessment_results.map((item) => `<tr><td class="fw-bold">${escape(item.assessment_name)}</td><td>${escape(item.course_name)}</td><td>${escape(item.score)} / ${escape(item.total_marks)}</td><td><span class="badge ${Number(item.score_percentage) >= 60 ? "pill-success" : "pill-warning"} rounded-pill">${Number(item.score_percentage)}%</span></td></tr>`).join("")
      : '<tr><td colspan="4" class="muted text-center">Assessment scores will appear here as you complete courses.</td></tr>';
  }

  document.addEventListener("DOMContentLoaded", async () => {
    try { render(await SL.loadWorkspace()); }
    catch (error) { SL.notify(error.message, "danger"); }
  });
}());
