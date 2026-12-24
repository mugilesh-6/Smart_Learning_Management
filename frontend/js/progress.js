(function () {
  "use strict";
  let workspace;
  const escape = SL.escapeHTML;

  function render() {
    const active = workspace.enrollments.filter((item) => item.status !== "completed" && item.status !== "dropped");
    const completed = workspace.enrollments.filter((item) => item.status === "completed");
    const hours = workspace.enrollments.reduce((sum, item) => {
      const course = workspace.courses.find((entry) => Number(entry.course_id) === Number(item.course_id));
      return sum + (Number(course?.duration) || 0);
    }, 0);
    const scores = workspace.assessment_results.map((item) => Number(item.score_percentage));
    document.getElementById("progress-enrolled").textContent = active.length;
    document.getElementById("progress-completed").textContent = completed.length;
    document.getElementById("progress-hours").textContent = `${Math.round(hours)}h`;
    document.getElementById("progress-average").textContent = scores.length ? `${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}%` : "—";
    document.getElementById("enrollment-list").innerHTML = workspace.enrollments.length ? workspace.enrollments.map((item) => {
      const pct = Number(item.progress_percentage);
      const complete = item.status === "completed";
      return `<div class="course-list-item align-items-start"><span class="icon-square ${complete ? "icon-green" : "icon-blue"}"><i class="bi ${complete ? "bi-check2-circle" : "bi-play-circle"}"></i></span><div class="flex-grow-1"><div class="d-flex justify-content-between gap-2"><strong>${escape(item.course_name)}</strong><span class="badge ${complete ? "pill-success" : "badge-soft"} rounded-pill">${complete ? "Completed" : `${pct}%`}</span></div><div class="progress my-2"><div class="progress-bar ${complete ? "bg-success" : ""}" style="width:${pct}%"></div></div><div class="d-flex justify-content-between align-items-center"><span class="small muted">${item.enrolled_at ? `Started ${new Date(item.enrolled_at).toLocaleDateString()}` : "In your learning plan"}</span>${complete ? '<span class="small text-success fw-bold"><i class="bi bi-patch-check me-1"></i>Complete</span>' : `<button class="btn btn-light-border btn-sm" data-update-enrollment="${escape(item.enrollment_id)}">Update progress</button>`}</div></div></div>`;
    }).join("") : '<div class="empty-state">You have no courses yet. Explore your recommendations to get started.</div>';
    const results = workspace.assessment_results;
    document.getElementById("assessment-total").textContent = `${results.length} ${results.length === 1 ? "attempt" : "attempts"}`;
    document.getElementById("assessment-table").innerHTML = results.length ? results.map((item) => `<tr><td class="fw-bold">${escape(item.assessment_name)}</td><td>${escape(item.course_name)}</td><td>${escape(item.score)} / ${escape(item.total_marks)}</td><td><span class="badge ${Number(item.score_percentage) >= 60 ? "pill-success" : "pill-warning"} rounded-pill">${Number(item.score_percentage)}%</span></td><td class="small muted">${item.attempted_at ? new Date(item.attempted_at).toLocaleDateString() : "—"}</td></tr>`).join("") : '<tr><td class="text-center muted py-4" colspan="5">No assessment results yet. Your course scores will appear here.</td></tr>';
    if (window.Chart) {
      const canvas = document.getElementById("progress-chart");
      Chart.getChart(canvas)?.destroy();
      new Chart(canvas, {
        type: "doughnut",
        data: {
          labels: ["Completed", "In progress", "Not started"],
          datasets: [{ data: [completed.length, workspace.enrollments.filter((item) => Number(item.progress_percentage) > 0 && item.status !== "completed").length, workspace.enrollments.filter((item) => Number(item.progress_percentage) === 0 && item.status !== "completed").length], backgroundColor: ["#22c55e", "#3b82f6", "#e2e8f0"], borderWidth: 0, hoverOffset: 6 }]
        },
        options: { maintainAspectRatio: false, responsive: true, cutout: "72%", plugins: { legend: { position: "bottom", labels: { usePointStyle: true, padding: 22 } } } }
      });
    }
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-update-enrollment]");
    if (!button) return;
    const enrollment = workspace.enrollments.find((item) => Number(item.enrollment_id) === Number(button.dataset.updateEnrollment));
    if (!enrollment) return;
    SL.showModal("Update course progress", `<form><p class="fw-bold">${escape(enrollment.course_name)}</p><div class="mb-3"><label class="form-label" for="progress-value">Completion percentage</label><input class="form-control" type="number" min="0" max="100" name="progress" id="progress-value" value="${Number(enrollment.progress_percentage)}" required></div><div><label class="form-label" for="progress-status">Course status</label><select class="form-select" id="progress-status" name="status"><option value="in_progress">In progress</option><option value="enrolled">Enrolled</option><option value="completed">Completed</option><option value="dropped">Dropped</option></select></div></form>`, async (form) => {
      const status = String(form.get("status"));
      const progress = status === "completed" ? 100 : Number(form.get("progress"));
      await SL.mutate(`/learners/me/enrollments/${enrollment.enrollment_id}`, {
        method: "PATCH", body: JSON.stringify({ status, progress_percentage: progress })
      }, (state) => {
        const item = state.enrollments.find((entry) => Number(entry.enrollment_id) === Number(enrollment.enrollment_id));
        item.status = status;
        item.progress_percentage = progress;
        item.completed_at = status === "completed" ? new Date().toISOString() : null;
      }, "Course progress updated");
      workspace = await SL.loadWorkspace();
      render();
    }, "Update progress");
  });

  document.addEventListener("DOMContentLoaded", async () => {
    try { workspace = await SL.loadWorkspace(); render(); }
    catch (error) { SL.notify(error.message, "danger"); }
  });
}());
